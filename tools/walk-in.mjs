// Drive ground-floor test clients through real doorways using ordinary inputs.
import {solids} from '../packages/manor/plan.ts'
const cells=[],index=(x,z)=>x*1000+z
for(let i=-46;i<=46;i++)for(let j=-40;j<=40;j++){
 const x=i*.5,z=j*.5
 if(Math.abs(x)<2.7&&z>=-5.4&&z<3.45)continue
 if(solids.some(b=>b.y<1.74&&b.y+b.h>.25&&Math.hypot(Math.max(0,Math.abs(x-b.x)-b.w/2),Math.max(0,Math.abs(z-b.z)-b.d/2))<.49))continue
 cells.push({x,z,id:index(i,j)})
}
const graph=new Map(cells.map(c=>[c.id,c]))
for(const c of cells)c.next=[1,-1,1000,-1000].map(k=>graph.get(c.id+k)).filter(Boolean)
const slots=[[0,15.7],[2.2,10],[-2.1,10],[.2,9],[-.9,8.8],[1.3,8.55],[-2.3,8.55],[.43,11.8],[-1,11.65],[3.4,11.5],[1.85,12.6],[-3.45,11.4],[-2,12.5],[.3,10.5],[-.95,10.25],[3.45,9.97],[-3.5,9.95]]
export function walk(p,others,tick){
 const dest=slots[p.id-1]
 if(!dest||p.y>.1)return
 const distance=(x,z)=>Math.hypot(x-p.x,z-p.z)
 const len=distance(...dest)
 if(len<.35)return
 const nearby=others.filter(a=>a.y===0&&a.id!==p.id)
 const free=c=>!nearby.some(a=>(c.x-a.x)**2+(c.z-a.z)**2<.96**2)
 let from,goal,d=Infinity,e=Infinity
 for(const c of cells){
  const r=distance(c.x,c.z),t=Math.hypot(c.x-dest[0],c.z-dest[1])
  if(r<d){from=c;d=r}
  if(t<e&&free(c)){goal=c;e=t}
 }
 const queue=[goal],seen=new Map([[goal,null]])
 for(let j=0;j<queue.length;j++){
  const c=queue[j]
  if(c===from)break
  for(const n of c.next)if(!seen.has(n)&&(n===from||free(n))){seen.set(n,c);queue.push(n)}
 }
 let hop=seen.get(from)
 if(!hop&&len>.8)return
 const next=seen.get(hop)
 if(next&&distance(next.x,next.z)<1.05)hop=next
 const dx=(hop?.x??dest[0])-p.x,dz=(hop?.z??dest[1])-p.z
 return [tick,Math.min(1,len*1.5),0,Math.atan2(dx,-dz),true,false,0]
}
