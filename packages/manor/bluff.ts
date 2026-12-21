// The Glass Bluff: a porcelain double left standing where you were. Rivals (and bots) can't tell
// it from you. Framing it shatters it on them. Shared by the browser, the bots and the room server.
import { HZ, RUSH, drop, type Person } from './sim.ts'

export const BLUFF_ID = 1000           // a double's target id is BLUFF_ID + its owner
export const BLUFF_TTL = 8 * HZ
export const BLUFF_COOL = 16 * HZ
export const BLUFF_VEIL = 36           // 1.2 s unseen while you slip away
export const GHOST_CARRY = 255         // never a live shard id

export type Decoy = {
  owner: number, x: number, y: number, z: number, yaw: number, ttl: number,
  hasCenter: boolean, fitted: number, carrying: boolean
}

export function canBluff(p: Person): boolean {
  return p.hasCenter && !p.bluffCool && !p.vy && !p.seat && !p.daze
}

// Leave the double and slip away. Rivals framing you lose their ring and start again on what they
// now see: the double. A sharp eye notices the ring restart and lets go. That is the bluff.
export function placeBluff(decoys: Decoy[], p: Person, players: Person[]): boolean {
  if (!canBluff(p)) return false
  const old = decoys.findIndex(d => d.owner === p.id)
  if (old >= 0) decoys.splice(old, 1)
  decoys.push({
    owner: p.id, x: p.x, y: p.y, z: p.z, yaw: p.yaw, ttl: BLUFF_TTL,
    hasCenter: p.hasCenter, fitted: p.fitted, carrying: p.carrying > 0
  })
  p.bluffCool = BLUFF_COOL
  p.veil = BLUFF_VEIL
  p.rush = Math.max(p.rush, RUSH)
  p.raised = false
  p.fit = 0
  p.charge = p.light ? p.light >> 1 : p.charge
  p.light = 0
  drop(p)
  for (const q of players) if (q !== p && q.target === p.id) drop(q)
  return true
}

// Person-shaped view of each double, for targeting, bots and rendering.
export function ghosts(decoys: readonly Decoy[], players: Person[]): Person[] {
  const out: Person[] = []
  for (const d of decoys) {
    const o = players.find(p => p.id === d.owner)
    if (!o) continue
    out.push({
      ...o, id: BLUFF_ID + d.owner, owner: d.owner,
      x: d.x, y: d.y, z: d.z, yaw: d.yaw,
      hasCenter: d.hasCenter, fitted: d.fitted, carrying: d.carrying ? GHOST_CARRY : 0,
      // A double holding glass "fits" it over and over. Irresistible bait.
      fit: d.carrying ? 4 + (d.ttl % 16) : 0,
      light: 0, moving: false, raised: false, seat: 0, lift: 0, vy: 0, reach: 0,
      lock: 0, target: 0, via: -1, immune: 0, safe: 0, daze: 0, rush: 0, veil: 0
    })
  }
  return out
}
