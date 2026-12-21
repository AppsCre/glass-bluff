// Everything that makes a Shard Race moment land: the doubles you see, what breaks, what you hear,
// and the small HUD for the Bluff, the house's stirs and the victory shot. Rules live in packages/manor.
import './drama.css'
import type { Sound } from '../audio'
import type { View } from './view'
import { HOUSE, type ShardEvent } from '../../../../packages/manor/shards'
import { BLUFF_ID, BLUFF_COOL, ghosts } from '../../../../packages/manor/bluff'
import type { Round, Award } from '../../../../packages/manor/round'
import { HZ, HOLD, type Person, type Catch } from '../../../../packages/manor/sim'

type Ear = { pan: number, scale: number } | null
export type Stage = {
  me: () => number
  announce: (text: string, seconds?: number) => void
  popScore: (text: string, big: boolean) => void
  pushFeed: (text: string, big: boolean) => void
  near: (p: Person, x: number, y: number, z: number, max: number) => Ear
}

const STIRS: Record<number, { name: string, line: string }> = {
  [HOUSE.candles]: { name: 'Candles Out', line: 'The candles are out' },
  [HOUSE.gilded]: { name: 'Gilded Glass', line: 'Gilded glass in the house  ·  Worth two' },
  [HOUSE.silver]: { name: 'Silver Hour', line: 'Silver hour  ·  Any portrait breaks a piece' },
}

function cracks() {
  // A starred pane: long rays from two impacts with a few rings between them.
  let seed = 7
  const r = () => (seed = seed * 16807 % 2147483647) / 2147483647
  let d = ''
  for (const [cx, cy, rays] of [[14, 22, 11], [88, 74, 9]]) {
    const ends: number[][][] = []
    for (let i = 0; i < rays; i++) {
      let a = i / rays * Math.PI * 2 + r() * .4, x = cx, y = cy
      const path = [[x, y]]
      const reach = 18 + r() * 34
      for (let s = 0; s < 4; s++) {
        a += (r() - .5) * .5
        x += Math.cos(a) * reach / 4; y += Math.sin(a) * reach / 4
        path.push([x, y])
      }
      ends.push(path)
      d += 'M' + path.map(p => p[0].toFixed(1) + ' ' + p[1].toFixed(1)).join('L')
    }
    for (const step of [1, 2]) for (let i = 0; i < rays; i++) {
      if (r() < .35) continue
      const a = ends[i][step], b = ends[(i + 1) % rays][step]
      d += 'M' + a[0].toFixed(1) + ' ' + a[1].toFixed(1) + 'L' + b[0].toFixed(1) + ' ' + b[1].toFixed(1)
    }
  }
  return '<svg viewBox="0 0 100 100" preserveAspectRatio="none"><path d="' + d + '"/></svg>'
}

export class Drama {
  // Set by a button, key or pad; taken by the next simulation tick.
  wantsBluff = false
  private cracks: HTMLElement
  private speed: HTMLElement
  private chip: HTMLButtonElement
  private state: HTMLElement
  private banner: HTMLElement
  private awards: HTMLElement
  private beat = 0
  private lastRush = 0
  private lastCool = 0
  private lastSecond = 0
  private awardKey = ''
  private shot = 0
  private shown = ''

  constructor(private holder: HTMLElement, private sound: Sound, private stage: Stage) {
    holder.insertAdjacentHTML('beforeend',
      '<div id="cracks" hidden>' + cracks() + '</div><div id="speedLines" hidden></div>' +
      '<div id="stirBanner" hidden role="status"></div><div id="stateTag" hidden></div>' +
      '<button type="button" id="bluffChip" hidden aria-label="Bluff: leave a porcelain double (Q)"><i></i><b>Q</b><span>Bluff</span></button>')
    const $ = <T extends HTMLElement>(id: string) => holder.querySelector<T>('#' + id)!
    this.cracks = $('cracks'); this.speed = $('speedLines'); this.chip = $('bluffChip')
    this.state = $('stateTag'); this.banner = $('stirBanner')
    this.awards = document.createElement('ul')
    this.awards.id = 'awards'; this.awards.hidden = true
    holder.querySelector('#results .board-wrap')!.after(this.awards)
    const press = (e: Event) => { e.preventDefault(); e.stopPropagation(); this.wantsBluff = true }
    this.chip.addEventListener('pointerdown', press)
  }

  reset(view?: View) {
    this.wantsBluff = false
    this.beat = this.lastRush = this.lastCool = this.lastSecond = 0
    this.awardKey = this.shown = ''
    for (const el of [this.cracks, this.speed, this.chip, this.state, this.banner, this.awards]) el.hidden = true
    this.holder.classList.remove('cinema', 'candles')
    if (view) { view.cinema = 0; view.mood.night = view.mood.silver = 0; view.shatter.clear() }
  }

  // The guests as this player sees them: everyone real, and every double that should be on screen.
  people(agents: Person[], round: Round): Person[] {
    const decoys = round.shard?.decoys
    if (!decoys?.length) return agents
    const me = this.stage.me(), self = agents.find(a => a.id === me)
    return agents.concat(ghosts(decoys, agents).filter(g =>
      g.owner !== me || !self || Math.abs(g.y - self.y) > 1 || Math.hypot(g.x - self.x, g.z - self.z) > .8))
  }

  events(events: ShardEvent[], p: Person, agents: Person[], view: View | undefined, reduced: boolean) {
    const me = this.stage.me(), name = (id: number) => agents.find(a => a.id === id)?.name || 'Guest'
    for (const ev of events) {
      if (ev.kind === 'bluff') {
        // Only the bluffer may hear or see it happen: anything else would give the double away.
        if (ev.who !== me) continue
        this.sound.playDrama('bluff')
        view?.shatter.burst('bluff', ev.x, ev.y, ev.z, reduced)
        this.stage.announce('Double placed  ·  Slip away', 2)
      } else if (ev.kind === 'bluff_broken') {
        view?.shatter.burst('double', ev.x, ev.y, ev.z, reduced)
        const heard = ev.by === me || ev.owner === me ? { pan: 0, scale: 1 } : this.stage.near(p, ev.x, ev.y, ev.z, 20) ?? { pan: 0, scale: .25 }
        this.sound.playDrama('shatter', heard.pan, heard.scale)
        if (ev.by === me) {
          view?.jolt(1)
          this.sound.playDrama('dazzled')
          this.stage.announce('It was a double!', 2.6)
          this.stage.popScore('FOOLED', true)
        } else if (ev.owner === me) {
          this.sound.playDrama('gilded', 0, .8)
          this.stage.announce(name(ev.by) + ' fell for your double', 2.6)
          this.stage.popScore('GOTCHA', true)
        }
        this.stage.pushFeed(name(ev.by) + ' shot a double of ' + name(ev.owner), ev.owner === me)
      } else if (ev.kind === 'bluff_fade') {
        view?.shatter.burst('fade', ev.x, ev.y, ev.z, reduced)
        const heard = this.stage.near(p, ev.x, ev.y, ev.z, 12)
        if (heard) this.sound.playDrama('fade', heard.pan, heard.scale * .7)
      } else if (ev.kind === 'omen') {
        this.sound.playDrama('omen')
        this.stage.announce('The house stirs…', 2.6)
      } else if (ev.kind === 'stir') {
        if (!ev.on) { this.sound.playDrama('calm'); continue }
        this.sound.playDrama(ev.event === HOUSE.candles ? 'candles' : ev.event === HOUSE.gilded ? 'gilded' : 'silver')
        this.stage.announce(STIRS[ev.event].line, 3.4)
        this.stage.pushFeed(STIRS[ev.event].name, true)
      }
    }
  }

  // Returns true when the catch was of a double, which has already had its own moment.
  portrait(e: Catch, agents: Person[], p: Person, view: View | undefined, reduced: boolean): boolean {
    if (e.subject > BLUFF_ID) return true
    const me = this.stage.me(), victim = agents.find(a => a.id === e.subject)
    if (!victim) return false
    if (e.subject === me) {
      this.sound.playDrama('dazzled')
      view?.jolt(1)
    } else {
      const heard = e.who === me ? { pan: 0, scale: 1 } : this.stage.near(p, victim.x, victim.y, victim.z, 14)
      if (heard) {
        view?.shatter.burst('portrait', victim.x, victim.y, victim.z, reduced)
        this.sound.playDrama('portrait', heard.pan, heard.scale)
      }
      if (e.who === me) this.stage.popScore('PORTRAIT  ·  RUSH', e.via >= 0)
    }
    return false
  }

  frame(p: Person, agents: Person[], round: Round, view: View, dt: number, playing: boolean, reduced: boolean) {
    const sr = round.shard, me = this.stage.me(), race = round.mode === 'shard-race' && !!sr
    const live = race && playing
    const event = live ? sr!.event : HOUSE.none
    view.mood.night = event === HOUSE.candles ? 1 : live && sr!.eventAt === HOUSE.candles && !reduced ? .18 + .14 * Math.sin(sr!.shardTick * .9) : 0
    view.mood.silver = event === HOUSE.silver ? 1 : 0
    this.holder.classList.toggle('candles', event === HOUSE.candles)

    // Victory shot, then the results card.
    const winner = race && round.phase === 'results' && sr!.endReason === 'complete' && !sr!.draw ? agents.find(a => a.id === sr!.winnerId) : undefined
    if (winner && view.cinema !== winner.id) {
      view.cinema = winner.id
      this.shot = 0
      view.shatter.burst('win', winner.x, winner.y, winner.z, reduced)
      this.sound.playDrama('cheer')
    } else if (!winner && view.cinema) { view.cinema = 0; view.shatter.clear() }
    // Only the first few seconds: coming back to the results later shows them at once.
    this.shot = winner ? this.shot + dt : 0
    this.holder.classList.toggle('cinema', !!winner && this.shot < 4.6)

    let banner = ''
    if (winner) banner = winner.id === me ? 'You lit the mirror' : winner.name + ' lit the mirror'
    else if (live && sr!.eventTicks > 0) {
      const left = Math.ceil(sr!.eventTicks / HZ)
      banner = sr!.event ? STIRS[sr!.event].name + '  ·  ' + left : sr!.eventAt ? STIRS[sr!.eventAt].name + ' is coming' : ''
    }
    if (banner !== this.shown) {
      this.shown = banner
      this.banner.textContent = banner
      this.banner.hidden = !banner
      this.banner.className = winner ? 'winner' : sr?.event === HOUSE.candles ? 'candles' : sr?.event === HOUSE.silver ? 'silver' : ''
    }

    this.chip.hidden = !live || !p.hasCenter
    if (!this.chip.hidden) {
      this.chip.style.setProperty('--cool', Math.round(Math.min(1, p.bluffCool / BLUFF_COOL) * 360) + 'deg')
      this.chip.classList.toggle('ready', !p.bluffCool)
    }
    if (live && p.hasCenter && this.lastCool > 0 && !p.bluffCool) this.sound.playDrama('ready')
    this.lastCool = p.bluffCool

    const tag = !live ? '' : p.daze ? 'Dazzled' : p.rush ? 'Rush' : ''
    if (this.state.textContent !== tag) { this.state.textContent = tag; this.state.className = tag.toLowerCase() }
    this.state.hidden = !tag
    if (live && p.rush > this.lastRush) this.sound.playDrama('rush')
    this.lastRush = p.rush

    this.cracks.hidden = !live || !p.daze
    if (!this.cracks.hidden) this.cracks.style.opacity = String(Math.min(1, p.daze / 40))
    this.speed.hidden = !live || !p.rush || reduced
    if (!this.speed.hidden) this.speed.style.opacity = String(Math.min(1, p.rush / HZ) * (p.moving ? 1 : .35))

    // A heartbeat that quickens as a rival's ring closes on you.
    const lock = live ? agents.reduce((m, a) => a.target === me && a.lock > m ? a.lock : m, 0) : 0
    if (lock >= 3) {
      this.beat -= dt
      if (this.beat <= 0) { this.sound.playDrama('heartbeat'); this.beat = .72 - .4 * Math.min(1, lock / HOLD) }
    } else this.beat = 0

    const second = live ? Math.ceil(round.left / HZ) : 0
    if (second && second <= 10 && second !== this.lastSecond) this.sound.playDrama('hurry')
    this.lastSecond = second

    this.listAwards(round.phase === 'results' && race ? round.awards ?? [] : [], me)
  }

  private listAwards(awards: Award[], me: number) {
    const key = awards.map(a => a.title + a.id + a.note).join('|')
    if (key === this.awardKey) return
    this.awardKey = key
    this.awards.hidden = !awards.length
    this.awards.replaceChildren(...awards.map(a => {
      const li = document.createElement('li'), title = document.createElement('small'), who = document.createElement('b'), note = document.createElement('span')
      title.textContent = a.title
      who.textContent = a.id === me ? 'You' : a.name
      note.textContent = a.note
      li.append(title, who, note)
      return li
    }))
  }
}
