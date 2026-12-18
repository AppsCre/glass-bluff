import * as T from 'three'
import {HEIGHT,roomId,doors,mirrors} from '../../../../packages/manor/plan'

type Portal={points:T.Vector3[],other:number}
type Clip=[number,number,number,number]
const full:Clip=[-1,1,-1,1]
const links:Portal[][]=Array.from({length:18},()=>[])
const corners=[[1,1],[-1,1],[-1,-1],[1,-1]]
function link(a:number,b:number,points:T.Vector3[]){
 links[a].push({other:b,points});links[b].push({other:a,points})
}
for(const {across,x,y,z,h,w,d} of doors){
 const i=roomId(x-.5,y,z-.5)
 link(i,i+(across?3:1),corners.map(([u,v])=>new T.Vector3(x+(across?u*(w/2+.15):0),y+h/2+v*(h/2+.15),z+(across?0:u*(d/2+.15)))))
}
link(4,13,corners.map(([u,v])=>new T.Vector3(u*5.12,HEIGHT-.1,v*5.12)))
link(2,11,corners.map(([u,v])=>new T.Vector3(21+u*1.61,HEIGHT-.1,-14+v*4.1)))
const inv=new T.Matrix4(),eye=new T.Vector3(),direction=new T.Vector3(),ref=new T.PerspectiveCamera(),v4=new T.Vector4()
// Homogeneous clipping keeps side doors behind the eye from opening a whole
// branch of the house when just two corners are beyond the near plane.
const corners4=corners.map(()=>new T.Vector4())
function windowOf(points:T.Vector3[],rect:Clip):Clip|null{
 let x=Infinity,X=-Infinity,y=Infinity,Y=-Infinity,n=0
 function project(p:T.Vector4){
  const u=p.x/p.w,v=p.y/p.w
  x=Math.min(x,u);X=Math.max(X,u);y=Math.min(y,v);Y=Math.max(Y,v);n++
 }
 for(let j=0;j<4;j++){
  const p=points[j];corners4[j].set(p.x,p.y,p.z,1).applyMatrix4(inv)
 }
 for(let j=0;j<4;j++){
  const a=corners4[j],b=corners4[(j+1)%4]
  if(a.w>=.001)project(a)
  if((a.w>=.001)!==(b.w>=.001))project(v4.lerpVectors(a,b,(.001-a.w)/(b.w-a.w)))
 }
 if(!n)return null
 x=Math.max(x-.02,rect[0]);X=Math.min(X+.02,rect[1]);y=Math.max(y-.02,rect[2]);Y=Math.min(Y+.02,rect[3])
 return x<X&&y<Y?[x,X,y,Y]:null
}
function traverse(id:number,bounds:Clip,trail:number,mask:number,rooms:Uint8Array){
 rooms[id]|=mask;trail|=1<<id
 for(const {other,points} of links[id]){
  if(trail&(1<<other))continue
  const next=windowOf(points,bounds)
  if(next)traverse(other,next,trail,mask,rooms)
 }
}
const images=mirrors.map(m=>corners.map(([u,v])=>new T.Vector3(m.x+u*m.nz*m.w/2,m.y+1.85+v*1.47,m.z-u*m.nx*m.w/2)))
export function roomsInView(camera:T.PerspectiveCamera,glass:number[]){
 const layers=new Uint8Array(18)
 const {x,y,z}=camera.position
 inv.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse)
 traverse(roomId(x,y,z),full,0,1,layers)
 for(let j=0;j<glass.length;j++){
  const i=glass[j],m=mirrors[i]
  const d=(x-m.x)*m.nx+(z-m.z)*m.nz
  eye.set(x-2*d*m.nx,y,z-2*d*m.nz)
  camera.getWorldDirection(direction)
  const dot=direction.x*m.nx+direction.z*m.nz
  direction.x-=2*dot*m.nx;direction.z-=2*dot*m.nz
  ref.position.copy(eye);ref.lookAt(eye.add(direction));ref.updateMatrixWorld()
  inv.multiplyMatrices(camera.projectionMatrix,ref.matrixWorldInverse)
  traverse(roomId(m.x,m.y,m.z),windowOf(images[i],full)||full,0,4<<j,layers)
 }
 return layers
}
