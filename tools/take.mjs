import {createServer} from 'vite'
import {createRequire} from 'node:module'
import assert from 'node:assert/strict'
import {writeFileSync} from 'node:fs'
import {spawn} from 'node:child_process'
import {once} from 'node:events'
const {chromium}=createRequire(import.meta.url)('playwright')
const vite=await createServer({server:{host:'127.0.0.1',port:0}})
await vite.listen()
const browser=await chromium.launch({channel:'chrome'})
const dst='evidence/collection/'
try{
 const page=await browser.newPage()
 await page.goto(vite.resolvedUrls.local[0])
 page.on('pageerror',e=>console.error(e))
 await page.evaluate(async url=>{window.take=(await import(url)).frame},'/@fs/'+process.cwd()+'/tools/take.js')
 const ff=spawn('ffmpeg',['-loglevel','error','-y','-f','image2pipe','-r','24','-i','-','-an','-pix_fmt','yuv420p','-c:v','libx264','-threads','3','-crf','16','-movflags','faststart',dst+'pickup.mp4'],{stdio:['pipe','ignore','inherit']})
 const log=[]
 for(let i=0;i<156;i++){
  const {data,poses}=await page.evaluate(i=>take(i),i)
  if(!ff.stdin.write(Buffer.from(data,'base64')))await once(ff.stdin,'drain')
  log.push(poses)
 }
 ff.stdin.end();assert.equal((await once(ff,'exit'))[0],0)
 const maxdiff=(v,w)=>Math.max(...v.map((n,i)=>Math.abs(w[i]-n)))
 let world=0,local=0,pose=0
 for(const [i,row] of log.entries())for(const [idx,data] of row.entries()){
  if(i<=32)world=Math.max(world,maxdiff(data.grip,log[0][idx].grip))
  if(i>=32)for(const field of ['relative','orientation'])local=Math.max(local,maxdiff(data[field],log[32][idx][field]))
  for(const field of ['grip','glass','shoes','elbow','thumb'])pose=Math.max(pose,maxdiff(data[field],row[0][field]))
 }
 const result={frames:log.length,shared:log[0].map(r=>r.shared),world,local,pose}
 writeFileSync(dst+'contact.json',JSON.stringify(result,null,2));console.log(result)
 assert(world<1e-5&&local<1e-5&&pose<1e-5)
}finally{await browser.close();await vite.close()}
