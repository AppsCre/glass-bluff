import config from '../../production/baseline.json' with { type: 'json' }
import type { Body, Candidate, Cue, Finish, Input, Match, Pair, Proof, Seat, Stance, View, XY } from '../../production/contracts.ts'
import { angleDelta, radians, routes, sweep } from './geometry.ts'

export { aim16, angleDelta, move, routes, sweep } from './geometry.ts'

const { duel, room } = config
const field = duel.halfAngleDeg * Math.PI / 180
const turn = duel.turnDegPerSecond / duel.hz * Math.PI / 180
const speed = room.speed / duel.hz
const seats = [0, 1] as const
const rival = (s: Seat): Seat => s === 0 ? 1 : 0
type Walker = Body & { moving?: boolean, stride?: number }

function spawn(startLeft: Seat): Pair<Body> {
  const place = (i: Seat): Body => ({
    p: [room.starts[i][0],room.starts[i][1]], facing: i * Math.PI, open: 0, lock: null
  })
  return [place(startLeft), place(rival(startLeft))]
}

export function createMatch(set = 1, startLeft: Seat = 0): Match {
  return {
    set, round: 1, attempt: 0, tick: 0, phase: 'countdown', phaseEndExclusive: duel.start,
    players: spawn(startLeft), scores: [0, 0], blanks: 0, startLeft
  }
}

export function idle(s: Match): Input {
  return { set:s.set, round:s.round, attempt:s.attempt, seq:s.tick+1, tick:s.tick+1,
    dx:0, dy:0, moved:false, raise:false, aim16:0 }
}

export function view(s: Match, me: Seat, ack: number, proof: Proof | null): View {
  const stance = ({ p, open, facing, moving }: Walker): Stance => ({ p, open, facing, moving: !!moving })
  const { players, ...common } = s
  return {
    ...common, me, ack, proof,
    players: [stance(players[0]),stance(players[1])],
    lock: s.phase === 'live' ? players[me].lock : null,
    incoming: s.phase === 'live' && (players[rival(me)].lock?.ticks ?? 0) >= duel.warn
  }
}

function accepted(s: Match, i: Input) {
  const axis = (x: number) => x === 0 || x === 1 || x === -1
  return i && i.tick === s.tick + 1 && i.set === s.set && i.round === s.round && i.attempt === s.attempt
    && axis(i.dx) && axis(i.dy) && Number.isInteger(i.aim16) && i.aim16 >= 0 && i.aim16 < 65536
    && typeof i.moved === 'boolean' && typeof i.raise === 'boolean' ? i : idle(s)
}

function displacement({dx,dy}: Input): XY {
  const k = dx && dy ? speed * Math.SQRT1_2 : speed
  return [dx*k,dy*k]
}

function advance(old: Walker, p: XY, i: Input, target: XY, other: Seat, tick: number): Walker {
  const length = Math.hypot(p[0] - old.p[0], p[1] - old.p[1])
  const moving = length > room.epsilon
  const stride = moving ? ((old.stride ?? 0) + length) % 1 : 0
  if (i.moved || i.dx || i.dy || !i.raise) {
    const facing = moving ? Math.atan2(p[1]-old.p[1], p[0]-old.p[0]) : old.facing
    return { p, facing, moving, stride, open:0, lock:null }
  }
  const aim = radians(i.aim16)
  const delta = angleDelta(aim,old.facing)
  const facing = old.open ? angleDelta(old.facing + Math.max(-turn,Math.min(turn,delta)),0) : angleDelta(aim,0)
  const body: Walker = { p, facing, moving, stride, open:Math.min(duel.open,old.open+1), lock:null }
  if (old.open < duel.open) return body

  // Ordered candidates preserve D/N/W/E on ties. Losing a path consumes
  // this sample even when a second path is already inside the aperture.
  let best: Candidate | undefined
  let error = Infinity
  for (const c of routes(p,target,other)) {
    if (old.lock && (old.lock.route !== c.route || old.lock.subject !== other)) continue
    const e = Math.abs(angleDelta(c.bearing,facing))
    if (e <= field + room.epsilon && e < error - room.epsilon) {
      best = c
      error = e
    }
  }
  if (best) body.lock = { ...best, ticks:(old.lock?.ticks ?? 0)+1, since:old.lock?.since ?? tick }
  return body
}

function finish(winner: Seat, players: Pair<Body>): Finish {
  const lock = players[winner].lock!
  return { winner, subject: lock.subject,
    path: lock.route === 'D' ? { route:'D' } : { route:lock.route, contact:lock.contact } }
}

function over(s: Match) {
  return s.scores.some(n=>n>=duel.portraits) || s.blanks >= duel.blankLimit
}

type Change = { state:Match, proof:Proof|null, cues:Cue[] }

export function step(s: Match, inputs: Pair<Input>): Change {
  const tick = s.tick + 1
  const cues: Cue[] = []
  const out = (state: Match, proof: Proof|null = null): Change => ({ state, proof, cues })
  const emit = (name: Cue['name'], source: Cue['source']='system', audience: Cue['audience']='both',
                mode: Cue['mode']='once', details: Partial<Pick<Cue,'point'|'route'|'progress'>>={}) => {
    const {set,round,attempt} = s
    cues.push({set,round,attempt,tick,name,source,audience,mode,confirmed:true,
      id:[set,round,attempt,tick,source,name,mode].join('/'), ...details})
  }

  if (s.phase === 'countdown' || s.phase === 'reveal') {
    if (tick < s.phaseEndExclusive) return out({...s,tick})
    if (s.phase === 'reveal' && over(s)) {
      emit('result')
      return out({...s,tick,phase:'result',phaseEndExclusive:tick})
    }
    const reset = s.phase === 'reveal'
    const startLeft = reset ? rival(s.startLeft) : s.startLeft
    emit('ready')
    return out({...s,tick,phase:'live',phaseEndExclusive:tick+duel.live,
      round:s.round+Number(reset),attempt:reset?0:s.attempt,startLeft,players:reset?spawn(startLeft):s.players})
  }
  if (s.phase !== 'live') return out(s)

  const a = accepted(s,inputs[0]), b = accepted(s,inputs[1])
  const [u,v] = s.players
  const [p,q] = sweep([u.p,v.p],[displacement(a),displacement(b)])
  const players: Pair<Walker> = [advance(u,p,a,q,1,tick), advance(v,q,b,p,0,tick)]

  const first = players[0].lock?.ticks === duel.hold
  const second = players[1].lock?.ticks === duel.hold
  const ending = first || second || tick >= s.phaseEndExclusive
  for (const seat of seats) {
    const old: Walker = s.players[seat], now = players[seat]
    const point = now.p
    if (now.moving && (!old.moving || (now.stride ?? 0) < (old.stride ?? 0))) {
      emit('step', seat, 'both', 'once', {point})
    }
    if (now.open && !old.open) emit('raise',seat,'both','once',{point})
    if (old.open && !now.open) emit('drop',seat,'both','once',{point})
    if (old.lock && (!now.lock || ending)) {
      emit('hold',seat,seat,'end')
      if (old.lock.ticks >= duel.warn) emit('warn',seat,rival(seat),'end')
      if (!ending) emit('break',seat,seat)
    }
    if (now.lock && !ending) {
      const { ticks,route } = now.lock
      if (ticks === 1) emit('acquire',seat,seat,'once',{route})
      emit('hold',seat,seat,ticks===1?'begin':'update',{route,progress:ticks/duel.hold})
      if (ticks === duel.warn) emit('warn',seat,rival(seat),'begin')
    }
  }
  if (!ending) return out({...s,tick,players})

  const { set,round,attempt } = s
  const scores: [number,number] = [...s.scores]
  let blanks = s.blanks
  let outcome: Proof['outcome']
  if (first !== second) {
    const winner = first ? 0 : 1
    scores[winner]++
    outcome = {kind:'portrait',winners:[finish(winner,players)]}
    emit('catch',winner,'both','once',{point:players[winner].p,route:players[winner].lock!.route})
  } else {
    blanks++
    outcome = first ? {kind:'double',winners:[finish(0,players),finish(1,players)]} : {kind:'time',winners:[]}
    emit(outcome.kind)
  }
  const state: Match = { ...s,tick,players,scores,blanks,phase:'reveal',phaseEndExclusive:tick+duel.reveal }
  return out(state,{
    set,round,attempt,tick,board:config.revision,id:[set,round,attempt,tick].join('/'),
    poses:players,scores,blanks,outcome,next:over(state)?'result':'live'
  })
}
