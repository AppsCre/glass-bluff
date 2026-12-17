import {FADE,BANK_TIME,HZ,IMMUNITY,GUEST_GAP,step,bot,useHouse,drop,restart,type Person,type Input,type Catch} from './sim.ts'
import {spawns,roomId} from './plan.ts'

export const DURATION=180*HZ,INTERMISSION=10*HZ
export type Result=Pick<Person,'id'|'name'|'score'|'banks'|'fades'|'bot'>
export type Round={
 phase:'playing'|'results'|'explore'|'waiting',left:number,number:number,
 open:number,looted:number,board:Result[]
}
export function newRound(explore=false):Round{
 return {phase:explore?'explore':'playing',left:DURATION,number:1,open:0,looted:0,board:[]}
}
export function standings(players:Person[]):Result[]{
 return players.map(({id,name,score,banks,fades,bot})=>({id,name,score,banks,fades,bot}))
  .sort((a,b)=>b.score-a.score||b.banks-a.banks||a.fades-b.fades||a.id-b.id)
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
 const {score,fades,banks,cool}=p
 restart(p,slot)
 Object.assign(p,{score:Math.max(0,score-2),fades:fades+1,banks,cool,immune:IMMUNITY})
 for(const q of players)if(q.target===p.id)drop(q)
}
export function advance(r:Round,players:Person[],inputs:Map<number,Input>):Catch[]{
 if(r.phase==='results'){
  if(--r.left===0){
   const next=r.number+1
   Object.assign(r,newRound(),{number:next})
   for(const p of players)restart(p,1+(p.id-1+7*(next-1))%spawns.length)
  }
  return []
 }
 const solo=r.phase==='explore'
 if(!solo)r.phase=players.length<2?'waiting':'playing'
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
 for(const p of players){
  const e=events.find(e=>e.who===p.id)
  if(e){
   if(e.via>=0){p.score+=2;p.banks++}
   p.fade=Math.max(p.fade,e.via>=0?BANK_TIME:FADE)
  }else if(p.safe){
   if(p.fade<FADE&&p.safe%2===0)p.fade++
  }else if(--p.fade<=0)fade(p,players)
 }
 if(--r.left===0){
  r.phase='results';r.left=INTERMISSION;r.board=standings(players)
  for(const p of players){p.raised=p.moving=false;drop(p)}
 }
 return events
}
