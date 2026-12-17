const {chromium}=require('playwright'),{pathToFileURL}=require('node:url'),fs=require('node:fs')
;(async()=>{
 const b=await chromium.launch({channel:'chrome',args:['--enable-precise-memory-info','--disable-background-timer-throttling','--disable-renderer-backgrounding']})
 const all=[]
 try{
 for(const [original,crowd,low] of [[true,false,false],[false,false,false],[true,true,false],[false,true,false],[false,true,true]]){
 const p=await b.newPage({viewport:{width:low?720:960,height:low?450:600}})
 p.on('pageerror',e=>console.error(e.message))
 await p.context().setOffline(true)
 await p.goto(pathToFileURL(process.cwd()+(original?'/../':'/')+'Glass Bluff.html').href)
 await p.click('[data-house='+(crowd?'enter':'empty')+']')
 await p.waitForFunction(()=>window.manorState().frames>=8)
 const load=await p.evaluate(()=>performance.now())
 if(low){
  await p.keyboard.press('p');await p.check('#draft');await p.check('#gently');await p.click('[data-house=resume]')
  await p.screenshot({path:'evidence/reduced.jpg'})
 }
 for(const raised of [false,true]){
 if(raised)await p.keyboard.down('Space')
 await p.waitForTimeout(800)
 const result=await p.evaluate(async()=>{
 let t=performance.now(),dt=[],n=manorState().frames
 for(let i=0;i<120;i++){
 await new Promise(requestAnimationFrame);const v=performance.now();dt.push(v-t);t=v}
 const a=manorState(),len=dt.reduce((a,b)=>a+b)
 return {tier:a.tier??1,decode:performance.getEntriesByName('porcelain-decoded')[0]?.startTime,guests:a.people,fps:Math.round(1000*(a.frames-n)/len),mean:len/dt.length,p95:dt.sort((a,b)=>a-b)[113],heapMB:Math.round(performance.memory.usedJSHeapSize/1048576),draws:a.draws,tris:a.tris,panes:a.mirrors,raised:a.p.raised}
 })
 all.push({original,low,load,...result});console.log(all.at(-1))
 }
 await p.close()
 }
 fs.writeFileSync('evidence/perf.json',JSON.stringify({browser:b.version(),all},null,2))
 }finally{await b.close()}
})()
