import { decode, VERSION } from '../../../../packages/manor/wire.ts'
import { newRound, newShardRound, type Round } from '../../../../packages/manor/round.ts'
import { type DamageRule, type GameMode, type ShardEvent } from '../../../../packages/manor/shards.ts'
import { GUEST_GAP, HZ, move, type Input, type Person, type Catch } from '../../../../packages/manor/sim.ts'

type Status = 'connecting' | 'live' | 'reconnecting' | 'closed'
type Pending = { n: number, input: Input }
const storage = 'glass-bluff-manor'
const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a))

function saved(): { code: string, token: string } | null {
  try { return JSON.parse(sessionStorage.getItem(storage) || 'null') } catch { return null }
}

export type ManorLinkOptions = {
  mode?: GameMode
  damageRule?: DamageRule
  apertureGrowth?: boolean
  upstairsEnabled?: boolean
}

export class ManorLink {
  status: Status = 'connecting'
  error = ''
  code: string
  link = ''
  me = 0
  players: Person[] = []
  round: Round
  private fill: boolean
  private name: string
  private mode: GameMode
  private damageRule: DamageRule
  private apertureGrowth: boolean
  private upstairsEnabled: boolean
  private secret = ''
  private ws?: WebSocket
  private seq = 0
  private pending: Pending[] = []
  private names = new Map<number, string>()
  private catches: Catch[] = []
  private shardEvents: ShardEvent[] = []
  private deadline = 0
  private retry = 0
  private watchdog = 0
  private updated = 0
  private lastFrame = 0
  private latest: Person[] = []
  private previous = new Map<number, Person>()

  constructor(name: string, code = '', fill = false, opts?: ManorLinkOptions) {
    this.fill = fill
    this.name = name.slice(0, 36)
    this.code = code.trim().toUpperCase()
    this.mode = opts?.mode ?? 'soiree'
    this.damageRule = opts?.damageRule ?? 'wall-breaks-fitted'
    this.apertureGrowth = opts?.apertureGrowth ?? false
    this.upstairsEnabled = opts?.upstairsEnabled ?? true
    this.round = this.mode === 'shard-race'
      ? newShardRound({ damageRule: this.damageRule, apertureGrowth: this.apertureGrowth, upstairsEnabled: this.upstairsEnabled })
      : newRound()
    const page = performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming | undefined
    const last = saved()
    if (page?.type === 'reload' && this.code && last?.code === this.code) this.secret = last.token
    this.open()
  }

  private open() {
    let ws: WebSocket
    try {
      const protocol = location.protocol === 'https:' ? 'wss:' : 'ws:'
      this.ws = ws = new WebSocket(protocol + '//' + location.host + '/manor')
    } catch {
      this.finish('Start the match server to open a manor.')
      return
    }
    ws.binaryType = 'arraybuffer'
    this.updated = performance.now()
    this.watchdog = window.setInterval(() => {
      if (performance.now() - this.updated > 5000) ws.close()
    }, 1000)
    ws.onopen = () => {
      ws.send(JSON.stringify({
        v: VERSION,
        fill: this.fill,
        mode: this.mode,
        damageRule: this.damageRule,
        apertureGrowth: this.apertureGrowth,
        upstairsEnabled: this.upstairsEnabled,
        name: this.name,
        code: this.code,
        token: this.secret || undefined,
      }))
    }
    ws.onmessage = e => {
      if (this.status === 'closed') return
      this.updated = performance.now()
      try {
        if (e.data instanceof ArrayBuffer) {
          const { people, ack, round } = decode(e.data, this.names, this.me)
          const reset = round.number !== this.round.number || round.phase === 'results'
          if (reset) this.pending = []
          this.round.phase = round.phase
          this.round.left = round.left
          this.round.number = round.number
          this.round.open = round.open
          this.round.looted = round.looted
          this.round.mode = round.mode
          this.round.shard = round.shard
          this.lastFrame = this.updated
          this.previous = new Map((reset ? [] : this.players).map(p => [p.id, p]))
          this.latest = people
          this.pending = this.pending.filter(a => a.n > ack)
          this.present()
          this.status = 'live'
          this.deadline = 0
          return
        }
        const msg = JSON.parse(e.data)
        if (msg.error) return this.finish(msg.error)
        if (msg.board) this.round.board = msg.board
        if (msg.roster) this.names = new Map(msg.roster)
        if (msg.catches) this.catches = this.catches.concat(msg.catches).slice(-96)
        if (msg.shardEvents) this.shardEvents = this.shardEvents.concat(msg.shardEvents).slice(-128)
        if (msg.token) {
          this.secret = msg.token
          this.code = msg.code
          this.me = msg.me
          if (msg.mode === 'shard-race' || msg.mode === 'soiree') this.mode = msg.mode
          this.seq = 0
          this.pending = []
          try { sessionStorage.setItem(storage, JSON.stringify({ token: this.secret, code: this.code })) } catch { }
          void this.invite()
        }
      } catch { this.finish('The manor sent an unreadable update.') }
    }
    ws.onclose = e => {
      window.clearInterval(this.watchdog)
      if (this.status === 'closed') return
      if (e.code === 4000) return this.finish('Your place in the manor is no longer active.')
      if (!this.secret) return this.finish('The match server is offline. Start it or play locally.')
      const now = performance.now()
      if (!this.deadline) this.deadline = now + 15000
      if (now > this.deadline) return this.finish('Lost the connection to the manor. Reopen the invitation.')
      this.status = 'reconnecting'
      this.catches = []
      this.shardEvents = []
      this.retry = window.setTimeout(() => this.open(), 600)
    }
  }

  private async invite() {
    const url = new URL(location.pathname, location.origin)
    url.searchParams.set('manor', this.code)
    this.link = url.href
    if (['127.0.0.1', 'localhost', '[::1]'].includes(url.hostname)) {
      try {
        const { address } = await (await fetch('/rooms/lan')).json()
        if (address && /^\d+\.\d+\.\d+\.\d+$/.test(address)) {
          url.hostname = address
          this.link = url.href
        }
      } catch { /* A second local tab can still use the loopback link. */ }
    }
  }

  // Replay only unacknowledged movement from the authoritative snapshot.
  // Contacts, shards, fitting, timers and earned portraits are always the server's verdict.
  private present() {
    const f = Math.min(1, (performance.now() - this.lastFrame) * HZ / 2000)
    const predicted = { ...this.latest.find(p => p.id === this.me)! }
    if (this.round.phase !== 'results') for (const a of this.pending) move(predicted, a.input, this.latest)
    this.players = this.latest.map(p => {
      if (p.id === this.me) return predicted
      const prev = this.previous.get(p.id)
      if (!prev || prev.bot !== p.bot || prev.seat !== p.seat || prev.fades !== p.fades || f >= 1 || Math.hypot(p.x - prev.x, p.y - prev.y, p.z - prev.z) > 1) return p
      const x = prev.x + (p.x - prev.x) * f, y = prev.y + (p.y - prev.y) * f, z = prev.z + (p.z - prev.z) * f
      // A delayed visual pose can still trail inside a local player
      // following close behind. Prefer the authoritative contact pose.
      if (Math.abs(predicted.y - y) < 1.74 && (predicted.x - x) ** 2 + (predicted.z - z) ** 2 < GUEST_GAP ** 2) return p
      return {
        ...p, x, y, z,
        yaw: prev.yaw + wrap(p.yaw - prev.yaw) * f
      }
    })
  }

  update(input: Input) {
    const ws = this.ws
    if (this.status !== 'live' || ws?.readyState !== WebSocket.OPEN) return
    if (ws.bufferedAmount < 8192) {
      const n = ++this.seq
      const buttons = Number(!!input.use) + 2 * Number(!!input.jump) + 4 * Number(!!input.useHeld)
      ws.send(JSON.stringify([n, input.forward, input.strafe, wrap(input.yaw), input.sprint, input.raise, buttons]))
      this.pending.push({ n, input: { ...input } })
      if (this.pending.length > 12) this.pending.shift()
    }
    this.present()
  }
  drain() { const events = this.catches; this.catches = []; return events }
  drainShardEvents() { const events = this.shardEvents; this.shardEvents = []; return events }
  rematch() {
    if (this.ws?.readyState === WebSocket.OPEN) this.ws.send(JSON.stringify({ rematch: true }))
  }
  close() {
    if (this.ws?.readyState === WebSocket.OPEN) this.ws.send(JSON.stringify({ leave: true }))
    this.finish('')
  }
  private finish(reason: string) {
    this.status = 'closed'
    this.error = reason
    window.clearInterval(this.watchdog)
    window.clearTimeout(this.retry)
    this.ws?.close()
    try { if (this.secret && saved()?.token === this.secret) sessionStorage.removeItem(storage) } catch { }
    this.secret = ''
    this.catches = []
    this.shardEvents = []
  }
}
