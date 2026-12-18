import * as T from 'three'
import {model,shapes,pivots} from '../house/mirror-kit'

const backing=new T.MeshBasicMaterial({color:0x211b23,side:T.DoubleSide})
const grip=new T.Vector3(-.07,.085,-.028)
const tilt=new T.Quaternion().setFromEuler(new T.Euler(.39,Math.PI-.38,-.18))
// The convex brass back peaks 2.5 mm beyond GlassOrigin.
const seat=new T.Vector3(0,0,.00375)
export function shardGlass(root:T.Group){
 const origin=root.getObjectByName('GlassOrigin')!
 const hand=root.getObjectByName('HandR')!
 const plate=root.getObjectByName('GlassOrigin_PlayableSilver') as T.Mesh
 const full=plate.material
 const restingZ=plate.position.z
 const panes=shapes.map((shape,i)=>{
  const pane=model(i)
  const surface=pane.getObjectByName(shape.id+'_Face') as T.Mesh
  surface.name='mirror_'+shape.id
  pane.name='fitted_'+i
  pane.position.copy(seat)
  origin.add(pane)
  return pane
 })
 const dest=new T.Vector3(),delta=new T.Vector3(),turn=new T.Quaternion(),goal=new T.Quaternion()
 function display(race=false,center=false,count=0,holding=false,starter=false,fit=0){
  plate.material=race?backing:full
  plate.position.z=restingZ+(race ? .0021 : 0)
  // The game accepts any outer piece. The hand previews the next open
  // socket. The model only changes parent when the server changes state.
  const loose=race&&holding?(starter?0:count+1):-1
  panes.forEach((pane,i)=>{
   pane.visible=i===loose||(race&&center&&i<=count)
   if(i!==loose){
    if(pane.parent!==origin){
     origin.add(pane)
     pane.name='fitted_'+i
     pane.position.copy(seat)
     pane.quaternion.identity()
    }
    return
   }
   if(pane.parent!==hand){hand.add(pane);pane.name='carried_shard'}
   pane.quaternion.copy(tilt)
   pane.position.copy(grip).sub(delta.copy(pivots[i]).applyQuaternion(tilt))
   if(fit>0){
    const ease=T.MathUtils.smoothstep(fit,0,.95)
    hand.getWorldQuaternion(turn).invert()
    origin.getWorldQuaternion(goal)
    pane.quaternion.slerp(turn.multiply(goal),ease)
    dest.copy(seat).add(pivots[i])
    dest.z+=.075*Math.sin(ease*Math.PI)
    hand.worldToLocal(origin.localToWorld(dest))
    pane.position.lerpVectors(grip,dest,ease).sub(delta.copy(pivots[i]).applyQuaternion(pane.quaternion))
   }
  })
 }
 display()
 return {display,dispose:()=>{}}
}
