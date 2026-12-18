const {chromium}=require('playwright')
const {pathToFileURL}=require('node:url')
const assert=require('node:assert/strict')
;(async()=>{
 const browser=await chromium.launch({channel:'chrome',headless:true})
 try{
  const p=await browser.newPage({viewport:{width:1376,height:906}})
  await p.goto(pathToFileURL(process.cwd()+'/evidence/rooms/index.html').href)
  const tabs=await p.locator('nav button').all()
  assert.equal(tabs.length,18)
  for(const b of tabs){
   await b.click()
   await p.locator('#scene').evaluate(img=>img.decode())
   assert.equal(await p.locator('#scene').evaluate(img=>img.naturalWidth),1440)
  }
  await p.keyboard.press('ArrowRight')
  assert.equal(await p.locator('h2').textContent(),'Library')
  await p.keyboard.press('ArrowRight')
  assert.equal(await p.locator('h2').textContent(),'Winter Garden')
  await p.screenshot({path:'evidence/tour.jpg',quality:94})
  await p.setViewportSize({width:375,height:740})
  assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
  console.log('18 gallery views, keyboard navigation and mobile width passed.')
 }finally{await browser.close()}
})()
