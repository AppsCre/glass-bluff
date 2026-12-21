import * as T from 'three'
import { BALLROOM_LIGHT, DROP_SETTLE_TICKS, type Shard, type ShardEvent } from '../../../../packages/manor/shards'
import {onFloor,sweep,type Flight} from './mirror-kit'
const {sin,PI}=Math

// Gilded glass is worth two pieces: a tall gold shaft that can be seen down a corridor.
const shaftMat = new T.MeshBasicMaterial({ color: new T.Color(2.2, 1.55, .45), transparent: true, opacity: .16, side: T.DoubleSide, depthWrite: false, blending: T.AdditiveBlending })
const haloMat = new T.MeshBasicMaterial({ color: new T.Color(3, 2.2, .7), transparent: true, opacity: .8, side: T.DoubleSide, depthWrite: false, blending: T.AdditiveBlending })
const shaftGeo = new T.CylinderGeometry(.17, .34, 2.9, 20, 1, true)
const haloGeo = new T.RingGeometry(.42, .5, 36).rotateX(-PI / 2)
function gilding() {
  const group = new T.Group()
  const shaft = new T.Mesh(shaftGeo, shaftMat), halo = new T.Mesh(haloGeo, haloMat), crown = new T.Mesh(haloGeo, haloMat)
  shaft.position.y = 1.45; halo.position.y = .03
  crown.scale.setScalar(.55)
  group.add(shaft, halo, crown)
  group.traverse(o => { o.layers.mask = 13 })
  return { group, crown }
}

type BurstFX = {
  age: number
  duration: number
  group: T.Group
  ring?: T.Mesh
  chips: { mesh: T.Mesh, vx: number, vy: number, vz: number }[]
  dispose: () => void
}

export class ShardsView {
  private root = new T.Group()
  private visuals = new Map<number, ReturnType<typeof onFloor>&{key:string}>()
  private dropTracks = new Map<number,Flight>()
  private gilt = new Map<number,ReturnType<typeof gilding>>()
  private ballroomGroup = new T.Group()
  private ballroomOuterMat!: T.MeshBasicMaterial
  private ballroomInnerMat!: T.MeshBasicMaterial
  private ballroomBeamMat!: T.MeshBasicMaterial
  private ballroomBeam!: T.Mesh
  private ballroomRiseRing!: T.Mesh
  private ballroomRiseMat!: T.MeshBasicMaterial
  private bursts: BurstFX[] = []
  private chipGeo:T.OctahedronGeometry
  constructor(private scene: T.Scene) {
    this.root.name = 'shard_race_world'
    this.root.visible = false
    scene.add(this.root)

    this.chipGeo = new T.OctahedronGeometry(0.052, 0)
    this.chipGeo.scale(0.65, 1.3, 0.25)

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
    this.ballroomBeam = beam
    this.ballroomRiseMat = new T.MeshBasicMaterial({
      color: 0xfff8d8, transparent: true, opacity: 0, side: T.DoubleSide, depthWrite: false, blending: T.AdditiveBlending
    })
    this.ballroomRiseRing = new T.Mesh(new T.RingGeometry(1.4, 1.75, 40).rotateX(-PI / 2), this.ballroomRiseMat)
    this.ballroomRiseRing.position.y = 0.4
    this.ballroomGroup.add(outerRing, innerDisk, beam, this.ballroomRiseRing)
    this.ballroomGroup.traverse(o => { o.layers.mask = 13 })
    this.root.add(this.ballroomGroup)
  }


  trackDrop(id:number,index:number,position:T.Vector3,rotation:T.Quaternion){
    this.dropTracks.set(id,{index,position,rotation})
  }
  burst(ev: ShardEvent, origin?: { x: number, y: number, z: number }) {
    // A win has its own shower (shatter.ts).
    if (ev.kind !== 'fit_done' && ev.kind !== 'return') return
    const group = new T.Group()
    const disposables: (T.BufferGeometry | T.Material)[] = []
    const isCenterAwake = ev.kind === 'fit_done' && ev.isCenter
    const isReady = ev.kind === 'fit_done' && ev.readyForBallroom
    const col = isReady ? new T.Color(2.6, 2.15, 0.95)
      : isCenterAwake ? new T.Color(2.2, 2.4, 1.9)
      : new T.Color(1.2, 2.4, 2.25)

    const ringGeo = new T.RingGeometry(0.18, isReady ? 0.38 : 0.28, 32).rotateX(-PI / 2)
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
    const chipCount = isReady || isCenterAwake ? 8 : 5
    for (let k = 0; k < chipCount; k++) {
      const a = (k / chipCount) * PI * 2 + 0.3
      const spd = isReady ? 2.0 : 1.25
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
      duration: isReady || isCenterAwake ? 1.1 : 0.72,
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
    reduced: boolean, eye=new T.Vector3(), closeUp=false
  ) {
    this.root.visible = shardMode
    if (!shardMode) {
      for (const b of this.bursts) b.dispose()
      this.bursts.length = 0
      this.dropTracks.clear()
      for(const v of this.visuals.values())this.root.remove(v.group)
      this.visuals.clear()
      for(const v of this.gilt.values())this.root.remove(v.group)
      this.gilt.clear()
      return
    }

    // Ballroom Skylight visual pulse: intensifies when someone has a whole mirror or is lighting it!
    const pulse = reduced ? 0.5 : 0.5 + 0.5 * sin(time * (anyLighting ? 7.5 : anyWholeMirror ? 4.2 : 1.8))
    this.ballroomOuterMat.opacity = anyLighting ? 0.92 : anyWholeMirror ? 0.65 + 0.25 * pulse : 0.34 + 0.12 * pulse
    this.ballroomInnerMat.opacity = anyLighting ? 0.32 + 0.14 * pulse : anyWholeMirror ? 0.18 + 0.10 * pulse : 0.08
    this.ballroomBeamMat.opacity = anyLighting ? 0.28 + 0.10 * pulse : anyWholeMirror ? 0.16 + 0.06 * pulse : 0.07
    this.ballroomRiseRing.visible = anyLighting
    // The victory shot stands inside the shaft of light: thin it so the winner can be seen.
    this.ballroomBeam.visible = !closeUp
    if (closeUp) { this.ballroomInnerMat.opacity = .05; this.ballroomOuterMat.opacity = .4 }
    if (anyLighting) {
      const cyc = (time * 1.4) % 1
      this.ballroomRiseRing.position.y = 0.2 + cyc * 3.8
      this.ballroomRiseRing.scale.setScalar(1.25 - cyc * 0.45)
      this.ballroomRiseMat.opacity = (1 - cyc) * 0.85
    }


    sweep(reduced?0:time)
    const seen=new Set<number>()
    for(const s of shards){
      if(s.state==='carried'||(s.kind==='center'&&localHasCenter))continue
      const dropped=s.state==='dropped'
      if(!dropped)this.dropTracks.delete(s.id)
      const tr=this.dropTracks.get(s.id)
      // All unassigned outer pickups show the same broken rim. An ejected
      // piece keeps its old outline on the ground, but confers no slot lock.
      const i=s.kind==='center'?0:tr?.index??1
      const key=i+':'+s.state
      seen.add(s.id)
      let v=this.visuals.get(s.id)
      if(!v||v.key!==key){
        if(v)this.root.remove(v.group)
        v={...onFloor(i,dropped),key}
        this.visuals.set(s.id,v)
        this.root.add(v.group)
      }
      const f=tr&&dropped?1-s.settle/DROP_SETTLE_TICKS:1
      v.place(s.x,s.y,s.z,eye,reduced?0:time,tr,f)
      if(s.gilded){
        let halo=this.gilt.get(s.id)
        if(!halo){halo=gilding();this.gilt.set(s.id,halo);this.root.add(halo.group)}
        halo.group.position.set(s.x,s.y,s.z)
        halo.crown.position.y=reduced?1.25:1.25+sin(time*2.6)*.16
      }
    }
    for(const [id,v] of this.gilt)if(!seen.has(id)){
      this.root.remove(v.group)
      this.gilt.delete(id)
    }
    for(const [id,v] of this.visuals)if(!seen.has(id)){
      this.root.remove(v.group)
      this.visuals.delete(id)
      this.dropTracks.delete(id)
    }
    for(const id of this.dropTracks.keys())if(!seen.has(id))this.dropTracks.delete(id)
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
