// Planning contract, no runtime dependencies. Matching units and wire fixtures are mandatory.
export type XY = readonly [number, number] // floor x east, y south, meters
export type Seat = 0 | 1
export type Route = "D" | "N" | "W" | "E"
export type Pair<T> = readonly [T,T] // by seat, independent of spawn order
export type Phase = "waiting" | "ready" | "countdown" | "live" | "reveal" | "result" | "rejoin" | "closed"
export type Epoch = { set:number, round:number, attempt:number }
export type Input = Epoch & {
  seq:number, tick:number, dx:-1|0|1, dy:-1|0|1, aim16:number, raise:boolean, moved:boolean
} // aim16 is a uint16 turn from east toward south. moved includes opposed keys and short taps.
export type Path = { route:"D" } | { route:Exclude<Route,"D">, contact:XY }
export type Candidate = Path & { subject:Seat, bearing:number } // bearing in radians
export type Lock = Candidate & { since:number, ticks:number }
export type Body = { p:XY, facing:number, open:number, lock:Lock|null } // public facing frozen while down
export type Match = Epoch & { tick:number, phase:Phase, phaseEndExclusive:number,
  players:Pair<Body>, scores:Pair<number>, blanks:number, startLeft:Seat }
export type Finish = { winner:Seat, path:Path, subject:Seat }
export type Outcome = { kind:"portrait", winners:readonly [Finish] } |
  { kind:"double", winners:readonly [Finish,Finish] } | { kind:"time", winners:readonly [] }
export type Proof = Epoch & { id:string, tick:number, board:string, poses:Pair<Body>, scores:Pair<number>,
  blanks:number, outcome:Outcome, next:"countdown"|"live"|"result" }
// One player's reduced view. Never send the rival's desired angle, secret state or exact progress.
export type Stance = { p:XY, facing:number, open:number, moving:boolean }
export type View = Omit<Match,"players"> & { players:Pair<Stance>, me:Seat, lock:Lock|null,
  incoming:boolean, ack:number, proof:Proof|null }
export type EventName = "ui"|"ready"|"step"|"cloth"|"raise"|"drop"|"acquire"|"hold"|
  "warn"|"break"|"catch"|"trace"|"mount"|"double"|"time"|"result"|"room"|"ambience"
export type Cue = Epoch & { id:string, tick:number, name:EventName, source:Seat|"system",
  audience:Seat|"both", point?:XY, route?:Route, progress?:number,
  mode:"once"|"begin"|"update"|"end", confirmed:boolean }
export interface Rules {
  routes(eye:XY, target:XY, subject:Seat): readonly Candidate[]
  step(state:Match, inputs:Pair<Input>): {state:Match, proof:Proof|null, cues:readonly Cue[]}
  view(state:Match, seat:Seat, ack:number, proof:Proof|null): View
}
export type ClientPacket =
  | {t:"hello", protocol:1, board:string, build:string, action:"create"|"join"|"resume", code?:string, token?:string}
  | {t:"input", input:Input}
  | {t:"ready"|"again"|"leave"|"resync", epoch:Epoch}
  | {t:"ping", clientMs:number}
export type ServerPacket =
  | {t:"seat", me:Seat, code:string, token:string, view:View}
  | {t:"snap", view:View}
  | {t:"event", cue:Cue}
  | {t:"proof", proof:Proof}
  | {t:"pong", clientMs:number, serverMs:number, tick:number}
  | {t:"presence", here:Pair<boolean>, ready:Pair<boolean>, again:Pair<boolean>}
  | {t:"error", reason:"gone"|"full"|"expired"|"version"|"busy"|"invalid"|"disconnect"}
export interface Frame {
  view:View, local:Stance, candidates:readonly Candidate[], active:Lock|null,
  nowMs:number, tickFloat:number, hideMotion:boolean
}
export interface Presentation {
  draw(frame:Frame):void
  emit(cue:Cue):void
  reset(epoch:Epoch):void
  dispose():void
}
