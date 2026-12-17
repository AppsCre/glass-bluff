import {type Person} from './sim.ts'
import {type Round} from './round.ts'
export const VERSION=3,HEADER=18,STRIDE=44
const phases=['playing','results','waiting','explore','lobby','countdown','paused'] as const
export function snapshot(tick:number,r:Round,people:Person[],ack:(id:number)=>number){
 const bytes=new Uint8Array(HEADER+people.length*STRIDE),d=new DataView(bytes.buffer)
 d.setUint32(0,tick,true);d.setUint8(4,people.length);d.setUint8(5,phases.indexOf(r.phase))
 d.setUint16(6,r.left,true);d.setUint16(8,r.number,true)
 d.setUint32(10,r.open,true);d.setUint32(14,r.looted,true)
 let i=HEADER
 for(const p of people){
  d.setUint16(i,p.id,true)
  for(const [index,value] of [[2,p.x],[4,p.y],[6,p.z],[35,p.lift],[37,p.vy]])d.setInt16(i+index,Math.round(value*1000),true)
  d.setInt16(i+8,Math.round(Math.atan2(Math.sin(p.yaw),Math.cos(p.yaw))*32767/Math.PI),true)
  d.setUint8(i+10,+p.moving|(+p.raised<<1)|(+p.bot<<2)|(+p.bounced<<3))
  d.setUint8(i+11,p.lock);d.setUint32(i+12,p.score,true)
  d.setUint16(i+16,p.immune,true);d.setUint16(i+18,p.target,true);d.setInt16(i+20,p.via,true)
  d.setUint32(i+22,ack(p.id),true)
  d.setUint16(i+26,p.fade,true);d.setUint8(i+28,p.fades);d.setUint16(i+29,p.banks,true)
  d.setUint8(i+31,p.safe);d.setUint16(i+32,p.cool,true);d.setUint8(i+34,p.seat);d.setUint8(i+39,p.reach)
  d.setUint16(i+40,p.directs,true);d.setUint16(i+42,p.framed,true)
  i+=STRIDE
 }
 return bytes
}
export function decode(buf:ArrayBuffer,names:Map<number,string>,me:number){
 const d=new DataView(buf),size=d.getUint8(4),phase=phases[d.getUint8(5)]
 if(!phase||size>32||HEADER+size*STRIDE!==buf.byteLength)throw Error('Unexpected manor frame')
 const people:Person[]=[]
 const round={phase,left:d.getUint16(6,true),number:d.getUint16(8,true),open:d.getUint32(10,true),looted:d.getUint32(14,true)}
 let ack=0
 for(let i=HEADER;i<buf.byteLength;i+=STRIDE){
  const id=d.getUint16(i,true),bits=d.getUint8(i+10)
  people.push({id,name:names.get(id)||'Guest '+id,x:d.getInt16(i+2,true)/1000,y:d.getInt16(i+4,true)/1000,z:d.getInt16(i+6,true)/1000,
   yaw:d.getInt16(i+8,true)*Math.PI/32767,moving:!!(bits&1),raised:!!(bits&2),bot:!!(bits&4),bounced:!!(bits&8),
   lock:d.getUint8(i+11),score:d.getUint32(i+12,true),immune:d.getUint16(i+16,true),target:d.getUint16(i+18,true),
   via:d.getInt16(i+20,true),fade:d.getUint16(i+26,true),fades:d.getUint8(i+28),banks:d.getUint16(i+29,true),
   safe:d.getUint8(i+31),cool:d.getUint16(i+32,true),seat:d.getUint8(i+34),lift:d.getInt16(i+35,true)/1000,
   vy:d.getInt16(i+37,true)/1000,reach:d.getUint8(i+39),directs:d.getUint16(i+40,true),framed:d.getUint16(i+42,true)})
  if(id===me)ack=d.getUint32(i+22,true)
 }
 return {people,ack,round}
}
