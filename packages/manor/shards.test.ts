import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  make, HOLD, HZ, IMMUNITY, SHARD_SLOTS,
  candidate, fits, canWalk, contact, visible,
  type Input, type Person
} from './sim.ts'
import { advance, newShardRound, resetShardMatch, INTERMISSION } from './round.ts'
import {
  SHARD_SPAWNS, PEDESTALS, CENTER_PEDESTALS, BALLROOM_LIGHT,
  FIT_TICKS, LIGHT_TICKS, DROP_RETURN_TICKS, SHARD_DURATION,
  releasePlayerShards
} from './shards.ts'
import { snapshot, decode } from './wire.ts'
import { HEIGHT } from './plan.ts'

const still = (yaw = 0, extra: Partial<Input> = {}): Input => ({
  yaw, forward: 0, strafe: 0, sprint: false, raise: false, ...extra
})

function shardPair(
  rule: 'wall-breaks-fitted' | 'loose-only' = 'wall-breaks-fitted',
  growth = false,
  equipped = true
) {
  const r = newShardRound({ damageRule: rule, apertureGrowth: growth })
  const a = Object.assign(make(1, 'Lark'), SHARD_SPAWNS[0], { hasCenter: equipped })
  const b = Object.assign(make(2, 'Fox'), SHARD_SPAWNS[1], { hasCenter: equipped })
  return { r, p: [a, b] }
}

test('all Entrance Hall spawns, starter centers, outer pedestals, and Ballroom light have full clearance', () => {
  for (const s of SHARD_SPAWNS) assert(fits(s.x, s.y, s.z), `spawn blocked at ${s.x},${s.z}`)
  for (const cp of CENTER_PEDESTALS) assert(fits(cp.x, cp.y, cp.z), `center pedestal blocked at ${cp.x},${cp.z}`)
  for (const ped of PEDESTALS) assert(fits(ped.x, ped.y, ped.z), `outer pedestal blocked at ${ped.x},${ped.z}`)
  assert(fits(BALLROOM_LIGHT.x, BALLROOM_LIGHT.y, BALLROOM_LIGHT.z), 'Ballroom light center must be clear')
})

test('Opening: one center per player ever, empty frames are protected from catches, and center does not count toward outer 3', () => {
  const { r, p } = shardPair('wall-breaks-fitted', false, false)
  assert.equal(p[0].hasCenter, false)
  assert.equal(p[1].hasCenter, false)

  // Empty frame cannot grab outer shard directly.
  const outer = r.shard!.shards.find(s => s.kind === 'outer' && s.pedestal === 0)!
  Object.assign(p[0], { x: outer.x, y: outer.y, z: outer.z })
  advance(r, p, new Map([[1, still(0, { use: true })]]))
  assert.equal(p[0].carrying, 0, 'empty frame must not pick up outer glass before starter center')

  // Empty frame grabs a starter center shard.
  const c0 = r.shard!.shards.find(s => s.kind === 'center' && s.pedestal === 0)!
  const c1 = r.shard!.shards.find(s => s.kind === 'center' && s.pedestal === 1)!
  Object.assign(p[0], { x: c0.x, y: c0.y, z: c0.z })
  advance(r, p, new Map([[1, still(0, { use: true, useHeld: true })]]))
  assert.equal(p[0].carrying, c0.id)
  assert.equal(p[0].fit, 0, 'holding E from pickup press must not silently start fitting')

  // While carrying center #0, cannot claim center #1.
  Object.assign(p[0], { x: c1.x, y: c1.y, z: c1.z })
  advance(r, p, new Map([[1, still(0, { use: true })]]))
  assert.equal(p[0].carrying, c0.id)

  // Fit starter center -> mirror comes alive, fitted outer count remains 0!
  for (let i = 0; i < FIT_TICKS; i++) advance(r, p, new Map([[1, still(0, { useHeld: true })]]))
  assert.equal(p[0].hasCenter, true)
  assert.equal(p[0].fitted, 0, 'starter center must not count toward 3 outer pieces')
  assert.equal(p[0].carrying, 0)

  // Once equipped, p[0] can NEVER claim another center shard!
  Object.assign(p[0], { x: c1.x, y: c1.y, z: c1.z })
  advance(r, p, new Map([[1, still(0, { use: true })]]))
  assert.equal(p[0].carrying, 0, 'equipped guest must never collect a second center')

  // Equipped p[0] cannot catch empty-frame p[1] while p[1] is getting equipped!
  Object.assign(p[0], { x: 0, y: 0, z: 16, yaw: 0 })
  Object.assign(p[1], { x: 0, y: 0, z: 12, yaw: Math.PI, hasCenter: false })
  assert.equal(candidate(p[0], p, true, false), null, 'empty-frame guest cannot be framed in opening')
  assert.equal(candidate(p[1], p, true, false), null, 'empty-frame guest cannot frame others')
})

test('Middle: first outer fit lights up upstairs rooms while keeping downstairs glass active, and catch beats same-tick fit', () => {
  const { r, p } = shardPair('wall-breaks-fitted', false, true)
  assert.equal(r.shard!.upstairsOpen, false)
  const centerOuter = r.shard!.shards.find(s => s.kind === 'outer' && s.pedestal === 0)!
  Object.assign(p[0], { x: 0, y: 0, z: 16.0, yaw: 0 })
  Object.assign(p[1], { x: centerOuter.x, y: 0, z: centerOuter.z, yaw: Math.PI })
  advance(r, p, new Map([[2, still(Math.PI, { use: true })]]))
  assert.equal(p[1].carrying, centerOuter.id)

  // Same-tick catch interrupts last-tick outer fit and drops carried outer shard!
  for (let i = 0; i < FIT_TICKS - HOLD; i++) advance(r, p, new Map([[2, still(Math.PI, { useHeld: true })]]))
  for (let i = 0; i < HOLD; i++) {
    advance(r, p, new Map([
      [1, still(0, { raise: true })],
      [2, still(Math.PI, { useHeld: true })],
    ]))
  }
  assert.equal(p[1].fitted, 0, 'catch on exact fit completion tick beats fit')
  assert.equal(p[1].carrying, 0)
  assert.equal(centerOuter.state, 'dropped')
  assert(fits(centerOuter.x, centerOuter.y, centerOuter.z) && canWalk(p[1], centerOuter))

  // Now let p[0] pick up another outer shard and fit 1/3 -> upstairs lights come on!
  const drawOuter = r.shard!.shards.find(s => s.kind === 'outer' && s.pedestal === 1)!
  Object.assign(p[0], { x: drawOuter.x, y: 0, z: drawOuter.z })
  advance(r, p, new Map([[1, still(0, { use: true })]]))
  for (let i = 0; i < FIT_TICKS; i++) advance(r, p, new Map([[1, still(0, { useHeld: true })]]))
  assert.equal(p[0].fitted, 1)
  assert.equal(r.shard!.upstairsOpen, true, 'first fitted outer shard opens upstairs lights')
  assert(r.shard!.shards.some(s => s.kind === 'outer' && s.y === HEIGHT), 'upstairs outer glass lit up')
  assert(r.shard!.shards.some(s => s.kind === 'outer' && s.y === 0), 'downstairs outer glass remains active')
})

test('Ballroom Showdown: 3/3 does not auto-win, direct catch interrupts intact, wall catch breaks outer piece, lighting wins instantly', () => {
  const { r, p } = shardPair('wall-breaks-fitted', false, true)
  const outer = r.shard!.shards.find(s => s.kind === 'outer')!
  p[0].fitted = SHARD_SLOTS - 1
  Object.assign(p[0], { x: outer.x, y: outer.y, z: outer.z })
  advance(r, p, new Map([[1, still(0, { use: true })]]))
  for (let i = 0; i < FIT_TICKS; i++) advance(r, p, new Map([[1, still(0, { useHeld: true })]]))
  assert.equal(p[0].fitted, 3)
  assert.equal(r.phase, 'playing', 'fitting 3rd outer shard readies Ballroom showdown rather than ending immediately')

  // Move p[0] into Ballroom skylight (0, 4.8, 14) and p[1] inside Ballroom with direct sightline!
  Object.assign(p[0], { x: 0, y: HEIGHT, z: 14, yaw: 0, immune: 0 })
  Object.assign(p[1], { x: 0, y: HEIGHT, z: 9.5, yaw: Math.PI, immune: 0 })
  for (let i = 0; i < HOLD; i++) {
    advance(r, p, new Map([
      [1, still(0, { useHeld: true })],
      [2, still(Math.PI, { raise: true })],
    ]))
  }
  assert.equal(p[0].light, 0, 'direct catch interrupts Ballroom lighting')
  assert.equal(p[0].fitted, 3, 'direct catch leaves 3/3 mirror intact so player can retry')
  assert.equal(r.shard!.spoilerId, 0, 'a direct catch interrupts but does not spoil')
  assert.equal(r.phase, 'playing')

  // Wall-mirror catch inside Ballroom (Mirror 14 at x=-4.87, z=7.39, nz=1) breaks 1 outer piece loose!
  p[0].immune = 0
  const watcher = { x: -6, y: HEIGHT, z: 9 }
  const hit = contact(watcher, p[0], 14)
  assert(hit, 'Ballroom Mirror 14 must reflect Ballroom center')
  const bankYaw = Math.atan2(hit.x - watcher.x, watcher.z - hit.z)
  Object.assign(p[1], watcher, { yaw: bankYaw })
  for (let i = 0; i < HOLD; i++) {
    advance(r, p, new Map([
      [1, still(0, { useHeld: true })],
      [2, still(bankYaw, { raise: true })],
    ]))
  }
  assert.equal(p[0].light, 0)
  assert.equal(p[0].fitted, 2, 'wall-mirror catch in Ballroom knocks 1 fitted outer piece loose!')
  assert.equal(r.shard!.spoilerId, p[1].id, 'a wall catch that breaks glass off a lighter is recorded as spoiling the lighting')
  assert(r.shard!.shards.some(s => s.state === 'dropped' && s.y === HEIGHT), 'broken piece lands on Ballroom floor')

  // Restore 3/3 and let p[0] hold E in the Ballroom light uninterrupted for LIGHT_TICKS -> instant win!
  p[0].fitted = 3; p[0].immune = 0
  for (let i = 0; i < LIGHT_TICKS; i++) advance(r, p, new Map([[1, still(0, { useHeld: true })]]))
  assert.equal(r.phase, 'results')
  assert.equal(r.shard!.winnerId, 1)
  assert.equal(r.shard!.draw, false)
  assert.equal(r.shard!.endReason, 'complete')

  // One-click rematch resets cleanly to round 2 with empty frames!
  resetShardMatch(r, p)
  assert.equal(r.number, 2)
  assert.equal(r.phase, 'playing')
  assert(p.every(g => !g.hasCenter && g.fitted === 0 && g.carrying === 0 && g.light === 0))
})

test('stage-dependent aperture matches fitted glass edges 1:1 when growth is enabled, and uniform 11° when disabled', () => {
  const atAngle = (deg: number) => ({ x: 8 * Math.tan(deg * Math.PI / 180), y: 0, z: 10, yaw: Math.PI })
  const a = Object.assign(make(1, 'Lark'), { x: 0, y: 0, z: 18, yaw: 0, hasCenter: true, fitted: 0 })
  const b = Object.assign(make(2, 'Fox'), atAngle(0), { hasCenter: true })

  // With apertureGrowth = true: dark backing cannot catch.
  Object.assign(b, atAngle(6.5))
  assert.equal(candidate(a, [a, b], true, true)?.target, 2)
  Object.assign(b, atAngle(8.2))
  assert.equal(candidate(a, [a, b], true, true), null, 'Stage 0 cannot catch through right dark backing')
  a.fitted = 2
  Object.assign(b, atAngle(-11.5))
  assert.equal(candidate(a, [a, b], true, true)?.target, 2)
  Object.assign(b, atAngle(8.5))
  assert.equal(candidate(a, [a, b], true, true), null, 'Stage 2 cannot catch through missing right dark wedge')
  a.fitted = 3
  Object.assign(b, atAngle(11.5))
  assert.equal(candidate(a, [a, b], true, true)?.target, 2)

  // Playtest default (apertureGrowth = false): uniform crisp 11° cone.
  a.fitted = 0
  Object.assign(b, atAngle(9.8))
  assert.equal(candidate(a, [a, b], true, false)?.target, 2)
})

test('timeout tiebreak uses fitted outer pieces only (center does not break ties), untouched drop returns, and wire v4 round-trips', () => {
  const { r, p } = shardPair('wall-breaks-fitted', false, true)
  p[0].hasCenter = true; p[0].fitted = 1; p[0].score = 50
  p[1].hasCenter = true; p[1].fitted = 1; p[1].score = 0
  r.left = 1
  advance(r, p, new Map())
  assert.equal(r.phase, 'results')
  assert.equal(r.shard!.draw, true)
  assert.equal(r.shard!.endReason, 'timeout')

  // Wire v4 full round-trip (hasCenter, fitted, fit, light, shard kind, upstairsOpen).
  const { r: r2, p: p2 } = shardPair('wall-breaks-fitted', false, true)
  r2.shard!.upstairsOpen = true
  p2[0].hasCenter = true; p2[0].fitted = 3; p2[0].light = 27
  p2[1].hasCenter = false; p2[1].carrying = 1; p2[1].fit = 12
  r2.shard!.shards[0].state = 'carried'; r2.shard!.shards[0].carrier = 2
  const buf = snapshot(91, r2, p2, () => 33)
  const dec = decode(buf.buffer, new Map([[1, 'Lark'], [2, 'Fox']]), 1)
  assert.equal(dec.people[0].hasCenter, true)
  assert.equal(dec.people[0].fitted, 3)
  assert.equal(dec.people[0].light, 27)
  assert.equal(dec.people[1].hasCenter, false)
  assert.equal(dec.people[1].fit, 12)
  assert.equal(dec.round.shard!.upstairsOpen, true)
  assert.equal(dec.round.shard!.shards[0].kind, 'center')

  // Disconnect with carried center returns it to pedestal (no floor loot, no clone).
  releasePlayerShards(r2.shard!, p2[1], false)
  assert.equal(p2[1].carrying, 0)
  assert.equal(r2.shard!.shards[0].state, 'pedestal')

  // Untouched dropped outer shard returns to pedestal after DROP_RETURN_TICKS.
  const { r: r3, p: p3 } = shardPair('loose-only', false, true)
  const dropped = r3.shard!.shards.find(s => s.kind === 'outer')!
  dropped.state = 'dropped'; dropped.settle = 0; dropped.idle = 0
  for (let i = 0; i < DROP_RETURN_TICKS; i++) advance(r3, p3, new Map())
  assert.equal(dropped.state, 'pedestal')
})

test('4 Shard Race bots play complete 3-act rounds (center -> outer -> upstairs -> Ballroom showdown) using normal controls', t => {
  let finishes = 0, firstCenterSum = 0, firstOuterSum = 0, upstairsCount = 0, catchDrops = 0, fittedBreaks = 0, steals = 0, roundSecSum = 0
  const rounds = 4
  for (let m = 0; m < rounds; m++) {
    const r = newShardRound({ damageRule: 'wall-breaks-fitted', apertureGrowth: false, upstairsEnabled: true })
    const bots: Person[] = Array.from({ length: 4 }, (_, i) =>
      Object.assign(make(i + 1, 'Bot ' + (i + 1)), SHARD_SPAWNS[(i + m) % SHARD_SPAWNS.length], { bot: true })
    )
    const dropVictim = new Map<number, number>()
    let gotCenter = false, gotOuter = false, ticks = 0
    for (let tick = 0; tick < SHARD_DURATION && r.phase === 'playing'; tick++) {
      ticks = tick + 1
      advance(r, bots, new Map())
      for (const ev of r.shard!.shardEvents) {
        if (ev.kind === 'fit_done' && ev.isCenter && !gotCenter) { gotCenter = true; firstCenterSum += tick / HZ }
        if (ev.kind === 'fit_done' && !ev.isCenter && !gotOuter) { gotOuter = true; firstOuterSum += tick / HZ }
        if (ev.kind === 'upstairs_open') upstairsCount++
        if (ev.kind === 'drop') {
          catchDrops++
          if (ev.fromFitted) fittedBreaks++
          if (ev.by > 0) dropVictim.set(ev.shardId, ev.victim)
        }
        if (ev.kind === 'pickup' && ev.shardKind === 'outer') {
          const v = dropVictim.get(ev.shardId)
          if (v && v !== ev.who) { steals++; dropVictim.delete(ev.shardId) }
        }
      }
    }
    roundSecSum += ticks / HZ
    assert(bots.every(b => b.hasCenter), 'all 4 bots must get equipped with starter center')
    if (r.phase === 'results' && r.shard!.endReason === 'complete') finishes++
  }
  t.diagnostic(`4-bot 3-act Shard Race (${rounds} rounds): ${finishes}/${rounds} Ballroom finishes, avg round ${(roundSecSum / rounds).toFixed(1)}s, first center ${(firstCenterSum / rounds).toFixed(1)}s, first outer ${(firstOuterSum / rounds).toFixed(1)}s, upstairsOpened=${upstairsCount}/${rounds}, catchDrops=${catchDrops}, fittedBreaks=${fittedBreaks}, steals=${steals}`)
  assert(finishes >= 3, 'bots must reliably complete full 3-act Ballroom Showdown rounds')
  assert.equal(upstairsCount, rounds, 'upstairs lights must open in every round')
})
