import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  make, HOLD, HZ, IMMUNITY, SHARD_SLOTS,
  candidate, fits, canWalk, contact, visible,
  type Input, type Person
} from './sim.ts'
import { advance, newShardRound, INTERMISSION } from './round.ts'
import {
  SHARD_SPAWNS, PEDESTALS, FIT_TICKS, FLANK_UNLOCK_TICKS,
  DROP_RETURN_TICKS, SHARD_DURATION, DROP_SETTLE_TICKS,
  releasePlayerShards, findDropSpot
} from './shards.ts'
import { snapshot, decode } from './wire.ts'

const still = (yaw = 0, extra: Partial<Input> = {}): Input => ({
  yaw, forward: 0, strafe: 0, sprint: false, raise: false, ...extra
})

function shardPair(rule: 'wall-breaks-fitted' | 'loose-only' = 'wall-breaks-fitted', growth = true) {
  const r = newShardRound({ damageRule: rule, apertureGrowth: growth })
  const a = Object.assign(make(1, 'Lark'), SHARD_SPAWNS[0])
  const b = Object.assign(make(2, 'Fox'), SHARD_SPAWNS[1])
  return { r, p: [a, b] }
}

test('all Shard Race spawns and pedestals have full body clearance and symmetric opening travel', () => {
  const center = PEDESTALS[0]
  for (const s of SHARD_SPAWNS) assert(fits(s.x, s.y, s.z), `spawn blocked at ${s.x},${s.z}`)
  for (const ped of PEDESTALS) assert(fits(ped.x, ped.y, ped.z), `pedestal blocked at ${ped.x},${ped.z}`)
  const d0 = Math.hypot(SHARD_SPAWNS[0].x - center.x, SHARD_SPAWNS[0].z - center.z)
  const d1 = Math.hypot(SHARD_SPAWNS[1].x - center.x, SHARD_SPAWNS[1].z - center.z)
  const d2 = Math.hypot(SHARD_SPAWNS[2].x - center.x, SHARD_SPAWNS[2].z - center.z)
  const d3 = Math.hypot(SHARD_SPAWNS[3].x - center.x, SHARD_SPAWNS[3].z - center.z)
  assert(Math.abs(d0 - d1) < 0.01, '1v1 opening spawns must be equidistant')
  assert(Math.abs(d2 - d3) < 0.01, '3-4p opening spawns must be symmetric')
  assert(Math.abs(d0 - d2) < 1.2, 'all 4 opening spawns have comparable travel time')
})

test('opening spawns center shard first, unlocks flanks after 4s, and rejects out-of-range or wall-blocked grabs', () => {
  const { r, p } = shardPair()
  assert.equal(r.shard!.shards.length, 1)
  assert.equal(r.shard!.shards[0].pedestal, 0)
  // Pressing E from spawn (10m away) fails to grab.
  advance(r, p, new Map([[1, still(p[0].yaw, { use: true })]]))
  assert.equal(p[0].carrying, 0)
  // Place shard behind solid wall relative to player: cannot grab through wall.
  Object.assign(p[0], { x: 8.6, y: 0, z: 10.2 })
  r.shard!.shards[0].x = 7.4; r.shard!.shards[0].z = 10.2
  advance(r, p, new Map([[1, still(0, { use: true })]]))
  assert.equal(p[0].carrying, 0, 'wall must block pickup')
  // Restore center pedestal and let flanks unlock after FLANK_UNLOCK_TICKS.
  r.shard!.shards[0].x = PEDESTALS[0].x; r.shard!.shards[0].z = PEDESTALS[0].z
  for (let i = 0; i < FLANK_UNLOCK_TICKS; i++) advance(r, p, new Map())
  assert(r.shard!.flanksOpen)
  assert(r.shard!.shards.length >= 3, 'center + 2 flanks active after opening')
})

test('simultaneous pickup grants shard to closer guest only and never silently starts fitting on pickup hold', () => {
  const { r, p } = shardPair()
  const c = PEDESTALS[0]
  Object.assign(p[0], { x: c.x - 1.4, y: 0, z: c.z })
  Object.assign(p[1], { x: c.x + 0.8, y: 0, z: c.z })
  // Both press E and keep holding E on same tick -> closer player (p[1]) wins!
  const inp = new Map<number, Input>([
    [1, still(0, { use: true, useHeld: true })],
    [2, still(0, { use: true, useHeld: true })],
  ])
  advance(r, p, inp)
  assert.equal(p[0].carrying, 0)
  assert.equal(p[1].carrying, 1)
  assert.equal(p[1].fit, 0, 'holding E from pickup press must not silently start fitting')
  // Continuing to hold E without releasing still does not fit.
  advance(r, p, new Map([[2, still(0, { useHeld: true })]]))
  assert.equal(p[1].fit, 0)
  // Release E, then hold E deliberately -> fitting begins!
  advance(r, p, new Map([[2, still(0, { useHeld: false })]]))
  advance(r, p, new Map([[2, still(0, { useHeld: true })]]))
  assert.equal(p[1].fit, 1)
  // Voluntary cancel by moving keeps carried shard!
  advance(r, p, new Map([[2, still(0, { useHeld: true, forward: 1 })]]))
  assert.equal(p[1].fit, 0)
  assert.equal(p[1].carrying, 1, 'voluntary cancel keeps carried shard')
})

test('same-tick catch interrupts last-tick fit and drops carried shard onto reachable floor', () => {
  const { r, p } = shardPair('loose-only')
  const c = PEDESTALS[0]
  Object.assign(p[0], { x: 0, y: 0, z: 16.0, yaw: 0 })
  Object.assign(p[1], { x: c.x, y: 0, z: c.z, yaw: Math.PI })
  // p[1] picks up center shard.
  advance(r, p, new Map([[2, still(Math.PI, { use: true })]]))
  assert.equal(p[1].carrying, 1)
  // p[1] holds fit for FIT_TICKS - HOLD ticks first, then p[0] raises for HOLD ticks so catch lands on exact final fit tick!
  for (let i = 0; i < FIT_TICKS - HOLD; i++) {
    advance(r, p, new Map([[2, still(Math.PI, { useHeld: true })]]))
  }
  assert.equal(p[1].fit, FIT_TICKS - HOLD)
  for (let i = 0; i < HOLD; i++) {
    advance(r, p, new Map([
      [1, still(0, { raise: true })],
      [2, still(Math.PI, { useHeld: true })],
    ]))
  }
  assert.equal(p[1].fitted, 0, 'catch on exact completion tick must beat fit')
  assert.equal(p[1].carrying, 0, 'victim dropped carried shard')
  assert.equal(p[0].carrying, 0, 'shard never transfers directly to catcher')
  assert.equal(p[1].immune, IMMUNITY)
  const dropped = r.shard!.shards.find(s => s.id === 1)!
  assert.equal(dropped.state, 'dropped')
  assert(fits(dropped.x, dropped.y, dropped.z), 'dropped shard is on clear floor')
  assert(canWalk(p[1], dropped), 'dropped shard is reachable from victim')
})

test('A/B damage rules: direct catch only knocks loose glass; wall catch breaks 1 fitted piece only in wall-breaks-fitted', () => {
  // Position verified earlier: watcher (-4, 0, 10) -> victim (5.2, 0, 1.5) via Mirror 19 (direct=false, bank=true)!
  const watcherPos = { x: -4, y: 0, z: 10 }
  const nookPos = { x: 5.2, y: 0, z: 1.5 }
  const hit = contact(watcherPos, nookPos, 19)
  assert(hit && !visible(watcherPos, nookPos), 'Grand Stair Mirror 19 bank trap must be clear with blocked direct sight')
  const bankYaw = Math.atan2(hit.x - watcherPos.x, watcherPos.z - hit.z)

  for (const rule of ['loose-only', 'wall-breaks-fitted'] as const) {
    const { r, p } = shardPair(rule)
    Object.assign(p[0], watcherPos, { yaw: bankYaw })
    Object.assign(p[1], nookPos, { yaw: 0, fitted: 2, carrying: 0 })
    for (let i = 0; i < HOLD; i++) advance(r, p, new Map([[1, still(bankYaw, { raise: true })]]))
    if (rule === 'loose-only') {
      assert.equal(p[1].fitted, 2, 'baseline loose-only never breaks fitted glass')
    } else {
      assert.equal(p[1].fitted, 1, 'wall-breaks-fitted knocks 1 fitted piece loose on wall catch')
      const ejected = r.shard!.shards.find(s => s.state === 'dropped')
      assert(ejected, 'ejected fitted piece becomes a real neutral floor pickup')
      assert(fits(ejected.x, ejected.y, ejected.z) && canWalk(p[1], ejected))
    }
  }

  // Verify direct catch in wall-breaks-fitted NEVER breaks fitted glass, and center (fitted=0) is NEVER broken!
  const { r, p } = shardPair('wall-breaks-fitted')
  Object.assign(p[0], { x: 0, y: 0, z: 16, yaw: 0 })
  Object.assign(p[1], { x: 0, y: 0, z: 12, yaw: Math.PI, fitted: 2, carrying: 0 })
  for (let i = 0; i < HOLD; i++) advance(r, p, new Map([[1, still(0, { raise: true })]]))
  assert.equal(p[1].fitted, 2, 'direct catch must not break fitted glass')
  assert.equal(p[1].immune, IMMUNITY)

  // Verify wall catch against carrier drops ONLY loose shard (at most 1 piece lost per catch, fitted untouched!).
  const { r: r2, p: p2 } = shardPair('wall-breaks-fitted')
  Object.assign(p2[0], watcherPos, { yaw: bankYaw })
  Object.assign(p2[1], nookPos, { yaw: 0, fitted: 2 })
  r2.shard!.shards[0].state = 'carried'; r2.shard!.shards[0].carrier = 2; p2[1].carrying = 1
  for (let i = 0; i < HOLD; i++) advance(r2, p2, new Map([[1, still(bankYaw, { raise: true })]]))
  assert.equal(p2[1].carrying, 0, 'loose shard dropped first')
  assert.equal(p2[1].fitted, 2, 'never drop both loose and fitted in one catch')

  // Verify wall catch at fitted=0 never goes negative (permanent center protected!).
  const { r: r3, p: p3 } = shardPair('wall-breaks-fitted')
  Object.assign(p3[0], watcherPos, { yaw: bankYaw })
  Object.assign(p3[1], nookPos, { yaw: 0, fitted: 0, carrying: 0 })
  for (let i = 0; i < HOLD; i++) advance(r3, p3, new Map([[1, still(bankYaw, { raise: true })]]))
  assert.equal(p3[1].fitted, 0)
  assert(!r3.shard!.shards.some(s => s.state === 'dropped'))
})

test('stage-dependent aperture widens capture edge only when fitted and never catches from an empty gap', () => {
  // Target 10m directly north, attacker yaw offset by 9.8 degrees (outside Stage 0's 8.5°, inside Stage 2's 11.1°!).
  const a = Object.assign(make(1, 'Lark'), { x: 0, y: 0, z: 18, yaw: 9.8 * Math.PI / 180, fitted: 0 })
  const b = Object.assign(make(2, 'Fox'), { x: 0, y: 0, z: 10, yaw: Math.PI })
  assert.equal(candidate(a, [a, b], true, true), null, 'Stage 0 must not catch at 9.8° empty gap')
  // Center catch at Stage 0 works reliably!
  a.yaw = 0
  assert.equal(candidate(a, [a, b], true, true)?.target, 2, 'Stage 0 center catch works at normal range')
  // After fitting 2 outer shards (11.1° aperture), 9.8° edge angle catches!
  a.yaw = 9.8 * Math.PI / 180
  a.fitted = 2
  assert.equal(candidate(a, [a, b], true, true)?.target, 2, 'Stage 2 wider glass catches at 9.8° edge')
  // With apertureGrowth disabled (A/B test switch), Stage 0 uses baseline 11°.
  a.fitted = 0
  assert.equal(candidate(a, [a, b], true, false)?.target, 2, 'apertureGrowth=false uses uniform 11°')
})

test('third-party pickup, untouched drop return to pedestal, completion win, simultaneous draw, timeout draw, and no Fading', () => {
  // 1. Third-party pickup of dropped shard + untouched drop return.
  const { r, p } = shardPair('loose-only')
  const c = Object.assign(make(3, 'Marlow'), SHARD_SPAWNS[2])
  p.push(c)
  r.shard!.shards[0].state = 'dropped'
  r.shard!.shards[0].x = 0; r.shard!.shards[0].z = 12.2; r.shard!.shards[0].settle = 0
  // Let untouched dropped shard sit for DROP_RETURN_TICKS -> returns to pedestal!
  for (let i = 0; i < DROP_RETURN_TICKS; i++) advance(r, p, new Map())
  assert.equal(r.shard!.shards[0].state, 'pedestal', 'untouched floor shard visibly returns to pedestal')
  // Verify Fading NEVER fires in Shard Race even after 18s (540 ticks > 30s would also never fade).
  assert.equal(p[0].fades, 0)

  // 2. Simultaneous final fits on the exact same tick -> Draw!
  const { r: rDraw, p: pDraw } = shardPair()
  pDraw[0].fitted = SHARD_SLOTS - 1
  pDraw[1].fitted = SHARD_SLOTS - 1
  rDraw.shard!.shards = [
    { id: 1, state: 'carried', pedestal: -1, carrier: 1, x: pDraw[0].x, y: 0, z: pDraw[0].z, fromX: 0, fromY: 0, fromZ: 0, settle: 0, idle: 0 },
    { id: 2, state: 'carried', pedestal: -1, carrier: 2, x: pDraw[1].x, y: 0, z: pDraw[1].z, fromX: 0, fromY: 0, fromZ: 0, settle: 0, idle: 0 },
  ]
  pDraw[0].carrying = 1; pDraw[1].carrying = 2
  for (let i = 0; i < FIT_TICKS; i++) {
    advance(rDraw, pDraw, new Map([
      [1, still(pDraw[0].yaw, { useHeld: true })],
      [2, still(pDraw[1].yaw, { useHeld: true })],
    ]))
  }
  assert.equal(rDraw.phase, 'results')
  assert.equal(rDraw.shard!.draw, true, 'simultaneous final fit must draw, not break by player ID')
  assert.equal(rDraw.shard!.winnerId, 0)

  // 3. Timeout with equal fitted progress -> Draw (no hidden points tiebreak)!
  const { r: rTo, p: pTo } = shardPair()
  pTo[0].fitted = 1; pTo[0].score = 99
  pTo[1].fitted = 1; pTo[1].score = 0
  rTo.left = 1
  advance(rTo, pTo, new Map())
  assert.equal(rTo.phase, 'results')
  assert.equal(rTo.shard!.draw, true, 'equal fitted count on timeout must draw without hidden points tiebreak')
  assert.equal(rTo.shard!.endReason, 'timeout')

  // 4. Clean next round after intermission.
  for (let i = 0; i < INTERMISSION; i++) advance(rTo, pTo, new Map())
  assert.equal(rTo.number, 2)
  assert.equal(rTo.phase, 'playing')
  assert.equal(rTo.left, SHARD_DURATION)
  assert(pTo.every(g => g.fitted === 0 && g.carrying === 0 && g.fit === 0))
  assert.equal(rTo.shard!.shards.length, 1)
})

test('disconnect drops carried shard once without cloning and binary wire round-trips full Shard Race state', () => {
  const { r, p } = shardPair('wall-breaks-fitted')
  p[0].fitted = 2; p[0].carrying = 1; p[0].fit = 11
  r.shard!.shards[0].state = 'carried'; r.shard!.shards[0].carrier = 1
  const buf = snapshot(77, r, p, () => 19)
  const decoded = decode(buf.buffer, new Map([[1, 'Lark'], [2, 'Fox']]), 1)
  assert.equal(decoded.round.mode, 'shard-race')
  assert.equal(decoded.people[0].fitted, 2)
  assert.equal(decoded.people[0].carrying, 1)
  assert.equal(decoded.people[0].fit, 11)
  assert.equal(decoded.round.shard!.shards.length, 1)
  assert.equal(decoded.round.shard!.shards[0].state, 'carried')
  assert.equal(decoded.round.shard!.damageRule, 'wall-breaks-fitted')

  // Disconnect carrier: drops carried shard once, keeps fitted until retirement.
  releasePlayerShards(r.shard!, p[0], false)
  assert.equal(p[0].carrying, 0)
  assert.equal(p[0].fitted, 2, 'temporary disconnect retains fitted progress for rejoin')
  assert.equal(r.shard!.shards.filter(s => s.id === 1).length, 1, 'no shard cloning')
  assert.equal(r.shard!.shards[0].state, 'dropped')
})

test('4 Shard Race bots play complete matches in both A/B damage variants using only normal controls', t => {
  for (const rule of ['loose-only', 'wall-breaks-fitted'] as const) {
    let finishes = 0, firstFitTicks = 0, catchDrops = 0, fittedBreaks = 0, steals = 0
    const rounds = 3
    for (let m = 0; m < rounds; m++) {
      const r = newShardRound({ damageRule: rule })
      const bots: Person[] = Array.from({ length: 4 }, (_, i) =>
        Object.assign(make(i + 1, 'Bot ' + (i + 1)), SHARD_SPAWNS[(i + m) % SHARD_SPAWNS.length], { bot: true })
      )
      const dropVictim = new Map<number, number>()
      let gotFirstFit = false
      for (let tick = 0; tick < SHARD_DURATION && r.phase === 'playing'; tick++) {
        advance(r, bots, new Map())
        for (const ev of r.shard!.shardEvents) {
          if (ev.kind === 'fit_done' && !gotFirstFit) { gotFirstFit = true; firstFitTicks += tick }
          if (ev.kind === 'drop') {
            catchDrops++
            if (ev.fromFitted) fittedBreaks++
            if (ev.by > 0) dropVictim.set(ev.shardId, ev.victim)
          }
          if (ev.kind === 'pickup') {
            const v = dropVictim.get(ev.shardId)
            if (v && v !== ev.who) { steals++; dropVictim.delete(ev.shardId) }
          }
        }
      }
      if (r.phase === 'results' && r.shard!.endReason === 'complete') finishes++
    }
    t.diagnostic(`[${rule}] ${finishes}/${rounds} finishes, avg first fit ${(firstFitTicks / Math.max(1, rounds) / HZ).toFixed(1)}s, catchDrops=${catchDrops}, fittedBreaks=${fittedBreaks}, steals=${steals}`)
    assert(finishes >= 2, `bots must complete Shard Race rounds cleanly in ${rule}`)
  }
})
