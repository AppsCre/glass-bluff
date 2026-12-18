// Floor-plan audit for Glass Bluff. Run with node design/measure.mjs from any directory.
// Reads the same small geometry functions used by the accompanying HTML diagram.
import {readFileSync} from 'node:fs'
import {runInNewContext} from 'node:vm'
import assert from 'node:assert/strict'
const html = readFileSync(new URL('Salon.html',import.meta.url),'utf8')
const code=html.split('<script id="layout">')[1].split('</script>')[0]
const {routes, free, cases}=runInNewContext(code+';({routes,free,cases})')
for(const c of cases) {
  const seen=routes(c.a,c.b)
  console.log(c.id,JSON.stringify(seen))
  assert.equal(Object.keys(seen).join(','),c.expect)
  assert.ok(free(c.a)&&free(c.b))
  if(c.choice) assert.ok(seen[c.choice])
}
let pts=[]
for(let y=.5;y<12;y++)for(let x=.5;x<20;x++)if(free([x,y]))pts.push([x,y])
const counts=[0,0,0,0],single={N:0,W:0,E:0},total={N:0,W:0,E:0}
let best=0,leaders=[],width=0,poses=[]
for(let i=0;i<pts.length;i++){
  const a=pts[i]
  let accessible=0, rays=[]
  for(let j=0;j<pts.length;j++){
    if(i===j)continue
    const b=pts[j],p=routes(a,b),q=routes(b,a)
    assert.equal(Object.keys(p).join(),Object.keys(q).join())
    const mirrors=Object.keys(p).filter(k=>k!=='D')
    if(i<j){
      counts[Number(!!p.D)+2*Number(!!mirrors.length)]++
      for(const k of mirrors)total[k]++
      if(!p.D&&mirrors.length===1)single[mirrors[0]]++
    }
    if(Object.keys(p).length) accessible++
    for(const [k,v] of Object.entries(p)){
      const [x,y]=k==='D'?b:v
      const angle=Math.atan2(y-a[1],x-a[0])*180/Math.PI
      rays.push([angle,j],[angle+360,j])
    }
  }
  if(accessible>best){best=accessible;leaders=[]}
  if(accessible===best)leaders.push(a)
  rays.sort((u,v)=>u[0]-v[0])
  // Sweep a closed 24-degree window over every direct or bank bearing. Count distinct targets.
  let peak=0
  for(let n=0;n<rays.length/2;n++){
    let seen=new Set()
    for(let t=n;t<rays.length&&rays[t][0]-rays[n][0]<=24+1e-9;t++)seen.add(rays[t][1])
    peak=Math.max(peak,seen.size)
  }
  if(peak>width){width=peak;poses=[]}
  if(peak===width)poses.push(a)
}
console.log({points:pts.length,counts,total,single,best,leaders,width,poses})
// Sample proposed continuous holds. These check visibility and the stated fixed bearing only.
for(let i=0;i<=30;i++){
  const a=[5.5,7.5],b=[11-i/15,10]
  assert.ok(routes(a,b).D)
  assert.ok(Math.abs(Math.atan2(2.5,b[0]-5.5)-Math.atan2(2.5,4.5))<12*Math.PI/180)
  const north=routes(a,[14.5,7.5+Math.max(0,6-i)/15]).N
  assert.ok(north)
  assert.ok(Math.abs(Math.atan2(-7.5,north[0]-5.5)-Math.atan2(-7.5,4.5))<12*Math.PI/180)
}
const step=Array.from({length:16},(_,i)=>i).find(i=>!routes([5.5+i/15,7.5],[14.5,7.5]).N)
assert.equal(step,8)
assert.ok(routes([14.5,7.5],[18.5,6.25]).E)
assert.equal(routes([7,1],[7,3]).N,undefined) // end cap
assert.equal(routes([6,4],[14,4]).D,undefined) // grazing
assert.equal(routes([5.5,7.5],[6.5,7.5]).D,true)
console.log('Direct crossing, early north read, break at step 8, east return, cap and grazing checks passed.')
