const {chromium}=require('playwright'),assert=require('node:assert/strict')
const fs=require('node:fs')
;(async()=>{
 const browser=await chromium.launch({channel:'chrome',headless:true})
 const errors=[]
 try{
  const p=await browser.newPage({viewport:{width:1440,height:860}})
  p.on('pageerror',e=>{errors.push(e.message);console.log(e.message.slice(0,370))})
  p.on('console',m=>{if(m.type()==='error'){errors.push(m.text());console.log(m.text().slice(0,520))}})
  const folder='evidence/rooms/'
  fs.mkdirSync(folder,{recursive:true})
  if(!process.argv.includes('sheet')){
   await p.goto(process.env.SALON_URL||'http://127.0.0.1:8787/')
   const click=a=>p.locator('[data-house="'+a+'"]').first().click()
   await click('modes');await click('empty')
   await p.waitForFunction(()=>manorState().frames>3)
   await p.addStyleTag({content:'#guest,#north,#bead,#statusBar,#houseTools{display:none!important}'})
   const ids=process.argv.slice(2).map(Number)
   for(const i of ids.length?ids:[0,1,16,9,14,15,2,3,5,6,8,10,11,12,17,13,4,7]){
    await p.keyboard.press('p')
    await p.locator('#visit').selectOption(String(i))
    const name=await p.locator('#visit option:checked').innerText()
    await click('visit')
    const n=await p.evaluate(()=>manorState().frames)
    await p.waitForFunction(n=>manorState().frames>n+12,n)
    const st=await p.evaluate(()=>manorState())
    console.log(i,st.place,st.arm.toFixed(2),Math.round(st.tris/1000)+'k')
    assert.equal(st.place,name)
    await p.screenshot({path:folder+i+'.jpg',quality:94})
   }
   assert.equal(errors.length,0)
  }
  if(!process.argv.includes('sheet')&&process.argv.length===2)await p.close()
  const sheet=await browser.newPage({viewport:{width:1350,height:1620}})
  let doc='<style>body{background:#111;margin:0;display:grid;grid-template-columns:repeat(3,1fr)}img{width:450px;height:270px}</style>'
  for(let i=0;i<18;i++)if(fs.existsSync(folder+i+'.jpg'))doc+='<img src="data:image/jpeg;base64,'+fs.readFileSync(folder+i+'.jpg','base64')+'">'
  await sheet.setContent(doc);await sheet.screenshot({path:folder+'index.jpg',quality:89})
 }finally{await browser.close()}
})()
