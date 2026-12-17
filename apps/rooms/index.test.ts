import {test} from 'node:test'
import assert from 'node:assert/strict'
import {once} from 'node:events'
import {WebSocket} from 'ws'
import {serve} from './index.ts'
import config from '../../production/baseline.json' with {type:'json'}
import type {ClientPacket,ServerPacket,View} from '../../production/contracts.ts'

const wait=(ms:number)=>new Promise(resolve=>setTimeout(resolve,ms))
async function until(condition:()=>unknown, message:string){
  const deadline=performance.now()+5000
  while(!condition()){
    if(performance.now()>deadline)assert.fail(message)
    await wait(10)
  }
}

test('two real sockets share one verdict, rotate reconnect secrets and retain earned points',async t=>{
  const {server}=serve()
  server.listen(0,'127.0.0.1')
  await once(server,'listening')
  const listening=server.address()
  assert.ok(listening && typeof listening==='object')
  const address='127.0.0.1:'+listening.port
  const clients:WebSocket[]=[]
  t.after(()=>{
    for(const client of clients) client.terminate()
    server.close()
  })

  function open(action:'create'|'join'|'resume',code?:string,token?:string){
    const ws=new WebSocket('ws://'+address+'/rooms',{origin:'http://'+address})
    clients.push(ws)
    const messages:ServerPacket[]=[]
    let view:View
    const send=(m:ClientPacket)=>ws.send(JSON.stringify(m))
    ws.on('open',()=>send({t:'hello',protocol:1,board:config.revision,build:'test',action,code,token}))
    ws.on('message',raw=>{
      const m:ServerPacket=JSON.parse(raw.toString())
      if(m.t==='snap'||m.t==='seat')view=m.view
      if(m.t!=='snap')messages.push(m)
    })
    return {ws,send,messages,get view(){return view},get seat(){return messages.find(m=>m.t==='seat')}}
  }
  const a=open('create')
  await until(()=>a.seat,'host connected')
  assert.ok(a.seat)
  const code=a.seat.code
  const b=open('join',code)
  await until(()=>b.seat,'guest seated')
  assert.ok(b.seat)
  assert.notEqual(a.seat.me,b.seat.me)
  assert.notEqual(a.seat.token,b.seat.token)
  const c=open('join',code)
  await until(()=>c.messages.length,'full lobby refused')
  assert.deepEqual(c.messages[0],{t:'error',reason:'full'})
  const epoch={set:1,round:1,attempt:0}
  a.send({t:'ready',epoch})
  b.send({t:'ready',epoch})
  await until(()=>a.view.phase==='live'&&b.view.phase==='live','both in live play')
  const capture=setInterval(()=>{
    for(const seat of [a,b]){
      const v=seat.view
      if(v.phase!=='live') continue
      const move=v.players[v.me].p[1]<9.5
      const input={...epoch,seq:v.tick+2,dx:0 as const,aim16:0}
      seat.send({t:'input',input:{...input,tick:v.tick+2,dy:move?1:0,moved:move,raise:!move&&v.me===0}})
    }
  },16)
  try{
    await until(()=>a.view.phase==='reveal'&&b.view.phase==='reveal','both receive proof')
  }finally{ clearInterval(capture) }
  assert.equal(a.view.proof?.outcome.kind,'portrait')
  assert.deepEqual(a.view.scores,[1,0])
  assert.deepEqual(a.view.proof,b.view.proof)
  assert.equal(a.messages.filter(m=>m.t==='proof').length,1)
  assert.ok(b.messages.some(m=>m.t==='event' && m.cue.name==='warn' && m.cue.mode==='begin'))
  assert.ok(!b.messages.some(m=>m.t==='event' && m.cue.name==='hold'))
  const token=b.seat.token
  b.ws.close()
  await until(()=>a.view.phase==='rejoin','paused on loss')
  const stale=open('resume',code,'A'.repeat(32))
  await until(()=>stale.messages.length,'bad token rejected')
  assert.deepEqual(stale.messages[0],{t:'error',reason:'expired'})
  const back=open('resume',code,token)
  await until(()=>back.seat&&a.view.phase==='countdown','seat reconnected')
  assert.ok(back.seat)
  assert.notEqual(back.seat.token,token)
  assert.deepEqual(back.view.scores,[1,0])
  assert.equal(back.view.round,2)
  assert.equal(back.view.attempt,1)
  back.send({t:'leave',epoch})
  await until(()=>a.ws.readyState===WebSocket.CLOSED,'explicit leave closes room')
})
