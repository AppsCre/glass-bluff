const {chromium}=require('playwright'),assert=require('node:assert/strict')
const {pathToFileURL}=require('node:url')
const url=process.env.SALON_URL||'http://127.0.0.1:8787/'
const errors=[]
async function aim(p,yaw){
 for(let i=0;i<5;i++){
  const diff=yaw-(await state(p)).yaw
  if(Math.abs(diff)<.025)return
  await p.mouse.down({button:'right'})
  const here=await p.evaluate(()=>!!document.pointerLockElement)
  if(!here){await p.mouse.up({button:'right'});await p.mouse.move(200,320);await p.mouse.down({button:'right'})}
  await p.mouse.move(200+Math.round(diff/.00265),320)
  await p.mouse.up({button:'right'})
  await p.waitForTimeout(160)
  if(here&&Math.abs(yaw-(await state(p)).yaw)>.025)await p.evaluate(()=>document.exitPointerLock())
 }
 console.log('aim',yaw,(await state(p)).yaw)
}
async function record(p){
 const fs=require('node:fs'),cdp=await p.context().newCDPSession(p)
 const dir=fs.mkdtempSync('/tmp/bluff-'),frames=[]
 console.log('frames',dir)
 cdp.on('Page.screencastFrame',async e=>{
  const f=frames.length
  frames.push([f,e.metadata.timestamp])
  fs.writeFileSync(dir+'/'+f+'.jpg',Buffer.from(e.data,'base64'))
  if(f%10===0)fs.writeFileSync(dir+'/times.json',JSON.stringify(frames))
  await cdp.send('Page.screencastFrameAck',{sessionId:e.sessionId}).catch(()=>{})
 })
 await cdp.send('Page.startScreencast',{format:'jpeg',quality:85,maxWidth:960,maxHeight:570,everyNthFrame:3})
 return async()=>{await cdp.send('Page.stopScreencast');fs.writeFileSync(dir+'/times.json',JSON.stringify(frames))}
}
const state=p=>p.evaluate(()=>window.manorState())
const snap=(p,id)=>p.screenshot({path:'evidence/manor-'+id+'.jpg',quality:91,timeout:18000})
const click=(p,id)=>p.locator('[data-house="'+id+'"]').first().click({timeout:12000})
const wait=(p,fn,timeout=20000)=>p.waitForFunction(fn,null,{timeout})
async function page(b,href=url){
 const p=await b.newPage({viewport:{width:1280,height:760}})
 p.on('console',m=>{if(m.type()==='error')errors.push(m.text());if(m.type()==='error'||m.type()==='warning')console.log(m.text().slice(0,340))})
 p.on('pageerror',e=>{errors.push(e.stack);console.log(e.stack.slice(0,460))})
 await p.goto(href);await p.evaluate(()=>document.fonts.ready)
 return p
}
async function visit(b){
 const p=await page(b)
 await click(p,'modes');await click(p,'empty')
 await wait(p,()=>manorState().frames>3)
 console.log('entered',await state(p));await snap(p,'hall')
 await p.keyboard.down('Shift');await p.keyboard.down('w')
 await wait(p,()=>manorState().p.z<6.4)
 await p.keyboard.up('w');await p.keyboard.up('Shift')
 console.log('stair',await state(p));await snap(p,'stair')
 await p.keyboard.down('w');await wait(p,()=>manorState().p.y>4.79)
 await p.keyboard.up('w')
 console.log('landing',await state(p));await snap(p,'landing')
 await p.keyboard.down('w');await wait(p,()=>manorState().p.z< -12)
 await p.keyboard.up('w');await snap(p,'gallery')
 await p.keyboard.press('m');await snap(p,'map');await p.keyboard.press('m')
 await p.keyboard.down('s');await wait(p,()=>manorState().p.y<.01);await p.keyboard.up('s')
 await p.keyboard.press('p');await click(p,'quit')
 assert(!(await state(p)).active);await p.close()
}
async function busy(b){
 const p=await page(b)
 await click(p,'modes');await click(p,'crowded');await wait(p,()=>manorState().frames>6)
 console.log('crowd',await state(p));assert.equal((await state(p)).people,32);await snap(p,'crowd')
 await p.keyboard.down('d');await wait(p,()=>manorState().p.x>2.9);await p.keyboard.up('d')
 await p.keyboard.down('w');await wait(p,()=>manorState().p.z<11.3);await p.keyboard.up('w')
 await p.keyboard.down('ArrowRight');await wait(p,()=>manorState().yaw>1.1);await p.keyboard.up('ArrowRight')
 console.log('mirror',await state(p));await snap(p,'glass');await p.close()
}
async function service(b){
 const p=await page(b)
 await click(p,'modes');await click(p,'empty')
 await wait(p,()=>manorState().frames>3)
 const walk=async(k,fn)=>{
  await p.keyboard.down(k);await wait(p,fn,12000);await p.keyboard.up(k)
 }
 await p.keyboard.down('Shift')
 await walk('w',()=>manorState().p.z< -13.9)
 await walk('d',()=>manorState().p.x>=15.85)
 await walk('w',()=>manorState().p.z< -19.23)
 await walk('d',()=>manorState().p.x>=20.75)
 await p.keyboard.up('Shift')
 await walk('ArrowRight',()=>manorState().yaw>3.10)
 await snap(p,'service')
 await walk('w',()=>manorState().p.z> -9.7)
 assert.equal((await state(p)).place,'Kitchen')
 await snap(p,'kitchen')
 await walk('s',()=>manorState().p.z< -18.2)
 assert.equal((await state(p)).place,'Linen Room')
 console.log('Service stair both directions pass');await p.close()
}
async function party(b){
 const p=await page(b)
 await click(p,'party');await p.selectOption('#tailor','plum.v1');await p.locator('#fillSeats').uncheck();await click(p,'connect')
 await wait(p,()=>manorState().status==='live'&&manorState().frames>1)
 const code=(await state(p)).code
 const g=await page(b,url+'?manor='+code)
 await g.selectOption('#tailor','iris.v1');await click(g,'connect')
 await wait(g,()=>manorState().people===2&&manorState().frames>1)
 await wait(p,()=>manorState().people===2)
 assert.deepEqual((await state(p)).looks,(await state(g)).looks)
 assert.deepEqual((await state(p)).looks.map(a=>a[1]),['plum.v1','iris.v1'])
 await snap(g,'iris')
 await g.keyboard.down('Space');await p.keyboard.down('Space')
 await wait(g,()=>manorState().p.raised);await wait(p,()=>manorState().p.raised)
 await snap(g,'double');await g.keyboard.up('Space');await p.keyboard.up('Space')
 await p.waitForTimeout(300)
 await aim(p,.35)
 const stop=process.env.FILM?await record(p):null
 if(stop)await wait(p,()=>manorState().p.fade<=172,36000)
 await p.keyboard.down('Space');await wait(p,()=>manorState().p.lock>=4,5000)
 await snap(p,'lock')
 await wait(p,()=>manorState().p.score>0,8000);await p.keyboard.up('Space')
 await wait(g,()=>manorState().p.immune>0)
 await wait(g,()=>manorState().looks[0][2]===1)
 assert.equal(await p.locator('#trophy').getAttribute('data-look'),'iris.v1')
 await snap(g,'opponent')
 await snap(p,'portrait');console.log('score',(await state(p)).p.score)
 await p.keyboard.down('w');await wait(p,()=>manorState().p.z<12);await p.keyboard.up('w')
 const pt=(await state(p)).p
 await aim(p,Math.atan2(15.22-2.3-pt.x,pt.z-9.4))
 await wait(g,()=>manorState().p.immune===0)
 await p.keyboard.down('Space')
 await wait(p,()=>manorState().p.lock>4&&manorState().p.via>=0,4500)
 await snap(p,'bank')
 await wait(p,()=>manorState().p.score===4,4000)
 await p.keyboard.up('Space')
 await wait(g,()=>manorState().p.immune>0)
 await wait(g,()=>manorState().looks[0][2]===4)
 await snap(p,'restored')
 require('node:fs').writeFileSync('evidence/party.json',JSON.stringify([await state(p),await state(g)],null,2))
 console.log('Banked portrait confirmed in both browsers')
 if(stop){
  await wait(p,()=>manorState().p.fades===1,58000)
  await p.waitForTimeout(1760);await stop()
 }
 if(!stop){
  await aim(p,Math.PI+.15)
  await p.keyboard.down('w');await wait(p,()=>manorState().p.z>17.4);await p.keyboard.up('w')
  await p.waitForTimeout(450);await snap(p,'wall')
  await p.keyboard.down('Space');await p.waitForTimeout(70);await p.keyboard.up('Space')
  await p.keyboard.down('a');await wait(p,()=>manorState().p.moving&&!manorState().p.raised)
  await p.keyboard.up('a')
 }
 const earned=(await state(p)).p.score;await p.reload();await click(p,'connect')
 await wait(p,()=>manorState().status==='live'&&!!manorState().p)
 assert.equal((await state(p)).p.score,earned);assert.equal((await state(p)).p.look,'plum.v1')
 await p.close()
 await wait(g,()=>manorState().people===1)
 assert.equal((await state(g)).p.look,'iris.v1')
 await g.close();await p.close()
}
async function offline(b){
 const p=await page(b,pathToFileURL(process.cwd()+'/Glass Bluff.html').href)
 await p.context().setOffline(true);await p.reload()
 await click(p,'enter');await wait(p,()=>manorState().frames>3)
 console.log('file',await state(p))
 await snap(p,'offline');await p.close()
}
module.exports={snap,page,state,aim,wait,click,record,errors}
if(require.main===module)(async()=>{
 const b=await chromium.launch({channel:'chrome',headless:true,args:['--disable-background-networking','--enable-unsafe-swiftshader','--disable-renderer-backgrounding','--disable-background-timer-throttling']})
 try{
  for(const [id,fn] of Object.entries({visit,busy,party,service,offline}))if(process.argv.length===2||process.argv.slice(2).includes(id))await fn(b)
  assert.deepEqual(errors,[]);console.log('Manor checks passed')
 }catch(error){for(const c of b.contexts())for(const p of c.pages()){console.log(await state(p));await snap(p,'error')}throw error}
 finally{await b.close()}
})()
