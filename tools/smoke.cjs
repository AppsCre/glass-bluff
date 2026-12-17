// Browser exercise against npm start. Supply Playwright and installed Chrome.
const {chromium}=require('playwright')
const assert=require('node:assert/strict')
const url=process.env.SALON_URL||'http://127.0.0.1:8787/'
const issues=[]
const stats=p=>p.evaluate(()=>window.salonStatus())
const snap=async(p,id)=>p.screenshot({path:'evidence/'+id+'.png',timeout:5000})
const click=async(p,id)=>{
 if(['house','friend','learn'].includes(id)&&!await p.locator('[data-act="'+id+'"]').first().isVisible()){
  await p.click('[data-house=modes]');await p.click('[data-house=classic]')
 }
 return p.locator('[data-act="'+id+'"]').first().click({timeout:4800})
}
const wait=(p,fn,timeout=8000)=>p.waitForFunction(fn,null,{timeout})
async function open(b,width=1366,height=768,href=url){
 const p=await b.newPage({viewport:{width,height}})
 p.on('pageerror',e=>issues.push(e.stack))
 p.on('console',m=>{if(m.type()==='error')issues.push(m.text())})
 p.on('response',r=>{if(!r.ok())issues.push([r.status(),r.url()])})
 await p.goto(href);await p.evaluate(()=>document.fonts.ready);return p
}
async function go(p,x,y){
 const {scale:s,cy}=await stats(p)
 const w=p.viewportSize().width
 await p.mouse.move(w/2+(x-10)*s,cy+(y-6)*s*Math.sin(Math.PI*62/180))
}
async function practice(b){
 const p=await open(b)
 await snap(p,'title')
 await click(p,'mute');assert.equal((await stats(p)).muted,true);await click(p,'mute')
 await click(p,'learn')
 await wait(p,()=>salonStatus().lesson===1&&salonStatus().drawCount>4)
 await snap(p,'lesson')
 await go(p,10,10);await p.mouse.down()
 await wait(p,()=>salonStatus().players[0].lock)
 await snap(p,'frame')
 await wait(p,()=>salonStatus().phase==='reveal');await p.mouse.up()
 await wait(p,()=>salonStatus().lesson===2)
 await snap(p,'second')
 await go(p,10,-.4);await p.mouse.down()
 await wait(p,()=>salonStatus().phase==='reveal')
 await p.mouse.up()
 await p.waitForTimeout(650)
 await snap(p,'crown')
 await wait(p,()=>salonStatus().lesson===3)
 await p.keyboard.down('d');await wait(p,()=>salonStatus().menu==='complete');await p.keyboard.up('d')
 await click(p,'home');await click(p,'house')
 await wait(p,()=>salonStatus().mode==='house'&&salonStatus().phase==='live')
 await p.keyboard.down('w');await wait(p,()=>salonStatus().players[0].p[1]<7)
 await p.keyboard.up('w')
 await p.keyboard.press('Escape')
 await wait(p,()=>salonStatus().menu==='settings')
 const tick=(await stats(p)).tick
 await p.waitForTimeout(250);assert.equal((await stats(p)).tick,tick)
 await click(p,'dismiss')
 await wait(p,()=>salonStatus().phase==='reveal',15000)
 console.log('first CPU catch',(await stats(p)).scores)
 await wait(p,()=>salonStatus().menu==='result',45000)
 await p.waitForTimeout(290);await snap(p,'finish');await click(p,'inspect')
 await click(p,'prev');await click(p,'next');await click(p,'summary')
 await click(p,'again');await wait(p,()=>salonStatus().phase==='countdown')
 assert.deepEqual((await stats(p)).scores,[0,0])
 await p.close()
}
async function local(b){
 const p=await open(b,1024,640)
 await click(p,'friend');await click(p,'local');await click(p,'share')
 await wait(p,()=>salonStatus().phase==='live'&&salonStatus().mode==='local')
 console.log('shared set ready')
 for(let i=0;i<3;i++){
  await wait(p,()=>salonStatus().phase==='live')
  await p.keyboard.down('s');await p.keyboard.down('ArrowDown')
  await wait(p,()=>salonStatus().players.every(b=>b.p[1]>9.6))
  await p.keyboard.up('s');await p.keyboard.up('ArrowDown')
  await p.keyboard.down('Space')
  await wait(p,()=>salonStatus().phase==='reveal')
  await p.keyboard.up('Space')
  assert.deepEqual((await stats(p)).scores,[i+1,0])
 }
 await wait(p,()=>salonStatus().menu==='result')
 await click(p,'again')
 await wait(p,()=>salonStatus().phase==='countdown')
 await p.close()
 console.log('Local input, set and rematch pass')
}
async function online(b){
 const a=await open(b,1024,640)
 await click(a,'friend');await click(a,'host')
 await a.waitForSelector('#invite',{timeout:9500})
 const link=new URL(await a.inputValue('#invite'))
 assert.ok(link.searchParams.get('join'))
 // Both controlled seats run on this machine, even when the offered link uses LAN.
 link.host=new URL(url).host
 const g=await open(b,1024,640,link.href)
 await wait(g,()=>salonStatus().room==='waiting'&&salonStatus().me===1)
 await click(a,'ready');await click(g,'ready')
 await wait(a,()=>salonStatus().phase==='live')
 await wait(g,()=>salonStatus().phase==='live')
 await Promise.all([a.keyboard.down('s'),g.keyboard.down('s')])
 await Promise.all([a,g].map(p=>p.waitForFunction(()=>salonStatus().players[salonStatus().me].p[1]>=9.65)))
 await Promise.all([a.keyboard.up('s'),g.keyboard.up('s')])
 await a.waitForTimeout(200)
 const f=await stats(a)
 await go(a,...f.players[1].p);await a.mouse.down()
 await Promise.all([a,g].map(p=>wait(p,()=>salonStatus().phase==='reveal')))
 await a.mouse.up()
 const [pa,pg]=await Promise.all([stats(a),stats(g)])
 assert.equal(pa.proof,pg.proof);assert.deepEqual(pg.scores,[1,0])
 console.log('Friend proof',pa.proof,pg.scores)
 await g.reload();await wait(g,()=>salonStatus().room==='playing'&&salonStatus().round===2,10000)
 assert.deepEqual((await stats(g)).scores,[1,0])
 await g.keyboard.press('Escape');await click(g,'home')
 await wait(a,()=>salonStatus().menu==='error')
 await a.close();await g.close()
 console.log('Rejoin and clean leave pass')
}
async function sizes(b){
 const p=await open(b)
 await click(p,'house')
 await wait(p,()=>salonStatus().mode==='house'&&salonStatus().drawCount>5)
 for(const [width,height] of [[1024,640],[1366,768],[1920,1080],[2560,1440],[3440,1440]]){
  await p.setViewportSize({width,height})
  await p.waitForTimeout(200)
  const info=await stats(p)
  const visible=await p.evaluate(()=>document.getElementById('tip').scrollWidth<=innerWidth&&document.getElementById('hud').scrollWidth<=innerWidth)
  assert(visible);console.log(width,height,info.draws,info.triangles,info.scale)
  if(width===1024||width===1366)await snap(p,'court'+width)
 }
 await p.close()
}
async function offline(b){
 const href=require('node:url').pathToFileURL(process.cwd()+'/Glass Bluff.html').href
 const p=await open(b,1366,768,href)
 await p.context().setOffline(true)
 await p.reload()
 await p.evaluate(()=>document.fonts.ready)
 assert.equal(await p.evaluate(()=>performance.getEntriesByType('resource').filter(r=>/^https?:/.test(r.name)).length),0)
 await click(p,'friend')
 assert.equal((await stats(p)).menu,'local')
 await click(p,'back')
 await click(p,'learn')
 await wait(p,()=>salonStatus().lesson===1&&salonStatus().drawCount>4)
 await go(p,10,10);await p.mouse.down()
 await wait(p,()=>salonStatus().phase==='reveal');await p.mouse.up()
 await p.close()
 console.log('Disconnected standalone file, lesson and first catch pass')
}
;(async()=>{
 const b=await chromium.launch({channel:'chrome',headless:true,args:['--disable-background-networking','--enable-unsafe-swiftshader','--disable-renderer-backgrounding','--disable-background-timer-throttling']})
 try{
  for(const [id,fn] of Object.entries({practice,local,online,sizes,offline}))if(!process.argv[2]||id===process.argv[2])await fn(b)
  assert.deepEqual(issues,[])
  console.log('Browser checks passed')
 }catch(error){
  console.log(issues)
  for(const c of b.contexts())for(const p of c.pages()){console.log(await stats(p));await snap(p,'debug'+(await stats(p)).me)}
  throw error
 }finally{await b.close()}
})()
