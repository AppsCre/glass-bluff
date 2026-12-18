import * as T from 'three'
import {GLTFLoader} from 'three/examples/jsm/loaders/GLTFLoader.js'
import center from './glass/center.glb?inline'
import one from './glass/slot1.glb?inline'
import two from './glass/slot2.glb?inline'
import three from './glass/slot3.glb?inline'
import cradle from './glass/Cradle.glb?inline'
import {CENTER_PIECE,SLOT_PIECES} from './mirror-shape'

export const shapes=[CENTER_PIECE,...SLOT_PIECES]
const loader=new GLTFLoader()
const masters=await Promise.all([center,one,two,three,cradle].map(async url=>(await loader.loadAsync(url)).scene))
const rx=.12375,ry=.16875
const outlines=shapes.map(piece=>piece.points.map(([u,v])=>new T.Vector3(u*rx,v*ry,0)))
export const pivots=outlines.map(pts=>new T.Box3().setFromPoints(pts).getCenter(new T.Vector3()))
// All pieces share one baked window, including when reassembled in hand.
// Moving the UVs gently costs no render target, transparency or scene sampling.
const windowMap=(masters[0].getObjectByName('center_Face') as T.Mesh<T.BufferGeometry,T.MeshStandardMaterial>).material.map
const face=new T.MeshBasicMaterial({map:windowMap,color:windowMap?0xffffff:0xdce9f0})
face.color.multiplyScalar(1.4)
const bevel=new T.MeshBasicMaterial({color:new T.Color(1.65,2.06,2.24),side:T.DoubleSide})
const edge=new T.MeshStandardMaterial({color:0x618591,roughness:.26,metalness:.45,emissive:0x1e343e,side:T.DoubleSide})
for(const [i,piece] of shapes.entries()){
 const group=masters[i]
 for(const [suffix,mat] of [['Face',face],['Bevel',bevel],['Edge',edge]] as const){
  const m=group.getObjectByName(piece.id+'_'+suffix) as T.Mesh
  m.material=mat
 }
}
export function sweep(t:number){
 if(windowMap)windowMap.offset.x=.045*Math.sin(t*.86)
}
export function model(i:number){return masters[i].clone()}

// Keep the gameplay cue local and independent of the glass surface.
function mask(star:boolean){
 const n=96,data=new Uint8Array(n*n*4)
 for(let j=0;j<n*n;j++){
  const x=(j%n+.5)*2/n-1,y=(Math.floor(j/n)+.5)*2/n-1
  const r=Math.hypot(x,y)
  const a=star?Math.exp(-r*6)+Math.exp(-Math.abs(x*y)*220)*Math.max(0,1-r)**2:
   .33*Math.max(0,1-r*r)**3+.46*Math.exp(-((r-.59)**2)*220)
  data.set([255,255,255,Math.round(255*Math.min(1,a))],4*j)
 }
 const t=new T.DataTexture(data,n,n)
 t.magFilter=t.minFilter=T.LinearFilter;t.needsUpdate=true
 return t
}
const shine=new T.SpriteMaterial({map:mask(true),transparent:true,depthTest:true,depthWrite:false,blending:T.AdditiveBlending,color:new T.Color(3,2.55,1.6)})
const pool=new T.MeshBasicMaterial({map:mask(false),transparent:true,depthTest:true,depthWrite:false,blending:T.AdditiveBlending,color:0xffcf80})
const contact=new T.PlaneGeometry(1,1).rotateX(-Math.PI/2)
export type Flight={index:number,position:T.Vector3,rotation:T.Quaternion}
const tilts=[.07,-.26,.42,-.24]
const rest=new T.Vector3(),q=new T.Quaternion(),up=new T.Vector3(0,1,0)
export function onFloor(index:number,drop:boolean){
 const group=new T.Group(),piece=new T.Group(),pane=model(index)
 const center=index===0
 const pivot=pivots[index]
 pane.position.copy(pivot).negate()
 piece.add(pane)
 const lean=new T.Quaternion().setFromEuler(new T.Euler(drop?-.98:-.27,0,tilts[index]))
 const pts=outlines[index].map(p=>p.clone().sub(pivot).applyQuaternion(lean))
 const bounds=new T.Box3().setFromPoints(pts)
 const size=bounds.getSize(new T.Vector3())
 const scale=(drop ? .59 : center ? .78 : .72)/Math.max(size.x,size.y,size.z)
 const height=(drop ? .024 : .097)-bounds.min.y*scale
 const high=pts.reduce((i,v,j)=>v.y>pts[i].y?j:i,0)
 const star=new T.Sprite(shine)
 star.position.copy(outlines[index][high]);star.position.z=.002
 pane.add(star)
 const foot=new T.Mesh(contact,pool)
 foot.position.y=.015
 group.add(piece,foot)
 if(!drop){
  const stand=model(4)
  stand.scale.setScalar(center?3.55:3.18)
  group.add(stand)
 }
 group.traverse(o=>o.layers.mask=13)
 const orient=new T.Quaternion()
 function place(x:number,y:number,z:number,eye:T.Vector3,time:number,flight?:Flight,f=1){
  group.position.set(x,y,z)
  const bearing=Math.atan2(eye.x-x,eye.z-z)
  orient.setFromAxisAngle(up,bearing)
  // Rotate the pane toward the player. The floor casting stays put.
  q.copy(orient).multiply(lean)
  rest.set(0,height,0)
  if(flight&&f<1){
   const k=f*f*(3-2*f)
   rest.copy(flight.position).sub(group.position).multiplyScalar(1-f)
   rest.y+=height*f+Math.sin(Math.PI*f)*.62
   piece.quaternion.slerpQuaternions(flight.rotation,q,k)
   piece.scale.setScalar(1+(scale-1)*k)
  }else{
   piece.quaternion.copy(q)
   piece.scale.setScalar(scale)
  }
  piece.position.copy(rest)
  const pulse=.5+.5*Math.sin(time*3.2+index)
  star.visible=foot.visible=f>=1
  star.scale.setScalar(((center ? .29 : .17)+.11*pulse**5)/scale)
  foot.scale.setScalar((drop ? .79 : center ? 1.19 : 1.04)+.026*pulse)
 }
 return {group,place}
}
