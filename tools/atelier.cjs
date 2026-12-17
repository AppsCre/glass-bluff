// Reproduce the comparison checks and the two HUD-free game views.
const {chromium}=require('playwright')
const {pathToFileURL}=require('node:url')
const assert=require('node:assert/strict')
;(async()=>{
 const browser=await chromium.launch({channel:'chrome',headless:true})
 try{
  const p=await browser.newPage({viewport:{width:1920,height:1080}})
  await p.goto(pathToFileURL(process.cwd()+'/evidence/compare.html').href)
  const tabs=await p.locator('nav button').all()
  assert.equal(tabs.length,5)
  for(const tab of tabs){
   await tab.click()
   await p.evaluate(()=>Promise.all([...document.images].map(i=>i.decode())))
   assert(await p.evaluate(()=>[...document.images].every(i=>i.naturalWidth===1280)))
  }
  await p.locator('[data-cut="50"]').click()
  await p.locator('input').press('ArrowRight')
  assert.equal(await p.locator('input').inputValue(),'51')
  console.log('Five pairs and slider verified')
  await p.goto(process.env.SALON_URL||'http://127.0.0.1:8787/')
  for(const id of ['modes','empty'])await p.locator('[data-house="'+id+'"]').first().click()
  await p.addStyleTag({content:'#guest,#north,#bead,#statusBar,#houseTools{display:none!important}'})
  const capture=async name=>{
   const frame=await p.evaluate(()=>manorState().frames)
   await p.waitForFunction(n=>manorState().frames>n+22,frame)
   await p.screenshot({path:'evidence/manor-'+name+'-wide.jpg',quality:96})
   console.log(name,await p.evaluate(()=>manorState().place))
  }
  await p.waitForFunction(()=>manorState().frames>3)
  await capture('hall')
  await p.keyboard.down('Shift');await p.keyboard.down('w')
  await p.waitForFunction(()=>manorState().p.z<6.38)
  await p.keyboard.up('w');await p.keyboard.up('Shift')
  await capture('stair')
 }finally{await browser.close()}
})()
