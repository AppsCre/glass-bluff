import * as T from 'three'
import {CENTER_PIECE,SLOT_PIECES} from '../house/mirror-shape'

// The porcelain socket faces +Z. Use the HUD partition in its own oval,
// without scaling the grip, changing its normal or changing the catch cone.
const backing=new T.MeshBasicMaterial({color:0x211b23,side:T.DoubleSide})
const silver=new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide})
const edge=new T.LineBasicMaterial({color:0xeaffff})
const loose=new T.OctahedronGeometry(.096).scale(.66,1.3,.24)
const surfaces=[CENTER_PIECE,...SLOT_PIECES].map(piece=>{
 const g=new T.BufferGeometry(),v=[],uv=[],colors=[]
 for(const [x,y] of piece.points){
  v.push(x*.12375,y*.16875,.00115)
  uv.push(.5-x*.5,.5+y*.5)
  const k=.58+.25*y-.16*x
  colors.push(k*.72,k*.96,k+.15)
 }
 g.setAttribute('position',new T.Float32BufferAttribute(v,3))
 g.setAttribute('color',new T.Float32BufferAttribute(colors,3))
 g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
 g.setIndex(piece.triangles.flat())
 const pane=new T.Mesh(g,silver)
 pane.name='mirror_'+piece.id
 const rim=new T.LineLoop(new T.BufferGeometry().setAttribute('position',g.getAttribute('position')),edge)
 rim.position.z=.0004
 pane.add(rim)
 return pane
})
export function shardGlass(root:T.Group){
 const origin=root.getObjectByName('GlassOrigin')!
 const plate=root.getObjectByName('GlassOrigin_PlayableSilver') as T.Mesh
 const full=plate.material
 const panes=surfaces.map(m=>m.clone())
 origin.add(...panes)
 const carried=new T.Mesh(loose,new T.MeshStandardMaterial({metalness:.36,roughness:.2}))
 carried.name='carried_shard'
 carried.rotation.set(.35,.25,-.28)
 root.getObjectByName('HandR')!.add(carried)
 const start=new T.Vector3(0,-.055,.07)
 function display(race=false,center=false,count=0,holding=false,starter=false,fit=0){
  plate.material=race?backing:full
  panes.forEach((m,i)=>{m.visible=race&&center&&i<=count})
  carried.visible=race&&holding
  if(carried.visible){
   carried.position.copy(start)
   carried.material.emissive.setHex(starter?0xe6b555:0x4cc4d4)
   carried.material.emissiveIntensity=.6+fit
   if(fit>0){
    const dest=origin.localToWorld(new T.Vector3(0,0,.035))
    carried.position.lerp(carried.parent!.worldToLocal(dest),fit*fit*(3-2*fit))
   }
  }
 }
 display()
 return {display,dispose:()=>carried.material.dispose()}
}
