import * as T from 'three'
import {
  PEDESTALS, DROP_SETTLE_TICKS,
  type Shard, type ShardEvent
} from '../../../../packages/manor/shards'
import { SLOT_PIECES, type MirrorPiece } from './mirror-shape'

const { sin, PI } = Math

type PedVisual = {
  group: T.Group
  ringMat: T.MeshBasicMaterial
  tier: number
}

type DropTrack = {
  fromX: number
  fromY: number
  fromZ: number
  fromFitted: boolean
  slotIndex: number
}

type ShardVisual = {
  group: T.Group
  crystal: T.Mesh
  crystalMat: T.MeshStandardMaterial
  edgeMat: T.MeshBasicMaterial
  mirrorPiece: T.Group
  mirrorFrontMat: T.MeshStandardMaterial
  mirrorPieceSlot: number
  beam: T.Mesh
  beamMat: T.MeshBasicMaterial
  floorRing: T.Mesh
  floorRingMat: T.MeshBasicMaterial
  lastState: string
}

type BurstFX = {
  age: number
  duration: number
  group: T.Group
  ring?: T.Mesh
  ribbon?: T.Mesh
  chips: { mesh: T.Mesh, vx: number, vy: number, vz: number }[]
  dispose: () => void
}

function buildFlatPieceGeo(piece: MirrorPiece, scale: number): { front: T.BufferGeometry, edge: T.BufferGeometry } {
  const [cu, cv] = piece.centroid
  const pos: number[] = []
  const idx: number[] = []
  const edgePts: number[] = []
  for (const [u, v] of piece.points) {
    const x = (u - cu) * scale
    const z = (v - cv) * scale
    pos.push(x, 0, z)
    edgePts.push(x, 0.008, z)
  }
  for (const [a, b, c] of piece.triangles) idx.push(a, b, c)
  const front = new T.BufferGeometry()
  front.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
  front.setIndex(idx)
  front.computeVertexNormals()
  const edge = new T.BufferGeometry()
  edge.setAttribute('position', new T.Float32BufferAttribute(edgePts, 3))
  return { front, edge }
}

export class ShardsView {
  private root = new T.Group()
  private peds: PedVisual[] = []
  private visuals = new Map<number, ShardVisual>()
  private dropTracks = new Map<number, DropTrack>()
  private bursts: BurstFX[] = []
  private shardGeo: T.BufferGeometry
  private edgeGeo: T.EdgesGeometry
  private pieceGeos: { front: T.BufferGeometry, edge: T.BufferGeometry }[]
  private beamGeo: T.CylinderGeometry
  private floorRingGeo: T.RingGeometry
  private chipGeo: T.OctahedronGeometry

  constructor(private scene: T.Scene) {
    this.root.name = 'shard_race_world'
    this.root.visible = false
    scene.add(this.root)

    // Pedestal/loose shard prism.
    const g = new T.OctahedronGeometry(1, 0)
    g.scale(0.175, 0.34, 0.058)
    this.shardGeo = g
    this.edgeGeo = new T.EdgesGeometry(g)
    // Exact matching beveled mirror-glass shard geometries for broken-off pieces (0.42m span for clear tracking).
    this.pieceGeos = SLOT_PIECES.map(p => buildFlatPieceGeo(p, 0.42))
    this.beamGeo = new T.CylinderGeometry(0.05, 0.20, 1.55, 10, 1, true)
    this.floorRingGeo = new T.RingGeometry(0.36, 0.49, 28)
    this.floorRingGeo.rotateX(-PI / 2)
    this.chipGeo = new T.OctahedronGeometry(0.052, 0)
    this.chipGeo.scale(0.65, 1.3, 0.25)

    const walnut = new T.MeshStandardMaterial({ color: 0x2e1f1c, roughness: 0.62, metalness: 0.08 })
    const brass = new T.MeshStandardMaterial({ color: 0xd4a456, roughness: 0.32, metalness: 0.65 })
    const velvet = new T.MeshStandardMaterial({ color: 0x163842, roughness: 0.85, metalness: 0.04 })
    const baseGeo = new T.CylinderGeometry(0.28, 0.34, 0.14, 8)
    const shaftGeo = new T.CylinderGeometry(0.16, 0.21, 0.56, 8)
    const capGeo = new T.CylinderGeometry(0.29, 0.23, 0.10, 8)
    const padGeo = new T.CylinderGeometry(0.23, 0.24, 0.04, 16)
    const ringGeo = new T.RingGeometry(0.31, 0.38, 28)
    ringGeo.rotateX(-PI / 2)

    for (const ped of PEDESTALS) {
      const grp = new T.Group()
      grp.position.set(ped.x, ped.y, ped.z)
      const base = new T.Mesh(baseGeo, brass); base.position.y = 0.07; base.castShadow = true; base.receiveShadow = true
      const shaft = new T.Mesh(shaftGeo, walnut); shaft.position.y = 0.41; shaft.castShadow = true; shaft.receiveShadow = true
      const cap = new T.Mesh(capGeo, brass); cap.position.y = 0.73; cap.castShadow = true
      const pad = new T.Mesh(padGeo, velvet); pad.position.y = 0.79
      const ringMat = new T.MeshBasicMaterial({
        color: 0x9cfef0, transparent: true, opacity: 0.12, side: T.DoubleSide, depthWrite: false
      })
      const ring = new T.Mesh(ringGeo, ringMat)
      ring.position.y = 0.018
      grp.add(base, shaft, cap, pad, ring)
      grp.traverse(o => { o.layers.mask = 13 })
      this.root.add(grp)
      this.peds.push({ group: grp, ringMat, tier: ped.tier })
    }
  }

  private makeShardVisual(): ShardVisual {
    const group = new T.Group()
    const crystalMat = new T.MeshStandardMaterial({
      color: 0xdffeff,
      emissive: 0x4ccdd8,
      emissiveIntensity: 0.72,
      roughness: 0.08,
      metalness: 0.42,
    })
    const crystal = new T.Mesh(this.shardGeo, crystalMat)
    crystal.castShadow = true
    const edgeMat = new T.MeshBasicMaterial({ color: 0xfff6d2, transparent: true, opacity: 0.9 })
    crystal.add(new T.LineSegments(this.edgeGeo, edgeMat))

    // Exact-shape flat beveled mirror-glass fragment (used when a fitted mirror piece breaks out!).
    const mirrorPiece = new T.Group()
    const mirrorFrontMat = new T.MeshStandardMaterial({
      color: 0xf4ffff,
      emissive: 0x9ee8f5,
      emissiveIntensity: 0.85,
      roughness: 0.08,
      metalness: 0.35,
      side: T.DoubleSide,
    })
    const frontMesh = new T.Mesh(this.pieceGeos[2].front, mirrorFrontMat)
    frontMesh.castShadow = true
    const rimLine = new T.LineLoop(this.pieceGeos[2].edge, new T.LineBasicMaterial({ color: 0xffffff }))
    mirrorPiece.add(frontMesh, rimLine)
    mirrorPiece.visible = false

    const beamMat = new T.MeshBasicMaterial({
      color: 0x8ef7ec, transparent: true, opacity: 0.16,
      side: T.DoubleSide, depthWrite: false, blending: T.AdditiveBlending
    })
    const beam = new T.Mesh(this.beamGeo, beamMat)
    beam.position.y = 1.15

    const floorRingMat = new T.MeshBasicMaterial({
      color: 0xffe08a, transparent: true, opacity: 0.78,
      side: T.DoubleSide, depthWrite: false, blending: T.AdditiveBlending
    })
    const floorRing = new T.Mesh(this.floorRingGeo, floorRingMat)
    floorRing.position.y = 0.025

    group.add(crystal, mirrorPiece, beam, floorRing)
    group.traverse(o => { o.layers.mask = 13 })
    this.root.add(group)
    return {
      group, crystal, crystalMat, edgeMat,
      mirrorPiece, mirrorFrontMat, mirrorPieceSlot: 2,
      beam, beamMat, floorRing, floorRingMat, lastState: ''
    }
  }

  // Anchor a dropped shard's visual launch directly to the victim's 3D hand mirror world position,
  // and spawn a brief luminous silver arc trail so rivals can follow the exact piece to the floor!
  trackDrop(shardId: number, origin: T.Vector3, dest: { x: number, y: number, z: number }, fromFitted: boolean, slotIndex: number) {
    this.dropTracks.set(shardId, {
      fromX: origin.x,
      fromY: origin.y,
      fromZ: origin.z,
      fromFitted,
      slotIndex: Math.max(0, Math.min(2, slotIndex)),
    })

    // Subtle silver trajectory ribbon from the victim's hand mirror -> apex -> landing spot.
    const group = new T.Group()
    const disposables: (T.BufferGeometry | T.Material)[] = []
    const start = origin.clone()
    const end = new T.Vector3(dest.x, dest.y + 0.12, dest.z)
    const mid = start.clone().lerp(end, 0.45)
    mid.y = Math.max(start.y, end.y) + (fromFitted ? 0.78 : 0.48)
    const curve = new T.QuadraticBezierCurve3(start, mid, end)
    const ribGeo = new T.TubeGeometry(curve, 18, fromFitted ? 0.026 : 0.018, 6, false)
    const ribCol = fromFitted ? new T.Color(2.4, 2.5, 2.2) : new T.Color(1.4, 2.2, 2.1)
    const ribMat = new T.MeshBasicMaterial({
      color: ribCol, transparent: true, opacity: fromFitted ? 0.72 : 0.48,
      depthWrite: false, blending: T.AdditiveBlending
    })
    const ribbon = new T.Mesh(ribGeo, ribMat)
    ribbon.layers.mask = 13
    group.add(ribbon)
    disposables.push(ribGeo, ribMat)

    // Landing shock ring right where the stealable piece hits the carpet.
    const ringGeo = new T.RingGeometry(0.18, 0.34, 32).rotateX(-PI / 2)
    const ringMat = new T.MeshBasicMaterial({
      color: fromFitted ? new T.Color(2.6, 2.0, 0.9) : new T.Color(1.4, 2.1, 2.0),
      transparent: true, opacity: 0.9, side: T.DoubleSide, depthWrite: false, blending: T.AdditiveBlending
    })
    const ring = new T.Mesh(ringGeo, ringMat)
    ring.position.set(dest.x, dest.y + 0.04, dest.z)
    ring.layers.mask = 13
    group.add(ring)
    disposables.push(ringGeo, ringMat)

    this.scene.add(group)
    this.bursts.push({
      age: 0,
      duration: fromFitted ? 1.15 : 0.85,
      group,
      ring,
      ribbon,
      chips: [],
      dispose: () => { this.scene.remove(group); for (const d of disposables) d.dispose() }
    })
  }

  burst(ev: ShardEvent) {
    if (ev.kind !== 'fit_done' && ev.kind !== 'return') return
    const group = new T.Group()
    const disposables: (T.BufferGeometry | T.Material)[] = []
    const isFinal = ev.kind === 'fit_done' && ev.final
    const col = isFinal ? new T.Color(2.6, 2.2, 1.0) : new T.Color(1.2, 2.4, 2.25)

    const ringGeo = new T.RingGeometry(0.18, isFinal ? 0.36 : 0.28, 32).rotateX(-PI / 2)
    const ringMat = new T.MeshBasicMaterial({
      color: col, transparent: true, opacity: 0.95, side: T.DoubleSide, depthWrite: false, blending: T.AdditiveBlending
    })
    const ring = new T.Mesh(ringGeo, ringMat)
    const bx = 'x' in ev ? ev.x : 0
    const by = 'y' in ev ? ev.y : 0
    const bz = 'z' in ev ? ev.z : 0
    ring.position.set(bx, by + 1.05, bz)
    ring.layers.mask = 13
    group.add(ring)
    disposables.push(ringGeo, ringMat)

    const chips: { mesh: T.Mesh, vx: number, vy: number, vz: number }[] = []
    const chipCount = isFinal ? 10 : 5
    for (let k = 0; k < chipCount; k++) {
      const a = (k / chipCount) * PI * 2 + 0.3
      const spd = isFinal ? 2.1 : 1.15
      const cm = new T.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.92, depthWrite: false, blending: T.AdditiveBlending })
      const mesh = new T.Mesh(this.chipGeo, cm)
      mesh.position.set(bx, by + 1.12, bz)
      mesh.layers.mask = 13
      group.add(mesh)
      disposables.push(cm)
      chips.push({ mesh, vx: Math.cos(a) * spd, vy: 1.4 + (k % 3) * 0.45, vz: Math.sin(a) * spd })
    }

    this.scene.add(group)
    this.bursts.push({
      age: 0,
      duration: isFinal ? 1.45 : 0.72,
      group, ring, chips,
      dispose: () => { this.scene.remove(group); for (const d of disposables) d.dispose() }
    })
  }

  update(shardMode: boolean, shards: Shard[], playerCount: number, time: number, dt: number, reduced: boolean) {
    this.root.visible = shardMode
    if (!shardMode) {
      for (const b of this.bursts) b.dispose()
      this.bursts.length = 0
      this.dropTracks.clear()
      return
    }

    const activePeds = new Set<number>()
    for (const s of shards) if (s.state === 'pedestal') activePeds.add(s.pedestal)
    const maxTier = playerCount >= 9 ? 4 : playerCount >= 5 ? 3 : playerCount >= 3 ? 2 : 1
    for (let i = 0; i < this.peds.length; i++) {
      const pv = this.peds[i]
      const hasShard = activePeds.has(i)
      pv.group.visible = pv.tier <= maxTier || hasShard
      pv.ringMat.opacity = hasShard ? (0.42 + (reduced ? 0 : 0.14 * sin(time * 3.2 + i))) : 0.08
      pv.ringMat.color.setHex(hasShard ? 0x9cfef0 : 0xc59a58)
    }

    const seen = new Set<number>()
    for (const s of shards) {
      if (s.state === 'carried') {
        this.dropTracks.delete(s.id)
        continue
      }
      if (s.state === 'pedestal') this.dropTracks.delete(s.id)
      seen.add(s.id)
      let vis = this.visuals.get(s.id)
      if (!vis) {
        vis = this.makeShardVisual()
        this.visuals.set(s.id, vis)
      }
      vis.group.visible = true
      if (s.state === 'pedestal') {
        const bob = reduced ? 0 : 0.075 * sin(time * 2.8 + s.id)
        vis.group.position.set(s.x, s.y, s.z)
        vis.crystal.visible = true
        vis.mirrorPiece.visible = false
        vis.crystal.position.set(0, 1.24 + bob, 0)
        vis.crystal.rotation.set(0, reduced ? 0.5 : time * 1.15 + s.id, 0.12 * sin(time * 1.7 + s.id))
        vis.crystal.scale.setScalar(1.0)
        vis.crystalMat.color.setHex(0xdffeff)
        vis.crystalMat.emissive.setHex(0x4ccdd8)
        vis.crystalMat.emissiveIntensity = 0.72 + (reduced ? 0 : 0.16 * sin(time * 4 + s.id))
        vis.beam.visible = true
        vis.beamMat.opacity = 0.15 + (reduced ? 0 : 0.04 * sin(time * 2.5 + s.id))
        vis.floorRing.visible = false
      } else {
        // Dropped floor shard: ONE continuous piece leaving the victim's mirror -> arc -> floor bounce -> settle!
        const tr = this.dropTracks.get(s.id)
        const fx = tr ? tr.fromX : s.fromX
        const fy = tr ? tr.fromY : s.fromY
        const fz = tr ? tr.fromZ : s.fromZ
        const frac = s.settle > 0 ? Math.max(0, Math.min(1, 1 - s.settle / DROP_SETTLE_TICKS)) : 1
        // Smooth horizontal flight + distinct 2-phase arc (main toss 0..0.68, crisp floor bounce 0.68..1.0).
        const px = fx + (s.x - fx) * frac
        const pz = fz + (s.z - fz) * frac
        let py = s.y + 0.08
        if (s.settle > 0) {
          if (frac < 0.68) {
            const u = frac / 0.68
            const base = fy + (s.y + 0.08 - fy) * u
            py = base + sin(u * PI) * (tr?.fromFitted ? 0.72 : 0.44)
          } else {
            const u = (frac - 0.68) / 0.32
            py = s.y + 0.08 + sin(u * PI) * 0.24
          }
        }
        vis.group.position.set(px, s.y, pz)
        const localY = Math.max(0.06, py - s.y)

        if (tr?.fromFitted) {
          // Swap geometry to the exact matching broken outer mirror piece!
          if (vis.mirrorPieceSlot !== tr.slotIndex) {
            vis.mirrorPieceSlot = tr.slotIndex
            const front = vis.mirrorPiece.children[0] as T.Mesh
            const rim = vis.mirrorPiece.children[1] as T.LineLoop
            front.geometry = this.pieceGeos[tr.slotIndex].front
            rim.geometry = this.pieceGeos[tr.slotIndex].edge
          }
          vis.crystal.visible = false
          vis.mirrorPiece.visible = true
          vis.mirrorPiece.position.set(0, localY, 0)
          if (s.settle > 0) {
            vis.mirrorPiece.rotation.set(frac * PI * 2.2, s.id + frac * 5.0, frac * PI * 1.4)
          } else {
            // Resting slightly canted on the floor so the bright silver mirror face catches the camera!
            vis.mirrorPiece.rotation.set(0.28, s.id * 1.3 + (reduced ? 0 : sin(time * 2.2) * 0.12), 0.12)
          }
          vis.mirrorFrontMat.emissiveIntensity = s.settle > 0 ? 1.35 : (0.78 + (reduced ? 0 : 0.24 * sin(time * 5.5 + s.id)))
        } else {
          vis.crystal.visible = true
          vis.mirrorPiece.visible = false
          vis.crystal.position.set(0, localY + 0.04, 0)
          vis.crystal.rotation.set(1.24, s.id * 1.1 + (s.settle > 0 ? frac * 5.2 : 0), 0.35)
          vis.crystal.scale.setScalar(0.98)
          vis.crystalMat.color.setHex(0xfff5d6)
          vis.crystalMat.emissive.setHex(0xffc966)
          vis.crystalMat.emissiveIntensity = 0.85 + (reduced ? 0 : 0.2 * sin(time * 6.5 + s.id))
        }

        vis.beam.visible = false
        vis.floorRing.visible = true
        // Floor ring stays anchored on the floor beneath the falling/settled shard so rivals spot the landing immediately!
        vis.floorRing.position.set(s.x - px, 0.025, s.z - pz)
        const pulse = reduced ? 1 : 1 + 0.18 * sin(time * 5.2 + s.id)
        vis.floorRing.scale.setScalar(pulse)
        vis.floorRingMat.opacity = 0.62 + (reduced ? 0 : 0.24 * (0.5 + 0.5 * sin(time * 5.2 + s.id)))
      }
      vis.lastState = s.state
    }
    for (const [id, vis] of this.visuals) {
      if (!seen.has(id)) {
        this.root.remove(vis.group)
        vis.crystalMat.dispose(); vis.edgeMat.dispose(); vis.mirrorFrontMat.dispose(); vis.beamMat.dispose(); vis.floorRingMat.dispose()
        this.visuals.delete(id)
        this.dropTracks.delete(id)
      }
    }

    for (let i = this.bursts.length - 1; i >= 0; i--) {
      const b = this.bursts[i]
      b.age += dt
      if (b.age >= b.duration) { b.dispose(); this.bursts.splice(i, 1); continue }
      const k = b.age / b.duration
      const fade = Math.pow(1 - k, 1.45)
      if (b.ring) {
        b.ring.scale.setScalar(1 + k * 3.0)
        ;(b.ring.material as T.MeshBasicMaterial).opacity = fade * 0.88
      }
      if (b.ribbon) {
        ;(b.ribbon.material as T.MeshBasicMaterial).opacity = fade * 0.72
      }
      for (const ch of b.chips) {
        ch.mesh.position.x += ch.vx * dt
        ch.mesh.position.y += ch.vy * dt
        ch.mesh.position.z += ch.vz * dt
        ch.vy -= 5.2 * dt
        ch.mesh.rotation.x += dt * 7
        ch.mesh.rotation.y += dt * 5
        ;(ch.mesh.material as T.MeshBasicMaterial).opacity = fade
      }
    }
  }
}
