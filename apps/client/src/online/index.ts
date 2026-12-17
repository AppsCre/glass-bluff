import config from '../../../../production/baseline.json'
import {angleDelta,idle,move,routes,step} from '../../../../packages/rules/index.ts'
import type {Body,ClientPacket,Cue,Input,Match,Pair,Proof,Seat,ServerPacket,View} from '../../../../production/contracts.ts'

type Status = 'connecting'|'waiting'|'playing'|'result'|'rejoining'|'closed'
const failures={
  gone:'This room has closed. Start a new duel.',
  full:'Both seats are taken.',
  expired:'The invitation or return window has expired.',
  version:'This room needs a different version. Refresh to update.',
  busy:'All rooms are busy. Try again shortly.',
  invalid:'That room invitation could not be verified.',
  disconnect:'Your friend left the salon.'
}
const storageKey='glass-bluff-seat'
const tickMs=1000/config.duel.hz
const socketUrl=import.meta.env.VITE_ROOM_URL || (location.protocol==='https:'?'wss://':'ws://')+location.host+'/rooms'

function savedSeat():{code:string,token:string}|null{
  try{return JSON.parse(sessionStorage.getItem(storageKey)||'null')}catch{return null}
}
export function resumableRoom(){
  const page=performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming|undefined
  return page?.type==='reload'?savedSeat()?.code:undefined
}

export class FriendRoom {
  state:Match|null=null
  me:Seat=0
  status:Status='connecting'
  error=''
  code=''
  link=''
  ping=0
  here:Pair<boolean>=[false,false]
  ready:Pair<boolean>=[false,false]
  again:Pair<boolean>=[false,false]
  incoming=false
  proof:Proof|null=null
  private token=''
  private socket?:WebSocket
  private handshake=0
  private heartbeat=0
  private retry=0
  private deadline=0
  private received=0
  private seq=0
  private pending:Input[]=[]
  private cues:Cue[]=[]
  private latest:Match|null=null
  private from:Body|null=null

  constructor(code?:string){
    this.code=code?.trim().toUpperCase()||''
    if(this.code && this.code===resumableRoom()) this.token=savedSeat()?.token||''
    this.connect()
  }

  private send(packet:ClientPacket) {
    if(this.socket?.readyState===WebSocket.OPEN) this.socket.send(JSON.stringify(packet))
  }
  private connect(){
    let ws:WebSocket
    try {ws=this.socket=new WebSocket(socketUrl)}
    catch {this.finish('Friend rooms are unavailable here.');return}
    this.handshake=window.setTimeout(()=>ws.close(),6000)
    ws.onopen=()=>{
      this.send({t:'hello', protocol:1, build:config.revision, board:config.revision,
        action:this.token?'resume':this.code?'join':'create',code:this.code||undefined,token:this.token||undefined})
    }
    ws.onmessage=e=>{
      try{ this.receive(JSON.parse(e.data)) }
      catch{ this.finish('The room sent an unreadable update.') }
    }
    ws.onclose=()=>{
      window.clearTimeout(this.handshake)
      window.clearInterval(this.heartbeat)
      if(this.status==='closed') return
      const now=performance.now()
      if(!this.token) return this.finish('Friend rooms are offline. Play the house or try again.')
      if(!this.deadline) this.deadline=now+config.net.rejoinSeconds*1000
      if(now>=this.deadline) return this.finish('The room connection was lost.')
      this.status='rejoining'
      this.cues=[]
      this.retry=window.setTimeout(()=>this.connect(),550)
    }
  }
  private async invite(){
    const og=(globalThis as typeof globalThis & {og?:{invite?:{link?:(c:string)=>string|null}}}).og
    if(og?.invite?.link || location.hostname.endsWith('.opengame.gg')){
      this.link=og?.invite?.link?.(this.code)||''
      return
    }
    const url=new URL(location.pathname,location.origin)
    url.searchParams.set('join',this.code)
    this.link=url.href
    if(['localhost','127.0.0.1','[::1]'].includes(url.hostname)){
      try{
        const {address}=await (await fetch('/rooms/lan')).json()
        if(address && /^\d+\.\d+\.\d+\.\d+$/.test(address)){
          url.hostname=address
          this.link=url.href
        }
      }catch{ /* Leave the local link usable in another tab. */ }
    }
  }
  private receive(msg:ServerPacket){
    if(this.status==='closed')return
    switch(msg.t){
      case 'error': return this.finish(failures[msg.reason])
      case 'seat': {
        this.me=msg.me; this.code=msg.code; this.token=msg.token
        this.deadline=0
        window.clearTimeout(this.handshake)
        try{sessionStorage.setItem(storageKey,JSON.stringify({code:this.code,token:this.token}))}catch{}
        void this.invite()
        this.latest=null
        this.accept(msg.view)
        const ping=()=>this.send({t:'ping',clientMs:performance.now()})
        ping()
        this.heartbeat=window.setInterval(ping,1500)
        return
      }
      case 'presence':
        this.here=msg.here;this.ready=msg.ready;this.again=msg.again
        return
      case 'snap': return this.accept(msg.view)
      case 'event':
        if(msg.cue.name==='warn') this.incoming=msg.cue.mode!=='end'
        if(this.cues.length>=100) this.cues.shift()
        this.cues.push(msg.cue)
        return
      case 'proof':this.proof=msg.proof;return
      case 'pong':{
        const sample=performance.now()-msg.clientMs
        this.ping=Math.round(this.ping ? this.ping*.8+sample*.2 : sample)
        return
      }
    }
  }

  private accept(v:View) {
    const {me,players,ack,proof,lock,incoming,...common}=v
    const opponent=me===0?1:0
    const prev=this.latest
    const same=prev?.phase==='live'&&v.phase==='live'&&prev.set===v.set&&prev.round===v.round&&prev.attempt===v.attempt
    this.from=same?this.state?.players[opponent]??null:null
    this.latest={...common,players:proof?.poses??[
      {...players[0],lock:me===0?lock:null},
      {...players[1],lock:me===1?lock:null}
    ]}
    this.received=performance.now()
    this.proof=proof
    this.incoming=incoming
    this.pending=same?this.pending.filter(i=>i.seq>ack):[]
    this.status=v.phase==='waiting'?'waiting':v.phase==='rejoin'?'rejoining':v.phase==='result'?'result':'playing'
    this.renderState()
  }

  // Predict only local physical response. Scores, warning and progress always come from the room.
  private renderState(){
    const m=this.latest
    if(!m || m.phase!=='live'){this.state=m;return}
    const opponent=this.me===0?1:0
    const remote=m.players[opponent]
    const displayed:[Body,Body]=[...m.players]
    if(this.from){
      const t=Math.min(1,(performance.now()-this.received)*config.net.snapHz/1000)
      const dx=remote.p[0]-this.from.p[0],dy=remote.p[1]-this.from.p[1]
      if(Math.hypot(dx,dy)<.4) displayed[opponent]={...remote,
        p:move(this.from.p,[dx*t,dy*t]),facing:this.from.facing+t*angleDelta(remote.facing,this.from.facing)}
      if(t===1)this.from=null
    }
    let predicted=m
    for(const i of this.pending) {
      const yours={...i,tick:predicted.tick+1}
      const neutral=idle(predicted)
      predicted=step(predicted,this.me===0?[yours,neutral]:[neutral,yours]).state
    }
    const local=predicted.players[this.me]
    const committed=m.players[this.me].lock
    const path=committed && local.lock?.route===committed.route
      && routes(local.p,displayed[opponent].p,opponent).find(c=>c.route===committed.route)
    const aligned=path && Math.abs(angleDelta(local.facing,path.bearing))<=config.duel.halfAngleDeg*Math.PI/180
    displayed[this.me]={...local,lock:committed&&path&&aligned?{...committed,...path}:null}
    this.state={...m,players:displayed}
  }

  update(input:Input){
    const m=this.latest
    if(!m||m.phase!=='live'||this.status!=='playing') return
    const elapsed=performance.now()-this.received
    const offset=Math.min(6,config.net.lead+Math.round((elapsed+this.ping/2)/tickMs))
    const packet:Input={...input,set:m.set,round:m.round,attempt:m.attempt,tick:m.tick+offset,seq:++this.seq}
    if(this.socket?.readyState===WebSocket.OPEN && this.socket.bufferedAmount<16*1024){
      this.send({t:'input',input:packet})
      this.pending.push(packet)
      if(this.pending.length>12) this.pending.shift()
    }
    this.renderState()
  }
  vote(){
    if(!this.state || (this.status!=='waiting'&&this.status!=='result')) return
    const {set,round,attempt}=this.state
    this.send({t:this.status==='result'?'again':'ready',epoch:{set,round,attempt}})
  }
  drain(){const out=this.cues;this.cues=[];return out}
  close(){
    this.send({t:'leave',epoch:{set:this.state?.set??0,round:this.state?.round??0,attempt:this.state?.attempt??0}})
    this.finish('')
  }
  private finish(message:string){
    this.error=message
    this.status='closed'
    window.clearTimeout(this.handshake)
    window.clearInterval(this.heartbeat)
    window.clearTimeout(this.retry)
    this.socket?.close()
    try{if(this.token && savedSeat()?.token===this.token)sessionStorage.removeItem(storageKey)}catch{}
    this.token=''
    this.cues=[]
    this.incoming=false
  }
}
