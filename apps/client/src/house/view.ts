import * as T from 'three'
import {Reflector} from 'three/examples/jsm/objects/Reflector.js'
import {estate,slabs} from './architecture'
import {roomsInView} from './portals'
import {CameraClearance} from './clearance'
import {Lens} from './lens'
import {Parquet,setLightTime} from './light'
import {Hand} from './hand'
import {ShardsView} from './shards-view'
import {createActor} from '../cast'
import {paint,glow} from '../materials'
import {solids,walls,mirrors,stairs,HEIGHT,roomId,center,type Box} from '../../../../packages/manor/plan'
import {candidate,visible,contact,sofas,underfoot,interaction,HOLD,HZ,type Person} from '../../../../packages/manor/sim'
import {FIT_TICKS,LIGHT_TICKS,type Shard,type ShardEvent} from '../../../../packages/manor/shards'

const {sin,cos,PI}=Math
const vec=()=>new T.Vector3()
const dir=vec(),q=vec(),start=vec(),mat=new T.Matrix4(),sphere=new T.Sphere(vec(),2.08),frustum=new T.Frustum()
const ray=new T.Ray(),hull=new T.Box3()
const wrap=(a:number)=>Math.atan2(sin(a),cos(a))
// Trim the entire camera arm against a radius-expanded solid, including the
// upper flooring. It can collapse to a first-person view in a tight corner.
function clear(a:T.Vector3,b:T.Vector3,boxes:Box[],padding:number){
 dir.subVectors(b,a)
 let limit=dir.length()
 if(limit<.001)return 0
 ray.set(a,dir.normalize())
 for(const {x,y,z,w,h,d} of boxes){
  hull.min.set(x-w*.5-padding,y-padding,z-d*.5-padding)
  hull.max.set(x+w*.5+padding,y+h+padding,z+d*.5+padding)
  if(hull.containsPoint(a))return 0
  if(ray.intersectBox(hull,q))limit=Math.min(limit,a.distanceTo(q))
 }
 return limit
}
const bound=(x:number,a:number,b:number)=>Math.max(a,Math.min(x,b))
// Per-room atmospheric fog palettes (cool moon-mist, velvet burgundy, midnight indigo, amber hearth).
const roomFog:[number,number][]=[
 [0x1a2c38,.021],[0x1b3a44,.019],[0x262432,.020],
 [0x2b1c2d,.021],[0x203146,.020],[0x2d1d29,.021],
 [0x1c3138,.020],[0x1f3145,.020],[0x29212a,.021],
 [0x172540,.021],[0x231d3b,.022],[0x27242f,.020],
 [0x2a242c,.020],[0x1c3044,.019],[0x2e1d2e,.021],
 [0x193135,.020],[0x292129,.020],[0x183942,.019],
]
type TraceFX={
 age:number
 duration:number
 group:T.Group
 ring?:T.Mesh
 halo?:T.Mesh
 lines:T.Mesh[]
 dispose:()=>void
}
const palettes=[0,0,.14,-.09,.32,.43,.51,.74]
function puppet(id:number){
 const a=createActor(id%2?0:1)
 // Preserve skin, hair and gold while varying each coat and hat.
 if(id>2)a.root.traverse(obj=>{
  if(!(obj instanceof T.Mesh))return
  const colors=obj.geometry.attributes.color,c=new T.Color()
  if(!colors)return
  for(let i=0;i<colors.count;i++){
   c.fromBufferAttribute(colors,i)
   if(id%2?c.b>c.r*1.8&&c.g>.02:c.r>c.g*5&&c.g<.1){
    c.offsetHSL(palettes[id%8],-.04,0);colors.setXYZ(i,c.r,c.g,c.b)
   }
  }
 })
 const dispose=()=>{
  a.root.traverse(m=>{if(m instanceof T.Mesh){m.geometry.dispose();m.material.dispose()}})
 }
 return {...a,dispose,yaw:0,placed:false}
}
export class View {
 scene=new T.Scene()
 camera=new T.PerspectiveCamera(62,1,.05,70)
 gl:T.WebGLRenderer
 actors=new Map<number,ReturnType<typeof puppet>>()
 world:ReturnType<typeof estate>
 mirrors:Reflector[]=[]
 blockers:Box[]
 clearance:CameraClearance
 key=new T.DirectionalLight(0xffd7ad,1.08)
 light=new T.PointLight(0xffc978,26,12,1.65)
 rim=new T.PointLight(0x87dfff,3.1,7,1.7)
 near=new T.PointLight(0xffb464,4.2,8,1.7)
 shade:T.InstancedMesh
 lean=0;arm=3.35;zoom=3.35;pitch=.18;time=0
 width=1;height=1
 tier=1
 frames=0
 hand=new Hand()
 lens=new Lens()
 floor=new Parquet()
 shardsView:ShardsView
 private fogTarget=new T.Color(0x213349)
 private stride=0
 private prevX=0
 private prevZ=0
 private prevVy=0
 private hasPrev=false
 private landDip=0
 private roll=0
 private flash=0
 private bankFlash=0
 private fovKick=0
 private traces:TraceFX[]=[]
 constructor(public canvas:HTMLCanvasElement){
  const gl=this.gl=new T.WebGLRenderer({canvas,antialias:true,alpha:false,powerPreference:'high-performance'})
  gl.info.autoReset=false
  gl.setClearColor(0x292030)
  this.world=estate(this.scene)
  this.shardsView=new ShardsView(this.scene)
  this.clearance=new CameraClearance(this.scene)
  this.blockers=[...solids,...slabs]
  for(const a of stairs)for(let j=0;j<30;j++)this.blockers.push({x:a.x,z:a.foot-(j+.5)*8/30,y:0,w:a.w,d:8/30,h:(j+1)*HEIGHT/30})
  this.scene.fog=new T.FogExp2(0x213349,.022)
  this.scene.add(new T.HemisphereLight(0xe1efff,0xd29a88,.69),this.light,this.rim,this.near)
  const sun=this.key
  sun.castShadow=true
  sun.shadow.mapSize.set(1536,1536)
  Object.assign(sun.shadow.camera,{left:-11,right:11,top:11,bottom:-11,near:.15,far:29})
  sun.shadow.camera.updateProjectionMatrix()
  sun.shadow.bias=-.0005;sun.shadow.normalBias=.033;sun.shadow.radius=3.65
  this.scene.add(sun,sun.target)
  gl.shadowMap.enabled=true;gl.shadowMap.type=T.PCFShadowMap
  const blue=new T.DirectionalLight(0x9cdfff,1.12);blue.position.set(-3,4,-5);this.scene.add(blue)
  // Main geometry is layer 0, glass is 1, reflected rooms are 2 and 3.
  this.scene.traverse(obj=>obj.layers.mask=obj instanceof T.Light?61:45)
  this.camera.layers.enable(1)
  for(let i=0;i<2;i++){
   const m=new Reflector(new T.PlaneGeometry(1,2.94),{color:0x82a8ae,textureWidth:1024,textureHeight:640,clipBias:.001,multisample:0})
   m.layers.set(1);m.getReflectionCamera(this.camera).layers.set(2+i)
   m.visible=false;this.mirrors.push(m);this.scene.add(m)
  }
  const shadow=paint(64,64,c=>{glow(c,32,32,32,'#090311bf');glow(c,32,32,21,'#0008')})
  this.shade=new T.InstancedMesh(new T.PlaneGeometry(1.16,1.02).rotateX(-PI/2),new T.MeshBasicMaterial({map:shadow,transparent:true,depthWrite:false}),32)
  this.shade.frustumCulled=false;this.shade.layers.mask=45;this.scene.add(this.shade)
  this.resize()
 }
 resize(){
  const w=this.width=innerWidth,h=this.height=innerHeight
  this.camera.aspect=w/h;this.camera.updateProjectionMatrix()
  this.gl.setPixelRatio(Math.min(devicePixelRatio,Math.sqrt(2150000/(w*h)))*this.tier)
  this.gl.setSize(w,h,false)
 }
 celebrate(who:Person,subject:Person,via:number,mine:boolean,reduced=false){
  const isBank=via>=0
  const startPt=new T.Vector3(subject.x,subject.y+1.38+subject.lift,subject.z)
  const endPt=new T.Vector3(who.x,who.y+1.38+who.lift,who.z)
  const hit=isBank?contact(who,subject,via):null
  const pts=hit?[startPt,new T.Vector3(hit.x,hit.y,hit.z),endPt]:[startPt,endPt]
  const group=new T.Group()
  const lines:T.Mesh[]=[]
  const disposables:(T.BufferGeometry|T.Material)[]=[]
  const beamCol=isBank?new T.Color(2.4,1.88,.82):new T.Color(1.05,2.25,2.1)
  for(let i=0;i<pts.length-1;i++){
   const a=pts[i],b=pts[i+1]
   const len=a.distanceTo(b)
   if(len<.05)continue
   const curve=new T.LineCurve3(a,b)
   const geo=new T.TubeGeometry(curve,1,isBank?.032:.024,6,false)
   const mat=new T.MeshBasicMaterial({color:beamCol,transparent:true,opacity:.95,depthWrite:false,blending:T.AdditiveBlending})
   const mesh=new T.Mesh(geo,mat)
   mesh.layers.mask=13
   group.add(mesh);lines.push(mesh);disposables.push(geo,mat)
  }
  let ring:T.Mesh|undefined
  if(hit&&mirrors[via]){
   const m=mirrors[via]
   const geo=new T.RingGeometry(.14,.26,32)
   const mat=new T.MeshBasicMaterial({color:new T.Color(2.8,2.2,.95),transparent:true,opacity:1,side:T.DoubleSide,depthWrite:false,blending:T.AdditiveBlending})
   ring=new T.Mesh(geo,mat)
   ring.position.set(hit.x+m.nx*.03,hit.y,hit.z+m.nz*.03)
   ring.rotation.y=Math.atan2(m.nx,m.nz)
   ring.layers.mask=13
   group.add(ring);disposables.push(geo,mat)
  }
  const haloGeo=new T.RingGeometry(.38,.50,32).rotateX(-PI/2)
  const haloMat=new T.MeshBasicMaterial({color:beamCol,transparent:true,opacity:.92,side:T.DoubleSide,depthWrite:false,blending:T.AdditiveBlending})
  const halo=new T.Mesh(haloGeo,haloMat)
  halo.position.set(subject.x,subject.y+.95+subject.lift,subject.z)
  halo.layers.mask=13
  group.add(halo);disposables.push(haloGeo,haloMat)
  this.scene.add(group)
  this.traces.push({
   age:0,duration:isBank?1.55:1.2,group,ring,halo,lines,
   dispose:()=>{this.scene.remove(group);for(const d of disposables)d.dispose()}
  })
  if(mine){
   this.flash=isBank?1:.72
   this.bankFlash=isBank?1:0
   this.hand.triggerCatch(this.time,isBank)
   if(!reduced)this.fovKick=isBank?-4.2:-2.4
  }
 }
 burstShard(ev:ShardEvent,actor?:Person,isLocalVictim=false){
  if(ev.kind==='drop'){
   const rig=actor?this.actors.get(actor.id):undefined
   const origin=rig?rig.mirrorWorldPos(new T.Vector3()):new T.Vector3(ev.x,ev.y+1.1,ev.z)
   const slotIndex=actor?Math.max(0,Math.min(2,actor.fitted)):2
   this.shardsView.trackDrop(ev.shardId,origin,ev,ev.fromFitted,slotIndex)
   if(ev.fromFitted&&actor&&isLocalVictim)this.hand.triggerBreakaway(this.time,slotIndex,actor.id)
   return
  }
  if((ev.kind==='fit_done'||ev.kind==='win')&&actor){
   if(ev.kind==='fit_done'&&ev.isCenter&&isLocalVictim){
    this.hand.triggerSelfReflection(this.time,actor.id)
   }
   this.shardsView.burst(ev,{x:actor.x,y:actor.y,z:actor.z})
   return
  }
  this.shardsView.burst(ev)
 }
 draw(p:Person,people:Person[],yaw:number,dt:number,running:boolean,reduced:boolean,opened=0,looted=0,playing=true,shardMode=false,shards:Shard[]=[],apertureGrowth=false,upstairsOpen=false){
  const {scene,camera:cam,gl}=this
  this.time+=dt
  setLightTime(reduced?0:this.time)
  for(const update of this.world.actions)update(opened,looted,reduced?1:dt,people)
  for(const [id,a] of this.actors)if(!people.some(p=>p.id===id)){scene.remove(a.root);a.dispose();this.actors.delete(id)}
  let n=0
  const ease=1-Math.exp(-dt*26)
  for(const v of people){
   let a=this.actors.get(v.id)
   if(!a){a=puppet(v.id);this.actors.set(v.id,a);scene.add(a.root)}
   const own=v.id===p.id
   const dest=q.set(v.x,v.y+v.lift+.022,v.z)
   const teleport=a.root.position.distanceToSquared(dest)>16
   a.root.position.lerp(dest,a.placed&&!teleport?ease:1)
   const facing=v.seat?PI-sofas[v.seat-1].turn*PI/2:own?yaw:v.yaw
   a.yaw+=wrap(facing-a.yaw)*(a.placed&&!own?ease:1)
   a.placed=true
   const carried=v.carrying>0?shards.find(s=>s.id===v.carrying):undefined
   a.update(a.yaw-PI/2,v.raised?10:0,v.moving&&!v.vy?(own&&running?1.25:1):0,this.time,dt,!!v.seat,v.vy,v.reach,shardMode,v.hasCenter,v.fitted,v.carrying>0,carried?.kind==='center',v.fit/FIT_TICKS,v.light/LIGHT_TICKS)
   const t=a.root.position
   const support=underfoot(v)
   this.shade.setMatrixAt(n++,mat.makeTranslation(t.x,v.y+support+.014,t.z))
   a.root.visible=Math.hypot(p.x-v.x,p.z-v.z)<39
  }
  this.shade.count=n;this.shade.instanceMatrix.needsUpdate=true
  const self=this.actors.get(p.id)!,pos=self.root.position
  // Distance-driven stride breath, subtle strafe banking, and landing cushion dip.
  const dx=this.hasPrev?p.x-this.prevX:0,dz=this.hasPrev?p.z-this.prevZ:0
  const moved=Math.hypot(dx,dz)
  if(this.hasPrev&&moved<2&&!p.vy){
   this.stride+=moved*2.35
   if(this.prevVy<-1.2&&!reduced)this.landDip=Math.min(.11,-this.prevVy*.022)
  }
  const f=sin(yaw),g=cos(yaw)
  const lateral=this.hasPrev&&moved<2&&!p.raised&&!reduced?(dx*g+dz*f)/Math.max(dt,.016):0
  this.roll=T.MathUtils.damp(this.roll,bound(-lateral*.0024,-.014,.014),10,dt)
  this.landDip=T.MathUtils.damp(this.landDip,0,12,dt)
  this.flash=T.MathUtils.damp(this.flash,0,4.8,dt)
  this.bankFlash=T.MathUtils.damp(this.bankFlash,0,2.2,dt)
  this.fovKick=T.MathUtils.damp(this.fovKick,0,8.5,dt)
  this.prevX=p.x;this.prevZ=p.z;this.prevVy=p.vy;this.hasPrev=true

  const searching=!shardMode&&!p.raised&&(p.reach>0||interaction(p)?.kind==='draw')
  this.lean=T.MathUtils.damp(this.lean,searching?.62:0,11,dt)
  const pitch=bound(this.pitch+this.lean*.33,-.58,.92)
  const run=running&&p.moving&&!reduced
  const distance=p.raised?Math.min(this.zoom,2.24):this.zoom+(run?.34:0)
  const shoulder=p.raised?.61:.53+this.lean
  const bob=!reduced&&!p.raised&&p.moving&&!p.vy?sin(this.stride*2)*(run?.024:.011):0
  // Follow only part of the vertical travel. The lens can pass under a
  // canopy while the guest's feet bounce and their eyes still gain height.
  start.copy(pos);start.y+=1.38+bob-this.landDip-.53*p.lift
  const end=new T.Vector3(start.x+shoulder*g-f*distance*cos(pitch),start.y+distance*sin(pitch)+.24,start.z+shoulder*f+g*distance*cos(pitch))
  end.y=bound(end.y,.24,9.23)
  // Compress the boom before the lens passes through another guest.
  let max=clear(start,end,this.blockers,.175)
  ray.set(start,dir.subVectors(end,start).normalize())
  for(const other of people)if(other.id!==p.id){
   const t=this.actors.get(other.id)!.root.position
   hull.min.set(t.x-.45,t.y-.08,t.z-.45)
   hull.max.set(t.x+.45,t.y+1.86,t.z+.45)
   if(ray.intersectBox(hull,q))max=Math.min(max,start.distanceTo(q))
  }
  const lensHeight=cam.near*Math.tan(cam.fov*PI/360)
  const radius=Math.hypot(cam.near,lensHeight,lensHeight*cam.aspect)+.012
  max=this.clearance.limit(start,end,max,radius)
  this.arm=Math.min(max,T.MathUtils.damp(this.arm,max,11,dt))
  cam.position.copy(start).lerp(end,this.arm/(start.distanceTo(end)||1))
  self.root.visible=this.arm>1.03
  cam.rotation.set(-pitch,-yaw+.052*bound(this.arm/1.8,0,1),this.roll,'YXZ')
  const fov=bound(62+(run?5:p.raised?-9:0)+this.fovKick+Math.max(0,1.3-cam.aspect)*20,51,84)
  cam.fov=T.MathUtils.damp(cam.fov,fov,10,dt);cam.updateProjectionMatrix();cam.updateMatrixWorld()
  const rid=roomId(p.x,p.y,p.z),o=center(rid)
  const fog=scene.fog as T.FogExp2
  const [fHex,fDens]=roomFog[rid]||[0x213349,.021]
  this.fogTarget.setHex(fHex)
  fog.color.lerp(this.fogTarget,this.frames?1-Math.exp(-dt*2.4):1)
  fog.density=T.MathUtils.damp(fog.density,fDens,2.4,dt)
  const t=this.time
  // Stable projection across the entire house, with sub-texel scrolling removed.
  const step=22/1536
  const focus=q.set(pos.x,pos.y,pos.z)
  const nx=new T.Vector3(.64,0,-.768).normalize()
  const L=new T.Vector3(6,11,5).normalize(),ny=vec().crossVectors(L,nx)
  for(const axis of [nx,ny]){
   const d=focus.dot(axis)
   focus.addScaledVector(axis,Math.round(d/step)*step-d)
  }
  this.key.target.position.copy(focus)
  this.key.position.copy(focus).addScaledVector(L,15)
  this.light.position.lerp(q.set(o.x,o.y+3.24,o.z),this.frames?1-Math.exp(-dt*3):1)
  this.light.intensity=8+(reduced?0:Math.sin(7*t)*.54)
  this.rim.position.set(pos.x+f*2+1,pos.y+2.7,pos.z-g*2)
  this.near.position.set(pos.x-f*1.4-1.1,pos.y+2.35,pos.z+g*1.4)
  this.world.motes.visible=!reduced
  for(let i=this.traces.length-1;i>=0;i--){
   const tr=this.traces[i]
   tr.age+=dt
   if(tr.age>=tr.duration){tr.dispose();this.traces.splice(i,1);continue}
   const k=tr.age/tr.duration
   const fade=Math.pow(1-k,1.65)
   for(const m of tr.lines)(m.material as T.MeshBasicMaterial).opacity=fade*.92
   if(tr.ring){
    const s=1+k*3.2
    tr.ring.scale.setScalar(s)
    ;(tr.ring.material as T.MeshBasicMaterial).opacity=fade
   }
   if(tr.halo){
    tr.halo.scale.setScalar(1+k*2.1)
    tr.halo.position.y+=dt*.42
    ;(tr.halo.material as T.MeshBasicMaterial).opacity=fade*.85
   }
  }
  const target=candidate({...p,yaw},people,shardMode,apertureGrowth)
  frustum.setFromProjectionMatrix(mat.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse))
  const choices:{i:number,value:number}[]=[]
  for(const [i,m] of mirrors.entries()){
   const v=cam.position
   sphere.center.set(m.x,m.y+1.85,m.z)
   if(!frustum.intersectsSphere(sphere)||(v.x-m.x)*m.nx+(v.z-m.z)*m.nz<=0)continue
   const d=v.distanceTo(sphere.center)
   if(i!==target?.via&&(d>19||clear(v,sphere.center,walls,0)<d-.01))continue
   choices.push({i,value:i===target?.via?-1:d})
  }
  choices.sort((a,b)=>a.value-b.value)
  this.mirrors.forEach((m,j)=>{
   m.visible=!!choices[j]
   if(!m.visible)return
   const s=mirrors[choices[j].i]
   m.position.set(s.x,s.y+1.85,s.z);m.scale.x=s.w;m.rotation.y=Math.atan2(s.nx,s.nz)
  })
  const masks=roomsInView(cam,choices.slice(0,2).map(c=>c.i))
  for(const [id,a] of this.world.groups.entries()){
   // Layer 5 is reserved for the soft floor image. Distant rooms and small
   // carved accents cannot be resolved at its reduced resolution.
   const mask=masks[id]|((masks[id]&1)&&a.position.distanceToSquared(pos)<390?32:0)
   a.visible=!!mask
   if(a.layers.mask!==mask)a.traverse(obj=>obj.layers.mask=mask)
   for(const mesh of a.children){
    if(mesh.userData.caster)mesh.castShadow=!!(mask&1)&&Math.abs(a.position.y-p.y)<3.4
    if(!mesh.userData.fine)continue
    mesh.layers.mask=mask&1
    mesh.visible=a.position.distanceToSquared(pos)<335
   }
  }
  for(const a of people){
   let mask=masks[roomId(a.x,a.y,a.z)]
   if(a.y>0&&a.y<HEIGHT)mask|=masks[roomId(a.x,HEIGHT,a.z)]
   if(Math.abs(Math.abs(a.x)-8)<.6||Math.abs(Math.abs(a.z)-7)<.6)mask=13
   if(a.id===p.id||a.id===target?.target)mask=13
   const rig=this.actors.get(a.id)!.root
   rig.visible=!!mask
   if(a.id===p.id&&this.arm<=1.03)mask=12
   if(mask&1)mask|=32
   if(rig.layers.mask!==mask)rig.traverse(obj=>obj.layers.mask=mask)
  }
  for(const animate of this.world.movements)animate(reduced?0:t)
  const anyWhole=people.some(v=>v.hasCenter&&v.fitted>=3)
  const anyLight=people.some(v=>v.light>0)
  this.shardsView.update(shardMode,shards,p.hasCenter,upstairsOpen,anyWhole,anyLight,this.time,dt,reduced)
  gl.info.reset()
  gl.shadowMap.autoUpdate=false;gl.shadowMap.needsUpdate=false
  this.floor.draw(gl,scene,cam,p.y>HEIGHT-.02?HEIGHT:0)
  gl.shadowMap.needsUpdate=true
  const fading=!shardMode&&playing&&!p.safe&&p.fade<=8*HZ?bound(1-p.fade/(8*HZ),0,1):0
  this.lens.render(gl,scene,cam,{
   time:this.time,
   lock:p.raised?bound(p.lock/HOLD,0,1):0,
   flash:this.flash,
   bank:this.bankFlash,
   fading,
   safe:p.safe>0?Math.min(1,p.safe/(HZ*.8)):0,
   reduced
  })
  this.hand.draw(gl,scene,p,people,this.actors,this.width,this.height,this.time,shardMode)
  this.frames++
  return target
 }
 screen(v:{x:number,y:number,z:number},add=0){
  q.set(v.x,v.y+add,v.z).project(this.camera)
  return q.z>1||q.z< -1?null:{x:(q.x+1)*.5*this.width,y:(1-q.y)*.5*this.height}
 }
 focus(p:Person,other:Person,via:number){
  if(via<0)return this.screen(other,1.29+other.lift+(other.seat?.132:0))
  const v=contact(p,other,via)
  return v?this.screen(v):null
 }
}
