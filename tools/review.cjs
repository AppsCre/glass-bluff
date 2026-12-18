const {chromium}=require('playwright'),fs=require('node:fs'),assert=require('node:assert/strict'),{pathToFileURL,fileURLToPath}=require('node:url')
;(async()=>{
 const b=await chromium.launch({channel:'chrome'})
 try{
  const p=await b.newPage({viewport:{width:1360,height:900}})
  const err=[]
  p.on('pageerror',e=>err.push(e.message))
  await p.context().setOffline(true)
  await p.goto(pathToFileURL('Review.html').href)
  await p.screenshot({path:'/tmp/collection-gallery.jpg'})
  const links=await p.evaluate(async()=>{
   const files=[]
   for(const el of document.querySelectorAll('button')){
    el.click()
    await Promise.all(Array.from(document.images,im=>im.decode()))
    files.push(...Array.from(document.links,a=>a.href))
   }
   const v=document.querySelector('video')
   if(v.duration<17||!v.videoWidth)throw Error('Video')
   return [...new Set(files)]
  })
  for(const link of links)assert(fs.existsSync(fileURLToPath(link)),link)
  for(const width of [360,390,720,1280]){
   await p.setViewportSize({width,height:800})
   assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'Overflow at '+width)
  }
  assert.deepEqual(err,[])
  console.log(links.length,'review links and all buttons, images, movie metadata and viewport checks passed.')
 }finally{await b.close()}
})()
