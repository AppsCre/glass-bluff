import { test } from 'node:test'
import assert from 'node:assert/strict'
import { doors, pieces, fittings, roomId, rooms, solids, type Box } from './plan.ts'
import { move, make, visible, RADIUS, type Person } from './sim.ts'
import { visit } from './tour.ts'

type Feet=Pick<Person,'x'|'y'|'z'>
function overlaps(p:Feet,b:Box){
 if(p.y+.25>=b.y+b.h||p.y+1.74<=b.y)return false
 const dx=Math.max(0,Math.abs(b.x-p.x)-b.w/2),dz=Math.max(0,Math.abs(b.z-p.z)-b.d/2)
 return dx*dx+dz*dz<RADIUS*RADIUS-1e-6
}
const free=(p:Feet)=>!solids.some(b=>overlaps(p,b))
const sprint=(p:Person,yaw:number)=>move(p,{yaw,forward:1,strafe:0,sprint:true,raise:false})
test('all 18 guided views start in their room with full body clearance',()=>{
 assert.equal(rooms.length,18)
 rooms.forEach((room,id)=>{
  const p=visit(id)
  assert.equal(roomId(p.x,p.y,p.z),id)
  assert(free(p),room)
 })
})
test('sprint all 24 door thresholds in both directions',()=>{
 assert.equal(doors.length,24)
 for(const d of doors)for(const sign of [-1,1]){
  const dx=d.across?0:sign,dz=d.across?sign:0
  const p={...make(1,'test'),x:d.x-dx*.85,y:d.y,z:d.z-dz*.85}
  assert(free(p))
  for(let i=0;i<8;i++){
   sprint(p,Math.atan2(dx,-dz))
   assert(free(p))
  }
  assert((p.x-d.x)*dx+(p.z-d.z)*dz>.8)
 }
})
test('sprint at furnishings from each accessible side',t=>{
 const items=[...pieces,...fittings]
 let probes=0
 assert(overlaps({x:0,y:0,z:0},{x:0,y:0,z:0,w:.1,h:1,d:.1}))
 for(const b of items){
  for(const yaw of [0,Math.PI/2,Math.PI,-Math.PI/2]){
   const dx=Math.sin(yaw),dz=-Math.cos(yaw)
   const p={...make(1,'test'),x:b.x-dx*(b.w/2+.83),y:b.y,z:b.z-dz*(b.d/2+.83)}
   if(!free(p))continue
   probes++
   for(let i=0;i<12;i++){
    sprint(p,yaw)
    assert(free(p),b.kind+' in '+rooms[roomId(b.x,b.y,b.z)])
   }
   assert((b.x-p.x)*dx+(b.z-p.z)*dz>0,'went through '+b.kind)
  }
 }
 t.diagnostic(probes+' free approaches across '+items.length+' placements')
 assert(probes>=240)
})
test('a line over the open bed clears its coverlet but the headboard occludes it',()=>{
 const bed=pieces.find(p=>p.kind==='bed'&&roomId(p.x,p.y,p.z)===14)!
 const ray=(z:number)=>visible({x:bed.x-2,y:bed.y,z},{x:bed.x+2,y:bed.y,z})
 assert(ray(bed.z))
 assert(!ray(bed.z-1.69))
})
