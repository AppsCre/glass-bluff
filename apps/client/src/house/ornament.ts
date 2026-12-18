import * as T from 'three'
import packed from './lustre.json'
import atlas from './collection.webp?inline'
const {sin,cos,PI}=Math
export const paintings=new T.TextureLoader().load(atlas)
paintings.colorSpace=T.SRGBColorSpace;paintings.anisotropy=4
export const panels=Array.from({length:6},(_,i)=>{
 const g=new T.PlaneGeometry()
 const uv=g.attributes.uv
 for(let k=0;k<4;k++)uv.setXY(k,(uv.getX(k)*.976+.012+i%3)/3,(uv.getY(k)*.976+.012+1-Math.floor(i/3))/2)
 return g
})
export const chandelier=packed.map(([v,f])=>{
 const p=new DataView(Uint8Array.from(atob(v),s=>s.charCodeAt(0)).buffer)
 const idx=new Uint16Array(Uint8Array.from(atob(f),s=>s.charCodeAt(0)).buffer)
 const res=[]
 for(let kind=0;kind<6;kind++){
  const g=new T.BufferGeometry(),points:number[]=[],indices:number[]=[],lookup=new Map<number,number>()
  for(const id of idx){
   if(p.getUint8(id*7+6)!==kind)continue
   let j=lookup.get(id)
   if(j===undefined){
    j=points.length/3;lookup.set(id,j)
    for(let k=0;k<6;k+=2)points.push(p.getInt16(id*7+k,true)/12000)
   }
   indices.push(j)
  }
  if(points.length){
   g.setAttribute('position',new T.Float32BufferAttribute(points,3));g.setIndex(indices)
   const geo=kind===4?g.toNonIndexed():g;geo.computeVertexNormals()
   res.push({geo,kind,color:[0xb47c38,0xffce72,0x563029,0xffedcd,0x95dfed,0xffe294][kind]})
  }
 }
 return res
})
export function silhouette(rows:number[][],n=16){
 return new T.LatheGeometry(rows.map(([r,h])=>new T.Vector2(r,h)),n)
}
export const spindle=silhouette([[.084,0],[.086,.075],[.061,.108],[.055,.235],[.105,.348],[.091,.43],[.044,.5],[.035,.63],[.046,.79],[.073,.84],[.049,.88],[.08,.92],[.08,1]],7)
export const urn=silhouette([[0,0],[.157,.012],[.152,.06],[.093,.084],[.064,.17],[.155,.2],[.188,.245],[.13,.28],[0,.29]])
export const shade=silhouette([[.02,0],[.078,.035],[.133,.133],[.146,.24],[.126,.343],[.079,.419],[.024,.45],[.001,.463]],16)
export const finial=silhouette([[.15,0],[.17,.03],[.165,.066],[.088,.08],[.074,.117],[.105,.145],[.065,.18],[.008,.285]])
export const trim=new T.TorusGeometry(1,.026,6,48)
export const medallion=new T.TorusGeometry(1,.087,6,16)
export const curtain=(()=>{
 const p=new T.PlaneGeometry(1,1,34,26),verts=p.attributes.position
 for(let i=0;i<verts.count;i++){
  const u=verts.getX(i)+.5,v=verts.getY(i)+.5
  const t=Math.abs(v-.332),hang=Math.pow(t,.87)
  const x=(u-.6)*(.32+1.5*hang)-.45*hang
  verts.setXYZ(i,x,3.8*v-.034*cos(29*u)*(1-v),(.06+hang*.225)*cos(31.4159*u)+.06*sin(7*v))
 }
 p.computeVertexNormals()
 return p
})()
export const swag=(()=>{
 const p=new T.PlaneGeometry(1,1,32,10),verts=p.attributes.position
 for(let j=0;j<verts.count;j++){
  const x=verts.getX(j),v=verts.getY(j)+.5
  const a=cos(PI*x)
  verts.setXYZ(j,x,-(1-v)*(.14+a*.47),a*(.15+.071*sin(v*20)))
 }
 p.computeVertexNormals();return p
})()
export const rosette=(()=>{
 const points=Array.from({length:41},(_,j)=>{const a=2*PI*j/40,r=1+.21*cos(8*a);return new T.Vector3(r*cos(a),r*sin(a),0)})
 return new T.TubeGeometry(new T.CatmullRomCurve3(points),32,.037,3,true)
})()
export const scroll=new T.TubeGeometry(new T.CatmullRomCurve3([[-.04,0],[-.05,-.19],[.065,-.28],[.159,-.19],[.11,-.065],[-.145,.122],[-.156,.255],[-.038,.267],[.027,.16]].map(([x,y])=>new T.Vector3(x,y,0))),12,.019,4,false)
export function arch(w:number){
 const p=new T.PlaneGeometry(1,1,48,1),verts=p.attributes.position
 for(let i=0;i<verts.count;i++){
  const x=verts.getX(i)*2
  verts.setXYZ(i,x*w,verts.getY(i)>.0?.93:.82*Math.sqrt(1-x*x),0)
 }
 p.computeVertexNormals();return p
}
export function arc(w:number){
 const pts=Array.from({length:37},(_,i)=>new T.Vector3(cos(i*PI/36)*w,.82*sin(i*PI/36),0))
 return new T.TubeGeometry(new T.CatmullRomCurve3(pts),42,.062,8,false)
}
