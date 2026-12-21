import {look} from '../../packages/manor/recipe.ts'
import {newShardRound} from '../../packages/manor/round.ts'
import {clearShardBrain,releasePlayerShards,SHARD_SPAWNS} from '../../packages/manor/shards.ts'
import {snapshot,VERSION} from '../../packages/manor/wire.ts'
import {advance,COUNTDOWN,labelDuplicates,newRound,soleWinner,standings,validateName,type EndReason,type Result,type StandingInput} from '../../packages/manor/round.ts'
// The room owns the match, bots and house state. No browser owns the room or submits a result.
import {randomBytes} from 'node:crypto'
import {WebSocket} from 'ws'
import {HZ, make, placeGuest, drop, restart, type Input, type Person} from '../../packages/manor/sim.ts'
import {spawns} from '../../packages/manor/plan.ts'

export const CAPACITY=32, BOT_TARGET=12, DEFAULT_GRACE=15_000
const DT=1000/HZ
type Action={n:number,input:Input}
type Member={
  person:Person, baseName:string, token:string, socket:WebSocket|null, expires:number,
  actions:Action[], latest:number, ack:number, held:Input|null, received:number, inRound:boolean
}
export type HouseMemberView={
  id:number, name:string, connected:boolean, host:boolean, waiting:boolean, inRound:boolean
}
export type HouseNotice={seq:number, text:string}
export type HouseState={
  code:string, hostId:number, fill:boolean, capacity:number, botTarget:number,
  phase:ReturnType<typeof newRound>['phase'], number:number, endReason:EndReason,
  holdSeconds:number, notice:HouseNotice|null, members:HouseMemberView[], bots:number, lastWinner:string
}

function refuse(ws:WebSocket,error:string,field?:string) {
  if(ws.readyState!==WebSocket.OPEN)return
  ws.send(JSON.stringify(field?{error,field}:{error}))
  ws.close(4000)
}
function warn(ws:WebSocket,message:string){
  if(ws.readyState!==WebSocket.OPEN)return
  ws.send(JSON.stringify({warn:message}))
}
function parse(packet:unknown):Action|null {
  if(!Array.isArray(packet)||packet.length!==7) return null
  const [n,forward,strafe,yaw,sprint,raise,buttons]=packet
  if(!Number.isInteger(buttons)||buttons<0||buttons>15||!Number.isInteger(n)||n<1||n>0xffffffff||!Number.isFinite(forward)||Math.abs(forward)>1||
    !Number.isFinite(strafe)||Math.abs(strafe)>1||!Number.isFinite(yaw)||Math.abs(yaw)>1e6||
    typeof sprint!=='boolean'||typeof raise!=='boolean')return null
  return {n,input:{forward,strafe,yaw:Math.atan2(Math.sin(yaw),Math.cos(yaw)),sprint,raise,use:!!(buttons&1),jump:!!(buttons&2),useHeld:!!(buttons&4),bluff:!!(buttons&8)}}
}

class Manor {
  members=new Map<number,Member>()
  private code:string
  private grace:number
  private round=newRound(false,'lobby')
  private guests=new Map<number,Person>()
  private departed=new Map<number,StandingInput>()
  private fill:boolean
  private hostId=0
  private tick=0
  private dirty=false
  private lowHold=false
  private lowHoldUntil=0
  private lastHoldSec=0
  private noticeSeq=0
  private notice:HouseNotice|null=null
  private lastWinner=''

  private race?:Parameters<typeof newShardRound>[0]
  constructor(code:string,fill:boolean,grace=DEFAULT_GRACE,race?:Parameters<typeof newShardRound>[0]){
    this.race=race
    if(race)this.round={...newShardRound(race),number:0,left:0,phase:"lobby"}
    this.code=code
    this.fill=fill
    this.grace=grace
  }

  private postNotice(text:string){
    this.notice={seq:++this.noticeSeq,text}
    this.dirty=true
  }

  private inActiveRound(){
    return this.round.phase==='countdown'||this.round.phase==='playing'||this.round.phase==='paused'
  }

  private refreshNames(){
    const items:Array<{id:number,name:string,bot:boolean}>=[]
    for(const m of this.members.values())items.push({id:m.person.id,name:m.baseName,bot:false})
    for(const d of this.departed.values())items.push({id:d.id,name:d.name.replace(/ \(#\d+\)$/,''),bot:false})
    const labels=labelDuplicates(items)
    for(const m of this.members.values()){
      const next=labels.get(m.person.id)??m.baseName
      if(m.person.name!==next){m.person.name=next;this.dirty=true}
    }
    for(const d of this.departed.values()){
      const next=labels.get(d.id)
      if(next)d.name=next
    }
  }

  private allocateHumanId():number{
    let id=1
    while(this.members.has(id)||this.departed.has(id)||this.guests.has(id))id++
    return id
  }

  private electHost(announce:boolean){
    const current=this.members.get(this.hostId)
    if(current?.socket)return
    const connected=[...this.members.values()].filter(m=>m.socket)
    if(!connected.length){
      if(!current)this.hostId=0
      return
    }
    connected.sort((a,b)=>{
      if(this.inActiveRound()&&a.inRound!==b.inRound)return a.inRound?-1:1
      return a.person.id-b.person.id
    })
    const next=connected[0]
    const prev=this.hostId
    this.hostId=next.person.id
    if(announce&&prev!==this.hostId){
      this.postNotice(`${next.person.name} is now host`)
    }else{
      this.dirty=true
    }
  }

  private clearInputs(){
    for(const m of this.members.values()){
      m.actions=[]
      m.held=null
      m.received=0
      m.person.raised=false
      m.person.moving=false
      drop(m.person)
    }
    for(const g of this.guests.values()){
      g.raised=false
      g.moving=false
      drop(g)
    }
  }

  private recordDeparture(m:Member){
    if(!m.inRound||!this.inActiveRound())return
    const p=m.person
    this.departed.set(p.id,{
      hasCenter:p.hasCenter,fitted:p.fitted,carrying:p.carrying,id:p.id,name:p.name,score:p.score,directs:p.directs,banks:p.banks,
      framed:p.framed,fades:p.fades,bot:false,left:true
    })
    m.inRound=false
  }

  private finishRound(reason:EndReason){
    this.refreshNames()
    const rows:StandingInput[]=[]
    for(const m of this.members.values()){
      if(!m.inRound)continue
      const p=m.person
      rows.push({
        hasCenter:p.hasCenter,fitted:p.fitted,carrying:p.carrying,id:p.id,name:p.name,score:p.score,directs:p.directs,banks:p.banks,
        framed:p.framed,fades:p.fades,bot:false,left:!m.socket
      })
      m.inRound=false
    }
    for(const d of this.departed.values())rows.push({...d,left:true})
    for(const g of this.guests.values()){
      rows.push({
        hasCenter:g.hasCenter,fitted:g.fitted,carrying:g.carrying,id:g.id,name:g.name,score:g.score,directs:g.directs,banks:g.banks,
        framed:g.framed,fades:g.fades,bot:true,left:false
      })
    }
    this.round.phase='results'
    this.round.endReason=reason
    this.round.left=0
    this.round.board=standings(rows,this.round.mode,this.round.shard?.winnerId)
    if(reason!=='completed')this.round.awards=[]
    if(reason==='completed')this.lastWinner=soleWinner(this.round.board,this.round.mode,this.round.shard?.winnerId,this.round.shard?.draw)||this.lastWinner
    this.lowHold=false
    this.lowHoldUntil=0
    this.lastHoldSec=0
    if(reason==='completed')this.notice=null
    this.clearInputs()
    this.dirty=true
  }

  enter(ws:WebSocket,code:string,rawName:string,secret:unknown,style:unknown):Member|undefined{
    let member:Member|undefined
    if(secret!==undefined){
      member=[...this.members.values()].find(m=>m.token===secret)
      if(!member||(!member.socket&&member.expires<performance.now())){
        refuse(ws,'Too late to reclaim your seat. Enter your name to join again.','expired')
        return
      }
      // Only the original socket's holder has this private per-seat return token.
      member.socket?.close(4000)
      member.actions=[]
      member.held=null
      member.latest=member.ack=0
      member.received=0
      if(member.inRound&&this.inActiveRound()){
        const others=[
          ...[...this.members.values()].filter(m=>m.socket&&m.inRound&&m!==member).map(m=>m.person),
          ...this.guests.values()
        ]
        placeGuest(member.person,others,this.race?SHARD_SPAWNS:spawns)
      }
    }else{
      const check=validateName(rawName)
      if(!check.ok){
        refuse(ws,check.error,'name')
        return
      }
      if(this.members.size>=CAPACITY){
        refuse(ws,'All 32 places in this manor are taken.')
        return
      }
      const id=this.allocateHumanId()
      member={
        person:{...make(id,check.name),look:look(style)},baseName:check.name,socket:null,token:'',expires:0,
        actions:[],held:null,received:0,latest:0,ack:0,inRound:false
      }
      this.members.set(id,member)
    }
    member.socket=ws
    member.token=randomBytes(24).toString('base64url')
    this.refreshNames()
    this.electHost(false)
    this.dirty=true
    ws.send(JSON.stringify({code,me:member.person.id,token:member.token}))
    this.sendHouseTo(member,performance.now())
    return member
  }

  leave(member:Member,explicit:boolean){
    if(this.round.shard&&member.inRound)releasePlayerShards(this.round.shard,member.person,explicit)
    member.socket=null
    member.actions=[]
    member.held=null
    member.received=0
    member.person.raised=false
    member.person.moving=false
    drop(member.person)
    if(explicit){
      this.recordDeparture(member)
      this.members.delete(member.person.id)
    }else{
      member.expires=performance.now()+this.grace
    }
    this.refreshNames()
    this.electHost(true)
    this.dirty=true
  }

  command(member:Member,cmd:string){
    const ws=member.socket
    if(!ws)return
    if(member.person.id!==this.hostId){
      warn(ws,'Only the host can control the round.')
      return
    }
    if(cmd==='start'){
      if(this.round.phase!=='lobby'&&this.round.phase!=='results')return
      const connected=[...this.members.values()].filter(m=>m.socket).sort((a,b)=>a.person.id-b.person.id)
      if(!connected.length)return
      if(!this.fill&&connected.length<2){
        warn(ws,'Needs at least 2 players, or bots.')
        return
      }
      this.departed.clear()
      this.guests.clear()
      const nextNumber=this.round.number+1
      const slots=this.race?SHARD_SPAWNS:spawns
      this.round={...(this.race?newShardRound(this.race):newRound()),phase:'countdown',left:COUNTDOWN,number:nextNumber}
      this.lowHold=false
      this.lowHoldUntil=0
      this.lastHoldSec=0
      for(const m of this.members.values()){
        m.inRound=false
        m.actions=[]
        m.held=null
        m.received=0
        restart(m.person)
        clearShardBrain(m.person)
      }
      const placed:Person[]=[]
      for(const [idx,m] of connected.entries()){
        m.inRound=true
        const slot=1+(idx+(nextNumber-1)*(this.race?1:7))%slots.length
        restart(m.person,slot,slots)
        placeGuest(m.person,placed,slots)
        placed.push(m.person)
      }
      if(this.fill){
        const botCount=Math.max(0,(this.race?4:BOT_TARGET)-connected.length)
        for(let i=0;i<botCount;i++){
          let id=101+i
          while(this.members.has(id)||this.guests.has(id))id++
          const botPerson=make(id,`House ${i+1}`)
          botPerson.bot=true
          const slot=1+(connected.length+i+(nextNumber-1)*(this.race?1:7))%slots.length
          restart(botPerson,slot,slots)
          placeGuest(botPerson,placed,slots)
          placed.push(botPerson)
          this.guests.set(id,botPerson)
        }
      }
      this.refreshNames()
      this.postNotice(`${this.race?'Shard Race':'Soirée'} ${nextNumber} starting`)
      return
    }
    if(cmd==='pause'){
      if(this.round.phase!=='playing')return
      this.round.phase='paused'
      this.clearInputs()
      this.postNotice(`${member.person.name} paused the game`)
      return
    }
    if(cmd==='resume'){
      if(this.round.phase!=='paused')return
      this.clearInputs()
      this.round.phase='playing'
      this.postNotice(`${member.person.name} resumed the game`)
      return
    }
    if(cmd==='end'){
      if(!this.inActiveRound())return
      this.finishRound('early')
      this.postNotice(`${member.person.name} ended the round`)
      return
    }
  }

  private buildHousePayload(now:number,people:Person[]){
    const holdSeconds=this.lowHold?Math.max(0,Math.ceil((this.lowHoldUntil-now)/1000)):0
    const house:HouseState={
      code:this.code,
      hostId:this.hostId,
      fill:this.fill,
      capacity:CAPACITY,
      botTarget:this.race?4:BOT_TARGET,
      phase:this.round.phase,
      number:this.round.number,
      endReason:this.round.endReason,
      holdSeconds,
      notice:this.notice,
      members:[...this.members.values()]
        .sort((a,b)=>a.person.id-b.person.id)
        .map(m=>({
          id:m.person.id,
          name:m.person.name,
          connected:!!m.socket,
          host:m.person.id===this.hostId,
          waiting:!m.inRound&&this.inActiveRound(),
          inRound:m.inRound
        })),
      bots:this.guests.size,
      lastWinner:this.lastWinner
    }
    const names=new Map<number,string>()
    for(const p of people)names.set(p.id,p.name)
    for(const m of this.members.values())names.set(m.person.id,m.person.name)
    const spoiler=this.round.shard?.spoilerId?names.get(this.round.shard.spoilerId)||'':''
    return JSON.stringify({house,roster:[...names.entries()],board:this.round.board as Result[],spoiler,awards:this.round.awards??[]})
  }

  private sendHouseTo(member:Member,now:number){
    const ws=member.socket
    if(!ws||ws.readyState!==WebSocket.OPEN)return
    const people=this.activePeople()
    ws.send(this.buildHousePayload(now,people))
    ws.send(snapshot(this.tick,this.round,people,id=>this.members.get(id)?.ack??0))
  }

  private activePeople():Person[]{
    const humans=[...this.members.values()].filter(m=>m.socket&&m.inRound).map(m=>m.person)
    return [...humans,...this.guests.values()]
  }

  advance(now:number){
    this.tick++
    const connected:Member[]=[]
    const activeMembers:Member[]=[]
    const graceActive:Member[]=[]
    let expiredAny=false
    for(const [id,m] of this.members){
      if(!m.socket){
        if(now>=m.expires){
          if(this.round.shard&&m.inRound)releasePlayerShards(this.round.shard,m.person,true)
          this.recordDeparture(m)
          this.members.delete(id)
          expiredAny=true
        }else if(m.inRound){
          graceActive.push(m)
        }
        continue
      }
      connected.push(m)
      if(m.inRound)activeMembers.push(m)
    }
    if(expiredAny){
      this.refreshNames()
      this.electHost(true)
      this.dirty=true
    }
    if(!connected.length)return

    // Check low-player condition for no-bot rounds.
    if(!this.fill&&this.inActiveRound()){
      const possible=activeMembers.length+graceActive.length
      if(possible<2){
        this.finishRound('not_enough_players')
        this.postNotice('Round ended: not enough players')
      }else if(activeMembers.length<2){
        this.lowHold=true
        this.lowHoldUntil=Math.max(...graceActive.map(m=>m.expires))
        const sec=Math.max(0,Math.ceil((this.lowHoldUntil-now)/1000))
        if(sec!==this.lastHoldSec){this.lastHoldSec=sec;this.dirty=true}
      }else if(this.lowHold){
        this.lowHold=false
        this.lowHoldUntil=0
        this.lastHoldSec=0
        this.dirty=true
      }
    }else if(this.lowHold){
      this.lowHold=false
      this.lowHoldUntil=0
      this.lastHoldSec=0
      this.dirty=true
    }

    const inputs=new Map<number,Input>()
    for(const m of activeMembers){
      if(this.round.phase!=='playing'||this.lowHold){
        m.actions=[]
        m.held=null
        continue
      }
      const next=m.actions.shift()
      if(next){
        m.held=next.input
        m.ack=next.n
        m.received=this.tick
      }
      // A hidden or frozen client can't keep walking or raising indefinitely.
      inputs.set(m.person.id,next?.input??(m.held&&this.tick-m.received<7?{...m.held,use:false,jump:false,bluff:false}:
        {forward:0,strafe:0,yaw:m.person.yaw,sprint:false,raise:false}))
    }

    const people=[...activeMembers.map(m=>m.person),...this.guests.values()]
    const before=this.round.phase
    const catches=advance(this.round,people,inputs,{manual:true,hold:this.lowHold})
    if(before==='playing'&&this.round.phase==='results'){
      // Replace partial board with full frozen board including departed participants.
      this.finishRound('completed')
    }else if(before!==this.round.phase){
      if(this.round.phase==='playing')this.clearInputs()
      this.dirty=true
    }

    const activeTick=this.round.phase==='playing'||this.round.phase==='countdown'
    const due=activeTick?this.tick%2===0:this.tick%15===0
    const shardEvents=this.round.shard?.shardEvents??[]
    if(!this.dirty&&!catches.length&&!shardEvents.length&&!due)return
    const housePacket=this.dirty?this.buildHousePayload(now,people):null
    this.dirty=false
    const states=snapshot(this.tick,this.round,people,id=>this.members.get(id)?.ack??0)
    const events=catches.length||shardEvents.length?JSON.stringify({shardEvents,catches:catches.map(e=>{
      const q=people.find(p=>p.id===e.subject)
      return {...e,portrait:q&&{look:q.look,name:q.name,bot:q.bot}}
    })}):null
    for(const m of connected){
      const ws=m.socket!
      if(ws.readyState!==WebSocket.OPEN)continue
      if(ws.bufferedAmount>128*1024){ws.terminate();continue}
      if(housePacket)ws.send(housePacket)
      if(ws.bufferedAmount<24*1024||events||housePacket)ws.send(states)
      if(events)ws.send(events)
    }
  }
}

export class ManorRegistry{
  private code:()=>string
  private grace:number
  private rooms=new Map<string,Manor>()
  private last=performance.now()
  private race?:Parameters<typeof newShardRound>[0]
  constructor(code:()=>string,grace=DEFAULT_GRACE){this.code=code;this.grace=grace}
  advance(now:number) {
    const due=Math.floor((now-this.last)/DT)
    if(!due)return
    this.last+=due*DT
    for(const [code,room] of this.rooms){
      for(let i=0;i<Math.min(3,due);i++)room.advance(now)
      if(!room.members.size)this.rooms.delete(code)
    }
  }
  close(){
    for(const room of this.rooms.values())for(const member of room.members.values())member.socket?.terminate()
    this.rooms.clear()
  }
  connect(ws:WebSocket){
    let room:Manor|undefined, member:Member|undefined, since=performance.now(), count=0
    const deadline=setTimeout(()=>refuse(ws,'The invite expired.'),6000)
    ws.on('close',()=>{
      clearTimeout(deadline)
      if(member?.socket===ws)room?.leave(member,false)
    })
    ws.on('message',(raw,binary)=>{
      if(ws.readyState!==WebSocket.OPEN)return
      const now=performance.now()
      if(now-since>=1000){since=now;count=0}
      if(binary||++count>64)return refuse(ws,'Your connection is too slow.')
      let msg
      try{msg=JSON.parse(raw.toString())}catch{return refuse(ws,'Connection error.')}
      if(!member){
        if(msg?.v!==VERSION||typeof msg.name!=='string'||typeof msg.code!=='string')return refuse(ws,'Refresh to update Glass Bluff.')
        let code:string=msg.code.trim().toUpperCase()
        if(!msg.token){
          const check=validateName(msg.name)
          if(!check.ok)return refuse(ws,check.error,'name')
        }
        if(!code&&!msg.token){
          if(this.rooms.size>=32)return refuse(ws,'The server is full. Try again later.')
          do{code=this.code()}while(this.rooms.has(code))
          this.rooms.set(code,new Manor(code,msg.fill===true,this.grace,msg.mode==='shard-race'?{
            damageRule:msg.damageRule==='loose-only'?'loose-only':'wall-breaks-fitted',
            apertureGrowth:msg.apertureGrowth===true,upstairsEnabled:msg.upstairsEnabled!==false
          }:undefined))
        }
        room=this.rooms.get(code)
        if(!room)return refuse(ws,'No house with that code.','code')
        clearTimeout(deadline)
        member=room.enter(ws,code,msg.name,msg.token,msg.look)
        return
      }
      if(member.socket!==ws)return
      if(msg?.leave===true){room!.leave(member,true);ws.close();return}
      if(typeof msg?.cmd==='string'){room!.command(member,msg.cmd);return}
      const next=parse(msg)
      if(!next)return refuse(ws,'Connection error.')
      if(next.n<=member.latest)return
      member.latest=next.n
      // Process at most one movement per tick, and bound backlogs during jitter.
      if(member.actions.length>=3)member.actions.shift()
      member.actions.push(next)
    })
  }
}
