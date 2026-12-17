// The only match authority. The wire never carries the remote player's input.
import { randomBytes } from 'node:crypto'
import { WebSocket } from 'ws'
import { createMatch, idle, step, view } from '../../packages/rules/index.ts'
import config from '../../production/baseline.json' with { type: 'json' }
import type { Epoch, Input, Match, Proof, Seat, ServerPacket } from '../../production/contracts.ts'

const seats = [0,1] as const
const {net, duel} = config
type Reason = Extract<ServerPacket,{t:'error'}>['reason']

export function send(ws:WebSocket, packet:ServerPacket) {
  if (ws.readyState !== WebSocket.OPEN) return
  if (ws.bufferedAmount > 256 * 1024) return ws.terminate()
  // Never queue obsolete simulation frames behind unacknowledged reliable bytes.
  if (ws.bufferedAmount > 32 * 1024 && packet.t === 'snap' && packet.view.phase === 'live') return
  ws.send(JSON.stringify(packet))
}
export function reject(ws:WebSocket, reason:Reason) {
  send(ws,{t:'error',reason})
  ws.close(4000,reason)
}
const uint = (value:unknown) => typeof value === 'number' && Number.isSafeInteger(value) && value >= 0
const valid = (m:Match, x:Epoch) => x && x.set === m.set && x.round === m.round && x.attempt === m.attempt
const secret = () => randomBytes(24).toString('base64url')
function channel(){
  return {ws:null as WebSocket|null, token:'', seq:0, ack:0, ready:false, again:false,
    pending:new Map<number,Input>(), held:null as Input|null}
}
type Channel = ReturnType<typeof channel>

function acceptInput(ch:Channel, m:Match, i:Input) {
  if (m.phase !== 'live' || !valid(m,i) || !uint(i.seq) || i.seq<=ch.seq ||
      !uint(i.tick) || i.tick < m.tick-net.offlineAfterTicks || i.tick > m.tick + 6 ||
      !uint(i.aim16) || i.aim16>65535 || ![-1,0,1].includes(i.dx) || ![-1,0,1].includes(i.dy) ||
      typeof i.raise !== 'boolean' || typeof i.moved !== 'boolean') return
  ch.seq = i.seq
  const tick = Math.max(m.tick+1, i.tick)
  const previous = ch.pending.get(tick)
  // Preserve a tap or release even if several changes land on one tick.
  const moved = !!(i.moved || previous?.moved || previous?.dx || previous?.dy)
  ch.pending.set(tick,{tick,seq:i.seq, set:m.set,round:m.round,attempt:m.attempt,
    dx:i.dx,dy:i.dy,aim16:i.aim16,raise:i.raise && previous?.raise !== false,moved})
}

function take(ch:Channel, m:Match):Input {
  const tick = m.tick+1
  const i=ch.pending.get(tick)
  ch.pending.delete(tick)
  if (i && i.seq>ch.ack) {
    ch.held=i
    ch.ack=i.seq
  }
  if (!ch.held || tick-ch.held.tick>=net.offlineAfterTicks) return idle(m)
  return {...ch.held, tick}
}

export class Room {
  readonly code:string
  readonly players = [channel(),channel()] as const
  state:Match = {...createMatch(),phase:'waiting'}
  proof:Proof|null=null
  expires=performance.now()+net.roomIdleSeconds*1000
  deadline=0
  private reconnectUsed=false
  private resumedPhase:Match['phase']='waiting'
  private onEnd:()=>void
  private ended=false
  constructor(code:string,onEnd:()=>void){
    this.code=code
    this.onEnd=onEnd
  }
  connect(ws:WebSocket,token?:string):Seat|undefined {
    const resume=token!==undefined
    const seat=seats.find(s=>resume ? this.players[s].token===token : !this.players[s].token)
    if (seat===undefined || this.players[seat].ws || this.ended ||
        (resume && (!this.deadline || this.deadline < performance.now())) ||
        (!resume && this.state.phase!=='waiting')) {
      reject(ws,resume?'expired':'full')
      return
    }
    const ch=this.players[seat]
    Object.assign(ch,channel(),{ws,token:secret()})
    if (resume && !this.players.some(p=>p.token&&!p.ws)) {
      this.deadline=0
      if (this.resumedPhase==='countdown') this.restartExchange()
      else this.state={...this.state,phase:this.resumedPhase}
    }
    this.expires=performance.now()+net.roomIdleSeconds*1000
    send(ws,{t:'seat',code:this.code,me:seat,token:ch.token,view:this.snapshot(seat)})
    this.presence()
    this.broadcast()
    return seat
  }
  private presence() {
    const [a,b]=this.players
    for (const {ws} of this.players) if(ws)
      send(ws,{t:'presence',here:[!!a.ws,!!b.ws],ready:[a.ready,b.ready],again:[a.again,b.again]})
  }
  private snapshot(seat:Seat) {
    return view(this.state,seat,this.players[seat].ack,this.proof)
  }
  private broadcast() {
    for(const s of seats) {
      const {ws}=this.players[s]
      if(ws) send(ws,{t:'snap',view:this.snapshot(s)})
    }
  }
  private clearInputs(){
    for (const ch of this.players) {
      ch.held=null
      ch.pending.clear()
      ch.ack=ch.seq
      ch.ready=ch.again=false
    }
  }
  private restartExchange() {
    // A point is final as soon as proof exists, even if the connection drops mid-reveal.
    const m=this.state, scored=!!this.proof
    const start = createMatch(m.set, scored ? (m.startLeft===0 ? 1:0) : m.startLeft)
    this.state={...start,round:m.round+Number(scored),attempt:m.attempt+1,
      tick:m.tick,phaseEndExclusive:m.tick+start.phaseEndExclusive,scores:m.scores,blanks:m.blanks}
    this.proof=null
    this.clearInputs()
  }
  receive(s:Seat, msg:Record<string,unknown>) {
    const ch=this.players[s]
    if (!ch.ws) return
    const m = this.state
    switch(msg.t) {
      case 'ping':
        if (typeof msg.clientMs==='number' && Number.isFinite(msg.clientMs))
          send(ch.ws,{t:'pong',clientMs:msg.clientMs,serverMs:performance.now(),tick:m.tick})
        return
      case 'resync':
        send(ch.ws,{t:'snap',view:this.snapshot(s)})
        this.presence()
        return
      case 'input':
        acceptInput(ch,m,msg.input as Input)
        return
      case 'leave':
        this.end('disconnect')
        return
      case 'ready':
      case 'again': {
        if (!valid(m,msg.epoch as Epoch)) return
        if (msg.t==='ready' && m.phase==='waiting') ch.ready=true
        else if (msg.t==='again' && m.phase==='result') ch.again=true
        else return
        if(this.players.every(p=>p.ws && (m.phase==='waiting'?p.ready:p.again))) {
          const replay=m.phase==='result'
          this.state=createMatch(m.set+Number(replay), replay ? m.set%2 as Seat : 0)
          this.proof=null
          this.clearInputs()
          this.reconnectUsed=false
          this.broadcast()
        }
        this.presence()
        return
      }
      default:
        reject(ch.ws,'invalid')
    }
  }
  advance(now:number, stalled:boolean) {
    const m=this.state
    if (this.deadline) {
      if(now>=this.deadline) this.end('expired')
      return
    }
    if (m.phase==='waiting'||m.phase==='result') {
      if(now>=this.expires) this.end('expired')
      return
    }
    if(stalled && m.phase==='live'){
      this.restartExchange()
      this.broadcast()
      return
    }
    const {state,proof,cues}=step(m,[take(this.players[0],m),take(this.players[1],m)])
    this.state=state
    if (state.phase!==m.phase) {
      this.clearInputs()
      if(state.phase==='result') this.expires=now+net.roomIdleSeconds*1000
      if(state.phase==='live') this.proof=null
    }
    if (proof) this.proof=proof
    for(const s of seats) {
      const ws=this.players[s].ws
      if(!ws) continue
      if(proof) send(ws,{t:'proof',proof})
      for(const cue of cues) if(cue.audience==='both'||cue.audience===s) send(ws,{t:'event',cue})
    }
    if(state.phase!==m.phase || state.tick%Math.round(duel.hz/net.snapHz)===0) this.broadcast()
  }
  dropped(s:Seat,ws:WebSocket){
    const ch=this.players[s]
    if (ch.ws!==ws || this.ended) return
    ch.ws=null
    if (!this.deadline) {
      const phase=this.state.phase
      const active = phase!=='waiting' && phase!=='result' && this.proof?.next!=='result'
      if (active && this.reconnectUsed) return this.end('disconnect')
      this.reconnectUsed ||= active
      this.resumedPhase = active ? 'countdown' : phase==='waiting' ? 'waiting' : 'result'
      this.deadline=performance.now()+net.rejoinSeconds*1000
      this.state={...this.state, phase:'rejoin', phaseEndExclusive:this.state.tick+duel.hz*net.rejoinSeconds}
      this.clearInputs()
    }
    this.presence()
    this.broadcast()
  }
  end(reason:Reason){
    if(this.ended) return
    this.ended=true
    this.onEnd()
    for (const {ws} of this.players) if(ws) reject(ws,reason)
  }
}
