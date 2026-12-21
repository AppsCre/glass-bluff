import { HEIGHT } from './plan.ts'
import {
  HZ, HOLD, SHARD_SLOTS, DAZE, FOOLED_DAZE, RUSH,
  clear, contact, visible, fits, canWalk, route, look, panes, drop,
  type Aim, type Catch, type Input, type Mark, type Person, type Point, type Spawn
} from './sim.ts'
import { BLUFF_ID, BLUFF_TTL, canBluff, placeBluff, ghosts, type Decoy } from './bluff.ts'

// The house stirs: a short shared twist every so often so no two races play alike.
export const HOUSE = { none: 0, candles: 1, gilded: 2, silver: 3 } as const
export type HouseEvent = 0 | 1 | 2 | 3
export const FIRST_STIR = 30 * HZ, STIR_EVERY = 38 * HZ, OMEN_TICKS = 3 * HZ
export const STIR_TICKS: Record<1 | 2 | 3, number> = { 1: 11 * HZ, 2: 8 * HZ, 3: 13 * HZ }
// A golden piece is worth two. It appears in the open, so it is a fight.
export const GILDED_SPOTS = [
  { x: 0, y: 0, z: 9.4 }, { x: -12.2, y: 0, z: 0.4 }, { x: 12.2, y: 0, z: 0.4 },
  { x: 0, y: HEIGHT, z: -13.2 }, { x: 0, y: HEIGHT, z: 8.6 },
] as const

export type GameMode = 'soiree' | 'shard-race'
export type DamageRule = 'wall-breaks-fitted' | 'loose-only'
export type ShardState = 'pedestal' | 'carried' | 'dropped'
export type ShardKind = 'center' | 'outer'

export const SHARD_DURATION = 210 * HZ  // 3m 30s hard cap (2–4 min target window)
export const FIT_TICKS = 24             // 0.80s stationary hold to seat a shard
export const LIGHT_TICKS = 75           // 2.50s hold in the Ballroom light to win: long enough to be stopped
export const PICKUP_RANGE = 2.05        // metres
export const DROP_SETTLE_TICKS = 18     // 0.60s clearly followable arc + floor bounce
export const DROP_GRAB_DELAY = 6        // 0.20s before dropped shard can be grabbed
export const DROP_RETURN_TICKS = 18 * HZ // 18s untouched on floor -> return to spare pedestal
export const UPSTAIRS_FALLBACK_TICKS = 25 * HZ // upstairs lights also turn on by 25s if nobody fitted outer yet
export const RESPAWN_DELAY_TICKS = 4 * HZ

// Ballroom skylight showdown zone (Room 16, Upper Floor — 3 doorways, 2 staircases, Wall Mirror 14 inside).
export const BALLROOM_LIGHT = { x: 0, y: HEIGHT, z: 14.0, radius: 2.75 } as const

export type Pedestal = { name: string, x: number, y: number, z: number, phase: 1 | 2 }
export type CenterPedestal = { name: string, x: number, y: number, z: number }

// Starter Center pedestals framed directly in each Entrance Hall spawn's opening sightline (~5.5–8m ahead).
// Every guest spawns holding empty brass with a gleaming starter shard already in view!
export const CENTER_PEDESTALS: readonly CenterPedestal[] = [
  { name: 'Drawing Entry',      x: -9.8, y: 0, z: 14.0 },
  { name: 'Study Entry',        x:  9.8, y: 0, z: 14.0 },
  { name: 'Grand Stair West',   x: -2.2, y: 0, z:  5.4 },
  { name: 'Grand Stair East',   x:  2.2, y: 0, z:  5.4 },
  { name: 'Entrance SW Alcove', x: -5.8, y: 0, z: 15.4 },
  { name: 'Entrance SE Alcove', x:  5.8, y: 0, z: 15.4 },
  { name: 'Drawing North',      x: -9.8, y: 0, z: 12.2 },
  { name: 'Study North',        x:  9.8, y: 0, z: 12.2 },
]

// Outer Glass pedestals:
// Phase 1 (Downstairs): contested Entrance Hall center + quiet flank rooms & mirror-exposed nooks.
// Phase 2 (Upstairs Lights Come On): 3 specific tactical upstairs rooms (NOT every hallway):
//   - Moon Gallery: close to Grand Stair, exposed Upper Landing carry (Mirrors 17 & 20)
//   - Reading Room: farther West flank with 2 routes back (via Guest Chamber or Moon Gallery)
//   - Rose Suite:   farther East flank near Service Stair with 2 routes back (via Bathing Room or Linen Room)
export const PEDESTALS: readonly Pedestal[] = [
  { name: 'Entrance Hall Center', x:  0.0,  y: 0,      z:  12.2, phase: 1 },
  { name: 'Drawing Room',         x: -15.6, y: 0,      z:  14.0, phase: 1 },
  { name: 'The Study',            x:  15.2, y: 0,      z:  14.0, phase: 1 },
  { name: 'Music Room',           x: -15.2, y: 0,      z:   1.2, phase: 1 },
  { name: 'Dining Room',          x:  16.0, y: 0,      z:   3.2, phase: 1 },
  { name: 'Grand Stair West',     x: -5.2,  y: 0,      z:   1.5, phase: 1 },
  { name: 'Grand Stair East',     x:  5.2,  y: 0,      z:   1.5, phase: 1 },
  { name: 'Moon Gallery',         x:  0.0,  y: HEIGHT, z: -11.5, phase: 2 },
  { name: 'Reading Room',         x: -15.5, y: HEIGHT, z:   0.0, phase: 2 },
  { name: 'Rose Suite',           x:  14.2, y: HEIGHT, z:   3.0, phase: 2 },
]

// Everyone starts in the Entrance Hall facing directly toward a visible starter center shard.
export const SHARD_SPAWNS: readonly Spawn[] = [
  { x: -2.2, y: 0, z: 14.0, yaw: -Math.PI / 2 }, // faces Drawing Entry (-9.8, 14.0)
  { x:  2.2, y: 0, z: 14.0, yaw:  Math.PI / 2 }, // faces Study Entry (9.8, 14.0)
  { x: -1.8, y: 0, z: 11.0, yaw: -0.071 },       // faces Grand Stair West (-2.2, 5.4)
  { x:  1.8, y: 0, z: 11.0, yaw:  0.071 },       // faces Grand Stair East (2.2, 5.4)
  { x: -2.6, y: 0, z: 16.4, yaw: -1.268 },       // faces Entrance SW Alcove (-5.8, 15.4)
  { x:  2.6, y: 0, z: 16.4, yaw:  1.268 },       // faces Entrance SE Alcove (5.8, 15.4)
  { x: -1.4, y: 0, z: 12.6, yaw: -1.523 },       // faces Drawing North (-9.8, 12.2)
  { x:  1.4, y: 0, z: 12.6, yaw:  1.523 },       // faces Study North (9.8, 12.2)
  { x: -9.8, y: 0, z:  0.5, yaw:  Math.PI * 0.72 },
  { x:  9.8, y: 0, z:  0.5, yaw: -Math.PI * 0.72 },
  { x: -5.2, y: 0, z: -3.8, yaw:  Math.PI },
  { x:  5.2, y: 0, z: -3.8, yaw:  Math.PI },
]

const FIT_NOOKS: readonly Point[] = [
  { x: -5.2,  y: 0,      z:  1.5 },  // Grand Stair West (Mirror 16 trap!)
  { x:  5.2,  y: 0,      z:  1.5 },  // Grand Stair East (Mirror 19 trap!)
  { x: -14.2, y: 0,      z: 10.2 },  // Drawing Room North
  { x:  14.2, y: 0,      z: 10.6 },  // The Study alcove
  { x: -14.8, y: 0,      z: 17.4 },  // Drawing Room South
  { x:  15.5, y: 0,      z: 16.8 },  // The Study South
  { x: -12.5, y: 0,      z:  3.5 },  // Music Room SE
  { x:  14.5, y: 0,      z:  4.5 },  // Dining Room South
  { x: -13.5, y: HEIGHT, z: 11.5 },  // Guest Chamber (near Ballroom W door)
  { x:  13.5, y: HEIGHT, z: 11.5 },  // Bathing Room (near Ballroom E door)
  { x: -13.5, y: HEIGHT, z: -2.0 },  // Reading Room
  { x:  13.5, y: HEIGHT, z: -1.5 },  // Rose Suite
]

export type Shard = {
  id: number
  kind: ShardKind
  state: ShardState
  pedestal: number // index into CENTER_PEDESTALS (if center) or PEDESTALS (if outer), or -1
  carrier: number  // player id or 0
  x: number
  y: number
  z: number
  fromX: number
  fromY: number
  fromZ: number
  settle: number
  idle: number
  gilded?: boolean
  from?: number    // who last lost it, for steals
}

export type ShardEvent =
  | { kind: 'spawn', shardId: number, shardKind: ShardKind, pedestal: number, x: number, y: number, z: number }
  | { kind: 'pickup', shardId: number, shardKind: ShardKind, who: number, fromGround: boolean, x: number, y: number, z: number }
  | { kind: 'fit_start', who: number, isCenter: boolean, slot: number }
  | { kind: 'fit_cancel', who: number }
  | { kind: 'fit_done', shardId: number, who: number, isCenter: boolean, fitted: number, readyForBallroom: boolean, gilded?: boolean }
  | { kind: 'bluff', who: number, x: number, y: number, z: number }
  | { kind: 'bluff_broken', owner: number, by: number, x: number, y: number, z: number }
  | { kind: 'bluff_fade', owner: number, x: number, y: number, z: number }
  | { kind: 'omen', event: HouseEvent }
  | { kind: 'stir', event: HouseEvent, on: boolean }
  | { kind: 'drop', shardId: number, victim: number, by: number, fromFitted: boolean, x: number, y: number, z: number }
  | { kind: 'return', shardId: number, pedestal: number, x: number, y: number, z: number }
  | { kind: 'upstairs_open' }
  | { kind: 'light_start', who: number }
  | { kind: 'light_cancel', who: number, byCatch: boolean }
  | { kind: 'win', winnerId: number, draw: boolean, reason: 'complete' | 'timeout' }

export type ShardRoundState = {
  damageRule: DamageRule
  apertureGrowth: boolean
  upstairsEnabled: boolean
  upstairsOpen: boolean
  shards: Shard[]
  shardTick: number
  flanksOpen: boolean
  nextShardId: number
  respawnCooldown: number
  winnerId: number
  draw: boolean
  endReason: '' | 'complete' | 'timeout'
  spoilerId: number // the last guest whose wall catch knocked a fitted piece off someone lighting in the Ballroom
  shardEvents: ShardEvent[]
  decoys: Decoy[]
  event: HouseEvent
  eventTicks: number
  eventAt: number   // shardTick of the next stir
  eventSeq: number
}

const pickupHoldLocks = new WeakMap<object, Set<number>>()
function holdLockSet(round: object): Set<number> {
  let set = pickupHoldLocks.get(round)
  if (!set) { set = new Set(); pickupHoldLocks.set(round, set) }
  return set
}

export function initShardState(
  damageRule: DamageRule = 'wall-breaks-fitted',
  apertureGrowth = false, // Locked OFF by default for playtest per brief
  upstairsEnabled = true
): ShardRoundState {
  const shards: Shard[] = []
  let nextId = 1
  // Light up 6 distinct Starter Center routes right away (enough for 4-player playtest + spare quiet routes!).
  for (let i = 0; i < 6; i++) {
    const ped = CENTER_PEDESTALS[i]
    shards.push({
      id: nextId++,
      kind: 'center',
      state: 'pedestal',
      pedestal: i,
      carrier: 0,
      x: ped.x, y: ped.y, z: ped.z,
      fromX: ped.x, fromY: ped.y, fromZ: ped.z,
      settle: 0, idle: 0,
    })
  }
  // Light up initial Ground Floor outer shards (Entrance Hall Center + Drawing Room + The Study)
  // so equipped players immediately choose between contesting center or peeling off to a flank!
  for (const idx of [0, 1, 2]) {
    const ped = PEDESTALS[idx]
    shards.push({
      id: nextId++,
      kind: 'outer',
      state: 'pedestal',
      pedestal: idx,
      carrier: 0,
      x: ped.x, y: ped.y, z: ped.z,
      fromX: ped.x, fromY: ped.y, fromZ: ped.z,
      settle: 0, idle: 0,
    })
  }
  return {
    damageRule,
    apertureGrowth,
    upstairsEnabled,
    upstairsOpen: false,
    shards,
    shardTick: 0,
    flanksOpen: true,
    nextShardId: nextId,
    respawnCooldown: 0,
    winnerId: 0,
    draw: false,
    endReason: '',
    spoilerId: 0,
    shardEvents: [],
    decoys: [],
    event: 0,
    eventTicks: 0,
    eventAt: FIRST_STIR,
    eventSeq: 0,
  }
}

export function targetOuterShardCount(playerCount: number, upstairsOpen: boolean): number {
  const base = playerCount <= 2 ? 3 : playerCount <= 4 ? 4 : playerCount <= 8 ? 5 : 6
  return upstairsOpen ? Math.min(7, base + 2) : base
}

function allocShardId(r: ShardRoundState): number {
  const used = new Set(r.shards.map(s => s.id))
  for (let tries = 0; tries < 254; tries++) {
    const id = r.nextShardId
    r.nextShardId = r.nextShardId >= 250 ? 1 : r.nextShardId + 1
    if (!used.has(id)) return id
  }
  return r.nextShardId++
}

function pickOpenOuterPedestal(
  r: ShardRoundState,
  players: Person[],
  preferPhase?: 1 | 2
): number {
  const occupied = new Set(
    r.shards.filter(s => s.kind === 'outer' && s.state === 'pedestal').map(s => s.pedestal)
  )
  const maxPhase = r.upstairsOpen ? 2 : 1
  const collect = (phaseFilter?: 1 | 2) => {
    const list: number[] = []
    for (let i = 0; i < PEDESTALS.length; i++) {
      if (PEDESTALS[i].phase > maxPhase) continue
      if (phaseFilter && PEDESTALS[i].phase !== phaseFilter) continue
      if (!occupied.has(i)) list.push(i)
    }
    return list
  }
  let candidates = preferPhase ? collect(preferPhase) : collect()
  if (!candidates.length) candidates = collect()
  if (!candidates.length) return -1
  const clearOfGuests = candidates.filter(i => {
    const ped = PEDESTALS[i]
    return players.every(p => Math.abs(p.y - ped.y) > 1.5 || Math.hypot(p.x - ped.x, p.z - ped.z) > 3.5)
  })
  const pool = clearOfGuests.length ? clearOfGuests : candidates
  return pool[r.shardTick % pool.length]
}

function spawnOuterOnPedestal(r: ShardRoundState, pedestalIndex: number): Shard | null {
  if (pedestalIndex < 0 || pedestalIndex >= PEDESTALS.length) return null
  if (r.shards.some(s => s.kind === 'outer' && s.state === 'pedestal' && s.pedestal === pedestalIndex)) return null
  const ped = PEDESTALS[pedestalIndex]
  const shard: Shard = {
    id: allocShardId(r),
    kind: 'outer',
    state: 'pedestal',
    pedestal: pedestalIndex,
    carrier: 0,
    x: ped.x, y: ped.y, z: ped.z,
    fromX: ped.x, fromY: ped.y, fromZ: ped.z,
    settle: 0, idle: 0,
  }
  r.shards.push(shard)
  r.shardEvents.push({ kind: 'spawn', shardId: shard.id, shardKind: 'outer', pedestal: pedestalIndex, x: ped.x, y: ped.y, z: ped.z })
  return shard
}

function ensureCenterSupply(r: ShardRoundState, players: Person[]) {
  const unequipped = players.filter(p => !p.hasCenter && p.carrying === 0).length
  const availCenters = r.shards.filter(s => s.kind === 'center' && s.state === 'pedestal').length
  if (unequipped <= 0 || availCenters >= Math.min(CENTER_PEDESTALS.length, unequipped + 1)) return
  const usedPeds = new Set(r.shards.filter(s => s.kind === 'center' && s.state === 'pedestal').map(s => s.pedestal))
  for (let i = 0; i < CENTER_PEDESTALS.length; i++) {
    if (usedPeds.has(i)) continue
    const ped = CENTER_PEDESTALS[i]
    const shard: Shard = {
      id: allocShardId(r),
      kind: 'center',
      state: 'pedestal',
      pedestal: i,
      carrier: 0,
      x: ped.x, y: ped.y, z: ped.z,
      fromX: ped.x, fromY: ped.y, fromZ: ped.z,
      settle: 0, idle: 0,
    }
    r.shards.push(shard)
    r.shardEvents.push({ kind: 'spawn', shardId: shard.id, shardKind: 'center', pedestal: i, x: ped.x, y: ped.y, z: ped.z })
    break
  }
}

export function findDropSpot(victim: Point, awayFrom?: Point): Point {
  const baseAngle = awayFrom ? Math.atan2(victim.x - awayFrom.x, victim.z - awayFrom.z) : 0
  const offsets = [0, 0.55, -0.55, 1.1, -1.1, 1.65, -1.65, 2.2, -2.2, Math.PI]
  for (const dist of [1.55, 1.25, 0.95, 1.85]) {
    for (const delta of offsets) {
      const a = baseAngle + delta
      const x = Math.round((victim.x + Math.sin(a) * dist) * 100) / 100
      const z = Math.round((victim.z + Math.cos(a) * dist) * 100) / 100
      const y = victim.y
      if (y > 0.05 && y < HEIGHT - 0.05) continue
      const candidatePt = { x, y, z }
      if (fits(x, y, z) && canWalk(victim, candidatePt)) return candidatePt
    }
  }
  return { x: victim.x, y: victim.y, z: victim.z }
}

export function inBallroomLight(p: Point): boolean {
  return Math.abs(p.y - BALLROOM_LIGHT.y) < 0.5 &&
    Math.hypot(p.x - BALLROOM_LIGHT.x, p.z - BALLROOM_LIGHT.z) <= BALLROOM_LIGHT.radius
}

export function canLightBallroom(p: Person, input?: Input): boolean {
  if (!p.hasCenter || p.fitted < SHARD_SLOTS || p.carrying > 0) return false
  if (p.seat || p.vy || p.safe || p.raised) return false
  if (!inBallroomLight(p)) return false
  if (input && (input.forward || input.strafe || input.raise || input.jump)) return false
  return !p.moving
}

export function shardGrabbable(p: Person, s: Shard): boolean {
  if (p.carrying > 0 || p.seat || p.vy || p.safe) return false
  if (s.state === 'carried') return false
  // Strict one-center-per-player-ever rule:
  // - Empty frame (!hasCenter) can ONLY claim starter center shards.
  // - Equipped mirror (hasCenter) can NEVER claim a center shard again; only outer shards!
  if (s.kind === 'center' && p.hasCenter) return false
  if (s.kind === 'outer' && !p.hasCenter) return false
  if (s.kind === 'outer' && p.fitted >= SHARD_SLOTS) return false
  if (s.state === 'dropped' && s.settle > DROP_SETTLE_TICKS - DROP_GRAB_DELAY) return false
  if (Math.abs(s.y - p.y) > 1.1) return false
  if (Math.hypot(s.x - p.x, s.z - p.z) > PICKUP_RANGE) return false
  return clear(p.x, p.y + 1.1, p.z, s.x, s.y + 0.65, s.z)
}

export function nearestPickupShard(p: Person, shards: Shard[]): Shard | null {
  let best: Shard | null = null
  let bestDist = Infinity
  for (const s of shards) {
    if (!shardGrabbable(p, s)) continue
    const d = Math.hypot(s.x - p.x, s.z - p.z)
    if (d < bestDist || (d === bestDist && best && s.id < best.id)) {
      best = s
      bestDist = d
    }
  }
  return best
}

export function carryingShardOf(p: Person, shards: Shard[]): Shard | undefined {
  return p.carrying > 0 ? shards.find(s => s.id === p.carrying) : undefined
}

export function canFitShard(p: Person, shards: Shard[], input?: Input): boolean {
  const carried = carryingShardOf(p, shards)
  if (!carried) return false
  if (carried.kind === 'center' && p.hasCenter) return false
  if (carried.kind === 'outer' && (!p.hasCenter || p.fitted >= SHARD_SLOTS)) return false
  if (p.seat || p.vy || p.safe || p.raised) return false
  if (input && (input.forward || input.strafe || input.raise || input.jump)) return false
  return !p.moving
}

export type ShardHintKind =
  | '' | 'pickup_center' | 'pickup_outer' | 'need_center'
  | 'fit_center' | 'fit_outer' | 'stop_to_fit' | 'fitting'
  | 'light_ballroom' | 'stop_to_light' | 'lighting' | 'go_ballroom'

export function shardHint(p: Person, shards: Shard[]): ShardHintKind {
  if (p.light > 0) return 'lighting'
  if (p.fit > 0) return 'fitting'
  if (p.hasCenter && p.fitted >= SHARD_SLOTS && p.carrying === 0) {
    if (inBallroomLight(p)) return p.moving || p.vy || p.seat ? 'stop_to_light' : 'light_ballroom'
    return 'go_ballroom'
  }
  const carried = carryingShardOf(p, shards)
  if (carried) {
    if (p.moving || p.vy || p.seat) return 'stop_to_fit'
    return carried.kind === 'center' ? 'fit_center' : 'fit_outer'
  }
  const grab = nearestPickupShard(p, shards)
  if (grab) return grab.kind === 'center' ? 'pickup_center' : 'pickup_outer'
  // If empty-framed guest stands next to an outer shard, nudge them clearly.
  if (!p.hasCenter) {
    const nearOuter = shards.some(s =>
      s.kind === 'outer' && s.state !== 'carried' &&
      Math.abs(s.y - p.y) <= 1.1 && Math.hypot(s.x - p.x, s.z - p.z) <= PICKUP_RANGE
    )
    if (nearOuter) return 'need_center'
  }
  return ''
}

export function releasePlayerShards(r: ShardRoundState, p: Person, retiring: boolean) {
  p.fit = 0
  p.light = 0
  r.decoys = r.decoys.filter(d => d.owner !== p.id)
  if (p.carrying > 0) {
    const s = r.shards.find(sh => sh.id === p.carrying && sh.state === 'carried' && sh.carrier === p.id)
    p.carrying = 0
    if (s) {
      if (s.kind === 'center') {
        // Starter center shards return cleanly to a free center pedestal (never stolen as floor loot).
        const used = new Set(r.shards.filter(sh => sh.kind === 'center' && sh.state === 'pedestal').map(sh => sh.pedestal))
        let pedIdx = 0
        while (pedIdx < CENTER_PEDESTALS.length && used.has(pedIdx)) pedIdx++
        if (pedIdx < CENTER_PEDESTALS.length) {
          const ped = CENTER_PEDESTALS[pedIdx]
          s.state = 'pedestal'; s.pedestal = pedIdx; s.carrier = 0
          s.x = ped.x; s.y = ped.y; s.z = ped.z
          s.fromX = ped.x; s.fromY = ped.y; s.fromZ = ped.z
          s.settle = 0; s.idle = 0
        } else {
          const i = r.shards.indexOf(s)
          if (i >= 0) r.shards.splice(i, 1)
        }
      } else {
        const dest = findDropSpot(p)
        s.state = 'dropped'; s.carrier = 0; s.pedestal = -1
        s.fromX = p.x; s.fromY = p.y + 0.9; s.fromZ = p.z
        s.x = dest.x; s.y = dest.y; s.z = dest.z
        s.settle = DROP_SETTLE_TICKS; s.idle = 0; s.from = p.id
        r.shardEvents.push({
          kind: 'drop', shardId: s.id, victim: p.id, by: 0, fromFitted: false,
          x: dest.x, y: dest.y, z: dest.z
        })
      }
    }
  }
  if (retiring) {
    p.fitted = 0
    p.hasCenter = false
    p.charge = 0
  }
}

function spawnGilded(r: ShardRoundState, players: Person[]) {
  if (r.shards.some(s => s.gilded)) return
  let best: typeof GILDED_SPOTS[number] | null = null, far = -1
  for (const spot of GILDED_SPOTS) {
    if (spot.y > 0 && !r.upstairsOpen) continue
    if (!fits(spot.x, spot.y, spot.z)) continue
    // As far from everyone as possible, so nobody gets it for free.
    const d = Math.min(99, ...players.map(p => Math.hypot(p.x - spot.x, p.z - spot.z) + Math.abs(p.y - spot.y)))
    if (d > far) { far = d; best = spot }
  }
  if (!best) return
  const shard: Shard = {
    id: allocShardId(r), kind: 'outer', state: 'pedestal', pedestal: -1, carrier: 0,
    x: best.x, y: best.y, z: best.z, fromX: best.x, fromY: best.y, fromZ: best.z,
    settle: 0, idle: 0, gilded: true,
  }
  r.shards.push(shard)
  r.shardEvents.push({ kind: 'spawn', shardId: shard.id, shardKind: 'outer', pedestal: -1, x: best.x, y: best.y, z: best.z })
}

export function nextStir(r: Pick<ShardRoundState, 'eventSeq'>): 1 | 2 | 3 {
  return (1 + r.eventSeq % 3) as 1 | 2 | 3
}

function stirHouse(r: ShardRoundState, players: Person[]) {
  if (r.eventTicks > 0 && --r.eventTicks === 0) {
    r.shardEvents.push({ kind: 'stir', event: r.event, on: false })
    r.event = 0
  }
  if (r.shardTick === r.eventAt - OMEN_TICKS) r.shardEvents.push({ kind: 'omen', event: nextStir(r) })
  if (r.shardTick >= r.eventAt) {
    const event = nextStir(r)
    r.event = event
    r.eventTicks = STIR_TICKS[event]
    r.eventSeq++
    r.eventAt += STIR_EVERY
    if (event === HOUSE.gilded) spawnGilded(r, players)
    r.shardEvents.push({ kind: 'stir', event, on: true })
  }
}

// Knock a carried piece to the floor, away from whoever caught them.
function knockLoose(r: ShardRoundState, victim: Person, by: number, catcher?: Point) {
  const carried = carryingShardOf(victim, r.shards)
  if (!carried || carried.kind !== 'outer') return
  victim.carrying = 0
  const dest = findDropSpot(victim, catcher)
  carried.state = 'dropped'; carried.carrier = 0; carried.pedestal = -1
  carried.fromX = victim.x; carried.fromY = victim.y + 1.0; carried.fromZ = victim.z
  carried.x = dest.x; carried.y = dest.y; carried.z = dest.z
  carried.settle = DROP_SETTLE_TICKS; carried.idle = 0; carried.from = victim.id
  r.shardEvents.push({ kind: 'drop', shardId: carried.id, victim: victim.id, by, fromFitted: false, x: dest.x, y: dest.y, z: dest.z })
}

function openUpstairs(r: ShardRoundState, players: Person[]) {
  if (r.upstairsOpen || !r.upstairsEnabled) return
  r.upstairsOpen = true
  r.shardEvents.push({ kind: 'upstairs_open' })
  // Light up 2 specific upstairs tactical rooms right away (Moon Gallery + one flank)!
  spawnOuterOnPedestal(r, 7) // Moon Gallery (close, exposed Upper Landing carry)
  const flank = r.shardTick % 2 === 0 ? 8 : 9 // Reading Room or Rose Suite
  spawnOuterOnPedestal(r, flank)
  // Top up to phase-2 outer count if needed.
  const target = targetOuterShardCount(players.length, true)
  while (r.shards.filter(s => s.kind === 'outer' && !s.gilded).length < target) {
    const idx = pickOpenOuterPedestal(r, players, 2)
    if (idx < 0) break
    spawnOuterOnPedestal(r, idx)
  }
}

export function preCatchShards(
  r: ShardRoundState,
  players: Person[],
  inputs: Map<number, Input>,
  playing: boolean
) {
  r.shardEvents = []
  const locks = holdLockSet(r)

  for (const p of players) {
    const inp = inputs.get(p.id)
    if (!inp?.useHeld) locks.delete(p.id)
    // Empty brass frames cannot raise to frame anyone.
    if (!p.hasCenter && p.raised) {
      p.raised = false
      drop(p)
    }
  }

  const byId = new Map(players.map(p => [p.id, p]))
  for (const s of r.shards) {
    if (s.state === 'carried') {
      const owner = byId.get(s.carrier)
      if (!owner || owner.carrying !== s.id) {
        if (s.kind === 'center') {
          s.state = 'pedestal'; s.carrier = 0
        } else {
          const dest = findDropSpot({ x: s.x, y: s.y, z: s.z })
          s.state = 'dropped'; s.carrier = 0; s.pedestal = -1
          s.fromX = s.x; s.fromY = s.y + 0.8; s.fromZ = s.z
          s.x = dest.x; s.y = dest.y; s.z = dest.z
          s.settle = DROP_SETTLE_TICKS; s.idle = 0
        }
      } else {
        s.x = owner.x; s.y = owner.y; s.z = owner.z
      }
    } else if (s.state === 'dropped') {
      if (s.settle > 0) s.settle--
      if (playing) {
        s.idle++
        if (s.idle >= DROP_RETURN_TICKS && s.gilded) {
          r.shards.splice(r.shards.indexOf(s), 1)
        } else if (s.idle >= DROP_RETURN_TICKS) {
          const pedIdx = pickOpenOuterPedestal(r, players)
          if (pedIdx >= 0) {
            const ped = PEDESTALS[pedIdx]
            s.state = 'pedestal'; s.pedestal = pedIdx; s.carrier = 0
            s.x = ped.x; s.y = ped.y; s.z = ped.z
            s.fromX = ped.x; s.fromY = ped.y; s.fromZ = ped.z
            s.settle = 0; s.idle = 0
            r.shardEvents.push({ kind: 'return', shardId: s.id, pedestal: pedIdx, x: ped.x, y: ped.y, z: ped.z })
          } else {
            s.idle = DROP_RETURN_TICKS - HZ
          }
        }
      }
    }
  }

  if (playing) {
    r.shardTick++
    ensureCenterSupply(r, players)
    stirHouse(r, players)
    // Doubles fade, and new ones are left before any glass is picked up or lock sampled.
    for (let i = r.decoys.length - 1; i >= 0; i--) {
      const d = r.decoys[i]
      if (--d.ttl > 0 && byId.has(d.owner)) continue
      r.decoys.splice(i, 1)
      r.shardEvents.push({ kind: 'bluff_fade', owner: d.owner, x: d.x, y: d.y, z: d.z })
    }
    for (const p of players) {
      if (inputs.get(p.id)?.bluff && placeBluff(r.decoys, p, players)) {
        r.shardEvents.push({ kind: 'bluff', who: p.id, x: p.x, y: p.y, z: p.z })
      }
    }
    // Open upstairs lights by fallback timer if nobody has fitted an outer piece yet.
    if (!r.upstairsOpen && r.upstairsEnabled && r.shardTick >= UPSTAIRS_FALLBACK_TICKS) {
      openUpstairs(r, players)
    }
    // Keep balanced supply of downstairs + upstairs outer glass.
    if (r.respawnCooldown > 0) r.respawnCooldown--
    const outerShards = r.shards.filter(s => s.kind === 'outer' && !s.gilded)
    const targetOuter = targetOuterShardCount(players.length, r.upstairsOpen)
    if (outerShards.length < targetOuter && r.respawnCooldown <= 0) {
      const downstairsPedCount = outerShards.filter(s => s.state === 'pedestal' && s.pedestal >= 0 && PEDESTALS[s.pedestal]?.phase === 1).length
      const upstairsPedCount = outerShards.filter(s => s.state === 'pedestal' && s.pedestal >= 0 && PEDESTALS[s.pedestal]?.phase === 2).length
      // Ensure downstairs ALWAYS keeps live outer glass even after upstairs lights come on!
      const prefer: 1 | 2 | undefined = !r.upstairsOpen ? 1
        : downstairsPedCount < 2 ? 1
        : upstairsPedCount < 2 ? 2
        : undefined
      const idx = pickOpenOuterPedestal(r, players, prefer)
      if (idx >= 0) {
        spawnOuterOnPedestal(r, idx)
        r.respawnCooldown = Math.floor(RESPAWN_DELAY_TICKS / 2)
      }
    }
  }

  // Simultaneous pickup arbitration: closest valid guest wins.
  const claims = new Map<number, { p: Person, dist: number }[]>()
  for (const p of players) {
    const inp = inputs.get(p.id)
    if (!inp?.use || p.carrying > 0) continue
    const s = nearestPickupShard(p, r.shards)
    if (!s) continue
    const dist = Math.hypot(s.x - p.x, s.z - p.z)
    let list = claims.get(s.id)
    if (!list) claims.set(s.id, list = [])
    list.push({ p, dist })
  }
  for (const [shardId, list] of claims) {
    const s = r.shards.find(sh => sh.id === shardId)
    if (!s || s.state === 'carried') continue
    list.sort((a, b) => a.dist - b.dist || a.p.id - b.p.id)
    const minDist = list[0].dist
    const tied = list.filter(c => c.dist - minDist <= 0.005)
    const chosen = tied[(r.shardTick + shardId) % tied.length].p
    const fromGround = s.state === 'dropped'
    s.state = 'carried'; s.carrier = chosen.id; s.pedestal = -1; s.settle = 0; s.idle = 0
    if (fromGround && s.from && s.from !== chosen.id) chosen.steals++
    s.from = 0
    s.x = chosen.x; s.y = chosen.y; s.z = chosen.z
    chosen.carrying = s.id
    chosen.fit = 0
    chosen.light = 0
    const inp = inputs.get(chosen.id)
    if (inp?.useHeld) locks.add(chosen.id)
    r.shardEvents.push({
      kind: 'pickup', shardId: s.id, shardKind: s.kind, who: chosen.id, fromGround,
      x: chosen.x, y: chosen.y, z: chosen.z
    })
  }

  // Stationary fitting & Ballroom lighting progression (catches resolve BEFORE confirming!).
  for (const p of players) {
    const inp = inputs.get(p.id)
    const wantsHold = !!inp?.useHeld && !locks.has(p.id)
    if (wantsHold && canLightBallroom(p, inp)) {
      if (p.light === 0) {
        r.shardEvents.push({ kind: 'light_start', who: p.id })
        p.immune = 0 // stepping into the light to win gives up any protection
        p.light = p.charge ?? 0
      }
      p.light = Math.min(LIGHT_TICKS, p.light + 1)
      p.fit = 0
    } else {
      if (p.light > 0) {
        snuff(p)
        r.shardEvents.push({ kind: 'light_cancel', who: p.id, byCatch: false })
      }
      if (wantsHold && canFitShard(p, r.shards, inp)) {
        const carried = carryingShardOf(p, r.shards)!
        if (p.fit === 0) {
          r.shardEvents.push({
            kind: 'fit_start',
            who: p.id,
            isCenter: carried.kind === 'center',
            slot: carried.kind === 'center' ? 0 : p.fitted + 1
          })
        }
        p.fit = Math.min(FIT_TICKS, p.fit + 1)
      } else if (p.fit > 0) {
        p.fit = 0
        r.shardEvents.push({ kind: 'fit_cancel', who: p.id })
      }
    }
  }
}

// An interrupted mirror keeps half of its light, so a contested finale always builds towards an end.
function snuff(p: Person) {
  p.charge = p.light >> 1
  p.light = 0
}

export function postCatchShards(
  r: ShardRoundState,
  players: Person[],
  catches: Catch[],
  playing: boolean
): boolean {
  const byId = new Map(players.map(p => [p.id, p]))

  // 1. Accepted catches resolve FIRST (beats same-tick fit AND same-tick Ballroom lighting!).
  for (const c of catches) {
    const victim = byId.get(c.subject)
    const catcher = byId.get(c.who)
    // Framed a double: it shatters on the one who fell for it.
    if (c.subject > BLUFF_ID) {
      const i = r.decoys.findIndex(d => d.owner === c.subject - BLUFF_ID)
      if (i < 0 || !catcher) continue
      const [d] = r.decoys.splice(i, 1)
      catcher.daze = FOOLED_DAZE; catcher.rush = 0; catcher.raised = false
      if (catcher.fit > 0) { catcher.fit = 0; r.shardEvents.push({ kind: 'fit_cancel', who: catcher.id }) }
      if (catcher.light > 0) { snuff(catcher); r.shardEvents.push({ kind: 'light_cancel', who: catcher.id, byCatch: true }) }
      const owner = byId.get(d.owner)
      if (owner) { owner.rush = RUSH; owner.fooled++ }
      knockLoose(r, catcher, d.owner, d)
      r.shardEvents.push({ kind: 'bluff_broken', owner: d.owner, by: catcher.id, x: d.x, y: d.y, z: d.z })
      continue
    }
    if (!victim) continue
    victim.daze = DAZE; victim.rush = 0
    if (catcher) { catcher.rush = RUSH; catcher.portraits++ }
    if (victim.fit > 0) {
      victim.fit = 0
      r.shardEvents.push({ kind: 'fit_cancel', who: victim.id })
    }
    const wasLighting = victim.light > 0
    if (victim.light > 0) {
      snuff(victim)
      r.shardEvents.push({ kind: 'light_cancel', who: victim.id, byCatch: true })
    }
    const carried = carryingShardOf(victim, r.shards)
    if (carried && carried.kind === 'outer') {
      knockLoose(r, victim, c.who, catcher)
    } else if (!carried && r.damageRule === 'wall-breaks-fitted' && (c.via >= 0 || r.event === HOUSE.silver) && victim.fitted > 0) {
      // Wall-mirror catch knocks 1 fitted outer piece loose (never breaks permanent starter center!).
      victim.fitted--
      victim.charge = 0
      const dest = findDropSpot(victim, catcher)
      const ejected: Shard = {
        id: allocShardId(r),
        kind: 'outer',
        state: 'dropped',
        pedestal: -1,
        carrier: 0,
        x: dest.x, y: dest.y, z: dest.z,
        fromX: victim.x, fromY: victim.y + 1.15, fromZ: victim.z,
        settle: DROP_SETTLE_TICKS, idle: 0, from: victim.id,
      }
      r.shards.push(ejected)
      if (wasLighting) r.spoilerId = c.who
      r.shardEvents.push({
        kind: 'drop', shardId: ejected.id, victim: victim.id, by: c.who, fromFitted: true,
        x: dest.x, y: dest.y, z: dest.z
      })
    }
  }

  // 2. Confirm completed fits (Starter Center OR Outer Shard).
  for (const p of players) {
    if (p.carrying > 0 && p.fit >= FIT_TICKS) {
      const carried = carryingShardOf(p, r.shards)
      if (!carried) { p.carrying = 0; p.fit = 0; continue }
      const shardId = carried.id
      const isCenter = carried.kind === 'center'
      const gilded = !!carried.gilded
      p.carrying = 0
      p.fit = 0
      const idx = r.shards.findIndex(s => s.id === shardId)
      if (idx >= 0) r.shards.splice(idx, 1)

      if (isCenter) {
        p.hasCenter = true
        r.shardEvents.push({ kind: 'fit_done', shardId, who: p.id, isCenter: true, fitted: p.fitted, readyForBallroom: false })
      } else if (p.fitted < SHARD_SLOTS) {
        p.fitted = Math.min(SHARD_SLOTS, p.fitted + (gilded ? 2 : 1))
        const readyForBallroom = p.fitted >= SHARD_SLOTS
        r.shardEvents.push({ kind: 'fit_done', shardId, who: p.id, isCenter: false, fitted: p.fitted, readyForBallroom, gilded })
        // First fitted outer piece opens the upstairs lights!
        if (playing && !r.upstairsOpen && r.upstairsEnabled) {
          openUpstairs(r, players)
        }
        const outerCount = r.shards.filter(s => s.kind === 'outer' && !s.gilded).length
        if (outerCount < targetOuterShardCount(players.length, r.upstairsOpen)) {
          r.respawnCooldown = Math.max(r.respawnCooldown, RESPAWN_DELAY_TICKS)
        }
      }
    }
  }

  // 3. Confirm Ballroom Showdown victory (instant win when whole mirror lights up in the Ballroom!).
  const winners: Person[] = []
  for (const p of players) {
    if (p.hasCenter && p.fitted >= SHARD_SLOTS && p.light >= LIGHT_TICKS && inBallroomLight(p)) {
      winners.push(p)
    }
  }
  if (playing && winners.length > 0) {
    if (winners.length === 1) {
      r.winnerId = winners[0].id
      r.draw = false
    } else {
      r.winnerId = 0
      r.draw = true
    }
    r.endReason = 'complete'
    r.shardEvents.push({ kind: 'win', winnerId: r.winnerId, draw: r.draw, reason: 'complete' })
    return true
  }
  return false
}

export function resolveTimeoutWinner(r: ShardRoundState, players: Person[]) {
  // Most fitted OUTER pieces wins; equal progress is a draw (starter center does not break ties).
  let maxFitted = 0
  let leaders: Person[] = []
  for (const p of players) {
    if (p.fitted > maxFitted) {
      maxFitted = p.fitted
      leaders = [p]
    } else if (p.fitted === maxFitted) {
      leaders.push(p)
    }
  }
  if (maxFitted > 0 && leaders.length === 1) {
    r.winnerId = leaders[0].id
    r.draw = false
  } else {
    r.winnerId = 0
    r.draw = true
  }
  r.endReason = 'timeout'
  r.shardEvents.push({ kind: 'win', winnerId: r.winnerId, draw: r.draw, reason: 'timeout' })
}

// ---- 3-Act Shard Race Bot AI (identical Input controls & walk graph as humans) ----
type ShardBrain = {
  route: Mark[]
  goal: Point | null
  aim: Aim | null
  raiseAt: number
  until: number
  replan: number
  stuck: number
  fleeUntil: number
  nookIndex: number
  restUntil: number
  seenFitted: number
  seenCenter: boolean
  wary: number   // ticks before this bot reconsiders bluffing
  burned: number // times this bot has fallen for a double; it grows suspicious
  dazed: boolean
}
const shardBrains = new WeakMap<Person, ShardBrain>()
export function clearShardBrain(p: Person) { shardBrains.delete(p) }

// Bot pacing: bots walk to glass (they only run to escape or to stop a Ballroom lighting)
// and pause to admire each piece they fit, so a solo race lasts long enough to learn in.
export const BOT_REST = {
  center: [4 * HZ, 4 * HZ],   // after fitting the starter center
  outer: [9 * HZ, 6 * HZ],    // after each outer piece
  whole: [10 * HZ, 6 * HZ],   // after the third piece, before heading to the Ballroom
} as const
function restTicks(p: Person, kind: keyof typeof BOT_REST): number {
  const [base, span] = BOT_REST[kind]
  return base + ((p.id * 37 + p.fitted * 13) % (span + 1))
}

function seekShardTarget(p: Person, players: Person[], r: ShardRoundState, tick: number): Aim | null {
  if (!p.hasCenter) return null
  let best: Aim | null = null
  let bestScore = Infinity
  const checkBanks = (tick + p.id) % 2 === 0
  const reach = r.event === HOUSE.candles ? 7 : 17
  for (const q of players) {
    if (q === p || q.owner === p.id || !q.hasCenter || q.immune || q.safe || q.veil || Math.abs(q.y - p.y) > HEIGHT / 2) continue
    const valueBonus =
      (q.light > 0 ? -16 : 0) +
      (q.fitted >= SHARD_SLOTS ? -10 : 0) +
      (q.fit > 0 ? -9 : 0) +
      (q.carrying > 0 ? -6 : 0) +
      (r.damageRule === 'wall-breaks-fitted' && q.fitted > 0 ? -3 * q.fitted : 0)
    const d = Math.hypot(p.x - q.x, p.z - q.z)
    if (d < 0.7 || d > reach) continue
    const ang = Math.abs(look(p, q))
    const directUseful = q.light > 0 || q.carrying > 0 || q.fit > 0 || q.fitted >= SHARD_SLOTS || d < 8
    if (directUseful && ang < 1.2 && visible(p, q)) {
      const score = d + ang * 3.5 + valueBonus
      if (score < bestScore) { best = { target: q.id, via: -1 }; bestScore = score }
    }
    if (checkBanks) {
      for (const { m, i } of panes[Number(p.y > HEIGHT / 2)]) {
        if (Math.hypot(p.x - m.x, p.z - m.z) > 12 || Math.abs(look(p, m)) > 1.5) continue
        const c = contact(p, q, i)
        if (!c) continue
        const bankBonus = r.damageRule === 'wall-breaks-fitted' && q.fitted > 0 ? -6 : -2
        const score = d + Math.abs(look(p, c)) * 3 + valueBonus + bankBonus
        if (score < bestScore) { best = { target: q.id, via: i }; bestScore = score }
      }
    }
  }
  return best
}

function chooseFitNook(p: Person, players: Person[], b: ShardBrain): Point {
  let best = FIT_NOOKS[(b.nookIndex + p.id) % FIT_NOOKS.length]
  let bestScore = Infinity
  for (const nook of FIT_NOOKS) {
    const dist = Math.hypot(nook.x - p.x, nook.z - p.z) + Math.abs(nook.y - p.y) * 5
    let exposure = 0
    for (const q of players) {
      if (q === p || !q.hasCenter) continue
      const qd = Math.hypot(nook.x - q.x, nook.z - q.z) + Math.abs(nook.y - q.y) * 5
      if (qd < 14 && visible(q, nook)) exposure += 16 - qd
    }
    const score = dist + exposure * 1.4
    if (score < bestScore) { best = nook; bestScore = score }
  }
  return best
}

export function shardBot(p: Person, players: Person[], r: ShardRoundState, tick: number): Input {
  // What this bot can see: real guests and any doubles, which it cannot tell apart.
  const seen = r.decoys.length ? players.concat(ghosts(r.decoys, players)) : players
  let b = shardBrains.get(p)
  if (!b) {
    b = { route: [], goal: null, aim: null, raiseAt: 0, until: 0, replan: 0, stuck: 0, fleeUntil: 0, nookIndex: p.id * 3, restUntil: 0, seenFitted: p.fitted, seenCenter: p.hasCenter, wary: 0, burned: 0, dazed: false }
    shardBrains.set(p, b)
  }
  const inp: Input = { yaw: p.yaw, forward: 0, strafe: 0, sprint: false, raise: false, use: false, useHeld: false }

  // Mid-lighting, a bot mostly stands its ground: progress is kept, and stepping out gives it up too.
  // Now and then one loses its nerve and backs off before the rival's ring can close.
  const nervous = p.light === 0 || (p.id + Math.floor(tick / 90)) % 4 === 0
  const threat = !nervous ? undefined : players.find(q => q.target === p.id && q.lock >= (p.light > 0 ? 10 : 3) &&
    (p.light === 0 || LIGHT_TICKS - p.light > HOLD - q.lock))
  if (threat) {
    b.fleeUntil = tick + 26
    b.aim = null
    // Sometimes answer with a double. Not every time: a sure thing is no bluff.
    if (threat.lock >= 7 && tick >= b.wary && canBluff(p)) {
      b.wary = tick + BLUFF_TTL
      if ((p.id * 13 + Math.floor(tick / 90)) % 5 < 2) inp.bluff = true
    }
  }

  // Start a pause whenever this bot fits a piece.
  if (p.hasCenter && !b.seenCenter) b.restUntil = tick + restTicks(p, 'center')
  else if (p.fitted > b.seenFitted) b.restUntil = tick + restTicks(p, p.fitted >= SHARD_SLOTS ? 'whole' : 'outer')
  b.seenFitted = p.fitted
  b.seenCenter = p.hasCenter
  if (p.daze > DAZE && !b.dazed) b.burned++
  b.dazed = p.daze > DAZE
  // A rival who just slipped away: sometimes the bot smells it and lowers its mirror.
  if (b.aim) {
    const mark = players.find(q => q.id === b.aim!.target)
    if (mark?.veil && (p.id + b.burned + Math.floor(tick / 45)) % 5 < 3 + Math.min(2, b.burned)) {
      b.aim = null
      b.fleeUntil = tick + 12
    }
  }
  // Nobody dawdles while there is gold on the floor or a finale under way.
  const golden = r.shards.find(s => s.gilded && s.state !== 'carried')
  // The furthest-lit whole mirror is the one to worry about.
  const showdownLeader = players.filter(q => q !== p && q.hasCenter && q.fitted >= SHARD_SLOTS).sort((a, c) => c.light - a.light).at(0)
  // Two finales at once: only the one clearly behind gives up their own to frame the other.
  const rivalAhead = !!showdownLeader?.light && (p.light === 0 || showdownLeader.light > p.light + HOLD)
  const urgent = (!!golden && p.fitted < SHARD_SLOTS) || !!showdownLeader?.light
  const resting = !urgent && tick < b.restUntil && tick >= b.fleeUntil && p.carrying === 0

  // Someone is about to win in plain sight: drop everything and frame them.
  if (rivalAhead && showdownLeader && p.hasCenter && !p.daze && !showdownLeader.immune && !showdownLeader.veil &&
    Math.hypot(showdownLeader.x - p.x, showdownLeader.z - p.z) < 16 && visible(p, showdownLeader)) {
    const turn = look(p, showdownLeader)
    inp.yaw += Math.max(-0.2, Math.min(0.2, turn))
    inp.raise = Math.abs(turn) < 0.5
    b.aim = null
    b.route = []
    return inp
  }

  // ACT 1: Empty frame -> grab a distinct starter center shard & fit it immediately (5–10s opening)!
  if (!p.hasCenter) {
    if (p.carrying > 0) {
      if (!p.moving) { inp.useHeld = true; return inp }
      return inp
    }
    const grabbable = nearestPickupShard(p, r.shards)
    if (grabbable && grabbable.kind === 'center') {
      inp.use = true
      inp.yaw += Math.max(-0.2, Math.min(0.2, look(p, grabbable)))
      return inp
    }
    const centers = r.shards.filter(s => s.kind === 'center' && s.state === 'pedestal')
    if (centers.length && (!b.route.length || tick >= b.replan || b.stuck > 12)) {
      // Pick the closest available starter center (with tiny per-bot tie bias so 4 bots spread naturally without oscillating).
      centers.sort((a, c) => {
        const da = Math.hypot(a.x - p.x, a.z - p.z) + (a.pedestal === (p.id - 1) % CENTER_PEDESTALS.length ? -3.0 : 0)
        const dc = Math.hypot(c.x - p.x, c.z - p.z) + (c.pedestal === (p.id - 1) % CENTER_PEDESTALS.length ? -3.0 : 0)
        return da - dc
      })
      const pick = centers[0]
      b.goal = { x: pick.x, y: pick.y, z: pick.z }
      b.route = route(p, b.goal, players)
      b.replan = tick + 24
      b.stuck = 0
    }
    return followRoute(p, b, inp, true, tick)
  }

  if (resting) return restInput(p, seen, r, b, inp, tick)

  // ACT 3: Whole mirror (3/3) -> head to the Ballroom skylight and light it!
  if (p.fitted >= SHARD_SLOTS && p.carrying === 0 && !rivalAhead) {
    const closeThreat = tick < b.fleeUntil
    if (inBallroomLight(p) && !closeThreat) {
      // Leave a double in the light now and then before lighting for real.
      if (!p.light && tick >= b.wary && canBluff(p) && players.some(q => q !== p && Math.abs(q.y - p.y) < 1.5 && Math.hypot(q.x - p.x, q.z - p.z) < 12)) {
        b.wary = tick + 10 * HZ
        if (p.id % 2 === 0) {
          inp.bluff = true
          b.fleeUntil = tick + 22 // step out of the light while the double draws the eye
        }
      }
      if (!p.moving) { inp.useHeld = true; return inp }
      return inp
    }
    if (!b.route.length || tick >= b.replan || b.stuck > 12 || closeThreat) {
      // If threatened inside Ballroom, sidestep out briefly then come back in!
      const target = closeThreat
        ? { x: p.x < 0 ? -5.8 : 5.8, y: HEIGHT, z: 14.0 }
        : { x: BALLROOM_LIGHT.x, y: BALLROOM_LIGHT.y, z: BALLROOM_LIGHT.z }
      b.goal = target
      b.route = route(p, target, players)
      b.replan = tick + 18
      b.stuck = 0
    }
    return followRoute(p, b, inp, closeThreat, tick)
  }

  // ACT 2: Carrying an outer shard -> fit when clear or sprint to a fitting nook.
  if (p.carrying > 0) {
    const closeDirectRival = players.some(q =>
      q !== p && q.hasCenter && !q.immune && Math.hypot(q.x - p.x, q.z - p.z) < 9.5 && Math.abs(q.y - p.y) < 1.5 && visible(q, p)
    )
    const shouldFlee = tick < b.fleeUntil || (p.fit === 0 && closeDirectRival)
    if (!shouldFlee) {
      const atNook = b.goal && Math.hypot(b.goal.x - p.x, b.goal.z - p.z) < 1.35 && Math.abs(b.goal.y - p.y) < 1
      if (p.fit > 0 || !closeDirectRival || atNook) {
        if (!p.moving) { inp.useHeld = true; return inp }
        return inp
      }
    }
    if (!b.goal || tick >= b.replan || b.stuck > 12) {
      b.goal = chooseFitNook(p, players, b)
      b.route = route(p, b.goal, players)
      b.replan = tick + 22
      b.stuck = 0
      b.nookIndex++
    }
    return followRoute(p, b, inp, shouldFlee, tick)
  }

  // Free-handed equipped guest: grab any outer shard within range immediately!
  const grabbable = nearestPickupShard(p, r.shards)
  if (grabbable && grabbable.kind === 'outer' && tick >= b.fleeUntil) {
    inp.use = true
    inp.yaw += Math.max(-0.18, Math.min(0.18, look(p, grabbable)))
    return inp
  }

  // Opportunistic framing (especially against Ballroom lighters, whole-mirror leaders, carriers & fitters!).
  if (!b.aim && tick >= b.fleeUntil && (tick + p.id) % 4 === 0) {
    const target = seekShardTarget(p, seen, r, tick)
    if (target) {
      b.aim = target
      b.raiseAt = tick + 4 + (p.id % 5)
      b.until = b.raiseAt + 24
    }
  }
  if (b.aim && tick >= b.fleeUntil) {
    const q = seen.find(o => o.id === b.aim!.target)
    const pt = q && q.hasCenter && !q.immune && !q.safe
      ? (b.aim.via < 0 ? (visible(p, q) ? q : null) : contact(p, q, b.aim.via))
      : null
    if (pt && tick < b.until) {
      const turn = look(p, pt)
      inp.yaw += Math.max(-0.12, Math.min(0.12, turn))
      inp.raise = tick >= b.raiseAt
      b.stuck = 0
      return inp
    }
    b.aim = null
  }

  // If a rival has a WHOLE mirror (3/3), some bots rush to Ballroom to contest the showdown
  // while others stay racing to finish their own mirror!
  const shouldInterceptBallroom = !!showdownLeader &&
    (showdownLeader.light > 0 || inBallroomLight(showdownLeader) || (p.id % 2 === 0 && p.fitted < SHARD_SLOTS - 1))
  if (shouldInterceptBallroom) {
    if (!b.route.length || tick >= b.replan || b.stuck > 12) {
      // Aim for Ballroom mirror flank (-5.5, 4.8, 9.2) or east doorway (5.5, 4.8, 14) to stop the leader!
      const intercept = p.id % 2 === 0
        ? { x: -5.5, y: HEIGHT, z: 9.2 }
        : { x: 5.0, y: HEIGHT, z: 14.0 }
      b.goal = intercept
      b.route = route(p, intercept, players)
      b.replan = tick + 20
      b.stuck = 0
    }
    return followRoute(p, b, inp, showdownLeader.light > 0, tick)
  }

  // Race for best available outer shard (pedestal or floor drop, downstairs or newly-lit upstairs).
  const looseOuter = r.shards.filter(s => s.kind === 'outer' && (s.state === 'pedestal' || s.state === 'dropped'))
  if (looseOuter.length && (!b.route.length || tick >= b.replan || b.stuck > 12)) {
    looseOuter.sort((a, c) => {
      const da = Math.hypot(a.x - p.x, a.z - p.z) + Math.abs(a.y - p.y) * 3.5 - (a.state === 'dropped' ? 3.0 : 0) - (a.gilded ? 14 : 0)
      const dc = Math.hypot(c.x - p.x, c.z - p.z) + Math.abs(c.y - p.y) * 3.5 - (c.state === 'dropped' ? 3.0 : 0) - (c.gilded ? 14 : 0)
      return da - dc
    })
    const pick = looseOuter.length >= 2 && (p.id % 3 === 2) && !looseOuter[0].gilded ? looseOuter[1] : looseOuter[0]
    b.goal = { x: pick.x, y: pick.y, z: pick.z }
    b.route = route(p, b.goal, players)
    b.replan = tick + 16
    b.stuck = 0
  } else if (!b.route.length || b.stuck > 15) {
    const carrier = players.find(q => q !== p && q.hasCenter && (q.carrying > 0 || q.fitted > 0))
    const fallback = carrier
      ? { x: carrier.x, y: carrier.y, z: carrier.z }
      : { x: PEDESTALS[0].x, y: PEDESTALS[0].y, z: PEDESTALS[0].z }
    b.goal = fallback
    b.route = route(p, fallback, players)
    b.replan = tick + 20
    b.stuck = 0
  }

  return followRoute(p, b, inp, tick < b.fleeUntil, tick)
}

// A resting bot stands and looks around, and still takes a portrait if one is offered.
function restInput(p: Person, players: Person[], r: ShardRoundState, b: ShardBrain, inp: Input, tick: number): Input {
  if (!b.aim && (tick + p.id) % 4 === 0) {
    const target = seekShardTarget(p, players, r, tick)
    if (target) {
      b.aim = target
      b.raiseAt = tick + 6 + (p.id % 5)
      b.until = b.raiseAt + 24
    }
  }
  if (b.aim) {
    const q = players.find(o => o.id === b.aim!.target)
    const pt = q && q.hasCenter && !q.immune && !q.safe
      ? (b.aim.via < 0 ? (visible(p, q) ? q : null) : contact(p, q, b.aim.via))
      : null
    if (pt && tick < b.until) {
      inp.yaw += Math.max(-0.12, Math.min(0.12, look(p, pt)))
      inp.raise = tick >= b.raiseAt
      return inp
    }
    b.aim = null
  }
  inp.yaw += Math.sin((tick + p.id * 29) / 40) * 0.025
  b.route = []
  return inp
}

function followRoute(p: Person, b: ShardBrain, inp: Input, sprint: boolean, tick: number): Input {
  if (!p.moving) b.stuck++
  else b.stuck = 0
  const path = b.route
  while (path.length && Math.hypot(path[path.length - 1].x - p.x, path[path.length - 1].z - p.z) < (path.length === 1 ? 0.85 : 0.28) && Math.abs(path[path.length - 1].y - p.y) < 1.1) {
    path.pop()
  }
  if (tick % 6 === 0 && path.length > 2) {
    for (let j = Math.max(0, path.length - 8); j < path.length - 1; j++) {
      if (Math.abs(path[j].y - p.y) < 0.25 && canWalk(p, path[j])) { path.length = j + 1; break }
    }
  }
  const next = path.at(-1) ?? b.goal
  if (!next) return inp
  const delta = look(p, next)
  inp.yaw += Math.max(-0.18, Math.min(0.18, delta))
  if (Math.abs(delta) < 0.42) {
    inp.forward = 1
    inp.sprint = sprint && Math.abs(delta) < 0.25
  }
  return inp
}
