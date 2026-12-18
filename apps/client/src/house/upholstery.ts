import * as T from 'three'
import {paint,random} from '../materials'
import {material} from './light'

// Small repeat woven through the cloth, never a picture of the furniture.
export function brocade(quilt=false){
 const t=paint(512,512,c=>{
  c.fillStyle='#a1998f';c.fillRect(0,0,512,512)
  const rand=random(67)
  function thread(path:string,width:number){
   const p=new Path2D(path)
   c.lineWidth=width+4;c.strokeStyle='#624332a9';c.stroke(p)
   c.lineWidth=width;c.strokeStyle='#ffe3aa';c.stroke(p)
   c.save();c.translate(0,-1.7);c.lineWidth=1.4;c.strokeStyle='#fff7da';c.stroke(p);c.restore()
  }
  function leaf(x:number,y:number,a:number,h:number,w:number){
   c.save();c.translate(x,y);c.rotate(a);c.scale(w,h)
   const p=new Path2D('M0 0 C-17 -14 -24 -31 0 -60 C24 -34 19 -17 0 0Z')
   c.fillStyle='#ead1ac';c.fill(p);c.lineWidth=1.7;c.strokeStyle='#fff2cb';c.stroke(p)
   c.strokeStyle='#996e46';c.lineWidth=2;c.beginPath();c.moveTo(0,1);c.lineTo(0,-48);c.stroke()
   for(let i=0;i<4;i++)for(const s of [-1,1]){
    c.beginPath();c.moveTo(0,-9-i*8);c.lineTo(s*(11-i),-18-i*8);c.stroke()
   }
   c.restore()
  }
  for(let r=0;r<=2;r++)for(let col=-1;col<=1;col++){
   c.save();c.translate(col*512+r%2*256,r*256)
   for(const s of [-1,1]){
    c.save();c.scale(s,1)
    thread('M0 205 C27 129 190 146 182 14 C180 -61 81 -45 102 12 C115 45 163 27 144 2 Q136 -6 128 6',6)
    thread('M0 158 C16 106 113 88 88 49 C62 8 23 61 60 63',5)
    thread('M0 -178 C35 -106 195 -142 213 -29 Q228 58 188 112',3.6)
    for(const [x,y,a,h,w] of [[12,-56,.43,1,.93],[28,-33,.93,1.18,1],[38,-4,1.85,.81,.62],[46,117,.84,1.38,1],[88,96,.93,.94,.78],[137,-36,-1.04,1.25,1],[158,-35,-.56,.95,.76],[36,-136,1.79,.83,.56]])leaf(x,y,a,h,w)
    for(let i=0;i<12;i++){
     c.beginPath();c.arc(8+13*i,-198+68*Math.sin(i*.128),2.8,0,Math.PI*2);c.fill()
    }
    c.restore()
   }
   leaf(0,-62,0,1.26,1.27);leaf(0,105,0,.96,.81)
   for(let j=0;j<8;j++){c.rotate(Math.PI/4);leaf(0,0,0,.64,.49)}
   c.restore()
  }
  if(quilt){
   // Tone-on-tone quilting, with a double line of stitching on the bias.
   c.fillStyle='#fffaf3ae';c.fillRect(0,0,512,512)
   for(let i=-1;i<3;i++)for(const sign of [-1,1]){
    c.save();c.translate(0,i*512);c.rotate(sign*Math.PI/4)
    c.strokeStyle='#67413977';c.lineWidth=6
    for(const a of [-6,6]){
     c.beginPath();c.moveTo(0,a);c.lineTo(800,a);c.stroke()
     c.save();c.strokeStyle='#fff8e8';c.lineWidth=3;c.setLineDash([6,4])
     c.beginPath();c.moveTo(0,a+2);c.lineTo(800,a+2);c.stroke();c.restore()
    }
    c.restore()
   }
  }
  const img=c.getImageData(0,0,512,512),data=img.data
  for(let i=0;i<data.length;i+=4){
   const x=i/4%512,y=Math.floor(i/2048)
   const w=(rand()-.5)*18+8*Math.sin((x+y)*Math.PI*.5)+6*(y%2)
   for(let j=0;j<3;j++)data[i+j]+=w
  }
  c.putImageData(img,0,0)
 })
 t.wrapS=t.wrapT=T.RepeatWrapping;t.anisotropy=8
 const m=material(t)
 m.userData.brocade=true
 m.side=T.DoubleSide
 return m
}
