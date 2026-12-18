import * as T from 'three'
import {
  PEDESTALS, DROP_SETTLE_TICKS,
  type Shard, type ShardEvent
} from '../../../../packages/manor/shards'

const { sin, PI } = Math

type PedVisual = {
  group: T.Group
  ringMat: T.MeshBasicMaterial
  tier: number
}

type ShardVisual = {
  group: T.Group
  crystal: T.Mesh
  crystalMat: T.MeshStandardMaterial
  edgeMat: T.MeshBasicMaterial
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
  ring: T.Mesh
  chips: { mesh: T.Mesh, vx: number, vy: number, vz: number }[]
  dispose: () => void
}

export class ShardsView {
  private root = new T.Group()
  private peds: PedVisual[] = []
  private visuals = new Map<number, ShardVisual>()
  private bursts: BurstFX[] = []
  private shardGeo: T.BufferGeometry
  private edgeGeo: T.EdgesGeometry
  private beamGeo: T.CylinderGeometry
  private floorRingGeo: T.RingGeometry
  private chipGeo: T.OctahedronGeometry

  constructor(private scene: T.Scene) {
    this.root.name = 'shard_race_world'
    this.root.visible = false
    scene.add(this.root)

    // Faceted beveled glass shard prism (distinct asymmetric diamond silhouette).
    const g = new T.OctahedronGeometry(1, 0)
    g.scale(0.175, 0.34, 0.058)
    this.shardGeo = g
    this.edgeGeo = new T.EdgesGeometry(g)
    this.beamGeo = new T.CylinderGeometry(0.05, 0.20, 1.55, 10, 1, true)
    this.floorRingGeo = new T.RingGeometry(0.32, 0.43, 28)
    this.floorRingGeo.rotateX(-PI / 2)
    this.chipGeo = new T.OctahedronGeometry(0.055, 0)
    this.chipGeo.scale(0.65, 1.3, 0.25)

    // Build ornate Manor pedestals (dark walnut + aged brass trim).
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

    const beamMat = new T.MeshBasicMaterial({
      color: 0x8ef7ec, transparent: true, opacity: 0.16,
      side: T.DoubleSide, depthWrite: false, blending: T.AdditiveBlending
    })
    const beam = new T.Mesh(this.beamGeo, beamMat)
    beam.position.y = 1.15

    const floorRingMat = new T.MeshBasicMaterial({
      color: 0xffe08a, transparent: true, opacity: 0.72,
      side: T.DoubleSide, depthWrite: false, blending: T.AdditiveBlending
    })
    const floorRing = new T.Mesh(this.floorRingGeo, floorRingMat)
    floorRing.position.y = 0.025

    group.add(crystal, beam, floorRing)
    group.traverse(o => { o.layers.mask = 13 })
    this.root.add(group)
    return { group, crystal, crystalMat, edgeMat, beam, beamMat, floorRing, floorRingMat, lastState: '' }
  }

  burst(ev: ShardEvent) {
    if (ev.kind !== 'fit_done' && ev.kind !== 'drop' && ev.kind !== 'return') return
    const group = new T.Group()
    const disposables: (T.BufferGeometry | T.Material)[] = []
    const isFinal = ev.kind === 'fit_done' && ev.final
    const isBreak = ev.kind === 'drop' && ev.fromFitted
    const col = isFinal ? new T.Color(2.6, 2.2, 1.0)
      : isBreak ? new T.Color(2.4, 1.45, 0.72)
      : ev.kind === 'drop' ? new T.Color(1.4, 2.1, 2.0)
      : new T.Color(1.2, 2.4, 2.25)

    const ringGeo = new T.RingGeometry(0.18, isFinal ? 0.36 : 0.28, 32).rotateX(-PI / 2)
    const ringMat = new T.MeshBasicMaterial({
      color: col, transparent: true, opacity: 0.95, side: T.DoubleSide, depthWrite: false, blending: T.AdditiveBlending
    })
    const ring = new T.Mesh(ringGeo, ringMat)
    const bx = 'x' in ev ? ev.x : 0
    const by = 'y' in ev ? ev.y : 0
    const bz = 'z' in ev ? ev.z : 0
    ring.position.set(bx, by + (ev.kind === 'drop' ? 0.14 : 1.05), bz)
    ring.layers.mask = 13
    group.add(ring)
    disposables.push(ringGeo, ringMat)

    const chips: { mesh: T.Mesh, vx: number, vy: number, vz: number }[] = []
    const chipCount = isFinal ? 10 : isBreak ? 8 : 5
    for (let k = 0; k < chipCount; k++) {
      const a = (k / chipCount) * PI * 2 + 0.3
      const spd = isFinal ? 2.1 : isBreak ? 1.85 : 1.15
      const cm = new T.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.92, depthWrite: false, blending: T.AdditiveBlending })
      const mesh = new T.Mesh(this.chipGeo, cm)
      mesh.position.set(bx, by + (ev.kind === 'drop' ? 0.28 : 1.12), bz)
      mesh.layers.mask = 13
      group.add(mesh)
      disposables.push(cm)
      chips.push({ mesh, vx: Math.cos(a) * spd, vy: 1.4 + (k % 3) * 0.45, vz: Math.sin(a) * spd })
    }

    this.scene.add(group)
    this.bursts.push({
      age: 0,
      duration: isFinal ? 1.45 : isBreak ? 0.95 : 0.72,
      group, ring, chips,
      dispose: () => { this.scene.remove(group); for (const d of disposables) d.dispose() }
    })
  }

  update(shardMode: boolean, shards: Shard[], playerCount: number, time: number, dt: number, reduced: boolean) {
    this.root.visible = shardMode
    if (!shardMode) {
      for (const b of this.bursts) b.dispose()
      this.bursts.length = 0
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

    // Remove visuals for consumed/retired shards.
    const seen = new Set<number>()
    for (const s of shards) {
      if (s.state === 'carried') continue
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
        // Dropped floor shard: visible bounce/skid during settle, then tilted low on floor with pulsing ring.
        const frac = s.settle > 0 ? 1 - s.settle / DROP_SETTLE_TICKS : 1
        const px = s.fromX + (s.x - s.fromX) * frac
        const pz = s.fromZ + (s.z - s.fromZ) * frac
        const arc = s.settle > 0 ? Math.abs(sin(frac * PI * 1.5)) * 0.48 * (1 - frac * 0.65) : 0
        const py = (s.fromY + (s.y - s.fromY) * frac) * (s.settle > 0 ? 1 : 0) + (s.settle > 0 ? 0 : s.y)
        vis.group.position.set(px, py, pz)
        vis.crystal.position.set(0, 0.12 + arc, 0)
        vis.crystal.rotation.set(1.24, s.id * 1.1 + (s.settle > 0 ? frac * 4.5 : 0), 0.35)
        vis.crystal.scale.setScalar(0.95)
        vis.crystalMat.color.setHex(0xfff5d6)
        vis.crystalMat.emissive.setHex(0xffc966)
        vis.crystalMat.emissiveIntensity = 0.85 + (reduced ? 0 : 0.2 * sin(time * 6.5 + s.id))
        vis.beam.visible = false
        vis.floorRing.visible = true
        const pulse = reduced ? 1 : 1 + 0.18 * sin(time * 5.2 + s.id)
        vis.floorRing.scale.setScalar(pulse)
        vis.floorRingMat.opacity = 0.55 + (reduced ? 0 : 0.25 * (0.5 + 0.5 * sin(time * 5.2 + s.id)))
      }
      vis.lastState = s.state
    }
    for (const [id, vis] of this.visuals) {
      if (!seen.has(id)) {
        this.root.remove(vis.group)
        vis.crystalMat.dispose(); vis.edgeMat.dispose(); vis.beamMat.dispose(); vis.floorRingMat.dispose()
        this.visuals.delete(id)
      }
    }

    // Update one-shot shatter/seat bursts.
    for (let i = this.bursts.length - 1; i >= 0; i--) {
      const b = this.bursts[i]
      b.age += dt
      if (b.age >= b.duration) { b.dispose(); this.bursts.splice(i, 1); continue }
      const k = b.age / b.duration
      const fade = Math.pow(1 - k, 1.5)
      b.ring.scale.setScalar(1 + k * 3.4)
      ;(b.ring.material as T.MeshBasicMaterial).opacity = fade * 0.92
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
