import * as T from 'three'
import {porcelain,ready} from '../cast/pear'
import type {Look} from '../../../../packages/manor/recipe'

// A small floating figurine beside any dialog with the guest picker. It pops up from under the
// dialog's edge, bobs and sways, and swaps with a little pop when the choice changes.
// One tiny renderer, drawn only while shown.
let box:HTMLDivElement|null=null,gl:T.WebGLRenderer|null=null,frame=0,current:Look|null=null
let actor:ReturnType<typeof porcelain>,anchor:HTMLElement|null=null
const scene=new T.Scene(),cam=new T.PerspectiveCamera(26,240/280,.1,20)
cam.position.set(0,1.05,5.6);cam.lookAt(0,.84,0)
const key=new T.DirectionalLight(0xffe3c2,2.2);key.position.set(-2.5,4,4)
const rim=new T.DirectionalLight(0x9fe8e0,1.1);rim.position.set(3,2.5,-3)
scene.add(key,rim,new T.HemisphereLight(0xfff4ee,0x6b4a30,1.5))
const pivot=new T.Group();scene.add(pivot)

function mount(){
 if(box)return box
 box=document.createElement('div')
 box.className='guest-preview'
 box.setAttribute('popover','manual');box.setAttribute('aria-hidden','true')
 const c=document.createElement('canvas');c.width=480;c.height=560
 box.append(c);document.body.append(box)
 gl=new T.WebGLRenderer({canvas:c,alpha:true,antialias:true})
 gl.setPixelRatio(1);gl.setSize(480,560,false);gl.outputColorSpace=T.SRGBColorSpace
 return box
}
function place(){
 if(!box||!anchor)return
 const r=anchor.getBoundingClientRect()
 const right=r.right+8+240<innerWidth
 box.style.left=(right?r.right-36:r.left-204)+'px'
 box.style.top=Math.max(8,r.bottom-300)+'px'
 box.classList.toggle('left',!right)
}
function loop(t:number){
 frame=requestAnimationFrame(loop)
 place()
 const s=t/1000
 pivot.position.y=.04*Math.sin(s*1.6)
 pivot.rotation.y=.42*Math.sin(s*.55)+.15
 actor?.update(Math.PI/2,0,0,s,1/60)
 gl!.render(scene,cam)
}
export async function showGuest(dialog:HTMLElement,look:Look){
 anchor=dialog
 const el=mount()
 await ready
 if(!anchor)return
 if(look!==current){
  if(actor)pivot.remove(actor.root)
  actor=porcelain(look);current=look
  if(actor)pivot.add(actor.root)
  el.classList.remove('pop');void el.offsetWidth;el.classList.add('pop')
 }
 if(!el.matches(':popover-open'))try{el.showPopover()}catch{}
 if(!frame)frame=requestAnimationFrame(loop)
}
export function hideGuest(){
 anchor=null
 if(frame)cancelAnimationFrame(frame);frame=0
 if(box?.matches(':popover-open'))try{box.hidePopover()}catch{}
}
