const {chromium}=require('playwright'),assert=require('node:assert/strict')
const url=process.env.SALON_URL||'http://127.0.0.1:8787/'
const click=(p,k)=>p.locator('[data-house="'+k+'"]').first().click()
const snap=(p,k)=>p.screenshot({path:'evidence/soiree-'+k+'.jpg',quality:91})
const state=p=>p.evaluate(()=>manorState())
const wait=(p,fn,timeout=25000)=>p.waitForFunction(fn,null,{timeout})
;(async()=>{
 const b=await chromium.launch({channel:'chrome',headless:true,args:['--disable-background-timer-throttling','--disable-renderer-backgrounding']})
 const errors=[]
 try{
  async function join(code){
   const p=await b.newPage({viewport:code?{width:670,height:414}:{width:1160,height:700}})
   p.on('pageerror',e=>{errors.push(e.message);console.log(e.message)})
   await p.goto(code?url+'?manor='+code:url)
   if(!code)await click(p,'party')
   await click(p,'connect')
   await wait(p,()=>manorState().status==='live'&&manorState().frames>4)
   return p
  }
  const p=await join('')
  const first=await state(p)
  console.log(first.code,first.people,first.round)
  assert.equal(first.people,12)
  await snap(p,'play')
  const g=await join(first.code)
  await wait(g,()=>manorState().people===12)
  await g.keyboard.press('Tab')
  await p.keyboard.down('Tab')
  await wait(p,()=>document.getElementById('ranking').textContent.includes('Guest 2'))
  await snap(p,'table')
  await p.keyboard.up('Tab')
  await p.keyboard.press('j')
  await wait(p,()=>manorState().p.lift>.12)
  await wait(p,()=>manorState().p.lift===0)
  await wait(p,()=>manorState().p.fade<=205,34000)
  await snap(p,'fading')
  await wait(p,()=>manorState().p.fades===1,14000)
  assert((await state(p)).p.immune>0)
  console.log('Fading respawn verified')
  await p.keyboard.press('p')
  const t=(await state(p)).round.left
  await wait(g,()=>manorState().round.left<3980,30000)
  assert((await state(p)).round.left<t)
  await click(p,'resume')
  await wait(g,()=>manorState().round.phase==='results',172000)
  await wait(p,()=>manorState().round.phase==='results')
  assert.deepEqual((await state(p)).round.board,(await state(g)).round.board)
  await snap(p,'results')
  await wait(p,()=>manorState().round.number===2)
  await wait(g,()=>manorState().round.number===2)
  for(const page of [p,g]){
   const st=await state(page)
   assert.equal(st.round.phase,'playing');assert.equal(st.p.score+st.p.fades,0)
  }
  assert.deepEqual(errors,[])
  console.log('Identical standings and live rematch confirmed in two browsers')
 }finally{await b.close()}
})()
