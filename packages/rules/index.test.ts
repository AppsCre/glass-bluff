import test from 'node:test'
import assert from 'node:assert/strict'
import config from '../../production/baseline.json' with { type:'json' }
import type { Body, Input, Match, Seat, XY } from '../../production/contracts.ts'
import { aim16, angleDelta, createMatch, idle, move, routes, step, sweep, view } from './index.ts'
import { createHouse } from '../house/index.ts'

const {room,duel}=config
const east = { raise:true, aim16:0 }
const west = { raise:true, aim16:32768 }
const distance = (a: XY,b: XY)=>Math.hypot(a[0]-b[0],a[1]-b[1])
function body(p:XY):Body { return {p,facing:0,open:0,lock:null} }
function start(a:XY=[6,10],b:XY=[14,10]):Match {
  return {...createMatch(),phase:'live',phaseEndExclusive:duel.live,players:[body(a),body(b)]}
}
function play(s:Match,a:Partial<Input>={},b:Partial<Input>={}) {
  return step(s,[{...idle(s),...a},{...idle(s),...b}])
}
function advance(s:Match,n:number,a:Partial<Input>={},b:Partial<Input>={}) {
  while(n-->0) s=play(s,a,b).state
  return s
}
function codes(a:XY,b:XY){return routes(a,b,1).map(c=>c.route).join('')}

test('start, crossing, Crown, escape, side returns and cap ownership',()=>{
  assert.equal(codes([6.5,7.5],[13.5,7.5]),'')
  assert.equal(codes([5.5,7.5],[10,10]),'D')
  const a:XY=[5.5,7.5], b:XY=[14.5,7.5]
  assert.equal(codes(a,b),'N')
  const crown=routes(a,b,1)[0]
  assert.ok(crown.route==='N')
  assert.deepEqual(crown.contact,[10,0])
  const side=routes(a,[1.5,6.25],1)[0]
  assert.ok(side.route==='W')
  assert.ok(distance(side.contact,[0,6.517857142857143])<1e-9)
  assert.equal(codes(b,[18.5,6.25]),'E')
  assert.equal(codes([7,1],[7,3]).includes('N'),false)
  assert.ok(codes([7.00001,1],[7.00001,3]).includes('N'))
  assert.equal(codes([6,4],[14,4]).includes('D'),false)
  assert.ok(codes([6,3.9999],[14,3.9999]).includes('D'))
  const bank={raise:true,aim16:aim16(routes(b,a,0)[0].bearing)}
  let s=advance(start(a,b),32,{},bank)
  s=advance(s,7,{dx:1},bank)
  assert.equal(s.players[1].lock?.ticks,29)
  const broken=play(s,{dx:1},bank)
  assert.equal(broken.proof,null)
  assert.equal(broken.state.players[1].lock,null)
  assert.ok(broken.cues.some(c=>c.name==='warn' && c.mode==='end'))
  const still=play(s,{},bank)
  assert.equal(still.proof?.outcome.winners[0]?.path.route,'N')
})

test('all floor-study pairs match an independent edge-intersection oracle',()=>{
  const boxes=Object.values(room.solids)
  const valid=([x,y]:XY)=>boxes.every(([l,t,r,b])=>x<l||x>r||y<t||y>b)
  // Intersect each edge explicitly, independent of the slab implementation.
  function clear([x,y]:XY,[u,v]:XY){
    for(const [l,t,r,b] of boxes) {
      if(x!==u) for(const edge of [l,r]) {
        const a=(edge-x)/(u-x), z=y+a*(v-y)
        if(a>=0&&a<=1&&z>=t-1e-9&&z<=b+1e-9)return false
      }
      if(y!==v) for(const edge of [t,b]) {
        const a=(edge-y)/(v-y), z=x+a*(u-x)
        if(a>=0&&a<=1&&z>=l-1e-9&&z<=r+1e-9)return false
      }
    }
    return true
  }
  const points:XY[]=[]
  for(let y=.5;y<12;y++)for(let x=.5;x<20;x++)if(valid([x,y]))points.push([x,y])
  const counts=[0,0,0,0]
  for(let i=0;i<points.length;i++)for(let j=i+1;j<points.length;j++) {
    const a=points[i],b=points[j]
    let expected=clear(a,b)?'D':''
    for(const [id,[k,w,lo,hi]] of Object.entries(room.panes)){
      const d=Math.abs(a[k]-w),e=Math.abs(b[k]-w)
      const x=(e*a[1-k]+d*b[1-k])/(d+e)
      const q:XY=k?[x,w]:[w,x]
      if(x>lo&&x<hi&&clear(a,q)&&clear(b,q))expected+=id
    }
    assert.equal(codes(a,b),expected)
    assert.equal(codes(b,a),expected)
    counts[Number(expected.includes('D'))+2*Number(/[NWE]/.test(expected))]++
  }
  assert.deepEqual(counts,[7706,7646,3098,4770])
})

test('warning is private, score seals once on tick 40, reset swaps sides',()=>{
  let s=advance(createMatch(),duel.start)
  assert.equal(s.phase,'live')
  s=start()
  const cues=[]
  for(let i=1;i<=39;i++){
    const r=play(s,east)
    assert.equal(r.proof,null)
    cues.push(...r.cues)
    s=r.state
    assert.equal(view(s,1,0,null).incoming,i>=16)
    assert.equal(s.players[0].lock?.ticks??0,Math.max(0,i-duel.open))
    assert.equal('lock' in view(s,1,0,null).players[0],false)
  }
  assert.equal(cues.filter(c=>c.name==='warn'&&c.mode==='begin').length,1)
  assert.equal(cues.filter(c=>c.name==='acquire').length,1)
  const {proof,state}=play(s,east)
  assert.equal(proof?.tick,40)
  assert.deepEqual(state.scores,[1,0])
  assert.deepEqual(s.scores,[0,0])
  assert.equal(state.phase,'reveal')
  assert.equal(play(state,east).proof,null)
  const next=advance(state,duel.reveal,east)
  assert.equal(next.phase,'live')
  assert.equal(next.round,2)
  assert.deepEqual(next.players[1].p,[6.5,7.5])
  assert.equal(next.players[0].open,0)
  assert.equal(proof?.poses[0].lock?.ticks,30)
  const win=play({...s,scores:[2,1]},east)
  assert.equal(win.proof?.next,'result')
  assert.equal(advance(win.state,duel.reveal).phase,'result')
})

test('sealing tick respects release, movement even into a wall, simultaneous verdict and timeout',()=>{
  const s=advance(start([.3,10],[12,10]),39,east,west)
  assert.equal(play(s,east,west).proof?.outcome.kind,'double')
  for (const cancel of [{raise:false},{dx:-1 as const},{moved:true},{round:0},{aim16:NaN}]) {
    const r=play(s,{...east,...cancel},west)
    assert.deepEqual(r.state.scores,[0,1])
    assert.equal(r.state.players[0].open,0)
    assert.equal(r.state.players[0].p[0],.3)
  }
  const last={...s,phaseEndExclusive:40}
  assert.equal(play(last,east).proof?.outcome.kind,'portrait')
  assert.equal(play(last).proof?.outcome.kind,'time')
  assert.equal(play({...last,blanks:2}).proof?.next,'result')
  const first=play(advance(advance(start(),1,east),38,east,west),east,west)
  assert.equal(first.proof?.outcome.kind,'portrait')
  assert.equal(first.proof?.poses[1].lock?.ticks,29)
})

test('turn across zero, closed aperture and one empty sample on path switch',()=>{
  const s=play(start(),{...east,aim16:aim16(-Math.PI/180)}).state
  const u=play(s,{...east,aim16:aim16(Math.PI/180)}).state
  assert.ok(Math.abs(angleDelta(u.players[0].facing,s.players[0].facing)-Math.PI/120)<1e-8)
  const aperture=12*Math.PI/180
  const edge=advance(start([2,2],[6,2+4*Math.tan(aperture)]),11,east)
  assert.equal(edge.players[0].lock?.route,'D')
  const beyond=advance(start([2,2],[6,2+4*Math.tan(aperture+.001)]),11,east)
  assert.equal(beyond.players[0].lock,null)
  const held=advance(start([4,.5],[16,.5]),14,east)
  assert.equal(held.players[0].lock?.route,'D')
  const shift={...east,aim16:aim16(-.3)}
  const holding=advance(held,6,shift)
  assert.equal(holding.players[0].lock?.route,'D')
  const gap=advance(holding,3,shift)
  assert.equal(gap.players[0].lock,null)
  const renewed=play(gap,shift).state.players[0].lock
  assert.equal(renewed?.route,'N')
  assert.equal(renewed?.ticks,1)
})

test('disk sweep, corners, pinned bodies and symmetry on long walks',()=>{
  assert.deepEqual(move([2,6],[12,0]),[3.2,6])
  assert.deepEqual(move([6,7.25],[1.75,1]),[7.75,8.25])
  const contact=sweep([[6,10],[6.62,10]],[[.06,0],[0,0]])
  assert.ok(distance(contact[0],[6.02,10])<1e-10)
  assert.deepEqual(contact[1],[6.62,10])
  let seed=313
  const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
  let s=start([1,1],[2,1])
  for(let k=0;k<500;k++){
    const aim=()=>({dx:Math.floor(random()*3-1) as Input['dx'],dy:Math.floor(random()*3-1) as Input['dy']})
    const a=aim(), b=aim()
    s={...s,tick:0}
    const mirror:Match={...s,players:[s.players[1],s.players[0]]}
    const n=1+Math.round(random()*48)
    const rev=advance(mirror,n,b,a)
    s=advance(s,n,a,b)
    assert.ok(distance(s.players[0].p,s.players[1].p)>=.6-1e-7)
    for(const seat of [0,1] as const) {
      assert.ok(distance(s.players[seat].p,rev.players[1-seat].p)<1e-6)
      const [x,y]=s.players[seat].p
      assert.ok(x>.29999&&y>.29999&&x<19.70001&&y<11.70001)
      for(const [l,t,r,b] of Object.values(room.solids)){
        assert.ok(Math.hypot(Math.max(l-x,x-r,0),Math.max(t-y,y-b,0))>=.3-1e-7)
      }
    }
  }
})

test('seeded CPU uses normal inputs, finishes sets and never reads a lowered rival cursor',()=>{
  const run=(seed:number,left:Seat)=>{
    const a=createHouse(0,'normal',seed), b=createHouse(1,'easy',seed+123)
    let s=createMatch(1,left)
    const out=[]
    while(s.tick<4000 && s.phase!=='result'){
      const result=step(s,[a(s),b(s)])
      if(result.proof)out.push(result.proof)
      s=result.state
    }
    assert.equal(s.phase,'result')
    assert.ok(s.scores.includes(3))
    return out
  }
  assert.deepEqual(run(543,0),run(543,0))
  const seen=new Set<string>()
  for(let seed=1;seed<=20;seed++) {
    for(const proof of run(seed,(seed%2) as Seat)) for(const w of proof.outcome.winners)seen.add(w.path.route)
  }
  assert.ok(seen.size>1)
  const a=createHouse(0,'normal',505), b=createHouse(0,'normal',505)
  let s=createMatch()
  for(let i=0;i<600;i++){
    const intent=a(s)
    assert.deepEqual(intent,b({...s,players:[s.players[0],{...s.players[1],facing:1.57}]}))
    s=step(s,[intent,idle(s)]).state
  }
})
