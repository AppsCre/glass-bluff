// Single shared geometric partition of the hand-mirror oval into:
//   - 1 broad permanent center piece (~30% of oval, u in [-0.60, +0.60])
//     matching Stage 0's ±7.5° capture cone 1:1 so aiming at moving targets feels
//     responsive and no catch can ever register through the dark backing!
//   - 3 large interlocking removable outer pieces (exact shared vertices, zero extra seams).
//
// Coordinates are in the unit oval (u^2 + v^2 <= 1):
//   +u = right, +v = crown/top, -v = handle/bottom.

export type Pt = readonly [number, number]

export type MirrorPiece = {
  id: 'center' | 'slot1' | 'slot2' | 'slot3'
  points: Pt[]
  triangles: [number, number, number][]
  centroid: Pt
  outward: Pt
}

const DEG = Math.PI / 180

// Broad organic fractured permanent center (~30% area, u in [-0.59, +0.59], v in [-0.62, +0.61]).
// Leaves ~70% deep matte dark missing area at Starter (0/3), while giving a comfortable
// ±7.5° horizontal window that matches sim.ts Stage 0 aperture 1:1 (zero catches in dark backing).
const C0: Pt = [0.05, 0.61]    // top peak
const C1: Pt = [0.58, 0.27]    // upper-right corner
const C2: Pt = [0.44, -0.05]   // right inward fracture notch (still wide for smooth aim)
const C3: Pt = [0.55, -0.37]   // lower-right corner
const C4: Pt = [-0.10, -0.62]  // bottom peak
const C5: Pt = [-0.58, -0.18]  // lower-left corner
const C6: Pt = [-0.46, 0.24]   // upper-left corner

// 3 radial rim seam angles (degrees, 0=+u right, 90=+v crown).
// Connected directly to C0, C3, C6 — zero extra seams!
const ANG_A = 56    // connects to C0 (top-right seam)
const ANG_C = 172   // connects to C6 (left-mid seam)
const ANG_B = 304   // -56° -> connects to C3 (bottom-right seam)

function rimArc(startDeg: number, endDeg: number, steps: number): Pt[] {
  const pts: Pt[] = []
  for (let i = 0; i <= steps; i++) {
    const a = (startDeg + (endDeg - startDeg) * (i / steps)) * DEG
    pts.push([Math.cos(a), Math.sin(a)])
  }
  return pts
}

function area2(a: Pt, b: Pt, c: Pt) {
  return (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])
}

function pointInTri(p: Pt, a: Pt, b: Pt, c: Pt) {
  const d1 = area2(p, a, b), d2 = area2(p, b, c), d3 = area2(p, c, a)
  const neg = d1 < -1e-7 || d2 < -1e-7 || d3 < -1e-7
  const pos = d1 > 1e-7 || d2 > 1e-7 || d3 > 1e-7
  return !(neg && pos)
}

export function triangulate(pts: readonly Pt[]): [number, number, number][] {
  const n = pts.length
  if (n < 3) return []
  let signed = 0
  for (let i = 0; i < n; i++) {
    const a = pts[i], b = pts[(i + 1) % n]
    signed += a[0] * b[1] - b[0] * a[1]
  }
  const idx = Array.from({ length: n }, (_, i) => (signed >= 0 ? i : n - 1 - i))
  const tris: [number, number, number][] = []
  let guard = n * n + 8
  while (idx.length > 3 && guard-- > 0) {
    let clipped = false
    for (let i = 0; i < idx.length; i++) {
      const ia = idx[(i + idx.length - 1) % idx.length]
      const ib = idx[i]
      const ic = idx[(i + 1) % idx.length]
      const a = pts[ia], b = pts[ib], c = pts[ic]
      if (area2(a, b, c) <= 1e-7) continue
      let contains = false
      for (let j = 0; j < idx.length; j++) {
        const k = idx[j]
        if (k === ia || k === ib || k === ic) continue
        if (pointInTri(pts[k], a, b, c)) { contains = true; break }
      }
      if (!contains) {
        tris.push([ia, ib, ic])
        idx.splice(i, 1)
        clipped = true
        break
      }
    }
    if (!clipped) break
  }
  if (idx.length === 3) tris.push([idx[0], idx[1], idx[2]])
  return tris
}

function makePiece(id: MirrorPiece['id'], points: Pt[]): MirrorPiece {
  let cx = 0, cy = 0
  for (const [u, v] of points) { cx += u; cy += v }
  cx /= points.length; cy /= points.length
  const len = Math.hypot(cx, cy) || 1
  return {
    id,
    points,
    triangles: triangulate(points),
    centroid: [cx, cy],
    outward: [cx / len, cy / len],
  }
}

export const CENTER_PIECE = makePiece('center', [C0, C6, C5, C4, C3, C2, C1])

// Slot 1 (fitted=1): Lower-left & bottom sweep (rim 172° -> 304°, inner C3 -> C4 -> C5 -> C6).
const slot1Pts: Pt[] = [...rimArc(ANG_C, ANG_B, 14), C3, C4, C5, C6]

// Slot 2 (fitted=2): Upper-left & crown sweep (rim 56° -> 172°, inner C6 -> C0).
const slot2Pts: Pt[] = [...rimArc(ANG_A, ANG_C, 12), C6, C0]

// Slot 3 (fitted=3, MISSING at 2/3!): Large unmistakable right-side breakaway wedge
// (rim -56° -> +56°, inner C0 -> C1 -> C2 -> C3).
const slot3Pts: Pt[] = [...rimArc(ANG_B - 360, ANG_A, 14), C0, C1, C2, C3]

export const SLOT_PIECES: readonly [MirrorPiece, MirrorPiece, MirrorPiece] = [
  makePiece('slot1', slot1Pts),
  makePiece('slot2', slot2Pts),
  makePiece('slot3', slot3Pts),
]

export function toSvgPath(pts: readonly Pt[], cx: number, cy: number, rx: number, ry: number): string {
  return pts
    .map(([u, v], i) => `${i === 0 ? 'M' : 'L'}${(cx + u * rx).toFixed(1)} ${(cy - v * ry).toFixed(1)}`)
    .join(' ') + ' Z'
}
