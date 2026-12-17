import * as T from 'three'
import {random} from '../materials'

// The individual petals curl around the face of each flower. Hanging stems
// grow along the outside of the urn. Sizes fit the existing planter envelope.
export function bouquet(variant:number){
 const r=random(314+variant),p:number[]=[],rgb:number[]=[],idx:number[]=[]
 const color=new T.Color()
 function vertex(v:T.Vector3,c:number,shade:number){
  p.push(v.x,v.y,v.z);color.setHex(c);rgb.push(color.r*shade,color.g*shade,color.b*shade)
 }
 const {PI,sin,cos}=Math
 for(let j=0;j<23;j++){
  const a=j*2.4,ring=j/23,h=2.12-.68*ring+.088*(r()-.5),rad=Math.sqrt(ring)*.547
  const center=new T.Vector3(cos(a)*rad,h,sin(a)*rad)
  const tilt=new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),new T.Vector3(cos(a),1.33-ring,sin(a)).normalize())
  const size=.087+.051*r()
  const tone=[0xffb298,0xe52c42,0xb40d36,0xffe4bf,0xf74a5c,0xffdfb9][(j+variant)%6]
  for(let k=0;k<16;k++){
   const t=k*2.4,open=(k+1)/16,base=p.length/3
   for(let layer=0;layer<3;layer++)for(let i=-1;i<=1;i++){
    const theta=t+i*(.79-open*.28),f=layer/2
    const d=size*(.088+.15*open+f*open*.8-.055*i*i)
    const v=new T.Vector3(cos(theta)*d,size*(f*(1.05-open*.62)-.29-.105*i*i+.09*r()),sin(theta)*d)
    vertex(v.applyQuaternion(tilt).add(center),tone,.27+.71*f+.11*r())
    if(i>-1&&layer>0){const u=base+layer*3+i+1;idx.push(u-4,u-1,u,u-4,u,u-3)}
   }
  }
 }
 for(let j=0;j<7;j++){
  const a=j*PI*2/7,n=4+Math.floor(6*r())
  for(let k=0;k<n;k++){
   const t=a+.098*sin(k*1.8),h=1.035-k*.081,d=.381+.043*sin(k*.55),base=p.length/3
   const tone=[0x639337,0x3d7745,0x7f9f53][k%3]
   for(const [side,lift,bulge] of [[0,.03,0],[-.069,-.044,.025],[0,-.075,.076],[.069,-.044,.025],[0,-.143,.046]]){
    vertex(new T.Vector3((d+bulge)*cos(t)+sin(t)*side,h+lift,(d+bulge)*sin(t)-cos(t)*side),tone,1+bulge*7)
   }
   for(const i of [0,1,2,2,3,0,1,4,2,2,4,3])idx.push(base+i)
  }
 }
 const geo=new T.BufferGeometry()
 geo.setAttribute('position',new T.Float32BufferAttribute(p,3))
 geo.setAttribute('color',new T.Float32BufferAttribute(rgb,3))
 geo.setIndex(idx);geo.computeVertexNormals()
 return geo
}
