import {HEADER,STRIDE} from '../../packages/manor/wire.ts'
import {test} from 'node:test'
import assert from 'node:assert/strict'
import {once} from 'node:events'
import {setTimeout as wait} from 'node:timers/promises'
import {WebSocket} from 'ws'
import {serve} from './index.ts'
import {ManorLink} from '../client/src/online/manor.ts'
import {HZ, type Input} from '../../packages/manor/sim.ts'

async function until(check:()=>boolean,reason:string,ms=6000){
  const end=performance.now()+ms
  while(!check()){
    if(performance.now()>end)assert.fail(reason)
    await wait(10)
  }
}

test('32 real manor links share scoring and motion, recover a seat and keep playing after the creator leaves',async t=>{
  const {server,lan}=serve()
  server.listen(0,'127.0.0.1')
  await once(server,'listening')
  const address=server.address()
  assert(address&&typeof address==='object')
  const base=new URL('http://127.0.0.1:'+address.port+'/')

  // Node supplies the browser's timer and location APIs for this test. All
  // clients use the production decoder, predictor, real HTTP and WebSockets.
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
  function connect(name:string,code=''){
    const client=new ManorLink(name,code,false,name==='Guest 2'?'iris.v1':'plum.v1')
    clients.push(client)
    return client
  }
  const idle:Input={forward:0,strafe:0,sprint:false,raise:false,yaw:0}
  const controls=new Map<ManorLink,Input>()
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
  const host=connect('Lark')
  await until(()=>host.status==='live'&&!!host.link,'creator enters')
  const code=host.code
  assert.match(code,/^[A-Z0-9]{6}$/)
  const peers=[host,...Array.from({length:31},(_,n)=>connect('Guest '+(n+2),code))]
  await until(()=>peers.every(p=>p.status==='live'&&p.players.length===32),'all 32 clients receive the full roster')
  assert.equal(new Set(peers.map(c=>c.me)).size,32)
  const url=new URL(host.link)
  assert.equal(url.search,'?manor='+code)
  assert.equal(url.hostname,lan[0]||base.hostname)
  const excess=connect('Overflow',code)
  await until(()=>excess.status==='closed','33rd client receives full-room answer')
  assert.match(excess.error,/32/)
  const self=(c:ManorLink)=>c.players.find(p=>p.id===c.me)!
  const p=self(host),q=self(peers[1])
  controls.set(host,{...idle,raise:true,yaw:Math.atan2(q.x-p.x,p.z-q.z)})
  await until(()=>peers.every(c=>c.players.find(x=>x.id===host.me)?.score===1),'one authoritative portrait replicated 32 ways')
  controls.clear()
  for(const peer of peers){
    assert.equal(peer.players.find(a=>a.id===q.id)?.look,'iris.v1')
    assert.deepEqual(peer.drain(),[{who:host.me,subject:q.id,via:-1,portrait:{look:'iris.v1',name:'Guest 2',bot:false}}])
    assert.deepEqual(peer.drain(),[])
  }
  const initial=host.players.map(p=>({...p}))
  for(const peer of peers)controls.set(peer,{...idle,sprint:true,forward:1,yaw:self(peer).z>0?0:Math.PI})
  frames=bytes=0
  const start=performance.now()
  await wait(2000)
  const dt=(performance.now()-start)/1000
  const moved=host.players.filter(p=>{
    const start=initial.find(a=>a.id===p.id)!
    return Math.hypot(start.x-p.x,start.z-p.z)>.5
  })
  assert.equal(moved.length,32)
  assert(frames/dt>=10,'sustained snapshot delivery')
  assert(peers.every(c=>c.players.length===32&&c.status==='live'))
  t.diagnostic('32 simultaneous moving clients, '+(frames/dt).toFixed(1)+' snapshots/s per observer, '+(bytes/dt/1024).toFixed(1)+' KiB/s binary state for that observer')
  controls.clear()
  const original=host.me
  sockets[0].terminate()
  await until(()=>peers[1].players.length===31&&host.status==='reconnecting','disconnected member gone from play')
  await until(()=>peers.every(c=>c.players.length===32&&c.status==='live'),'same seat resumes at capacity')
  assert.equal(host.me,original)
  assert.equal(self(host).score,1)
  assert.equal(self(host).look,'plum.v1')
  host.close()
  await until(()=>peers.slice(1).every(c=>c.players.length===31),'creator leaves without closing the room')
  const replacement=connect('Ambrose',code)
  await until(()=>replacement.status==='live'&&peers[1].players.length===32,'fresh player enters vacated seat')
  assert.equal(self(replacement).score,0)
  assert.equal(peers[1].players.find(p=>p.id===replacement.me)?.name,'Ambrose')
})
