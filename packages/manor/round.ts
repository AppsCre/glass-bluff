import {
  FADE, BANK_TIME, HZ, IMMUNITY, GUEST_GAP,
  step, stepMove, stepCatch, bot, useHouse, drop, restart,
  type Person, type Input, type Catch
} from './sim.ts'
import { spawns, roomId } from './plan.ts'
import {
  SHARD_DURATION, SHARD_SPAWNS,
  initShardState, preCatchShards, postCatchShards, resolveTimeoutWinner,
  shardBot, clearShardBrain,
  type DamageRule, type GameMode, type ShardRoundState
} from './shards.ts'
import { ghosts } from './bluff.ts'

export const DURATION=180*HZ,INTERMISSION=10*HZ,COUNTDOWN=3*HZ
// Extra results time after a lit mirror, for the victory shot that plays before the card.
export const VICTORY=4*HZ
export const NAME_MAX=20

export type Phase='playing'|'results'|'waiting'|'explore'|'lobby'|'countdown'|'paused'
export type EndReason='completed'|'early'|'not_enough_players'
export type StandingInput=Pick<Person,'id'|'name'|'score'|'directs'|'banks'|'framed'|'fades'|'bot'>&Partial<Pick<Person,'hasCenter'|'fitted'|'carrying'>>&{left?:boolean}
export type Result={
 id:number,name:string,score:number,directs:number,banks:number,framed:number,fades:number,
 hasCenter:boolean,fitted:number,carrying:number,bot:boolean,left:boolean,place:number,tied:boolean
}
export type Round={
 mode:GameMode,shard?:ShardRoundState,phase:Phase,left:number,number:number,
 open:number,looted:number,board:Result[],endReason:EndReason,awards?:Award[]
}
export type Award={title:string,id:number,name:string,note:string}

// A little glory for more than the winner: it is what makes people ask for another race.
export function raceAwards(players:Pick<Person,'id'|'name'|'portraits'|'fooled'|'steals'>[]):Award[]{
 const best=(title:string,key:'portraits'|'fooled'|'steals',note:(n:number)=>string):Award[]=>{
  const top=[...players].sort((a,b)=>b[key]-a[key]||a.id-b.id)[0]
  return top&&top[key]>0?[{title,id:top.id,name:top.name,note:note(top[key])}]:[]
 }
 const s=(n:number,one:string,many=one+'s')=>n+' '+(n===1?one:many)
 return [
  ...best('Master Bluffer','fooled',n=>'fooled '+s(n,'rival')),
  ...best('Sharpest Eye','portraits',n=>s(n,'portrait')),
  ...best('Light Fingers','steals',n=>s(n,'piece')+' snatched')
 ]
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
  mode:'soiree',phase:phase??(explore?'explore':'playing'),
  left:phase==='lobby'?0:phase==='countdown'?COUNTDOWN:DURATION,
  number:phase==='lobby'?0:1,
  open:0,looted:0,board:[],endReason:'completed'
 }
}

export function newShardRound(opts?: {
  damageRule?: DamageRule
  apertureGrowth?: boolean
  upstairsEnabled?: boolean
  explore?: boolean
}): Round {
  return {
    endReason:'completed',phase: opts?.explore ? 'explore' : 'playing',
    left: SHARD_DURATION,
    number: 1,
    open: 0,
    looted: 0,
    board: [],
    mode: 'shard-race',
    shard: initShardState(
      opts?.damageRule ?? 'wall-breaks-fitted',
      opts?.apertureGrowth ?? false,
      opts?.upstairsEnabled ?? true
    ),
  }
}

export function resetShardMatch(r: Round, players: Person[]) {
  const s = r.shard ?? initShardState()
  const next = r.number + 1
  const fresh = newShardRound({
    damageRule: s.damageRule,
    apertureGrowth: s.apertureGrowth,
    upstairsEnabled: s.upstairsEnabled,
  })
  Object.assign(r, fresh, { number: next, awards: [] })
  r.shard!.eventSeq = (next - 1) % 3 // a different twist opens each rematch
  const ordered = [...players].sort((a, b) => a.id - b.id)
  const shift = (next - 1) % Math.max(1, ordered.length)
  for (let i = 0; i < ordered.length; i++) {
    const p = ordered[i]
    const slot = 1 + ((i + shift) % SHARD_SPAWNS.length)
    restart(p, slot, SHARD_SPAWNS)
    clearShardBrain(p)
  }
}

// The one guest who won outright, or '' for a draw, a tie or no score.
export function soleWinner(board:Result[],mode:GameMode,winnerId=0,draw=false):string{
 if(mode==='shard-race')return draw||!winnerId?'':board.find(r=>r.id===winnerId)?.name||''
 const top=board.filter(r=>r.place===1&&r.score>0)
 return top.length===1?top[0].name:''
}
export function standings(players:StandingInput[],mode:GameMode='soiree',winnerId=0):Result[]{
 const sorted=players.map(({id,name,score,directs,banks,framed,fades,bot,left,hasCenter=false,fitted=0,carrying=0})=>({
  id,name,score,directs,banks,framed,fades,bot,hasCenter,fitted,carrying,left:!!left,place:1,tied:false
 })).sort((a,b)=>mode==='shard-race'
  ? Number(b.id===winnerId)-Number(a.id===winnerId)||b.fitted-a.fitted||a.id-b.id
  : b.score-a.score||b.banks-a.banks||a.fades-b.fades||a.id-b.id)
 for(let i=0;i<sorted.length;i++){
  if(i>0&&(mode==='shard-race'?sorted[i-1].id!==winnerId&&sorted[i].fitted===sorted[i-1].fitted:sameRank(sorted[i],sorted[i-1]))){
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
 if(r.shard)r.shard.shardEvents=[]
 if(r.phase==='lobby'||r.phase==='paused')return []
 if(r.phase==='countdown'){
  for(const p of players){p.raised=p.moving=false;drop(p)}
  if(--r.left<=0){
   r.phase='playing'
   r.left=r.shard?SHARD_DURATION:DURATION
  }
  return []
 }
 if(r.mode==='shard-race'){
  if(manual&&(opts?.hold||r.phase==='results'))return []
  return advanceShardRace(r,players,inputs,manual)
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

function closeRace(r: Round, players: Person[]) {
  r.awards = raceAwards(players)
  if (r.shard) { r.shard.decoys = []; r.shard.event = 0; r.shard.eventTicks = 0 }
  for (const p of players) { p.raised = p.moving = false; p.fit = p.light = p.charge = p.daze = p.rush = p.veil = 0; drop(p) }
}

function advanceShardRace(r: Round, players: Person[], inputs: Map<number, Input>, manual:boolean): Catch[] {
  const s = r.shard ??= initShardState()
  if (r.phase === 'results') {
    s.shardEvents = []
    if (--r.left === 0) resetShardMatch(r, players)
    return []
  }
  const solo = r.phase === 'explore'
  if (!solo && !manual) r.phase = players.length < 2 ? 'waiting' : 'playing'
  const playing = r.phase === 'playing'
  for (const p of [...players].sort((a, b) => a.id - b.id)) {
    p.safe = 0; p.cool = 0
    if (playing) {
      if (p.daze) p.daze--
      if (p.rush) p.rush--
      if (p.veil) p.veil--
      if (p.bluffCool) p.bluffCool--
    }
    if (p.bot) inputs.set(p.id, shardBot(p, players, s, s.shardTick))
  }
  stepMove(players, inputs)
  preCatchShards(s, players, inputs, playing)
  const catches = stepCatch(players, { shardMode: true, growth: s.apertureGrowth, ghosts: ghosts(s.decoys, players) })
  const completed = postCatchShards(s, players, catches, playing)
  if (!playing) return catches
  if (completed) {
    r.phase = 'results'; r.left = INTERMISSION + (s.draw ? 0 : VICTORY); r.board = standings(players, 'shard-race',s.winnerId)
    closeRace(r, players)
    return catches
  }
  if (--r.left === 0) {
    resolveTimeoutWinner(s, players)
    r.phase = 'results'; r.left = INTERMISSION; r.board = standings(players, 'shard-race',s.winnerId)
    closeRace(r, players)
  }
  return catches
}
