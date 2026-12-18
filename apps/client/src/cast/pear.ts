import {prepareWardrobe,template} from './wardrobe'
import * as T from 'three'
import {GLTFLoader,type GLTF} from 'three/examples/jsm/loaders/GLTFLoader.js'
import url from './Pear.glb?inline'
import {look,type Look} from '../../../../packages/manor/recipe'

let source:GLTF|undefined
export const ready=new GLTFLoader().loadAsync(url).then(async g=>{
 for(const name of ['Root','Pear','Grip','GlassOrigin','HandL','ElbowL'])
  if(!g.scene.getObjectByName(name))throw Error('Missing porcelain joint '+name)
 await prepareWardrobe(g.scene)
 source=g
 performance.mark('porcelain-decoded')
}).catch(error=>console.warn('Using original cast',error))
export function preference(){
 try{return look(localStorage.getItem('manor.look'))}catch{return look(null)}
}
const fabrics=new Map<string,T.MeshStandardMaterial>()
const portraits=new Map<Look,string>()
const v=(x=0,y=0,z=0)=>new T.Vector3(x,y,z)
const q=()=>new T.Quaternion()
const down=v(0,-1),up=v(0,1)
const {sin,cos,PI}=Math
const {damp,clamp}=T.MathUtils
const angle=(x:number)=>Math.atan2(sin(x),cos(x))
const tilt=(x=0,y=0,z=0)=>q().setFromEuler(new T.Euler(x,y,z,'YXZ'))

export function porcelain(style:Look){
 if(!source)return
 // Joint-parented rigid shells have no shared skeleton state between clones.
 const root=template(source.scene,style).clone(true),joint=(name:string)=>root.getObjectByName(name)!
 const chest=joint('Chest'),head=joint('Pear'),mirror=joint('GlassOrigin')
 root.traverse(o=>{
  if(!(o instanceof T.Mesh))return
  const mat=o.material as T.MeshStandardMaterial
  if(['Velvet','Brocade','Stripe','Oxblood'].includes(mat.name)){
   const key=style+mat.name
   if(!fabrics.has(key)){
    const cloth=mat.clone()
    cloth.color.multiply(style==='iris.v1'?new T.Color(.59,1.32,2.5):style==='wine.v1'?new T.Color(1.64,.84,.54):new T.Color(1.23,1.1,1.2))
    fabrics.set(key,cloth)
   }
   o.material=fabrics.get(key)
  }
  const finalMat=o.material as T.MeshStandardMaterial
  if(finalMat&&'envMapIntensity' in finalMat){
   // Bring out ceramic glaze on Meissen porcelain & metallic luster on Ormolu gold.
   finalMat.envMapIntensity=finalMat.name==='Meissen'||finalMat.name==='Ormolu'?1.35:.85
  }
  o.castShadow=o.receiveShadow=mat.name!=='PlayableSilver'
 })
 const limbs=([-1,1] as const).map(s=>{
  const k=s===1?'L':'R'
  return {s,bearing:0,stance:0,arm:joint('Arm'+k),elbow:joint('Elbow'+k),hand:joint('Hand'+k),thigh:joint('Thigh'+k),knee:joint('Knee'+k),foot:joint('Foot'+k)}
 })
 const previous=v(),direction=v(0,0,1)
 let stepping=0,progress=0,next=1,startYaw=0,startStance=0
 let phase=0,move=0,raise=0,sit=0,first=true,pelvis=0,pivot=0,bank=0,headYaw=0,landDip=0,lastVy=0
 // A small bow to one's own reflection: the torso dips, the head follows a beat later, both ease back.
 // Feet and pelvis stay planted. cancel() fades it out quickly from wherever it is.
 let bowT=-1,bowFade=0
 const ease=(a:number,b:number,t:number)=>{const k=Math.min(1,Math.max(0,(t-a)/(b-a)));return k*k*(3-2*k)}
 const dip=(t:number)=>ease(0,.45,t)*(1-ease(.95,1.55,t))
 const bowing={play(){if(bowT<0){bowT=0;bowFade=1}},cancel(){if(bowT>=0)bowFade=Math.min(bowFade,.999)}}
 function update(facing:number,open:number,speed:number,time:number,dt:number,seated=false,vy=0,reach=0,turnHint=0,lookOffset=0,fit=0,lighting=0,carrying=false){
  const yaw=PI/2-facing,delta=Math.min(.08,dt)
  const travel=root.position.clone().sub(previous);travel.y=0
  const newPose=first||travel.length()>.9
  const dist=newPose?0:travel.length()
  previous.copy(root.position)
  if(newPose||!dt)pelvis=yaw
  const twist=angle(yaw-pelvis)
  if(Math.abs(twist)>.24||speed||pivot>.001){
   pelvis+=twist*(1-Math.exp(-16*delta))
   pivot=Math.abs(twist)>.045?Math.min(1,Math.abs(twist)*2):0
  }
  root.rotation.y=yaw
  const local=clamp(angle(pelvis-yaw),-.54,.54)
  const stride=clamp(dist/Math.max(dt,.01)/3.8,0,1.65)
  if(dist&&speed){
   const localTravel=travel.applyAxisAngle(up,-yaw).normalize()
   // Since body rotates toward travel velocity, keep forward leg stride dominant during tight 180° pivots.
   if(!open&&localTravel.z<.25){localTravel.z=.25;localTravel.normalize()}
   direction.lerp(localTravel,1-Math.exp(-20*delta)).normalize()
  }else if(!speed){
   direction.lerp(v(0,0,1),1-Math.exp(-10*delta)).normalize()
  }
  if(speed)phase+=2*PI*dist/(1.31+.37*Math.max(0,stride-1))
  move=damp(move,speed?Math.max(.35,stride):0,14,delta)
  const commit=clamp(open/10,0,1)
  raise=first||!dt?commit:damp(raise,commit,commit?25:19,delta)
  sit=damp(sit,Number(seated),14,delta)
  // Soft landing cushion squash when touching down from a jump or bed bounce.
  if(!first&&lastVy<-1.2&&vy===0)landDip=Math.min(.07,-lastVy*.014)
  landDip=damp(landDip,0,16,delta)
  lastVy=vy
  // Natural banking into corners while running and expressive head look-ahead.
  const wantBank=commit<.2&&move>.15?clamp(-turnHint*.18*Math.min(1,move),-.14,.14):0
  bank=damp(bank,wantBank,11,delta)
  const wantHead=commit>.2?0:clamp(turnHint*.32+lookOffset*.45,-.42,.42)
  headYaw=damp(headYaw,wantHead,10,delta)
  first=false
  const jump=clamp(Math.abs(vy)*.28,0,1),pull=sin(PI*reach/12)
  const bob=Math.abs(sin(phase))*move*.021
  chest.position.y=.595+bob-landDip-.024*raise+.132*sit+.005*sin(2*time)
  chest.rotation.set(.082*move+.21*pull-.08*sit,.26*local,.025*move*cos(phase)+bank)
  head.rotation.set(-.08-.10*raise-.018*sin(2*time),.08+.08*raise+headYaw,-.055*raise+bank*.45)
  if(bowT>=0){
   bowT+=delta
   if(bowFade<1)bowFade=Math.max(0,bowFade-delta*5)
   chest.rotation.x+=.3*dip(bowT)*bowFade
   head.rotation.x+=.34*dip(bowT-.16)*bowFade
   if(bowT>1.75||bowFade<=0)bowT=-1
  }
  // In a stationary turn keep each hip, knee and shoe in its own world
  // heading. Only transfer weight to a new heading while that shoe lifts.
  const planted=!speed&&move<.02&&jump<.01&&sit<.01
  if(!planted||!dt||newPose){
   stepping=0
   for(const leg of limbs){leg.bearing=yaw+local;leg.stance=raise}
  }else if(!stepping){
   const leg=limbs.find(a=>a.s===next)!
   if(limbs.some(a=>Math.abs(angle(yaw-a.bearing))>.22||Math.abs(a.stance-commit)>.5)){
    const pick=Math.abs(angle(yaw-leg.bearing))>.065||Math.abs(leg.stance-commit)>.1?leg:limbs.find(a=>a.s!==next)!
    stepping=pick.s;startYaw=pick.bearing;startStance=pick.stance;progress=0
   }
  }
  const fitting=carrying?T.MathUtils.smoothstep(fit,0,.8):0
  for(const leg of limbs){
   const {s,arm,elbow,hand,thigh,knee,foot}=leg
   let lift=0
   if(stepping===s){
    const arc=angle(yaw-startYaw)
    progress=Math.min(1,progress+delta*(9+Math.abs(arc)*6))
    const ease=progress*progress*(3-2*progress)
    leg.bearing=startYaw+arc*ease
    leg.stance=startStance+(commit-startStance)*ease
    lift=sin(progress*PI)
    if(progress===1){next=-s;stepping=0}
   }
   const stance=planted?leg.stance:raise
   const heading=planted?angle(leg.bearing-yaw):local
   thigh.position.set(s*.1325,.5525,0).applyAxisAngle(up,heading)
   const beat=s*cos(phase)*Math.min(1,move),swing=Math.max(0,-s*sin(phase))*move
   const bend=.72*swing+.52*jump+1.22*sit+.19*stance+.52*lift
   const step=beat*(.7+.18*Math.max(0,move-1))
   thigh.rotation.set(-step*direction.z-.46*bend-.94*sit,heading,s*(.085+.093*stance)+step*direction.x,'YXZ')
   knee.rotation.x=bend
   // Correct for the shortened vertical projection of both links at plant.
   const sole=v(0,-.2175,0).applyQuaternion(knee.quaternion).add(knee.position).applyQuaternion(thigh.quaternion)
   thigh.position.y=.5525+(.095+.026*lift-sole.y-.5525)*(1-Math.min(1,sit+jump+move))
   foot.quaternion.copy(thigh.quaternion).multiply(knee.quaternion).invert().multiply(tilt(-swing*.28,heading+s*.32))
   // Solve in chest space. The hand owns the socket in carry. At commit
   // the desired glass frame determines hand orientation and the elbow pole.
   const active=s>0
   const target=active?v(.43,-.31,.185-.042*beat).lerp(v(.445,-.0275,.3175),raise):
    v(-.432,-.357+.19*pull,.103+.125*beat+.25*pull)
   // Guide the free hand inward to seat a piece. The same two-link
   // solve raises the brass frame during the Ballroom channel.
   if(active){
    target.lerp(v(.16,.02,.35),fitting)
    target.lerp(v(.26,.24,.235),Math.min(1,lighting*4))
   }else if(carrying)target.lerp(v(-.425,-.175,.145),.9).lerp(v(.335,-.015,.246),fitting)
   target.y+=jump*.094+sit*.091
   const d=target.length(),axis=target.clone().normalize(),pole=v(.62*s,-.85,-1)
   pole.addScaledVector(axis,-axis.dot(pole)).normalize()
   const a=target.clone().multiplyScalar(.5).addScaledVector(pole,Math.sqrt(Math.max(0,.22**2-d*d*.25)))
   const fore=q().setFromUnitVectors(down,target.sub(a).normalize())
   arm.quaternion.setFromUnitVectors(down,a.normalize())
   elbow.quaternion.copy(arm.quaternion).invert().multiply(fore)
   const handPose=active?tilt(-.42,0,-2.12).slerp(chest.quaternion.clone().invert(),Math.max(Math.min(1,lighting*4),commit===1?Math.min(1,raise*1.1):raise)):tilt(-.06,0,-.32)
   // Tip the silver up beside the shoulder, visible from the follow camera.
   if(active&&fitting)handPose.slerp(tilt(-1.58,0,-.38),fitting)
   hand.quaternion.copy(fore).invert().multiply(handPose)
  }
 }
 update(0,0,0,0,0);first=true
 return {root,mirror,update,bowing}
}

// One readback per catalogue entry. No live HUD renderer or extra WebGL context.
export function cameo(gl:T.WebGLRenderer,key:Look){
 if(portraits.has(key))return portraits.get(key)!
 const actor=porcelain(key)
 if(!actor)return ''
 actor.update(PI/2,0,0,0,0)
 const stage=new T.Scene(),cam=new T.OrthographicCamera(-.47,.47,.56,-.56,.01,6)
 cam.position.set(-1.15,1.33,3);cam.lookAt(0,1.21,0)
 const keyLight=new T.DirectionalLight(0xffe3c2,2.1);keyLight.position.set(-3,5,4)
 stage.background=new T.Color(0x293c3b)
 stage.add(actor.root,keyLight,new T.HemisphereLight(0xfff4ee,0xf0d3a6,1.72))
 const target=new T.WebGLRenderTarget(192,224,{samples:2})
 target.texture.colorSpace=T.SRGBColorSpace
 const pixels=new Uint8Array(192*224*4),old=gl.getRenderTarget()
 gl.setRenderTarget(target);gl.render(stage,cam);gl.readRenderTargetPixels(target,0,0,192,224,pixels);gl.setRenderTarget(old);target.dispose()
 const canvas=document.createElement('canvas');canvas.width=192;canvas.height=224
 const ctx=canvas.getContext('2d')!,img=ctx.createImageData(192,224)
 for(let y=0;y<224;y++)img.data.set(pixels.subarray(y*768,(y+1)*768),(223-y)*768)
 ctx.putImageData(img,0,0)
 const png=canvas.toDataURL();portraits.set(key,png);return png
}
