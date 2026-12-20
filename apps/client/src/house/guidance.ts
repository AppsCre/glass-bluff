import type { Person } from '../../../../packages/manor/sim'
import type { ShardHintKind } from '../../../../packages/manor/shards'

type Lesson = 'move' | 'pickup' | 'fit' | 'frame' | 'mirror' | 'escape' | 'light'
type Context = {
  dt: number, hint: ShardHintKind, danger: boolean, rival: boolean, mirror: boolean,
  toggle: boolean, locked: boolean, wallBreaks: boolean
}

// Keep the previous three-race limit, but retire individual lessons as they're learned.
// A private browser can still remember progress for the life of this tab.
const progressKey = 'manor.lessons'
let races = 0
const learned = new Set<Lesson>()
try {
  races = Number(localStorage.getItem('manor.races')) || 0
  for (const lesson of JSON.parse(localStorage.getItem(progressKey) || '[]')) learned.add(lesson)
} catch {}

function save() {
  try {
    localStorage.setItem('manor.races', String(races))
    localStorage.setItem(progressKey, JSON.stringify([...learned]))
  } catch {}
}

export function replayGuide() {
  races = 0
  learned.clear()
  save()
}

function learn(lesson: Lesson) {
  if (learned.has(lesson)) return
  learned.add(lesson)
  save()
}

export class RaceGuide {
  private race = -1
  private elapsed = 0
  private enabled = false
  private awake = 0
  private tip: 'frame' | 'mirror' | null = null
  private remaining = 0
  private warned = false

  // Only count real play, never the lobby, countdown, pause or an unsuccessful join.
  begin(number: number) {
    if (this.race === number) return
    this.race = number
    this.enabled = races < 3
    if (this.enabled) { races++; save() }
    this.elapsed = this.awake = this.remaining = 0
    this.tip = null
    this.warned = false
  }

  get needsRival() { return this.enabled && !learned.has('frame') }
  get needsMirror() { return this.enabled && !learned.has('mirror') }

  update(p: Person, c: Context) {
    const result = { objective: false, line: '', prompt: '', warning: c.danger ? 'In their mirror  ·  Move!' : '' }
    if (!this.enabled) return result
    this.elapsed += c.dt
    if (p.moving) learn('move')
    if (p.carrying || p.hasCenter) learn('pickup')
    if (p.hasCenter && !learned.has('fit')) {
      learn('fit')
      if (!p.fitted && !p.carrying) this.awake = 3.6
    }
    if (p.lock > 0) learn('frame')
    if (p.light > 0) learn('light')
    if (c.danger) {
      if (!learned.has('escape')) {
        this.warned = true
        result.warning = 'You’re being framed!  ·  Move out of sight'
      }
      return result
    }
    if (this.warned) {
      if (!p.immune) learn('escape')
      this.warned = false
    }

    if (!p.hasCenter) {
      result.objective = !learned.has('fit') && !p.carrying && this.elapsed < 5.5
      if (p.carrying) {
        if (!p.fit && !learned.has('fit')) result.prompt = 'Stand still and hold E to fit the glass'
      } else if (!learned.has('pickup') && c.hint !== 'need_center') {
        if (c.hint === 'pickup_center') result.prompt = 'E  ·  Pick up your first reflection'
        else if (!learned.has('move') && this.elapsed < 6)
          result.line = 'WASD  Move     ' + (c.locked ? 'Mouse' : 'Right drag') + '  Look     Shift  Run     M  Map'
        else result.line = 'Find the glowing glass'
      }
      return result
    }

    if (p.fitted || p.carrying) this.awake = 0
    if (this.awake > 0) {
      this.awake -= c.dt
      result.line = 'Your mirror is awake  ·  Fit three more pieces'
      return result
    }
    if (p.carrying || p.raised || p.light || p.fit) return result
    if (c.hint === 'go_ballroom' && !learned.has('light')) {
      result.prompt = 'Upstairs Ballroom  ·  Hold E in the golden light'
      return result
    }
    if (c.hint) return result
    // Keep a glimpse readable after the camera turns. Only one lesson at a time.
    if (this.tip && learned.has(this.tip)) this.tip = null
    if (!this.tip) {
      this.tip = c.rival && this.needsRival ? 'frame' : c.mirror && this.needsMirror ? 'mirror' : null
      this.remaining = 4.5
    }
    if (this.tip) {
      result.line = this.tip === 'frame'
        ? 'Stand still and ' + (c.toggle ? 'tap' : 'hold') + ' Space on a rival to knock glass loose'
        : c.wallBreaks ? 'Mind the wall mirrors  ·  Rivals can break fitted glass through them'
          : 'Mind the wall mirrors  ·  Rivals can catch your reflection'
      this.remaining -= c.dt
      if (this.remaining <= 0) { learn(this.tip); this.tip = null }
    }
    return result
  }
}
