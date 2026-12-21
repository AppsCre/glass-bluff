import {houseLook,type Look} from './recipe.ts'
// The browser and room server share a fixed 30 Hz simulation. All coordinates
// are metres at the feet. Positive yaw turns from north (-Z) towards east (+X).
import { HEIGHT, mirrors, solids, spawns, stairs, pieces, mattresses, roomId } from './plan.ts'

export const HZ=30, HOLD=18, IMMUNITY=4*HZ
export const FADE=30*HZ, BANK_TIME=40*HZ
export const RADIUS=.39, EYE=1.5, WALK=3.8, SPRINT=7
// Shard Race rewards. A portrait dazzles its subject (slow, mirror down) and gives the framer a burst of speed.
export const DAZE=75, FOOLED_DAZE=105, RUSH=4*HZ, RUSH_WALK=4.6, RUSH_SPRINT=8.4, DAZE_PACE=.62
// Standing clearance for two coats and their sleeves. Walls only need to
// stop the central body, so narrow furniture gaps can still be navigated.
export const GUEST_GAP=.94
export const SHARD_SLOTS=3
// Exact [leftDeg, rightDeg] active glass half-angles per fitted stage, matching the
// 1-center + 3-removable geometry in mirror-shape.ts (full oval = ±12.5°).
// Right-side dark missing wedge at stages 0..2 cannot register a catch.
export const SHARD_FULL_DEG=12.5
export const SHARD_APERTURE_BOUNDS:[number,number][]=[
  [7.5,7.5],   // 0/3 Starter: broad center shard (±7.5° = u in [-0.60, +0.60])
  [10.8,7.5],  // 1/3: lower-left piece fitted
  [12.5,7.5],  // 2/3: full left & crown fitted, right wedge still dark missing
  [12.5,12.5], // 3/3: complete oval
]
export const SHARD_APERTURE_DEG=[7.5,10.8,12.5,12.5] as const
const STATURE=1.74
export type Input={forward:number,strafe:number,yaw:number,sprint:boolean,raise:boolean,use?:boolean,jump?:boolean,useHeld?:boolean,bluff?:boolean}
export type Person={
  id:number,name:string,look:Look,directs:number,framed:number,x:number,y:number,z:number,yaw:number,
  fade:number,fades:number,banks:number,bot:boolean,safe:number,cool:number,
  seat:number,lift:number,vy:number,bounced:boolean,reach:number,
  moving:boolean,raised:boolean,score:number,immune:number,lock:number,target:number,via:number,
  hasCenter:boolean,fitted:number,carrying:number,fit:number,light:number,
  daze:number,rush:number,veil:number,bluffCool:number,
  charge?:number, // Ballroom progress the mirror remembers after an interruption
  portraits:number,fooled:number,steals:number,
  owner?:number // set only on a bluff: a glass double standing in for this guest
}
export type Catch={who:number,subject:number,via:number,portrait?:Pick<Person,"name"|"bot"|"look">}
export type Point={x:number,y:number,z:number,lift?:number,seat?:number}
function eyes(p:Point){return p.y+EYE+(p.lift||0)+(p.seat?.132:0)}
export type Aim={target:number,via:number}
type Bounds={bed:boolean,l:number,r:number,n:number,s:number,low:number,high:number}

export function make(id:number,name:string):Person {
  const {x,y,z,yaw}=spawns[(id-1)%spawns.length]
  return {id,name,look:houseLook(id),directs:0,framed:0,x,y,z,yaw,fade:FADE,fades:0,banks:0,bot:false,safe:0,cool:0,
    seat:0,lift:0,vy:0,bounced:false,reach:0,moving:false,raised:false,score:0,immune:0,lock:0,target:0,via:-1,
    hasCenter:false,fitted:0,carrying:0,fit:0,light:0,
    daze:0,rush:0,veil:0,bluffCool:0,portraits:0,fooled:0,steals:0}
}

const EPS=1e-8
const cell=(v:number)=>Math.floor(v/4)
const hash=(i:number,k:number)=>i+k*256
const grid=new Map<number,Bounds[]>()
const empty:Bounds[]=[]
const nearby=(x:number,z:number)=>grid.get(hash(cell(x),cell(z)))??empty
// Inflate the lookup *only* by the largest permitted move so a movement query
// needs a single bucket. Exact contact and visibility use the original bounds.
const pad=RADIUS+RUSH_SPRINT/HZ+.05
for(const shape of solids){
  const {x,y,z,w,h,d}=shape
  const b={bed:mattresses.has(shape),l:x-w/2,r:x+w/2,n:z-d/2,s:z+d/2,low:y,high:y+h}
  for(let i=cell(b.l-pad);i<=cell(b.r+pad);i++)for(let k=cell(b.n-pad);k<=cell(b.s+pad);k++){
    const key=hash(i,k)
    let list=grid.get(key)
    if(!list)grid.set(key,list=[])
    list.push(b)
  }
}
function ground(x:number,y:number,z:number){
  for(const a of stairs){
    if(Math.abs(x-a.x)<=a.w/2&&z>=a.top&&z<=a.foot)
      return HEIGHT*(a.foot-z)/(a.foot-a.top)
  }
  return y>HEIGHT/2?HEIGHT:0
}

// A guest can walk into a vacated spawn, including a disconnected player's
// position. The 33 widely separated slots guarantee a spare at capacity.
export type Spawn={x:number,y:number,z:number,yaw:number}
export function placeGuest(p:Person,others:Person[],slots:readonly Spawn[]=spawns){
  const free=(v:Point)=>others.every(q=>q.id===p.id||Math.abs(q.y-v.y)>=STATURE||
    (q.x-v.x)**2+(q.z-v.z)**2>=GUEST_GAP**2)
  if(free(p))return
  const slot=slots.find(free)??spawns.find(free)
  if(!slot)throw new Error('No unoccupied manor spawn')
  Object.assign(p,slot,{moving:false,raised:false,seat:0,safe:0,lift:0,vy:0,fit:0,light:0});drop(p)
}

function sweep(p:Point,dx:number,dz:number,others?:Person[],self?:number){
  // Find first contact of a disc with a face or round corner, then carry
  // the remaining displacement along its tangent. Rails may be very thin.
  for(let pass=0;pass<4;pass++){
    const v2=dx*dx+dz*dz
    if(v2<1e-14)break
    const {x,y,z}=p
    let t=1,nx=0,nz=0
    const feet=Math.max(y,ground(x+dx,y,z+dz))
    for(const b of nearby(x,z)){
      if(b.bed&&(p.lift||0)>=.859)continue
      if(b.high<=feet+.25||b.low>=y+STATURE||x<b.l-pad||x>b.r+pad||z<b.n-pad||z>b.s+pad)continue
      if(dx){
        const at=dx>0?(b.l-RADIUS-x)/dx:(b.r+RADIUS-x)/dx
        const across=z+dz*at
        if(at<t&&at*Math.abs(dx)>=-.001&&across>=b.n&&across<=b.s){
          t=Math.max(at,0);nx=-Math.sign(dx);nz=0
        }
      }
      if(dz){
        const at=dz>0?(b.n-RADIUS-z)/dz:(b.s+RADIUS-z)/dz
        const across=x+dx*at
        if(at<t&&at*Math.abs(dz)>=-.001&&across>=b.l&&across<=b.r){
          t=Math.max(at,0);nz=-Math.sign(dz);nx=0
        }
      }
      for(let i=0;i<4;i++){
        const a=x-(i&1?b.l:b.r),c=z-(i&2?b.n:b.s)
        if(Math.abs(a)>pad||Math.abs(c)>pad)continue
        const dot=a*dx+c*dz
        if(dot>=-EPS)continue
        const disc=dot*dot-v2*(a*a+c*c-RADIUS*RADIUS)
        if(disc<=0)continue
        const at=Math.max(0,(-dot-Math.sqrt(disc))/v2)
        if(at>=t)continue
        const u=a+dx*at,v=c+dz*at
        if((i&1?u:-u)>EPS||(i&2?v:-v)>EPS)continue
        const len=Math.sqrt(u*u+v*v)
        if(len<EPS)continue
        t=at;nx=u/len;nz=v/len
      }
    }
    // Moving a disc against another disc is a ray against the sum of
    // their radii. Share the earliest impact and slide with the wall test
    // so a crowded doorway can never push an idle player through a wall.
    if(others)for(const q of others){
      if(q.id===self||Math.abs(q.y-y)>=STATURE)continue
      const a=x-q.x,c=z-q.z,dot=a*dx+c*dz
      if(dot>=-EPS)continue
      const disc=dot*dot-v2*(a*a+c*c-GUEST_GAP**2)
      if(disc<=0)continue
      // A millimetre-rounded snapshot may start slightly inside contact.
      const at=Math.max(0,(-dot-Math.sqrt(disc))/v2)
      if(at>=t)continue
      const u=a+dx*at,v=c+dz*at,len=Math.sqrt(u*u+v*v)
      if(len<EPS)continue
      t=at;nx=u/len;nz=v/len
    }
    const tx=x+t*dx,tz=z+t*dz,ty=ground(tx,y,tz)
    // Only the continuous ramp can transfer a player between levels.
    if(Math.abs(ty-y)>.25)break
    p.x=tx;p.y=ty;p.z=tz
    if(t===1)break
    const into=nx*dx+nz*dz
    dx=(dx-into*nx)*(1-t)
    dz=(dz-into*nz)*(1-t)
  }
}
export function drop(p:Person){p.lock=0;p.target=0;p.via=-1}

export function underfoot(p:Person){
  if(p.y!==HEIGHT)return 0
  return nearby(p.x,p.z).some(b=>b.bed&&p.y===b.low&&
    Math.hypot(Math.max(0,b.l-p.x,p.x-b.r),Math.max(0,b.n-p.z,p.z-b.s))<RADIUS-.00001)?.86:0
}
export function move(p:Person,i:Input,others?:Person[]){
  const {x,z}=p
  p.yaw=i.yaw
  const walking=!!(i.forward||i.strafe)
  if(p.seat&&(walking||i.use||i.jump))stand(p,others??[])
  if(p.seat){
    p.raised=i.raise&&!walking&&!i.use&&!p.daze
    p.moving=false
    if(!p.raised)drop(p)
    return
  }
  if(p.reach)p.reach--
  if(i.jump&&!p.vy){
    p.vy=p.lift?4.85:6.95
    p.bounced=!!p.lift
  }
  if(p.vy){
    p.vy-=19/HZ
    p.lift+=p.vy/HZ
  }
  const len=Math.hypot(i.forward,i.strafe)
  p.raised=i.raise&&!len&&!p.safe&&!p.reach&&!p.vy&&!p.daze&&!p.veil
  if(!p.raised)drop(p)
  if(len){
    const pace=p.daze?WALK*DAZE_PACE:p.rush?(i.sprint?RUSH_SPRINT:RUSH_WALK):i.sprint?SPRINT:WALK
    const d=pace/(HZ*Math.max(1,len))
    const s=Math.sin(i.yaw),c=Math.cos(i.yaw)
    sweep(p,(s*i.forward+c*i.strafe)*d,(s*i.strafe-c*i.forward)*d,others,p.id)
  }
  const floor=underfoot(p),bed=floor>0
  if(bed&&roomId(p.x,p.y,p.z)===14&&p.lift>.968){p.lift=.968;p.vy=Math.min(-.4,p.vy)}
  if(p.lift<=floor&&p.vy<=0){
    p.lift=floor
    if(bed&&!p.bounced&&p.vy< -1){
      p.bounced=true;p.vy=3.85
    }else p.vy=0
  }else if(!p.vy&&p.lift>floor)p.vy=-.4
  if(p.safe&&roomId(p.x,p.y,p.z)!==17)p.safe=0
  p.moving=Math.abs(x-p.x)+Math.abs(z-p.z)>EPS
}


// Closed 3D slabs. A contact on the frame, a wall corner or a lintel is a miss.
function intersects(b:Bounds,x:number,y:number,z:number,dx:number,dy:number,dz:number){
  let a=0,c=1
  if(dx){const t=(b.l-x)/dx,u=(b.r-x)/dx;a=Math.max(a,Math.min(t,u));c=Math.min(c,Math.max(t,u))}
  else if(x<b.l||x>b.r)return false
  if(a>c+EPS)return false
  if(dz){const t=(b.n-z)/dz,u=(b.s-z)/dz;a=Math.max(a,Math.min(t,u));c=Math.min(c,Math.max(t,u))}
  else if(z<b.n||z>b.s)return false
  if(a>c+EPS)return false
  if(dy){const t=(b.low-y)/dy,u=(b.high-y)/dy;a=Math.max(a,Math.min(t,u));c=Math.min(c,Math.max(t,u))}
  else if(y<b.low||y>b.high)return false
  return a<=c+EPS
}

export function clear(x:number,y:number,z:number,X:number,Y:number,Z:number){
  const dx=X-x,dy=Y-y,dz=Z-z
  // The floor has two openings. Never see through a stair's opaque underside.
  if((y<HEIGHT)!==(Y<HEIGHT)){
    const t=(HEIGHT-y)/dy,u=x+t*dx,v=z+t*dz
    if(!(Math.abs(u)<5&&Math.abs(v)<5)&&!stairs.some(a=>Math.abs(u-a.x)<a.w/2&&v>a.top&&v<a.foot))return false
  }
  if(Math.min(y,Y)<HEIGHT)for(const r of stairs){
    const l=r.x-r.w/2,h=r.x+r.w/2
    if(Math.min(x,X)>h||Math.max(x,X)<l||Math.min(z,Z)>r.foot||Math.max(z,Z)<r.top)continue
    let a=0,b=1
    if(dx){const t=(l-x)/dx,u=(h-x)/dx;a=Math.max(a,Math.min(t,u));b=Math.min(b,Math.max(t,u))}
    if(dz){const t=(r.top-z)/dz,u=(r.foot-z)/dz;a=Math.max(a,Math.min(t,u));b=Math.min(b,Math.max(t,u))}
    if(a<=b){
      const slope=HEIGHT/(r.foot-r.top)
      const start=y-slope*(r.foot-z),rate=dy+slope*dz
      if(start+Math.min(rate*a,rate*b)<=EPS)return false
    }
  }
  // Traverse the narrow sequence of grid cells crossed by this ray.
  let i=cell(x),k=cell(z)
  const endI=cell(X),endK=cell(Z),sx=Math.sign(dx),sz=Math.sign(dz)
  let tx=dx?((i+Number(dx>0))*4-x)/dx:Infinity
  let tz=dz?((k+Number(dz>0))*4-z)/dz:Infinity
  for(;;){
    const bucket=grid.get(hash(i,k))
    if(bucket)for(const b of bucket)if(intersects(b,x,y,z,dx,dy,dz))return false
    if(i===endI&&k===endK)return true
    if(k===endK||(i!==endI&&tx<tz)){i+=sx;tx+=Math.abs(4/dx)}
    else{k+=sz;tz+=Math.abs(4/dz)}
  }
}
function bounce(p:Point,q:Point,via:number):Point|null{
  const m=mirrors[via]
  if(!m||Math.abs(p.y-m.y)>1.2||Math.abs(q.y-m.y)>1.2)return null
  const a=(p.x-m.x)*m.nx+(p.z-m.z)*m.nz
  const b=(q.x-m.x)*m.nx+(q.z-m.z)*m.nz
  if(a<=EPS||b<=EPS)return null
  const t=a/(a+b)
  const x=p.x+(q.x-p.x-2*b*m.nx)*t,z=p.z+(q.z-p.z-2*b*m.nz)*t
  const y=eyes(p)+(eyes(q)-eyes(p))*t
  if(Math.abs((x-m.x)*m.nz-(z-m.z)*m.nx)>=m.w/2-EPS||y<=m.y+.38||y>=m.y+3.32)return null
  return {x,y,z}
}
function bothLegs(p:Point,q:Point,c:Point){
  return clear(p.x,eyes(p),p.z,c.x,c.y,c.z)&&clear(q.x,eyes(q),q.z,c.x,c.y,c.z)
}
export function contact(p:Point,q:Point,via:number){
  const c=bounce(p,q,via)
  return c&&bothLegs(p,q,c)?c:null
}
export function visible(p:Point,q:Point,via=-1){
  if(via!==-1)return !!contact(p,q,via)
  return Math.abs(p.y-q.y)<=HEIGHT/2&&clear(p.x,eyes(p),p.z,q.x,eyes(q),q.z)
}

const defaultAperture=Math.tan(11*Math.PI/180)
const stageBounds=SHARD_APERTURE_BOUNDS.map(([l,r])=>[Math.tan(l*Math.PI/180),Math.tan(r*Math.PI/180)] as const)
export function apertureBoundsFor(p:Person,shardMode=false,growth=true):readonly [number,number]{
  if(!shardMode||!growth)return [defaultAperture,defaultAperture]
  return stageBounds[Math.max(0,Math.min(SHARD_SLOTS,p.fitted))]
}
export function apertureFor(p:Person,shardMode=false,growth=true){
  const [l,r]=apertureBoundsFor(p,shardMode,growth)
  return Math.max(l,r)
}
export const panes=[0,HEIGHT].map(y=>mirrors.map((m,i)=>({m,i})).filter(v=>v.m.y===y))
// Test the finite mirror against both edges of the viewing cone before
// looking for targets. A bank is ranked against its true reflected bearing.
export function candidate(p:Person,players:Person[],shardMode=false,growth=true):Aim|null{
  if(p.safe||p.reach||p.vy)return null
  // In Shard Race, an empty brass frame cannot frame anyone until its starter center is fitted.
  if(shardMode&&!p.hasCenter)return null
  const [leftAp,rightAp]=apertureBoundsFor(p,shardMode,growth)
  const aperture=Math.max(leftAp,rightAp)
  const sx=Math.sin(p.yaw),sz=-Math.cos(p.yaw)
  let best:Aim|null=null,err=Infinity,dist=Infinity
  function consider(q:Person,via:number,c:Point|null){
    const dest=c??q,x=dest.x-p.x,z=dest.z-p.z
    const along=x*sx+z*sz
    // signedRight > 0 when target is to the player's right (+u on mirror face).
    const signedRight=-x*sz+z*sx,across=Math.abs(signedRight)
    if(along<EPS||signedRight<-leftAp*along-EPS||signedRight>rightAp*along+EPS)return
    const kept=p.lock>0&&p.target===q.id&&p.via===via
    const e=kept?-1:across/along
    if(e>err)return
    const d=c?Math.hypot(x,z)+Math.hypot(q.x-c.x,q.z-c.z):Math.hypot(x,z)
    if(e===err&&(d>dist||(d===dist&&best&&q.id>=best.target)))return
    if(c?!bothLegs(p,q,c):!visible(p,q))return
    best={target:q.id,via};err=e;dist=d
  }
  // Empty-frame guests cannot be caught while getting equipped in the opening.
  for(const q of players)if(q.id!==p.id&&q.owner!==p.id&&!q.immune&&!q.safe&&!q.veil&&(!shardMode||q.hasCenter))consider(q,-1,null)
  for(const {m,i} of panes[Number(p.y>HEIGHT/2)]){
    const x=m.x-p.x,z=m.z-p.z
    if(x*m.nx+z*m.nz>=0)continue
    const along=x*sx+z*sz,cross=x*sz-z*sx
    const a=m.w/2*(m.nz*sx-m.nx*sz),b=m.w/2*(m.nz*sz+m.nx*sx)
    if(cross>aperture*along+Math.abs(b-aperture*a)+EPS||
      -cross>aperture*along+Math.abs(b+aperture*a)+EPS)continue
    for(const q of players){
      if(q.id===p.id||q.owner===p.id||q.immune||q.safe||q.veil||(shardMode&&!q.hasCenter))continue
      const c=bounce(p,q,i)
      if(c)consider(q,i,c)
    }
  }
  return best
}

export function stepMove(players:Person[],inputs:Map<number,Input>){
  // Stable seat order even after reconnections. Each sweep considers
  // everyone else's current position, with no post-step teleportation.
  for(const p of [...players].sort((a,b)=>a.id-b.id)){
    if(p.immune>0)p.immune--
    move(p,inputs.get(p.id)??{forward:0,strafe:0,yaw:p.yaw,sprint:false,raise:false},players)
  }
}

export function stepCatch(players:Person[],opts?:{shardMode?:boolean,growth?:boolean,ghosts?:Person[]}):Catch[]{
  const shardMode=!!opts?.shardMode,growth=opts?.growth!==false
  const ghosts=opts?.ghosts??[],seen=ghosts.length?players.concat(ghosts):players
  // First sample every lock. Only then settle distinct subjects simultaneously.
  // Reciprocal portraits both count. Exact ties over one subject leave it free.
  const finish=new Map<number,Person|null>()
  for(const p of players){
    if(!p.raised||p.safe)continue
    const aim=candidate(p,seen,shardMode,growth)
    if(!aim){drop(p);continue}
    p.lock=p.target===aim.target&&p.via===aim.via?p.lock+1:1
    p.target=aim.target;p.via=aim.via
    if(p.lock>=HOLD)finish.set(p.target,finish.has(p.target)?null:p)
  }
  const events:Catch[]=[]
  if(!finish.size)return events
  for(const p of players){
    const winner=finish.get(p.id)
    if(winner){
      events.push({who:winner.id,subject:p.id,via:winner.via})
      if(!shardMode)winner.score++
      p.immune=IMMUNITY
    }
  }
  for(const g of ghosts){
    const winner=finish.get(g.id)
    if(winner)events.push({who:winner.id,subject:g.id,via:winner.via})
  }
  for(const p of players)if(finish.has(p.target))drop(p)
  return events.sort((a,b)=>a.subject-b.subject)
}

export function step(players:Person[],inputs:Map<number,Input>,opts?:{shardMode?:boolean,growth?:boolean}):Catch[]{
  stepMove(players,inputs)
  return stepCatch(players,opts)
}


export function restart(p:Person,slot=p.id,slots:readonly Spawn[]=spawns){
  const {id,name,bot,look}=p
  const pos=slots[(slot-1)%slots.length]
  Object.assign(p,make(slot,name),pos,{id,bot,look})
  brains.delete(p)
}

// Offline guests use the same finite sight lines and controls as humans. Build a
// walk graph lazily, checking the actual body at each stair, door and furnishing.
export type Mark=Point&{links:Mark[]}
let graph:Map<number,Mark[]>|undefined
export function fits(x:number,y:number,z:number){
  for(const b of nearby(x,z)){
    if(b.high<=y+.25||b.low>=y+STATURE)continue
    const dx=Math.max(0,b.l-x,x-b.r),dz=Math.max(0,b.n-z,z-b.s)
    if(dx*dx+dz*dz<(RADIUS+.03)**2)return false
  }
  return true
}
export function canWalk(a:Point,b:Point){
  const n=Math.ceil(Math.hypot(a.x-b.x,a.z-b.z)/.22)
  if(!n)return true
  const dx=(b.x-a.x)/n,dz=(b.z-a.z)/n
  const pos={x:a.x,y:a.y,z:a.z}
  for(let i=0;i<n;i++)sweep(pos,dx,dz)
  return Math.abs(pos.x-b.x)+Math.abs(pos.y-b.y)+Math.abs(pos.z-b.z)<.02
}
function buildGraph(){
  const g=new Map<number,Mark[]>()
  for(let x=-23;x<=23;x++)for(let z=-20;z<=20;z++){
    const marks:Mark[]=[]
    for(const level of [0,HEIGHT]){
      if(level&&Math.abs(x)<5&&Math.abs(z)<5)continue
      const y=ground(x,level,z)
      if(y!==level&&(level||y===HEIGHT))continue
      if(!fits(x,y,z))continue
      const m:Mark={x,y,z,links:[]}
      for(const key of [hash(x-1,z),hash(x,z-1)]){
        for(const prev of g.get(key)??[]){
          if(Math.abs(prev.y-y)>.61||!fits((x+prev.x)/2,(y+prev.y)/2,(z+prev.z)/2))continue
          m.links.push(prev);prev.links.push(m)
        }
      }
      marks.push(m)
    }
    if(marks.length)g.set(hash(x,z),marks)
  }
  return g
}
function nearest(p:Point){
  const g=graph??=buildGraph()
  let best:Mark|undefined,d=3
  for(let i=-2;i<=2;i++)for(let j=-2;j<=2;j++){
    const list=g.get(hash(Math.round(p.x)+i,Math.round(p.z)+j))
    if(list)for(const m of list){
      const dd=Math.hypot(m.x-p.x,m.z-p.z,m.y-p.y)
      if(dd<d&&canWalk(p,m)){best=m;d=dd}
    }
  }
  return best
}
export function route(p:Point,goal:Point,players:Person[]){
  const start=nearest(p),end=nearest(goal),path:Mark[]=[]
  if(!start||!end)return path
  // Prefer open corridors. A blocked aisle can clear again by the
  // next patrol, so keep the shared graph immutable.
  const occupied=new Set<Mark>()
  for(const q of players)if(q!==p){
    for(let x=Math.floor(q.x);x<=Math.ceil(q.x);x++)for(let z=Math.floor(q.z);z<=Math.ceil(q.z);z++){
      if((q.x-x)**2+(q.z-z)**2>=GUEST_GAP**2)continue
      for(const m of graph!.get(hash(x,z))??[])if(Math.abs(m.y-q.y)<STATURE)occupied.add(m)
    }
  }
  const arrivals=new Map<Mark,Mark|undefined>([[start,undefined]])
  const queue=[start]
  for(let i=0;i<queue.length;i++){
    const a=queue[i]
    if(a===end){
      for(let b:Mark|undefined=end;b;b=arrivals.get(b))path.push(b)
      break
    }
    for(const node of a.links)if(!arrivals.has(node)&&!occupied.has(node)){
      arrivals.set(node,a);queue.push(node)
    }
  }
  return path
}

type Brain={route:Mark[],seek:number,aim:Aim|null,raiseAt:number,until:number,next:number,patrol:number,stuck:number}
const brains=new WeakMap<Person,Brain>()
export function look(p:Person,q:Point){
  const delta=Math.atan2(q.x-p.x,p.z-q.z)-p.yaw
  return Math.atan2(Math.sin(delta),Math.cos(delta))
}
function seek(p:Person,players:Person[],tick:number){
  let answer:Aim|null=null,best=Infinity
  const banks=(tick+p.id)%3===0
  for(const q of players){
    if(q===p||q.immune||q.safe||Math.abs(q.y-p.y)>HEIGHT/2)continue
    const d=Math.hypot(p.x-q.x,p.z-q.z)
    if(d<.5||d>16)continue
    const angle=Math.abs(look(p,q))
    if(angle<1.25&&d+angle*4<best&&visible(p,q)){
      answer={target:q.id,via:-1};best=d+angle*4
    }
    if(banks)for(const {m,i} of panes[Number(p.y>HEIGHT/2)]){
      if(Math.hypot(p.x-m.x,p.z-m.z)>11||Math.abs(look(p,m))>1.4)continue
      const c=contact(p,q,i)
      if(!c)continue
      const merit=d+Math.abs(look(p,c))*3-2
      if(merit<best){answer={target:q.id,via:i};best=merit}
    }
  }
  return answer
}
export function bot(p:Person,players:Person[],tick:number):Input{
  let b=brains.get(p)
  if(!b){
    b={route:[],seek:48+p.id%21,aim:null,raiseAt:0,until:0,next:0,patrol:p.id*7,stuck:0}
    brains.set(p,b)
  }
  // Stagger the initial plans so a full offline party does not request
  // thirty-two searches in the same frame.
  if(tick<(p.id*7)%19)return {yaw:p.yaw,forward:0,strafe:0,sprint:false,raise:false}
  if(!b.aim&&tick>=b.seek){
    b.aim=seek(p,players,tick)
    b.seek=tick+13+p.id%5
    b.raiseAt=tick+8+p.id%9
    b.until=b.raiseAt+HOLD+9
  }
  const i:Input={yaw:p.yaw,forward:0,strafe:0,sprint:false,raise:false}
  if(b.aim){
    const aim=b.aim,q=players.find(other=>other.id===aim.target)
    const pt=q&&!q.immune&&!q.safe?(aim.via<0?(visible(p,q)?q:null):contact(p,q,aim.via)):null
    if(pt&&tick<b.until){
      const turn=look(p,pt)
      i.yaw+=Math.max(-.095,Math.min(.095,turn))
      i.raise=tick>=b.raiseAt
      b.stuck=0
      return i
    }
    b.aim=null;b.seek=tick+55+p.id%37
  }
  if(!p.moving)b.stuck++
  else b.stuck=0
  const path=b.route
  // Patrol destinations are shared. Getting within a stride counts, so
  // a pair approaching the same occupied mark won't circle it forever.
  while(path.length&&Math.hypot(path[path.length-1].x-p.x,path[path.length-1].z-p.z)<(path.length===1?GUEST_GAP:.19))path.pop()
  if(!path.length||b.stuck>15){
    b.stuck=0
    b.route=route(p,spawns[(b.patrol+=5)%spawns.length],players)
    b.next=tick
  }
  if(tick>=b.next){
    // Skip visible waypoints when the full disc can take the diagonal.
    const r=b.route
    for(let j=Math.max(0,r.length-8);j<r.length-1;j++){
      if(canWalk(p,r[j])){r.length=j+1;break}
    }
    b.next=tick+7
  }
  const next=b.route.at(-1)
  if(!next)return i
  const delta=look(p,next)
  i.yaw+=Math.max(-.15,Math.min(.15,delta))
  if(Math.abs(delta)<.28)i.forward=1
  return i
}


// Each action is resolved from the player's pose. No client supplies a target,
// a destination, an amount of time or a drawer id.
export const drawers=pieces.filter(p=>p.kind==='cabinet'||p.kind==='desk')
export const sofas=pieces.filter(p=>p.kind==='sofa')
type Piece=typeof pieces[number]
export function front(b:Piece,d:number,side=0){
 const a=b.turn*Math.PI/2,s=Math.round(Math.sin(a)),c=Math.round(Math.cos(a))
 return {x:b.x+s*d+c*side,z:b.z+c*d-s*side,y:b.y}
}
function canOccupy(p:Person,x:number,z:number,others:Person[]){
 return fits(x,p.y,z)&&others.every(q=>q.id===p.id||Math.abs(q.y-p.y)>=STATURE||Math.hypot(x-q.x,z-q.z)>=GUEST_GAP)
}
function stand(p:Person,others:Person[]){
 const couch=sofas[p.seat-1]
 for(const side of [0,-.69,.69,-1.1,1.1,-1.45,1.45]){
  const q=front(couch,1.04,side)
  if(canOccupy(p,q.x,q.z,others)){
   Object.assign(p,q,{seat:0});return
  }
 }
}
export function interaction(p:Person){
 if(p.seat)return {kind:'stand',index:p.seat-1}
 if(p.vy||p.reach||p.safe)return null
 const id=roomId(p.x,p.y,p.z)
 for(const b of pieces){
  if(b.y!==p.y||roomId(b.x,b.y,b.z)!==id)continue
  const dx=p.x-b.x,dz=p.z-b.z,a=b.turn*Math.PI/2
  const u=dx*Math.cos(a)-dz*Math.sin(a),v=dx*Math.sin(a)+dz*Math.cos(a)
  if(b.kind==='bed'&&Math.abs(u)<2.75&&Math.abs(v)<2.99)return {kind:'bed',index:0}
  if(b.kind==='tub'&&Math.hypot(dx,dz)<2.64)return {kind:'bath',index:0}
  if(v<.56||v>1.83||p.lift)continue
  if(b.kind==='sofa'&&Math.abs(u)<1.49)return {kind:'sit',index:sofas.indexOf(b)}
  const index=drawers.indexOf(b)
  if(index>=0&&Math.abs(u-(b.kind==='cabinet'?.819:0))<.94)return {kind:'draw',index}
 }
 return null
}
export function useHouse(p:Person,players:Person[],r:{open:number,looted:number},i:Input){
 const act=interaction(p)
 if(!act||act.kind==='stand')return
 drop(p)
 if(act.kind==='sit'){
  const q=front(sofas[act.index],.302)
  if(players.some(v=>v!==p&&Math.abs(v.y-q.y)<STATURE&&Math.hypot(v.x-q.x,v.z-q.z)<GUEST_GAP))return
  Object.assign(p,q,{seat:act.index+1})
  i.use=false
 }else if(act.kind==='draw'){
  const bit=1<<act.index
  r.open^=bit
  p.reach=12
  if(!(r.looted&bit)){
   r.looted|=bit
   p.fade=Math.min(BANK_TIME,p.fade+6*HZ)
  }
 }else if(act.kind==='bath'&&!p.cool){
  p.safe=8*HZ;p.cool=60*HZ
 }else if(act.kind==='bed')i.jump=true
}
