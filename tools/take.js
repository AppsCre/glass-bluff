import * as T from 'three'
import {GLTFLoader} from 'three/examples/jsm/loaders/GLTFLoader.js'
import baseURL from '../apps/client/src/cast/Pear.glb?inline'
import {template,prepareWardrobe} from '../apps/client/src/cast/wardrobe'
const loaded=await new GLTFLoader().loadAsync(baseURL)
await prepareWardrobe(loaded.scene)
const renderer=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true})
renderer.setSize(1800,720);renderer.shadowMap.enabled=true
const scene=new T.Scene(),camera=new T.OrthographicCamera(-2.7,2.7,1.08,-1.08,.01,20)
scene.background=new T.Color(0x183036)
camera.position.set(0,1.5,6);camera.lookAt(0,.852,0)
const key=new T.DirectionalLight(0xffe3c7,2.2),rim=new T.DirectionalLight(0xcfe6ff,2.45)
key.position.set(-2,4,4);rim.position.set(2,3,-3)
key.castShadow=true;key.shadow.normalBias=.002
key.shadow.mapSize.set(2048,1536)
scene.add(key,rim,new T.HemisphereLight(0xfff7e5,0xe8aa86,1.45))
const floor=new T.Mesh(new T.PlaneGeometry(40,40),new T.MeshStandardMaterial({color:0x1b3032}))
floor.rotation.x=-Math.PI/2;floor.receiveShadow=true;scene.add(floor)
const tests=[]
for(const [i,id] of ['plum.v1','cobalt.v1','amber.v1'].entries()){
 const panel=new T.Group(),root=template(loaded.scene,id).clone(true)
 if(i&&!root.userData.recipe)throw Error('Fallback '+id)
 panel.rotation.y=.32;panel.position.x=(i-1)*1.8-.29
 panel.add(root);scene.add(panel)
 function wood(w,h,d,y){
  const m=new T.Mesh(new T.BoxGeometry(w,h,d),new T.MeshStandardMaterial({color:0x502a24}));m.position.set(1.09,y,.133);panel.add(m)
 }
 wood(.46,.04,.415,.8183417);wood(.08,.79834,.08,.39917)
 const mixer=new T.AnimationMixer(root)
 const action=mixer.clipAction(loaded.animations[0]);action.setLoop(T.LoopOnce,1);action.clampWhenFinished=true;action.play()
 const at=n=>root.getObjectByName(n)
 let shared=0
 for(const n of ['Chest_Velvet','ThighL','ThighR','HandL','HandR','Thumb','Grip']){
  at(n).traverse(o=>{
   if(!o.isMesh)return
   if(o.geometry!==loaded.scene.getObjectByName(o.name).geometry)throw Error('Different mesh '+o.name)
   shared++
  })
 }
 root.traverse(o=>{if(o.isMesh){o.castShadow=true;o.receiveShadow=true}})
 const point=n=>panel.worldToLocal(at(n).getWorldPosition(new T.Vector3()))
 tests.push({mixer,root,point,at,shared,id})
}
export function frame(n){
 for(const t of tests)t.mixer.setTime(n/24)
 renderer.render(scene,camera)
 return {data:renderer.domElement.toDataURL('image/jpeg',.94).split(',')[1],poses:tests.map(({at,point,id,shared})=>({
  id,shared,grip:point('Grip').toArray(),glass:point('GlassOrigin').toArray(),relative:at('Grip').position.toArray(),orientation:at('Grip').quaternion.toArray(),
  thumb:point('Thumb').toArray(),elbow:point('ElbowL').toArray(),shoes:[...point('FootR').toArray(),...point('FootL').toArray()]
 }))}
}
