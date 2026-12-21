import type {DamageRule,GameMode,ShardEvent} from '../../../../packages/manor/shards.ts'
import type {Look} from '../../../../packages/manor/recipe.ts'
import {decode,VERSION} from '../../../../packages/manor/wire.ts'
import {newRound,type EndReason} from '../../../../packages/manor/round.ts'
import {GUEST_GAP, HZ, move, type Input, type Person, type Catch} from '../../../../packages/manor/sim.ts'
import {getOpenGameInviteLink,isOpenGameHost} from '../opengame.ts'

type Status='connecting'|'live'|'reconnecting'|'closed'
type Pending={n:number,input:Input}
export type HouseMemberView={
  id:number,name:string,connected:boolean,host:boolean,waiting:boolean,inRound:boolean
}
export type HouseNotice={seq:number,text:string}
export type HouseState={
  code:string,hostId:number,fill:boolean,capacity:number,botTarget:number,
  phase:ReturnType<typeof newRound>['phase'],number:number,endReason:EndReason,
  holdSeconds:number,notice:HouseNotice|null,members:HouseMemberView[],bots:number,lastWinner?:string
}
export type InviteKind='opengame'|'lan'|'code'

const storage='glass-bluff-manor'
const wrap=(a:number)=>Math.atan2(Math.sin(a),Math.cos(a))

export function savedSession():{code:string,token:string}|null{
  try{return JSON.parse(sessionStorage.getItem(storage)||'null')}catch{return null}
}
export function clearSavedSession(){
  try{sessionStorage.removeItem(storage)}catch{}
}

function wsEndpoint(){
  // Written exactly as import.meta.env.X so the build fills it in; optional chaining here would leave it empty.
  // import.meta.env is absent when the server tests load this file under Node.
  const envUrl=import.meta.env?(import.meta.env.VITE_MANOR_WS_URL as string|undefined):undefined
  if(envUrl)return envUrl
  const protocol=location.protocol==='https:'?'wss:':'ws:'
  return protocol+'//'+location.host+'/manor'
}

export type ManorLinkOptions = {
  look?:Look
  mode?: GameMode
  damageRule?: DamageRule
  apertureGrowth?: boolean
  upstairsEnabled?: boolean
}

export class ManorLink {
  status:Status='connecting'
  error=''
  errorField=''
  warnMessage=''
  warnSeq=0
  code:string
  link=''
  linkKind:InviteKind='code'
  me=0
  players:Person[]=[]
  round=newRound(false,'lobby')
  house:HouseState|null=null
  private fill:boolean
  private name:string
  private secret=''
  private ws?:WebSocket
  private seq=0
  private pending:Pending[]=[]
  private names=new Map<number,string>()
  spoiler=''
  private catches:Catch[]=[]
  private deadline=0
  // A sleeping free host refuses connections (HTTP 502) for up to a minute while it boots.
  private wakeUntil=0
  private retry=0
  private watchdog=0
  private updated=0
  private lastFrame=0
  private latest:Person[]=[]
  private previous=new Map<number,Person>()

  private shardEvents:ShardEvent[]=[]
  private options:ManorLinkOptions
  constructor(name:string,code='',fill=false,options:ManorLinkOptions={},resumeToken=''){
    this.options=options
    this.fill=fill
    this.name=name.slice(0,40)
    this.code=code.trim().toUpperCase()
    if(resumeToken){
      this.secret=resumeToken
    }else{
      const page=typeof performance!=='undefined'&&performance.getEntriesByType?
        performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming|undefined:undefined
      const last=savedSession()
      if(page?.type==='reload'&&this.code&&last?.code===this.code)this.secret=last.token
    }
    this.wakeUntil=performance.now()+75000
    this.open()
  }

  get isHost(){return !!this.house&&this.house.hostId===this.me}
  get meMember(){return this.house?.members.find(m=>m.id===this.me)}
  get hostMember(){return this.house?.members.find(m=>m.id===this.house!.hostId)}
  get isWaiting(){return !!this.meMember?.waiting}
  get connectedHumans(){return this.house?.members.filter(m=>m.connected).length??0}
  get canStart(){
    if(!this.isHost||!this.house)return false
    if(this.house.phase!=='lobby'&&this.house.phase!=='results')return false
    return this.house.fill?this.connectedHumans>=1:this.connectedHumans>=2
  }

  clearPending(){this.pending=[]}

  command(cmd:'start'|'pause'|'resume'|'end'){
    const ws=this.ws
    if(this.status!=='live'||ws?.readyState!==WebSocket.OPEN)return
    if(cmd==='pause'||cmd==='resume'||cmd==='end'||cmd==='start')this.pending=[]
    ws.send(JSON.stringify({cmd}))
  }

  private open(){
    let ws:WebSocket
    try{
      this.ws=ws=new WebSocket(wsEndpoint())
    }catch{
      this.finish('Online play isn’t available right now.')
      return
    }
    ws.binaryType='arraybuffer'
    this.updated=performance.now()
    // A free host may need about a minute to wake, so the first reply gets 75 s; after that, 5 s of silence means a lost link.
    let heard=false
    this.watchdog=window.setInterval(()=>{
      if(performance.now()-this.updated>(heard?5000:75000))ws.close()
    },1000)
    ws.onopen=()=>{
      ws.send(JSON.stringify({...this.options,v:VERSION,fill:this.fill,name:this.name,code:this.code,token:this.secret||undefined}))
    }
    ws.onmessage=e=>{
      if(this.status==='closed')return
      heard=true
      this.updated=performance.now()
      try{
        if(e.data instanceof ArrayBuffer){
          const {people,ack,round}=decode(e.data,this.names,this.me)
          const reset=round.number!==this.round.number||round.phase!=='playing'
          if(reset)this.pending=[]
          Object.assign(this.round,round)
          this.lastFrame=this.updated
          this.previous=new Map((reset?[]:this.players).map(p=>[p.id,p]))
          this.latest=people
          this.pending=this.pending.filter(a=>a.n>ack)
          this.present()
          this.status='live'
          this.deadline=0
          return
        }
        const msg=JSON.parse(e.data)
        if(msg.error){
          this.errorField=typeof msg.field==='string'?msg.field:''
          return this.finish(msg.error)
        }
        if(msg.warn){
          this.warnMessage=String(msg.warn)
          this.warnSeq++
        }
        if(msg.house){
          const prevPhase=this.house?.phase
          this.house=msg.house as HouseState
          this.round.phase=this.house.phase
          this.round.number=this.house.number
          this.round.endReason=this.house.endReason
          if(prevPhase!==this.house.phase)this.pending=[]
        }
        if(msg.board)this.round.board=msg.board
        if(msg.awards)this.round.awards=msg.awards
        if(msg.roster)this.names=new Map(msg.roster)
        if(typeof msg.spoiler==='string')this.spoiler=msg.spoiler
        if(msg.shardEvents)this.shardEvents=this.shardEvents.concat(msg.shardEvents).slice(-128)
        if(msg.catches)this.catches=this.catches.concat(msg.catches).slice(-96)
        if(msg.token){
          this.secret=msg.token
          this.code=msg.code
          this.me=msg.me
          this.seq=0
          this.pending=[]
          try{sessionStorage.setItem(storage,JSON.stringify({token:this.secret,code:this.code}))}catch{}
          void this.invite()
        }
      }catch{this.finish('Connection error. Try again.')}
    }
    ws.onclose=e=>{
      window.clearInterval(this.watchdog)
      if(this.status==='closed')return
      if(e.code===4000)return this.finish(this.error||'Your seat has expired. Join again.')
      if(!this.secret){
        if(performance.now()<this.wakeUntil){this.retry=window.setTimeout(()=>this.open(),2500);return}
        return this.finish('Can’t reach the server. Play offline or try again later.')
      }
      const now=performance.now()
      if(!this.deadline)this.deadline=now+15000
      if(now>this.deadline)return this.finish('Connection lost. Open the invite again.')
      this.status='reconnecting'
      this.pending=[]
      this.catches=[]
      this.shardEvents=[]
      this.retry=window.setTimeout(()=>this.open(),600)
    }
  }

  private async invite(){
    const ogLink=getOpenGameInviteLink(this.code)
    if(ogLink){
      this.link=ogLink
      this.linkKind='opengame'
      return
    }
    if(isOpenGameHost()){
      // Never pass a LAN URL or <label>.opengame.gg?manor=CODE off as an OpenGame invite.
      this.link=this.code
      this.linkKind='code'
      return
    }
    const url=new URL(location.pathname,location.origin)
    url.searchParams.set('manor',this.code)
    this.link=url.href
    this.linkKind='lan'
    if(['127.0.0.1','localhost','[::1]'].includes(url.hostname)){
      try{
        const {address}=await (await fetch('/rooms/lan')).json()
        if(address&&/^\d+\.\d+\.\d+\.\d+$/.test(address)){
          url.hostname=address
          this.link=url.href
        }
      }catch{ /* A second local tab can still use the loopback link. */ }
    }
  }

  // Replay only unacknowledged movement from the authoritative snapshot.
  // Contacts, timers and earned portraits are always the server's verdict.
  private present(){
    const self=this.latest.find(p=>p.id===this.me)
    if(!self){
      this.players=this.latest
      return
    }
    const f=Math.min(1,(performance.now()-this.lastFrame)*HZ/2000)
    const predicted={...self}
    if(this.round.phase==='playing'&&!this.house?.holdSeconds){
      for(const a of this.pending)move(predicted,a.input,this.latest)
    }
    this.players=this.latest.map(p=>{
      if(p.id===this.me)return predicted
      const prev=this.previous.get(p.id)
      if(!prev||prev.bot!==p.bot||prev.seat!==p.seat||prev.fades!==p.fades||f>=1||Math.hypot(p.x-prev.x,p.y-prev.y,p.z-prev.z)>1)return p
      const x=prev.x+(p.x-prev.x)*f,y=prev.y+(p.y-prev.y)*f,z=prev.z+(p.z-prev.z)*f
      // A delayed visual pose can still trail inside a local player
      // following close behind. Prefer the authoritative contact pose.
      if(Math.abs(predicted.y-y)<1.74&&(predicted.x-x)**2+(predicted.z-z)**2<GUEST_GAP**2)return p
      return {...p,x,y,z,yaw:prev.yaw+wrap(p.yaw-prev.yaw)*f}
    })
  }

  update(input:Input){
    const ws=this.ws
    if(this.status!=='live'||ws?.readyState!==WebSocket.OPEN)return
    const canMove=this.round.phase==='playing'&&!this.house?.holdSeconds&&!this.isWaiting&&this.latest.some(p=>p.id===this.me)
    if(canMove){
      if(ws.bufferedAmount<8192){
        const n=++this.seq
        ws.send(JSON.stringify([n,input.forward,input.strafe,wrap(input.yaw),input.sprint,input.raise,Number(!!input.use)+2*Number(!!input.jump)+4*Number(!!input.useHeld)+8*Number(!!input.bluff)]))
        this.pending.push({n,input:{...input}})
        if(this.pending.length>12)this.pending.shift()
      }
    }else{
      this.pending=[]
    }
    this.present()
  }
  drainShardEvents(){const events=this.shardEvents;this.shardEvents=[];return events}
  rematch(){this.command('start')}
  drain(){const events=this.catches;this.catches=[];return events}
  close(){
    if(this.ws?.readyState===WebSocket.OPEN)this.ws.send(JSON.stringify({leave:true}))
    this.finish('')
  }
  private finish(reason:string){
    this.status='closed'
    this.error=reason
    window.clearInterval(this.watchdog)
    window.clearTimeout(this.retry)
    this.ws?.close()
    try{if(this.secret&&savedSession()?.token===this.secret)sessionStorage.removeItem(storage)}catch{}
    this.secret=''
    this.pending=[]
    this.catches=[]
  }
}
