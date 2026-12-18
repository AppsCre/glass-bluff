import {walk} from './walk-in.mjs'
import {decode} from '../packages/manor/wire.ts'
import {serve} from '../apps/rooms/index.ts'
import {once} from 'node:events'
import {createRequire} from 'node:module'
import fs from 'node:fs'
import assert from 'node:assert/strict'
const require=createRequire(import.meta.url)
const {chromium}=require('playwright')
const {page,state,aim,wait,click,record,errors}=require('./manor.cjs')
const {server}=serve()
server.listen(0,'127.0.0.1')
await once(server,'listening')
const url='http://127.0.0.1:'+server.address().port+'/'
const b=await chromium.launch({channel:'chrome',args:['--disable-renderer-backgrounding','--disable-background-timer-throttling','--enable-precise-memory-info']})
const dir='evidence/collection/'
const shot=(p,n)=>p.screenshot({path:dir+n+'.jpg',quality:94})
const held=async(p,k,fn)=>{await p.keyboard.down(k);try{await wait(p,fn,6000)}finally{await p.keyboard.up(k)}}
const key=name=>name+'.v1'
async function join(name,username,code){
 const p=await page(b,url+(code?'?manor='+code:''))
 if(!code){await click(p,'party');await p.uncheck('#fillSeats')}
 await p.fill('#username',username);await p.selectOption('#tailor',key(name));await click(p,'connect')
 await wait(p,()=>manorState().status==='live'&&manorState().frames>=5)
 return p
}
async function pair(first,second,long){
 const tag=first+'-'+second+(long?'-fade':''),log=[]
 const p=await join(first,'Leon'),g=await join(second,'Celeste',(await state(p)).code)
 await wait(p,()=>manorState().people===2)
 const evidence=async(id,who=p)=>{
  const a=await state(p),d=await state(g)
  assert.equal(a.p.look,key(first));assert.equal(d.p.look,key(second))
  assert.deepEqual(a.looks.map(x=>x.slice(0,2)),d.looks.map(x=>x.slice(0,2)))
  log.push({id,host:a.p,guest:d.p});console.log(tag,id,a.p.fade,d.p.fade,a.p.score,a.p.via)
  await shot(who,tag+'-'+id)
  fs.writeFileSync(dir+tag+'.json',JSON.stringify(log,null,2))
 }
 await p.mouse.wheel(0,320);await g.mouse.wheel(0,310);await p.waitForTimeout(420)
 await evidence('start');await evidence('reverse',g)
 await Promise.all([p.keyboard.down('Space'),g.keyboard.down('Space')])
 await wait(p,()=>manorState().p.raised);await wait(g,()=>manorState().p.raised)
 await p.waitForTimeout(300);await evidence('both',g)
 await p.keyboard.up('Space');await g.keyboard.up('Space')
 await aim(p,.35)
 if(long){
  await wait(p,()=>document.querySelector('#charge').textContent==='5s',36000);await evidence('five');await evidence('five-reverse',g)
  await wait(p,()=>manorState().p.fades===1,9000);await p.waitForTimeout(1030);await evidence('returned');await evidence('returned-reverse',g)
  await p.close();await g.close();return
 }
 await p.keyboard.down('Space');await wait(p,()=>manorState().p.lock>=3,6000)
 await evidence('direct')
 await wait(p,()=>manorState().p.score===1,6000);await p.keyboard.up('Space')
 await wait(g,()=>manorState().looks[0][2]===1&&manorState().p.immune>0)
 assert.equal(await p.locator('#trophy').getAttribute('data-look'),key(second))
 await p.waitForTimeout(490);await evidence('caught')
 await held(p,'w',()=>manorState().p.z<12)
 const pt=(await state(p)).p
 await aim(p,Math.atan2(15.22-2.3-pt.x,pt.z-9.4))
 await wait(g,()=>manorState().p.immune===0)
 await p.keyboard.down('Space');await wait(p,()=>manorState().p.lock>=3&&manorState().p.via>=0,5000)
 await evidence('wall')
 await wait(p,()=>manorState().p.score===4,6000);await p.keyboard.up('Space')
 await wait(g,()=>manorState().looks[0][2]===4&&manorState().p.immune>0)
 await p.waitForTimeout(420);await evidence('banked')
 await aim(p,Math.PI+.15);await held(p,'w',()=>manorState().p.z>17.35)
 await p.waitForTimeout(450);await evidence('trophy')
 await p.close();await g.close()
}
async function mirror(name){
 const p=await page(b,url)
 await click(p,'modes');await p.selectOption('#tailor',key(name));await click(p,'empty')
 await wait(p,()=>manorState().frames>10)
 await held(p,'w',()=>manorState().p.z<10.36)
 await held(p,'d',()=>manorState().p.x>4.53)
 await aim(p,Math.PI/2)
 await p.waitForTimeout(670)
 console.log(name,(await state(p)).p)
 await shot(p,name+'-glass')
 const stop=await record(p)
 await p.waitForTimeout(550)
 await p.keyboard.down('Space');await p.waitForTimeout(780)
 await shot(p,name+'-glass-up')
 await p.keyboard.down('ArrowLeft');await p.waitForTimeout(370);await p.keyboard.up('ArrowLeft')
 await p.keyboard.down('ArrowRight');await p.waitForTimeout(680);await p.keyboard.up('ArrowRight')
 await p.waitForTimeout(270);await p.keyboard.down('a')
 await wait(p,()=>manorState().p.moving&&!manorState().p.raised)
 await p.keyboard.up('Space');await p.waitForTimeout(700);await p.keyboard.up('a');await p.waitForTimeout(390);await stop()
 await p.keyboard.press('p');await p.selectOption('#visit','0');await click(p,'visit');await p.waitForTimeout(710);await shot(p,name+'-dim')
 await p.close()
}
async function crowd(lan){
 const peers=[]
 let roster=[]
 const p=lan?await join('plum','Leon'):await page(b,new URL('../Glass Bluff.html',import.meta.url).href)
 try{
 if(lan){
  const {WebSocket}=require('ws')
  const code=(await state(p)).code
  for(let i=1;i<32;i++){
   const ws=new WebSocket(url.replace('http://','ws://')+'manor',{origin:url.slice(0,-1)})
   ws.on('message',(raw,binary)=>{if(binary){ws.count=raw[4];if(i===1)roster=decode(raw.buffer.slice(raw.byteOffset,raw.byteOffset+raw.byteLength),new Map(),2).people}})
   await once(ws,'open')
   ws.send(JSON.stringify({name:'Marquis '+(i+1),v:2,code,look:key(['plum','cobalt','amber'][i%3])}))
   peers.push(ws)
  }
  await wait(p,()=>manorState().people===32)
 }else{
  await p.context().setOffline(true);await p.reload()
  await click(p,'enter');await wait(p,()=>manorState().frames>9)
 }
 const file=lan?'lan32':'bots12'
 let tick=0
 const drive=setInterval(()=>{
  tick++
  peers.forEach((ws,j)=>{
   const self=roster.find(a=>a.id===j+2)
   if(tick%3===1&&self)ws.path=walk(self,roster,tick)
   const msg=tick<208&&ws.path?[tick,...ws.path.slice(1)]:[tick,0,0,Math.PI+.30*Math.sin(.03*tick+j),false,(tick+5*j)%110<29,0]
   ws.send(JSON.stringify(msg))
  })
 },40)
 try{
 const results=[]
 await p.waitForTimeout(lan?8900:680)
 await shot(p,file)
 for(const raised of [false,true]){
  if(raised)await p.keyboard.down('Space')
  await p.waitForTimeout(500)
  results.push(await p.evaluate(async()=>{
   const a=manorState(),times=[]
   let now=performance.now()
   for(let i=0;i<240;i++){
    await new Promise(requestAnimationFrame)
    const next=performance.now()
    times.push(next-now);now=next
   }
   const s=manorState(),ms=times.reduce((v,t)=>v+t,0)
   return {count:s.people,looks:s.looks.map(a=>a[1]),fps:(s.frames-a.frames)*1000/ms,p95:times.sort((a,b)=>a-b)[227],mean:ms/240,draws:s.draws,tris:s.tris,mirrors:s.mirrors,raised:s.p.raised,heap:performance.memory.usedJSHeapSize}
  }))
  await shot(p,file+(raised?'-raised':'-standing'))
 }
 if(lan)assert(peers.every(ws=>ws.count===32))
 await p.keyboard.up('Space');await p.keyboard.down('Tab');await p.waitForTimeout(270);await shot(p,file+'-names');await p.keyboard.up('Tab')
 assert(results.every(r=>new Set(r.looks).size===3))
 fs.writeFileSync(dir+file+'.json',JSON.stringify({browser:b.version(),viewport:[1280,760],peers:peers.length,entrance:roster.filter(a=>a.y===0&&a.z>7&&Math.abs(a.x)<8).length,results},null,2))
 console.log(file,results.map(r=>[r.count,r.fps,r.p95]))
 }finally{clearInterval(drive)}
 }finally{for(const ws of peers)ws.close();await p.close()}
}
const [cmd,first,second]=process.argv.slice(2)
try{
 if(cmd==='mirror')for(const n of process.argv.slice(3))await mirror(n)
 if(cmd==='crowd'){await crowd(false);await crowd(true)}
 if(cmd==='pair'||cmd==='fade')await pair(first,second,cmd==='fade')
 assert.deepEqual(errors,[])
} catch(e){
 for(const ctx of b.contexts())for(const p of ctx.pages())await shot(p,'error-'+(await state(p))?.me)
 throw e
}finally{await b.close();server.close()}
