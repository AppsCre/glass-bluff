import * as T from 'three'
import {
  PEDESTALS, CENTER_PEDESTALS, BALLROOM_LIGHT, DROP_SETTLE_TICKS,
  type Shard, type ShardEvent
} from '../../../../packages/manor/shards'
import { SLOT_PIECES, type MirrorPiece } from './mirror-shape'

const { sin, PI } = Math

type PedVisual = {
  group: T.Group
  ringMat: T.MeshBasicMaterial
  phase: 1 | 2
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
  private centerPeds: { group: T.Group, ringMat: T.MeshBasicMaterial }[] = []
  private ballroomGroup = new T.Group()
  private ballroomOuterMat!: T.MeshBasicMaterial
  private ballroomInnerMat!: T.MeshBasicMaterial
  private ballroomBeamMat!: T.MeshBasicMaterial
  private ballroomRiseRing!: T.Mesh
  private ballroomRiseMat!: T.MeshBasicMaterial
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

    const g = new T.OctahedronGeometry(1, 0)
    g.scale(0.175, 0.34, 0.058)
    this.shardGeo = g
    this.edgeGeo = new T.EdgesGeometry(g)
    this.pieceGeos = SLOT_PIECES.map(p => buildFlatPieceGeo(p, 0.42))
    this.beamGeo = new T.CylinderGeometry(0.05, 0.20, 1.55, 10, 1, true)
    this.floorRingGeo = new T.RingGeometry(0.36, 0.49, 28)
    this.floorRingGeo.rotateX(-PI / 2)
    this.chipGeo = new T.OctahedronGeometry(0.052, 0)
    this.chipGeo.scale(0.65, 1.3, 0.25)

    const walnut = new T.MeshStandardMaterial({ color: 0x2e1f1c, roughness: 0.62, metalness: 0.08 })
    const brass = new T.MeshStandardMaterial({ color: 0xd4a456, roughness: 0.32, metalness: 0.65 })
    const velvet = new T.MeshStandardMaterial({ color: 0x163842, roughness: 0.85, metalness: 0.04 })
    const warmVelvet = new T.MeshStandardMaterial({ color: 0x3b261b, roughness: 0.85, metalness: 0.05 })
    const baseGeo = new T.CylinderGeometry(0.28, 0.34, 0.14, 8)
    const shaftGeo = new T.CylinderGeometry(0.16, 0.21, 0.56, 8)
    const capGeo = new T.CylinderGeometry(0.29, 0.23, 0.10, 8)
    const padGeo = new T.CylinderGeometry(0.23, 0.24, 0.04, 16)
    const ringGeo = new T.RingGeometry(0.31, 0.38, 28).rotateX(-PI / 2)

    // Outer glass pedestals (Downstairs Phase 1 + Upstairs Phase 2).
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
      this.peds.push({ group: grp, ringMat, phase: ped.phase })
    }

    // Low warm brass starter-center plinths (visible when a center rests there; highlighted only for unequipped guests).
    const cBaseGeo = new T.CylinderGeometry(0.24, 0.29, 0.12, 8)
    const cShaftGeo = new T.CylinderGeometry(0.12, 0.16, 0.42, 8)
    const cCapGeo = new T.CylinderGeometry(0.24, 0.19, 0.08, 8)
    for (const cp of CENTER_PEDESTALS) {
      const grp = new T.Group()
      grp.position.set(cp.x, cp.y, cp.z)
      const base = new T.Mesh(cBaseGeo, brass); base.position.y = 0.06; base.castShadow = true
      const shaft = new T.Mesh(cShaftGeo, warmVelvet); shaft.position.y = 0.33; shaft.castShadow = true
      const cap = new T.Mesh(cCapGeo, brass); cap.position.y = 0.58; cap.castShadow = true
      const ringMat = new T.MeshBasicMaterial({
        color: 0xffdf8a, transparent: true, opacity: 0.35, side: T.DoubleSide, depthWrite: false
      })
      const ring = new T.Mesh(ringGeo, ringMat)
      ring.position.y = 0.018
      grp.add(base, shaft, cap, ring)
      grp.traverse(o => { o.layers.mask = 13 })
      this.root.add(grp)
      this.centerPeds.push({ group: grp, ringMat })
    }

    // Ballroom Skylight Showdown Zone (Room 16, y = HEIGHT, x = 0, z = 14).
    this.ballroomGroup.position.set(BALLROOM_LIGHT.x, BALLROOM_LIGHT.y, BALLROOM_LIGHT.z)
    this.ballroomOuterMat = new T.MeshBasicMaterial({
      color: 0xffe084, transparent: true, opacity: 0.55, side: T.DoubleSide, depthWrite: false, blending: T.AdditiveBlending
    })
    const outerRing = new T.Mesh(new T.RingGeometry(BALLROOM_LIGHT.radius - 0.14, BALLROOM_LIGHT.radius, 48).rotateX(-PI / 2), this.ballroomOuterMat)
    outerRing.position.y = 0.024
    this.ballroomInnerMat = new T.MeshBasicMaterial({
      color: 0xfff3c8, transparent: true, opacity: 0.16, side: T.DoubleSide, depthWrite: false, blending: T.AdditiveBlending
    })
    const innerDisk = new T.Mesh(new T.CircleGeometry(BALLROOM_LIGHT.radius - 0.14, 48).rotateX(-PI / 2), this.ballroomInnerMat)
    innerDisk.position.y = 0.020
    this.ballroomBeamMat = new T.MeshBasicMaterial({
      color: 0xffe7a0, transparent: true, opacity: 0.11, side: T.DoubleSide, depthWrite: false, blending: T.AdditiveBlending
    })
    const beam = new T.Mesh(new T.CylinderGeometry(1.15, BALLROOM_LIGHT.radius * 0.92, 4.4, 24, 1, true), this.ballroomBeamMat)
    beam.position.y = 2.2
    this.ballroomRiseMat = new T.MeshBasicMaterial({
      color: 0xfff8d8, transparent: true, opacity: 0, side: T.DoubleSide, depthWrite: false, blending: T.AdditiveBlending
    })
    this.ballroomRiseRing = new T.Mesh(new T.RingGeometry(1.4, 1.75, 40).rotateX(-PI / 2), this.ballroomRiseMat)
    this.ballroomRiseRing.position.y = 0.4
    this.ballroomGroup.add(outerRing, innerDisk, beam, this.ballroomRiseRing)
    this.ballroomGroup.traverse(o => { o.layers.mask = 13 })
    this.root.add(this.ballroomGroup)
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

  trackDrop(shardId: number, origin: T.Vector3, dest: { x: number, y: number, z: number }, fromFitted: boolean, slotIndex: number) {
    this.dropTracks.set(shardId, {
      fromX: origin.x,
      fromY: origin.y,
      fromZ: origin.z,
      fromFitted,
      slotIndex: Math.max(0, Math.min(2, slotIndex)),
    })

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
      group, ring, ribbon, chips: [],
      dispose: () => { this.scene.remove(group); for (const d of disposables) d.dispose() }
    })
  }

  burst(ev: ShardEvent, origin?: { x: number, y: number, z: number }) {
    if (ev.kind !== 'fit_done' && ev.kind !== 'return' && ev.kind !== 'win') return
    const group = new T.Group()
    const disposables: (T.BufferGeometry | T.Material)[] = []
    const isWin = ev.kind === 'win'
    const isCenterAwake = ev.kind === 'fit_done' && ev.isCenter
    const isReady = ev.kind === 'fit_done' && ev.readyForBallroom
    const col = isWin ? new T.Color(3.0, 2.5, 1.15)
      : isReady ? new T.Color(2.6, 2.15, 0.95)
      : isCenterAwake ? new T.Color(2.2, 2.4, 1.9)
      : new T.Color(1.2, 2.4, 2.25)

    const ringGeo = new T.RingGeometry(0.18, isWin ? 0.55 : isReady ? 0.38 : 0.28, 32).rotateX(-PI / 2)
    const ringMat = new T.MeshBasicMaterial({
      color: col, transparent: true, opacity: 0.95, side: T.DoubleSide, depthWrite: false, blending: T.AdditiveBlending
    })
    const ring = new T.Mesh(ringGeo, ringMat)
    const bx = origin ? origin.x : ('x' in ev ? ev.x : BALLROOM_LIGHT.x)
    const by = origin ? origin.y : ('y' in ev ? ev.y : BALLROOM_LIGHT.y)
    const bz = origin ? origin.z : ('z' in ev ? ev.z : BALLROOM_LIGHT.z)
    ring.position.set(bx, by + 1.05, bz)
    ring.layers.mask = 13
    group.add(ring)
    disposables.push(ringGeo, ringMat)

    const chips: { mesh: T.Mesh, vx: number, vy: number, vz: number }[] = []
    const chipCount = isWin ? 14 : isReady || isCenterAwake ? 8 : 5
    for (let k = 0; k < chipCount; k++) {
      const a = (k / chipCount) * PI * 2 + 0.3
      const spd = isWin ? 2.8 : isReady ? 2.0 : 1.25
      const cm = new T.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.92, depthWrite: false, blending: T.AdditiveBlending })
      const mesh = new T.Mesh(this.chipGeo, cm)
      mesh.position.set(bx, by + 1.12, bz)
      mesh.layers.mask = 13
      group.add(mesh)
      disposables.push(cm)
      chips.push({ mesh, vx: Math.cos(a) * spd, vy: 1.45 + (k % 3) * 0.5, vz: Math.sin(a) * spd })
    }

    this.scene.add(group)
    this.bursts.push({
      age: 0,
      duration: isWin ? 1.8 : isReady || isCenterAwake ? 1.1 : 0.72,
      group, ring, chips,
      dispose: () => { this.scene.remove(group); for (const d of disposables) d.dispose() }
    })
  }

  update(
    shardMode: boolean,
    shards: Shard[],
    localHasCenter: boolean,
    upstairsOpen: boolean,
    anyWholeMirror: boolean,
    anyLighting: boolean,
    time: number,
    dt: number,
    reduced: boolean
  ) {
    this.root.visible = shardMode
    if (!shardMode) {
      for (const b of this.bursts) b.dispose()
      this.bursts.length = 0
      this.dropTracks.clear()
      return
    }

    const activeOuterPeds = new Set<number>()
    const activeCenterPeds = new Set<number>()
    for (const s of shards) {
      if (s.state === 'pedestal') {
        if (s.kind === 'center') activeCenterPeds.add(s.pedestal)
        else activeOuterPeds.add(s.pedestal)
      }
    }

    // Outer pedestals: show Phase 1 always; Phase 2 upstairs pedestals appear/ignite once upstairs lights come on!
    for (let i = 0; i < this.peds.length; i++) {
      const pv = this.peds[i]
      const hasShard = activeOuterPeds.has(i)
      pv.group.visible = pv.phase === 1 || upstairsOpen || hasShard
      pv.ringMat.opacity = hasShard ? (0.42 + (reduced ? 0 : 0.14 * sin(time * 3.2 + i))) : 0.08
      pv.ringMat.color.setHex(hasShard ? 0x9cfef0 : 0xc59a58)
    }

    // Starter center plinths: highlighted ONLY for guests who haven't started their mirror yet!
    for (let i = 0; i < this.centerPeds.length; i++) {
      const cp = this.centerPeds[i]
      const hasShard = activeCenterPeds.has(i)
      cp.group.visible = !localHasCenter && hasShard
      cp.ringMat.opacity = 0.45 + (reduced ? 0 : 0.2 * sin(time * 4.0 + i))
    }

    // Ballroom Skylight visual pulse: intensifies when someone has a whole mirror or is lighting it!
    const pulse = reduced ? 0.5 : 0.5 + 0.5 * sin(time * (anyLighting ? 7.5 : anyWholeMirror ? 4.2 : 1.8))
    this.ballroomOuterMat.opacity = anyLighting ? 0.92 : anyWholeMirror ? 0.65 + 0.25 * pulse : 0.34 + 0.12 * pulse
    this.ballroomInnerMat.opacity = anyLighting ? 0.32 + 0.14 * pulse : anyWholeMirror ? 0.18 + 0.10 * pulse : 0.08
    this.ballroomBeamMat.opacity = anyLighting ? 0.28 + 0.10 * pulse : anyWholeMirror ? 0.16 + 0.06 * pulse : 0.07
    this.ballroomRiseRing.visible = anyLighting
    if (anyLighting) {
      const cyc = (time * 1.4) % 1
      this.ballroomRiseRing.position.y = 0.2 + cyc * 3.8
      this.ballroomRiseRing.scale.setScalar(1.25 - cyc * 0.45)
      this.ballroomRiseMat.opacity = (1 - cyc) * 0.85
    }

    const seen = new Set<number>()
    for (const s of shards) {
      if (s.state === 'carried') {
        this.dropTracks.delete(s.id)
        continue
      }
      // Once the local player has their starter center, STOP highlighting remaining center shards!
      if (s.kind === 'center' && localHasCenter) continue
      if (s.state === 'pedestal') this.dropTracks.delete(s.id)
      seen.add(s.id)
      let vis = this.visuals.get(s.id)
      if (!vis) {
        vis = this.makeShardVisual()
        this.visuals.set(s.id, vis)
      }
      vis.group.visible = true
      if (s.state === 'pedestal') {
        const isCenter = s.kind === 'center'
        const bob = reduced ? 0 : 0.075 * sin(time * 2.8 + s.id)
        vis.group.position.set(s.x, s.y, s.z)
        vis.crystal.visible = true
        vis.mirrorPiece.visible = false
        vis.crystal.position.set(0, (isCenter ? 1.02 : 1.24) + bob, 0)
        vis.crystal.rotation.set(0, reduced ? 0.5 : time * 1.15 + s.id, 0.12 * sin(time * 1.7 + s.id))
        vis.crystal.scale.setScalar(isCenter ? 0.92 : 1.05)
        vis.crystalMat.color.setHex(isCenter ? 0xfff5d6 : 0xdffeff)
        vis.crystalMat.emissive.setHex(isCenter ? 0xefb956 : 0x4ccdd8)
        vis.crystalMat.emissiveIntensity = (isCenter ? 0.82 : 0.72) + (reduced ? 0 : 0.16 * sin(time * 4 + s.id))
        vis.beam.visible = true
        vis.beamMat.color.setHex(isCenter ? 0xffdf88 : 0x8ef7ec)
        vis.beamMat.opacity = (isCenter ? 0.22 : 0.16) + (reduced ? 0 : 0.04 * sin(time * 2.5 + s.id))
        vis.floorRing.visible = false
      } else {
        const tr = this.dropTracks.get(s.id)
        const fx = tr ? tr.fromX : s.fromX
        const fy = tr ? tr.fromY : s.fromY
        const fz = tr ? tr.fromZ : s.fromZ
        const frac = s.settle > 0 ? Math.max(0, Math.min(1, 1 - s.settle / DROP_SETTLE_TICKS)) : 1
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
        vis.floorRing.position.set(s.x - px, 0.025, s.z - pz)
        const pulseR = reduced ? 1 : 1 + 0.18 * sin(time * 5.2 + s.id)
        vis.floorRing.scale.setScalar(pulseR)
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
