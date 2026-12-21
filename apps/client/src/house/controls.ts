// Gamepad and touch for the manor. Keyboard and mouse stay in play.ts; this only adds to them.
import './controls.css'

export type Actions = {
  playing: () => boolean
  look: (dx: number, dy: number) => void
  use: () => void
  jump: () => void
  bluff: () => void
  map: () => void
  // The pause button on a pad: opens the menu, or closes it again.
  menu: () => void
  // Called on the first touch or pad input, so sound may start.
  wake: () => void
}

const DEAD = .18
const axis = (v: number) => Math.abs(v) < DEAD ? 0 : Math.sign(v) * (Math.abs(v) - DEAD) / (1 - DEAD)

export class Controls {
  // Held state, merged with the keyboard on every simulation tick.
  x = 0
  y = 0
  raise = false
  hold = false
  sprint = false

  private stick = { id: -1, x: 0, y: 0, dx: 0, dy: 0 }
  private drag = { id: -1, x: 0, y: 0 }
  private touched = { raise: false, hold: false }
  private pressed = new Set<number>()
  private pad: HTMLElement
  private knob: HTMLElement

  constructor(private holder: HTMLElement, canvas: HTMLElement, private act: Actions) {
    holder.insertAdjacentHTML('beforeend',
      '<div id="touchPad"><div id="stickZone"><i id="stickKnob"></i></div>' +
      '<button type="button" data-touch="raise">Frame</button><button type="button" data-touch="hold">Use</button><button type="button" data-touch="jump">Jump</button></div>')
    this.pad = holder.querySelector('#touchPad')!
    this.knob = holder.querySelector('#stickKnob')!
    if (matchMedia('(pointer: coarse)').matches) holder.classList.add('touch')
    window.addEventListener('touchstart', () => holder.classList.add('touch'), { once: true, passive: true })
    this.bindStick(holder.querySelector('#stickZone')!)
    this.bindLook(canvas)
    for (const button of this.pad.querySelectorAll<HTMLButtonElement>('[data-touch]')) this.bindButton(button)
  }

  private bindStick(zone: HTMLElement) {
    const s = this.stick
    const move = (e: PointerEvent) => {
      if (e.pointerId !== s.id) return
      const reach = zone.clientWidth * .36
      let dx = (e.clientX - s.x) / reach, dy = (e.clientY - s.y) / reach
      const len = Math.hypot(dx, dy)
      if (len > 1) { dx /= len; dy /= len }
      s.dx = dx; s.dy = dy
      this.knob.style.transform = 'translate(' + Math.round(dx * reach) + 'px,' + Math.round(dy * reach) + 'px)'
    }
    const end = (e: PointerEvent) => {
      if (e.pointerId !== s.id) return
      s.id = -1; s.dx = s.dy = 0
      this.knob.style.transform = ''
    }
    zone.addEventListener('pointerdown', e => {
      e.preventDefault()
      const box = zone.getBoundingClientRect()
      s.id = e.pointerId; s.x = box.left + box.width / 2; s.y = box.top + box.height / 2
      zone.setPointerCapture(e.pointerId)
      this.act.wake()
      move(e)
    })
    zone.addEventListener('pointermove', move)
    zone.addEventListener('pointerup', end)
    zone.addEventListener('pointercancel', end)
  }

  private bindLook(canvas: HTMLElement) {
    const d = this.drag
    // Keep a finger on the glass from also acting as a mouse button, which would frame.
    canvas.addEventListener('touchstart', e => e.preventDefault(), { passive: false })
    canvas.addEventListener('pointerdown', e => {
      if (e.pointerType !== 'touch' || d.id !== -1) return
      d.id = e.pointerId; d.x = e.clientX; d.y = e.clientY
      this.act.wake()
    })
    canvas.addEventListener('pointermove', e => {
      if (e.pointerId !== d.id) return
      this.act.look((e.clientX - d.x) * 2.4, (e.clientY - d.y) * 2)
      d.x = e.clientX; d.y = e.clientY
    })
    const end = (e: PointerEvent) => { if (e.pointerId === d.id) d.id = -1 }
    canvas.addEventListener('pointerup', end)
    canvas.addEventListener('pointercancel', end)
  }

  private bindButton(button: HTMLButtonElement) {
    const kind = button.dataset.touch as 'raise' | 'hold' | 'jump'
    const release = () => {
      button.classList.remove('down')
      if (kind !== 'jump') this.touched[kind] = false
    }
    button.addEventListener('pointerdown', e => {
      e.preventDefault()
      button.setPointerCapture(e.pointerId)
      button.classList.add('down')
      this.act.wake()
      if (kind === 'jump') this.act.jump()
      else {
        this.touched[kind] = true
        if (kind === 'hold') this.act.use()
      }
    })
    button.addEventListener('pointerup', release)
    button.addEventListener('pointercancel', release)
    button.addEventListener('contextmenu', e => e.preventDefault())
  }

  reset() {
    this.stick.id = this.drag.id = -1
    this.stick.dx = this.stick.dy = 0
    this.touched.raise = this.touched.hold = false
    this.x = this.y = 0
    this.raise = this.hold = this.sprint = false
    this.knob.style.transform = ''
    for (const b of this.pad.querySelectorAll('.down')) b.classList.remove('down')
  }

  // Once per frame: read the pad and fold in the fingers.
  poll(dt: number) {
    const pad = navigator.getGamepads?.().find(p => p && p.mapping === 'standard')
    let x = this.stick.dx, y = -this.stick.dy
    let raise = this.touched.raise, hold = this.touched.hold
    // Pushing the stick to its edge runs, as there is no spare thumb for it.
    let sprint = Math.hypot(this.stick.dx, this.stick.dy) > .96
    if (pad) {
      const down = (i: number) => !!pad.buttons[i] && (pad.buttons[i].pressed || pad.buttons[i].value > .4)
      const tap = (i: number, run: () => void) => {
        if (!down(i)) { this.pressed.delete(i); return }
        if (this.pressed.has(i)) return
        this.pressed.add(i)
        this.act.wake()
        run()
      }
      tap(9, this.act.menu)
      if (this.act.playing()) {
        x += axis(pad.axes[0] ?? 0); y -= axis(pad.axes[1] ?? 0)
        const lx = axis(pad.axes[2] ?? 0), ly = axis(pad.axes[3] ?? 0)
        if (lx || ly) this.act.look(lx * Math.abs(lx) * dt * 1200, ly * Math.abs(ly) * dt * 800)
        raise ||= down(6) || down(7)
        hold ||= down(2)
        sprint ||= down(4) || down(10)
        tap(0, this.act.jump)
        tap(2, this.act.use)
        tap(1, this.act.bluff)
        tap(5, this.act.bluff)
        tap(3, this.act.map)
      }
    }
    const live = this.act.playing()
    this.x = live ? Math.max(-1, Math.min(1, x)) : 0
    this.y = live ? Math.max(-1, Math.min(1, y)) : 0
    this.raise = live && raise
    this.hold = live && hold
    this.sprint = live && sprint
  }
}
