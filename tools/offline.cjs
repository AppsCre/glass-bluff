const {chromium}=require('playwright'),{pathToFileURL}=require('node:url'),fs=require('node:fs'),assert=require('node:assert/strict')
;(async()=>{
 const b=await chromium.launch({channel:'chrome',args:['--disable-background-timer-throttling','--disable-renderer-backgrounding']})
 const p=await b.newPage({viewport:{width:1040,height:650}}),errors=[],log=[]
 p.on('pageerror',e=>{console.log(e.message);errors.push(e.message)})
 p.on('console',m=>{if(['error','warning'].includes(m.type()))console.log(m.text().slice(0,180))})
 const snap=async n=>{const st=await p.evaluate(()=>manorState());log.push({n,...st});console.log(n,st.frames,st.round.left,st.p?.fade,st.p?.immune);await p.screenshot({path:'evidence/'+n+'.jpg',quality:92});fs.writeFileSync('evidence/round.json',JSON.stringify(log,null,2))}
 try{
 await p.context().setOffline(true)
 await p.goto(pathToFileURL(process.cwd()+'/Glass Bluff.html').href)
 await p.click('[data-house=enter]');await p.waitForFunction(()=>window.manorState?.().frames>6)
 await snap('normal')
 await p.keyboard.down('Shift');await p.keyboard.down('w');await p.waitForTimeout(470);await p.keyboard.up('w');await p.keyboard.up('Shift')
 await p.mouse.down();await p.waitForTimeout(380);await snap('plant')
 await p.mouse.move(640,330);await p.mouse.move(380,335);await p.mouse.up()
 await p.keyboard.down('d');await p.waitForTimeout(280);await p.keyboard.up('d')
 await p.keyboard.press('p');await p.check('#quietly')
 const left=await p.evaluate(()=>manorState().round.left);await p.waitForTimeout(600)
 assert.equal(left,await p.evaluate(()=>manorState().round.left))
 await p.click('[data-house=resume]')
 await p.waitForFunction(()=>manorState().p.fade<=225,null,{timeout:50000});await snap('critical')
 await p.waitForFunction(()=>manorState().p.fades>0);await snap('expiry');await p.waitForTimeout(1100);await snap('protected')
 await p.waitForFunction(()=>manorState().round.phase==='results',null,{timeout:270000});await snap('standings')
 await p.waitForFunction(()=>manorState().round.number===2);await snap('restart')
 assert.equal(log.at(-1).people,12);assert.deepEqual(errors,[])
 }catch(e){await p.screenshot({path:'evidence/error.jpg'});throw e}finally{await b.close()}
})()
