import * as T from 'three'
import type {Seat,XY,Body,Route} from '../../../production/contracts'

// Only a validated route can request a portrait. The lens looks down its final
// physical leg, sharing the live rig and its actual pose with the main camera.
export class Reflections {
 private lens=new T.OrthographicCamera(-.62,.62,.62,-.62,.01,18)
 private screen=new T.OrthographicCamera(0,1,1,0,0,4)
 private sheet=new T.Scene()
 private tiles=new Map<string,{target:T.WebGLRenderTarget,dir:number,at:number,open:number}>()
 private discs:T.Mesh<T.CircleGeometry,T.MeshBasicMaterial>[]=[]
 private num=0
 private geo=new T.CircleGeometry(1,48)
 private clock=0
 private painted=new Set<string>()
 constructor(private gl:T.WebGLRenderer, private world:T.Scene, rigs:T.Group[]){
  const uv=this.geo.attributes.uv
  for(let j=0;j<uv.count;j++)uv.setX(j,1-uv.getX(j))
  rigs.forEach((root,i)=>root.traverse(obj=>obj.layers.enable(i+1)))
  const fill=new T.HemisphereLight(0xfff7db,0xcaab87,2.1)
  fill.layers.set(1);fill.layers.enable(2);world.add(fill)
  const rim=new T.DirectionalLight(0xfff2dd,1.8)
  rim.layers.set(1);rim.layers.enable(2);rim.position.set(2,6,-2);world.add(rim)
 }
 begin(w:number,h:number,dt:number){
  this.screen.right=w;this.screen.top=h;this.screen.position.z=2;this.screen.updateProjectionMatrix()
  this.clock+=dt
  this.painted.clear();this.num=0
 }
 place(seat:Seat,body:Body,eye:XY,route:Route,x:number,y:number,r:number){
  const key=seat+route
  let tile=this.tiles.get(key)
  if(!tile){
   tile={target:new T.WebGLRenderTarget(96,96),dir:0,at:-100,open:0}
   this.tiles.set(key,tile)
  }
  const [a,b]=body.p,dir=Math.atan2(eye[1]-b,eye[0]-a)
  // Leave the angle and eligibility exact every frame. Limit idle texture refresh.
  if(!this.painted.has(key)&&(this.clock-tile.at>.067||tile.open!==body.open||Math.abs(tile.dir-(dir-body.facing))>.045)){
   const cam=this.lens
   cam.layers.set(seat+1)
   cam.position.set(a+Math.cos(dir)*3,2.37,b+Math.sin(dir)*3)
   cam.lookAt(a,1.06,b)
   this.gl.setRenderTarget(tile.target)
   this.gl.render(this.world,cam)
   this.gl.setRenderTarget(null)
   tile.at=this.clock;tile.dir=dir-body.facing;tile.open=body.open
   this.painted.add(key)
  }
  let disc=this.discs[this.num]
  if(!disc){
   disc=new T.Mesh(this.geo,new T.MeshBasicMaterial({map:tile.target.texture,depthTest:false,depthWrite:false}))
   this.discs.push(disc);this.sheet.add(disc)
  }
  disc.visible=true;disc.renderOrder=this.num++
  disc.material.map=tile.target.texture
  disc.position.set(x,this.screen.top-y,0);disc.scale.setScalar(r)
 }
 finish(){
  if(!this.num)return
  for(let i=this.num;i<this.discs.length;i++)this.discs[i].visible=false
  this.gl.autoClear=false
  this.gl.render(this.sheet,this.screen)
  this.gl.autoClear=true
 }
 refresh(){for(const tile of this.tiles.values())tile.at=-100}
}
