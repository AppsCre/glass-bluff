import {cameo,porcelain} from './cast/pear'
import * as T from 'three'
import {buildSalon} from './salon'
import {paint,glow,random} from './materials'
import {createActor} from './cast'
import {Reflections} from './reflections'
import {routes} from '../../../packages/rules/index.ts'
import type {Match,Proof,XY,Seat,Route} from '../../../production/contracts'
import spec from '../../../production/baseline.json'
export const names=['Lark','Fox']
export const paneNames={D:'Direct',N:'Crown',E:'Key',W:'Fan'}
export const colors=['#80fff2','#ff9273']
const {view,duel}=spec, tau=2*Math.PI, elev=view.elevation*Math.PI/180, S=Math.sin(elev),C=Math.cos(elev)
const clamp=(x:number)=>Math.max(0,Math.min(x,1))
const dist=(a:XY,b:XY)=>Math.hypot(a[0]-b[0],a[1]-b[1])
const point=(a:XY,b:XY,t:number):XY=>[a[0]+t*(b[0]-a[0]),a[1]+t*(b[1]-a[1])]
const rand=random()
const specks=Array.from({length:90},()=>[rand(),rand(),rand(),rand()])
function crop(c:CanvasRenderingContext2D,source:CanvasImageSource,x:number,y:number,r:number,seat:Seat){
 c.save();c.translate(x,y)
 c.beginPath();c.arc(0,0,r,0,tau);c.clip();c.fillStyle='#102529';c.fill()
 {
  const [sx,sy]=seat?[792,179]:[1260,154]
  c.drawImage(source,sx,sy,396,396,-r,-r,r*2,r*2)
 }
 c.restore()
}
export class Theatre{
 gl:T.WebGLRenderer
 scene=new T.Scene()
 cam=new T.OrthographicCamera(-12,12,8,-8,.1,80)
 actors=[porcelain('plum.v1')??createActor(0),porcelain('cobalt.v1')??createActor(1)]
 c:CanvasRenderingContext2D
 w=1;h=1;s=1;cy=1
 glass:Reflections
 elapsed=0
 calls=0;tris=0
 img=new Image()
 minis=[new Image(),new Image()]
 constructor(canvas:HTMLCanvasElement, readonly overlay:HTMLCanvasElement){
  this.gl=new T.WebGLRenderer({canvas,antialias:true,alpha:false,powerPreference:'high-performance'})
  this.gl.setClearColor(0x0c191d)
  this.img.src='./salon.webp'
  this.minis[0].src=cameo(this.gl,'plum.v1')
  this.minis[1].src=cameo(this.gl,'cobalt.v1')
  this.c=overlay.getContext('2d')!
  this.cam.position.set(10,30*S,6+30*C);this.cam.lookAt(10,0,6)
  buildSalon(this.scene)
  const shadow=paint(128,128,c=>{glow(c,64,64,64,'#030612ed');glow(c,65,64,45,'#000a')})
  this.gl.info.autoReset=false
  this.gl.setRenderTarget(null)
  this.gl.info.reset()
  for(const a of this.actors){
   const shade=new T.Mesh(new T.PlaneGeometry(1.47,1.32).rotateX(-Math.PI/2),new T.MeshBasicMaterial({map:shadow,transparent:true,depthWrite:false}))
   shade.position.set(.02,.009,.05);a.root.add(shade);this.scene.add(a.root)
  }
  this.glass=new Reflections(this.gl,this.scene,this.actors.map(a=>a.root))
  this.resize()
 }
 resize(){
  const w=this.w=innerWidth,h=this.h=innerHeight
  const H=h*(1-view.topUi-view.bottomUi)
  const s=this.s=Math.min(w/view.width,H/(12*S+view.north+view.south))
  this.cy=h*view.topUi+H/2+.25*s
  const y=this.cy-h/2
  Object.assign(this.cam,{left:-w/(2*s),right:w/(2*s),top:(h/2+y)/s,bottom:(-h/2+y)/s})
  this.cam.updateProjectionMatrix()
  this.gl.setPixelRatio(Math.min(devicePixelRatio,Math.sqrt(spec.budget.pixelCap/(w*h))))
  this.gl.setSize(w,h,false)
  const d=Math.min(2,devicePixelRatio)
  this.overlay.width=w*d;this.overlay.height=h*d
  this.c.setTransform(d,0,0,d,0,0)
 }
 xy(p:XY,z=0):XY{return [this.w/2+(p[0]-10)*this.s,this.cy+((p[1]-6)*S-z*C)*this.s]}
 aim(p:XY,other:XY,x:number,y:number,old:number){
  let a=10+(x-this.w/2)/this.s,b=6+(y-this.cy)/(this.s*S)
  const [tx,ty]=this.xy(other,.78)
  if(Math.hypot(x-tx,(y-ty)*.77)<.46*this.s){a=other[0];b=other[1]}
  else if(a>6.85&&a<13.15&&b<.14)b=0
  else if(b>3.82&&b<8.18&&(a<.1||a>19.9)){a=a<1?0:20;b+=.56*C/S}
  if(Math.hypot(a-p[0],b-p[1])<.09)return old
  return Math.atan2(b-p[1],a-p[0])
 }
 draw(st:Match,proof:Proof|null,me:Seat,aims:number[],dt:number,shared:boolean,incoming:boolean,lesson:number,reduced:boolean,inspecting=false){
  const {gl,cam,c,w,h,s}=this
  const live=st.phase==='live',reveal=st.phase==='reveal'||inspecting
  const time=this.elapsed+=reduced||reveal?0:dt
  const seats=[0,1] as const
  const players=proof&&reveal?proof.poses:st.players
  for(const i of seats){
   const a=this.actors[i],body=players[i]
   a.root.position.set(body.p[0],0,body.p[1])
   a.update(body.facing,body.open,Number(!reveal&&!!(body as any).moving),time,reveal?0:dt)
  }
  gl.info.reset()
  gl.render(this.scene,cam)
  this.glass.begin(w,h,dt)
  c.clearRect(0,0,w,h);c.lineCap='round';c.lineJoin='round'
  const size=Math.max(12,s*.19)
  const ring=(x:number,y:number,r:number,color:string,width=2,part=1)=>{
   c.beginPath();c.arc(x,y,r,-Math.PI/2,-Math.PI/2+part*tau);c.strokeStyle=color;c.lineWidth=width;c.stroke()
  }
  const label=(x:number,y:number,word:string,color:string,font=size)=>{
   c.save();c.font='700 '+font+'px "Alegreya Sans",sans-serif';c.textAlign='center';c.textBaseline='middle'
   const tw=c.measureText(word).width+font*1.4
   c.fillStyle='#06191eef';c.strokeStyle=color;c.lineWidth=1
   c.beginPath();c.roundRect(x-tw/2,y-font*.8,tw,font*1.6,font*.8);c.fill();c.stroke()
   c.fillStyle=color;c.fillText(word,x,y+.5);c.restore()
  }
  const portrait=(id:Seat,x:number,y:number,r:number,progress=0,route?:Route,eye?:XY)=>{
   ring(x,y,r,'#071719',5)
   if(eye&&route){
    this.glass.place(id,players[id],eye,route,x,y,r)
    c.save()
    c.beginPath();c.arc(x,y,r,0,tau);c.clip()
    const sheen=c.createLinearGradient(x-r,y-r,x+r,y+r)
    sheen.addColorStop(0,'#adfbff4a');sheen.addColorStop(.22,'#efffff44');sheen.addColorStop(.24,'#abf2ff12');sheen.addColorStop(.65,'#89e6ff04');sheen.addColorStop(1,'#95ffe95e')
    c.fillStyle=sheen;c.fillRect(x-r,y-r,r*2,r*2);c.restore()
   }else if(this.minis[id].naturalWidth){
    c.save();c.beginPath();c.arc(x,y,r,0,tau);c.clip()
    c.drawImage(this.minis[id],x-r,y-r*1.16,r*2,r*2.32);c.restore()
   }else if(this.img.naturalWidth)crop(c,this.img,x,y,r,id)
   ring(x,y,r,colors[id],1.6);if(progress)ring(x,y,r+3,'#fff5c1',3,progress)
  }
  // Vignette falls beyond the active court, away from sight marks.
  const vg=c.createRadialGradient(w/2,h/2,4.1*s,w/2,h/2,12.7*s)
  vg.addColorStop(0,'#00000000');vg.addColorStop(.84,'#0212152a');vg.addColorStop(1,'#021215e5')
  c.fillStyle=vg;c.fillRect(0,0,w,h)
  if(!reduced)for(const [a,b,f,k] of specks){
   const x=w/2+(a-.5)*s*24+Math.sin(time*.4+b*20)*6,y=h*((b+1-time*.007*(k+.3))%1+1)%h
   if(Math.abs(x-w/2)>s*9||Math.abs(y-h/2)>s*4.5){
    c.globalAlpha=(.5+.45*Math.sin(k*20+time*1.1))*.7
    c.fillStyle='#ffe291';c.beginPath();c.arc(x,y,.5+f*1.1,0,tau);c.fill()
   }
  }
  c.globalAlpha=1
  // The inlaid dial is a second reading of the live clock, on the cabinet itself.
  if(!lesson&&live){
   const [cx,cy]=this.xy([10,6],.41)
   const rem=clamp((st.phaseEndExclusive-st.tick)/duel.live)
   c.save();c.translate(cx,cy);c.scale(1,S)
   const col=rem<.25?'#ff8454':'#fee7a9'
   c.shadowBlur=6;c.shadowColor=col
   ring(0,0,s*1.1,col,Math.max(1.4,s*.034),rem)
   c.rotate(tau*rem)
   c.fillStyle=col;c.beginPath();c.moveTo(0,-1.24*s);c.lineTo(-.084*s,-1.1*s);c.lineTo(0,-.95*s);c.lineTo(.084*s,-1.1*s);c.fill()
   c.restore()
  }
  for(const [name,pos,a] of [['CROWN',[10,-.2],0],['FAN',[-.33,6],-Math.PI/2],['KEY',[20.33,6],Math.PI/2]] as const){
   const [x,y]=this.xy(pos,.56),length=(a?4*S:6)*s
   c.save();c.translate(x,y);c.rotate(a)
   c.beginPath();c.rect(-length/2,-s*.21,length,.42*s);c.clip()
   const q=reduced?-.2:((time*.13+(a+2)*.37)%1-.5)*1.8
   if(q>-.57&&q<.57)glow(c,q*length,0,s*.54,'#ffffff9a')
   c.font='700 '+Math.max(10,.2*s)+'px "Cinzel"';c.fillStyle='#103940c7';c.textAlign='center';c.textBaseline='middle'
   c.fillText(name,-length*.33,1)
   c.restore()
  }
  if(!reveal){
   const s0=players[me],other=(1-me) as Seat
   for(const i of shared?seats:[me]){
    for(const path of routes(players[i].p,players[1-i].p,(1-i) as Seat)){
     if(path.route==='D')continue
     const [x,y]=this.xy(path.contact)
     const [px,py]=this.xy([path.route==='N'?Math.max(7.2,Math.min(12.8,path.contact[0])):path.route==='W'?-.33:20.33,path.route==='N'?-.2:Math.max(4.24,Math.min(7.76,path.contact[1]))],.56)
     const hot=players[i].lock?.route===path.route
     c.strokeStyle='#fff8df';c.lineWidth=2;c.beginPath();c.moveTo(x,y);c.lineTo(px,py);c.stroke()
     ring(x,y,3,'#022',3);ring(x,y,2,'#fff')
     const side=shared?(i?1:-1)*.19*s:0
     if(hot)glow(c,px,py,.84*s,'#fff7b4b0')
     portrait((1-i) as Seat,px+(path.route==='N'?side:0),py+(path.route==='N'?0:side),Math.max(11,s*(hot?.318:.245)),hot?players[i].lock!.ticks/duel.hold:0,path.route,path.contact)
     if(lesson===2&&path.route==='N')label(px,py+s*.86,'AIM HERE',colors[1])
    }
   }
   if(lesson===1&&!s0.lock){const [x,y]=this.xy(players[other].p);label(x,y+.68*s,'FRAME FOX',colors[1])}
   if(lesson===3){const [x,y]=this.xy(s0.p);label(x+s*1.47,y+1.16*s,'STEP RIGHT  →',colors[0])}
   for(const i of seats){
    const b=players[i],own=me===i||shared
    const [x,y]=this.xy(b.p),color=colors[i],a=b.open?b.facing:aims[i]
    c.save();c.translate(x,y);c.scale(1,S)
    c.strokeStyle='#06161c';c.lineWidth=4;c.beginPath();c.arc(0,0,s*.47,.17,Math.PI-.17);c.stroke()
    c.strokeStyle=color;c.lineWidth=2;c.stroke()
    if(live&&(b.open||own)){
     c.rotate(a)
     const r=s*(b.open?1.45:.85),theta=duel.halfAngleDeg*Math.PI/180
     if(b.open){
      c.beginPath();c.moveTo(0,0);c.arc(0,0,r,-theta,theta);c.closePath()
      c.fillStyle=color+'27';c.fill()
      c.beginPath();c.arc(0,0,r,-theta,theta);c.stroke()
     }
     c.fillStyle=color;c.strokeStyle='#102124';c.lineWidth=1.5
     c.beginPath();c.moveTo(r+.02*s,0);c.lineTo(r-.23*s,-.123*s);c.lineTo(r-.18*s,0);c.lineTo(r-.23*s,.123*s);c.closePath();c.fill();c.stroke()
    }
    c.restore()
    if(own&&live&&b.lock){
     const v=this.actors[i].mirror.getWorldPosition(new T.Vector3()).project(cam)
     const r=Math.max(14,s*.3)
     portrait((1-i) as Seat,Math.max(r+6,Math.min(w-r-6,(v.x+1)*w/2)),Math.max(h*.11,Math.min(h*.93,(1-v.y)*h/2)),r,b.lock.ticks/duel.hold,b.lock.route,b.lock.route==='D'?b.p:b.lock.contact)
    }
    if(live&&own&&(shared?(players[1-i].lock?.ticks??0)>=duel.warn:incoming)){
     c.save();c.translate(x,y-s*.31)
     const d=s*(reduced?.63:.64+Math.sin(time*19)*.045)
     for(let k=0;k<4;k++){
      c.beginPath();c.moveTo(-d*.59,-d);c.lineTo(-d,-d);c.lineTo(-d,-d*.59)
      c.strokeStyle='#6f1408';c.lineWidth=6;c.stroke();c.strokeStyle='#ffe19e';c.lineWidth=3;c.stroke();c.rotate(Math.PI/2)
     }
     c.restore();label(x,y+s*.68,'DANGER', '#ffbc93')
    }
    if((lesson&&i===0&&lesson!==3)||(!lesson&&(st.phase==='countdown'||(live&&st.phaseEndExclusive-st.tick>duel.live-52)))){
     label(x,y+.77*s,shared?(i?'P2  ·  FOX':'P1  ·  LARK'):i===me?'YOU':names[i].toUpperCase(),color)
    }
   }
  }
  if(reveal&&proof){
   const age=inspecting?75:Math.max(0,st.tick-proof.tick)
   const t=reduced?1:clamp((age-8)/44)
   for(const win of proof.outcome.winners){
    const {winner,subject,path}=win
    const from=this.xy(proof.poses[subject].p),to=this.xy(proof.poses[winner].p)
    const pts=path.route==='D'?[from,to]:[from,this.xy(path.contact),to]
    const ds=pts.slice(1).map((pt,i)=>dist(pt,pts[i]))
    const length=ds.reduce((a,b)=>a+b,0)
    let left=length*t
    c.save();c.shadowColor='#091316';c.shadowBlur=4
    for(let i=0;i<ds.length&&left>=0;i++){
     const p=pts[i],q=pts[i+1],d=ds[i],a=point(p,q,clamp(left/d))
     c.beginPath();c.moveTo(...p);c.lineTo(...a);c.strokeStyle='#041d22cc';c.lineWidth=4;c.stroke()
     c.setLineDash([1,Math.max(5,s*.102)]);c.strokeStyle=colors[winner];c.lineWidth=4;c.stroke();c.setLineDash([])
     if(left>=d&&i<ds.length-1){ring(q[0],q[1],7,'#fff3b6',4)}
     left-=d
    }
    c.restore()
    const slot=document.querySelector<HTMLElement>('#slots'+winner+' > :nth-child('+Math.max(1,proof.scores[winner])+')')?.getBoundingClientRect()
    const fly=slot&&!inspecting&&!reduced?clamp((age-86)/26):0
    const [hx,hy]=this.xy(players[winner].p,2.95)
    const hand:XY=[hx,hy<h*.14?hy+2.26*s:hy]
    const dest:XY=slot?[slot.left+slot.width/2,slot.top+slot.height/2]:hand
    const [x,y]=point(hand,dest,fly*fly)
    if(!reduced&&age<35&&proof.outcome.kind==='portrait'){
     const t=age/35
     c.save()
     c.globalAlpha=(1-t)**2
     glow(c,from[0],from[1]-s*.4,s*1.8,'#fff5bfbd')
     for(const [a,b,k] of specks.slice(0,20)){
      const d=s*(.2+(1.5-t)*t*(1+b)*1.5)
      c.translate(from[0]+Math.sin(a*tau)*d,from[1]-s*.42+Math.cos(a*tau)*d)
      c.rotate(k*tau+t*4)
      c.fillStyle='#fff5ac';c.fillRect(-s*.02,-s*.07,s*.04,s*.14)
      c.rotate(-k*tau-t*4)
      c.translate(-from[0]-Math.sin(a*tau)*d,-from[1]+s*.42-Math.cos(a*tau)*d)
     }
     c.restore()
    }
    if(fly<1&&proof.outcome.kind==='portrait'){
     const r=s*(.31+.24*t)*(1-fly*.6)
     glow(c,x,y,r*2.4,'#ffd782aa')
     portrait(subject,x,y,r,1)
    }
   }
  }
  this.glass.finish()
  this.calls=gl.info.render.calls;this.tris=gl.info.render.triangles
 }
}
