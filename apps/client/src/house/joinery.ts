import * as T from 'three'
import {random} from '../materials'

// Quarter-sawn oak. Each board has an independent cut through the same
// growth rings. Bake once. RG is surface slope, B is wood value including
// occlusion at the join, A is linear roughness (no sRGB conversion).
const size=1536, repeats=3
function cut(planks:boolean){
 const side=planks?size:768, data=new Uint8Array(side*side*4),height=new Float32Array(side*side)
 const rand=random(5246),field=new Float32Array(65536)
 for(let i=0;i<field.length;i++)field[i]=rand()-.5
 function noise(x:number,y:number){
  const i=Math.floor(x),j=Math.floor(y),a=x-i,b=y-j,u=i&255,v=(i+1)&255,h=(j&255)*256,k=((j+1)&255)*256
  return (field[h+u]*(1-a)+field[h+v]*a)*(1-b)+(field[k+u]*(1-a)+field[k+v]*a)*b
 }
 const {abs,min,max,floor,sin,SQRT1_2:q}=Math
 for(let j=0,i=0;j<side;j++)for(let k=0;k<side;k++,i++){
  const X=(k+.5)/side,Y=(j+.5)/side
  let along=X,across=Y,joint=1,seed=0
  if(planks){
   const x=X*repeats,y=Y*repeats,dx=x-floor(x)-.5,dy=y-floor(y)-.5
   const a=abs(dx),b=abs(dy),r=max(a,b),m=min(a,b)
   seed=77*floor(x)+19*floor(y)
   // Mitred perimeter, crossed diagonal stiles, inner diamonds and
   // triangular infill. Joint distances are in units of one panel.
   if(r>.438){
    along=a>b?dy:dx;across=r;seed+=a>b?(dx>0?1:2):(dy>0?3:4)
    joint=min(.5-r,r-.438,(r-m)*q)
   }else{
    const s=(a-b)*q,t=(a+b)*q,sign=dx*dy>0?1:-1
    joint=.438-r
    if(abs(s)<.044){
     along=(dx+sign*dy)*q;across=s;seed+=sign>0?5:6
     joint=min(joint,.044-abs(s))
     if(sign<0){seed+=dx>0?7:8;joint=min(joint,t-.044)}
     if(t<.044){along=(dx+dy)*q;across=(dx-dy)*q;seed=77*floor(x)+19*floor(y)+5;joint=min(joint,.044-abs(across))}
    }else{
     const wedge=a>b?(dx>0?10:20):(dy>0?30:40)
     seed+=wedge;along=a>b?dy:dx;across=r
     joint=min(joint,abs(s)-.044)
     const line=t-.282
     if(line>0){
      along=s;across=t;seed+=sign>0?1:2
      joint=min(joint,line,abs(line-.071),m)
      if(line>.071){seed+=3;along=r;across=m}
     }else{
      joint=min(joint,-line,abs(r-.274))
      if(r<.274){seed+=6;along=m;across=r}
      else{seed+=7;along=r;across=m}
     }
    }
   }
  }
  const offset=field[seed*17+301]*122
  const u=along+offset,v=across+offset
  const bend=noise(u*3,v*4)*.026+noise(u*8,v*11)*.005
  const w=v+bend, streak=noise(11*u,224*w),pore=noise(53*u,447*w)
  const latewood=sin(w*410+noise(4*u,30*w)*5+streak*.8)
  const grain=.16*noise(u*3,w*38)+.18*streak+.15*pore+.047*latewood+.08*(rand()-.5)
  const tone=planks?field[seed*3+603]*.31:0
  const bevel=min(1,max(0,joint)*205), seam=min(1,max(0,joint)*644)
  const fade=planks?1:min(1,min(X,Y,1-X,1-Y)*16)
  height[i]=.26*grain*fade-.88*(1-bevel)**2
  data[i*4+2]=255*(.62+(grain+tone)*fade)*(.41+.41*seam+.18*bevel)
  data[i*4+3]=255*(.385+.14*field[seed*5+200]+.13*grain*fade+.065*noise(7*u,15*w)+.18*(1-bevel))
 }
 for(let y=0,i=0;y<side;y++)for(let x=0;x<side;x++,i++){
  const dx=height[x===0?i+side-1:i-1]-height[x===side-1?i-side+1:i+1]
  const dy=height[y===0?i+side*(side-1):i-side]-height[y===side-1?x:i+side]
  data[i*4]=128+dx*119;data[i*4+1]=128+dy*119
 }
 const map=new T.DataTexture(data,side,side)
 map.generateMipmaps=true;map.magFilter=T.LinearFilter;map.minFilter=T.LinearMipmapLinearFilter
 map.wrapS=map.wrapT=T.RepeatWrapping;map.anisotropy=8;map.needsUpdate=true
 return map
}
let parquet:T.DataTexture,timber:T.DataTexture
export function lumber(){
 return {parquet:parquet??=cut(true),timber:timber??=cut(false)}
}
