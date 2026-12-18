import * as T from 'three'
import {GLTFLoader} from 'three/examples/jsm/loaders/GLTFLoader.js'
import cobalt from '../cast/Cobalt.glb?inline'
import {pieces,roomId,walls} from '../../../../packages/manor/plan'
import legacy from './legacy.webp?inline'

// Small details that are seen, never explained.
// A blue-and-white lidded teacup on the kitchen table, shaped suspiciously like Cobalt's head.
export function curios(scene:T.Scene){
 const table=pieces.find(p=>p.kind==='table'&&roomId(p.x,p.y,p.z)===2)
 if(!table)return
 new GLTFLoader().loadAsync(cobalt).then(kit=>{
  const head=kit.scene.children.find(n=>n.userData.slot==='head')
  if(!(head instanceof T.Mesh))return
  const geo=head.geometry.clone()
  geo.computeBoundingBox()
  const size=new T.Vector3();geo.boundingBox!.getSize(size)
  geo.center()
  const cup=new T.Mesh(geo,head.material)
  const s=.13/size.y
  cup.scale.setScalar(s)
  cup.position.set(table.x+.42,table.y+table.h+size.y*s/2,table.z+.18)
  cup.rotation.y=2.4
  cup.castShadow=true
  scene.add(cup)
 }).catch(()=>{})
}

// The manor's tradition: an oil of three guests toasting a restored mirror, on the Entrance Hall
// wall left of the grand stair, over a brass plate: LAST WINNER · name. One name per house.
let plateText:((name:string)=>void)|null=null
let shown:string|null=null
export function winnerPlate(scene:T.Scene){
 const wall=walls.find(b=>b.y<1&&b.w>2&&b.d<.6&&Math.abs(b.z+b.d/2-7.15)<.2&&b.x+b.w/2<-3&&b.x-b.w/2>-8.5)
 if(!wall)return
 const g=new T.Group()
 // Clear of the wall sconce beside the stair arch, short of the corner.
 g.position.set(wall.x-wall.w/2+1.25,0,wall.z+wall.d/2+.04)
 g.scale.setScalar(.87)
 scene.add(g)
 const gilt=new T.MeshStandardMaterial({color:0xc9a04a,metalness:.9,roughness:.3})
 const oak=new T.MeshStandardMaterial({color:0x3a2214,roughness:.7})
 const box=(w:number,h:number,d:number,m:T.Material,x:number,y:number,z:number)=>{const o=new T.Mesh(new T.BoxGeometry(w,h,d),m);o.position.set(x,y,z);g.add(o);return o}
 const cy=2.9,size=1.68
 box(1.96,1.96,.06,oak,0,cy,.03)
 for(const s of [-1,1]){box(.07,1.82,.09,gilt,s*.875,cy,.06);box(1.82,.07,.09,gilt,0,cy+s*.875,.06)}
 const art=new T.TextureLoader().load(legacy);art.colorSpace=T.SRGBColorSpace;art.anisotropy=4
 const canvas=new T.Mesh(new T.PlaneGeometry(size,size),new T.MeshStandardMaterial({map:art,roughness:.75}))
 canvas.position.set(0,cy,.065);g.add(canvas)
 const c=document.createElement('canvas');c.width=512;c.height=96
 const tex=new T.CanvasTexture(c);tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=4
 box(.9,.17,.03,gilt,0,cy-1.15,.03)
 const face=new T.Mesh(new T.PlaneGeometry(.84,.1575),new T.MeshStandardMaterial({map:tex,emissiveMap:tex,emissive:0x5a4520,transparent:true,roughness:.5}))
 face.position.set(0,cy-1.15,.047);g.add(face)
 plateText=name=>{
  const x=c.getContext('2d')!
  x.clearRect(0,0,c.width,c.height)
  x.fillStyle='#3a2410';x.textAlign='center';x.textBaseline='middle'
  x.font='600 30px Cinzel, serif'
  x.fillText(name?'LAST WINNER · '+name.toUpperCase():'LAST WINNER',256,49,488)
  tex.needsUpdate=true
 }
 plateText('')
}
export function setWinnerPlate(name:string){
 if(!plateText||name===shown)return
 shown=name;plateText(name)
}
