import {drawers,underfoot,type Person} from '../../../../packages/manor/sim'
import * as T from 'three'
import {center,HEIGHT,pieces,facade,rooms,stairs,rails,roomId,type Box} from '../../../../packages/manor/plan'
import {makeKit} from './kit'
import {customCeiling,vault} from './vaults'
import {furnish,fabrics} from './salons'
import {domestic} from './domestic'
import {prop} from './props'
import {grounds} from './night'
import {bouquet} from './botany'
import {floor,wallpaper} from './finish'
import {fixture,material as mat} from './light'
import {chandelier,spindle,shade,urn,finial,panels,paintings,swag,curtain,trim,rosette,arch,arc,medallion,scroll} from './ornament'
import {paint,glow,random} from '../materials'

const {PI,sin,cos}=Math, brass=0xb47c38,gold=0xffce72,honey=0xfaebbd,ink=0x231722,wood=0x482830,oak=0x793f31,dark=0x281923
const base=[0x235548,0x77b594,0xbeb892,0x8e3649,0x285462,0x943431,0x57866b,0x2f6572,0x74584c,0x3d66a0,0x584773,0xbab18f,0xb39056,0x386374,0xd07488,0x579388,0xb18656,0x87c7c7]
const box=new T.BoxGeometry(),plane=new T.PlaneGeometry(),ball=new T.SphereGeometry(1,10,6),pillar=new T.CylinderGeometry(1,1,1,12),gem=new T.OctahedronGeometry(1)
const metals=[brass,gold,0xedba60,0xaf6b2f,0xd26938,0xc4883d,0xffd689]
const woods=[oak,wood,dark,ink,0x643531,0x673422,0x954c2c,0x381f1d,0x201921,0x865440,0x936448]
const basic=(map?:T.Texture)=>new T.MeshBasicMaterial({vertexColors:true,map:map||null})
const lining=mat();lining.side=T.DoubleSide
const solid=mat(),lit=basic(),carving=mat(),furniture=mat()
const hot=basic();hot.color.setRGB(4.2,3.1,1.62)
const facets=mat();facets.userData.cut=true
const ornaments=[rosette,medallion,scroll,trim]
type Batch={kind:number[],p:number[],n:number[],u:number[],c:number[],i:number[]}
const tmp=new T.Vector3(),normal=new T.Matrix3(),color=new T.Color(),matrix=new T.Matrix4(),rotation=new T.Quaternion(),scale=new T.Vector3(),euler=new T.Euler()
// Flatten static transforms into one indexed draw per surface finish in each room.
// All decorations are disposable. Navigation never reads triangles.
export class Builder{
 data=new Map<T.Material,Batch>()
 add(g:T.BufferGeometry,m:T.Matrix4,tint:number|T.Color,material:T.Material=solid){
  if(material===solid&&ornaments.includes(g as typeof rosette))material=carving
  let b=this.data.get(material)
  if(!b){b={kind:[],p:[],n:[],u:[],c:[],i:[]};this.data.set(material,b)}
  const {position:p,normal:n,uv:u}=g.attributes,offset=b.p.length/3
  normal.getNormalMatrix(m)
  color.set(tint)
  const hex=typeof tint==='number'?tint:tint.getHex()
  const kind=material.userData.cut?(hex===0x95dfed?5:hex===0xffedcd?7:8):material.userData.marble?6:metals.includes(hex)?1:woods.includes(hex)?2:hex===0x95dfed?5:
   [0x9a2439,0x751834,0x82182b,0x5e1528,0x12767a,0x9e2538].includes(hex)?3:0
  for(let j=0;j<p.count;j++){
   tmp.fromBufferAttribute(p,j).applyMatrix4(m);b.p.push(tmp.x,tmp.y,tmp.z)
   tmp.fromBufferAttribute(n,j).applyNormalMatrix(normal);b.n.push(tmp.x,tmp.y,tmp.z)
   if(g===shade){
    // Amber opaline at the ends, brighter milk glass around the wick.
    const f=Math.sin(PI*p.getY(j)/.463)**2
    const flute=.86+.14*Math.cos(8*Math.atan2(p.getX(j),p.getZ(j)))
    b.c.push((.21+.67*f)*flute,(.045+.49*f)*flute,(.009+.31*f)*flute)
   }else b.c.push(color.r,color.g,color.b)
   b.kind.push(kind);b.u.push(u?u.getX(j):0,u?u.getY(j):0)
  }
  const idx=g.index
  for(let j=0;j<(idx?idx.count:p.count);j++)b.i.push(offset+(idx?idx.getX(j):j))
 }
 item(g:T.BufferGeometry,x:number,y:number,z:number,w:number,h:number,d:number,col:number,ry=0,rx=0,rz=0,m:T.Material=solid){
  matrix.compose(tmp.set(x,y,z),rotation.setFromEuler(euler.set(rx,ry,rz,'YXZ')),scale.set(w,h,d));this.add(g,matrix,col,m)
 }
 finish(group:T.Group){
  for(const [m,b] of this.data){
   const g=new T.BufferGeometry()
   for(const [name,a,size] of [['kind',b.kind,1],['position',b.p,3],['normal',b.n,3],['color',b.c,3],['uv',b.u,2]] as const)g.setAttribute(name,new T.Float32BufferAttribute(a,size))
   g.setIndex(b.i);g.computeBoundingSphere()
   const obj=new T.Mesh(g,m)
   obj.castShadow=m===furniture;obj.userData.caster=obj.castShadow
   obj.userData.fine=(m===carving)
   obj.receiveShadow=m===furniture||m.userData.slab||m===solid;obj.matrixAutoUpdate=false;group.add(obj)
  }
  this.data.clear()
 }
}
export const slabs:Box[]=[]
// The central landing and service stair are real holes in the upper slab.
function floorParts(id:number){
 if(id===13)return [[-8,-7,8,-5],[-8,5,8,7],[-8,-5,-5,5],[5,-5,8,5]]
 if(id===11)return [[-8,-7,8,-4],[-8,4,8,7],[-8,-4,3.5,4],[6.5,-4,8,4]]
 return [[-8,-7,8,7]]
}
export function estate(scene:T.Scene){
 const paper=mat(wallpaper()),sky=grounds(),art=mat(paintings)
 const roses=[0,1,2].map(bouquet)
 const porcelainRose=new T.MeshStandardMaterial({side:T.DoubleSide,vertexColors:true,roughness:.78,emissive:0x240606})
 const silver=basic(paint(256,256,c=>{
  const g=c.createLinearGradient(0,0,200,256)
  for(const [t,col] of [[0,'#385b71'],[.32,'#54809a'],[.45,'#90c1ce'],[.46,'#6896a0'],[.57,'#819ca8'],[1,'#293a51']] as const)g.addColorStop(t,col)
  c.fillStyle=g;c.fillRect(0,0,256,256)
 }))
 const soft=paint(128,128,c=>{glow(c,64,64,64,'#ffaa3f6a');glow(c,64,64,27,'#fff2ac94')})
 const corona=new T.SpriteMaterial({map:soft,depthWrite:false,blending:T.AdditiveBlending,transparent:true})
 const groups:T.Group[]=[]
 const actions:((opened:number,looted:number,dt:number,people:Person[])=>void)[]=[]
 const movements:((t:number)=>void)[]=[]
 const rand=random(1811)
 const fixtureGlow=(g:T.Group,x:number,y:number,z:number,r:number)=>lamp(g,x,y,z,r)
 const hero=[7,4,13,16,10,5,1,3]
 function lamp(group:T.Group,x:number,y:number,z:number,r:number){
  const s=new T.Sprite(corona);s.position.set(x,y,z);s.scale.setScalar(r);group.add(s)
 }
 for(let id=0;id<rooms.length;id++){
  const g=new T.Group(),o=center(id),b=new Builder()
  g.name=rooms[id];g.position.set(o.x,o.y,o.z);groups.push(g);scene.add(g)
  const tile=mat(floor(id),true);tile.userData.slab=true
  tile.userData.marble=[1,4,7,10,13,17].includes(id)
  if(id!==4)fixture(id,o.x,o.y+3.82,o.z,id===1?-9.4:id===0?16:10.8)
  if(id===4)for(const s of [-1,1])fixture(id,s*2.3,1.51,3,3.5)
  if(id===13)for(const s of [-1,1])fixture(id,s*2.3,6.31,-5,3.2)
  for(const [x0,z0,x1,z1] of floorParts(id)){
   const x=(x0+x1)/2,z=(z0+z1)/2,w=x1-x0,d=z1-z0
   const board=plane.clone(),uv=board.attributes.uv
   for(let i=0;i<uv.count;i++)uv.setXY(i,(x0+uv.getX(i)*w+8)/16,1-(z1-uv.getY(i)*d+7)/14)
   b.item(board,x,0,z,w,d,1,0xffffff,0,-PI/2,0,tile)
   if(id>=9){
    slabs.push({x:o.x+x,y:HEIGHT-.19,z:o.z+z,w,h:.19,d})
   }
  }
  if(id<9)for(const [x0,z0,x1,z1] of floorParts(id+9)){
   b.item(box,(x0+x1)/2,HEIGHT-.1,(z0+z1)/2,x1-x0,.19,z1-z0,0x936448)
  }
  if(id>=9) b.item(box,0,4.76,0,16,.14,14,0x94745a)
  if(id>=9)slabs.push({x:o.x,y:o.y+4.368,z:o.z,w:16,h:.42,d:14})
  if(![1,2,4,11].includes(id))slabs.push({x:o.x,y:o.y+(id===13?1.45:2.89),z:o.z,w:1.84,h:1.51,d:1.84})
  if(!customCeiling.includes(id)&&id!==4){
   const y=id>=9?4.645:4.56
   // Rosette, ribs, and a coffered ceiling, using the existing ceiling height.
   for(const r of [1.23,1.67,1.84,2.73])b.item(trim,0,y-.07,0,r,r,.81,brass,0,PI/2)
   for(let j=0;j<16;j++){
    const a=PI*j/8
    b.item(gem,sin(a)*1.43,y-.104,cos(a)*1.43,.079,.047,.18,gold,a)
    b.item(medallion,sin(a)*2.21,y-.07,cos(a)*2.21,.17,.412,.21,oak,a,PI/2)
   }
   for(const j of [-1,1])for(const k of [-1,1]){
    b.item(rosette,j*5.67,y-.068,k*4.64,.68,.68,.52,brass,0,PI/2)
    b.item(pillar,j*5.67,y-.097,k*4.64,.19,.073,.19,brass)
   }
   for(const s of [-1,1]){
    b.item(box,0,y,5.93*s,14,.1,.22,brass)
    b.item(box,6.93*s,y,0,.22,.1,12,brass)
    b.item(box,0,y,5.67*s,13.4,.075,.06,honey)
    b.item(box,6.66*s,y,0,.06,.075,11.4,honey)
   }
  }
  const kit=makeKit(b,id,furniture,hot,sky,lining,(origin,build,animate)=>{
   const moving=new Builder(),pivot=new T.Group(),station=new T.Group()
   build(moving);moving.finish(station)
   station.children.forEach(obj=>obj.userData.mobile=true)
   station.position.set(...origin).negate();pivot.position.set(...origin)
   pivot.add(station);g.add(pivot)
   movements.push(t=>{if(g.visible)animate(pivot,t)})
  })
  vault(id,makeKit(b,id,solid,hot,sky,lining))
  furnish(id,kit)
  domestic(id,kit)
  for(const p of pieces)if(roomId(p.x,p.y,p.z)===id){
   const a=prop(p.kind,id)
   if(p.kind==='fern'&&[1,4,7,10,16].includes(id)){
    const right=p.x>o.x?1:0
    const flowers=new T.Mesh(roses[(id+right)%3],porcelainRose)
    flowers.position.set(p.x-o.x,-.09,p.z-o.z)
    flowers.rotation.y=right
    g.add(flowers)
    a.scale.y=.9
   }
   a.position.set(p.x-o.x,0,p.z-o.z);a.rotation.y=p.turn*PI/2;a.updateMatrixWorld(true)
   const drawer=drawers.indexOf(p),tray=new Builder(),watch=new Builder(),bedding=new Builder()
   a.traverse(obj=>{
    if(obj instanceof T.Mesh){const m=obj.material as T.MeshStandardMaterial;const c=m.color.getHex()
     const cloth=p.kind==='bed'||p.kind==='sofa'
     const tint=cloth&&[0x9e2538,0x12767a].includes(c)?fabrics[id]:
      cloth&&[0x571b2c,0x13444c].includes(c)?new T.Color(fabrics[id]).multiplyScalar(.46):c
     const target=obj.userData.bedding?bedding:obj.userData.tray?tray:obj.userData.watch?watch:b
     target.add(obj.geometry,obj.matrixWorld,tint,m.emissive?.getHex()?hot:furniture)}
   })
   if(p.kind==='bed'){
    const mattress=new T.Group()
    bedding.finish(mattress);g.add(mattress)
    mattress.children.forEach(m=>m.userData.mobile=true)
    let load=0
    actions.push((_open,_looted,dt,players)=>{
     let weight=0
     for(const v of players){
      if(v.y!==p.y||Math.abs(v.x-p.x)>2||Math.abs(v.z-p.z)>2.34||!underfoot(v))continue
      weight=Math.max(weight,v.bounced&&v.vy>2.5?.097:v.vy===0?.031:0)
     }
     load=T.MathUtils.damp(load,weight,weight>load?37:15,dt)
     mattress.scale.y=1-load/.86
    })
   }
   if(drawer>=0){
    const slider=new T.Group(),loot=new T.Group(),angle=p.turn*PI/2
    tray.finish(slider);watch.finish(loot)
    slider.add(loot);slider.traverse(o=>o.userData.mobile=true);g.add(slider)
    let extension=0,spent=false,collect=0
    actions.push((opened,looted,dt)=>{
     extension=T.MathUtils.damp(extension,opened&(1<<drawer)?.307:0,15,dt)
     slider.position.set(sin(angle)*extension,0,cos(angle)*extension)
     const gone=!!(looted&(1<<drawer))
     if(gone&&!spent)collect=.52
     spent=gone
     collect=Math.max(0,collect-dt)
     loot.visible=!gone||collect>0
     loot.position.y=gone?Math.max(0,.27-collect)*1.7:0
    })
   }
  }
  // Local wall frame. Positive depth projects inward towards the visitor.
  for(let side=0;side<4;side++){
   const {r,l,X,Z,gate,edge,mirror,mounts,glazed,occupied}=facade(id,side)
   const put=(a:number,y:number,d:number,w:number,h:number,z:number,col:number,shape:T.BufferGeometry=box,m:T.Material=solid,rz=0)=>
    b.item(shape,X(a,d),y,Z(a,d),w,h,z,col,r,0,rz,m)
   for(const s of [-1,1]){
    const len=l-edge,at=(edge+len/2)*s
    put(at,2.35,-.078,len,4.7,.156,wood)
    const n=Math.round(len/1.75)
    for(let j=0;j<n;j++){
     const a=s*(edge+len*(j+.5)/n),w=len/n
     put(a,2.68,.009,w-.012,3.17,1,base[id],plane,paper)
     put(a,.61,.012,w-.14,.75,.05,oak)
     put(a,.61,.05,w-.21,.68,.042,wood)
     put(a,.61,.077,w-.32,.56,.024,0x643531)
     put(a,.6,.097,.085,.2,.024,brass,gem)
     if(hero.includes(id)){
      put(a,.6,.103,.27,.167,.18,brass,medallion)
      for(const h of [-1,1])put(a+w*.375*h,.6,.081,.015,.54,.022,brass)
     }
    }
    for(const [y,h,d,c] of [[.11,.22,.14,dark],[.215,.035,.155,brass],[1.02,.14,.09,oak],[1.11,.044,.12,gold],[1.16,.04,.086,ink]])
     put(at,y,d*.479,len,h,d,c)
   }
   if(gate)put(0,4.15,-.078,2*edge,1.02,.156,wood)
   for(const [y,h,d,c] of [[4.26,.11,.09,brass],[4.37,.14,.15,wood],[4.49,.12,.23,oak],[4.56,.044,.25,gold],[4.65,.14,.32,wood]])
    put(0,y,d*.479,l*2-.026,h,d,c)
   for(const s of [-1,1]){
    for(const a of gate?[s*(edge+.14),s*(l-.26)]:[s*(l-.26)]){
     put(a,2.1,.078,.273,4.18,.155,wood)
     for(let j=-2;j<=2;j++)put(a+j*.056,1.95,.144,.028,1.37,.042,j%2?oak:wood,pillar)
     for(const [h,w,c] of [[.35,.45,oak],[.43,.413,brass],[.52,.37,wood],[3.27,.36,brass],[3.345,.4,oak],[3.44,.45,gold]])put(a,h,.103,w,.071,.29,c)
     put(a,3.747,.178,.144,.21,.11,brass,gem)
     put(a,3.747,.2,.111,.139,.14,gold,rosette)
     for(const h of [-1,1])put(a+h*.095,2.1,.16,.022,4,.036,brass)
     for(const y of [.19,3.52,3.632,4.17])put(a,y,.119,.4,.1,.23,y===3.52?gold:oak)
    }
    if(gate&&!occupied(s*(edge+.59),.38)&&!mounts.some(m=>Math.abs(m-s*(edge+.59))<1.9)){
     const a=s*(edge+.59)
     fixture(id,o.x+X(a,.53),o.y+2.495,o.z+Z(a,.53),3.55)
     put(a,2.24,.092,.195,.45,.084,brass,ball)
     put(a,2.23,.162,.135,.25,.1,wood,ball)
     put(a,2.12,.25,.073,.093,.47,brass)
     put(a,1.993,.436,.68,.93,.68,brass,urn)
     put(a,2.225,.436,.87,1.09,.87,0xffe3a1,shade,hot)
     put(a,2.616,.436,.56,.8,.56,brass,finial)
     for(const y of [2.305,2.54])put(a,y,.436,.13,.018,.13,brass,pillar)
     lamp(g,X(a,.52),2.48,Z(a,.52),1.33)
    }
    if(glazed(s*3.83)){
     const a=s*3.83
     fixture(id,o.x+X(a,.69),o.y+2.87,o.z+Z(a,.69),-11.7)
     // Thick illuminated leaded windows and gathered damask curtains.
     put(a,2.56,.035,2.7,3.02,.06,wood)
     put(a,2.56,.072,2.48,2.86,1,0xffffff,plane,sky)
     for(let i=-1;i<=1;i++)put(a+i*.625,2.56,.112,.054,2.9,.08,dark)
     for(const y of [1.52,2.67,3.44])put(a,y,.12,2.54,.053,.08,dark)
     for(const t of [-1,1]){
      const cloth=t===1?curtain:curtain.clone()
      if(t===-1){
       cloth.scale(-1,1,1)
       const u=cloth.index!
       for(let j=0;j<u.count;j+=3){const k=u.getX(j);u.setX(j,u.getX(j+1));u.setX(j+1,k)}
      }
      put(a+t*1.42,.26,.326,1,1,.87,fabrics[id],cloth)
      put(a+t*1.42,1.51,.333,.221,.04,.111,brass,pillar)
      put(a+t*1.37,1.3,.455,.043,.22,.043,gold,pillar)
      put(a+t*1.37,1.14,.455,.083,.155,.083,brass,gem)
      put(a+t*.81,4.132,.412,1.65,1,.54,fabrics[id],swag)
     }
     put(a,4.15,.35,3.68,.12,.24,brass);put(a,1.08,.152,3.27,.095,.31,honey)
    }
   }
   if(gate){
    // Elliptical arch and keystone over the original doorway.
    // Return the arch moulding into the opening to close its soffit.
    for(let j=0;j<24;j++){
     const a=PI*j/24,b=PI*(j+1)/24
     const dx=edge*(cos(b)-cos(a)),dy=.82*(sin(b)-sin(a))
     put(edge*cos(a)+dx*.5,2.818+.82*sin(a)+dy*.5,-.078,Math.hypot(dx,dy)+.004,.042,.171,oak,box,solid,Math.atan2(dy,dx))
    }
    put(0,2.816,.012,1,1,1,wood,arch(edge))
    put(0,2.816,.056,1,1,1,brass,arc(edge))
    put(0,2.965,.061,1,1,.9,oak,arc(edge))
    put(0,3.056,.075,1,.99,.69,gold,arc(edge))
    put(0,3.8,.174,.17,.31,.139,gold,gem)
    put(0,3.8,.295,.117,.181,.041,0x0f4950,gem)
    for(const s of [-1,1]){
     put(s*(edge-.25),3.875,.11,.244,.26,.32,brass,rosette)
     for(let j=0;j<4;j++){
      const t=.6+.187*j
      put(s*edge*cos(t),2.846+.82*sin(t),.124,.03,.039,.035,gold,ball)
     }
    }
   }
   for(const [j,v] of mirror.entries()){
    const a=mounts[j],w=v.w
    put(a,1.85,.193,w,2.94,1,0xffffff,plane,silver)
    for(const s of [-1,1]){
     for(let k=0;k<7;k++)put(a+s*(w/2+.083),.562+k*.424,.262,.048,.132,.031,gold,medallion)
     for(const d of [-1,1])put(a+d*(w/2+.069),1.85+s*1.559,.262,.151,.151,.081,gold,rosette)
    }
    for(const s of [-1,1]){
     put(a+s*(w/2+.103),1.85,.123,.2,3.24,.25,wood)
     for(const k of [0,.15])put(a+s*(w/2+k),1.85,.226,.068,3.19,.09,k?brass:gold)
     put(a,1.85+s*1.57,.124,w+.37,.2,.25,brass)
     put(a,1.85+s*1.475,.24,w,.04,.06,0x85fff5,box,lit)
     put(a+s*(w/2+.072),1.85,.264,.095,.21,.095,0x96ffed,gem,lit)
    }
    for(let k=-3;k<=3;k++)put(a+k*.172,3.58,.126,.147,.37-Math.abs(k)*.073,.09,k===0?0x88ffed:gold,gem,k===0?lit:solid,-k*.26)
   }
   for(const a of gate?[-(edge+l)/2,(edge+l)/2]:[0]){
    if(mounts.some(m=>Math.abs(a-m)<2.9)||occupied(a,2)||[2,11,17].includes(id)||(id===5&&side%2===0)||(id===1&&side===0)||(id===10&&side===0))continue
    if(id===7&&side===2){
     for(const s of [-1,1]){
      put(s*.91,1.912,.14,1.8,3.816,.27,wood)
      for(const [y,h] of [[.65,.95],[2.44,2.25]]){
       put(s*.91,y,.294,1.51,h,.074,brass)
       put(s*.91,y,.33,1.45,h-.06,.077,oak)
       put(s*.91,y,.36,1.29,h-.21,.08,wood)
      }
      put(s*.21,1.48,.44,.11,.31,.09,gold,gem)
      put(s*.21,1.49,.54,.092,.092,.092,brass,ball)
      put(s*1.91,1.95,.19,.22,3.91,.38,oak)
     }
     put(0,3.92,.23,4.28,.17,.44,brass)
     continue
    }
    const idx=side===0&&id===7?(a>0?4:0):
     side===0&&id===10?1:side===0&&id===4&&a>0?2:(id+side*2+(a>0?3:0)+2)%6
    if((side===1&&a<0)||(side===3&&a>0)||(!gate&&side!==0&&id!==16)){
     // Pier panels, set with a central enamel sunburst and stepped brass borders.
     for(const sign of [-1,1]){
      put(a+sign*.79,2.61,.042,.043,2.31,.064,brass)
      put(a,2.61+sign*1.146,.042,1.61,.034,.065,brass)
      put(a,2.61+sign*.843,.061,.099,.176,.067,gold,gem)
     }
     put(a,2.61,.048,.69,.69,.084,brass,trim)
     put(a,2.61,.061,.58,.58,.065,brass,rosette)
     put(a,2.61,.05,.318,.314,.079,oak,ball)
     put(a,2.61,.081,.222,.222,.125,brass,ball)
     for(let j=0;j<16;j++){
      const angle=j*PI/8
      put(a-.415*sin(angle),2.61+.415*cos(angle),.073,.031,.185,.05,gold,gem,solid,angle)
     }
     continue
    }
    const cy=2.62,size=1.68
    put(a,cy,.054,1.96,1.96,.12,wood)
    put(a,cy,.124,size,size,1,0xffffff,panels[idx],art)
    for(const [margin,width,deep,c] of [[.015,.034,.145,gold],[.051,.048,.17,brass],[.092,.037,.152,oak],[.122,.025,.172,gold],[.149,.028,.16,brass]]){
     const h=size*.5+margin
     for(const sign of [-1,1]){
      put(a+h*sign,cy,deep,width,h*2,.065,c)
      put(a,cy+h*sign,deep+.002,h*2+width,width,.067,c)
     }
    }
    for(const s of [-1,1])for(const t of [-1,1]){
     put(a+s*.915,cy+t*.915,.214,.098,.102,.061,gold,rosette)
     put(a+s*.915,cy+t*.915,.203,.046,.066,.024,brass,gem)
    }
   }
  }

  // Ceiling fixture with scalloped bronze arms, candles and cut crystal drops.
  if(hero.includes(id)&&id!==4&&id!==1){
   const y=id===13?2.31:id===7?3.54:3.41, sc=id===13?1.28:id===7?.78:.73
   for(const [k,list] of chandelier.entries())for(let j=0;j<(k?12:1);j++){
    const a=j*PI/6
    for(const part of list)b.item(part.geo,0,y,0,sc,sc,sc,part.color,a,0,0,part.kind===5?hot:facets)
    if(k&&j%2===0)fixtureGlow(g,cos(a)*1.11*sc,y+.52*sc,-sin(a)*1.11*sc,1.03*sc)
   }
  }else if(![1,2,4,11].includes(id)){
   const yc=id===13?3.03:id===7?3.37:3.55,R=id===13?1.18:.81
   const body=(g:T.BufferGeometry,x:number,y:number,z:number,w:number,h:number,d:number,c:number,m:T.Material=solid)=>b.item(g,x,y,z,w,h,d,c,0,0,0,m)
   body(pillar,0,(yc+4.64)/2,0,.042,4.64-yc,.042,brass)
   for(const [dy,r,c] of [[0,.23,brass],[.24,.13,gold],[4.58-yc,.38,brass],[-.17,.115,0x9fece0]])body(ball,0,yc+dy,0,r,r*.76,r,c)
   for(let j=0;j<10;j++){
    const a=j*PI/5,x=sin(a)*R,z=cos(a)*R
    b.item(box,x/2,yc-.02,z/2,.05,.05,R,brass,a,.09)
    body(pillar,x,yc+.04,z,.09,.115,.09,brass)
    body(pillar,x,yc+.19,z,.038,.24,.038,honey)
    body(ball,x,yc+.37,z,.057,.107,.057,0xffefad,lit)
    body(gem,x,yc-.19,z,.062,.16,.062,0xa1dfd6)
    if(!(j%2))lamp(g,x,yc+.37,z,.91)
    for(let k=1;k<6;k++)body(ball,x*k/6,yc+.64*(1-k/6)**2,z*k/6,.038,.048,.038,gold)
   }
  }
  b.finish(g)
 }
 const stairsGroup=new T.Group();scene.add(stairsGroup)
 const b=new Builder()
 for(const {x,w,foot,top} of stairs){
  const n=30,rise=HEIGHT/n,run=(foot-top)/n
  for(let i=0;i<n;i++){
   const y=rise*(i+1),z=foot-run*(i+.5)
   b.item(box,x,y/2,z,w,y,run+.001,wood)
   b.item(box,x,y-.022,z+.019,w,.05,run+.03,oak)
   b.item(box,x,y-.016,z,w*.7,.044,run+.02,0x9a2439)
   b.item(box,x,y-rise+.018,z+run/2+.019,w*.694,.022,.029,brass)
   for(const sign of [-1,1]){
    const k=x+sign*w*.294
    b.item(box,k,y-.08,z+run/2+.019,.015,.16,.011,brass)
    b.item(box,k,y+.009,z,.015,.012,run,brass)
    b.item(gem,k-sign*.14,y-.081,z+run/2+.026,.073,.045,.014,gold)
    b.item(gem,k-sign*.14,y+.009,z,.052,.009,.095,brass)
    b.item(box,x+sign*(w*.5-.139),y-.108,z,.253,.28,run+.023,wood)
   }
   b.item(box,x,y-rise/2,z+run/2+.009,w*.7,rise,.01,0x751834)
   b.item(box,x,y-.023,z+run/2+.03,w*.73,.022,.021,brass)
   for(const s of [-1,1]){
    b.item(box,x+s*w*.32,y+.007,z,.05,.012,run,gold)
    if(!(i%2)){
     const k=x+s*w*.5
     b.item(spindle,k,y-.046,z,1,1,1,brass)
     b.item(ball,k,y+.48,z,.085,.11,.085,oak)
     b.item(box,k,y-.152,z,.21,.27,.54,oak)
    }
   }
  }
  for(const s of [-1,1]){
   const k=x+s*w*.5
   b.item(box,k,HEIGHT/2+1,foot-4,.19,.13,Math.hypot(HEIGHT,8)+.1,oak,0,Math.atan2(HEIGHT,8))
   b.item(box,k,HEIGHT/2+1.067,foot-4,.14,.028,Math.hypot(HEIGHT,8)+.1,gold,0,Math.atan2(HEIGHT,8))
   for(const z of [foot,top]){
    const y=z===foot?0:HEIGHT
    b.item(box,k,y+.58,z,.32,1.16,.32,wood)
    for(const u of [.12,.93,1.16])b.item(box,k,y+u,z,.385,.078,.385,brass)
    b.item(urn,k,y+1.166,z,1.13,.76,1.13,brass)
    b.item(shade,k,y+1.365,z,1.08,1.02,1.08,0xffe7ad,0,0,0,hot)
    b.item(finial,k,y+1.795,z,.73,.92,.73,brass)
    for(const u of [.12,.348])b.item(pillar,k,y+1.365+u,z,.148,.014,.148,brass)
    lamp(stairsGroup,k,y+1.59,z,1.49)
   }
  }
 }
 for(const {x,y,z,w,d,h} of rails){
  for(const [dy,size,c] of [[.05,.14,oak],[h-.05,.13,wood],[h+.022,.035,brass]])b.item(box,x,y+dy,z,w,size,d,c)
  const count=Math.ceil(Math.max(w,d)/.38)
  for(let j=0;j<=count;j++){
   const q=j/count-.5,a=x+(w>d?q*w:0),v=z+(d>w?q*d:0)
   b.item(spindle,a,y,v,.68,.98,.68,oak)
   if(j<count)b.item(scroll,a+(w>d?.185:0),y+.52,v+(d>w?.185:0),.85,1.32,.9,gold,w>d?0:PI/2)
  }
 }
 b.finish(stairsGroup)
 const dust=new T.BufferGeometry(),positions:number[]=[],phases:number[]=[],sizes:number[]=[]
 for(let k=0;k<2200;k++){
  positions.push(rand()*48-24,.35+rand()*8.8,rand()*42-21)
  phases.push(rand()*6.28318)
  sizes.push(.65+rand()*1.15)
 }
 dust.setAttribute('position',new T.Float32BufferAttribute(positions,3))
 dust.setAttribute('aPhase',new T.Float32BufferAttribute(phases,1))
 dust.setAttribute('aSize',new T.Float32BufferAttribute(sizes,1))
 const moteTime={value:0}
 const moteMat=new T.ShaderMaterial({
  uniforms:{uTime:moteTime},
  vertexShader:`
   attribute float aPhase;
   attribute float aSize;
   uniform float uTime;
   varying float vAlpha;
   varying float vWarm;
   void main(){
    vec3 p=position;
    p.x+=sin(uTime*.37+aPhase)*.28;
    p.y+=sin(uTime*.51+aPhase*1.7)*.22;
    p.z+=cos(uTime*.31+aPhase*1.3)*.28;
    vec4 mv=modelViewMatrix*vec4(p,1.);
    float dist=-mv.z;
    float nearFade=smoothstep(.75,2.4,dist);
    float farFade=1.-smoothstep(13.,28.,dist);
    float twinkle=.62+.38*sin(uTime*1.9+aPhase*3.1);
    vAlpha=nearFade*farFade*twinkle*.52;
    vWarm=fract(aPhase*3.7);
    gl_PointSize=clamp(aSize*28./max(dist,.5),1.2,7.5);
    gl_Position=projectionMatrix*mv;
   }`,
  fragmentShader:`
   varying float vAlpha;
   varying float vWarm;
   void main(){
    float d=length(gl_PointCoord-.5)*2.;
    if(d>1.)discard;
    float soft=pow(1.-d*d,2.2);
    vec3 col=mix(vec3(1.,.86,.58),vec3(.78,.95,1.),step(.84,vWarm));
    gl_FragColor=vec4(col*1.35,soft*vAlpha);
   }`,
  transparent:true,depthWrite:false,blending:T.AdditiveBlending
 })
 const motes=new T.Points(dust,moteMat);scene.add(motes)
 movements.push(t=>{moteTime.value=t})
 return {groups,motes,movements,actions}
}
