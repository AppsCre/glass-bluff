import config from '../../production/baseline.json' with { type: 'json' }
import type { Candidate, Input, Match, Route, Seat, XY } from '../../production/contracts.ts'
import { aim16, angleDelta, idle, move, routes } from '../rules/index.ts'

type Observation = { p:XY, facing:number, raised:boolean, incoming:boolean }
const { room,duel } = config
const distance = (a:XY,b:XY) => Math.hypot(a[0]-b[0],a[1]-b[1])
const west: XY[] = [
  [1.5,6.25],[2.7,4.2],[2.7,7.8],[5.6,4.2],[5.6,7.6],
  [6.5,7.5],[6.5,9.95],[7.3,3.3],[7.3,8.7],[5.5,2],[1.6,10]
]
const marks: XY[] = [...west,...west.map<XY>(([x,y])=>[20-x,y]),[10,2],[10,10],[10,3.3],[10,8.7]]

// Verify actual body clearance, including the rounded corners.
function canWalk(a:XY,b:XY) {
  return distance(move(a,[b[0]-a[0],b[1]-a[1]]),b) < 1e-5
}
let graph: number[][] | undefined
function path(from:XY, to:XY): XY[] {
  if (canWalk(from,to)) return [to]
  graph ??= marks.map(a=>marks.map(b=>canWalk(a,b)?distance(a,b):Infinity))
  const cost = marks.map(p=>canWalk(from,p)?distance(from,p):Infinity)
  const prev = marks.map(()=>-1), done = new Set<number>()
  let nearest = -1, best = Infinity
  for (;;) {
    let i = -1, low = best
    for (let j = 0;j<cost.length;j++) if (!done.has(j) && cost[j]<low) {
      low=cost[j]
      i=j
    }
    if (i<0) break
    done.add(i)
    const length = low + distance(marks[i],to)
    if (length<best && canWalk(marks[i],to)) { best=length; nearest=i }
    for (let j=0;j<cost.length;j++) {
      const c = low + graph[i][j]
      if (cost[j]>c) { cost[j]=c; prev[j]=i }
    }
  }
  const points=[to]
  for (let i=nearest;i>=0;i=prev[i]) points.unshift(marks[i])
  return points
}

function direction(a:XY,b:XY): [Input['dx'],Input['dy']] {
  const x=b[0]-a[0], y=b[1]-a[1]
  const axis = (v:number): Input['dx'] => v>0?1:v<0?-1:0
  return [Math.abs(x)<Math.abs(y)*0.42?0:axis(x), Math.abs(y)<Math.abs(x)*0.42?0:axis(y)]
}

export function createHouse(seat:Seat, level:'easy'|'normal', seed:number): (s:Match)=>Input {
  const opponent = seat===0?1:0
  const easy = level==='easy'
  const rand = () => {
    seed = (Math.imul(seed,1664525)+1013904223)>>>0
    return seed/4294967296
  }
  const between = (a:number,b:number)=>Math.floor(a+rand()*(b+1-a))
  const observe: Observation[] = []
  const habits: ('crown'|'door'|'other')[]=[]
  let epoch='', delay=0, earliest=0, nextPoll=0, lastThreat=-Infinity, waitUntil=0
  let watchingUntil=0
  let goal:XY[] = [], aim=0, aimOffset=0, anchor: Route|null=null, holdUntil=0, stall=0
  let last:XY=[0,0], firstLook=0, preferBank=false, impression=false

  return (s:Match) => {
    const input=idle(s)
    if (s.phase!=='live') return input
    const me=s.players[seat], them=s.players[opponent]
    const p=me.p, tick=s.tick
    const id=[s.set,s.round,s.attempt].join('/')
    if (epoch!==id) {
      epoch=id
      observe.length=0
      delay=easy?between(23,24):between(15,20)
      const left=seat===s.startLeft
      const expectsCrown=habits.includes('crown')
      preferBank=s.round>1 && rand()<(expectsCrown ? .18 : habits.includes('door') ? .82 : .55)
      impression=false
      const opening:XY = preferBank?[left?5.5:14.5,7.5]:[left?6.5:13.5,10]
      goal=[opening]
      if (!preferBank) goal.push([10,10])
      earliest=tick+(easy?between(80,126):between(46,76))
      watchingUntil=preferBank?earliest+28:0
      waitUntil=tick+between(4,easy?25:14)
      nextPoll=tick
      firstLook=0
      anchor=null
      aim=left?0:Math.PI
      last=p
      lastThreat=-Infinity
      stall=0
    }

    // The rival's cursor and lock are hidden. Only the public danger flag
    // and raised stance can influence a decision, after a perception delay.
    observe.push({p:them.p,raised:them.open>0,facing:them.facing,incoming:(them.lock?.ticks??0)>=duel.warn})
    if (observe.length>delay+1) observe.shift()
    const seen=observe[0]
    if (observe.length===delay+1 && tick>=nextPoll) {
      nextPoll=tick+between(4,easy?12:7)
      const possibilities=routes(p,seen.p,opponent)
      if (seen.raised && !impression) {
        impression=true
        habits.push(Math.sin(seen.facing)<-.55?'crown':Math.sin(seen.facing)>.25?'door':'other')
        if (habits.length>2) habits.shift()
      }
      const threatening=seen.raised && routes(seen.p,p,seat)
        .some(c=>Math.abs(angleDelta(c.bearing,seen.facing))<Math.PI/11)
      const mayFlee = tick-lastThreat>85 && (!me.lock || me.lock.ticks<10)
      if ((threatening || seen.incoming) && mayFlee) {
        lastThreat=tick
        if (rand()<(easy ? .17 : .50)) {
          // Try one step across their view or behind a nearby solid.
          let best=-Infinity
          let escape=p
          for (let i=0;i<8;i++) {
            const theta=i*Math.PI/4
            const q=move(p,[Math.cos(theta)*1.4,Math.sin(theta)*1.4])
            const options=routes(seen.p,q,seat)
            const score=Math.min(.75,...options.map(c=>Math.abs(angleDelta(c.bearing,seen.facing)))) +
              rand()*.18+distance(q,p)*.1
            if (score>best) { best=score; escape=q }
          }
          goal=[escape]
          watchingUntil=0
          anchor=null
          earliest=tick+between(13,24)
          firstLook=0
        }
      }

      if (anchor) {
        const route=possibilities.find(c=>c.route===anchor)
        if (route) aim=route.bearing+aimOffset
        if (!me.lock && tick>=holdUntil) {
          anchor=null
          firstLook=0
          earliest=tick+between(17,36)
          goal=[]
        }
      } else if (tick>=earliest && possibilities.length) {
        if (!firstLook) firstLook=tick+between(3,easy?20:10)
        if (tick>=firstLook) {
          const bank=possibilities.find(c=>c.route!=='D')
          const pick:Candidate = bank && (preferBank || rand()<.23) ? bank : possibilities[0]
          anchor=pick.route
          aimOffset=(rand()-.5)*(easy ? .31 : .15)
          aim=pick.bearing+aimOffset
          holdUntil=tick+between(49,easy?92:70)
        }
      } else if (!possibilities.length) firstLook=0
    }

    if (anchor) return {...input,raise:true,aim16:aim16(aim)}
    if (tick<waitUntil) return input
    stall = distance(p,last)<.008 ? stall+1 : 0
    last=p
    while (goal.length && distance(p,goal[0])<.15) goal.shift()
    if (!goal.length && tick<watchingUntil) return input
    if (!goal.length || stall>6) {
      let best=-Infinity, target=marks[0]
      for (const mark of marks) {
        const d=distance(mark,p)
        if (d<.7 || distance(mark,seen.p)<1.1) continue
        const choices=routes(mark,seen.p,opponent)
        const bank=choices.some(c=>c.route!=='D')
        const score=rand()*1.5-d*.3 + (choices.length?6:0) + (bank&&preferBank?1.4:0)
          + (canWalk(p,mark)?1.2:0)
        if (score>best) { best=score; target=mark }
      }
      goal=path(p,target)
      stall=0
    }
    const [dx,dy]=direction(p,goal[0])
    return {...input,dx,dy,moved:true,aim16:aim16(Math.atan2(dy,dx))}
  }
}
