import config from '../../production/baseline.json' with { type: 'json' }
import type { Candidate, Pair, Seat, XY } from '../../production/contracts.ts'

const { bounds, radius, epsilon: EPS, solids, panes } = config.room
const boxes = Object.values(solids)
const silver = Object.entries(panes) as ['N' | 'W' | 'E', number[]][]
const tau = Math.PI * 2

export const aim16 = (a: number) => Math.round(a * 65536 / tau) & 65535
export const radians = (n: number) => n * tau / 65536
/** Signed shortest arc a-b. Turn clockwise at an exact half turn. */
export function angleDelta(a: number, b: number) {
  let d = (a - b) % tau
  if (d <= -Math.PI) d += tau
  if (d > Math.PI) d -= tau
  return d
}

function inside(p: XY) {
  return p[0] > bounds[0] && p[0] < bounds[2] && p[1] > bounds[1] && p[1] < bounds[3]
}

// Closed solid boundaries block even a segment tangent to one corner.
function clear(a: XY, b: XY) {
  for (const box of boxes) {
    let t0 = 0, t1 = 1
    for (let i = 0; i < 2; i++) {
      const d = b[i] - a[i]
      if (!d) {
        if (a[i] < box[i] || a[i] > box[i + 2]) { t0 = 2; break }
      } else {
        const u = (box[i] - a[i]) / d, v = (box[i + 2] - a[i]) / d
        t0 = Math.max(t0, Math.min(u, v))
        t1 = Math.min(t1, Math.max(u, v))
      }
    }
    if (t0 <= t1 + EPS) return false
  }
  return true
}

export function routes(eye: XY, target: XY, subject: Seat): Candidate[] {
  if (!inside(eye) || !inside(target)) return []
  const out: Candidate[] = []
  const bearing = (p: XY) => Math.atan2(p[1] - eye[1], p[0] - eye[0])
  if (clear(eye, target)) out.push({ subject, route: 'D', bearing: bearing(target) })
  for (const [route, [axis, wall, min, max]] of silver) {
    const den = 2 * wall - eye[axis] - target[axis]
    if (Math.abs(den) <= EPS) continue
    const t = (wall - eye[axis]) / den
    const j = 1 - axis
    const s = eye[j] + t * (target[j] - eye[j])
    if (t <= 0 || t >= 1 || s <= min + EPS || s >= max - EPS) continue
    const contact: XY = axis === 0 ? [wall, s] : [s, wall]
    if (clear(eye, contact) && clear(contact, target)) {
      out.push({ route, subject, bearing: bearing(contact), contact })
    }
  }
  return out
}

type Hit = { t: number, nx: number, ny: number }
const add = (p: XY, v: XY, dt: number): XY => [p[0] + v[0] * dt, p[1] + v[1] * dt]
const sub = (a: XY, b: XY): XY => [a[0] - b[0], a[1] - b[1]]
const dot = (v: XY, n: Hit) => v[0] * n.nx + v[1] * n.ny
const push = (v: XY, n: Hit, distance: number): XY => [v[0] + n.nx * distance, v[1] + n.ny * distance]
const still: XY = [0, 0]

// First approaching root of |p + vt|² = r². The same calculation handles
// the four round corner caps and a pair of moving circles in relative space.
function circleHit(x: number, y: number, v: XY, r: number): Hit | null {
  const b = x * v[0] + y * v[1]
  if (b >= -EPS) return null
  const a = v[0] ** 2 + v[1] ** 2
  const disc = b * b - a * (x * x + y * y - r * r)
  if (disc <= 0) return null
  const t = Math.max(0, (-b - Math.sqrt(disc)) / a)
  if (t > 1) return null
  const nx = x + t * v[0], ny = y + t * v[1]
  const length = Math.hypot(nx, ny)
  if (length <= EPS) return null
  return { t, nx: nx / length, ny: ny / length }
}

function sceneryHit(p: XY, v: XY): Hit | null {
  if (!v[0] && !v[1]) return null
  let first: Hit | null = null
  for (let i = 0; i < 2; i++) {
    if (Math.abs(v[i]) <= EPS) continue
    const n = -Math.sign(v[i])
    const k = i + (n > 0 ? 0 : 2)
    const side = (t: number) => {
      if (t < -EPS || t > 1 || (first && first.t <= t)) return
      first = { t: Math.max(0,t), nx: i ? 0 : n, ny: i ? n : 0 }
    }
    side((bounds[k] + n * radius - p[i]) / v[i])
    for (const box of boxes) {
      const t = (box[i + (n > 0 ? 2 : 0)] + n * radius - p[i]) / v[i]
      const across = p[1-i] + t * v[1-i]
      if (across >= box[1-i] && across <= box[3-i]) side(t)
    }
  }
  for (const b of boxes) {
    for (let i = 0; i < 4; i++) {
      const x = b[(i & 1) * 2], y = b[(i & 2) + 1]
      if (Math.abs(x-p[0]) > radius + Math.abs(v[0]) ||
          Math.abs(y-p[1]) > radius + Math.abs(v[1])) continue
      const hit = circleHit(p[0]-x, p[1]-y, v, radius)
      if (hit && (!first || hit.t < first.t)) first = hit
    }
  }
  return first
}

function slide(v: XY, n: Hit): XY {
  return push(v, n, -Math.min(0, dot(v,n)))
}

export function move(p: XY, delta: XY): XY {
  let v = delta
  for (let i = 0; i < 6; i++) {
    const hit = sceneryHit(p,v)
    if (!hit) return add(p,v,1)
    p = add(p,v,hit.t)
    v = slide(add(still,v,1-hit.t),hit)
  }
  return p
}

export function sweep(positions: Pair<XY>, deltas: Pair<XY>): Pair<XY> {
  let [p,q] = positions
  let [a,b] = deltas
  const maxStep = Math.hypot(...a) + Math.hypot(...b)
  if (!maxStep) return positions
  if (Math.hypot(...sub(p,q)) > radius * 2 + maxStep + EPS) return [move(p,a),move(q,b)]

  // Advance both clocks to the first collision, then resume along the
  // tangent. A stationary player has infinite mass. Pinches stop safely.
  for (let i = 0; i < 12; i++) {
    const sa = sceneryHit(p,a), sb = sceneryHit(q,b)
    const contact = circleHit(p[0]-q[0], p[1]-q[1], sub(a,b), radius*2)
    const t = Math.min(1, sa?.t ?? 1, sb?.t ?? 1, contact?.t ?? 1)
    p = add(p,a,t)
    q = add(q,b,t)
    if (t === 1) break
    a = add(still,a,1-t)
    b = add(still,b,1-t)
    if (sa?.t === t) a = slide(a,sa)
    if (sb?.t === t) b = slide(b,sb)
    if (contact?.t === t) {
      const amount = Math.max(0, -dot(sub(a,b),contact))
      const share = !(a[0] || a[1]) ? 0 : !(b[0] || b[1]) ? 1 : 0.5
      a = push(a,contact,amount*share)
      b = push(b,contact,-amount*(1-share))
    }
  }
  return [p,q]
}
