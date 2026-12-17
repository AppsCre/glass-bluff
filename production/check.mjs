// Design checks only. node production/check.mjs [path/to/three.module.js]
import {readFileSync} from "node:fs"
import {pathToFileURL} from "node:url"
import {runInNewContext} from "node:vm"
import assert from "node:assert/strict"
const read = f => readFileSync(new URL(f,import.meta.url),"utf8")
const B=JSON.parse(read("baseline.json")), {room:r,duel:d,view:v,net:n}=B
const study=read("../design/Salon.html").split('<script id="layout">')[1].split('</script>')[0]
const {blocks,panes,cases,routes}=runInNewContext(study+';({blocks,panes,cases,routes})')
for(const [a,b] of [[blocks,Object.values(r.solids)],[panes,r.panes]])assert.equal(JSON.stringify(a),JSON.stringify(b))
assert.equal(JSON.stringify(r.starts),JSON.stringify([cases[0].a,cases[0].b]))
for(const {a,b,expect} of cases)assert.equal(Object.keys(routes(a,b)).join(','),expect)
const lab=read("Studio.html")
assert.deepEqual(JSON.parse(lab.split('<script id="base" type="application/json">')[1].split('</script>')[0]),B,'lab baseline drift')
// The planning lists use plain, unquoted fields. Quoted source manifests need a CSV parser later.
function rows(file){
  const [header,...lines]=read(file).trim().split(/\r?\n/).map(s=>s.split(','))
  return lines.map(fields=>{
    assert.equal(fields.length,header.length,file+' column count')
    assert.ok(fields.every(field=>field.length>0),file+' empty field')
    return Object.fromEntries(header.map((key,i)=>[key,fields[i]]))
  })
}
const assets=rows("assets.csv"),sound=rows("sound.csv")
const events = read("contracts.ts").split("export type EventName = ")[1].split("export type Cue")[0].match(/[a-z]+/g)
assert.deepEqual([...new Set(sound.map(x=>x.event))].sort(),events.sort(),'event family coverage')
assert.equal(new Set(assets.map(row=>row.id)).size,assets.length)
assert.equal(new Set(sound.map(row=>row.event+'-'+row.part)).size,sound.length)
const sum=(list,key)=>list.reduce((total,row)=>total+Number(row[key]),0)
const seconds=sound.reduce((s,row)=>s+row.takes*row.nominal_ms,0)/1000
const pcm=sound.reduce((s,row)=>s+row.takes*row.nominal_ms*(row.part==='air'||row.part==='drape'?2:1),0)*48*4/1048576
assert.ok(pcm<B.budget.audioPcmMiB)
assert.ok(sum(assets,'transfer_KiB')/1024+B.budget.audioMiB<B.budget.totalClientMiB)
assert.ok(sum(assets,'tri_cap_total')<B.budget.triangles)
console.log('Planning totals only', {assets:assets.length,KiB:sum(assets,'transfer_KiB'),triangles:sum(assets,'tri_cap_total'),parts:sound.length,takes:sum(sound,'takes'),seconds,pcmMiB:pcm.toFixed(2),eventFamilies:events.length})
assert.ok(r.carpet[0]>=0&&r.carpet[2]<=r.bounds[2]&&r.carpet[1]>=r.solids.dais[3]&&r.carpet[3]<=r.bounds[3])
const e=v.elevation*Math.PI/180, S=Math.sin(e), C=Math.cos(e)
const three=process.argv[2]? await import(pathToFileURL(process.argv[2])):null
let err=0, count=0
for(const [w,h] of v.sizes){
  const usable=h*(1-v.topUi-v.bottomUi)
  const s=Math.min(w/v.width,usable/(12*S+v.north+v.south))
  const pad=(v.north-v.south)/2
  const css=(x,y,z)=>[w/2+(x-10)*s,h*v.topUi+usable/2+((y-6)*S-z*C+pad)*s]
  const clearance=(r.radius*S-v.blockerCap*C)*s
  console.log(w+'x'+h,'px/m',s.toFixed(2),'lip',(v.paneLip*s).toFixed(1),'hand',(s*v.handWidth).toFixed(1),'north gap',clearance.toFixed(1))
  assert.ok(s*v.paneLip>=v.portraitMinPx&&clearance>=3)
  if(three){
    const {OrthographicCamera,Vector3}=three
    const cam=new OrthographicCamera(-w/(2*s),w/(2*s),usable/(2*s)+pad,-usable/(2*s)+pad,.1,80)
    cam.position.set(10,30*S,6+30*C)
    cam.lookAt(10,0,6)
    cam.updateMatrixWorld()
    for(let x=0;x<=20;x++)for(let y=0;y<=12;y++)for(const z of [0,v.blockerCap,1.65]){
      const p=new Vector3(x,z,y).project(cam), [cx,cy]=css(x,y,z)
      const px=(p.x+1)*w/2,py=h*v.topUi+(1-p.y)*usable/2
      assert.ok(px>=0&&px<=w&&py>=h*v.topUi&&py<=h*v.topUi+usable)
      err=Math.max(err,Math.hypot(px-cx,py-cy))
      count++
    }
  }
}
if(three) {assert.ok(err<1e-6);console.log('Three r'+three.REVISION,count,'projection samples, max error',err,'CSS px')}
const {a,b}=cases.find(x=>x.id==='Bluff')
let steps=0
while(steps<=d.hold&&routes([a[0]+steps*r.speed/d.hz,a[1]],b).N) steps++
assert.equal(steps,8)
const tick=1000/d.hz, margin=(d.hold-d.warn-steps)*tick
for(const rtt of n.expectRttMs){
  const left=margin-rtt/2-Math.max(n.lead*tick,rtt/2)-tick
  console.log('online budget, RTT',rtt,'ms remaining',left.toFixed(1),'ms before jitter')
}
console.log('offline', (margin-tick).toFixed(1),'ms with one presentation tick')
console.log('Checks passed. Projections are analytic unless Three is supplied. No GPU or human results.')
