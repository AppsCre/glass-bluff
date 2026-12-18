import * as T from 'three'
import {estate} from '../apps/client/src/house/architecture'
import {pieces,fittings,solids,roomId} from '../packages/manor/plan'
const placements=[...pieces,...fittings]
const touches=(p:T.Vector3,b:{x:number,y:number,z:number,w:number,d:number,h:number},pad:number)=>
 p.y>=b.y-pad&&p.y<=b.y+b.h+pad&&Math.abs(p.x-b.x)<=b.w/2+pad&&Math.abs(p.z-b.z)<=b.d/2+pad
const v=new T.Vector3(),badFixtures=new Set<string>(),found=new Set<object>(),outside=new Set<string>()
const report={bad:0,meshes:0,rectangles:0,probes:0,vertices:0,missing:[] as string[],planes:[] as string[],outside:[] as string[]}
function requireTest(ok:boolean){if(!ok)throw Error('survey fixture failure')}
const sample={x:0,y:0,z:0,w:.5,d:.5,h:2}
requireTest(!touches(v.set(1.5,1,0),sample,.1)&&touches(v.set(.23,1,0),sample,0))
const world=new T.Scene()
const {groups}=estate(world)
world.updateMatrixWorld()
for(const [i,g] of groups.entries()){
 const fixtures=placements.filter(p=>roomId(p.x,p.y,p.z)===i)
 const local=solids.filter(b=>Math.abs(g.position.x-b.x)<9+b.w/2&&Math.abs(g.position.z-b.z)<8+b.d/2)
 const rects=new Map<string,number[][]>()
 function face(key:string,r:number[]){
  const arr=rects.get(key)||[]
  for(const other of arr){
   const area=Math.max(0,Math.min(other[2],r[2])-Math.max(other[0],r[0]))*Math.max(0,Math.min(other[3],r[3])-Math.max(other[1],r[1]))
   if(area>.024&&other[4]!==r[4])badFixtures.add(g.name+' '+key+' '+r.slice(0,4).map(x=>x.toFixed(2)).join(','))
  }
  arr.push(r);rects.set(key,arr)
 }
 face('defect',[0,0,1,1,1]);face('defect',[.2,.2,1,1,2])
 requireTest(badFixtures.delete(g.name+' defect 0.20,0.20,1.00,1.00'))
 g.traverse(o=>{
  if(!(o instanceof T.Mesh))return
  report.meshes++
  const geo=o.geometry,idx=geo.index,{position:p,color:c,normal:n}=geo.attributes
  report.vertices+=p.count
  for(let j=0;j<p.count;j++){
   v.fromBufferAttribute(p,j).applyMatrix4(o.matrixWorld)
   if(!Number.isFinite(v.x+v.y+v.z))report.bad++
   const h=v.y-g.position.y
   if(h<.15||h>1.7)continue
   for(const b of fixtures)if(!found.has(b)&&touches(v,b,.025))found.add(b)
   // There is no floor at the centre of the double-height stairwell.
   if(i===13&&Math.abs(v.x)<5&&Math.abs(v.z)<5)continue
   if(h<.28||h>1.55||local.some(b=>b.y<g.position.y+1.74&&b.y+b.h>g.position.y+.25&&
     Math.abs(v.x-b.x)<=b.w/2+.19&&Math.abs(v.z-b.z)<=b.d/2+.19))continue
   outside.add([i,Math.round(v.x*2)/2,Math.round(v.z*2)/2].join(','))
  }
  // Only compare actual adjacent triangle pairs forming a flat rectangle
  // with a constant cardinal normal. Ignore same-tint joints.
  if(!idx||!c||!n)return
  for(let j=0;j<idx.count-5;j+=6){
   const a=idx.getX(j),b=idx.getX(j+1),d=idx.getX(j+2),f=idx.getX(j+4)
   if(b!==idx.getX(j+3)||d!==idx.getX(j+5))continue
   const norm=n.array,points=p.array
   const ax=Math.abs(norm[a*3])===1?0:Math.abs(norm[a*3+1])===1?1:Math.abs(norm[a*3+2])===1?2:-1
   if(ax<0)continue
   const u=(ax+1)%3,w=(ax+2)%3
   const delta=Math.abs((points[3*f+u]-points[3*a+u])*(points[3*f+w]-points[3*a+w]))
   if(delta<.024||points[3*a+ax]!==points[3*f+ax])continue
   const x=points[3*a+u],y=points[3*a+w],X=points[3*f+u],Y=points[3*f+w]
   report.rectangles++
   face('xyz'[ax]+Math.round(1e4*points[3*a+ax])+'/'+norm[3*a+ax],[Math.min(x,X),Math.min(y,Y),Math.max(x,X),Math.max(y,Y),c.getX(a)*1024+c.getY(a)])
  }
 })
 report.probes+=fixtures.length
 for(const b of fixtures)if(!found.has(b))report.missing.push(g.name+' '+b.kind)
}
report.planes=[...badFixtures];report.outside=[...outside]
Object.assign(window,{survey:report})
