import { type Person } from './sim.ts'
import { type Round } from './round.ts'
import { type Shard, type ShardRoundState, type ShardState, type HouseEvent } from './shards.ts'
import { type Decoy } from './bluff.ts'

import {look,supported} from './recipe.ts'
export const VERSION = 6, HEADER = 20, STRIDE = 52, SHARD_META = 14, SHARD_STRIDE = 20, DECOY_STRIDE = 12
const phases = ['playing', 'results', 'waiting', 'explore','lobby','countdown','paused'] as const
const shardStates: ShardState[] = ['pedestal', 'carried', 'dropped']

export function snapshot(tick: number, r: Round, people: Person[], ack: (id: number) => number) {
  const isShard = r.mode === 'shard-race' && !!r.shard
  const shards = isShard ? r.shard!.shards : []
  const decoys = isShard ? r.shard!.decoys : []
  const extra = isShard ? SHARD_META + shards.length * SHARD_STRIDE + decoys.length * DECOY_STRIDE : 0
  const bytes = new Uint8Array(HEADER + people.length * STRIDE + extra)
  const d = new DataView(bytes.buffer)
  d.setUint32(0, tick, true)
  d.setUint8(4, people.length)
  d.setUint8(18,phases.indexOf(r.phase))
  d.setUint8(19,r.endReason==='early'?1:r.endReason==='not_enough_players'?2:0)
  let flags = 0
  if (isShard) {
    const sr = r.shard!
    flags |= 4
    if (sr.damageRule === 'loose-only') flags |= 8
    if (!sr.apertureGrowth) flags |= 16
    if (sr.draw) flags |= 32
    if (sr.endReason === 'complete') flags |= 64
    else if (sr.endReason === 'timeout') flags |= 128
  }
  d.setUint8(5, flags)
  d.setUint16(6, r.left, true)
  d.setUint16(8, r.number, true)
  d.setUint32(10, r.open, true)
  d.setUint32(14, r.looted, true)
  let i = HEADER
  for (const p of people) {
    d.setUint16(i, p.id, true)
    for (const [index, value] of [[2, p.x], [4, p.y], [6, p.z], [35, p.lift], [37, p.vy]]) {
      d.setInt16(i + index, Math.round(value * 1000), true)
    }
    d.setInt16(i + 8, Math.round(Math.atan2(Math.sin(p.yaw), Math.cos(p.yaw)) * 32767 / Math.PI), true)
    d.setUint8(i + 10, +p.moving | (+p.raised << 1) | (+p.bot << 2) | (+p.bounced << 3))
    d.setUint8(i + 11, p.lock)
    d.setUint32(i + 12, p.score, true)
    d.setUint16(i + 16, p.immune, true)
    d.setUint16(i + 18, p.target, true)
    d.setInt16(i + 20, p.via, true)
    d.setUint32(i + 22, ack(p.id), true)
    d.setUint16(i + 26, p.fade, true)
    d.setUint8(i + 28, p.fades)
    d.setUint16(i + 29, p.banks, true)
    d.setUint8(i + 31, p.safe)
    d.setUint16(i + 32, p.cool, true)
    d.setUint8(i + 34, p.seat)
    d.setUint8(i + 39, p.reach)
    d.setUint8(i + 40, (p.fitted & 3) | ((Math.min(31, p.fit) & 31) << 2) | (p.hasCenter ? 128 : 0))
    d.setUint8(i + 41, p.carrying & 255)
    d.setUint8(i + 42, Math.min(255, p.light))
    d.setUint8(i + 43,supported.indexOf(look(p.look)))
    d.setUint16(i+44,p.directs,true)
    d.setUint16(i+46,p.framed,true)
    d.setUint8(i+48,p.daze)
    d.setUint8(i+49,p.rush)
    d.setUint8(i+50,p.veil)
    d.setUint8(i+51,Math.ceil(p.bluffCool/2))
    i += STRIDE
  }
  if (isShard) {
    const sr = r.shard!
    d.setUint16(i, sr.winnerId, true)
    d.setUint16(i + 2, sr.shardTick & 0xffff, true)
    d.setUint8(i + 4, sr.nextShardId & 255)
    d.setUint8(i + 5, Math.min(255, sr.respawnCooldown))
    d.setUint8(i + 6, (sr.flanksOpen ? 1 : 0) | (sr.upstairsOpen ? 2 : 0) | (sr.upstairsEnabled ? 4 : 0))
    d.setUint8(i + 7, shards.length)
    d.setUint8(i + 8, decoys.length)
    d.setUint8(i + 9, sr.event)
    d.setUint16(i + 10, sr.eventTicks, true)
    d.setUint16(i + 12, sr.eventAt & 0xffff, true)
    i += SHARD_META
    for (const s of shards) {
      d.setUint8(i, s.id & 255)
      d.setUint8(i + 1, (shardStates.indexOf(s.state) & 3) | (s.kind === 'center' ? 4 : 0) | (s.gilded ? 8 : 0))
      d.setInt8(i + 2, s.pedestal)
      d.setUint8(i + 3, Math.min(255, s.settle))
      d.setUint16(i + 4, s.carrier, true)
      d.setUint16(i + 6, Math.min(65535, s.idle), true)
      d.setInt16(i + 8, Math.round(s.x * 1000), true)
      d.setInt16(i + 10, Math.round(s.y * 1000), true)
      d.setInt16(i + 12, Math.round(s.z * 1000), true)
      d.setInt16(i + 14, Math.round(s.fromX * 1000), true)
      d.setInt16(i + 16, Math.round(s.fromY * 1000), true)
      d.setInt16(i + 18, Math.round(s.fromZ * 1000), true)
      i += SHARD_STRIDE
    }
    for (const g of decoys) {
      d.setUint8(i, g.owner)
      d.setUint8(i + 1, (g.hasCenter ? 1 : 0) | (g.carrying ? 2 : 0) | ((g.fitted & 3) << 2))
      d.setUint16(i + 2, g.ttl, true)
      d.setInt16(i + 4, Math.round(g.x * 1000), true)
      d.setInt16(i + 6, Math.round(g.y * 1000), true)
      d.setInt16(i + 8, Math.round(g.z * 1000), true)
      d.setInt16(i + 10, Math.round(Math.atan2(Math.sin(g.yaw), Math.cos(g.yaw)) * 32767 / Math.PI), true)
      i += DECOY_STRIDE
    }
  }
  return bytes
}

export function decode(buf: ArrayBuffer, names: Map<number, string>, me: number) {
  const d = new DataView(buf)
  const size = d.getUint8(4)
  const flags = d.getUint8(5)
  const phase = phases[d.getUint8(18)]
  const isShard = !!(flags & 4)
  const baseLen = HEADER + size * STRIDE
  if (!phase || size > 32) throw Error('Unexpected manor frame')
  if (!isShard && buf.byteLength !== baseLen) throw Error('Unexpected manor frame')
  if (isShard && buf.byteLength < baseLen + SHARD_META) throw Error('Unexpected manor shard frame')

  const people: Person[] = []
  let ack = 0
  for (let i = HEADER; i < baseLen; i += STRIDE) {
    const id = d.getUint16(i, true), bits = d.getUint8(i + 10)
    const shardBits = d.getUint8(i + 40)
    people.push({
      id,look:look(supported[d.getUint8(i+43)]),directs:d.getUint16(i+44,true),framed:d.getUint16(i+46,true),
      name: names.get(id) || 'Guest ' + id,
      x: d.getInt16(i + 2, true) / 1000,
      y: d.getInt16(i + 4, true) / 1000,
      z: d.getInt16(i + 6, true) / 1000,
      yaw: d.getInt16(i + 8, true) * Math.PI / 32767,
      moving: !!(bits & 1),
      raised: !!(bits & 2),
      bot: !!(bits & 4),
      bounced: !!(bits & 8),
      lock: d.getUint8(i + 11),
      score: d.getUint32(i + 12, true),
      immune: d.getUint16(i + 16, true),
      target: d.getUint16(i + 18, true),
      via: d.getInt16(i + 20, true),
      fade: d.getUint16(i + 26, true),
      fades: d.getUint8(i + 28),
      banks: d.getUint16(i + 29, true),
      safe: d.getUint8(i + 31),
      cool: d.getUint16(i + 32, true),
      seat: d.getUint8(i + 34),
      lift: d.getInt16(i + 35, true) / 1000,
      vy: d.getInt16(i + 37, true) / 1000,
      reach: d.getUint8(i + 39),
      hasCenter: !!(shardBits & 128),
      fitted: shardBits & 3,
      fit: (shardBits >> 2) & 31,
      carrying: d.getUint8(i + 41),
      light: d.getUint8(i + 42),
      daze: d.getUint8(i + 48),
      rush: d.getUint8(i + 49),
      veil: d.getUint8(i + 50),
      bluffCool: d.getUint8(i + 51) * 2,
      // Tallies stay on the server; it sends the awards with the results.
      portraits: 0, fooled: 0, steals: 0,
    })
    if (id === me) ack = d.getUint32(i + 22, true)
  }

  const round: Omit<Round, 'board'> = {
    phase,endReason:d.getUint8(19)===1?'early':d.getUint8(19)===2?'not_enough_players':'completed',
    left: d.getUint16(6, true),
    number: d.getUint16(8, true),
    open: d.getUint32(10, true),
    looted: d.getUint32(14, true),
    mode: isShard ? 'shard-race' : 'soiree',
  }

  if (isShard) {
    let i = baseLen
    const winnerId = d.getUint16(i, true)
    const shardTick = d.getUint16(i + 2, true)
    const nextShardId = d.getUint8(i + 4)
    const respawnCooldown = d.getUint8(i + 5)
    const metaFlags = d.getUint8(i + 6)
    const shardCount = d.getUint8(i + 7)
    const decoyCount = d.getUint8(i + 8)
    const event = d.getUint8(i + 9) as HouseEvent
    const eventTicks = d.getUint16(i + 10, true)
    const eventAt = d.getUint16(i + 12, true)
    i += SHARD_META
    if (buf.byteLength !== i + shardCount * SHARD_STRIDE + decoyCount * DECOY_STRIDE) throw Error('Unexpected manor shard frame length')
    const shards: Shard[] = []
    for (let k = 0; k < shardCount; k++) {
      const sb = d.getUint8(i + 1)
      const state = shardStates[sb & 3]
      if (!state) throw Error('Invalid shard state')
      shards.push({
        id: d.getUint8(i),
        kind: (sb & 4) ? 'center' : 'outer',
        gilded: !!(sb & 8),
        state,
        pedestal: d.getInt8(i + 2),
        settle: d.getUint8(i + 3),
        carrier: d.getUint16(i + 4, true),
        idle: d.getUint16(i + 6, true),
        x: d.getInt16(i + 8, true) / 1000,
        y: d.getInt16(i + 10, true) / 1000,
        z: d.getInt16(i + 12, true) / 1000,
        fromX: d.getInt16(i + 14, true) / 1000,
        fromY: d.getInt16(i + 16, true) / 1000,
        fromZ: d.getInt16(i + 18, true) / 1000,
      })
      i += SHARD_STRIDE
    }
    const decoys: Decoy[] = []
    for (let k = 0; k < decoyCount; k++) {
      const bits = d.getUint8(i + 1)
      decoys.push({
        owner: d.getUint8(i),
        hasCenter: !!(bits & 1), carrying: !!(bits & 2), fitted: (bits >> 2) & 3,
        ttl: d.getUint16(i + 2, true),
        x: d.getInt16(i + 4, true) / 1000,
        y: d.getInt16(i + 6, true) / 1000,
        z: d.getInt16(i + 8, true) / 1000,
        yaw: d.getInt16(i + 10, true) * Math.PI / 32767,
      })
      i += DECOY_STRIDE
    }
    const shardState: ShardRoundState = {
      damageRule: (flags & 8) ? 'loose-only' : 'wall-breaks-fitted',
      apertureGrowth: !(flags & 16),
      flanksOpen: !!(metaFlags & 1),
      upstairsOpen: !!(metaFlags & 2),
      upstairsEnabled: !!(metaFlags & 4),
      shards,
      shardTick,
      nextShardId,
      respawnCooldown,
      winnerId,
      draw: !!(flags & 32),
      endReason: (flags & 64) ? 'complete' : (flags & 128) ? 'timeout' : '',
      spoilerId: 0, // online, the spoiler's name arrives with the results message instead
      shardEvents: [],
      decoys, event, eventTicks, eventAt, eventSeq: 0,
    }
    round.shard = shardState
  }

  // A lobby member or late joiner has no active body until the host starts.
  return { people, ack, round }
}
