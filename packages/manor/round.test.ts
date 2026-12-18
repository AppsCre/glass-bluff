import {pieces,roomId,solids} from './plan.ts'
import {test} from 'node:test'
import assert from 'node:assert/strict'
import {make,HOLD,HZ,FADE,BANK_TIME,IMMUNITY,move,GUEST_GAP,drawers,front,interaction,sofas,candidate} from './sim.ts'
import {advance,newRound,soleWinner,standings,validateName,labelDuplicates,DURATION,INTERMISSION,COUNTDOWN} from './round.ts'
import {decode,snapshot} from './wire.ts'
const still=(yaw=0)=>({yaw,forward:0,strafe:0,raise:false,sprint:false})
const pair=()=>[Object.assign(make(1,'Lark'),{z:12}),Object.assign(make(2,'Fox'),{x:0,z:10})]

test('last instant saves a reflection, bank scores three and replenishes 40s',()=>{
 for(const bank of [false,true]){
  const r=newRound(),p=pair()
  p[0].fade=HOLD
  const aim=new Map([[1,{...still(bank?Math.atan2(7.77,1):0),raise:true}]])
  for(let i=0;i<HOLD;i++)advance(r,p,aim)
  assert.equal(p[0].score,bank?3:1);assert.equal(p[0].banks,Number(bank))
  assert.equal(p[0].directs,Number(!bank));assert.equal(p[1].framed,1)
  assert.equal(p[0].fade,bank?BANK_TIME:FADE);assert.equal(p[0].fades,0)
  assert.equal(p[1].immune,IMMUNITY)
 }
})
test('fading deducts up to two, clears locks, relocates and protects',()=>{
 const r=newRound(),p=pair()
 for(const score of [1,7]){
  const old={...p[0]}
  Object.assign(p[0],{score,fade:1})
  advance(r,p,new Map())
  assert.equal(p[0].score,Math.max(0,score-2));assert.equal(p[0].immune,IMMUNITY)
  assert.equal(p[0].fade,FADE);assert.equal(p[0].lock,0)
  assert(Math.hypot(old.x-p[0].x,old.z-p[0].z)>GUEST_GAP)
 }
})
test('180s match, frozen standings, late arrival and 10s rematch share one clock',()=>{
 const r=newRound(),p=pair()
 p[1].score=30
 for(let i=0;i<DURATION;i++)advance(r,p,new Map())
 assert.equal(r.phase,'results');assert.equal(r.left,INTERMISSION)
 assert.equal(r.board[0].name,'Fox')
 const old={...p[0]}
 p.push(make(3,'New guest'))
 for(let i=1;i<INTERMISSION;i++)advance(r,p,new Map([[1,{...still(),forward:1}]]))
 assert.deepEqual(p[0],old);assert.equal(r.board.length,2)
 advance(r,p,new Map())
 assert.equal(r.number,2);assert.equal(r.left,DURATION);assert.equal(r.phase,'playing')
 assert(p.every(a=>!a.score&&!a.fades&&a.fade===FADE))
})
test('a solo visitor can explore or wait for friends without fading',()=>{
 const p=pair().slice(0,1)
 for(const solo of [false,true]){
  const r=newRound(solo)
  for(let i=0;i<FADE+10;i++)advance(r,p,new Map())
  assert.equal(r.phase,solo?'explore':'waiting');assert.equal(p[0].fade,FADE)
  assert.equal(r.left,DURATION)
 }
})
test('the server packet carries the full round, guest and house state',()=>{
 const r=newRound(),p=pair()
 Object.assign(r,{open:6,looted:3,left:81,number:4})
 Object.assign(p[0],{score:10,directs:4,banks:2,framed:3,fades:1,fade:300,bot:true,safe:129,cool:846,reach:3,seat:5,lift:.5,vy:-1.2,bounced:true})
 const buf=snapshot(38,r,p,()=>44),got=decode(buf.buffer,new Map([[1,'Lark']]),1)
 assert.deepEqual(got.people[0],p[0]);assert.equal(got.ack,44)
 assert.deepEqual({...got.round,board:[],endReason:'completed'},r)
})

const use=()=>new Map([[1,{...still(),use:true}]])
test('every desk and cabinet awards its watch once per round, even if reopened',()=>{
 const r=newRound(true),p=make(1,'Tester')
 for(const [i,b] of drawers.entries()){
  Object.assign(p,front(b,1.08,b.kind==='desk'?0:.819),{fade:10,reach:0})
  assert.equal(interaction(p)?.index,i)
  for(let j=0;j<3;j++){
   advance(r,[p],use())
   assert.equal(p.fade,10+6*HZ)
   assert.equal(!!(r.open&(1<<i)),j%2===0)
   for(let n=0;n<13;n++)advance(r,[p],new Map())
  }
 }
 assert.equal(r.looted,(1<<drawers.length)-1)
})
test('sit on all sofas and stand clear of the furniture',()=>{
 const p=make(1,'Tester'),r=newRound(true)
 const blocked=()=>solids.some(q=>q.y+q.h>p.y+.25&&q.y<p.y+1.74&&Math.hypot(Math.max(0,Math.abs(q.x-p.x)-q.w/2),Math.max(0,Math.abs(q.z-p.z)-q.d/2))<.39)
 for(const [i,b] of sofas.entries()){
  Object.assign(p,front(b,1.04))
  if(blocked())Object.assign(p,front(b,1.04,1.45))
  assert(!blocked())
  advance(r,[p],use());assert.equal(p.seat,i+1)
  advance(r,[p],use());assert(!p.seat&&!blocked())
 }
})
test('jump onto each mattress, bounce, land and step off without crossing floors',()=>{
 for(const b of pieces.filter(b=>b.kind==='bed')){
  // The travelling chest obstructs the foot of the guest bed.
  const side=roomId(b.x,b.y,b.z)===15
  const p=Object.assign(make(1,'Tester'),side?front(b,0,-2.12):front(b,2.45))
  const heading=side?Math.PI/2:0
  let bounced=false
  for(let t=0;t<43;t++){
   move(p,{...still(heading),jump:t===0,forward:t<16?1:0})
   if(p.bounced&&p.vy>0)bounced=true
   if(roomId(p.x,p.y,p.z)===14)assert(p.lift<=.968)
  }
  assert(bounced);assert.equal(p.lift,.86);assert.equal(p.vy,0)
  for(let t=0;t<32;t++)move(p,{...still(heading),forward:t<16?-1:0})
  assert.equal(p.lift,0);assert.equal(p.y,b.y)
 }
})


test('sanctuary blocks both directions, restores four seconds and has a cooldown',()=>{
 const r=newRound(),p=pair(),bath=pieces.find(b=>b.kind==='tub')!
 Object.assign(p[0],front(bath,-1.35),{fade:5})
 Object.assign(p[1],front(bath,-3.35),{yaw:Math.PI})
 assert(candidate(p[0],p))
 advance(r,p,use())
 assert.equal(p[0].safe,240)
 for(let i=0;i<239;i++){
  assert(!candidate(p[0],p)&&!candidate(p[1],p))
  advance(r,p,new Map())
 }
 assert.equal(p[0].fade,125)
 advance(r,p,use())
 assert.equal(p[0].safe,0);assert(p[0].cool>0)
 assert(candidate(p[0],p))
})

test('shared placing, tiebreakers, and independent stat counters',()=>{
 const a=Object.assign(make(1,'Lark'),{score:4,directs:1,banks:1,framed:2,fades:0})
 const b=Object.assign(make(2,'Fox'),{score:4,directs:1,banks:1,framed:0,fades:0})
 const c=Object.assign(make(3,'Iris'),{score:4,directs:4,banks:0,framed:1,fades:0})
 const d=Object.assign(make(4,'Sage'),{score:4,directs:1,banks:1,framed:0,fades:1})
 const board=standings([d,c,b,a])
 assert.deepEqual(board.map(r=>[r.name,r.place,r.tied]),[
  ['Lark',1,true],
  ['Fox',1,true],
  ['Sage',3,false],
  ['Iris',4,false],
 ])
})

test('name validation and duplicate seat markers',()=>{
 assert.equal(validateName('').ok,false)
 assert.equal(validateName('   ').ok,false)
 assert.equal(validateName('!!!').ok,false)
 assert.equal(validateName('a'.repeat(21)).ok,false)
 assert.deepEqual(validateName('  Lady  V_2  '),{ok:true,name:'Lady V_2'})
 const labels=labelDuplicates([{id:1,name:'Lark'},{id:3,name:'lark'},{id:2,name:'Fox'}])
 assert.equal(labels.get(1),'Lark (#1)')
 assert.equal(labels.get(3),'lark (#3)')
 assert.equal(labels.get(2),'Fox')
})

test('manual round countdown freezes fade and results stay open',()=>{
 const r=newRound(false,'countdown'),p=pair()
 for(let i=0;i<COUNTDOWN-1;i++){
  advance(r,p,new Map([[1,{...still(),forward:1,raise:true}]]),{manual:true})
  assert.equal(r.phase,'countdown')
  assert.equal(p[0].fade,FADE)
 }
 advance(r,p,new Map(),{manual:true})
 assert.equal(r.phase,'playing')
 assert.equal(r.left,DURATION)
})

test('soleWinner names one outright winner and nobody on a draw or tie', () => {
  const row = (id: number, name: string, score: number, place: number) =>
    ({id, name, score, place, tied: false, directs: 0, banks: 0, framed: 0, fades: 0, hasCenter: true, fitted: 0, carrying: 0, bot: false, left: false})
  assert.equal(soleWinner([row(1, 'Lark', 5, 1), row(2, 'Fox', 3, 2)], 'soiree'), 'Lark')
  assert.equal(soleWinner([row(1, 'Lark', 5, 1), row(2, 'Fox', 5, 1)], 'soiree'), '')
  assert.equal(soleWinner([row(1, 'Lark', 0, 1)], 'soiree'), '')
  assert.equal(soleWinner([row(1, 'Lark', 0, 1), row(2, 'Fox', 0, 2)], 'shard-race', 2), 'Fox')
  assert.equal(soleWinner([row(1, 'Lark', 0, 1)], 'shard-race', 1, true), '')
})
