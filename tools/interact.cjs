const {chromium}=require('playwright'),assert=require('node:assert/strict')
;(async()=>{
 const b=await chromium.launch({channel:'chrome',headless:true})
 const p=await b.newPage({viewport:{width:1180,height:700}})
 const errors=[]
 p.on('pageerror',e=>errors.push(e.message))
 const click=k=>p.locator('[data-house="'+k+'"]').first().click()
 const state=()=>p.evaluate(()=>manorState())
 const wait=fn=>p.waitForFunction(fn,null,{timeout:12000})
 const shot=k=>p.screenshot({path:'evidence/soiree-'+k+'.jpg',quality:90})
 async function visit(id){
  await p.keyboard.press('p');await p.locator('#visit').selectOption(String(id));await click('visit')
  await p.waitForTimeout(200)
 }
 async function face(yaw){
  await p.evaluate(yaw=>{
   const canvas=document.getElementById('houseview')
   canvas.dispatchEvent(new MouseEvent('mousedown',{button:2}))
   window.dispatchEvent(new MouseEvent('mousemove',{movementX:Math.round((yaw-manorState().yaw)/.00265)}))
   window.dispatchEvent(new MouseEvent('mouseup',{button:2}))
  },yaw)
 }
 async function walk(key,fn){
  await p.keyboard.down(key);await wait(fn);await p.keyboard.up(key)
 }
 try{
  await p.goto(process.env.SALON_URL||'http://127.0.0.1:8787/')
  await click('modes');await click('empty')
  await wait(()=>manorState().frames>5)
  await walk('d',()=>manorState().p.x>4)
  await walk('s',()=>manorState().p.z>16.08)
  await p.keyboard.press('e')
  await wait(()=>manorState().p.seat>0)
  await p.waitForTimeout(390);await shot('seat')
  await p.keyboard.press('e');await wait(()=>!manorState().p.seat)
  await visit(9);await face(0)
  await walk('d',()=>manorState().p.x> -11.4)
  await walk('w',()=>manorState().p.z< -15.75)
  await p.keyboard.down('w');await p.keyboard.press('j')
  await wait(()=>manorState().p.bounced)
  await p.keyboard.up('w');await wait(()=>manorState().p.lift===.86&&manorState().p.vy===0)
  await shot('bed')
  await visit(17);await face(Math.PI)
  await walk('w',()=>manorState().p.z>15.55)
  await p.keyboard.press('e');await wait(()=>manorState().p.safe>0);await shot('sanctuary')
  await visit(2);await face(0)
  await walk('a',()=>manorState().p.x<15.64)
  await walk('s',()=>manorState().p.z> -9.67)
  await walk('a',()=>manorState().p.x<10.65)
  await face(Math.PI);await p.keyboard.press('e')
  await wait(()=>manorState().round.open>0);await p.waitForTimeout(540);await shot('drawer')
  await p.keyboard.press('e');await wait(()=>!manorState().round.open)
  assert((await state()).round.looted>0);assert.deepEqual(errors,[])
  console.log('Sofa, bed bounce, sanctuary and drawer verified')
 }catch(e){console.log(await state());await shot('problem');throw e}
 finally{await b.close()}
})()
