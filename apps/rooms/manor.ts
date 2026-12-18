import { snapshot, VERSION } from '../../packages/manor/wire.ts'
import { advance, newRound, newShardRound, resetShardMatch, type Round } from '../../packages/manor/round.ts'
import {
  SHARD_SPAWNS, releasePlayerShards, clearShardBrain,
  type DamageRule, type GameMode
} from '../../packages/manor/shards.ts'
// The room owns the match, bots and house state. No browser owns the room or submits a result.
import { randomBytes } from 'node:crypto'
import { WebSocket } from 'ws'
import { HZ, make, placeGuest, drop, restart, type Input, type Person } from '../../packages/manor/sim.ts'

const CAPACITY = 32, GRACE = 15_000, DT = 1000 / HZ
type Action = { n: number, input: Input }
type Member = {
  person: Person, token: string, socket: WebSocket | null, expires: number,
  actions: Action[], latest: number, ack: number, held: Input | null, received: number
}
function refuse(ws: WebSocket, error: string) {
  if (ws.readyState !== WebSocket.OPEN) return
  ws.send(JSON.stringify({ error }))
  ws.close(4000)
}
function parse(packet: unknown): Action | null {
  if (!Array.isArray(packet) || packet.length !== 7) return null
  const [n, forward, strafe, yaw, sprint, raise, buttons] = packet
  if (!Number.isInteger(buttons) || buttons < 0 || buttons > 7 || !Number.isInteger(n) || n < 1 || n > 0xffffffff || !Number.isFinite(forward) || Math.abs(forward) > 1 ||
    !Number.isFinite(strafe) || Math.abs(strafe) > 1 || !Number.isFinite(yaw) || Math.abs(yaw) > 1e6 ||
    typeof sprint !== 'boolean' || typeof raise !== 'boolean') return null
  return {
    n,
    input: {
      forward,
      strafe,
      yaw: Math.atan2(Math.sin(yaw), Math.cos(yaw)),
      sprint,
      raise,
      use: !!(buttons & 1),
      jump: !!(buttons & 2),
      useHeld: !!(buttons & 4),
    }
  }
}

type RoomConfig = {
  fill: boolean
  mode: GameMode
  damageRule: DamageRule
  apertureGrowth: boolean
  upstairsEnabled: boolean
}

class Manor {
  members = new Map<number, Member>()
  private round: Round
  private guests = new Map<number, Person>()
  private fill: boolean
  private mode: GameMode
  constructor(cfg: RoomConfig) {
    this.fill = cfg.fill
    this.mode = cfg.mode
    this.round = cfg.mode === 'shard-race'
      ? newShardRound({
        damageRule: cfg.damageRule,
        apertureGrowth: cfg.apertureGrowth,
        upstairsEnabled: cfg.upstairsEnabled,
      })
      : newRound()
  }
  rematch() {
    if (this.round.phase !== 'results') return
    if (this.mode === 'shard-race') {
      const people = [
        ...[...this.members.values()].filter(m => m.socket).map(m => m.person),
        ...this.guests.values()
      ]
      resetShardMatch(this.round, people)
      for (const m of this.members.values()) {
        if (!m.socket) restart(m.person, m.person.id, this.spawnList())
        m.actions = []; m.held = null
      }
      this.dirty = true
    } else {
      this.round.left = 1
    }
  }
  private tick = 0
  private dirty = false
  private spawnList() {
    return this.mode === 'shard-race' ? SHARD_SPAWNS : undefined
  }
  enter(ws: WebSocket, code: string, name: string, secret: unknown): Member | undefined {
    let member: Member | undefined
    if (secret !== undefined) {
      member = [...this.members.values()].find(m => m.token === secret)
      if (!member || (!member.socket && member.expires < performance.now())) {
        refuse(ws, 'The return window has closed. Reopen the invitation.')
        return
      }
      // Only the original socket's holder has this private per-seat return token.
      member.socket?.close(4000)
      member.actions = []
      member.held = null
      member.latest = member.ack = 0
    } else {
      if (this.members.size >= CAPACITY) {
        refuse(ws, 'All 32 places in this manor are taken.')
        return
      }
      let id = 1
      while (this.members.has(id)) id++
      // Restrict labels to printable name characters before they reach any HUD.
      const clean = name.normalize('NFKC').replace(/[^\p{L}\p{N}_ .-]/gu, '').trim().slice(0, 18)
      const person = make(id, clean || 'Guest ' + id)
      if (this.mode === 'shard-race') {
        Object.assign(person, SHARD_SPAWNS[(id - 1) % SHARD_SPAWNS.length])
      }
      member = {
        person, socket: null, token: '', expires: 0,
        actions: [], held: null, received: 0, latest: 0, ack: 0
      }
      this.members.set(id, member)
    }
    const id = member.person.id
    const others = [...this.members.values()].filter(m => m.socket && m !== member).map(m => m.person)
    if (this.guests.has(id)) {
      const evicted = this.guests.get(id)!
      if (this.round.shard) releasePlayerShards(this.round.shard, evicted, true)
      clearShardBrain(evicted)
      this.guests.delete(id)
      for (const p of others) if (p.target === id) drop(p)
    }
    placeGuest(member.person, [...others, ...this.guests.values()], this.spawnList())
    member.socket = ws
    member.token = randomBytes(24).toString('base64url')
    this.dirty = true
    ws.send(JSON.stringify({ code, me: member.person.id, token: member.token, mode: this.mode }))
    return member
  }
  leave(member: Member, explicit: boolean) {
    member.socket = null
    member.actions = []
    member.held = null
    if (this.round.shard) {
      // Immediately drop carried shard ONCE on disconnect; retire fitted pieces only on explicit leave.
      releasePlayerShards(this.round.shard, member.person, explicit)
    }
    if (explicit) this.members.delete(member.person.id)
    else member.expires = performance.now() + GRACE
    this.dirty = true
  }
  advance(now: number) {
    this.tick++
    const active: Member[] = []
    const inputs = new Map<number, Input>()
    for (const [id, m] of this.members) {
      if (!m.socket) {
        if (now >= m.expires) {
          if (this.round.shard) releasePlayerShards(this.round.shard, m.person, true)
          this.members.delete(id)
          this.dirty = true
        }
        continue
      }
      active.push(m)
      const next = m.actions.shift()
      if (next) {
        m.held = next.input
        m.ack = next.n
        m.received = this.tick
      }
      // A hidden or frozen client can't keep walking, raising or fitting indefinitely.
      inputs.set(id, next?.input ?? (m.held && this.tick - m.received < 7
        ? { ...m.held, use: false, jump: false }
        : { forward: 0, strafe: 0, yaw: m.person.yaw, sprint: false, raise: false, useHeld: false }))
    }
    if (!active.length) return
    const humans = active.map(m => m.person)
    if (this.fill) {
      const targetPop = this.mode === 'shard-race' ? 4 : 12
      const count = Math.max(0, targetPop - this.members.size)
      while (this.guests.size > count) {
        const [old] = [...this.guests.values()].sort((a, b) =>
          this.mode === 'shard-race' ? a.fitted - b.fitted : a.score - b.score)
        if (this.round.shard) releasePlayerShards(this.round.shard, old, true)
        clearShardBrain(old)
        this.guests.delete(old.id); this.dirty = true
      }
      while (this.guests.size < count) {
        let id = 1
        while (this.members.has(id) || this.guests.has(id)) id++
        const guest = make(id, 'House ' + id)
        if (this.mode === 'shard-race') {
          Object.assign(guest, SHARD_SPAWNS[(id - 1) % SHARD_SPAWNS.length])
        }
        guest.bot = true
        placeGuest(guest, [...humans, ...this.guests.values()], this.spawnList())
        this.guests.set(id, guest); this.dirty = true
      }
    }
    const people = [...humans, ...this.guests.values()]
    const before = this.round.phase, number = this.round.number
    const catches = advance(this.round, people, inputs)
    if (this.round.number !== number) {
      for (const m of this.members.values()) {
        if (!m.socket) restart(m.person, m.person.id, this.spawnList())
        m.actions = []; m.held = null
      }
    }
    if (before !== this.round.phase) this.dirty = true
    const shardEvents = this.round.shard?.shardEvents ?? []
    if (!this.dirty && !catches.length && !shardEvents.length && this.tick % 2 !== 0) return
    const roster = this.dirty ? JSON.stringify({ roster: people.map(p => [p.id, p.name]), board: this.round.board }) : null
    this.dirty = false
    const states = snapshot(this.tick, this.round, people, id => this.members.get(id)?.ack ?? 0)
    const events = catches.length || shardEvents.length
      ? JSON.stringify({
        ...(catches.length ? { catches } : {}),
        ...(shardEvents.length ? { shardEvents } : {}),
      })
      : null
    for (const m of active) {
      const ws = m.socket!
      if (ws.readyState !== WebSocket.OPEN) continue
      if (ws.bufferedAmount > 128 * 1024) { ws.terminate(); continue }
      if (roster) ws.send(roster)
      if (ws.bufferedAmount < 24 * 1024 || events || roster) ws.send(states)
      if (events) ws.send(events)
    }
  }
}

export class ManorRegistry {
  private code: () => string
  private rooms = new Map<string, Manor>()
  private last = performance.now()
  constructor(code: () => string) { this.code = code }
  advance(now: number) {
    const due = Math.floor((now - this.last) / DT)
    if (!due) return
    this.last += due * DT
    for (const [code, room] of this.rooms) {
      for (let i = 0; i < Math.min(3, due); i++) room.advance(now)
      if (!room.members.size) this.rooms.delete(code)
    }
  }
  close() {
    for (const room of this.rooms.values()) for (const member of room.members.values()) member.socket?.terminate()
    this.rooms.clear()
  }
  connect(ws: WebSocket) {
    let room: Manor | undefined, member: Member | undefined, since = performance.now(), count = 0
    const deadline = setTimeout(() => refuse(ws, 'The manor invitation timed out.'), 6000)
    ws.on('close', () => {
      clearTimeout(deadline)
      if (member?.socket === ws) room?.leave(member, false)
    })
    ws.on('message', (raw, binary) => {
      if (ws.readyState !== WebSocket.OPEN) return
      const now = performance.now()
      if (now - since >= 1000) { since = now; count = 0 }
      if (binary || ++count > 64) return refuse(ws, 'The connection could not keep up.')
      let msg
      try { msg = JSON.parse(raw.toString()) } catch { return refuse(ws, 'Invalid manor message.') }
      if (!member) {
        if (msg?.v !== VERSION || typeof msg.name !== 'string' || typeof msg.code !== 'string') return refuse(ws, 'Refresh to update Glass Bluff.')
        let code: string = msg.code
        if (!code && !msg.token) {
          if (this.rooms.size >= 32) return refuse(ws, 'The manor server is busy. Try again later.')
          do { code = this.code() } while (this.rooms.has(code))
          const mode: GameMode = msg.mode === 'shard-race' ? 'shard-race' : 'soiree'
          const damageRule: DamageRule = msg.damageRule === 'loose-only' ? 'loose-only' : 'wall-breaks-fitted'
          const apertureGrowth = msg.apertureGrowth === true
          const upstairsEnabled = msg.upstairsEnabled !== false
          this.rooms.set(code, new Manor({ fill: msg.fill === true, mode, damageRule, apertureGrowth, upstairsEnabled }))
        }
        room = this.rooms.get(code)
        if (!room) return refuse(ws, 'This manor has closed. Start another one.')
        clearTimeout(deadline)
        member = room.enter(ws, code, msg.name, msg.token)
        return
      }
      if (member.socket !== ws) return
      if (msg?.leave === true) { room!.leave(member, true); ws.close(); return }
      if (msg?.rematch === true) { room!.rematch(); return }
      const next = parse(msg)
      if (!next) return refuse(ws, 'Invalid player input.')
      if (next.n <= member.latest) return
      member.latest = next.n
      // Process at most one movement per tick, and bound backlogs during jitter.
      if (member.actions.length >= 3) member.actions.shift()
      member.actions.push(next)
    })
  }
}
