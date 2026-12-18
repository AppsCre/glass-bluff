import * as T from 'three'
import {GLTFLoader} from 'three/examples/jsm/loaders/GLTFLoader.js'
import amber from './Amber.glb?inline'
import cobalt from './Cobalt.glb?inline'
import {recipe,type Look} from '../../../../packages/manor/recipe'

const kits:Partial<Record<Look,string>>={'cobalt.v1':cobalt,'amber.v1':amber}
const mounts:Record<string,RegExp>={head:/^Pear$/,collar:/^Chest$/,coat:/^(Chest|Arm[LR]|Elbow[LR])$/}
const cache=new Map<Look,T.Group>()

// Detach only wardrobe surfaces. Chest_Velvet is Plum's original torso shell.
// A kit contains joint-local surfaces, with no duplicated rig, prop or legs.
export function dress(base:T.Group,kit:T.Group,style:Look){
 const actor=base.clone(true)
 const slots=new Set<string>()
 const swap:T.Mesh[]=[]
 actor.traverse(o=>{
  if(o instanceof T.Mesh&&o.name!=='Chest_Velvet'&&/^(Pear|Chest|Arm[LR]|Elbow[LR])_/.test(o.name))swap.push(o)
 })
 const coat=kit.children.find(n=>n.userData.joint==='ArmL')
 if(!(coat instanceof T.Mesh))throw Error('No sleeve on '+style)
 for(const part of kit.children){
  const {joint,slot}=part.userData
  if(!(part instanceof T.Mesh)||!mounts[slot]?.test(joint)||!actor.getObjectByName(joint))throw Error('Unknown garment mount')
  slots.add(slot)
 }
 if(slots.size!==3)throw Error('Incomplete outfit')
 for(const node of swap)node.removeFromParent()
 const shell=actor.getObjectByName('Chest_Velvet') as T.Mesh
 shell.material=coat.material
 if(style==='amber.v1'){
  const hands=new T.MeshStandardMaterial({name:'Burnished',color:0xc76b3f,roughness:.24})
  for(const key of ['HandL_Slip','HandR_Slip','Thumb_Slip']) (actor.getObjectByName(key) as T.Mesh).material=hands
 }
 for(const part of kit.children)actor.getObjectByName(part.userData.joint)!.add(part.clone())
 actor.userData.recipe=recipe(style)
 return actor
}
export async function prepareWardrobe(base:T.Group){
 await Promise.all(Object.entries(kits).map(async ([id,url])=>{
  try{
   const key=id as Look
   const kit=await new GLTFLoader().loadAsync(url)
   cache.set(key,dress(base,kit.scene,key))
  }catch(e){console.warn('Plum fallback for '+id,e)}
 }))
}
export function template(base:T.Group,key:Look){return cache.get(key)??base}
