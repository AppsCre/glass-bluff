const {chromium}=require('playwright'),assert=require('node:assert/strict')
;(async()=>{
 const b=await chromium.launch({channel:'chrome',headless:true,args:['--disable-background-timer-throttling','--disable-renderer-backgrounding']})
 const page=()=>b.newPage({viewport:{width:940,height:550}})
 const p=await page(),g=await page()
 const url='http://127.0.0.1:8787/'
 const click=(t,key)=>t.locator('[data-house="'+key+'"]').first().click()
 const wait=(t,fn)=>t.waitForFunction(fn,null,{timeout:8000})
 const walk=async(key,fn)=>{
  await p.keyboard.down(key)
  try{await wait(p,fn)}finally{await p.keyboard.up(key)}
 }
 try{
  await p.goto(url);await click(p,'party');await p.locator('#fillSeats').uncheck();await click(p,'connect')
  await wait(p,()=>manorState().status==='live')
  await g.goto(url+'?manor='+await p.evaluate(()=>manorState().code));await click(g,'connect')
  await wait(g,()=>manorState().status==='live'&&manorState().people===2)
  await walk('d',()=>manorState().p.x>4)
  await walk('s',()=>manorState().p.z>16.14)
  await p.keyboard.press('e')
  await wait(g,()=>manorState().seats.some(Boolean))
  await p.keyboard.press('e')
  await wait(g,()=>!manorState().seats.some(Boolean))
  console.log('Remote sit and stand confirmed')
  await p.keyboard.down('Shift')
  await walk('w',()=>manorState().p.z<14.28)
  await walk('a',()=>manorState().p.x< -9)
  await walk('s',()=>manorState().p.z>16.11)
  await walk('a',()=>manorState().p.x< -16.24)
  await walk('s',()=>manorState().p.z>19.27)
  await p.keyboard.up('Shift')
  await walk('a',()=>manorState().p.x< -20)
  await p.keyboard.press('e')
  await wait(g,()=>manorState().round.open>0)
  await p.waitForTimeout(550)
  await p.screenshot({path:'evidence/soiree-desk.jpg',quality:93})
  await p.keyboard.press('e')
  await wait(g,()=>!manorState().round.open)
  assert(await g.evaluate(()=>manorState().round.looted>0))
  console.log('Remote drawer opening, closing and consumed watch confirmed')
 }catch(e){console.log(await p.evaluate(()=>manorState()));throw e}
 finally{await b.close()}
})()
