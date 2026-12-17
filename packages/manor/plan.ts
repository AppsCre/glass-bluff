// World units are metres. Y is up. The front doors face south (+Z).
export const HEIGHT=4.8
export type Box={x:number,y:number,z:number,w:number,h:number,d:number}
export const solids:Box[]=[]
export const mattresses=new Set<Box>()
export const walls:Box[]=[],rails:Box[]=[],doors:(Box & {across:boolean})[]=[]
export const stairs=[{x:0,w:4.6,foot:3,top:-5},{x:21,w:3,foot:-10,top:-18}]
export const mirrors:{x:number,z:number,y:number,nx:number,nz:number,w:number}[]=[]
export const pieces:(Box & {kind:string,turn:number})[]=[]
export const rooms=['Library','Winter Garden','Kitchen','Music Room','Grand Stair','Dining Room','Drawing Room','Entrance Hall','The Study',
 'Blue Chamber','Moon Gallery','Linen Room','Reading Room','Upper Landing','Rose Suite','Guest Chamber','Ballroom','Bathing Room']
export const roomId=(x:number,y:number,z:number)=>(y>=HEIGHT-.01?9:0)+(z<-7?0:z>7?6:3)+(x<-8?0:x>8?2:1)
export const center=(id:number)=>({x:id%3*16-16,z:(Math.floor(id/3)%3-1)*14,y:id>=9?HEIGHT:0})
function wall(x:number,y:number,z:number,w:number,d:number,h=HEIGHT){
 const b={x,y,z,w,h,d};walls.push(b);solids.push(b)
}
function rail(x:number,y:number,z:number,w:number,d:number,h=1.04){
 const b={x,y,z,w,h,d};rails.push(b);solids.push(b)
}
for(const y of [0,HEIGHT]){
 for(const s of [-1,1]){
  wall(24*s,y,0,.32,42);wall(0,y,21*s,48,.32)
  for(const k of [-1,0,1]){
   const gate=k===0&&s===1&&y===0?3.95:1.98
   for(const j of [-1,1]){
    wall(k*16+j*(8+gate)/2,y,7*s,8-gate,.30)
    wall(s*8,y,k*14+j*4.5,.30,5)
   }
   doors.push({x:k*16,z:7*s,y,w:gate*2,d:.3,h:3.66,across:true},{x:8*s,z:k*14,y,w:.3,d:4,h:3.66,across:false})
   wall(k*16,y+3.66,7*s,gate*2,.30,HEIGHT-3.66)
   wall(s*8,y+3.66,k*14,.3,4,HEIGHT-3.66)
  }
 }
}
for(const s of [-1,1]){
 rail(5*s,HEIGHT,0,.13,10)
 rail(3.65*s,HEIGHT,-5,2.7,.13)
}
rail(0,HEIGHT,5,10,.13)
rail(21,HEIGHT,-10,3,.14)
for(const a of stairs){
 for(const s of [-1,1]){
  // Chunk the stringers to follow the stair slope and block walking under them.
  for(let n=0;n<16;n++)solids.push({x:a.x+s*a.w/2,y:0,z:a.foot-(n+.5)*.5,w:.14,d:.5,h:1.02+(n+1)*.3})
  if(a.x)rail(a.x+s*a.w/2,HEIGHT,-14,.14,8)
 }
 solids.push({x:a.x,y:0,z:a.top+.075,w:a.w,d:.15,h:HEIGHT-.24})
}
const dimensions:Record<string,[number,number,number]>={
 bookcase:[3.2,3.6,.64],sofa:[3,1.22,1.1],bed:[3.3,3.45,3.9],table:[3.6,1.24,1.55],
 desk:[2.4,1.28,1.2],fern:[1.45,2.25,1.45],cabinet:[2.6,1.5,.8],piano:[2.4,1.65,1.55],
 vanity:[2.4,2.45,.78],tub:[2.5,1.05,1.45],stove:[2.8,2.25,1.05]
}
// Position relative to a room centre. Each quarter turn rotates +Z toward +X.
const put=(id:number,kind:string,dx:number,dz:number,turn=0)=>{
 const o=center(id),[w,h,d]=dimensions[kind]
 const b={x:o.x+dx,y:o.y,z:o.z+dz,w:turn%2?d:w,h,d:turn%2?w:d,turn,kind}
 pieces.push(b)
 // Local +Z is the front. Split tall silhouettes so an open canopy or
 // the air above a piano bench cannot swallow a sight line or camera.
 const sn=Math.round(Math.sin(turn*Math.PI/2)),cs=Math.round(Math.cos(turn*Math.PI/2))
 function part(x:number,z:number,y:number,W:number,H:number,D:number){
  solids.push({x:b.x+x*cs+z*sn,y:b.y+y,z:b.z+z*cs-x*sn,w:sn?D:W,h:H,d:sn?W:D})
 }
 if(kind==='bed'){
  const canopy=id===14
  part(0,0,0,3.18,.86,3.82)
  mattresses.add(solids[solids.length-1])
  part(0,-1.66,1.06,3.12,id===9?1.41:.94,.44)
  if(canopy){
   part(0,0,2.72,3.25,.58,3.89)
   for(const s of [-1,1])for(const t of [-1,1])part(s*1.46,t*1.588,1,.32,1.9,.634)
  }
 }else if(kind==='piano'){
  part(0,-.432,0,2.4,1.65,.684)
  part(0,.051,0,2.31,.87,.471)
  part(0,.556,0,1.31,.571,.443)
 }else if(kind==='vanity'){
  part(0,0,0,2.4,1.01,.78)
  part(0,-.154,1,1.59,1.45,.361)
 }else if(kind==='tub'){
  part(0,0,0,1.85,1.041,1.45)
  part(0,0,0,2.5,1.041,1.06)
  part(1.04,0,1,.151,1.39,.15)
 }else solids.push(b)
}
for(const id of [0,1,2,3,5,6,4,8,9,10,11,12,14,15,16,17]){
 const o=center(id)
 mirrors.push({x:o.x-4.87,y:o.y,z:o.z-6.61,nx:0,nz:1,w:3.08})
}
for(const s of [-1,1]){
 for(const y of [0,HEIGHT])mirrors.push({x:7.61*s,y,z:4.39,nx:-s,nz:0,w:2.86})
 mirrors.push({x:s*7.61,y:0,z:10.2,nx:-s,nz:0,w:3.1})
 for(const id of [0,12]){
  put(id,'bookcase',s*7.38,4.35,-s);put(id,'bookcase',s*7.38,-4.35,-s)
  put(id,'bookcase',s*4.48,6.38,2);put(id,'desk',s*3.7,s*1.6,s)
 }
 put(1,'fern',s*5.4,-3.9);put(1,'fern',s*6,4.7);put(1,'sofa',s*3.9,1,-s)
 put(5,'table',s*3.35,0,1);put(5,'cabinet',s*4.7,6.25,2)
 put(6,'sofa',s*3.95,0,-s);put(6,'fern',s*6.54,5.5)
 put(7,'fern',s*5.35,-5.17);put(7,'fern',s*6.35,5.56)
 put(7,'sofa',s*4.3,3.5,2)
 put(4,'fern',s*3.65,3.88)
 put(10,'vanity',s*5,6.25,2);put(10,'fern',s*6.34,-4.2)
 put(16,'fern',s*6.1,-3.08);put(16,'sofa',s*5.38,2.96,2)
}
for(const id of [9,14,15]){
 put(id,'bed',4.94,-4.45);put(id,'vanity',-4.7,6.25,2)
 put(id,'cabinet',-7.35,-4.5,1);put(id,'sofa',3.8,3.15,2);put(id,'fern',6.45,5.45)
}
put(2,'stove',-7.08,-4.6,1);put(2,'table',-2.85,1.8,1);put(2,'cabinet',-4.78,6.1,2)
put(3,'piano',-4.1,1.05,1);put(3,'sofa',4.6,-3.5,-1);put(3,'cabinet',4.6,6.28,2)
put(3,'fern',-6.5,-4.9);put(3,'fern',6.53,4.83)
put(5,'cabinet',4.72,-6.24)
put(6,'cabinet',4.5,-6.25);put(6,'desk',-4.15,4.3)
put(8,'desk',2.45,-2.83,2);put(8,'bookcase',7.38,3.85,-1);put(8,'bookcase',7.38,-3.85,-1)
put(8,'sofa',-3.82,3.8);put(8,'fern',5.5,5.4)
put(11,'cabinet',-7.22,4.2,1);put(11,'cabinet',-7.22,-4.2,1);put(11,'desk',-3.92,3.78,2)
put(16,'piano',4.72,-4.63)
put(17,'tub',3.98,3.65);put(17,'vanity',-7.33,3.87,1);put(17,'fern',6.63,5.25);put(17,'cabinet',5.2,-6.28)

export const spawns=[{x:0,y:0,z:15.7,yaw:0},{x:2.3,y:0,z:9.4,yaw:Math.PI},{x:-2.4,y:0,z:13,yaw:1.12}]
for(const id of [3,5,1,8,6,2,0,16,10,12,14,17,15,9,11]){
 const o=center(id)
 for(const s of [1,-1])spawns.push({...o,z:o.z+s*3.73,yaw:s===1?0:Math.PI})
}

// Room-local anchors. The view, minimap, server sweeps and camera use the
// same placements. Heights are measured from the room's finished floor.
export const fittings:(Box&{room:number,kind:string})[]=[]
function fit(room:number,kind:string,x:number,z:number,w:number,d:number,h:number){
 const o=center(room),b={room,kind,x:x+o.x,y:o.y,z:z+o.z,w,d,h}
 fittings.push(b)
 if(['basin','palm','globe','armillary','orrery'].includes(kind)){
  // Approximate a round footprint with crossed strips in the sweep grid.
  for(const [x,z] of [[1,.45],[.45,1],[.8,.8]])solids.push({...b,w:w*x,d:d*z})
 }else solids.push(b)
}
fit(0,'stacks',3.44,-6.29,7.14,.86,4.14)
fit(0,'ladder',3.14,-5.32,.79,1.1,3.45)
fit(0,'folio',-7.31,0,.88,5.33,4.17)
fit(0,'armillary',-2.86,-4.85,1.32,1.32,2.52)
fit(1,'basin',0,-1.5,2.18,2.18,1.28)
fit(2,'baker',-.25,-6.12,4.4,1,1.08)
fit(3,'organ',5.04,-6.24,4.79,.92,4.12)
fit(6,'hearth',-7.28,.03,1.02,4.56,4.32)
fit(6,'tea',-2.42,.03,1,1.93,.72)
fit(7,'clock',-3.66,6.24,1.15,.82,3.29)
fit(7,'cases',3.7,6.03,1.74,1.07,1.19)
fit(8,'globe',-4.52,-3.56,1.32,1.32,2.13)
fit(8,'files',4.97,-6.3,3.58,.83,3.65)
fit(10,'orrery',0,-5.44,2.32,1.88,2.67)
fit(11,'linen',-4.45,-3.6,3.4,1.06,1.24)
fit(12,'nook',-7.19,0,1.18,4.94,4.1)
fit(12,'tea',-5.63,0,1,1.93,.72)
fit(15,'cases',4.29,-1.81,1.74,1.07,1.19)
fit(17,'screen',2.1,3.63,.52,3,2.1)
fit(17,'soap',5.65,3.63,.62,.94,.85)
for(const s of [-1,1]){
 for(const t of [-1,1])for(const z of [-1.116,0,1.116])fit(5,'chair',s*3.35+t*1.16,z,.68,.7,1.35)
 for(const id of [9,14,15])fit(id,'nightstand',4.94+s*2.16,-5.78,.84,.82,1.64)
 for(const z of [-4.92,-1.51,1.51,4.92])fit(16,'column',s*6.93,z,.68,.68,4.49)
 for(const z of [-5.34,5.34])fit(1,'palm',s*3.15,z,1.04,1.04,3.38)
}
export function facade(id:number,side:number){
 const o=center(id),r=side*Math.PI/2,nx=Math.round(Math.sin(r)),nz=Math.round(Math.cos(r)),l=nx?7:8
 const cx=-nx*(nx?7.84:6.84),cz=-nz*(nx?7.84:6.84)
 const X=(a:number,d=0)=>cx+nz*a+nx*d,Z=(a:number,d=0)=>cz-nx*a+nz*d
 const gate=doors.find(v=>v.y===o.y&&Math.abs(v.x-o.x-cx)<.25&&Math.abs(v.z-o.z-cz)<.25)
 const edge=gate?(nx?gate.d:gate.w)/2:0
 const mirror=mirrors.filter(v=>v.y===o.y&&v.nx===nx&&v.nz===nz&&Math.abs((v.x-o.x-cx)*nx+(v.z-o.z-cz)*nz)<.25&&Math.abs((v.x-o.x)*nz-(v.z-o.z)*nx)<l)
 const mounts=mirror.map(v=>(v.x-o.x)*nz-(v.z-o.z)*nx)
 function occupied(a:number,w:number){
  return [...pieces,...fittings].some(p=>{
   if(p.y!==o.y||p.h<1.35)return false
   const x=p.x-o.x-cx,z=p.z-o.z-cz
   return Math.abs(x*nz-z*nx-a)<(w+(nx?p.d:p.w))/2&&Math.abs(x*nx+z*nz)<.46+(nx?p.w:p.d)/2
  })
 }
 function glazed(a:number){
  return !gate&&!mounts.some(m=>Math.abs(m-a)<3.6)&&!occupied(a,2.98)&&
   !(id===17&&side===2&&a<0)&&!(id===1&&side===0)
 }
 return {r,nx,nz,l,X,Z,gate,edge,mirror,mounts,occupied,glazed}
}
// Projecting trim and door jambs. Keep the back of each silver panel
// behind its scoring plane, otherwise a valid bank would hit the backing.
for(let id=0;id<rooms.length;id++)for(let s=0;s<4;s++){
 const {X,Z,edge,nx,l,mounts,mirror,glazed}=facade(id,s),o=center(id)
 function strip(a:number,w:number,d:number,h:number,low=0){
  solids.push({x:o.x+X(a,d/2),z:o.z+Z(a,d/2),y:o.y+low,w:nx?d:w,d:nx?w:d,h})
 }
 for(const k of [-1,1]){
  strip(k*(l+edge)/2,l-edge,.112,1.17)
  if(edge)strip(k*(edge+.14),.43,.226,3.47)
  if(glazed(k*3.83)){
   strip(k*3.83,3.28,.29,.11,1.025)
   for(const t of [-1,1])strip(k*3.83+t*1.4,.38,.41,3.82,.26)
  }
 }
 if(id===17&&s===2)strip(-3.51,1.25,.51,1.65,1.014)
 if(id===16&&s===2)for(const side of [-1,1])strip(side*6.16,1.69,.536,3.85,.21)
 if(id===7&&s===2)strip(0,3.86,.45,3.94)
 for(const [j,m] of mirror.entries())strip(mounts[j],m.w+.4,.212,3.47)
}
for(const a of stairs)for(const s of [-1,1])for(const z of [a.top,a.foot]){
 solids.push({x:a.x+s*a.w/2,y:z===a.top?HEIGHT:0,z,w:.385,d:.385,h:1.89})
}
