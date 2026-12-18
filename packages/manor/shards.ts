import { HEIGHT, roomId } from './plan.ts'
import {
  HZ, GUEST_GAP, SHARD_SLOTS,
  clear, contact, visible, fits, canWalk, route, look, panes,
  type Aim, type Catch, type Input, type Mark, type Person, type Point, type Spawn
} from './sim.ts'

export type GameMode = 'soiree' | 'shard-race'
export type DamageRule = 'wall-breaks-fitted' | 'loose-only'
export type ShardState = 'pedestal' | 'carried' | 'dropped'

export const SHARD_DURATION = 270 * HZ // 4m 30s
export const FIT_TICKS = 24            // 0.80s stationary hold at 30 Hz
export const PICKUP_RANGE = 2.05       // metres
export const DROP_SETTLE_TICKS = 18    // 0.60s clearly followable flight + bounce onto floor
export const DROP_GRAB_DELAY = 6       // 0.20s before dropped shard can be grabbed
export const DROP_RETURN_TICKS = 18 * HZ // 18s untouched on floor -> return to pedestal
export const FLANK_UNLOCK_TICKS = 4 * HZ // 4s after opening (or first pickup)
export const RESPAWN_DELAY_TICKS = 4 * HZ

export type Pedestal = { name: string, x: number, y: number, z: number, tier: number }

// Verified clearances against Bellweather Manor geometry:
// 0: Center (Entrance Hall main floor, flanked by wall mirrors 18 & 21)
// 1-2: First flanks (Drawing Room & The Study) — unlock 4s into match or on center pickup
// 3-6: Secondary loop flanks (Music Room, Dining Room, Grand Stair W/E mirror-exposed nooks)
// 7: North Winter Garden
// 8-9: Upper floor expansion pedestals for 9+ player lobbies
export const PEDESTALS: readonly Pedestal[] = [
  { name: 'Entrance Hall Center', x: 0,     y: 0,      z: 12.2,  tier: 0 },
  { name: 'Drawing Room Flank',   x: -15.6, y: 0,      z: 14.0,  tier: 1 },
  { name: 'The Study Flank',      x: 15.2,  y: 0,      z: 14.0,  tier: 1 },
  { name: 'Music Room',           x: -15.2, y: 0,      z: 1.2,   tier: 2 },
  { name: 'Dining Room',          x: 16.0,  y: 0,      z: 3.2,   tier: 2 },
  { name: 'Grand Stair West',     x: -5.2,  y: 0,      z: 1.5,   tier: 2 },
  { name: 'Grand Stair East',     x: 5.2,   y: 0,      z: 1.5,   tier: 2 },
  { name: 'Winter Garden',        x: 0,     y: 0,      z: -11.2, tier: 3 },
  { name: 'Ballroom',             x: 0,     y: HEIGHT, z: 14.0,  tier: 4 },
  { name: 'Moon Gallery',         x: 0,     y: HEIGHT, z: -12.5, tier: 4 },
]

// Symmetric ground-floor spawns with comparable travel time to Entrance Hall Center (0, 0, 12.2).
// Seats 1-2: Drawing Room / Study doors (9.96m, facing center).
// Seats 3-4: Grand Stair flanks (10.5m, facing south through grand arch).
// Seats 5-12: Symmetric flanking ring in Drawing Room, Study, Music Room, Dining Room, Grand Stair.
export const SHARD_SPAWNS: readonly Spawn[] = [
  { x: -9.8,  y: 0, z: 14.0, yaw:  Math.PI / 2 },
  { x:  9.8,  y: 0, z: 14.0, yaw: -Math.PI / 2 },
  { x: -4.8,  y: 0, z: 2.8,  yaw:  Math.PI * 0.85 },
  { x:  4.8,  y: 0, z: 2.8,  yaw: -Math.PI * 0.85 },
  { x: -13.2, y: 0, z: 10.6, yaw:  Math.PI * 0.42 },
  { x:  13.2, y: 0, z: 10.6, yaw: -Math.PI * 0.42 },
  { x: -15.2, y: 0, z: 16.8, yaw:  Math.PI * 0.58 },
  { x:  15.2, y: 0, z: 16.8, yaw: -Math.PI * 0.58 },
  { x: -9.8,  y: 0, z: 0.5,  yaw:  Math.PI * 0.72 },
  { x:  9.8,  y: 0, z: 0.5,  yaw: -Math.PI * 0.72 },
  { x: -5.2,  y: 0, z: -3.8, yaw:  Math.PI },
  { x:  5.2,  y: 0, z: -3.8, yaw:  Math.PI },
]

// Tempting fitting nooks for bots (includes cover behind doorways/sofas AND Grand Stair
// alcoves that feel tucked away but remain exposed to honest wall mirrors 16 & 19).
const FIT_NOOKS: readonly Point[] = [
  { x: -5.2,  y: 0, z: 1.5 },   // Grand Stair West (exposed via Mirror 16 from Entrance Hall!)
  { x:  5.2,  y: 0, z: 1.5 },   // Grand Stair East (exposed via Mirror 19 from Entrance Hall!)
  { x: -14.2, y: 0, z: 10.2 },  // Drawing Room North
  { x:  14.2, y: 0, z: 10.6 },  // The Study alcove (exposed via Mirror 7!)
  { x: -14.8, y: 0, z: 17.4 },  // Drawing Room South
  { x:  15.5, y: 0, z: 16.8 },  // The Study South
  { x: -12.5, y: 0, z: 3.5 },   // Music Room SE
  { x:  14.5, y: 0, z: 4.5 },   // Dining Room South
  { x: -4.2,  y: 0, z: 15.2 },  // Entrance Hall W sofa alcove
  { x:  4.2,  y: 0, z: 15.2 },  // Entrance Hall E sofa alcove
]

export type Shard = {
  id: number
  state: ShardState
  pedestal: number // 0..PEDESTALS.length-1 or -1
  carrier: number  // player id or 0
  x: number
  y: number
  z: number
  fromX: number
  fromY: number
  fromZ: number
  settle: number
  idle: number
}

export type ShardEvent =
  | { kind: 'spawn', shardId: number, pedestal: number, x: number, y: number, z: number }
  | { kind: 'pickup', shardId: number, who: number, fromGround: boolean, x: number, y: number, z: number }
  | { kind: 'fit_start', who: number, slot: number }
  | { kind: 'fit_cancel', who: number }
  | { kind: 'fit_done', shardId: number, who: number, fitted: number, final: boolean }
  | { kind: 'drop', shardId: number, victim: number, by: number, fromFitted: boolean, x: number, y: number, z: number }
  | { kind: 'return', shardId: number, pedestal: number, x: number, y: number, z: number }
  | { kind: 'win', winnerId: number, draw: boolean, reason: 'complete' | 'timeout' }

export type ShardRoundState = {
  damageRule: DamageRule
  apertureGrowth: boolean
  shards: Shard[]
  shardTick: number
  flanksOpen: boolean
  nextShardId: number
  respawnCooldown: number
  winnerId: number
  draw: boolean
  endReason: '' | 'complete' | 'timeout'
  shardEvents: ShardEvent[]
}

// Per-player guard so holding E while picking up a shard never silently starts fitting
// until E is released and pressed deliberately.
const pickupHoldLocks = new WeakMap<object, Set<number>>()
function holdLockSet(round: object): Set<number> {
  let set = pickupHoldLocks.get(round)
  if (!set) { set = new Set(); pickupHoldLocks.set(round, set) }
  return set
}

export function initShardState(
  damageRule: DamageRule = 'wall-breaks-fitted',
  apertureGrowth = true
): ShardRoundState {
  const center = PEDESTALS[0]
  const first: Shard = {
    id: 1,
    state: 'pedestal',
    pedestal: 0,
    carrier: 0,
    x: center.x,
    y: center.y,
    z: center.z,
    fromX: center.x,
    fromY: center.y,
    fromZ: center.z,
    settle: 0,
    idle: 0,
  }
  return {
    damageRule,
    apertureGrowth,
    shards: [first],
    shardTick: 0,
    flanksOpen: false,
    nextShardId: 2,
    respawnCooldown: 0,
    winnerId: 0,
    draw: false,
    endReason: '',
    shardEvents: [],
  }
}

export function targetShardCount(playerCount: number): number {
  if (playerCount <= 2) return 3
  if (playerCount <= 4) return 4
  if (playerCount <= 8) return 5
  return 6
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

function pickOpenPedestal(r: ShardRoundState, players: Person[], avoid?: Point, skipCenter = false): number {
  const playerCount = players.length
  const occupied = new Set(r.shards.filter(s => s.state === 'pedestal').map(s => s.pedestal))
  const maxTier = playerCount >= 9 ? 4 : playerCount >= 5 ? 3 : playerCount >= 3 ? 2 : 1
  const candidates: number[] = []
  for (let i = skipCenter ? 1 : 0; i < PEDESTALS.length; i++) {
    if (PEDESTALS[i].tier <= maxTier && !occupied.has(i)) candidates.push(i)
  }
  if (!candidates.length) {
    for (let i = skipCenter ? 1 : 0; i < PEDESTALS.length; i++) if (!occupied.has(i)) candidates.push(i)
  }
  if (!candidates.length) return -1
  // Prefer pedestals nobody is standing right on top of so glass never materializes directly in someone's hand.
  const clearOfGuests = candidates.filter(i => {
    const ped = PEDESTALS[i]
    return players.every(p => Math.abs(p.y - ped.y) > 1.5 || Math.hypot(p.x - ped.x, p.z - ped.z) > 3.5)
  })
  const pool = clearOfGuests.length ? clearOfGuests : candidates
  if (!avoid) return pool[r.shardTick % pool.length]
  pool.sort((a, b) => {
    const da = Math.hypot(PEDESTALS[a].x - avoid.x, PEDESTALS[a].z - avoid.z)
    const db = Math.hypot(PEDESTALS[b].x - avoid.x, PEDESTALS[b].z - avoid.z)
    return db - da
  })
  return pool[0]
}

function spawnOnPedestal(r: ShardRoundState, pedestalIndex: number): Shard | null {
  if (pedestalIndex < 0 || pedestalIndex >= PEDESTALS.length) return null
  if (r.shards.some(s => s.state === 'pedestal' && s.pedestal === pedestalIndex)) return null
  const ped = PEDESTALS[pedestalIndex]
  const shard: Shard = {
    id: allocShardId(r),
    state: 'pedestal',
    pedestal: pedestalIndex,
    carrier: 0,
    x: ped.x,
    y: ped.y,
    z: ped.z,
    fromX: ped.x,
    fromY: ped.y,
    fromZ: ped.z,
    settle: 0,
    idle: 0,
  }
  r.shards.push(shard)
  r.shardEvents.push({ kind: 'spawn', shardId: shard.id, pedestal: pedestalIndex, x: ped.x, y: ped.y, z: ped.z })
  return shard
}

// Find guaranteed reachable floor for a dropped shard, tossing it slightly clear of the victim
// (and away from the catcher when known) without ever landing inside furniture, walls, or stairs.
export function findDropSpot(victim: Point, awayFrom?: Point): Point {
  const baseAngle = awayFrom
    ? Math.atan2(victim.x - awayFrom.x, victim.z - awayFrom.z)
    : 0
  const offsets = [0, 0.55, -0.55, 1.1, -1.1, 1.65, -1.65, 2.2, -2.2, Math.PI]
  for (const dist of [1.55, 1.25, 0.95, 1.85]) {
    for (const delta of offsets) {
      const a = baseAngle + delta
      const x = Math.round((victim.x + Math.sin(a) * dist) * 100) / 100
      const z = Math.round((victim.z + Math.cos(a) * dist) * 100) / 100
      const y = victim.y
      // Avoid stair slopes for floor drops so shards settle cleanly on flat walkable flooring.
      if (y > 0.05 && y < HEIGHT - 0.05) continue
      const candidatePt = { x, y, z }
      if (fits(x, y, z) && canWalk(victim, candidatePt)) return candidatePt
    }
  }
  // Safe fallback: victim's own reachable floor position (snapped to flat floor if on stair).
  return { x: victim.x, y: victim.y, z: victim.z }
}

export function shardGrabbable(p: Person, s: Shard): boolean {
  if (p.carrying > 0 || p.seat || p.vy || p.safe) return false
  if (s.state === 'carried') return false
  if (s.state === 'dropped' && s.settle > DROP_SETTLE_TICKS - DROP_GRAB_DELAY) return false
  if (Math.abs(s.y - p.y) > 1.1) return false
  const d = Math.hypot(s.x - p.x, s.z - p.z)
  if (d > PICKUP_RANGE) return false
  // Cannot grab a shard through a solid wall or partition.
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

export function canFitShard(p: Person, input?: Input): boolean {
  if (p.carrying <= 0 || p.fitted >= SHARD_SLOTS) return false
  if (p.seat || p.vy || p.safe || p.raised) return false
  if (input && (input.forward || input.strafe || input.raise || input.jump)) return false
  return !p.moving
}

export function shardHint(p: Person, shards: Shard[]): 'pickup' | 'fit' | 'stop_to_fit' | 'fitting' | '' {
  if (p.fit > 0) return 'fitting'
  if (p.carrying > 0 && p.fitted < SHARD_SLOTS) {
    return p.moving || p.vy || p.seat ? 'stop_to_fit' : 'fit'
  }
  if (nearestPickupShard(p, shards)) return 'pickup'
  return ''
}

// Called when a player disconnects (retiring=false) or explicitly leaves / grace expires (retiring=true).
// Drops carried shard ONCE onto reachable floor. Retiring clears fitted count cleanly (no cloning).
export function releasePlayerShards(r: ShardRoundState, p: Person, retiring: boolean) {
  p.fit = 0
  if (p.carrying > 0) {
    const s = r.shards.find(sh => sh.id === p.carrying && sh.state === 'carried' && sh.carrier === p.id)
    p.carrying = 0
    if (s) {
      const dest = findDropSpot(p)
      s.state = 'dropped'
      s.carrier = 0
      s.pedestal = -1
      s.fromX = p.x; s.fromY = p.y + 0.9; s.fromZ = p.z
      s.x = dest.x; s.y = dest.y; s.z = dest.z
      s.settle = DROP_SETTLE_TICKS
      s.idle = 0
      r.shardEvents.push({
        kind: 'drop', shardId: s.id, victim: p.id, by: 0, fromFitted: false,
        x: dest.x, y: dest.y, z: dest.z
      })
    }
  }
  if (retiring) {
    p.fitted = 0
  }
}

// Pre-movement / post-movement shard phase 1:
// 1. Update carried shard coordinates, drop bounce timers, untouched floor return timers, and flank/supply spawns.
// 2. Arbitrate simultaneous pickups fairly (closest valid guest wins).
// 3. Advance stationary fitting progress (WITHOUT confirming fit yet — catches resolve first!).
export function preCatchShards(
  r: ShardRoundState,
  players: Person[],
  inputs: Map<number, Input>,
  playing: boolean
) {
  r.shardEvents = []
  const locks = holdLockSet(r)

  // Clear pickup hold lock once player releases E.
  for (const p of players) {
    const inp = inputs.get(p.id)
    if (!inp?.useHeld) locks.delete(p.id)
  }

  // Keep carried shards synced with carrier position; drop orphaned carried shards safely.
  const byId = new Map(players.map(p => [p.id, p]))
  for (const s of r.shards) {
    if (s.state === 'carried') {
      const owner = byId.get(s.carrier)
      if (!owner || owner.carrying !== s.id) {
        const dest = findDropSpot({ x: s.x, y: s.y, z: s.z })
        s.state = 'dropped'; s.carrier = 0; s.pedestal = -1
        s.fromX = s.x; s.fromY = s.y + 0.8; s.fromZ = s.z
        s.x = dest.x; s.y = dest.y; s.z = dest.z
        s.settle = DROP_SETTLE_TICKS; s.idle = 0
      } else {
        s.x = owner.x; s.y = owner.y; s.z = owner.z
      }
    } else if (s.state === 'dropped') {
      if (s.settle > 0) s.settle--
      if (playing) {
        s.idle++
        if (s.idle >= DROP_RETURN_TICKS) {
          const pedIdx = pickOpenPedestal(r, players)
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
    // Open flank pedestals shortly after start (or immediately once center shard is taken).
    const centerTaken = !r.shards.some(s => s.state === 'pedestal' && s.pedestal === 0)
    if (!r.flanksOpen && (r.shardTick >= FLANK_UNLOCK_TICKS || centerTaken)) {
      r.flanksOpen = true
      spawnOnPedestal(r, 1)
      spawnOnPedestal(r, 2)
      const target = targetShardCount(players.length)
      while (r.shards.length < target) {
        const idx = pickOpenPedestal(r, players, undefined, true)
        if (idx < 0) break
        spawnOnPedestal(r, idx)
      }
    } else if (r.flanksOpen) {
      if (r.respawnCooldown > 0) r.respawnCooldown--
      const target = targetShardCount(players.length)
      if (r.shards.length < target && r.respawnCooldown <= 0) {
        const idx = pickOpenPedestal(r, players)
        if (idx >= 0) {
          spawnOnPedestal(r, idx)
          r.respawnCooldown = Math.floor(RESPAWN_DELAY_TICKS / 2)
        }
      }
    }
  }

  // Simultaneous pickup arbitration: gather all valid claims per shard.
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
    s.state = 'carried'
    s.carrier = chosen.id
    s.pedestal = -1
    s.settle = 0
    s.idle = 0
    s.x = chosen.x; s.y = chosen.y; s.z = chosen.z
    chosen.carrying = s.id
    chosen.fit = 0
    // Prevent holding E from the pickup press from silently initiating a fit.
    const inp = inputs.get(chosen.id)
    if (inp?.useHeld) locks.add(chosen.id)
    r.shardEvents.push({
      kind: 'pickup', shardId: s.id, who: chosen.id, fromGround,
      x: chosen.x, y: chosen.y, z: chosen.z
    })
  }

  // Stationary fit progression (does NOT confirm yet; catches on this tick can still interrupt!).
  for (const p of players) {
    const inp = inputs.get(p.id)
    const wantsFit = !!inp?.useHeld && !locks.has(p.id)
    if (wantsFit && canFitShard(p, inp)) {
      if (p.fit === 0) {
        r.shardEvents.push({ kind: 'fit_start', who: p.id, slot: p.fitted + 1 })
      }
      p.fit = Math.min(FIT_TICKS, p.fit + 1)
    } else if (p.fit > 0) {
      // Voluntary cancel: keep carried shard!
      p.fit = 0
      r.shardEvents.push({ kind: 'fit_cancel', who: p.id })
    }
  }
}

// Post-catch shard phase 2:
// 1. Apply accepted catches FIRST (interrupts any in-progress fit, including same-tick completion!).
//    - Loose shard dropped first.
//    - Otherwise, in 'wall-breaks-fitted' mode, a wall-mirror catch (via >= 0) dislodges 1 fitted outer shard.
//    - Permanent center piece is never broken. At most 1 piece lost per catch.
// 2. Confirm completed fits for un-caught players.
// 3. Check immediate completion win (simultaneous final fits on the same tick = Draw!).
export function postCatchShards(
  r: ShardRoundState,
  players: Person[],
  catches: Catch[],
  playing: boolean
): boolean {
  const byId = new Map(players.map(p => [p.id, p]))

  // 1. Resolve catches before confirming fits (catch beats same-tick fit!).
  for (const c of catches) {
    const victim = byId.get(c.subject)
    const catcher = byId.get(c.who)
    if (!victim) continue
    if (victim.fit > 0) {
      victim.fit = 0
      r.shardEvents.push({ kind: 'fit_cancel', who: victim.id })
    }
    if (victim.carrying > 0) {
      const s = r.shards.find(sh => sh.id === victim.carrying && sh.state === 'carried')
      victim.carrying = 0
      if (s) {
        const dest = findDropSpot(victim, catcher)
        s.state = 'dropped'
        s.carrier = 0
        s.pedestal = -1
        s.fromX = victim.x; s.fromY = victim.y + 1.0; s.fromZ = victim.z
        s.x = dest.x; s.y = dest.y; s.z = dest.z
        s.settle = DROP_SETTLE_TICKS
        s.idle = 0
        r.shardEvents.push({
          kind: 'drop', shardId: s.id, victim: victim.id, by: c.who, fromFitted: false,
          x: dest.x, y: dest.y, z: dest.z
        })
      }
    } else if (r.damageRule === 'wall-breaks-fitted' && c.via >= 0 && victim.fitted > 0) {
      victim.fitted--
      const dest = findDropSpot(victim, catcher)
      const ejected: Shard = {
        id: allocShardId(r),
        state: 'dropped',
        pedestal: -1,
        carrier: 0,
        x: dest.x,
        y: dest.y,
        z: dest.z,
        fromX: victim.x,
        fromY: victim.y + 1.15,
        fromZ: victim.z,
        settle: DROP_SETTLE_TICKS,
        idle: 0,
      }
      r.shards.push(ejected)
      r.shardEvents.push({
        kind: 'drop', shardId: ejected.id, victim: victim.id, by: c.who, fromFitted: true,
        x: dest.x, y: dest.y, z: dest.z
      })
    }
  }

  // 2. Confirm completed fits.
  const finishers: Person[] = []
  for (const p of players) {
    if (p.carrying > 0 && p.fit >= FIT_TICKS && p.fitted < SHARD_SLOTS) {
      const shardId = p.carrying
      p.fitted++
      p.carrying = 0
      p.fit = 0
      const idx = r.shards.findIndex(s => s.id === shardId)
      if (idx >= 0) r.shards.splice(idx, 1)
      const final = p.fitted >= SHARD_SLOTS
      r.shardEvents.push({ kind: 'fit_done', shardId, who: p.id, fitted: p.fitted, final })
      if (final) finishers.push(p)
      else if (r.shards.length < targetShardCount(players.length)) {
        r.respawnCooldown = Math.max(r.respawnCooldown, RESPAWN_DELAY_TICKS)
      }
    }
  }

  // 3. Immediate completion victory (or draw on truly simultaneous final fits).
  if (playing && finishers.length > 0) {
    if (finishers.length === 1) {
      r.winnerId = finishers[0].id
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

// ---- Shard Race Bot AI (uses identical Input controls & walk graph as humans) ----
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
}
const shardBrains = new WeakMap<Person, ShardBrain>()
export function clearShardBrain(p: Person) { shardBrains.delete(p) }

function seekShardTarget(p: Person, players: Person[], r: ShardRoundState, tick: number): Aim | null {
  let best: Aim | null = null
  let bestScore = Infinity
  const checkBanks = (tick + p.id) % 2 === 0
  for (const q of players) {
    if (q === p || q.immune || q.safe || Math.abs(q.y - p.y) > HEIGHT / 2) continue
    // Prioritize fitting guests, carriers, and (in wall-breaks-fitted) leaders with fitted shards!
    const valueBonus =
      (q.fit > 0 ? -9 : 0) +
      (q.carrying > 0 ? -6 : 0) +
      (r.damageRule === 'wall-breaks-fitted' && q.fitted > 0 ? -3 * q.fitted : 0)
    const d = Math.hypot(p.x - q.x, p.z - q.z)
    if (d < 0.7 || d > 17) continue
    const ang = Math.abs(look(p, q))
    // Direct shot: especially tempting when victim is carrying or fitting!
    const directUseful = q.carrying > 0 || q.fit > 0 || d < 8
    if (directUseful && ang < 1.2 && visible(p, q)) {
      const score = d + ang * 3.5 + valueBonus
      if (score < bestScore) { best = { target: q.id, via: -1 }; bestScore = score }
    }
    if (checkBanks) {
      for (const { m, i } of panes[Number(p.y > HEIGHT / 2)]) {
        if (Math.hypot(p.x - m.x, p.z - m.z) > 12 || Math.abs(look(p, m)) > 1.5) continue
        const c = contact(p, q, i)
        if (!c) continue
        // Wall-mirror shots are extra valuable when victim has fitted glass!
        const bankBonus = r.damageRule === 'wall-breaks-fitted' && q.fitted > 0 ? -5 : -2
        const score = d + Math.abs(look(p, c)) * 3 + valueBonus + bankBonus
        if (score < bestScore) { best = { target: q.id, via: i }; bestScore = score }
      }
    }
  }
  return best
}

function chooseFitNook(p: Person, players: Person[], b: ShardBrain): Point {
  // Prefer a nearby nook that minimizes immediate direct exposure to close rivals.
  let best = FIT_NOOKS[(b.nookIndex + p.id) % FIT_NOOKS.length]
  let bestScore = Infinity
  for (const nook of FIT_NOOKS) {
    const dist = Math.hypot(nook.x - p.x, nook.z - p.z)
    let exposure = 0
    for (const q of players) {
      if (q === p) continue
      const qd = Math.hypot(nook.x - q.x, nook.z - q.z)
      if (qd < 14 && visible(q, nook)) exposure += 16 - qd
    }
    const score = dist + exposure * 1.4
    if (score < bestScore) { best = nook; bestScore = score }
  }
  return best
}

export function shardBot(p: Person, players: Person[], r: ShardRoundState, tick: number): Input {
  let b = shardBrains.get(p)
  if (!b) {
    b = { route: [], goal: null, aim: null, raiseAt: 0, until: 0, replan: 0, stuck: 0, fleeUntil: 0, nookIndex: p.id * 3 }
    shardBrains.set(p, b)
  }
  const inp: Input = { yaw: p.yaw, forward: 0, strafe: 0, sprint: false, raise: false, use: false, useHeld: false }

  // Detect active threat (someone locking onto this bot).
  const threat = players.find(q => q.target === p.id && q.lock >= 3)
  if (threat) {
    b.fleeUntil = tick + 28
    b.aim = null
  }

  // 1. If carrying a shard: either fit it (when safe/at nook) or sprint to a fitting spot!
  if (p.carrying > 0 && p.fitted < SHARD_SLOTS) {
    const closeDirectRival = players.some(q =>
      q !== p && !q.immune && Math.hypot(q.x - p.x, q.z - p.z) < 9.5 && visible(q, p)
    )
    const shouldFlee = tick < b.fleeUntil || (p.fit === 0 && closeDirectRival)
    if (!shouldFlee) {
      // If already fitting or at a reasonably safe spot (no close direct sightline or at nook), hold E to fit!
      const atNook = b.goal && Math.hypot(b.goal.x - p.x, b.goal.z - p.z) < 1.35
      if (p.fit > 0 || !closeDirectRival || atNook) {
        if (!p.moving) {
          inp.useHeld = true
          return inp
        }
        // Stop moving this tick so next tick can start fitting cleanly.
        return inp
      }
    }
    // Need to move to a safer nook.
    if (!b.goal || tick >= b.replan || b.stuck > 12) {
      b.goal = chooseFitNook(p, players, b)
      b.route = route(p, b.goal, players)
      b.replan = tick + 24
      b.stuck = 0
      b.nookIndex++
    }
    return followRoute(p, b, inp, true, tick)
  }

  // 2. Free-handed: grab any shard already within pickup range immediately!
  const grabbable = nearestPickupShard(p, r.shards)
  if (grabbable && tick >= b.fleeUntil) {
    inp.use = true
    inp.yaw += Math.max(-0.18, Math.min(0.18, look(p, grabbable)))
    return inp
  }

  // 3. Opportunistic framing (especially against carriers, fitters, or mirror-exposed leaders).
  if (!b.aim && tick >= b.fleeUntil && (tick + p.id) % 5 === 0) {
    const target = seekShardTarget(p, players, r, tick)
    if (target) {
      b.aim = target
      b.raiseAt = tick + 5 + (p.id % 5)
      b.until = b.raiseAt + 24
    }
  }
  if (b.aim && tick >= b.fleeUntil) {
    const q = players.find(o => o.id === b.aim!.target)
    const pt = q && !q.immune && !q.safe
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

  // 4. Race for best available shard (pedestal or dropped).
  const loose = r.shards.filter(s => s.state === 'pedestal' || s.state === 'dropped')
  if (loose.length && (!b.route.length || tick >= b.replan || b.stuck > 12)) {
    loose.sort((a, c) => {
      // Slight bias toward nearby floor drops (exciting steal scramble!) and reachable floor.
      const da = Math.hypot(a.x - p.x, a.z - p.z) + Math.abs(a.y - p.y) * 3 - (a.state === 'dropped' ? 2.5 : 0)
      const dc = Math.hypot(c.x - p.x, c.z - p.z) + Math.abs(c.y - p.y) * 3 - (c.state === 'dropped' ? 2.5 : 0)
      return da - dc
    })
    // Spread bots slightly when 3+ loose shards exist so they don't all form a single conga line.
    const pick = loose.length >= 2 && (p.id % 3 === 2) ? loose[1] : loose[0]
    b.goal = { x: pick.x, y: pick.y, z: pick.z }
    b.route = route(p, b.goal, players)
    b.replan = tick + 16
    b.stuck = 0
  } else if (!b.route.length || b.stuck > 15) {
    // No loose shards right now: hunt a carrier or patrol Entrance Hall.
    const carrier = players.find(q => q !== p && (q.carrying > 0 || q.fitted > 0))
    const fallback = carrier
      ? { x: carrier.x, y: carrier.y, z: carrier.z }
      : { x: PEDESTALS[0].x, y: PEDESTALS[0].y, z: PEDESTALS[0].z }
    b.goal = fallback
    b.route = route(p, fallback, players)
    b.replan = tick + 20
    b.stuck = 0
  }

  return followRoute(p, b, inp, true, tick)
}

function followRoute(p: Person, b: ShardBrain, inp: Input, sprint: boolean, tick: number): Input {
  if (!p.moving) b.stuck++
  else b.stuck = 0
  const path = b.route
  while (path.length && Math.hypot(path[path.length - 1].x - p.x, path[path.length - 1].z - p.z) < (path.length === 1 ? 0.85 : 0.28)) {
    path.pop()
  }
  if (tick % 6 === 0 && path.length > 2) {
    for (let j = Math.max(0, path.length - 8); j < path.length - 1; j++) {
      if (canWalk(p, path[j])) { path.length = j + 1; break }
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
