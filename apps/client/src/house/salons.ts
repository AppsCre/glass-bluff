import * as T from 'three'
import {center,fittings,pieces,roomId} from '../../../../packages/manor/plan'
import {random} from '../materials'
import {finial,spindle,rosette,swag,urn,curtain} from './ornament'
import type {Kit} from './kit'
const {PI,cos,sin}=Math,tau=PI*2,S=[-1,1]
const gold=0xffce72,brass=0xb47c38,mahogany=0x482830,walnut=0x793f31,dark=0x281923,cream=0xf4dda9
const marble=0xe4cba6,blue=0x264982,green=0x12605b,red=0x82182b,rose=0xbd5167
const cone=new T.ConeGeometry(1,1,18),disc=new T.CylinderGeometry(1,1,1,40),sphere=new T.SphereGeometry(1,16,10)
const leaf=new T.OctahedronGeometry(1)
const pages=[green,0x4a2943,red,0x466580,0xc66d36,0x5c782f,0x873632,0x433139]
function books(k:Kit,x:number,y:number,z:number,n:number){
 for(let i=0;i<n;i++){
  const a=.23*sin(i*6.9+x)
  k.box(x,y+.046+i*.1,z,.51,.081,.36,pages[(i*5+n)%8],a)
  k.box(x,y+.048+i*.1,z,.495,.05,.362,cream,a)
 }
}
const pleats=(()=>{
 // A fully open shade. Narrow ridges alternate lit silk and pleat shadow.
 const g=new T.CylinderGeometry(.118,.242,.279,96,12,true),p=g.attributes.position
 const brightness=[]
 for(let i=0;i<p.count;i++){
  const a=i%97*PI/48,t=T.MathUtils.clamp((p.getY(i)+.1395)/.279,0,1)
  const radius=.242-.124*t-.033*sin(t*PI)+(i%97%2?.007:-.007)
  p.setXYZ(i,sin(a)*radius,p.getY(i)-.011*cos(12*a)*(1-t)**4,cos(a)*radius)
  brightness.push((i%97%2?.81:1.14)*(.15+.32*sin(PI*t)**.8))
 }
 g.setAttribute('shade',new T.Float32BufferAttribute(brightness,1))
 g.computeVertexNormals()
 return g
})()
const turned=(profile:number[][])=>new T.LatheGeometry(profile.map(([r,h])=>new T.Vector2(r,h)),32)
const pedestal=turned([[0,0],[.151,0],[.153,.016],[.14,.025],[.134,.037],[.116,.046],[.114,.054],[.09,.067],[.078,.086],[0,.086]])
const ceramic=turned([[.061,.079],[.063,.098],[.088,.126],[.097,.168],[.098,.198],[.093,.218],[.074,.246],[.048,.265],[.035,.295],[.036,.313],[.047,.322],[.048,.331],[0,.333]])
const greenGlass=new T.CylinderGeometry(.139,.139,.49,32,1,true,-1.84,3.68)
function lamp(k:Kit,x:number,y:number,z:number,c:number,bank=false){
 const {cyl,ball,glow,light,put,ring,rod}=k
 put(pedestal,x,y,z,1,1,1,brass)
 cyl(x,y+.048,z,.118,.009,gold)
 cyl(x,y+.297,z,.018,.455,brass)
 if(bank){
  for(const s of S){
   const X=x+s*.259
   rod([x,y+.27,z],[X,y+.346,z],.016,brass)
   rod([X,y+.346,z],[X,y+.556,z],.013,gold)
   ball(X,y+.555,z,.03,.034,.034,brass)
   ball(X-s*.016,y+.538,z,.012,.124,.14,green)
   rod([x-.248,y+.5,z+s*.133],[x+.248,y+.5,z+s*.133],.008,brass)
  }
  put(greenGlass,x,y+.539,z,1,1,1,0x175335,0,0,PI/2)
  put(greenGlass,x,y+.539,z,.941,.97,.941,0x338856,0,0,PI/2,k.lit)
  ball(x,y+.505,z,.214,.061,.054,cream)
 }else{
  put(ceramic,x,y,z,1,1,1,0xe9d7ae)
  for(const h of [.095,.279,.326])cyl(x,y+h,z,h<.2?.069:.048,.011,brass)
  for(let j=0;j<10;j++){
   const a=j*PI/5
   put(leaf,x+.096*sin(a),y+.183,z+.096*cos(a),.02,.055,.007,c,a)
   ball(x+.099*sin(a),y+.18,z+.099*cos(a),.008,.01,.008,brass)
  }
  put(pleats,x,y+.541,z,1,1,1,0xffcb8c,0,0,0,k.lit)
  ring(x,y+.68,z,.125,.125,brass,0,PI/2)
  ring(x,y+.407,z,.238,.238,brass,0,PI/2)
  for(let j=0;j<48;j++){
   const a=j*PI/24,X=x+.236*sin(a),Z=z+.236*cos(a),drop=.037+.014*cos(a*12)
   cyl(X,y+.404-drop*.5,Z,.005,drop,0xd2aa6e)
   ball(X,y+.404-drop,Z,.007,.009,.007,gold)
  }
  cyl(x,y+.67,z,.014,.064,brass)
  ball(x,y+.707,z,.028,.037,.028,gold)
 }
 glow(x,y+.518,z,.069,0xffdc98)
 for(let i=0;i<13;i++)ball(x+.079,y+.468-i*.014,z+.023,.006,.007,.006,brass)
 ball(x+.079,y+.28,z+.023,.016,.028,.016,c)
 light(x,y+.49,z,1.96)
}
function tea(k:Kit,x:number,y:number,z:number){
 const {cyl,ring,ball,rod}=k
 ball(x,y+.184,z,.215,.177,.2,cream)
 cyl(x,y+.35,z,.127,.032,brass)
 ball(x,y+.392,z,.045,.047,.045,gold)
 ring(x-.21,y+.211,z,.101,.117,gold)
 rod([x+.136,y+.134,z],[x+.29,y+.26,z],.055,cream)
 rod([x+.29,y+.26,z],[x+.35,y+.33,z],.04,cream)
 for(const s of S){
  const X=x+s*.11,Z=z+s*.52
  cyl(X,y+.019,Z,.185,.032,cream)
  cyl(X,y+.038,Z,.191,.009,gold)
  cyl(X,y+.102,Z,.109,.126,cream)
  cyl(X,y+.168,Z,.094,.006,0x50261d)
  ring(X+.105,y+.111,Z,.052,.05,brass)
 }
}
function observatory(k:Kit,x:number,z:number,type:string){
 const {cyl,ball,ring,rod,glow,put}=k
 const moon=type==='orrery',r=moon?.87:.601,y=moon?1.59:1.45
 for(const s of S)for(const t of S)put(spindle,x+s*.352,.035,z+t*.352,.85,.85,.85,walnut)
 for(const [h,w,c] of [[.09,.625,mahogany],[.17,.61,brass],[.82,.66,mahogany],[.891,.678,gold],[.934,.656,dark]])cyl(x,h,z,w,.072,c)
 cyl(x,1.17,z,.055,.54,brass)
 if(type!=='armillary'){
  const d=moon?.278:.521
  put(sphere,x,y,z,d,d,d,moon?0xffc475:0x167276,0,0,0,moon?k.lit:k.decor)
  if(!moon)for(let i=0;i<18;i++){
   const a=i*2.4,b=sin(i*3.4)*1.18
   ball(x+.51*sin(a)*cos(b),y+.51*sin(b),z+.51*cos(a)*cos(b),.09,.121,.085,0xb59953)
  }
 }else glow(x,y,z,.116,0xffc36d)
 k.moving([x,y,z],()=>{
 ring(x,y,z,r,r,gold)
 for(let i=0;i<5;i++){
  const a=i*1.256
  ring(x,y,z,r*.94,r*.94,brass,a,moon?.41+i*.25:.2*i)
  if(moon){
   const X=x+cos(a)*r,Z=z+sin(a)*r,Y=y+.46*sin(a*2)
   rod([x,y,z],[X,Y,Z],.018,gold)
   ball(X,Y,Z,.112,.112,.112,[0x95dfed,red,blue,cream,green][i])
   ring(X,Y,Z,.165,.146,gold,a,1.11)
  }
 }
 },(pivot,t)=>pivot.rotation.y=t*(moon?.217:.092))
 if(moon)k.light(x,2.21,z,4.6)
}
function salon(k:Kit,x:number,z:number,kind:string){
 const {box,cyl,ring,rod,ball,put,light}=k
 if(kind==='cases'){
  for(let j=0;j<2;j++){
   const w=1.64-j*.44,X=x+j*.133,y=.274+j*.474,d=.96-j*.18,c=j?0x804329:0x245452
   box(X,y,z,w,.434,d,c)
   box(X,y+.101,z,w+.014,.021,d+.018,brass)
   for(const s of S){
    box(X+s*w*.32,y,z,.077,.451,d+.02,walnut)
    box(X+s*w*.32,y+.023,z-d*.5-.02,.118,.124,.033,gold)
    for(const t of S)for(const u of S)box(X+s*(w/2-.046),y+t*.181,z+u*(d/2-.041),.117,.092,.111,brass)
   }
   box(X,y-.044,z-d*.5-.044,.34,.05,.089,dark)
  }
  cyl(x-.116,1.021,z,.375,.054,cream);cyl(x-.116,1.107,z,.229,.147,cream);cyl(x-.116,1.068,z,.235,.05,red)
 }else if(kind==='tea'){
  box(x,.66,z,.99,.12,1.91,walnut)
  box(x,.713,z,1,.023,1.935,gold)
  for(const s of S)for(const t of S)put(spindle,x+s*.38,0,z+t*.78,.66,.66,.66,mahogany)
  tea(k,x,.729,z)
 }else if(kind==='clock'){
  for(const [y,w,h,c] of [[.16,1.12,.32,walnut],[1.19,.83,1.84,mahogany],[2.21,1.03,.22,walnut],[2.68,1.07,.91,mahogany],[3.162,1.17,.099,gold]])box(x,y,z,w,h,.73+.058*w,c)
  box(x,1.242,z-.403,.51,1.556,.052,dark)
  for(const s of S)put(spindle,x+s*.362,.324,z-.406,.84,1.8,.84,brass)
  k.moving([x,2.09,z-.454],()=>{
  rod([x,2.09,z-.454],[x+.125,.86,z-.454],.022,gold)
  ball(x+.125,.825,z-.46,.148,.155,.042,brass)
  },(pivot,t)=>pivot.rotation.z=.108*cos(t*PI)-.102)
  cyl(x,2.679,z-.42,.423,.053,cream,0,PI/2)
  ring(x,2.679,z-.464,.428,.428,gold)
  for(let i=0;i<12;i++)box(x+.345*sin(i*PI/6),2.679+.345*cos(i*PI/6),z-.462,.022,.081,.021,dark,0,0,-i*PI/6)
  for(const a of [-.943,.94])rod([x,2.679,z-.48],[x+.26*sin(a),2.679+.26*cos(a),z-.48],.022,dark)
  for(const s of [-1,0,1])put(finial,x+s*.473,3.18,z,.73,s?.69:1.33,.73,brass)
 }else if(kind==='organ'){
  box(x,2.032,z-.28,4.7,4.04,.27,mahogany)
  for(let j=-12;j<=12;j++){
   const h=1.43+1.16*(.5+.5*cos(j*PI/6)),X=x+j*.174
   cyl(X,1.19+h/2,z+.037,.076,h,j%2?0xc6b190:brass)
   for(const y of [1.29,1.42,1.14+h])cyl(X,y,z+.037,.084,.052,gold)
   box(X,1.548,z+.11,.086,.041,.012,dark)
  }
  box(x,.611,z,4.63,1.21,.88,walnut)
  for(const s of S)for(const i of [0,1])put(spindle,x+s*(2.26-1.37*i),1.16,z+.22,1.05,2.92,1.05,walnut)
  for(let i=0;i<5;i++)put(rosette,x+(i-2)*.88,.61,z+.46,.318,.32,.56,gold)
  for(const y of [1.19,4.092])box(x,y,z,4.79,.11,.94,brass)
 }else if(kind==='hearth'){
  box(x-.183,2.15,z,.623,4.26,4.18,0x785340)
  box(x+.18,1.054,z,.11,1.91,2.865,dark)
  for(const s of S){
   box(x+.18,1.006,z+s*1.76,.63,1.988,.572,marble)
   for(const h of [.19,1.908])box(x+.18,h,z+s*1.76,.71,.185,.713,brass)
   put(urn,x+.233,2.25,z+s*1.69,1.4,1.68,1.4,green)
  }
  for(const [y,d,c] of [[.083,4.53,marble],[1.996,4.24,marble],[2.12,4.49,brass],[2.21,4.51,cream]])box(x+.029,y,z,.93+.034*y,.14,d,c)
  for(const phase of [0,1])k.moving([x,.194,z],()=>{
   for(let i=-6+phase;i<=6;i+=2){
    const Z=z+i*.181
    put(cone,x+.313,.525,Z,.147,.565+.4*cos(i*2.3),.153,0xff6819,0,0,.09,k.lit)
   }
  },(pivot,t)=>pivot.scale.y=1+.128*sin(8*t+phase*PI)+.098*sin(11.1*t+phase))
  for(let i=-6;i<=6;i++){
   const Z=z+i*.181
   rod([x+.458,.169,Z],[x+.458,.493,Z],.024,brass)
  }
  for(const y of [.26,.43])box(x+.46,y,z,.051,.038,2.51,brass)
  put(rosette,x+.183,3.16,z,.684,.697,.65,gold,PI/2)
  light(x+.62,.68,z,6.8)
 }else if(kind==='nook'){
  box(x-.27,2,z,.49,4,4.88,green)
  box(x,.452,z,1.15,.87,4.91,walnut)
  for(let i=-2;i<=2;i++){
   box(x+.056,.93,z+i*.93,1.008,.204,.908,cream)
   ball(x+.038,1.26,z+i*.93,.22,.44,.44,i%2?green:red)
  }
  for(const s of S)box(x,2.006,z+s*2.36,1.11,3.997,.14,brass)
  for(let i=-2;i<=2;i++)put(swag,x+.37,3.99,z+i*.925,.96,1,.83,green,PI/2)
  light(x+.558,2.63,z,4)
 }
}

function stacks(k:Kit,x:number,z:number,side:boolean,cabinet:boolean){
 const {box,cyl,put,rod}=k,r=random(713),n=side?3:cabinet?2:4,w=side?1.74:cabinet?1.768:1.771
 const panel=(a:number,y:number,d:number,W:number,h:number,D:number,c:number)=>box(x+(side?d:a),y,z+(side?-a:d),W,h,D,c,side?PI/2:0)
 panel(0,cabinet?1.8:2,-.304,n*w,cabinet?3.6:3.99,.181,mahogany)
 if(!side&&!cabinet){
  // Reading lights along the picture rail and a celestial dial on the pier.
  for(const X of [1.033,5.887]){
   rod([X,3.72,z+.391],[X,3.47,z+.84],.029,brass)
   box(X,3.416,z+.83,.923,.086,.213,brass)
   k.glow(X,3.343,z+.83,.076,0xffd28c)
   k.light(X,3.191,z+.918,2.72)
  }
  for(const r of [.878,.91,1.12])k.ring(-1.766,2.576,-6.677,r,r,brass)
  for(let j=0;j<16;j++){
   const a=j*PI/8
   k.rod([-1.766,2.576,-6.671],[-1.766+.808*sin(a),2.576+.808*cos(a),-6.671],j%2?.012:.022,brass)
   k.ball(-1.766+.998*sin(a),2.576+.998*cos(a),-6.678,.044,.044,.044,gold)
  }
 }
 for(let j=0;j<=n;j++){
  const a=(j-n*.5)*w
  panel(a,cabinet?1.82:2.05,0,.132,cabinet?3.6:3.99,.721,walnut)
  panel(a,cabinet?1.82:2.05,.37,.041,cabinet?3.6:3.99,.033,brass)
 }
 for(let j=0;j<(cabinet?7:8);j++){
  const y=.185+j*.48
  panel(0,y,0,n*w,.074,.81,walnut)
  panel(0,y-.018,.417,n*w,.018,.027,brass)
  for(let i=0;i<n;i++){
   const a=w*(i-(n-1)/2)
   if(cabinet){
    panel(a,y+.238,.243,w-.175,.41,.213,walnut)
    panel(a,y+.238,.362,.419,.148,.026,brass)
    panel(a,y+.243,.385,.296,.087,.023,cream)
    continue
   }
   for(let b=0;b<11;b++){
    const h=.279+r()*.143,at=a+(b-5)*(w-.185)/11,d=.247+r()*.058
    panel(at,y+.039+h/2,.038,.133,h,d*1.92,pages[Math.floor(r()*8)])
    if(j<7){
     panel(at,y+.11,d+.043,.128,.021,.019,brass)
     panel(at,y+h-.031,d+.043,.128,.038,.021,0xcca865)
    }
   }
  }
 }
 const cap=cabinet?3.62:4.109
 panel(0,cap,0,n*w+.081,.177,.84,mahogany)
 if(cabinet)return
 for(let i=0;i<n;i++){
  const a=w*(i-(n-1)/2)
  put(rosette,x+(side?.411:a),3.899,z+(side?-a:.41),.153,.161,.42,gold,side?PI/2:0)
 }
}
function tropics(k:Kit,x:number,z:number,basin:boolean){
 const {ball,cyl,put,rod,ring,light}=k
 if(basin){
  for(const [r,y,h,c] of [[1.08,.125,.25,green],[1.06,.271,.061,brass],[.959,.353,.154,marble],[1.066,.48,.13,marble],[.983,.554,.02,0x27989c],[.232,.792,.46,marble],[.42,1.023,.092,gold],[.446,1.086,.042,cream]]){
   put(disc,x,y,z,r,h,r,c)
  }
  put(finial,x,1.102,z,1.18,1.11,1.18,brass)
  for(let j=0;j<10;j++){
   const a=j*PI/5,path=Array.from({length:6},(_,i)=>{
    const u=i/5,r=.389+.385*u
    return new T.Vector3(r*cos(a),1.115+.345*u-.922*u*u,r*sin(a))
   })
   put(new T.TubeGeometry(new T.CatmullRomCurve3(path),10,.014,4,false),x,0,z,1,1,1,0x94e0ea)
   ring(x+.76*cos(a),.573,z+.76*sin(a),.103,.103,0x8cddcf,0,PI/2)
  }
  k.moving([x,.577,z],()=>{
   for(let j=0;j<10;j++){
    const a=j*PI/5
    ring(x+.76*cos(a),.578,z+.76*sin(a),.076,.076,0x95dfed,0,PI/2)
   }
  },(pivot,t)=>pivot.scale.x=pivot.scale.z=1+.047*sin(t*4.1))
  light(x,1.49,z,-3.4)
  return
 }
 const r=random(Math.round(x*991+z*231))
 const h=2.294+r()*.31
 put(urn,x,0,z,2.61,2.91,2.61,0xba603a)
 cyl(x,.783,z,.429,.089,brass)
 cyl(x,.834,z,.382,.023,dark)
 for(let j=0;j<12;j++)cyl(x,.909+j*(h-.8)/12,z,.128-j*.004,(h-.8)/12+.014,j%2?walnut:0x80532c)
 for(let j=0;j<22;j++){
  const a=j*2.4+r()*.42,L=.63+r()*.61,up=.66+r()*.76-j*.027,droop=.33+j*.032
  const geo=new T.PlaneGeometry(1,1,4,12),p=geo.attributes.position
  for(let n=0;n<p.count;n++){
   const t=p.getY(n)+.5,u=p.getX(n),w=Math.pow(Math.max(0,sin(t*PI)),.68)*(.63+.069*cos(t*32))
   p.setXYZ(n,L*t,h+up*t-droop*t*t+.086*Math.abs(u*2)*w,w*u)
  }
  geo.computeVertexNormals()
  put(geo,x,0,z,1,1,1,[0x519951,0x318158,0x247a49,0x7fb144][j%4],a,0,0,k.decor)
 }
 for(let j=0;j<9;j++){
  const a=j*2.395,X=x+.27*cos(a),Z=z+.27*sin(a)
  rod([x,h,Z],[X,h-.17,Z],.021,green)
  ball(X,h-.179,Z,.091,.102,.091,0xe88c24)
 }
}
export const fabrics=[green,green,0xbc8239,red,red,0x77324c,green,red,0x554338,blue,0x70427c,0xbca177,0x485b38,red,rose,green,red,0x14717a]
export function furnish(id:number,k:Kit){
 const {box,put,light,rod,ball,ring,cyl}=k,o=center(id)
 const c=fabrics[id],r=random(id+40)
 for(const v of fittings)if(v.room===id){
  const {kind}=v,x=v.x-o.x,z=v.z-o.z
  switch(kind){
   case 'stacks':case 'folio':case 'files':stacks(k,x,z,kind==='folio',kind==='files');break
   case 'ladder':
    for(const s of S){
     rod([x+s*.354,.051,z+.48],[x+s*.354,3.504,z-.527],.057,walnut)
     cyl(x+s*.347,.089,z+.463,.086,.077,brass,0,0,PI/2)
    }
    for(let j=0;j<11;j++)box(x,.209+j*.295,z+.436-j*.086,.706,.053,.11,brass)
    rod([.32,3.493,z-.52],[7.059,3.493,z-.52],.041,brass)
    break
   case 'armillary':case 'orrery':case 'globe':observatory(k,x,z,kind);break
   case 'palm':case 'basin':tropics(k,x,z,kind==='basin');break
   case 'nightstand':
    box(x,.531,z,.754,.804,.71,dark)
    for(const h of [.143,.908,.944])box(x,h,z,.81,.046,.766,h===.908?brass:walnut)
    box(x,.986,z,.852,.073,.827,0x62402e)
    for(const s of S){
     for(const t of S)put(spindle,x+s*.321,0,z+t*.283,.668,.178,.668,walnut)
     box(x+s*.371,.537,z+.328,.047,.765,.08,walnut)
     cyl(x+s*.371,.537,z+.37,.009,.744,brass)
    }
    for(const y of [.282,.528,.773]){
     box(x,y,z+.354,.678,.231,.048,walnut)
     box(x,y,z+.38,.615,.177,.014,brass)
     box(x,y,z+.389,.599,.164,.013,0x673422)
     for(const s of S){
      ball(x+s*.167,y+.02,z+.401,.046,.038,.008,gold)
      ball(x+s*.167,y+.024,z+.422,.016,.016,.021,brass)
      ring(x+s*.167,y-.009,z+.44,.04,.041,gold)
     }
    }
    lamp(k,x,1.023,z,c)
    break
   case 'column':
    for(const [y,w,h,col] of [[.38,.65,.76,cream],[.79,.69,.09,brass],[3.29,.614,.12,gold],[3.48,.667,.27,marble],[3.96,.52,.74,cream]])box(x,y,z,w,h,w,col)
    cyl(x,2.02,z,.237,2.46,marble)
    for(let j=0;j<12;j++)cyl(x+.236*cos(PI*j/6),2.04,z+.236*sin(PI*j/6),.024,2.346,cream)
    for(const y of [.88,1.01,3.132,3.19])cyl(x,y,z,.289,.068,brass)
    break
   default:salon(k,x,z,kind)
  }
 }
 for(const p of pieces)if(roomId(p.x,p.y,p.z)===id){
  const x=p.x-o.x,z=p.z-o.z
  if(p.kind==='bed'&&id===9){
   ring(x,3.19,-6.52,.796,.796,gold)
   ball(x,3.19,-6.556,.549,.549,.083,0x95dfed)
   ball(x+.161,3.27,-6.483,.472,.472,.077,0x152642)
   for(let j=0;j<24;j++){
    const a=j*PI/12
    rod([x+.839*sin(a),3.19+.839*cos(a),-6.523],[x+.955*sin(a),3.19+.955*cos(a),-6.523],.015,brass)
   }
   light(x,3.12,-5.894,-4.2)
  }
  if(p.kind==='desk'&&id!==11){
   const a=p.turn*PI/2
   books(k,x+.854*cos(a)+.248*sin(a),.94,z-.854*sin(a)+.248*cos(a),id===8?4:2)
   lamp(k,x-.52*cos(a)-.312*sin(a),.954,z+.52*sin(a)-.312*cos(a),green,true)
  }
  if(p.kind==='bookcase'&&id!==0)books(k,x,3.603,z,2)
  if(p.kind==='bed'){
   if(id===9){
    // A suspended brass mobile over the bolster.
    rod([x-1.52,3.16,z+1.929],[x+1.52,3.16,z+1.929],.022,brass)
    for(const s of S)rod([x+s*1.39,3.16,z+1.929],[x+s*1.39,4.613,z+1.929],.018,gold)
    for(let j=0;j<9;j++){
     const X=x+(j-4)*.36,Y=2.76-.24*cos(j*PI/2)
     rod([X,3.16,z+1.929],[X,Y,z+1.929],.009,gold)
     put(new T.OctahedronGeometry(.081),X,Y,z+1.929,1,1.33,1,j%2?0x95dfed:gold)
    }
   }
   if(id===14){
    for(let j=0;j<53;j++){
     const X=x+(j-26)*.063,Y=3.182-.205*Math.abs(sin(j*PI/17.34)),Z=z+1.954
     ball(X,Y,Z,.081,.076,.066,0x256039)
     if(j%2===0)for(let t=0;t<6;t++)ball(X+.052*sin(t),Y+.054*cos(t),Z+.044+r()*.021,.048,.052,.038,j%4?rose:cream)
    }
   }
   if(id===15){
    books(k,x-.82,.846,z+.311,2)
    // Brass sailing ship above the travelling bed.
    box(x,3.045,-6.69,2.846,1.426,.118,walnut)
    box(x,3.045,-6.601,2.72,1.326,.076,brass)
    box(x,3.045,-6.559,2.647,1.257,.037,0x163d4b)
    const hull=new T.Shape()
    hull.moveTo(-.973,-.199);hull.lineTo(-.623,-.469);hull.lineTo(.678,-.469);hull.lineTo(.972,-.199)
    put(new T.ExtrudeGeometry(hull,{depth:.04,bevelEnabled:false}),x,3.045,-6.521,1,1,1,walnut)
    for(let j=-1;j<=1;j++){
     const X=x+j*.454,t=.534-.107*Math.abs(j)
     box(X,3.164,-6.474,.028,.883,.028,gold)
     const sail=new T.Shape()
     sail.moveTo(.025,-.136);sail.lineTo(.025,t)
     sail.quadraticCurveTo(.274,.133,.348,-.117)
     put(new T.ShapeGeometry(sail),X,3.045,-6.425,1,1,1,j?cream:gold)
    }
    light(x,3.064,-5.85,3.7)
   }
  }
 }
 // The main staircase carries a pair of swallowtail pennants, clear of the path.
 if(id===13)for(const s of S){
  const x=s*4.04
  rod([x-.723,1.19,5.165],[x+.723,1.19,5.165],.054,gold)
  for(let i=-9;i<=9;i++){
   const h=2.87+.43*Math.abs(i/9)
   box(x+i*.062,1.149-h/2,5.134+.032*cos(i*1.3),.063,h,.067,Math.abs(i)===8?gold:red)
  }
  put(rosette,x,-.489,5.223,.396,.413,.39,gold)
  put(new T.OctahedronGeometry(1),x,-.489,5.229,.171,.353,.067,brass)
 }
 if(id===12){
  // Cushioned alcove with a pleated hanging shade.
  for(const s of S)for(let j=0;j<7;j++){
   box(-7.142,2.38,s*(1.58+.113*j),.106,2.818,.113,j%2?0xb7613e:0xe7a456)
  }
  rod([-6.986,4,0],[-6.986,3.095,0],.025,brass)
  put(new T.CylinderGeometry(.217,.433,.38,14,1,true),-6.986,2.92,0,1,1,1,cream)
  k.glow(-6.976,2.69,0,.119,0xffbb54)
  ring(-6.98,2.736,0,.44,.44,brass,0,PI/2)
 }
 if(id===1){
  // Training vines follow the glasshouse ribs, with pendulous racemes.
  for(const s of S)for(const z of [-4.98,-1.66,1.66,4.98]){
   const x=s*(3.95+r())
   for(let j=0;j<8;j++){
    const X=x+(j-4)*.223,Y=4.216-.038*(j%3),length=.48+r()*.866
    rod([X,Y+.246,z],[X,Y-length,z],.014,green)
    for(let i=0;i<9;i++){
     const y=Y-length*i/9
     put(leaf,X+.074*(i%2?1:-1),y,z+.02*sin(i),.122,.071,.047,[0x5f9a42,0x2e7439,0x94a645][i%3],i*.43,0,i%2?-.65:.65,k.decor)
    }
    if(j%2)for(let i=0;i<5;i++)ball(X,Y-length-.051*i,z,.094-i*.014,.074,.068,i%2?0xb080cb:0xd7a1c6)
   }
  }
 }
 if(id===16){
  for(const s of S){
   for(const x of [1.48,4.76])put(swag,s*x,4.21,6.14,3.391,1.36,.89,red,PI)
   put(curtain,s*6.129,.21,6.403,1.49,1.04,.87,red,PI)
   light(s*4.64,3.48,.37,7.4)
  }
 }
 if(id===10){
  for(let j=-4;j<=4;j++){
   const x=j*.55,y=3.426+.59*cos(j*.719)
   ring(x,y,-6.493,.181,.181,gold)
   ball(x,y,-6.49,.148,.148,.092,0x95dfed)
   if(j)ball(x-j*.031,y,-6.419,.138,.143,.061,0x291833)
  }
 }
 if(id===7||id===4)for(const s of S){
  const X=id===7?4.271:3.41,Z=id===7?3.491:3.19
  light(s*X,2.49,Z,2.54)
 }
}

