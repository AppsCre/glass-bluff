import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {floorTexture,foil,marquetry,glow,paint,random} from './materials'
import config from '../../../production/baseline.json'

const tau=2*Math.PI
export function buildSalon(scene:T.Scene){
 const gold=0xca8844,bright=0xffd990,edge=0x603c28,walnut=0x4b231f,black=0x102128,teal=0x163e40,rand=random(19)
 const solids:T.BufferGeometry[]=[],shiny:T.BufferGeometry[]=[]
 function add(g:T.BufferGeometry,x:number,y:number,h:number,col:number,metal:boolean){
  const shape=g.index?g.toNonIndexed():g
  shape.translate(x,h,y)
  const c=new T.Color(col),values=new Float32Array(shape.attributes.position.count*3)
  for(let j=0;j<values.length;j+=3)c.toArray(values,j)
  shape.setAttribute('color',new T.BufferAttribute(values,3))
  ;(metal?shiny:solids).push(shape)
 }
 function box(x:number,y:number,h:number,w:number,d:number,t:number,col:number,angle=0){
  add(new T.BoxGeometry(w,t,d).rotateY(angle),x,y,h,col,col===gold||col===bright)
 }
 function button(x:number,y:number,h:number,r:number,col:number,t=.07,n=12){
  add(new T.CylinderGeometry(r*.83,r,t,n),x,y,h,col,col===gold||col===bright)
 }
 function orb(x:number,y:number,h:number,r:number,col:number,sy=1){
  add(new T.SphereGeometry(r,10,6).scale(1,sy,1),x,y,h,col,col===gold||col===bright)
 }
 function plane(texture:T.Texture,x:number,y:number,h:number,w:number,d:number,angle=0){
  const obj=new T.Mesh(new T.PlaneGeometry(w,d).rotateX(-Math.PI/2).rotateY(angle),new T.MeshBasicMaterial({map:texture}))
  obj.position.set(x,h,y);scene.add(obj);return obj
 }
 plane(floorTexture(),10,6,0,20,12)
 // Inlaid cabinet lids. The chamfer and bevel stay inside the board rectangle.
 const small=marquetry(false)
 for(const [x0,y0,x1,y1] of Object.values(config.room.solids)){
  const x=(x0+x1)/2,y=(y0+y1)/2,w=x1-x0,d=y1-y0,big=w>2
  for(const [h,i,t,col] of [[.045,0,.09,edge],[.1,.015,.045,gold],[.21,.08,.2,walnut],[.318,0,.034,bright],[.36,.025,.055,edge],[.393,.05,.02,gold]]){
   box(x,y,h,w-i,d-i,t,col)
  }
  for(let i=.15;i<w-.06;i+=.15)box(x0+i,y1-.019,.206,.032,.047,.18,0x8c4f2b)
  plane(big?marquetry():small,x,y,.408,w-.12,d-.12)
  for(const a of [-1,1])for(const b of [-1,1]){
   const u=x+a*(w/2-.12),v=y+b*(d/2-.12)
   button(u,v,.42,.105,gold);button(u,v,.465,.067,teal);orb(u,v,.49,.04,bright)
  }
 }
 // Walnut wainscot, columns and a pair of recesses outside the walkable edge.
 for(const x of [-.41,20.41]){
  const sign=x>0?1:-1
  box(x,6,.01,.76,12.7,.55,walnut)
  box(x,6,.31,.8,12.7,.06,gold)
  for(let j=0;j<24;j++)box(x,.25+.5*j,.37,.62,.47,.09,j%2?edge:walnut)
  for(const a of [-1,1])box(x+a*.32,6,.42,.045,12.5,.05,bright)
  box(x+sign*2.3,6,-.12,4,18,.3,black)
  for(let j=0;j<8;j++){
   box(x+sign*1.5,1.8*j,.13,2.1,1.68,.18,0x23191b)
   box(x+sign*1.44,1.8*j,.26,1.72,1.47,.15,0x11272a)
   for(let k=0;k<3;k++)box(x+sign*(1.05+k*.44),1.8*j,.35,.03,1.38,.05,edge)
  }
  for(let j=0;j<6;j++)box(x+sign*(2.45+j*.7),6,.19,.1,16,.4,edge)
 }
 for(const y of [-.38,12.36]){
  const north=y<0
  box(10,y,.01,21.2,.7,.4,walnut)
  for(let i=0;i<42;i++){
   box(i*.5-.25,y,.22,.487,.63,.14,i%2?edge:walnut)
   const x=i*.5-.25
   box(x,y,.305,.363,.435,.036,edge)
   box(x,y,.334,.24,.24,.02,gold,Math.PI/4)
   box(x,y,.347,.18,.18,.022,walnut,Math.PI/4)
   button(x,y,.365,.051,bright)
  }
  for(const a of [-1,1])box(10,y+a*.3,.28,21.44,.05,.07,gold)
  if(!north)for(let k=0;k<5;k++)box(10,12.1+k*.14,.04,3.25,.122,.15,k%2?walnut:edge)
 }
 const glass=foil()
 function pane(x:number,y:number,length:number,rot:number){
  const cs=Math.cos(rot),sn=Math.sin(rot)
  const bar=(u:number,v:number,h:number,w:number,d:number,t:number,col:number)=>box(x+u*cs+v*sn,y-u*sn+v*cs,h,w,d,t,col,rot)
  for(const [h,w,t,c] of [[.39,.88,.10,black],[.46,.78,.06,gold],[.5,.65,.06,black],[.54,.55,.025,bright]]){
   bar(0,0,h,length+.22,w,t,c)
  }
  plane(glass,x,y,.56,length,.48,rot)
  for(const k of [-1,1]){
   for(let i=0;i<3;i++)bar(k*(length/2+.12+i*.085),0,.52-i*.018,.078,.89-i*.11,.125,gold)
   for(const [u,v] of [[length/2+.12,0],[length/2-.14,.34],[length/2-.14,-.34]]){
    const a=x+k*u*cs+v*sn,b=y-k*u*sn+v*cs
    button(a,b,.61,.115,bright,.08,4);button(a,b,.67,.067,teal,.055,4)
   }
  }
 }
 pane(10,-.2,6,0);pane(-.33,6,4,Math.PI/2);pane(20.33,6,4,Math.PI/2)
 // Brass lamp bases with warm opal glass. Soft additive pools are independent of geometry.
 const lightMap=paint(128,128,c=>{c.fillStyle='#000';c.fillRect(0,0,128,128);glow(c,64,64,64,'#f2812680');glow(c,64,64,30,'#ffad3bd2');glow(c,64,64,15,'#fff599')})
 function lamp(x:number,y:number){
  button(x,y,.32,.42,black,.22,8);button(x,y,.47,.38,gold,.10,8);button(x,y,.57,.28,edge,.16,8)
  button(x,y,.7,.24,bright,.10,8);orb(x,y,.89,.225,0xffdd8a,1.3);orb(x,y,1.08,.105,bright)
  for(let i=0;i<8;i++){
   const a=i*Math.PI/4
   add(new T.SphereGeometry(.09,7,5).scale(.68,1.68,1.15).rotateX(.52).rotateY(a),x+Math.sin(a)*.255,y+Math.cos(a)*.255,.806,gold,true)
  }
  const lamp=new T.Sprite(new T.SpriteMaterial({map:lightMap,blending:T.AdditiveBlending,transparent:true,depthWrite:false,depthTest:false}))
  lamp.scale.setScalar(2.95);lamp.position.set(x,1,y);lamp.renderOrder=4;scene.add(lamp)
 }
 for(const x of [-.45,20.45])for(const y of [2,10])lamp(x,y)
 for(const x of [3.9,16.1])lamp(x,-.26)
 for(const x of [-.75,20.75])for(const y of [.27,3.28,8.94,11.91]){
  button(x,y,.44,.55,edge,.24);button(x,y,.52,.48,gold,.1)
  for(let i=0;i<23;i++){
   const a=i*2.4,d=rand()*.48+.25
    const g=new T.SphereGeometry(.16,6,4).scale(.72,.37,2.18).rotateX(.41+rand()*.62).rotateY(a)
   add(g,x+Math.sin(a)*d*.72,y+Math.cos(a)*d,.63+rand()*.29,[0x245948,0x356655,0x166152,0x629070][i%4],false)
  }
 }
 // Scalloped curtains well beyond the two returns.
 for(const k of [-1,1]) for(let i=0;i<8;i++){
  const x=10+k*(11.7+i*.22)
  box(x,6,.55,.32,15,.12,i%2?0x541d25:0x71292a)
  for(const y of [1,11])box(x,y,.65,.27,.12,.12,gold,k*(y<6?1:-1)*.3)
 }
 for(const [geos,metal] of [[solids,false],[shiny,true]] as const){
  const mat=new T.MeshStandardMaterial({vertexColors:true,roughness:metal?.35:.76,metalness:metal?.39:.06})
  const joined=mergeGeometries(geos)
  const m=new T.Mesh(joined,mat);scene.add(m)
  for(const g of geos)g.dispose()
 }
 const hemi=new T.HemisphereLight(0xfff2d5,0xa59499,1.8);scene.add(hemi)
 const key=new T.DirectionalLight(0xffe1bc,2);key.position.set(-6,10,1);scene.add(key)
 const rim=new T.DirectionalLight(0xa0fcff,1.15);rim.position.set(0,3,-8);scene.add(rim)
}

