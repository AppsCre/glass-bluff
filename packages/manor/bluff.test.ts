import { test } from 'node:test'
import assert from 'node:assert/strict'
import { make, move, candidate, HZ, HOLD, DAZE, FOOLED_DAZE, RUSH, type Person, type Input } from './sim.ts'
import { newShardRound, advance, resetShardMatch, raceAwards, type Round } from './round.ts'
import { HOUSE, FIRST_STIR, OMEN_TICKS, STIR_TICKS, LIGHT_TICKS, SHARD_SPAWNS } from './shards.ts'
import { BLUFF_ID, BLUFF_COOL, BLUFF_TTL, placeBluff, canBluff, ghosts, type Decoy } from './bluff.ts'
import { snapshot, decode } from './wire.ts'

const still: Input = { forward: 0, strafe: 0, yaw: 0, sprint: false, raise: false }
function pair(): { r: Round, a: Person, b: Person, players: Person[] } {
  // Two equipped guests facing each other across the Entrance Hall.
  const a = { ...make(1, 'Ann'), x: 0, y: 0, z: 14, yaw: 0, hasCenter: true }
  const b = { ...make(2, 'Ben'), x: 0, y: 0, z: 10, yaw: Math.PI, hasCenter: true }
  return { r: newShardRound(), a, b, players: [a, b] }
}
const run = (r: Round, players: Person[], inputs: Record<number, Partial<Input>>, ticks: number) => {
  const catches = [], events = []
  for (let t = 0; t < ticks; t++) {
    const map = new Map(players.map(p => [p.id, { ...still, yaw: p.yaw, ...inputs[p.id] }]))
    catches.push(...advance(r, players, map))
    events.push(...r.shard!.shardEvents)
  }
  return { catches, events }
}

test('every portrait pays: the subject is dazzled and the framer gets a burst of speed', () => {
  const { r, a, b, players } = pair()
  const { catches } = run(r, players, { 1: { raise: true } }, HOLD)
  assert.deepEqual(catches.map(c => [c.who, c.subject]), [[1, 2]])
  assert.equal(b.daze, DAZE)
  assert.equal(a.rush, RUSH)
  assert.equal(a.portraits, 1)
})

test('a dazzled guest walks slowly and cannot raise; a rushing guest runs faster', () => {
  const step = (extra: Partial<Person>, sprint: boolean) => {
    const p = { ...make(1, 'Ann'), x: 0, y: 0, z: 14, ...extra }
    move(p, { ...still, forward: 1, sprint })
    return 14 - p.z
  }
  assert(step({ daze: 10 }, true) < step({}, false))
  assert(step({ rush: 10 }, true) > step({}, true))
  const p = { ...make(1, 'Ann'), daze: 10 }
  move(p, { ...still, raise: true })
  assert.equal(p.raised, false)
})

test('the Bluff leaves a double, hides the guest briefly and goes on cooldown', () => {
  const { a, b, players } = pair()
  const decoys: Decoy[] = []
  assert(placeBluff(decoys, a, players))
  assert.equal(decoys.length, 1)
  assert.equal(a.bluffCool, BLUFF_COOL)
  assert(a.veil > 0)
  assert(!canBluff(a))
  assert(!placeBluff(decoys, a, players))
  // The hidden guest cannot be framed, only the double can.
  assert.equal(candidate(b, players.concat(ghosts(decoys, players)), true)?.target, BLUFF_ID + 1)
  assert.equal(candidate(b, players, true), null)
  // Nobody frames their own double.
  a.veil = 0
  assert.notEqual(candidate(a, players.concat(ghosts(decoys, players)), true)?.target, BLUFF_ID + 1)
})

test('an empty brass frame cannot bluff', () => {
  const p = make(1, 'Ann')
  assert(!canBluff(p))
})

test('framing a double shatters it: the framer is dazzled and drops their glass', () => {
  const { r, a, b, players } = pair()
  const sr = r.shard!
  const glass = sr.shards.find(s => s.kind === 'outer')!
  b.carrying = glass.id; glass.state = 'carried'; glass.carrier = b.id; glass.pedestal = -1
  run(r, players, { 1: { bluff: true } }, 1)
  // Ann slips away; Ben keeps staring at where Ann was.
  a.x = 12; a.z = 14
  const { catches, events } = run(r, players, { 2: { raise: true } }, HOLD)
  assert.deepEqual(catches.map(c => [c.who, c.subject]), [[2, BLUFF_ID + 1]])
  assert(events.some(e => e.kind === 'bluff_broken' && e.owner === 1 && e.by === 2))
  assert.equal(sr.decoys.length, 0)
  assert.equal(b.daze, FOOLED_DAZE)
  assert.equal(b.carrying, 0)
  assert.equal(a.fooled, 1)
  assert.equal(glass.state, 'dropped')
})

test('a bluff played mid-lock restarts the ring on the double, so letting go escapes the trap', () => {
  const held = pair()
  run(held.r, held.players, { 2: { raise: true } }, HOLD - 3)
  run(held.r, held.players, { 2: { raise: true }, 1: { bluff: true } }, 1)
  assert(held.b.lock <= 1, 'the ring did not restart')
  const stubborn = run(held.r, held.players, { 2: { raise: true } }, HOLD)
  assert.deepEqual(stubborn.catches.map(c => c.subject), [BLUFF_ID + 1])
  assert.equal(held.a.daze, 0)

  const sharp = pair()
  run(sharp.r, sharp.players, { 2: { raise: true } }, HOLD - 3)
  run(sharp.r, sharp.players, { 1: { bluff: true } }, 1)
  run(sharp.r, sharp.players, {}, HOLD)
  assert.equal(sharp.b.daze, 0)
  assert.equal(sharp.r.shard!.decoys.length, 1)
})

test('an ignored double fades away', () => {
  const { r, players } = pair()
  run(r, players, { 1: { bluff: true } }, 1)
  const { events } = run(r, players, {}, BLUFF_TTL + 1)
  assert(events.some(e => e.kind === 'bluff_fade'))
  assert.equal(r.shard!.decoys.length, 0)
})

test('the house stirs: an omen, then candles out, then a golden piece worth two, then silver hour', () => {
  const { r, a, players } = pair()
  const sr = r.shard!
  const first = run(r, players, {}, FIRST_STIR)
  assert(first.events.some(e => e.kind === 'omen' && e.event === HOUSE.candles))
  assert(FIRST_STIR - OMEN_TICKS > 0)
  assert.equal(sr.event, HOUSE.candles)
  run(r, players, {}, STIR_TICKS[1])
  assert.equal(sr.event, HOUSE.none)
  run(r, players, {}, sr.eventAt - sr.shardTick)
  assert.equal(sr.event, HOUSE.gilded)
  const gold = sr.shards.find(s => s.gilded)!
  assert(gold)
  a.carrying = gold.id; gold.state = 'carried'; gold.carrier = a.id; gold.pedestal = -1
  run(r, players, { 1: { useHeld: true } }, 30)
  assert.equal(a.fitted, 2)
  run(r, players, {}, sr.eventAt - sr.shardTick)
  assert.equal(sr.event, HOUSE.silver)
})

test('during silver hour a direct catch breaks a fitted piece', () => {
  const { r, b, players } = pair()
  r.shard!.event = HOUSE.silver; r.shard!.eventTicks = 10 * HZ
  b.fitted = 2
  run(r, players, { 1: { raise: true } }, HOLD)
  assert.equal(b.fitted, 1)
})

test('the finale can be stopped: lighting drops any protection and takes longer than a portrait', () => {
  assert(LIGHT_TICKS > HOLD * 3)
  const { r, a, b, players } = pair()
  b.x = 0; b.y = a.y = 4.8; b.z = 14; a.x = 0; a.z = 9.5; a.yaw = Math.PI
  b.fitted = 3; b.immune = 100; b.yaw = 0
  const { catches, events } = run(r, players, { 2: { useHeld: true }, 1: { raise: true } }, HOLD + 2)
  assert.deepEqual(catches.map(c => [c.who, c.subject]), [[1, 2]])
  assert(events.some(e => e.kind === 'light_cancel' && e.byCatch))
})

test('the mirror remembers half of an interrupted lighting', () => {
  const { r, a, b, players } = pair()
  a.x = 0; a.y = 4.8; a.z = 9.5; b.x = 0; b.y = 4.8; b.z = 14
  b.fitted = 3
  run(r, players, { 2: { useHeld: true } }, 40)
  assert.equal(b.light, 40)
  run(r, players, {}, 1)
  assert.equal(b.light, 0)
  run(r, players, { 2: { useHeld: true } }, 1)
  assert.equal(b.light, 21)
})

test('awards name the trickiest guests and rematches reset them', () => {
  const a = { ...make(1, 'Ann'), fooled: 2, portraits: 1 }, b = { ...make(2, 'Ben'), portraits: 3, steals: 1 }
  assert.deepEqual(raceAwards([a, b]).map(w => [w.title, w.name]), [['Master Bluffer', 'Ann'], ['Sharpest Eye', 'Ben'], ['Light Fingers', 'Ben']])
  const r = newShardRound()
  resetShardMatch(r, [a, b])
  assert.equal(a.fooled + b.portraits + b.steals, 0)
  assert.equal(r.shard!.decoys.length, 0)
})

test('doubles, timers, gilded glass and stirs survive the wire', () => {
  const { r, a, players } = pair()
  run(r, players, { 1: { bluff: true } }, 1)
  r.shard!.event = HOUSE.silver; r.shard!.eventTicks = 99
  r.shard!.shards[0].gilded = true
  a.daze = 12
  const bytes = snapshot(1, r, players, () => 0)
  const got = decode(bytes.buffer as ArrayBuffer, new Map(), 1)
  assert.equal(got.round.shard!.decoys.length, 1)
  assert.equal(got.round.shard!.decoys[0].owner, 1)
  assert.equal(got.round.shard!.event, HOUSE.silver)
  assert.equal(got.round.shard!.eventTicks, 99)
  assert.equal(got.round.shard!.shards[0].gilded, true)
  assert.equal(got.people[0].daze, 12)
  assert(got.people[0].veil > 0)
  assert(Math.abs(got.people[0].bluffCool - a.bluffCool) <= 1)
})

test('bots fall for doubles and use them', () => {
  let bluffs = 0, fooled = 0, complete = 0
  for (let g = 0; g < 6; g++) {
    const players = Array.from({ length: 4 }, (_, i) => ({ ...make(i + 1, 'bot' + i), bot: true, ...SHARD_SPAWNS[(i + g) % 8] }))
    const r = newShardRound()
    for (let t = 0; t < 230 * HZ && r.phase === 'playing'; t++) {
      advance(r, players, new Map())
      for (const e of r.shard!.shardEvents) {
        if (e.kind === 'bluff') bluffs++
        if (e.kind === 'bluff_broken') fooled++
      }
    }
    if (r.shard!.endReason === 'complete') complete++
  }
  assert(bluffs > 0, 'bots never bluffed')
  assert(fooled > 0, 'no bot was ever fooled')
  assert(complete >= 4, 'bot races stopped finishing: ' + complete)
})
