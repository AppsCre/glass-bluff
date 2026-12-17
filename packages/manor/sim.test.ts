import { test } from 'node:test'
import assert from 'node:assert/strict'
import { HEIGHT, mirrors, roomId, solids, spawns, stairs } from './plan.ts'
import { GUEST_GAP, HZ, HOLD, IMMUNITY, RADIUS, SPRINT, bot, candidate, contact, make, move, placeGuest, step, visible } from './sim.ts'
import type { Input, Person } from './sim.ts'

const walk=(yaw=0,sprint=false):Input=>({forward:1,strafe:0,yaw,sprint,raise:false})
const raise=(yaw=0):Input=>({forward:0,strafe:0,yaw,sprint:false,raise:true})
const at=(id:number,x:number,z:number,y=0)=>({...make(id,'Guest '+id),x,y,z})
const close=(v:number,expected:number)=>assert(Math.abs(v-expected)<1e-6,v+' != '+expected)

function standing(p:Person){
  assert(Math.abs(p.x)<24&&Math.abs(p.z)<21)
  if(p.y===HEIGHT)assert(Math.abs(p.x)>=5||Math.abs(p.z)>=5,'unprotected atrium')
  for(const b of solids){
    if(b.y+b.h<=p.y+.25||b.y>=p.y+1.74)continue
    const dx=Math.max(0,Math.abs(p.x-b.x)-b.w/2)
    const dz=Math.max(0,Math.abs(p.z-b.z)-b.d/2)
    assert(dx*dx+dz*dz>=RADIUS**2-1e-6,'body overlap in room '+roomId(p.x,p.y,p.z))
  }
}

test('all spawn slots have clearance and diagonal sprint respects the speed limit',()=>{
  assert(spawns.length>=32)
  for(let id=1;id<=spawns.length;id++)standing(make(id,'Test'))
  const p=at(1,0,14)
  move(p,{...walk(0,true),strafe:1,raise:true})
  close(Math.hypot(p.x,p.z-14),SPRINT/HZ)
  assert(!p.raised&&p.moving)
})

test('sprinting into a guest stops at contact and allows sliding or backing away',()=>{
  const p=at(1,0,14),q=at(2,0,12)
  const remotePose={...p}
  const inputs=new Map([[1,walk(0,true)]])
  q.immune=IMMUNITY
  for(let t=0;t<HZ;t++){
    step([p,q],inputs)
    move(remotePose,walk(0,true),[p,q])
    close(p.z,remotePose.z)
  }
  close(q.z,12);close(p.z,q.z+GUEST_GAP)
  assert(!p.moving)
  move(p,walk(Math.PI/4,true),[q])
  assert(p.x>.15);close(p.z,q.z+GUEST_GAP)
  move(p,walk(Math.PI,true),[q])
  close(p.z,q.z+GUEST_GAP+SPRINT/HZ)
})

test('opposite sprints never exchange sides, including on a ramp or in reversed seat order',()=>{
  for(const ramp of [true,false]){
    const run=(reverse:boolean)=>{
      const p=ramp?at(1,0,1,1.2):at(1,0,14)
      const q=ramp?at(2,0,-1,2.4):at(2,0,12)
      const inputs=new Map([[1,walk(0,true)],[2,walk(Math.PI,true)]])
      for(let t=0;t<HZ;t++){
        step(reverse?[q,p]:[p,q],inputs)
        assert(p.z-q.z>=GUEST_GAP-1e-7)
        standing(p);standing(q)
      }
      close(p.z-q.z,GUEST_GAP)
      return [p.z,q.z]
    }
    assert.deepEqual(run(false),run(true))
  }
})

test('guests in vertically stacked rooms may cross the same floor coordinates',()=>{
  const p=at(1,0,14),q=at(2,0,12,HEIGHT)
  for(let i=0;i<20;i++)move(p,walk(),[q])
  assert(p.z<q.z);close(p.y,0)
})

test('join and reconnect use a free spawn while preserving earned points',()=>{
  const guests=Array.from({length:31},(_,i)=>make(i+1,'Guest'))
  const p=make(32,'Returning')
  Object.assign(p,{x:guests[0].x,y:guests[0].y,z:guests[0].z,score:7,lock:3,target:1})
  placeGuest(p,guests)
  standing(p);assert.equal(p.score,7);assert.equal(p.lock,0)
  for(const q of guests)assert(Math.abs(q.y-p.y)>=1.74||Math.hypot(q.x-p.x,q.z-p.z)>=GUEST_GAP)
})

test('each stair can be climbed and descended at both speeds, with full landing clearance',()=>{
  for(const s of stairs)for(const sprint of [false,true])for(const sign of [1,-1]){
    const p=at(1,s.x,sign===1?s.foot+1:s.top-1,sign===1?0:HEIGHT)
    const from=p.z
    for(let i=0;i<100&&Math.abs(p.z-from)<10;i++){
      const prev=p.y
      move(p,walk(sign===1?0:Math.PI,sprint))
      standing(p)
      assert((p.y-prev)*sign>=0&&Math.abs(p.y-prev)<.15)
    }
    assert(Math.abs(p.z-from)>=10)
    assert.equal(p.y,sign===1?HEIGHT:0)
  }
})

test('stair flanks, the upper guardrail and the bottom backstop block shortcuts',()=>{
  for(const s of stairs){
    const a=at(1,s.x-s.w/2-1,(s.foot+s.top)/2)
    const b=at(2,s.x,s.top-1)
    const c=at(3,s.x,s.x? s.foot+1:6,HEIGHT)
    for(let n=0;n<50;n++){
      move(a,walk(Math.PI/2,true));move(b,walk(Math.PI,true));move(c,walk(0,true))
      standing(a);standing(b);standing(c)
    }
    assert(a.x<s.x-s.w/2&&b.z<s.top&&c.z>s.foot)
    assert.equal(c.y,HEIGHT)
  }
})

test('every mirror has a clear reciprocal route, and both reflected legs agree',()=>{
  for(const [via,m] of mirrors.entries()){
    let found=false
    for(const dist of [1.2,2.5,3.8,5.4])for(const offset of [0,-1,1]){
      const p=at(1,m.x+dist*m.nx+(offset+.7)*m.nz,m.z+dist*m.nz+(offset+.7)*m.nx,m.y)
      const q=at(2,m.x+dist*m.nx+(offset-.7)*m.nz,m.z+dist*m.nz+(offset-.7)*m.nx,m.y)
      const c=contact(p,q,via)
      if(!c)continue
      const d=contact(q,p,via)
      assert(d)
      close(d.x,c.x);close(d.y,c.y);close(d.z,c.z)
      close(c.x,m.x+offset*m.nz);close(c.z,m.z+offset*m.nx)
      p.yaw=Math.atan2(c.x-p.x,p.z-c.z)
      assert.deepEqual(candidate(p,[p,q]),{target:q.id,via})
      found=true
    }
    assert(found,'no route through mirror '+via)
  }
})

test('a bank requires both legs, a finite front face, and the correct floor',()=>{
  const via=mirrors.findIndex(m=>m.nx===-1&&m.z===10.2&&m.y===0)
  const p=at(1,0,12),q=at(2,0,10)
  assert(visible(p,q,via))
  assert(!visible(p,{...q,z:12},via),'past end of pane')
  assert(!visible(p,{...q,x:9},via),'behind mirror')
  assert(!visible(p,{...q,y:HEIGHT},via),'other floor')
  assert(!visible(p,{...q,z:8.4},via),'second leg through planter')
  assert(!visible({...q,z:8.4},p,via),'first leg through planter')
  assert(!visible(at(1,0,9),at(2,0,-6)),'through the staircase')
})

test('changing from a direct lock to a reflection resets progress and grants one portrait',()=>{
  const p=at(1,0,12),q=at(2,0,10),players=[p,q]
  const inputs=new Map([[p.id,raise()]])
  for(let i=1;i<HOLD;i++)assert.deepEqual(step(players,inputs),[])
  assert.equal(p.lock,HOLD-1)
  inputs.set(p.id,raise(Math.atan2(7.77,1)))
  step(players,inputs)
  assert.equal(p.lock,1)
  assert(p.via>=0)
  const via=p.via
  for(let i=2;i<HOLD;i++)step(players,inputs)
  assert.deepEqual(step(players,inputs),[{who:p.id,subject:q.id,via}])
  assert.equal(p.score,1);assert.equal(q.immune,IMMUNITY)
  for(let i=1;i<IMMUNITY;i++)assert.deepEqual(step(players,inputs),[])
  assert.equal(p.lock,0)
  step(players,inputs);assert.equal(p.lock,1)
  step(players,new Map([[p.id,{...walk(),raise:true}]]))
  assert.equal(p.lock,0)
})

test('simultaneous reciprocal catches count, rival claims on one subject tie in either player order',()=>{
  for(const reverse of [false,true]){
    const a=at(1,0,14),b=at(2,0,10),c=at(3,0,8)
    const inputs=new Map([[1,raise()],[2,raise(Math.PI)]])
    for(let i=0;i<HOLD;i++)step(reverse?[b,a]:[a,b],inputs)
    assert.equal(a.score,1);assert.equal(b.score,1)
    a.immune=0;b.immune=0
    inputs.delete(2);inputs.set(3,raise(Math.PI))
    for(let i=0;i<HOLD;i++)assert.deepEqual(step(reverse?[c,b,a]:[a,b,c],inputs),[])
    assert.equal(a.score,1);assert.equal(c.score,0);assert.equal(b.immune,0)
  }
})

test('32 guests navigate both floors, avoid furnishings and score using only ordinary controls',()=>{
  const players=Array.from({length:32},(_,i)=>make(i+1,'Guest '+i))
  const visited=players.map(()=>new Set<number>())
  let climbs=0,banks=0,total=0
  for(let t=0;t<60*HZ;t++){
    const inputs=new Map(players.map(p=>[p.id,bot(p,players,t)]))
    const prev=players.map(p=>p.y)
    const catches=step(players,inputs)
    for(const e of catches){total++;if(e.via>=0)banks++}
    for(const [i,p] of players.entries()){
      if(p.y===HEIGHT&&prev[i]!==HEIGHT)climbs++
      assert(Math.abs(p.y-prev[i])<.15)
      visited[i].add(roomId(p.x,p.y,p.z))
      standing(p)
      for(let j=0;j<i;j++){
        const q=players[j]
        if(Math.abs(q.y-p.y)<1.74)assert((q.x-p.x)**2+(q.z-p.z)**2>=GUEST_GAP**2-1e-6)
      }
    }
  }
  assert(climbs&&banks&&total===players.reduce((n,p)=>n+p.score,0))
  assert(visited.every(rooms=>rooms.size>2))
})

