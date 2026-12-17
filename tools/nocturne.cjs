const {chromium}=require('playwright'), fs=require('node:fs'),{pathToFileURL}=require('node:url')
;(async()=>{
 const browser=await chromium.launch({channel:'chrome',headless:true})
 try{
  const p=await browser.newPage({viewport:{width:1440,height:810}})
  p.on('pageerror',e=>{console.log(e.message.slice(0,400));process.exitCode=1})
  p.on('console',m=>{if(m.type()==='error'){console.log(m.text().slice(0,800));process.exitCode=1}})
  const dir='evidence/'+(process.argv[2]||'after')
  fs.mkdirSync(dir,{recursive:true})
  await p.goto(pathToFileURL('Glass Bluff.html').href)
  const click=a=>p.locator('[data-house="'+a+'"]').last().click()
  const match=process.argv.includes('match')
  if(match)await click('enter')
  else{await click('modes');await click('empty')}
  const settle=async n=>p.waitForFunction(n=>window.manorState?.().frames>n,n)
  await settle(5)
  if(match){
   const shot=name=>p.screenshot({path:dir+'/'+name+'.jpg',quality:96})
   await shot('party')
   await p.keyboard.press('v')
   await p.keyboard.down('ArrowLeft')
   await p.waitForFunction(()=>manorState().yaw<-.395)
   await p.keyboard.up('ArrowLeft')
   await p.keyboard.down('w')
   await p.waitForFunction(()=>manorState().p.z<13.6)
   await p.keyboard.up('w')
   await shot('pier')
   const fps=await p.evaluate(async()=>{
    const t=performance.now(),f=manorState().frames
    while(performance.now()-t<10000)await new Promise(requestAnimationFrame)
    return 1000*(manorState().frames-f)/(performance.now()-t)
   })
   console.log('Stationary with bots, 10 seconds',fps)
   await p.waitForFunction(()=>document.querySelector('#manor.fading'),null,{timeout:44000})
   await p.waitForTimeout(2200)
   await shot('warning')
   return
  }
  for(const id of process.argv.slice(3)){
   await p.keyboard.press('p');await p.locator('#visit').selectOption(id);await click('visit')
   const frame=()=>p.evaluate(()=>manorState().frames)
   await settle(await frame()+10)
   const t=performance.now(),f=await frame()
   await settle(f+8)
   const s=await p.evaluate(()=>manorState())
   console.log(id,s.place,Math.round(s.tris/1000)+'k',s.draws,Math.round((s.frames-f)*1000/(performance.now()-t))+'fps')
   await p.screenshot({path:dir+'/'+id+'.jpg',quality:95})
   if(id==='7'||id==='4'){
    await p.keyboard.press('v')
    await settle(await frame()+10)
    await p.screenshot({path:dir+'/'+id+'-eye.jpg',quality:95})
    await p.keyboard.press('v')
   }
  }
 }finally{await browser.close()}
})()
