import {createServer} from 'node:http'
import {readFile} from 'node:fs/promises'
import {networkInterfaces} from 'node:os'
import {randomInt} from 'node:crypto'
import {fileURLToPath, pathToFileURL} from 'node:url'
import {extname, join} from 'node:path'
import {WebSocketServer,WebSocket} from 'ws'
import config from '../../production/baseline.json' with {type:'json'}
import type {Seat} from '../../production/contracts.ts'
import {Room, reject} from './room.ts'
import {ManorRegistry} from './manor.ts'

const {duel,net}=config
const publicRoot=fileURLToPath(new URL('../../dist/client/',import.meta.url))
const mime:Record<string,string>={
  '.html':'text/html; charset=utf-8', '.js':'text/javascript', '.css':'text/css',
  '.json':'application/json', '.svg':'image/svg+xml', '.png':'image/png', '.webp':'image/webp',
  '.woff2':'font/woff2', '.wasm':'application/wasm', '.glb':'model/gltf-binary', '.jpg':'image/jpeg',
  '.wav':'audio/wav', '.mp3':'audio/mpeg', '.ogg':'audio/ogg', '.m4a':'audio/mp4', '.mp4':'video/mp4', '.woff':'font/woff'
}
const alphabet='ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
function roomCode() {
  return Array.from({length:6},()=>alphabet[randomInt(alphabet.length)]).join('')
}

export function serve(opts?:{graceMs?:number}){
  const rooms=new Map<string,Room>()
  const manors=new ManorRegistry(roomCode,opts?.graceMs)
  const origins=(process.env.ROOM_ORIGINS||'').split(',').map(x=>x.trim()).filter(Boolean)
  const lan=Object.entries(networkInterfaces())
    .sort(([a],[b])=>Number(!/^(en\d|eth|wl)/.test(a))-Number(!/^(en\d|eth|wl)/.test(b)))
    .flatMap(([,nics])=>nics||[])
    .filter(n=>n.family==='IPv4'&&!n.internal&&/^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(n.address))
    .map(n=>n.address)
  const loopback=['localhost','127.0.0.1','[::1]']
  const localHosts=[...loopback,...lan]
  const server=createServer(async (req,res)=>{
    res.setHeader('X-Content-Type-Options','nosniff')
    res.setHeader('Cache-Control','no-store')
    if(req.method!=='GET'&&req.method!=='HEAD') return res.writeHead(405).end()
    try {
      const url=new URL(req.url||'/', 'http://localhost')
      if(url.pathname==='/rooms/health') return res.writeHead(200).end('ok')
      if(url.pathname==='/rooms/lan'){
        const host=new URL('http://'+req.headers.host)
        // Only a player on the host computer needs a substitute for "localhost".
        const local=loopback.includes(host.hostname)&&['::1','127.0.0.1','::ffff:127.0.0.1'].includes(req.socket.remoteAddress||'')
        return res.writeHead(200,{'Content-Type':'application/json'}).end(JSON.stringify({address:local?lan[0]||'':''}))
      }
      const path=url.pathname==='/'?'index.html':decodeURIComponent(url.pathname.slice(1))
      const type=mime[extname(path)]
      if(!type||path.split('/').some(p=>!p||p.startsWith('.')||p.includes('\\'))) return res.writeHead(404).end()
      const content=await readFile(join(publicRoot,path))
      res.setHeader('Content-Type',type)
      if(path.startsWith('assets/')) res.setHeader('Cache-Control','public, max-age=31536000, immutable')
      res.end(content)
    }catch{ res.writeHead(404).end('No file in the client build.') }
  })

  const wss=new WebSocketServer({noServer:true,maxPayload:net.maxInboundBytes,perMessageDeflate:false})
  const attempts=new Map<string,{since:number,n:number}>()
  const alive=new Map<WebSocket,number>()
  server.on('upgrade',(req,socket,head)=>{
    const origin=req.headers.origin
    let allowed=!!origin && origins.includes(origin)
    if(!origins.length && origin){
      try {
        const url=new URL(origin)
        allowed=localHosts.includes(url.hostname) && origin===url.origin &&
          url.host===req.headers.host && (url.protocol==='http:'||url.protocol==='https:')
      }catch{allowed=false}
    }
    if(!allowed || (req.url!=='/rooms' && req.url!=='/manor')) return socket.destroy()
    const ip=req.url+'@'+req.socket.remoteAddress
    const now=performance.now()
    const count=attempts.get(ip)
    if(!count||now-count.since>60000) attempts.set(ip,{since:now,n:1})
    else if(++count.n>(req.url==='/manor'?128:60)) return socket.destroy()
    wss.handleUpgrade(req,socket,head,ws=>wss.emit('connection',ws,req))
  })
  wss.on('connection',(ws,req)=>{
    alive.set(ws,performance.now())
    ws.on('pong',()=>alive.set(ws,performance.now()))
    ws.on('error',()=>ws.terminate())
    ws.on('close',()=>alive.delete(ws))
    if(req.url==='/manor') return manors.connect(ws)
    let room:Room|undefined, seat:Seat|undefined
    let since=performance.now(), inputs=0, controls=0
    const helloDeadline=setTimeout(()=>{if(seat===undefined) reject(ws,'expired')},5000)
    ws.on('close',()=>{
      clearTimeout(helloDeadline)
      if(seat!==undefined) room?.dropped(seat,ws)
    })
    ws.on('message',(raw,isBinary)=>{
      if(ws.readyState!==WebSocket.OPEN) return
      if(isBinary) return reject(ws,'invalid')
      let msg:Record<string,unknown>
      try{ msg=JSON.parse(raw.toString()) }
      catch{return reject(ws,'invalid')}
      if(!msg||typeof msg!=='object') return reject(ws,'invalid')
      const now=performance.now()
      if(now-since>=1000){since=now; inputs=controls=0}
      if(msg.t==='input'?++inputs>net.maxInputHz:++controls>20) return reject(ws,'invalid')
      if(room && seat!==undefined) return room.receive(seat,msg)
      if(msg.t!=='hello') return reject(ws,'invalid')
      if(msg.protocol!==config.protocol || msg.board!==config.revision) return reject(ws,'version')
      if(msg.action==='create'){
        if(rooms.size>=128) return reject(ws,'busy')
        let code=roomCode()
        while(rooms.has(code)) code=roomCode()
        room=new Room(code,()=>rooms.delete(code))
        rooms.set(code,room)
      }else if(msg.action==='join'||msg.action==='resume'){
        if(typeof msg.code!=='string' || !/^[A-Z0-9]{6}$/.test(msg.code)) return reject(ws,'invalid')
        if(msg.action==='resume' && (typeof msg.token!=='string'||msg.token.length!==32)) return reject(ws,'invalid')
        room=rooms.get(msg.code)
      }else return reject(ws,'invalid')
      if(!room) return reject(ws,'gone')
      seat=room.connect(ws,msg.action==='resume'?msg.token as string:undefined)
      clearTimeout(helloDeadline)
    })
  })
  const heartbeat=setInterval(()=>{
    const now=performance.now()
    for(const [ip,count] of attempts) if(now-count.since>60000) attempts.delete(ip)
    for (const [ws,when] of alive) {
      if(now-when>=6000) ws.terminate()
      else if(ws.readyState===WebSocket.OPEN) ws.ping()
    }
  },2000)
  let last=performance.now()
  const ms=1000/duel.hz
  const clock=setInterval(()=>{
    const now=performance.now()
    const due=Math.floor((now-last)/ms)
    if(!due)return
    last+=due*ms
    for(let i=0;i<(due>6?1:due);i++)for(const room of rooms.values()) room.advance(now,due>6)
    manors.advance(now)
  },Math.floor(ms/2))
  clock.unref()
  heartbeat.unref()
  server.once('close',()=>{
    clearInterval(clock)
    clearInterval(heartbeat)
    for(const room of rooms.values()) room.end('disconnect')
    manors.close()
    wss.close()
  })
  return {server,lan}
}

if(process.argv[1] && pathToFileURL(process.argv[1]).href===import.meta.url){
  const {server,lan}=serve()
  const port=Number(process.env.PORT||8787)
  const host=process.env.HOST||'0.0.0.0'
  server.listen(port,host,()=>{
    console.log('Silver Salon   http://localhost:'+port)
    if(host==='0.0.0.0') for(const address of lan) console.log('LAN            http://'+address+':'+port)
  })
}
