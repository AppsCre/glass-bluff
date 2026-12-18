import {createServer} from 'vite'
import {createRequire} from 'node:module'
import assert from 'node:assert/strict'
import {writeFileSync} from 'node:fs'
const {chromium}=createRequire(import.meta.url)('playwright')
const vite=await createServer({server:{host:'127.0.0.1',port:0}})
await vite.listen()
const b=await chromium.launch({channel:'chrome'})
try{
 const p=await b.newPage()
 await p.goto(vite.resolvedUrls.local[0])
 const report=await p.evaluate(async()=>{
  const {ready,porcelain}=await import('/src/cast/pear.ts')
  await ready
  return ['plum.v1','cobalt.v1','amber.v1'].map(id=>{
  const hero=porcelain(id),obj=n=>hero.root.getObjectByName(n)
  const sample=(n)=>obj(n).getWorldPosition(hero.root.position.clone())
  const direction=()=>hero.mirror.getWorldDirection(hero.root.position.clone())
  let drift=0,normalError=0,steps=0,prev=null
  for(let i=0;i<240;i++){
   const yaw=i<30?0:i<90?(i-30)*.02:i<180?1.2-(i-90)*.027:-1.23+(i-180)*.02
   hero.update(Math.PI/2-yaw,i>10&&i<223?10:0,0,i/60,1/60)
   const feet=['FootL','FootR'].map(sample)
   if(prev){
    const change=feet.map((f,j)=>f.distanceTo(prev[j]))
    drift=Math.max(drift,Math.min(...change))
    if(Math.max(...change)>.001)steps++
   }
   prev=feet
   if(i>25&&i<223){
    const n=direction()
    normalError=Math.max(normalError,Math.hypot(n.x-Math.sin(yaw),n.y,n.z-Math.cos(yaw)))
   }
  }
  return {id,samples:240,framesWithMovingFoot:steps,maxSupportDrift:drift,maxGlassDirectionError:normalError}
  })
 })
 console.log(report)
 assert(report.every(r=>r.framesWithMovingFoot>40&&r.maxSupportDrift<1e-5&&r.maxGlassDirectionError<1e-5))
 writeFileSync('evidence/collection/pivot.json',JSON.stringify(report,null,2))
}finally{await b.close();await vite.close()}
