// Capture successive real frames immediately after the game's draw callback.
const {chromium}=require('playwright')
const {spawn}=require('node:child_process')
const {once}=require('node:events')
const assert=require('node:assert/strict')
;(async()=>{
 const browser=await chromium.launch({channel:'chrome',headless:true})
 const movie=spawn('ffmpeg',['-hide_banner','-loglevel','error','-f','image2pipe','-framerate','24','-vcodec','mjpeg','-i','-','-an','-c:v','libx264','-threads','3','-pix_fmt','yuv420p','-crf','20','-movflags','+faststart','-y','evidence/house-tour.mp4'],{stdio:['pipe','ignore','inherit']})
 const closed=once(movie,'exit')
 try{
  const p=await browser.newPage({viewport:{width:1280,height:720}})
  await p.goto(process.env.SALON_URL||'http://127.0.0.1:8787/')
  const click=a=>p.locator('[data-house="'+a+'"]').first().click()
  await click('modes');await click('empty')
  await p.waitForFunction(()=>manorState().frames>5)
  const errors=[]
  p.on('pageerror',e=>errors.push(e.message))
  for(const [id,turn] of [[4,106],[0,155],[1,-151],[2,94],[14,-151],[16,153]]){
   await p.keyboard.press('p')
   await p.locator('#visit').selectOption(String(id))
   await click('visit')
   const n=await p.evaluate(()=>manorState().frames)
   await p.waitForFunction(n=>manorState().frames>n+15,n)
   const parts=await p.evaluate(async turn=>{
    const canvas=document.getElementById('houseview')
    const next=()=>new Promise(resolve=>requestAnimationFrame(resolve))
    canvas.dispatchEvent(new MouseEvent('mousedown',{button:2}))
    let prev=0,previousWheel=0
    const data=[]
    for(let i=0;i<64;i++){
     const x=Math.round(-turn*.5*Math.cos(Math.PI*i/63))
     window.dispatchEvent(new MouseEvent('mousemove',{movementX:x-prev}))
     const wheel=Math.round(-224*(1-Math.cos(Math.PI*i/63))*.5)
     canvas.dispatchEvent(new WheelEvent('wheel',{deltaY:wheel-previousWheel,cancelable:true}))
     previousWheel=wheel
     prev=x
     await next()
     if(i===0)for(let j=0;j<8;j++)await next()
     data.push(canvas.toDataURL('image/jpeg',.95).split(',')[1])
    }
    window.dispatchEvent(new MouseEvent('mouseup',{button:2}))
    return data
   },turn)
   assert(parts.every(frame=>frame.length>64000),'blank frame')
   assert(new Set(parts).size>50)
   for(const frame of parts)if(!movie.stdin.write(Buffer.from(frame,'base64')))await once(movie.stdin,'drain')
   console.log(id,parts.length,await p.evaluate(()=>manorState().yaw))
  }
  assert.deepEqual(errors,[])
 }finally{movie.stdin.end();await browser.close();assert.equal((await closed)[0],0)}
})()
