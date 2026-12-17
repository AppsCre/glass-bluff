import * as T from 'three'
import settings from '../../../production/baseline.json'
type Pen=CanvasRenderingContext2D
export function random(seed=31){return ()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}}
export function paint(w:number,h:number,draw:(c:Pen)=>void){
 const canvas=document.createElement('canvas');canvas.width=w;canvas.height=h
 const c=canvas.getContext('2d')!;draw(c)
 const t=new T.CanvasTexture(canvas);t.colorSpace=T.SRGBColorSpace;t.anisotropy=4;return t
}
export function glow(c:Pen,x:number,y:number,r:number,color:string,outer='transparent',ratio=1){
 c.save();c.translate(x,y);c.scale(1,ratio)
 const g=c.createRadialGradient(0,0,0,0,0,r);g.addColorStop(0,color);g.addColorStop(1,outer)
 c.fillStyle=g;c.fillRect(-r,-r,2*r,2*r);c.restore()
}
function stipple(c:Pen,power:number){
 const w=c.canvas.width,h=c.canvas.height
 const d=c.getImageData(0,0,w,h),p=d.data,rand=random(816)
 for(let i=0;i<p.length;i+=4){
  const v=(rand()+rand()-1)*power
  p[i]+=v;p[i+1]+=v;p[i+2]+=v
 }
 c.putImageData(d,0,0)
}
function diamond(c:Pen,x:number,y:number,r:number,fill?:string){
 c.beginPath();c.moveTo(x,y-r);c.lineTo(x+r,y);c.lineTo(x,y+r);c.lineTo(x-r,y);c.closePath()
 if(fill){c.fillStyle=fill;c.fill()}else c.stroke()
}
export function floorTexture(){
 return paint(2000,1200,c=>{
  const rand=random()
  c.fillStyle='#192d30';c.fillRect(0,0,2000,1200)
  for(let y=0;y<1200;y+=100)for(let x=0;x<2000;x+=100){
   const t=rand()*3+(x+y)%200/100*2
   c.save();c.translate(x+50,y+50)
   const g=c.createLinearGradient(-45,-40,50,50)
   g.addColorStop(0,'hsl(182,22%,'+(27+t)+'%)');g.addColorStop(1,'hsl(190,28%,'+(21+t)+'%)')
   c.fillStyle=g;c.fillRect(-49.4,-49.4,98.8,98.8)
   c.lineWidth=1;c.strokeStyle='#a6cab837';c.strokeRect(-48.5,-48.5,96,96)
   c.strokeStyle='#182c2d4a';diamond(c,0,0,44)
   c.strokeStyle='#aac2ac30';diamond(c,0,0,42)
   diamond(c,0,0,3,'#a2ac8a77')
   for(let i=0;i<4;i++){
    c.fillStyle='#244042';c.beginPath();c.moveTo(-48,-48);c.lineTo(-34,-48);c.lineTo(-48,-34);c.fill()
    c.rotate(Math.PI/2)
   }
   c.restore()
   diamond(c,x,y,5,'#ac9263')
  }
  const rect=(i:number,cl:string,width:number)=>{c.strokeStyle=cl;c.lineWidth=width;c.strokeRect(i,i,2000-2*i,1200-2*i)}
  rect(43,'#152e32',44);rect(21,'#c89b5c',4);rect(65,'#c89b5c',4);rect(58,'#8e744c',1.5);rect(28,'#8e744c',1.5)
  c.save();c.translate(1000,600)
  for(let i=0;i<4;i++){
   const range=i%2?540:940
   for(let j=-range;j<=range;j+=40){
    c.lineWidth=2;c.strokeStyle='#b6945b';diamond(c,j,i%2?957:557,11);diamond(c,j,i%2?957:557,4,'#a98555')
   }c.rotate(Math.PI/2)
  }
  c.restore()
  for(const x of [0,2000])for(const y of [0,1200]){
   c.save();c.translate(x,y);c.scale(x?-1:1,y?-1:1)
   c.strokeStyle='#b59e6a';c.lineWidth=2.3
   c.beginPath();c.arc(68,68,139,0,Math.PI/2);c.stroke()
   for(let i=1;i<8;i++){
    c.save();c.translate(68,68);c.rotate(i*Math.PI/16)
    c.beginPath();c.ellipse(70,0,57,8,0,0,Math.PI*2);c.stroke()
    diamond(c,116,0,4,'#cea264');c.restore()
   }c.restore()
  }
  // A woven runner, flush with the stone.
  const [l,top]=settings.room.carpet;c.save();c.translate(l*100,top*100)
  c.fillStyle='#872f32';c.fillRect(0,0,300,300)
  for(let i=0;i<300;i+=2){c.fillStyle=i%4?'#43151933':'#dc815627';c.fillRect(0,i,300,1)}
  for(const i of [3,8,24,30]){
   c.strokeStyle='#c89156';c.lineWidth=2;c.strokeRect(i,i,300-i*2,320)
  }
  for(let i=0;i<14;i++){diamond(c,16+i*20,16,5,'#e9b771');diamond(c,16,i*20+16,5,'#e9b771');diamond(c,284,i*20+16,5,'#e9b771')}
  for(let i=0;i<4;i++)for(let j=0;j<5;j++){
   c.strokeStyle='#d679536e';diamond(c,60+60*i,60+60*j,30);diamond(c,60+60*i,60+60*j,6,'#d680588f')
  }
  c.restore()
  // Window light and pools of amber on a weathered floor.
  c.save();c.globalCompositeOperation='screen'
  glow(c,900,40,950,'#7bcaca67');glow(c,70,1200,600,'#55869f40')
  for(const x of [0,2000])for(const y of [225,970])glow(c,x,y,360,'#ff974b98')
  c.transform(1,0,-.53,1,0,0)
  for(let i=0;i<6;i++){const g=c.createLinearGradient(0,0,0,930);g.addColorStop(0,'#8ce8ef32');g.addColorStop(1,'#80bacc00');c.fillStyle=g;c.fillRect(640+i*137,0,119,930)}
  c.restore()
  for(const [x,y,w,h] of Object.values(settings.room.solids)){
   c.save();c.shadowOffsetX=14;c.shadowOffsetY=18;c.shadowColor='#02090be6';c.shadowBlur=38;c.fillStyle='black'
   for(let i=0;i<2;i++)c.fillRect(x*100,y*100,(w-x)*100,(h-y)*100)
   c.shadowBlur=10;c.shadowOffsetY=6;c.shadowOffsetX=4;c.fillRect(x*100,y*100,(w-x)*100,(h-y)*100)
   c.restore()
  }
  for(let i=0;i<2;i++){c.save();c.lineWidth=70;c.strokeStyle='#000';c.shadowColor='#060e15';c.shadowBlur=72;c.strokeRect(-35,-35,2070,1270);c.restore()}
  for(const side of [0,1]){
   c.save();c.translate(side*2000,0);c.scale(side?-1:1,1)
   for(const y of [7,330,886,1190]){
    glow(c,1,y,170,'#031218cd')
    c.save();c.translate(-53,y)
    for(let j=0;j<14;j++){
     c.rotate(.36)
     c.beginPath();c.ellipse(92,0,rand()*45+30,11,0,0,Math.PI*2);c.fillStyle='#05151a33';c.fill()
    }
    c.restore()
   }
   // Spill from bright panes picks up the trim on the inside edge.
   c.globalCompositeOperation='screen'
   glow(c,0,600,84,'#79d3f574','transparent',2.76)
   c.restore()
  }
  c.save();c.globalCompositeOperation='screen';glow(c,1000,-20,390,'#84f5ff99','transparent',.38);c.restore()
  stipple(c,13)
 })
}
export function marquetry(big=true){
 return paint(768,768,c=>{
  const rand=random()
  c.fillStyle='#39221f';c.fillRect(0,0,768,768)
  for(let y=0;y<768;y++){
   c.strokeStyle='rgba(255,164,86,'+rand()*.14+')';c.beginPath()
   for(let x=0;x<=768;x+=8)c.lineTo(x,y+6*Math.sin(y*.04+x*.023)+rand()*2);c.stroke()
  }
  const sq=(p:number,w:number,color:string)=>{c.lineWidth=w;c.strokeStyle=color;c.strokeRect(p,p,768-p*2,768-p*2)}
  sq(20,7,'#c89553');sq(32,2,'#f8d189');sq(56,4,'#96613e')
  c.translate(384,384)
  for(let k=0;k<4;k++){
   c.strokeStyle='#d4a260';c.lineWidth=4;c.beginPath();c.moveTo(-310,-110);c.lineTo(-310,-248);c.lineTo(-248,-310);c.lineTo(-110,-310);c.stroke()
   diamond(c,-283,-283,19,'#d6ad66')
   c.save();c.rotate(-Math.PI*.75)
   for(let j=-2;j<=2;j++){
    c.save();c.translate(240,0);c.rotate(j*.36)
    c.beginPath();c.ellipse(58,0,57,12,0,0,6.284);c.stroke();c.restore()
   }
   c.restore();c.rotate(Math.PI*.5)
  }
  c.fillStyle=big?'#123136':'#51271f'
  c.beginPath();c.arc(0,0,255,0,6.284);c.fill()
  for(const [r,w] of [[257,6],[245,2],[224,3],[198,6],[111,2],[98,3],[79,5]]){
   c.strokeStyle='#d6ab6b';c.lineWidth=w;c.beginPath();c.arc(0,0,r,0,6.284);c.stroke()
  }
  for(let i=0;i<24;i++){
   c.rotate(Math.PI/12);c.lineWidth=2;c.strokeStyle='#daa556'
   c.beginPath();c.ellipse(154,0,41,11,0,0,6.284);c.stroke()
   diamond(c,235,0,i%3?4:8,'#fde097')
   if(i%3===0){diamond(c,211,0,10,'#f7bd70');diamond(c,130,0,6,'#fae1a3')}
  }
  glow(c,0,0,92,'#67dcdeaa');c.fillStyle='#ffde90'
  for(let i=0;i<8;i++){
   c.beginPath();c.moveTo(-15,0);c.lineTo(0,i%2?43:78);c.lineTo(15,0);c.fill();c.rotate(Math.PI/4)
  }
  glow(c,-140,-280,520,'#ffa76736')
  const grain=c.createLinearGradient(-320,-385,294,390)
  grain.addColorStop(0,'#ffe29233');grain.addColorStop(.36,'#fcf5b90a');grain.addColorStop(.95,'#17081057')
  c.fillStyle=grain;c.fillRect(-384,-384,768,768)
  for(let j=0;j<4;j++){
   c.strokeStyle='#f5c57f';c.lineWidth=2;c.beginPath();c.moveTo(-342,-342);c.lineTo(342,-342);c.stroke()
   for(const x of [-200,0,200]){
    c.fillStyle='#211c1d';c.beginPath();c.ellipse(x,-344,47,11,0,0,6.284);c.fill();c.stroke()
    for(let i=-2;i<=2;i++)diamond(c,x+i*15,-344,i===0?9:4,i===0?'#77ede1':'#edac63')
   }
   c.rotate(Math.PI/2)
  }
  stipple(c,14)
 })
}
export function foil(){
 return paint(512,128,c=>{
  const grad=c.createLinearGradient(0,0,460,200)
  ;['#4f8c94','#95e5e8','#fdfff1','#82d5dd','#56849a','#a0e8ed','#c5f7fb','#507594'].forEach((color,i)=>grad.addColorStop(i/7,color))
  c.fillStyle=grad;c.fillRect(0,0,512,128)
  c.transform(1,0,-.5,1,0,0);c.fillStyle='#f2fffd80'
  for(const x of [110,144,415,453])c.fillRect(x,0,x%2?6:17,128)
  stipple(c,7)
 })
}

