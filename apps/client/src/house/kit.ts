import * as T from 'three'
import {center} from '../../../../packages/manor/plan'
import {fixture} from './light'
import type {Builder} from './architecture'
type V=[number,number,number]
const cube=new T.BoxGeometry(),sphere=new T.SphereGeometry(1,10,6),tube=new T.CylinderGeometry(1,1,1,12)
const hoop=new T.TorusGeometry(1,.036,5,32),line=new T.CylinderGeometry(1,1,1,7)
const yAxis=new T.Vector3(0,1,0)
type Animator=(origin:V,build:(batch:Builder)=>void,animate:(pivot:T.Group,time:number)=>void)=>void
export function makeKit(b:Builder,id:number,solid:T.Material,lit:T.Material,sky:T.Material,decor:T.Material,animate?:Animator){
 const o=center(id)
 function put(g:T.BufferGeometry,x:number,y:number,z:number,w:number,h:number,d:number,c:number,yaw=0,pitch=0,roll=0,m=solid){
  b.item(g,x,y,z,w,h,d,c,yaw,pitch,roll,m)
 }
 function box(x:number,y:number,z:number,w:number,h:number,d:number,c:number,a=0,p=0,r=0){
  put(cube,x,y,z,w,h,d,c,a,p,r)
 }
 function rod(a:V,end:V,r:number,c:number){
  const pt=new T.Vector3(...a),dir=new T.Vector3(...end).sub(pt),n=dir.length()
  const rot=new T.Quaternion().setFromUnitVectors(yAxis,dir.normalize())
  b.add(line,new T.Matrix4().compose(pt.addScaledVector(dir,n*.5),rot,new T.Vector3(r,n,r)),c,solid)
 }
 function moving(origin:V,build:()=>void,tick:(pivot:T.Group,time:number)=>void){
  if(!animate)return build()
  const base=b
  animate(origin,layer=>{b=layer;build();b=base},tick)
 }
 return {put,box,rod,sky,lit,decor,moving,support:box,
  ball:(x:number,y:number,z:number,w:number,h:number,d:number,c:number)=>put(sphere,x,y,z,w,h,d,c),
  cyl:(x:number,y:number,z:number,r:number,h:number,c:number,a=0,p=0,t=0)=>put(tube,x,y,z,r,h,r,c,a,p,t),
  ring:(x:number,y:number,z:number,w:number,h:number,c:number,a=0,p=0,t=0)=>put(hoop,x,y,z,w,h,w,c,a,p,t),
  glow:(x:number,y:number,z:number,r:number,c:number)=>put(sphere,x,y,z,r,r,r,c,0,0,0,lit),
  light:(x:number,y:number,z:number,e:number)=>fixture(id,o.x+x,o.y+y,o.z+z,e)
 }
}
export type Kit=ReturnType<typeof makeKit>
