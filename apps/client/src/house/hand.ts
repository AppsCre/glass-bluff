import * as T from 'three'
import { contact, HOLD, type Person } from '../../../../packages/manor/sim'
import { paint, glow } from '../materials'

// A magnified detail of the hand glass. It reads the actual animated mesh from
// the last clear leg. In Shard Race, empty outer slots visually mask the missing
// edge glass on the same plane so the usable aperture visibly widens per fit.
export class Hand {
  private target = new T.WebGLRenderTarget(192, 192, { samples: 2 })
  private stage = new T.Scene()
  private eye = new T.OrthographicCamera(-.62, .62, .62, -.62, .01, 10)
  private camera = new T.OrthographicCamera(0, 1, 1, 0, 0, 5)
  private circle = new T.Group()
  private face = new T.MeshBasicMaterial({ map: this.target.texture })
  private rim = new T.RingGeometry(.92, .98, 96)
  private rimMat = new T.MeshBasicMaterial({ color: 0x8affeb })
  private flashMat = new T.MeshBasicMaterial({ color: 0xfff2c2, transparent: true, opacity: 0, blending: T.AdditiveBlending, depthWrite: false })
  private slotMasks: T.Mesh[] = []
  private froze = 0
  private last = 0
  private earned = 0
  private scalePop = 0
  private bankHit = false
  private ink = new T.Color(0x153343)
  private old = new T.Color()
  private ready = false
  constructor() {
    this.camera.position.z = 2
    const circle = this.circle
    const disk = new T.CircleGeometry(.844, 72)
    const uv = disk.attributes.uv
    for (let j = 0; j < uv.count; j++) uv.setX(j, 1 - uv.getX(j))
    circle.add(new T.Mesh(disk, this.face))

    // Recessed empty-slot masks matching the 3D hand mirror's 3 outer slots:
    // 0: Left wing, 1: Right wing, 2: Top crown arch.
    const makeMask = (draw: (c: CanvasRenderingContext2D) => void) => {
      const tex = paint(256, 256, c => {
        c.translate(128, 128)
        c.save()
        c.beginPath(); c.arc(0, 0, 106, 0, Math.PI * 2); c.clip()
        draw(c)
        c.restore()
      })
      const m = new T.Mesh(
        new T.PlaneGeometry(2, 2),
        new T.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false })
      )
      m.position.z = .025
      m.visible = false
      circle.add(m)
      return m
    }
    const fillRecess = (c: CanvasRenderingContext2D, path: [number, number][]) => {
      c.beginPath()
      path.forEach(([x, y], i) => i ? c.lineTo(x, y) : c.moveTo(x, y))
      c.closePath()
      c.fillStyle = '#0d1018eb'
      c.fill()
      c.strokeStyle = '#996636cc'
      c.lineWidth = 3.5
      c.stroke()
    }
    // Slot 1: Left crescent missing
    this.slotMasks.push(makeMask(c => fillRecess(c, [[-34, -44], [-112, -56], [-112, 112], [-34, 112]])))
    // Slot 2: Right crescent missing
    this.slotMasks.push(makeMask(c => fillRecess(c, [[34, -44], [112, -56], [112, 112], [34, 112]])))
    // Slot 3: Top crown arch missing
    this.slotMasks.push(makeMask(c => fillRecess(c, [[-112, -112], [112, -112], [112, -48], [34, -40], [-34, -40], [-112, -48]])))

    const rim = paint(384, 384, c => {
      c.translate(192, 192)
      for (const [r, w, col] of [[.99, 3, '#241020'], [.938, 18, '#784b2d'], [.966, 3, '#ffe5a7'], [.866, 14, '#d59546'], [.847, 4, '#ffeba6'], [.831, 4, '#201621']] as const) {
        c.strokeStyle = col; c.lineWidth = w; c.beginPath(); c.arc(0, 0, r * 190, 0, Math.PI * 2); c.stroke()
      }
      c.save(); c.beginPath(); c.arc(0, 0, 158, 0, Math.PI * 2); c.clip()
      glow(c, -105, -120, 134, '#c2ffff96')
      const g = c.createLinearGradient(-144, -151, 117, 153); g.addColorStop(0, '#6ac0ff20'); g.addColorStop(.32, '#edffff52'); g.addColorStop(.33, '#e0ffff09'); g.addColorStop(.9, '#26daee0c'); g.addColorStop(1, '#7acdde7a')
      c.fillStyle = g; c.fillRect(-158, -158, 316, 316); c.restore()
      c.fillStyle = '#fff4c7'
      for (let i = 0; i < 32; i++) { c.rotate(Math.PI / 16); c.beginPath(); c.moveTo(-3, 168); c.lineTo(0, 162); c.lineTo(3, 168); c.lineTo(0, 172); c.fill() }
    })
    const art = new T.Mesh(new T.PlaneGeometry(2, 2), new T.MeshBasicMaterial({ map: rim, transparent: true }))
    art.position.z = .04; circle.add(art)
    this.rim.rotateZ(Math.PI / 2)
    const ring = new T.Mesh(this.rim, this.rimMat)
    ring.position.z = .09; circle.add(ring)
    const flashDisk = new T.Mesh(new T.CircleGeometry(.85, 48), this.flashMat)
    flashDisk.position.z = .08; circle.add(flashDisk)
    this.stage.add(circle); this.eye.layers.set(4)
  }
  triggerCatch(now: number, isBank: boolean) {
    this.bankHit = isBank
    this.froze = now + 1.45
  }
  draw(
    gl: T.WebGLRenderer, scene: T.Scene, p: Person, people: Person[],
    rigs: Map<number, { root: T.Group }>, w: number, h: number, now: number,
    shardMode = false
  ) {
    if (p.id !== this.last || (!shardMode && p.score < this.earned)) this.reset(p)
    if (!shardMode && this.earned < p.score) {
      this.bankHit = p.score - this.earned >= 3
      this.froze = now + 1.45
      this.earned = p.score
    }
    const held = now < this.froze
    const want = p.raised || held ? 1 : 0
    this.scalePop += (want - this.scalePop) * .28
    if (this.scalePop < .02 && !want) { this.scalePop = 0; return }
    const q = people.find(a => a.id === p.target)
    const root = q && rigs.get(q.id)?.root
    if (!held && p.raised) {
      gl.getClearColor(this.old); gl.setClearColor(this.ink); gl.setRenderTarget(this.target); gl.clear()
      if (q && root) {
        const a = p.via >= 0 ? contact(p, q, p.via) : p
        if (a) {
          const ang = Math.atan2(a.z - q.z, a.x - q.x), v = root.position
          this.eye.position.set(v.x + Math.cos(ang) * 3, v.y + 1.57, v.z + Math.sin(ang) * 3)
          this.eye.lookAt(v.x, v.y + 1.08, v.z)
          root.traverse(obj => obj.layers.enable(4))
          gl.render(scene, this.eye)
          root.traverse(obj => obj.layers.disable(4))
        }
      }
      gl.setRenderTarget(null); gl.setClearColor(this.old); this.ready = true
    }
    if (!this.ready) return
    for (let k = 0; k < 3; k++) {
      this.slotMasks[k].visible = shardMode && p.fitted <= k
    }
    const rem = held ? Math.max(0, (this.froze - now) / 1.45) : 0
    const pulse = held ? 1 + .08 * Math.pow(rem, 2.4) : 1
    const r = Math.min(h * .103, w * .088) * this.scalePop * pulse
    this.circle.position.set(w - r * 1.45, r * 1.45 + Math.min(h * .162, 118), 0); this.circle.scale.set(r, r, 1)
    this.rimMat.color.setHex(held ? (this.bankHit ? 0xffdf80 : 0x9affea) : (p.via >= 0 ? 0xffdc7a : 0x8affeb))
    this.flashMat.opacity = held ? Math.pow(rem, 5.5) * .62 : 0
    this.rim.setDrawRange(0, held ? 576 : Math.ceil(96 * p.lock / HOLD) * 6)
    this.camera.right = w; this.camera.top = h; this.camera.updateProjectionMatrix()
    gl.autoClear = false; gl.clearDepth(); gl.render(this.stage, this.camera); gl.autoClear = true
  }
  reset(p: Person) { this.last = p.id; this.earned = p.score; this.ready = false; this.froze = 0; this.scalePop = 0; this.bankHit = false }
}
