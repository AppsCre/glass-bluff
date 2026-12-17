import * as T from 'three'
import {paint,glow,random} from '../materials'
import {center,pieces,fittings,stairs} from '../../../../packages/manor/plan'
type Pen=CanvasRenderingContext2D
const tau=Math.PI*2
const rand=random(1826)
function grain(c:Pen,strength=13){
 const {width:w,height:h}=c.canvas,im=c.getImageData(0,0,w,h),p=im.data
 for(let i=0;i<p.length;i+=4){const q=(rand()-.5)*strength;p[i]+=q;p[i+1]+=q;p[i+2]+=q}c.putImageData(im,0,0)
}
function band(c:Pen,w:number,h:number,n:number,col:string,line=2){
 c.strokeStyle=col;c.lineWidth=line;c.strokeRect(n,n,w-2*n,h-2*n)
}
function bloom(c:Pen,x:number,y:number,r:number,n:number){
 c.save();c.translate(x,y);c.lineWidth=Math.max(1,r/62)
 for(let j=0;j<n;j++){
  c.rotate(tau/n);c.beginPath();c.moveTo(0,0);c.bezierCurveTo(-r*.24,-r*.63,-r*.06,-r*.84,0,-r)
  c.bezierCurveTo(r*.06,-r*.84,r*.24,-r*.63,0,0);c.stroke()
 }
 for(const k of [.12,.18,.65,.9,1]){c.beginPath();c.arc(0,0,r*k,0,tau);c.stroke()}
 c.restore()
}
export function wallpaper(){
 return paint(384,768,c=>{
  const gr=c.createLinearGradient(0,0,0,768)
  for(const [k,v] of [[0,'#535052'],[.1,'#aaa6a0'],[.38,'#f1e6db'],[.68,'#ccc3bc'],[1,'#645f58']] as const)gr.addColorStop(k,v)
  c.fillStyle=gr;c.fillRect(0,0,384,768);c.strokeStyle='#25151f35'
  for(let y=0;y<=768;y+=96)for(let x=(y/96%2)*48;x<=384;x+=96){
   c.save();c.translate(x,y);c.scale(.6,1);bloom(c,0,0,37,6);c.restore()
   c.beginPath();c.moveTo(x-48,y-96);c.lineTo(x,y);c.lineTo(x+48,y-96);c.stroke()
  }
  for(const i of [9,15,25])band(c,384,768,i,i===15?'#ffecaba0':'#120e1960',i===9?4:2)
  c.strokeStyle='#f3db9590';for(const x of [32,352])for(const y of [32,736])bloom(c,x,y,19,8)
  grain(c,23)
 })
}
function marquetry(c:Pen,id:number){
 const colour=id===16?['#3d201f','#e9bc67','#aa5832']:['#10494e','#efdca8','#4a9580']
 c.save();c.translate(512,id===1?352:448)
 for(let i=0;i<32;i++){
  c.rotate(tau/32)
  const size=i%2?185:264
  for(const s of [-1,1]){
   c.beginPath();c.moveTo(0,0);c.lineTo(0,-size)
   c.lineTo(s*14,-98);c.closePath();c.fillStyle=colour[1+s];c.fill()
   c.lineWidth=1.7;c.strokeStyle=colour[1];c.stroke()
  }
  c.fillStyle=colour[1];c.beginPath();c.arc(0,-281,3.3,0,tau);c.fill()
 }
 for(const r of [54,61,203,208,273,290,296]){
  c.strokeStyle=colour[1];c.lineWidth=r===290?6:1.6
  c.beginPath();c.arc(0,0,r,0,tau);c.stroke()
 }
 c.restore()
}
function tiles(c:Pen,id:number){
 const col=id===17?['#236c75','#88b5ad','#eee5c8']:id===1?['#183e39','#66977e','#bcc698']:['#734336','#9f6446','#c29268']
 const size=id===2?44:32
 c.fillStyle=col[0];c.fillRect(0,0,1024,896)
 for(let j=0;j<896;j+=size)for(let i=0;i<1024;i+=size){
  const v=(i+j)/size
  c.fillStyle=col[id===1?1:(v%2)+1]
  c.fillRect(i+.71,j+.71,size-1.42,size-1.42)
  c.save();c.translate(i,j);c.rotate(.785)
  c.fillStyle=col[id===1?2:0];c.fillRect(-5,-5,10,10)
  c.restore()
  if(id===17&&v%2){c.strokeStyle=col[0];bloom(c,i+16,j+16,12,4)}
 }
}
export function floor(id:number){
 const o=center(id),marble=[4,7,10,13].includes(id)
 const t=paint(1024,896,c=>{
  c.fillStyle='#1b141a';c.fillRect(0,0,1024,896)
  if([1,2,17].includes(id))tiles(c,id)
  else if(marble){
   for(let i=0;i<16;i++)for(let j=0;j<14;j++){
    const x=i*64,y=j*64
    const g=c.createLinearGradient(x,y,x+64,y+64)
    const k=(i+j)%2
    g.addColorStop(0,k?'#526c72':'#cfbca0');g.addColorStop(1,k?'#213748':'#917e6b')
    c.fillStyle=g;c.fillRect(x+.6,y+.6,63,63)
    for(let q=0;q<7;q++){
     c.strokeStyle=rand()<.5?'#fff7c319':'#2c1e231a';c.beginPath()
     const h=rand()*50;c.moveTo(x,y+h);c.bezierCurveTo(x+48,y+h+rand()*24,x+28,y+h-7,x+64,y+h+6);c.stroke()
    }
    c.save();c.translate(x,y);c.rotate(.7854);c.fillStyle='#be9458';c.fillRect(-4,-4,8,8);c.restore()
   }
  }else{
   for(let i=0;i<8;i++)for(let j=0;j<7;j++){
    c.save();c.translate(i*128+64,j*128+64);if((i+j)%2)c.rotate(Math.PI/2)
    for(let n=-64;n<64;n+=16){
     c.fillStyle='hsl('+(19+rand()*9)+',37%,'+(22+rand()*15)+'%)';c.fillRect(-63,n,127,15)
     for(let a=0;a<15;a++){c.fillStyle=rand()<.5?'#0a04091c':'#eee6b50f';c.fillRect(-64+rand()*64,n+rand()*14,rand()*65,.7)}
    }
    c.restore()
   }
  }
  for(const i of [23,31,39])band(c,1024,896,i,'#dfa761',i===31?5:1.5)
  if(id===1||id===16)marquetry(c,id)
  if(![1,2,13,16,17].includes(id)){
   const long=id===7||id===4
   const w=long?265:id===11?204:542,h=long?896:468
   c.save();c.translate(512-w/2,448-h/2)
   const textile:Record<number,string>={0:'#36482d',3:'#582544',5:'#571d28',6:'#407263',8:'#743626',9:'#1d3560',10:'#463861',11:'#876b54',12:'#a76831',14:'#a44762',15:'#156050'}
   c.fillStyle=textile[id]||'#84263b';c.fillRect(0,0,w,h)
   for(let x=13;x<w;x+=23)for(let y=12;y<h;y+=22){c.strokeStyle='#f6bc772d';bloom(c,x,y,7,4)}
   for(const d of [5,10,23,28,32])band(c,w,h,d,d===10?'#43162a':'#dfa260',d===10?6:1.8)
   c.strokeStyle='#ebb568';for(const x of [17,w-17])for(let y=18;y<h-14;y+=22)bloom(c,x,y,6,4)
   c.strokeStyle='#f0c381ce'
   if([0,5,8,12,15,11].includes(id)){
    for(let j=0;j<3;j++)for(let i=0;i<(id===11?1:3);i++){
     c.save();c.translate(id===11?102:w/2+(i-1)*157,h/2+(j-1)*129)
     c.rotate(.7854);c.translate(-44,-44);band(c,89,89,3,'#dda85e',2)
     bloom(c,44,44,40,8);c.restore()
    }
   }else if([6,9,10,14].includes(id)){
    for(let j=0;j<4;j++)bloom(c,j%2?w-82:82,j<2?83:h-83,41,id===14?7:8)
    c.save();c.translate(w/2,h/2);c.scale(1.38,1)
    bloom(c,0,0,139,id===14?7:10);c.restore()
   }else for(const y of long?[.25,.75]:[.5])bloom(c,w/2,h*y,w*.31,16)
   c.restore()
  }
  // Pools of light and contact shade are baked once in room space.
  c.globalCompositeOperation='screen'
  glow(c,512,426,387,'#ffba612e')
  for(const x of [195,820])for(const y of [38,854])glow(c,x,y,160,'#fdb05558')
  if(o.x||o.z){
   c.save();c.translate(o.x<0?45:o.x>0?985:512,o.z<0?24:o.z>0?872:448)
   c.rotate(o.x?(o.x<0?-.38:Math.PI-.38):o.z<0?1.2:-1.95)
   const g=c.createLinearGradient(0,0,463,0);g.addColorStop(0,'#76d6ff78');g.addColorStop(1,'#32748200');c.fillStyle=g
   for(let i=-3;i<3;i++)c.fillRect(0,i*43,463,38)
   c.restore()
  }
  c.globalCompositeOperation='source-over'
  for(let k=0;k<4;k++){c.save();c.translate(512,448);c.rotate(k*Math.PI/2)
   const y=k%2?512:448,g=c.createLinearGradient(0,-y,0,-y+134)
   g.addColorStop(0,'#0a0410c9');g.addColorStop(.44,'#0b07132f');g.addColorStop(1,'#13091600');c.fillStyle=g;c.fillRect(-512,-y,1024,134);c.restore()}
  c.shadowBlur=26;c.shadowColor='#0b0410';c.fillStyle='#0c081b91'
  for(const p of [...pieces,...fittings,...stairs.map(a=>({x:a.x,y:0,z:a.foot-4,w:a.w,d:8}))])if(p.y===o.y&&Math.abs(p.x-o.x)<8&&Math.abs(p.z-o.z)<7){
   const x=512+(p.x-o.x)*64,z=448+(p.z-o.z)*64
   if('kind' in p&&['fern','palm','basin','globe','armillary','orrery'].includes(String(p.kind))){glow(c,x,z,p.w*50,'#080312ce');continue}
   c.fillRect(x-p.w*30,z-p.d*30,p.w*60,p.d*60);glow(c,x,z,p.w*54,'#070715a6','transparent',p.d/p.w)
  }
  grain(c,18)
 })
 return t
}
