import {
  FADE, BANK_TIME, HZ, IMMUNITY, GUEST_GAP,
  step, stepMove, stepCatch, bot, useHouse, drop, restart,
  type Person, type Input, type Catch
} from './sim.ts'
import { spawns, roomId } from './plan.ts'
import {
  SHARD_DURATION, SHARD_SPAWNS,
  initShardState, preCatchShards, postCatchShards, resolveTimeoutWinner,
  shardBot, clearShardBrain,
  type DamageRule, type GameMode, type ShardRoundState
} from './shards.ts'

export const DURATION = 180 * HZ, INTERMISSION = 10 * HZ
export type Result = Pick<Person, 'id' | 'name' | 'score' | 'banks' | 'fades' | 'bot' | 'fitted' | 'carrying'>
export type Round = {
  phase: 'playing' | 'results' | 'explore' | 'waiting'
  left: number
  number: number
  open: number
  looted: number
  board: Result[]
  mode: GameMode
  shard?: ShardRoundState
}

export function newRound(explore = false): Round {
  return { phase: explore ? 'explore' : 'playing', left: DURATION, number: 1, open: 0, looted: 0, board: [], mode: 'soiree' }
}

export function newShardRound(opts?: { damageRule?: DamageRule, apertureGrowth?: boolean, explore?: boolean }): Round {
  return {
    phase: opts?.explore ? 'explore' : 'playing',
    left: SHARD_DURATION,
    number: 1,
    open: 0,
    looted: 0,
    board: [],
    mode: 'shard-race',
    shard: initShardState(opts?.damageRule ?? 'wall-breaks-fitted', opts?.apertureGrowth ?? true),
  }
}

export function standings(players: Person[], mode: GameMode = 'soiree'): Result[] {
  const rows = players.map(({ id, name, score, banks, fades, bot, fitted, carrying }) =>
    ({ id, name, score, banks, fades, bot, fitted, carrying }))
  if (mode === 'shard-race') {
    return rows.sort((a, b) => b.fitted - a.fitted || a.id - b.id)
  }
  return rows.sort((a, b) => b.score - a.score || b.banks - a.banks || a.fades - b.fades || a.id - b.id)
}

function fade(p: Person, players: Person[]) {
  const old = roomId(p.x, p.y, p.z)
  // Prefer the least crowded other room, then the largest separation.
  let best = -Infinity, slot = 0
  for (let j = 0; j < spawns.length; j++) {
    const i = (p.id + p.fades * 7 + j) % spawns.length, s = spawns[i]
    let distance = 100, nearby = 0
    for (const q of players) if (q !== p && Math.abs(s.y - q.y) < 1.74) {
      const d = Math.hypot(s.x - q.x, s.z - q.z)
      distance = Math.min(distance, d)
      if (d < 8) nearby++
    }
    if (distance < GUEST_GAP) continue
    const merit = (old === roomId(s.x, s.y, s.z) ? -200 : 0) + distance - nearby * 10
    if (merit > best) { best = merit; slot = i + 1 }
  }
  const { score, fades, banks, cool } = p
  restart(p, slot)
  Object.assign(p, { score: Math.max(0, score - 2), fades: fades + 1, banks, cool, immune: IMMUNITY })
  for (const q of players) if (q.target === p.id) drop(q)
}

export function advance(r: Round, players: Person[], inputs: Map<number, Input>): Catch[] {
  if (r.mode === 'shard-race') return advanceShardRace(r, players, inputs)
  if (r.phase === 'results') {
    if (--r.left === 0) {
      const next = r.number + 1
      Object.assign(r, newRound(), { number: next })
      for (const p of players) restart(p, 1 + (p.id - 1 + 7 * (next - 1)) % spawns.length)
    }
    return []
  }
  const solo = r.phase === 'explore'
  if (!solo) r.phase = players.length < 2 ? 'waiting' : 'playing'
  const playing = r.phase === 'playing'
  for (const p of [...players].sort((a, b) => a.id - b.id)) {
    if (p.cool) p.cool--
    if (p.safe) p.safe--
    if (p.bot) inputs.set(p.id, bot(p, players, DURATION - r.left))
    const input = inputs.get(p.id)
    if (input?.use) {
      const action = { ...input, raise: false }
      useHouse(p, players, r, action)
      inputs.set(p.id, action)
    }
  }
  const events = step(players, inputs)
  if (!playing) return events
  // Last-tick portraits count before the timer can expire.
  for (const p of players) {
    const e = events.find(e => e.who === p.id)
    if (e) {
      if (e.via >= 0) { p.score += 2; p.banks++ }
      p.fade = Math.max(p.fade, e.via >= 0 ? BANK_TIME : FADE)
    } else if (p.safe) {
      if (p.fade < FADE && p.safe % 2 === 0) p.fade++
    } else if (--p.fade <= 0) fade(p, players)
  }
  if (--r.left === 0) {
    r.phase = 'results'; r.left = INTERMISSION; r.board = standings(players, 'soiree')
    for (const p of players) { p.raised = p.moving = false; drop(p) }
  }
  return events
}

function advanceShardRace(r: Round, players: Person[], inputs: Map<number, Input>): Catch[] {
  const s = r.shard ??= initShardState()
  if (r.phase === 'results') {
    s.shardEvents = []
    if (--r.left === 0) {
      const next = r.number + 1
      const fresh = newShardRound({ damageRule: s.damageRule, apertureGrowth: s.apertureGrowth })
      Object.assign(r, fresh, { number: next })
      // Rotate symmetric opening positions cleanly between rounds so nobody keeps the exact same side.
      const ordered = [...players].sort((a, b) => a.id - b.id)
      const shift = (next - 1) % Math.max(1, ordered.length)
      for (let i = 0; i < ordered.length; i++) {
        const p = ordered[i]
        const slot = 1 + ((i + shift) % SHARD_SPAWNS.length)
        restart(p, slot, SHARD_SPAWNS)
        clearShardBrain(p)
      }
    }
    return []
  }
  const solo = r.phase === 'explore'
  if (!solo) r.phase = players.length < 2 ? 'waiting' : 'playing'
  const playing = r.phase === 'playing'
  for (const p of [...players].sort((a, b) => a.id - b.id)) {
    p.safe = 0; p.cool = 0
    if (p.bot) inputs.set(p.id, shardBot(p, players, s, s.shardTick))
  }
  // 1. Movement & raise/cancel state update.
  stepMove(players, inputs)
  // 2. Shard pickup arbitration & fit progression (before catches so catch beats same-tick fit!).
  preCatchShards(s, players, inputs, playing)
  // 3. Framing locks & catches with stage-dependent aperture.
  const catches = stepCatch(players, { shardMode: true, growth: s.apertureGrowth })
  // 4. Apply catch drops/breaks FIRST, then confirm completed fits & immediate completion win.
  const completed = postCatchShards(s, players, catches, playing)
  if (!playing) return catches
  if (completed) {
    r.phase = 'results'; r.left = INTERMISSION; r.board = standings(players, 'shard-race')
    for (const p of players) { p.raised = p.moving = false; p.fit = 0; drop(p) }
    return catches
  }
  if (--r.left === 0) {
    resolveTimeoutWinner(s, players)
    r.phase = 'results'; r.left = INTERMISSION; r.board = standings(players, 'shard-race')
    for (const p of players) { p.raised = p.moving = false; p.fit = 0; drop(p) }
  }
  return catches
}
