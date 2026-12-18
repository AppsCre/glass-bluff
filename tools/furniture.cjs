const {chromium}=require('playwright'),{pathToFileURL}=require('node:url'),fs=require('node:fs')
;(async()=>{
 const b=await chromium.launch({channel:'chrome'})
 try{
  const p=await b.newPage({viewport:{width:1440,height:810}})
  const dir='evidence/'+(process.argv[2]||'furniture')
  fs.mkdirSync(dir,{recursive:true})
  const errors=[]
  p.on('pageerror',e=>errors.push(e.message))
  p.on('console',m=>{if(m.type()==='error'||m.text().includes('Using original cast'))errors.push(m.text().slice(0,200))})
  const click=k=>p.locator('[data-house="'+k+'"]').last().click()
  const state=()=>p.evaluate(()=>manorState())
  const wait=fn=>p.waitForFunction(fn,null,{timeout:13000})
  const shot=async k=>{
   await p.waitForTimeout(500)
   await p.screenshot({path:dir+'/'+k+'.jpg',quality:96})
  }
  async function visit(id,yaw,pitch){
   await p.keyboard.press('p');await p.locator('#visit').selectOption(String(id));await click('visit')
   await p.waitForTimeout(180)
   await p.evaluate(([a,b])=>{
    document.getElementById('houseview').dispatchEvent(new MouseEvent('mousedown',{button:2}))
    window.dispatchEvent(new MouseEvent('mousemove',{movementX:Math.round((a-manorState().yaw)/.00265),movementY:Math.round(b/.0022)}))
    window.dispatchEvent(new MouseEvent('mouseup',{button:2}))
   },[yaw,pitch])
  }
  async function walk(key,fn){
   await p.keyboard.down(key);await wait(fn);await p.keyboard.up(key)
  }
  await p.goto(pathToFileURL('Glass Bluff.html').href)
  await click('empty');await wait(()=>manorState().frames>6)
  console.log('Pear',await p.evaluate(()=>performance.getEntriesByName('porcelain-decoded').length))
  await p.keyboard.press('v')
  await visit(14,.56,.084)
  await shot('suite')
  await visit(14,0,.28)
  await walk('w',()=>manorState().p.z< -2.93)
  await shot('lamp')
  await visit(9,.51,.115);await shot('blue')
  await visit(15,.58,.08);await shot('guest')
  await visit(6,1.46,.21);await shot('drawing')
  await visit(7,Math.PI,.324)
  await walk('a',()=>manorState().p.x>4.11)
  await shot('settee')
  await p.keyboard.press('e');await wait(()=>manorState().p.seat>0)
  await p.keyboard.press('v');await shot('seated')
  console.log('Seat',(await state()).p.seat,errors)
  if(errors.length)throw Error(errors.join(' '))
 }finally{await b.close()}
})()
