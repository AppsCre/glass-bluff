import * as T from 'three'
import {random} from '../materials'
import type {Kit} from './kit'
const {PI,sin,cos}=Math,tau=PI*2
const gold=0xffce72,brass=0xb47c38,oak=0x793f31,ink=0x281923,ivory=0xe6ceb0,teal=0x15444a
const plane=new T.PlaneGeometry(),orb=new T.SphereGeometry(1,6,4)
function bow(points:T.Vector3[],r:number){
 return new T.TubeGeometry(new T.CatmullRomCurve3(points),36,r,6,false)
}
// Shallow elliptical vaults sit inside the existing floor-to-floor height.
// Exposed rafters follow the actual curved shell. Glass uses the outdoor shader.
function arcade(k:Kit,glass:boolean){
 const {put,box,rod,ball}=k
 const rib=glass?teal:oak
 const at=(u:number)=>new T.Vector3(7.74*cos(u),3.57+.99*sin(u),0)
 const pts=Array.from({length:49},(_,i)=>at(PI*i/48))
 const pane=new T.PlaneGeometry(1,1,48,1)
 const pos=pane.attributes.position
 for(let i=0;i<pos.count;i++){
  const {x,y}=pts[i%49];pos.setXYZ(i,x,y,pos.getY(i)*13.56)
 }
 // The underside faces down.

 for(let i=0;i<pos.count;i++)pos.setZ(i,-pos.getZ(i))
 pane.computeVertexNormals()
 put(pane,0,0,0,1,1,1,glass?0xffffff:0xb98758,0,0,0,glass?k.sky:k.decor)
 const beam=bow(pts,.085),seam=bow(pts,.026)
 for(let j=-4;j<=4;j++){
  const z=j*1.66
  put(beam,0,-.072,z,1,1,1,rib)
  for(const s of [-1,1]){
   put(seam,0,-.119,z+s*.068,1,1,1,brass)
   if(Math.abs(z)<2)continue
   rod([7.6*s,2.95,z],[6.06*s,4.27,z],.062,rib)
   ball(7.56*s,3.11,z,.104,.12,.104,gold)
  }
 }
 for(let j=1;j<18;j++){
  const {x,y}=at(PI*j/18)
  box(x,y-.031,0,.054,.089,13.64,j===9?gold:rib)
 }
 for(const s of [-1,1])box(s*7.64,3.55,0,.32,.24,13.6,rib)
 if(!glass)return
 // Tall north window, radial fanlight and side glazing above the greenhouse.
 for(const x of [-.98,1.14,3.26,5.38]){
  put(plane,x,2.5,-6.66,2.11,3.69,1,0xffffff,0,0,0,k.sky)
  for(const dx of [-1.04,0,1.04])box(x+dx,2.52,-6.609,.071,3.77,.106,teal)
  for(const y of [.68,1.2,2.98,4.25])box(x,y,-6.608,2.12,.075,.074,teal)
  for(let j=-3;j<=3;j++){
   const a=PI*j/7
   rod([x,3,-6.596],[x+sin(a),3+1.16*cos(a),-6.596],.019,brass)
  }
  put(bow(Array.from({length:17},(_,j)=>new T.Vector3(cos(j*PI/16),1.16*sin(j*PI/16),0)),.044),x,3,-6.597,1,1,1,teal)
 }
 for(const x of [-4,0,4])k.light(x,4.1,-2,-8.8)
}
// Radial plaster mouldings above the dance floor, and a lantern over the stair.
function rotunda(k:Kit,open:boolean){
 const {box,put,ring,rod,ball}=k,r=open?4.74:5.58,y=3.79
 const profile=(u:number,radius:number)=>new T.Vector3(radius*cos(u),y+.81*(1-(radius/r)**2),radius*sin(u))
 const dome=new T.RingGeometry(.012,r,64,9),p=dome.attributes.position
 for(let i=0;i<p.count;i++){
  const x=p.getX(i),z=p.getY(i)
  p.setXYZ(i,x,y+.81*(1-(x*x+z*z)/(r*r)),z)
 }
 dome.computeVertexNormals()
 put(dome,0,0,0,1,1,1,open?0xffffff:0x325474,0,0,0,open?k.sky:k.decor)
 const arc=bow(Array.from({length:15},(_,i)=>profile(0,r*i/14)),.051)
 for(let i=0;i<24;i++){
  const a=tau*i/24,x=cos(a)*r,z=sin(a)*r
  put(arc,0,-.042,0,1,1,1,brass,-a)
  ball(x,y-.087,z,.144,.12,.144,gold)
  if(i%2===0){
   const w=r*.79
   rod([w*cos(a),4.04,w*sin(a)],[w*cos(a),3.85,w*sin(a)],.023,brass)
   put(orb,w*cos(a),3.8,w*sin(a),.079,.162,.079,0x95dfed)
  }
 }
 for(const u of [.14,.41,.69,.81,.974,1]){
  const z=profile(0,r*u)
  put(new T.TorusGeometry(r*u,u>.97?.085:.028,7,80),0,z.y-.065,0,1,1,1,u>.97?gold:brass,0,PI/2)
 }
 const drum=new T.CylinderGeometry(r+.06,r+.06,.87,72,1,true)
 put(drum,0,4.223,0,1,1,1,open?teal:ivory,0,0,0,k.decor)
 if(!open){
  const rand=random(816)
  for(let i=0;i<144;i++){
   const v=profile(tau*rand(),r*(.2+.75*rand())),d=.012+.019*rand()
   put(orb,v.x,v.y-.018,v.z,d,.016,d,0xffdd94,0,0,0,k.lit)
  }
  for(const s of [-1,1])for(const z of [-3.3,0,3.3]){
   const x=6.97*s
   const lintel=bow(Array.from({length:17},(_,i)=>new T.Vector3(0,.86*sin(i*PI/16),1.66*cos(i*PI/16))),.096)
   put(lintel,x,3.28,z,1,1,1,ivory)
   put(lintel,x-s*.078,3.34,z,1,1,1,brass)
   box(x,4.31,z,.59,.32,3.3,ivory)
  }
 }
}
export const customCeiling=[0,1,2,3,5,6,8,9,11,12,13,14,15,16,17]
export function vault(id:number,k:Kit){
 const {box,put,rod,ring}=k
 if(id===0||id===1)return arcade(k,id===1)
 if(id===13||id===16)return rotunda(k,id===13)
 if([2,5,11,17,4,7,10].includes(id))return
 const beam=id===17?0xe5e3ca:id===9?0x23416e:id===14?0xb77477:id===12?0x735135:ink
 const ceiling=id>=9?4.69:4.605
 const lining=[0,0,0,0x5e223e,0,0xaf7b4b,0x547968,0,0x564032,0x162858,0,0,0xc7a96b,0,0xe8b09e,0x517773,0,0x76aeaf][id]
 box(0,ceiling-.038,0,15.42,.072,13.48,lining)
 if(id===9){
  const rand=random(23)
  for(let j=0;j<72;j++){
   const x=rand()*14-7,z=rand()*12-6
   put(orb,x,4.59,z,.024,.023,.024,0xffdfaa,0,0,0,k.lit)
  }
  for(let i=1;i<5;i++)ring(0,4.55,0,i,i,gold,0,PI/2)
 }
 if(id===3||id===14||id===17){
  for(const s of [-1,1])for(const t of [-1,1]){
   const x=4.75*s,z=3.7*t
   for(const r of [1.46,1.59])ring(x,ceiling-.129,z,r,r,id===17?teal:gold,0,PI/2)
   for(let j=0;j<12;j++){
    const a=j*PI/6
    rod([x,ceiling-.1,z],[x+cos(a)*1.49,ceiling-.1,z+sin(a)*1.49],.022,brass)
   }
  }
 }else{
  const rows=id===8?6:4
  for(let j=-rows;j<=rows;j++){
   const x=j*7.55/rows
   box(x,ceiling-.18,0,.18,.29,13.61,beam)
   box(x,ceiling-.33,0,.097,.022,13.62,brass)
  }
  for(let j=-3;j<=3;j++)box(0,ceiling-.175,j*2.2,15.56,.19,.17,beam)
 }
}
