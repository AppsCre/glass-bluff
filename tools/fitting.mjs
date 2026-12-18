// Sample production transforms and the real triangle buffers for offline BVH checks.
import {createServer} from 'vite'
import {createRequire} from 'node:module'
import {writeFileSync,mkdtempSync} from 'node:fs'
import {execFileSync} from 'node:child_process'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
const {chromium}=createRequire(import.meta.url)('playwright')
const vite=await createServer({server:{host:'127.0.0.1',port:0}})
await vite.listen()
const b=await chromium.launch({channel:'chrome'})
try{
 const p=await b.newPage()
 await p.goto(vite.resolvedUrls.local[0])
 const file=join(mkdtempSync(join(tmpdir(),'fit-')),'sample.json')
 const data=await p.evaluate(async()=>{
  const {ready,porcelain}=await import('/src/cast/pear.ts')
  await ready
  return ['plum.v1','cobalt.v1','amber.v1'].map(id=>{
   const hero=porcelain(id),parts=[],frames=[]
   hero.root.traverse(o=>{
    if(!o.isMesh)return
    const kind=/^(Arm|Elbow)/.test(o.parent.name)?'sleeve':/^(Knee|Thigh)/.test(o.parent.name)?'leg':/^(Grip|GlassOrigin)/.test(o.parent.name)?'prop':o.parent.name==='Chest'?'coat':''
    if(kind)parts.push({o,kind})
   })
   for(let i=0;i<180;i++){
    const yaw=i<65?0:Math.min(1.1,(i-65)*.035)
    const speed=i<37||i>109?3.8:0
    if(i<37)hero.root.position.z+=speed/60
    if(i>109)hero.root.position.x-=speed/60
    hero.update(Math.PI/2-yaw,Math.max(0,Math.min(10,i-40,120-i)),speed,i/60,1/60)
    hero.root.updateMatrixWorld(true)
    frames.push(parts.map(({o})=>o.matrixWorld.toArray()))
   }
   return {id,frames,parts:parts.map(({o,kind})=>({name:o.name,kind,pos:Array.from(o.geometry.attributes.position.array),indices:Array.from(o.geometry.index.array)}))}
  })
 })
 writeFileSync(file,JSON.stringify(data))
 execFileSync('blender',['-b','--factory-startup','-t','4','--python-exit-code','1','--python','atelier/fitting.py','--',file],{stdio:'inherit'})
}finally{await b.close();await vite.close()}
