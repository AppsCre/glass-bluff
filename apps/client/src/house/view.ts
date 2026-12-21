import {curios,winnerPlate} from './curios'
import {porcelain} from '../cast/pear'
import {type Look} from '../../../../packages/manor/recipe'
import {ManorFX} from './fx'
import {Trophy} from './trophy'
import {pivots} from './mirror-kit'
import {shardGlass} from '../cast/shard-glass'
import {ShardsView} from './shards-view'
import {Shatter} from './shatter'
import {BLUFF_ID} from '../../../../packages/manor/bluff'
import {FIT_TICKS,LIGHT_TICKS,type Shard,type ShardEvent} from '../../../../packages/manor/shards'
import * as T from 'three'
import {Reflector} from 'three/examples/jsm/objects/Reflector.js'
import {estate,slabs} from './architecture'
import {roomsInView} from './portals'
import {CameraClearance} from './clearance'
import {Lens} from './lens'
import {Parquet,setLightTime,captureBrass} from './light'
import {Hand} from './hand'
import {createActor} from '../cast'
import {paint,glow} from '../materials'
import {solids,walls,mirrors,stairs,HEIGHT,roomId,center,type Box} from '../../../../packages/manor/plan'
import {candidate,visible,contact,sofas,underfoot,interaction,HOLD,HZ,type Person} from '../../../../packages/manor/sim'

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
const palettes=[0,0,.14,-.09,.32,.43,.51,.74]
function puppet(id:number,style:Look){
 const hero=porcelain(style)
 const state={style,yaw:0,placed:false,lastX:0,lastZ:0,vx:0,vz:0}
 if(hero){
  const glass=shardGlass(hero.root)
  return {...hero,...state,dispose:glass.dispose,mirrorWorldPos:(out:T.Vector3)=>hero.mirror.getWorldPosition(out),
   update:(yaw:number,open:number,speed:number,time:number,dt:number,sit:boolean,vy:number,reach:number,turn:number,offset:number,race:boolean,center:boolean,count:number,holding:boolean,starter:boolean,fit:number,lighting:number)=>{
    hero.update(yaw,open,speed,time,dt,sit,vy,reach,turn,offset,fit,lighting,holding)
    glass.display(race,center,count,holding,starter,fit)
   }}
 }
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
  a.root.traverse(m=>{if(m instanceof T.Mesh&&!m.userData.sharedGlass){m.geometry.dispose();m.material.dispose()}})
 }
 return {...a,...state,dispose,update:(yaw:number,open:number,speed:number,time:number,dt:number,sit:boolean,vy:number,reach:number,turn:number,offset:number,...args:[boolean,boolean,number,boolean,boolean,number,number])=>a.update(yaw,open,speed,time,dt,sit,vy,reach,...args)}
}
// Build a lightweight procedural manor environment map so PBR porcelain glaze
// and ormolu gold reflect warm chandeliers and cool moonlit windows.
function buildManorEnv(gl:T.WebGLRenderer){
 const pmrem=new T.PMREMGenerator(gl)
 const envScene=new T.Scene()
 envScene.background=new T.Color(0x16222c)
 const panel=(w:number,h:number,col:number,x:number,y:number,z:number,rx=0,ry=0)=>{
  const m=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({color:col,side:T.DoubleSide}))
  m.position.set(x,y,z);m.rotation.set(rx,ry,0);envScene.add(m)
 }
 panel(8,8,0xffe0a8,0,6,0,PI/2,0)       // Warm overhead chandelier glow
 panel(6,3,0xffbd70,7,2.5,0,0,-PI/2)    // Warm sconce right wall
 panel(6,3,0xffc67d,-7,2.5,0,0,PI/2)    // Warm sconce left wall
 panel(5,4,0x6eb6e8,0,2.5,-7,0,0)       // Cool moonlit window backdrop
 panel(10,10,0x3d2219,0,-4,0,-PI/2,0)   // Warm dark walnut floor bounce
 const rt=pmrem.fromScene(envScene,.04)
 pmrem.dispose()
 return rt.texture
}
export class View {
 scene=new T.Scene()
 camera=new T.PerspectiveCamera(62,1,.05,70)
 gl:T.WebGLRenderer
 actors=new Map<number,ReturnType<typeof puppet>>()
 // Small name labels over other guests: near only, hidden by walls (depth-tested), drawn by the
 // main camera alone (layer 0; mirror cameras draw layers 2+) so mirrors never carry a name across the house.
 tags=new Map<number,T.Sprite>()
 world:ReturnType<typeof estate>
 mirrors:Reflector[]=[]
 nameTag(id:number,name:string,x:number,y:number,z:number,dist:number){
  let tag=this.tags.get(id)
  if(!tag||tag.userData.name!==name){
   if(tag){this.scene.remove(tag);tag.material.map?.dispose();tag.material.dispose()}
   const c=document.createElement('canvas');c.width=512;c.height=96
   const g=c.getContext('2d')!
   g.font='600 44px Alegreya Sans, sans-serif'
   const w=Math.min(500,g.measureText(name).width+44)
   g.fillStyle='rgba(8,24,26,.72)';g.beginPath();g.roundRect((512-w)/2,14,w,68,34);g.fill()
   g.strokeStyle='rgba(227,189,121,.6)';g.lineWidth=3;g.stroke()
   g.fillStyle='#f6e7c4';g.textAlign='center';g.textBaseline='middle';g.fillText(name,256,50,480)
   const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace
   tag=new T.Sprite(new T.SpriteMaterial({map,transparent:true,depthWrite:false}))
   tag.scale.set(1,.1875,1);tag.layers.set(0);tag.renderOrder=2;tag.userData.name=name
   this.tags.set(id,tag);this.scene.add(tag)
  }
  const fade=Math.max(0,Math.min(1,(8-dist)/2))
  tag.material.opacity=fade;tag.visible=fade>0
  tag.position.set(x,y,z)
 }
 blockers:Box[]
 clearance:CameraClearance
 key=new T.DirectionalLight(0xffd7ad,1.08)
 light=new T.PointLight(0xffc978,26,12,1.65)
 rim=new T.PointLight(0x87dfff,3.1,7,1.7)
 near=new T.PointLight(0xffb464,4.2,8,1.7)
 shade:T.InstancedMesh

 firstPerson=false
 lean=0;arm=3.35;zoom=3.35;pitch=.18;time=0
 width=1;height=1
 tier=1
 private paceTime=0
 private paceFrames=0
 private warmup=4
 private calm=0
 frames=0
 hand=new Hand()
 lens=new Lens()
 floor=new Parquet()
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
 fx:ManorFX
 trophy:Trophy
 shardsView:ShardsView
 shatter:Shatter
 // House stirs, set by the game each frame: how dark and how silver the night should be.
 mood={night:0,silver:0}
 // While set, the camera circles this guest (the victory shot).
 cinema=0
 private cinemaAge=0
 private cinemaTurn=0
 private night=0
 private silver=0
 private daze=0
 private rush=0
 private shake=0
 private prevDaze=0
 private mine=new T.Mesh(new T.RingGeometry(.5,.58,40).rotateX(-PI/2),new T.MeshBasicMaterial({color:new T.Color(.7,1.9,1.8),transparent:true,opacity:.7,depthWrite:false,blending:T.AdditiveBlending}))
 jolt(amount:number){this.shake=Math.max(this.shake,amount)}
 constructor(public canvas:HTMLCanvasElement){
  const gl=this.gl=new T.WebGLRenderer({canvas,antialias:true,alpha:false,powerPreference:'high-performance'})
  gl.info.autoReset=false
  gl.setClearColor(0x292030)
  this.world=estate(this.scene)
  curios(this.scene)
  winnerPlate(this.scene)
  this.clearance=new CameraClearance(this.scene)
  this.blockers=[...solids,...slabs]
  for(const a of stairs)for(let j=0;j<30;j++)this.blockers.push({x:a.x,z:a.foot-(j+.5)*8/30,y:0,w:a.w,d:8/30,h:(j+1)*HEIGHT/30})
  this.scene.fog=new T.FogExp2(0x213349,.022)
  this.scene.add(new T.HemisphereLight(0xe1efff,0xd29a88,.56),this.light,this.rim,this.near)
  const sun=this.key
  sun.castShadow=true
  sun.shadow.mapSize.set(1536,1536)
  Object.assign(sun.shadow.camera,{left:-11,right:11,top:11,bottom:-11,near:.15,far:29})
  sun.shadow.camera.updateProjectionMatrix()
  sun.shadow.bias=-.0005;sun.shadow.normalBias=.033;sun.shadow.radius=3.65
  this.scene.add(sun,sun.target)
  gl.shadowMap.enabled=true;gl.shadowMap.type=T.PCFShadowMap
  const blue=new T.DirectionalLight(0xc3d6eb,.79);blue.position.set(-3,4,-5);this.scene.add(blue)
  // Main geometry is layer 0, glass is 1, reflected rooms are 2 and 3.
  this.scene.traverse(obj=>obj.layers.mask=obj instanceof T.Light?61:45)
  captureBrass(gl,this.scene)
  this.scene.environment=buildManorEnv(gl)
  this.fx=new ManorFX(this.scene)
  this.trophy=new Trophy(this.scene)
  this.shardsView=new ShardsView(this.scene)
  this.shatter=new Shatter(this.scene)
  this.mine.visible=false;this.scene.add(this.mine)
  this.shardsView.update(false,[],false,false,false,false,0,0,true)
  this.camera.layers.enable(1)
  for(let i=0;i<2;i++){
   const m=new Reflector(new T.PlaneGeometry(1,2.94),{color:0xb7adaa,textureWidth:1024,textureHeight:640,clipBias:.001,multisample:0})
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
 // Trade sharpness for smoothness on a machine that cannot keep up, and give it back when it can.
 private pace(dt:number){
  if(dt>.12||document.hidden)return
  if(this.warmup>0){this.warmup-=dt;return}
  this.paceTime+=dt;this.paceFrames++
  if(this.paceTime<2)return
  const average=this.paceTime/this.paceFrames
  this.paceTime=this.paceFrames=0
  const before=this.tier
  if(average>.024){this.tier=Math.max(.6,this.tier-.1);this.calm=0}
  else if(average<.018&&this.tier<1&&++this.calm>=8){this.tier=Math.min(1,this.tier+.1);this.calm=0}
  if(this.tier!==before)this.resize()
 }
 celebrate(who:Person,subject:Person,via:number,mine:boolean,reduced=false){
  const isBank=via>=0
  this.fx.celebrate(who,subject,via,reduced)
  if(mine){
   this.hand.triggerCatch(this.time,isBank)
   this.flash=isBank?1:.72
   this.bankFlash=isBank?1:0
   if(!reduced)this.fovKick=isBank?-4.2:-2.4
  }
 }
 burstShard(ev:ShardEvent,actor?:Person,isLocalVictim=false){
  if(ev.kind==='drop'){
   const rig=actor?this.actors.get(actor.id):undefined
   const origin=rig?rig.mirrorWorldPos(new T.Vector3()):new T.Vector3(ev.x,ev.y+1.1,ev.z)
   const slotIndex=actor?Math.max(0,Math.min(2,actor.fitted)):2
   const index=slotIndex+1
   // Use the last displayed slot or the free hand before applying the next snapshot.
   const part=rig?.root.getObjectByName(ev.fromFitted?'fitted_'+index:'carried_shard')
   const rotation=new T.Quaternion()
   if(part){
    origin.copy(pivots[index])
    part.localToWorld(origin)
    part.getWorldQuaternion(rotation)
   }
   this.shardsView.trackDrop(ev.shardId,index,origin,rotation)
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
  this.pace(dt)
  setLightTime(reduced?0:this.time)
  for(const update of this.world.actions)update(opened,looted,reduced?1:dt,people)
  for(const [id,a] of this.actors)if(!people.some(p=>p.id===id)){
   // Doubles come and go all race long: keep their puppets rather than rebuild them.
   if(id>BLUFF_ID){a.root.visible=false;a.placed=false;continue}
   scene.remove(a.root);a.dispose();this.actors.delete(id)
  }
  this.mine.visible=false
  let n=0
  const ease=1-Math.exp(-dt*26)
  const velEase=1-Math.exp(-dt*18)
  for(const tag of this.tags.values())tag.visible=false
  for(const v of people){
   let a=this.actors.get(v.id)
   const style=v.look
   if(a&&a.style!==style){scene.remove(a.root);a.dispose();a=undefined}
   if(!a){
    a=puppet(v.id,style);a.lastX=v.x;a.lastZ=v.z
    this.actors.set(v.id,a);scene.add(a.root)
   }
   const own=v.id===p.id
   const dest=q.set(v.x,v.y+v.lift+.022,v.z)
   const teleport=!a.placed||a.root.position.distanceToSquared(dest)>16
   a.root.position.lerp(dest,teleport?1:ease)

   // Measure smoothed horizontal velocity in world space so the character turns
   // cleanly to face the direction it walks (never moonwalking backward or sideways).
   const stepX=teleport?0:v.x-a.lastX,stepZ=teleport?0:v.z-a.lastZ
   a.lastX=v.x;a.lastZ=v.z
   const invDt=1/Math.max(dt,.01)
   const instVx=stepX*invDt,instVz=stepZ*invDt
   if(teleport){a.vx=0;a.vz=0}
   else if(v.moving){
    // Only refresh velocity on ticks where sim advanced, avoiding 60Hz zero-dip flicker.
    if(Math.hypot(stepX,stepZ)>1e-4){a.vx+=(instVx-a.vx)*velEase;a.vz+=(instVz-a.vz)*velEase}
   }else{
    a.vx*=1-velEase;a.vz*=1-velEase
   }
   const velMag=Math.hypot(a.vx,a.vz)
   const aimYaw=own?yaw:v.yaw
   let desiredYaw=a.yaw
   let turnSpeed=14.5
   if(v.seat){
    desiredYaw=PI-sofas[v.seat-1].turn*PI/2
    turnSpeed=16
   }else if(v.raised){
    desiredYaw=aimYaw
    turnSpeed=28
   }else if(v.reach>0){
    desiredYaw=aimYaw
    turnSpeed=18
   }else if(v.moving&&velMag>.25){
    // Turn toward actual travel direction (pressing S turns around toward the camera!).
    desiredYaw=Math.atan2(a.vx,-a.vz)
    turnSpeed=14.5
   }else if(teleport){
    desiredYaw=aimYaw
   }
   const turnDelta=wrap(desiredYaw-a.yaw)
   if(teleport)a.yaw=desiredYaw
   else a.yaw+=turnDelta*(1-Math.exp(-dt*turnSpeed))
   a.placed=true

   // Expressive idle head glance toward camera direction when standing still,
   // plus natural corner-banking hint when turning while running.
   const rawLook=own&&!v.raised&&!v.seat?wrap(a.yaw-yaw):0
   const lookOffset=Math.abs(rawLook)<1.2?rawLook:0
   const turnHint=v.moving&&!v.raised&&!v.seat?turnDelta:0
   const carried=v.carrying?shards.find(s=>s.id===v.carrying):undefined
   a.update(a.yaw-PI/2,v.raised?10:0,v.moving&&!v.vy?(own&&running?1.25:1):0,this.time,dt,!!v.seat,v.vy,v.reach,turnHint,lookOffset,shardMode,v.hasCenter,v.fitted,v.carrying>0,carried?.kind==='center',v.fit/FIT_TICKS,v.light/LIGHT_TICKS)
   const t=a.root.position
   const support=underfoot(v)
   const hidden=!own&&v.veil>0
   if(!hidden)this.shade.setMatrixAt(n++,mat.makeTranslation(t.x,v.y+support+.014,t.z))
   a.root.visible=!hidden&&Math.hypot(p.x-v.x,p.z-v.z)<39
   // Only its maker can tell a double apart.
   if(v.owner===p.id){this.mine.visible=true;this.mine.position.set(t.x,v.y+support+.03,t.z)}
   if(!own&&!hidden&&!this.cinema){a.root.userData.top??=new T.Box3().setFromObject(a.root).max.y-a.root.position.y;this.nameTag(v.id,v.name,t.x,v.y+support+a.root.userData.top+.16,t.z,Math.hypot(p.x-v.x,p.z-v.z)+Math.abs(p.y-v.y)*3)}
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
  if(p.daze>this.prevDaze+30)this.shake=1
  this.prevDaze=p.daze
  this.shake=T.MathUtils.damp(this.shake,0,5.5,dt)
  this.daze=T.MathUtils.damp(this.daze,Math.min(1,p.daze/45),9,dt)
  this.rush=T.MathUtils.damp(this.rush,p.rush>0&&p.moving?1:0,6,dt)
  this.night=T.MathUtils.damp(this.night,this.mood.night,3.2,dt)
  this.silver=T.MathUtils.damp(this.silver,this.mood.silver,2.5,dt)

  const searching=!p.raised&&(p.reach>0||interaction(p)?.kind==='draw')
  this.lean=T.MathUtils.damp(this.lean,searching?.62:0,11,dt)
  const pitch=bound(this.pitch+this.lean*.33,-.58,.92)
  const run=running&&p.moving&&!reduced
  const distance=this.firstPerson?0:p.raised?Math.min(this.zoom,2.24):this.zoom+(run?.34:0)
  const shoulder=this.firstPerson?0:p.raised?.61:.53+this.lean
  const bob=!reduced&&!p.raised&&p.moving&&!p.vy?sin(this.stride*2)*(run?.024:.011):0
  // Follow only part of the vertical travel. The lens can pass under a
  // canopy while the guest's feet bounce and their eyes still gain height.
  start.copy(pos);start.y+=1.38+bob-this.landDip-.53*p.lift
  const end=new T.Vector3(start.x+shoulder*g-f*distance*cos(pitch),start.y+distance*sin(pitch)+.24,start.z+shoulder*f+g*distance*cos(pitch))
  end.y=bound(end.y,.24,9.23)
  // Compress the boom before the lens passes through another guest.
  let max=clear(start,end,this.blockers,.175)
  ray.set(start,dir.subVectors(end,start).normalize())
  for(const other of people)if(other.id!==p.id&&!other.veil){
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
  const fov=bound(62+(run?5:p.raised?-9:0)+this.fovKick+(reduced?0:this.rush*7)+Math.max(0,1.3-cam.aspect)*20,51,84)
  cam.fov=T.MathUtils.damp(cam.fov,this.cinema?52:fov,10,dt)
  if(!reduced&&this.shake>.01){
   cam.rotation.x+=sin(this.time*61)*.018*this.shake
   cam.rotation.z+=sin(this.time*47)*.03*this.shake
  }
  if(!reduced&&this.daze>.01)cam.rotation.z+=sin(this.time*5.3)*.016*this.daze
  const star=this.cinema?this.actors.get(this.cinema):undefined
  if(star){
   // Victory shot: a slow push-in while circling the winner, kept clear of walls.
   // Begin just off the winner's face and sweep across it.
   if(!this.cinemaAge)this.cinemaTurn=PI-(star as {yaw:number}).yaw-.75
   this.cinemaAge+=dt
   const ease=1-Math.pow(1-Math.min(1,this.cinemaAge/5),3)
   const turn=this.cinemaTurn+(reduced?0:this.cinemaAge*.42)
   start.copy(star.root.position);start.y+=1.02
   const reach=4.3-1.6*ease
   const orbit=new T.Vector3(start.x+sin(turn)*reach,start.y+1.35-.75*ease,start.z+cos(turn)*reach)
   let max=clear(start,orbit,this.blockers,.175)
   max=this.clearance.limit(start,orbit,max,radius)
   cam.position.copy(start).lerp(orbit,max/(start.distanceTo(orbit)||1))
   cam.lookAt(start)
   self.root.visible=true
  }else this.cinemaAge=0
  cam.updateProjectionMatrix();cam.updateMatrixWorld()
  const rid=roomId(p.x,p.y,p.z),o=center(rid)
  const fog=scene.fog as T.FogExp2
  const [fHex,fDens]=roomFog[rid]||[0x213349,.021]
  this.fogTarget.setHex(fHex)
  fog.color.lerp(this.fogTarget,this.frames?1-Math.exp(-dt*2.4):1)
  fog.density=T.MathUtils.damp(fog.density,fDens,2.4,dt)
  const t=this.time
  // Stable projection across the entire house, with sub-texel scrolling removed.
  const step=22/1536
  const subject=star?star.root.position:pos
  const focus=q.set(subject.x,subject.y,subject.z)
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
  const target=candidate({...p,yaw},people,shardMode,apertureGrowth)
  frustum.setFromProjectionMatrix(mat.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse))
  const choices:{i:number,value:number}[]=[]
  for(const [i,m] of mirrors.entries()){
   const v=cam.position
   sphere.center.set(m.x,m.y+1.85,m.z)
   if(!frustum.intersectsSphere(sphere)||(v.x-m.x)*m.nx+(v.z-m.z)*m.nz<=0)continue
   // A sphere can straddle the screen while all of the glass is offscreen.
   // Reserve the two reflection renders for visible rectangles.
   if(i!==target?.via&&frustum.planes.some(plane=>{
    const n=plane.normal
    return plane.distanceToPoint(sphere.center)<-1.47*Math.abs(n.y)-.5*m.w*Math.abs(n.x*m.nz-n.z*m.nx)
   }))continue
   const d=v.distanceTo(sphere.center)
   if(i!==target?.via&&(d>25||clear(v,sphere.center,walls,0)<d-.01))continue
   choices.push({i,value:i===target?.via?-1:d})
  }
  choices.sort((a,b)=>a.value-b.value)
  this.mirrors.forEach((m,j)=>{
   m.visible=!!choices[j]
   if(!m.visible)return
   const s=mirrors[choices[j].i]
   const finish=(m.material as T.ShaderMaterial).uniforms.color.value as T.Color
   finish.setHex(choices[j].i===target?.via?0xb5e8eb:0xb9b9b3)
   m.position.set(s.x,s.y+1.85,s.z);m.scale.x=s.w;m.rotation.y=Math.atan2(s.nx,s.nz)
  })
  const activeGlass=choices.slice(0,2).map(c=>c.i)
  const masks=roomsInView(cam,activeGlass)
  this.fx.update(p,people,activeGlass,target,masks,looted,dt,t,reduced,playing&&!shardMode)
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
   if(a.id===p.id&&this.arm<=1.03&&!this.cinema)mask=12
   if(a.veil&&a.id!==p.id)rig.visible=false
   if(mask&1)mask|=32
   if(rig.layers.mask!==mask)rig.traverse(obj=>obj.layers.mask=mask)
  }
  for(const animate of this.world.movements)animate(reduced?0:t)
  const anyWhole=people.some(v=>v.hasCenter&&v.fitted>=3)
  const anyLight=people.some(v=>v.light>0)
  this.shardsView.update(shardMode,shards,p.hasCenter,upstairsOpen,anyWhole,anyLight,this.time,dt,reduced,cam.position,!!star)
  this.shatter.update(dt)
  gl.info.reset()
  gl.shadowMap.autoUpdate=false;gl.shadowMap.needsUpdate=false
  this.floor.draw(gl,scene,cam,(star?star.root.position.y+.1:p.y)>HEIGHT-.02?HEIGHT:0)
  gl.shadowMap.needsUpdate=true
  const fading=!shardMode&&playing&&!p.safe&&p.fade<=8*HZ?bound(1-p.fade/(8*HZ),0,1):0
  this.lens.render(gl,scene,cam,{
   time:this.time,
   lock:p.raised?bound(p.lock/HOLD,0,1):0,
   flash:this.flash,
   bank:this.bankFlash,
   fading,
   safe:p.safe>0?Math.min(1,p.safe/(HZ*.8)):0,
   night:this.night,
   silver:this.silver,
   daze:this.cinema?0:this.daze,
   reduced
  })
  if(!this.cinema)this.hand.draw(gl,scene,p,people,this.actors,this.width,this.height,this.time,shardMode)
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
