import {FADE,BANK_TIME,HZ,IMMUNITY,GUEST_GAP,step,bot,useHouse,drop,restart,type Person,type Input,type Catch} from './sim.ts'
import {spawns,roomId} from './plan.ts'

export const DURATION=180*HZ,INTERMISSION=10*HZ,COUNTDOWN=3*HZ
export const NAME_MAX=20

export type Phase='playing'|'results'|'waiting'|'explore'|'lobby'|'countdown'|'paused'
export type EndReason='completed'|'early'|'not_enough_players'
export type StandingInput=Pick<Person,'id'|'name'|'score'|'directs'|'banks'|'framed'|'fades'|'bot'>&{left?:boolean}
export type Result={
 id:number,name:string,score:number,directs:number,banks:number,framed:number,fades:number,
 bot:boolean,left:boolean,place:number,tied:boolean
}
export type Round={
 phase:Phase,left:number,number:number,
 open:number,looted:number,board:Result[],endReason:EndReason
}

export function validateName(raw:unknown):{ok:true,name:string}|{ok:false,error:string}{
 if(typeof raw!=='string')return {ok:false,error:'Enter a display name to join the house.'}
 const name=raw.normalize('NFKC').replace(/\s+/g,' ').trim()
 if(!name)return {ok:false,error:'Enter a display name to join the house.'}
 if(name.length>NAME_MAX)return {ok:false,error:`Keep your display name to ${NAME_MAX} characters or fewer.`}
 if(/[^\p{L}\p{N}_ .'-]/u.test(name))return {ok:false,error:"Use letters, numbers, spaces, or _ - . ' only."}
 if(!/[\p{L}\p{N}]/u.test(name))return {ok:false,error:'Include at least one letter or number in your name.'}
 return {ok:true,name}
}

export function labelDuplicates<T extends {id:number,name:string,bot?:boolean}>(items:T[]):Map<number,string>{
 const counts=new Map<string,number>()
 for(const item of items){
  if(item.bot)continue
  const key=item.name.toLocaleLowerCase()
  counts.set(key,(counts.get(key)??0)+1)
 }
 const labels=new Map<number,string>()
 for(const item of items){
  if(!item.bot&&(counts.get(item.name.toLocaleLowerCase())??0)>1){
   labels.set(item.id,`${item.name} (#${item.id})`)
  }else{
   labels.set(item.id,item.name)
  }
 }
 return labels
}

export function sameRank(a:Pick<Result,'score'|'banks'|'fades'>,b:Pick<Result,'score'|'banks'|'fades'>){
 return a.score===b.score&&a.banks===b.banks&&a.fades===b.fades
}

export function newRound(explore=false,phase?:Phase):Round{
 return {
  phase:phase??(explore?'explore':'playing'),
  left:phase==='lobby'?0:phase==='countdown'?COUNTDOWN:DURATION,
  number:phase==='lobby'?0:1,
  open:0,looted:0,board:[],endReason:'completed'
 }
}

export function standings(players:StandingInput[]):Result[]{
 const sorted=players.map(({id,name,score,directs,banks,framed,fades,bot,left})=>({
  id,name,score,directs,banks,framed,fades,bot,left:!!left,place:1,tied:false
 })).sort((a,b)=>b.score-a.score||b.banks-a.banks||a.fades-b.fades||a.id-b.id)
 for(let i=0;i<sorted.length;i++){
  if(i>0&&sameRank(sorted[i],sorted[i-1])){
   sorted[i].place=sorted[i-1].place
   sorted[i].tied=true
   sorted[i-1].tied=true
  }else{
   sorted[i].place=i+1
  }
 }
 return sorted
}

function fade(p:Person,players:Person[]){
 const old=roomId(p.x,p.y,p.z)
 // Prefer the least crowded other room, then the largest separation.
 let best=-Infinity,slot=0
 for(let j=0;j<spawns.length;j++){
  const i=(p.id+p.fades*7+j)%spawns.length,s=spawns[i]
  let distance=100,nearby=0
  for(const q of players)if(q!==p&&Math.abs(s.y-q.y)<1.74){
   const d=Math.hypot(s.x-q.x,s.z-q.z)
   distance=Math.min(distance,d)
   if(d<8)nearby++
  }
  if(distance<GUEST_GAP)continue
  const merit=(old===roomId(s.x,s.y,s.z)?-200:0)+distance-nearby*10
  if(merit>best){best=merit;slot=i+1}
 }
 const {score,fades,banks,directs,framed,cool}=p
 restart(p,slot)
 Object.assign(p,{score:Math.max(0,score-2),fades:fades+1,banks,directs,framed,cool,immune:IMMUNITY})
 for(const q of players)if(q.target===p.id)drop(q)
}

export function advance(r:Round,players:Person[],inputs:Map<number,Input>,opts?:{manual?:boolean,hold?:boolean}):Catch[]{
 const manual=!!opts?.manual
 if(r.phase==='lobby'||r.phase==='paused')return []
 if(r.phase==='countdown'){
  for(const p of players){p.raised=p.moving=false;drop(p)}
  if(--r.left<=0){
   r.phase='playing'
   r.left=DURATION
  }
  return []
 }
 if(r.phase==='results'){
  if(manual)return []
  if(--r.left===0){
   const next=r.number+1
   Object.assign(r,newRound(),{number:next})
   for(const p of players)restart(p,1+(p.id-1+7*(next-1))%spawns.length)
  }
  return []
 }
 if(manual&&opts?.hold){
  for(const p of players){p.raised=p.moving=false;drop(p)}
  return []
 }
 const solo=r.phase==='explore'
 if(!solo&&!manual)r.phase=players.length<2?'waiting':'playing'
 const playing=r.phase==='playing'
 for(const p of [...players].sort((a,b)=>a.id-b.id)){
  if(p.cool)p.cool--
  if(p.safe)p.safe--
  if(p.bot)inputs.set(p.id,bot(p,players,DURATION-r.left))
  const input=inputs.get(p.id)
  if(input?.use){
   const action={...input,raise:false}
   useHouse(p,players,r,action)
   inputs.set(p.id,action)
  }
 }
 const events=step(players,inputs)
 if(!playing)return events
 // Last-tick portraits count before the timer can expire.
 for(const e of events){
  const victim=players.find(q=>q.id===e.subject)
  if(victim)victim.framed++
 }
 for(const p of players){
  const e=events.find(ev=>ev.who===p.id)
  if(e){
   if(e.via>=0){p.score+=2;p.banks++}
   else p.directs++
   p.fade=Math.max(p.fade,e.via>=0?BANK_TIME:FADE)
  }else if(p.safe){
   if(p.fade<FADE&&p.safe%2===0)p.fade++
  }else if(--p.fade<=0)fade(p,players)
 }
 if(--r.left===0){
  r.phase='results';r.endReason='completed';r.left=manual?0:INTERMISSION;r.board=standings(players)
  for(const p of players){p.raised=p.moving=false;drop(p)}
 }
 return events
}
