import {HEADER,STRIDE} from '../../packages/manor/wire.ts'
import {test} from 'node:test'
import assert from 'node:assert/strict'
import {once} from 'node:events'
import {setTimeout as wait} from 'node:timers/promises'
import {WebSocket} from 'ws'
import {serve} from './index.ts'
import {ManorLink} from '../client/src/online/manor.ts'
import {HZ, FADE, type Input} from '../../packages/manor/sim.ts'

async function until(check:()=>boolean,reason:string,ms=8000){
  const end=performance.now()+ms
  while(!check()){
    if(performance.now()>end)assert.fail(reason)
    await wait(10)
  }
}

async function withServer(t:test.TestContext,graceMs?:number){
  const {server,lan}=serve(graceMs?{graceMs}:undefined)
  server.listen(0,'127.0.0.1')
  await once(server,'listening')
  const address=server.address()
  assert(address&&typeof address==='object')
  const base=new URL('http://127.0.0.1:'+address.port+'/')
  const restore:(()=>void)[]=[]
  function expose(key:string,value:unknown){
    const old=Object.getOwnPropertyDescriptor(globalThis,key)
    Object.defineProperty(globalThis,key,{value,configurable:true})
    restore.push(()=>old?Object.defineProperty(globalThis,key,old):Reflect.deleteProperty(globalThis,key))
  }
  const sockets:WebSocket[]=[]
  let frames=0,bytes=0
  class LocalSocket extends WebSocket{
    constructor(href:string){
      super(href,{origin:base.origin})
      sockets.push(this)
      this.on('message',(data,binary)=>{
        if(binary&&this===sockets[0]&&data instanceof ArrayBuffer&&data.byteLength===HEADER+STRIDE*32){
          frames++
          bytes+=data.byteLength
        }
      })
      this.on('error',()=>{})
    }
  }
  const get=globalThis.fetch
  expose('WebSocket',LocalSocket)
  expose('window',globalThis)
  expose('location',base)
  expose('fetch',(url:string)=>get(new URL(url,base)))
  const clients:ManorLink[]=[]
  const controls=new Map<ManorLink,Input>()
  const idle:Input={forward:0,strafe:0,sprint:false,raise:false,yaw:0}
  const drive=setInterval(()=>{
    for(const link of clients)link.update(controls.get(link)||idle)
  },1000/HZ)
  t.after(async()=>{
    clearInterval(drive)
    for(const client of clients)client.close()
    for(const ws of sockets)ws.terminate()
    await new Promise<void>(done=>server.close(()=>done()))
    await until(()=>sockets.every(s=>s.readyState===WebSocket.CLOSED),'socket teardown')
    for(const reset of restore)reset()
  })
  function connect(name:string,code='',fill=false){
    const client=new ManorLink(name,code,fill)
    clients.push(client)
    return client
  }
  return {server,lan,base,sockets,clients,controls,idle,connect,stats:()=>({frames,bytes}),resetStats:()=>{frames=bytes=0}}
}

test('32 real manor links start from private lobby, share scoring and motion, recover a seat and hand off host',async t=>{
  const {lan,base,sockets,controls,idle,connect,stats,resetStats}=await withServer(t)
  const host=connect('Lark','',false)
  await until(()=>host.status==='live'&&!!host.link&&host.round.phase==='lobby','creator enters lobby')
  const code=host.code
  assert.match(code,/^[A-Z0-9]{6}$/)
  const peers=[host,...Array.from({length:31},(_,n)=>connect('Guest '+(n+2),code))]
  await until(()=>peers.every(p=>p.status==='live'&&p.house?.members.length===32),'all 32 clients join private lobby')
  assert.equal(host.round.phase,'lobby')
  assert.equal(new Set(peers.map(c=>c.me)).size,32)
  const url=new URL(host.link)
  assert.equal(url.search,'?manor='+code)
  assert.equal(url.hostname,lan[0]||base.hostname)
  const excess=connect('Overflow',code)
  await until(()=>excess.status==='closed','33rd client receives full-room answer')
  assert.match(excess.error,/32/)

  // Host starts once (double click ignored); countdown -> playing
  host.command('start')
  host.command('start')
  await until(()=>peers.every(p=>p.round.phase==='countdown'&&p.round.number===1),'synchronized countdown starts')
  await until(()=>peers.every(p=>p.round.phase==='playing'&&p.players.length===32),'round enters live play',6000)
  assert.equal(host.round.number,1)

  const self=(c:ManorLink)=>c.players.find(p=>p.id===c.me)!
  const p=self(host),q=self(peers[1])
  controls.set(host,{...idle,raise:true,yaw:Math.atan2(q.x-p.x,p.z-q.z)})
  await until(()=>peers.every(c=>c.players.find(x=>x.id===host.me)?.score===1),'one authoritative portrait replicated 32 ways')
  controls.clear()
  for(const peer of peers){
    assert.deepEqual(peer.drain(),[{who:host.me,subject:q.id,via:-1,portrait:{look:'plum.v1',name:q.name,bot:false}}])
    assert.equal(peer.players.find(x=>x.id===host.me)?.directs,1)
    assert.equal(peer.players.find(x=>x.id===q.id)?.framed,1)
  }

  const initial=host.players.map(p=>({...p}))
  for(const peer of peers)controls.set(peer,{...idle,sprint:true,forward:1,yaw:self(peer).z>0?0:Math.PI})
  resetStats()
  const start=performance.now()
  await wait(2000)
  const dt=(performance.now()-start)/1000
  const {frames,bytes}=stats()
  const moved=host.players.filter(p=>{
    const s=initial.find(a=>a.id===p.id)!
    return Math.hypot(s.x-p.x,s.z-p.z)>.5
  })
  assert.equal(moved.length,32)
  assert(frames/dt>=10,'sustained snapshot delivery')
  assert(peers.every(c=>c.players.length===32&&c.status==='live'))
  t.diagnostic('32 simultaneous moving clients, '+(frames/dt).toFixed(1)+' snapshots/s per observer, '+(bytes/dt/1024).toFixed(1)+' KiB/s binary state for that observer')
  controls.clear()

  // Reconnect holds seat and score; host hands off deterministically while away
  const original=host.me
  sockets[0].terminate()
  await until(()=>peers[1].players.length===31&&host.status==='reconnecting','disconnected member gone from play')
  assert.equal(peers[1].isHost,true)
  await until(()=>peers.every(c=>c.players.length===32&&c.status==='live'),'same seat resumes at capacity')
  assert.equal(host.me,original)
  assert.equal(self(host).score,1)
  assert.equal(self(host).directs,1)

  // Explicit leave frees house seat and keeps departed record for board; new guest waits for next round
  host.close()
  await until(()=>peers.slice(1).every(c=>c.players.length===31),'creator leaves without closing the room')
  const replacement=connect('Ambrose',code)
  await until(()=>replacement.status==='live'&&replacement.isWaiting,'fresh mid-round player waits for next soirée')
  assert.equal(peers[1].players.length,31)
})

test('private lifecycle: name validation, duplicate markers, host-only controls, pause/handoff, early end, low-player end, and manual round 2',async t=>{
  const {sockets,controls,idle,connect}=await withServer(t,900)

  // Reject blank/invalid names on server
  const blank=connect('   ','',false)
  await until(()=>blank.status==='closed','blank name refused')
  assert.equal(blank.errorField,'name')
  const bad=connect('***','',false)
  await until(()=>bad.status==='closed','symbol-only name refused')
  assert.equal(bad.errorField,'name')

  // Host creates no-bot house; second & third join without auto-starting; duplicates get seat markers
  const h1=connect('Lark','',false)
  await until(()=>h1.status==='live'&&h1.round.phase==='lobby','host enters lobby')
  assert.equal(h1.isHost,true)
  assert.equal(h1.canStart,false)
  // Host cannot start no-bot house alone
  h1.command('start')
  await until(()=>h1.warnSeq>0,'host warned when alone without bots')
  assert.equal(h1.round.phase,'lobby')

  const h2=connect('Lark',h1.code)
  const h3=connect('Fox',h1.code)
  await until(()=>h1.connectedHumans===3&&h2.status==='live'&&h3.status==='live','three humans in lobby')
  assert.equal(h1.round.phase,'lobby')
  assert.equal(h1.house?.members.find(m=>m.id===h1.me)?.name,'Lark (#1)')
  assert.equal(h1.house?.members.find(m=>m.id===h2.me)?.name,'Lark (#2)')
  assert.equal(h1.house?.members.find(m=>m.id===h3.me)?.name,'Fox')

  // Non-host cannot start
  h2.command('start')
  await until(()=>h2.warnSeq>0,'non-host start rejected')
  assert.equal(h1.round.phase,'lobby')

  // Host starts -> countdown -> playing
  h1.command('start')
  await until(()=>h1.round.phase==='countdown'&&h2.round.phase==='countdown','countdown begins')
  await wait(300)
  assert.equal(h1.players.find(p=>p.id===h1.me)?.fade,FADE,'no fade drain during countdown')
  await until(()=>h1.round.phase==='playing'&&h2.round.phase==='playing'&&h3.round.phase==='playing','playing begins',5000)

  // Non-host pause rejected; host pause freezes clock and fade
  h2.command('pause')
  await until(()=>h2.warnSeq>=2,'non-host pause rejected')
  assert.equal(h1.round.phase,'playing')
  h1.command('pause')
  await until(()=>h1.round.phase==='paused'&&h2.round.phase==='paused'&&h3.round.phase==='paused','paused for all')
  const frozenLeft=h2.round.left
  const frozenFade=h2.players.find(p=>p.id===h2.me)!.fade
  controls.set(h2,{...idle,forward:1,raise:true})
  await wait(350)
  assert.equal(h2.round.left,frozenLeft,'clock stays frozen while paused')
  assert.equal(h2.players.find(p=>p.id===h2.me)!.fade,frozenFade,'fade stays frozen while paused')
  controls.clear()

  // Mid-round invitee joins while paused as Waiting for next soirée
  const late=connect('Iris',h1.code)
  await until(()=>late.status==='live'&&late.isWaiting,'late arrival waits for next soirée')
  assert.equal(h2.players.length,3)

  // Host leaves while paused -> deterministic handoff to h2 (lowest active seat)
  h1.close()
  await until(()=>h2.isHost&&h3.house?.hostId===h2.me,'host handoff while paused')
  h2.command('resume')
  await until(()=>h2.round.phase==='playing'&&h3.round.phase==='playing','new host resumes round')

  // Early end preserves departed player (h1) as Left and records no official winner
  h2.command('end')
  await until(()=>h2.round.phase==='results'&&h3.round.phase==='results'&&late.round.phase==='results','ended early to results')
  assert.equal(h2.round.endReason,'early')
  assert.equal(h2.round.board.length,3,'late waiter not on finished round board')
  assert.equal(h2.round.board.find(r=>r.id===h1.me)?.left,true,'departed player marked Left')

  // Manual second round includes late waiter (Iris) with zeroed stats
  h2.command('start')
  await until(()=>h2.round.phase==='playing'&&late.round.phase==='playing'&&late.players.length===3,'round 2 playing with Iris included',6000)
  assert.equal(h2.round.number,2)
  assert.equal(late.isWaiting,false)
  assert(late.players.every(p=>p.score===0&&p.directs===0&&p.banks===0&&p.framed===0&&p.fades===0))

  // Drop h3 so 2 active remain (h2 + late). Simulate late unexpectedly disconnecting without returning:
  // during grace window, round holds (no clock/fade drain), then ends cleanly as not_enough_players.
  h3.close()
  await until(()=>h2.players.length===2,'two active remain')
  const lateSocket=sockets[sockets.length-1]
  // Prevent client auto-retry so the grace window actually expires (simulating tab closed / network dead)
  ;(late as unknown as {status:string}).status='closed'
  lateSocket.terminate()
  await until(()=>(h2.house?.holdSeconds??0)>0,'low-player hold activates during grace window')
  const heldLeft=h2.round.left
  const heldFade=h2.players.find(p=>p.id===h2.me)!.fade
  await wait(250)
  assert.equal(h2.round.left,heldLeft,'no clock drain during low-player hold')
  assert.equal(h2.players.find(p=>p.id===h2.me)!.fade,heldFade,'no fade drain during low-player hold')
  await until(()=>h2.round.phase==='results'&&h2.round.endReason==='not_enough_players','ends cleanly as not_enough_players after grace',4000)

  // Empty house expires after reconnect window
  h2.close()
  await wait(1100)
  const gone=connect('After',h1.code)
  await until(()=>gone.status==='closed','empty house expired')
  assert.equal(gone.errorField,'code')
})
