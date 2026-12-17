import * as T from 'three'
import {View} from '../apps/client/src/house/view'
import {make} from '../packages/manor/sim'
import {rooms,doors,stairs} from '../packages/manor/plan'
import {visit} from '../packages/manor/tour'
// Exercise the real camera arm and lens update without waiting for GPU draws.
// Compare its oriented near rectangle against the rendered triangles themselves.
const view=new View(document.createElement('canvas'))
view.lens.render=()=>{}
view.floor.draw=()=>{}
view.scene.updateMatrixWorld(true)
const tri=new T.Triangle(),eye=new T.Box3()
const camera=view.camera,p=make(1,'Probe')
let tested=0,comparisons=0
const issues:any[]=[]
const bins=new Map<number,number[]>()
function index(x:number,y:number,z:number){return x+y*128+z*4096}
const meshNames:string[]=[]
view.scene.traverse(o=>{
 if(!(o instanceof T.Mesh)||o instanceof T.InstancedMesh||o.type==="Reflector")return
 const name=meshNames.push(o.parent?.name||'Stair or animated detail')-1
 const {index:idx,attributes:{position:a}}=o.geometry
 for(let j=0;j<(idx?idx.count:a.count);j+=3){
  const {a:A,b:B,c:C}=tri
  A.fromBufferAttribute(a,idx?idx.getX(j):j).applyMatrix4(o.matrixWorld)
  B.fromBufferAttribute(a,idx?idx.getX(j+1):j+1).applyMatrix4(o.matrixWorld)
  C.fromBufferAttribute(a,idx?idx.getX(j+2):j+2).applyMatrix4(o.matrixWorld)
  const lo=(a:number,b:number,c:number)=>Math.floor(Math.min(a,b,c)-.16)
  const hi=(a:number,b:number,c:number)=>Math.floor(Math.max(a,b,c)+.16)
  for(let x=lo(A.x,B.x,C.x);x<=hi(A.x,B.x,C.x);x++)
   for(let z=lo(A.z,B.z,C.z);z<=hi(A.z,B.z,C.z);z++)
    for(let y=lo(A.y,B.y,C.y);y<=hi(A.y,B.y,C.y);y++){
     const key=index(x,y,z)
     let bin=bins.get(key)
     if(!bin){bin=[];bins.set(key,bin)}
     bin.push(A.x,A.y,A.z,B.x,B.y,B.z,C.x,C.y,C.z,name)
    }
 }
})
function intersects(data:number[],j:number){
 tri.a.fromArray(data,j).applyMatrix4(camera.matrixWorldInverse)
 tri.b.fromArray(data,j+3).applyMatrix4(camera.matrixWorldInverse)
 tri.c.fromArray(data,j+6).applyMatrix4(camera.matrixWorldInverse)
 return eye.intersectsTriangle(tri)
}
eye.min.set(-1,-1,-1);eye.max.set(1,1,1)
if(!intersects([0,0,0,1,0,0,0,1,0],0))throw Error('failed planted face')
function sweep(x:number,y:number,z:number,name:string){
 Object.assign(p,{x,y,z})
 for(const pitch of [-.55,.14,.57,.91])for(let i=0;i<16;i++){
  view.pitch=pitch;view.zoom=5;view.arm=6
  const rig=view.actors.get(1)
  if(rig)rig.placed=false
  view.draw(p,[p],i*Math.PI/8,.033,false,true)
  const {position:q,near,aspect,fov}=camera
  const h=near*Math.tan(fov*Math.PI/360)
  eye.min.set(-h*aspect,-h,-near-.002);eye.max.set(h*aspect,h,-near+.002)
  const data=bins.get(index(Math.floor(q.x),Math.floor(q.y),Math.floor(q.z)))||[]
  tested++
  for(let j=0;j<data.length;j+=10){
   comparisons++
   if(!intersects(data,j))continue
   issues.push({name,pitch,i,hit:meshNames[data[j+9]],at:q.toArray().map(a=>+a.toFixed(2))})
   break
  }
 }
}
rooms.forEach((name,i)=>{const p=visit(i);sweep(p.x,p.y,p.z,name)})
for(const {x,y,z} of doors)sweep(x,y,z,'Door '+x+'/'+y+'/'+z)
for(const a of stairs)for(let i=0;i<=8;i++)sweep(a.x,i*.6,a.foot-i,'Step '+a.x+'/'+i)
Object.assign(window,{survey:{tested,comparisons,issues}})
