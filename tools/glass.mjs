// Local visual fixtures. No changes to input, game simulation or shipping bundle.
import {createRequire} from 'node:module'
import {createServer} from 'vite'
import assert from 'node:assert/strict'
import {mkdirSync} from 'node:fs'
const {chromium}=createRequire(import.meta.url)('playwright')
let noBloom=false
const server=await createServer({server:{host:'127.0.0.1',port:0},plugins:[{
 name:'no-bloom-fixture',enforce:'pre',
 transform(code,id){
  if(!id.endsWith('/house/lens.ts'))return
  const result=code.replace('light+=(hazeNear','light+=0.0*(hazeNear')
  noBloom=result!==code
  return result
 }
}]})
await server.listen()
const browser=await chromium.launch({channel:'chrome'})
mkdirSync('evidence/glass',{recursive:true})
const dir='evidence/glass/'+(process.argv[2]||'finish')
try{
 const p=await browser.newPage({viewport:{width:1280,height:720}})
 const errors=[]
 p.on('pageerror',e=>errors.push(e.message))
 p.on('console',m=>{if(/shader error|feedback loop|INVALID_OPERATION/i.test(m.text()))errors.push(m.text().slice(0,300))})
 await p.goto(server.resolvedUrls.local[0])
 await p.waitForFunction(()=>!!window.manorState)
 await p.evaluate(async()=>{
  const {View}=await import('/src/house/view.ts')
  const draw=View.prototype.draw
  window.fixture='A';window.step=0
  View.prototype.draw=function(...args){
   window.view=this
   const f=window.fixture
   if(f&&args[9]&&args[10].length){
    const [player,people]=args
    window.spawns??=structuredClone(args[10])
    args[10]=structuredClone(window.spawns)
    args[2]=0
    args[3]=1/60
    const cast=[{...player},...people.filter(a=>a.id!==player.id).map((a,i)=>({...a,x:[1.8,-1.8,2.2][i],y:0,z:[11,11,14][i],yaw:0,moving:false}))]
    args[0]=cast[0]
    args[1]=cast
    if(f==='held'||f==='fit'){
     const starter=args[10].find(s=>s.kind==='center')
     Object.assign(starter,{state:'carried',carrier:player.id})
     Object.assign(cast[0],{carrying:starter.id,fit:f==='fit'?21:0})
    }
    if(f==='B')args[10]=args[10].map(s=>s.kind==='outer'&&s.pedestal===0?{...s,state:'dropped',settle:0}:s)
    if(f==='far'||f==='cross')args[2]=-Math.PI/2
    if(f==='cross'){
     Object.assign(cast[1],{x:-7,z:13.35+window.step*.045,moving:true,yaw:Math.PI})
     Object.assign(cast[2],{x:-8,z:15.6-window.step*.04,moving:true})
    }
    if(f==='rug'){
     cast.forEach((a,i)=>Object.assign(a,{x:[-16.8,-14,-17,-18][i],z:[17.8,13,12,14][i]+(i?window.step*.035:0),moving:!!i}))
     args[10]=[{...window.spawns.find(s=>s.kind==='outer'),x:-15.55,z:15.15,y:0,state:'dropped',settle:0}]
    }
    if(!window.step)for(const a of this.actors.values())a.placed=false
    window.step++
   }
   return draw.apply(this,args)
  }
 })
 await p.click('[data-house=shards]')
 await p.selectOption('#tailor','cobalt.v1')
 await p.click('[data-house=shards4]')
 await p.waitForFunction(()=>window.view?.frames>10&&window.spawns,null,{timeout:20000})
 assert.ok(noBloom)
 for(const f of ['A','B','far','cross','held','fit','rug']){
  await p.evaluate(f=>{window.fixture=f;window.step=0},f)
  await p.waitForFunction(()=>window.step>=10)
  await p.screenshot({path:dir+'-'+f+'.jpg',quality:95})
 }
 const result=await p.evaluate(async path=>{
  const {DROP_SETTLE_TICKS}=await import(path)
  const v=window.view, sv=v.shardsView
  const [id,rig]=v.actors.entries().next().value
  const update=(n,held=false,fit=0)=>rig.update(0,0,0,v.time,1/60,false,0,0,0,0,true,n>=0,Math.max(0,n),held,n<0,fit,0)
  const delta=(a,b)=>Math.max(...a.elements.map((x,i)=>Math.abs(x-b.elements[i])))
  const err=[]
  for(let i=0;i<=3;i++){
   update(i-1,true,.96)
   const face=rig.root.getObjectByName(i?'mirror_slot'+i:'mirror_center')
   face.updateWorldMatrix(true,false)
   const seat=rig.root.getObjectByName('GlassOrigin')
   seat.updateWorldMatrix(true,false)
   err.push(delta(face.matrixWorld,seat.matrixWorld.clone().multiply(seat.matrix.clone().makeTranslation(0,0,.00375))))
   if(!i)continue
   update(i)
   face.updateWorldMatrix(true,false)
   const s={id:200+i,kind:'outer',x:-16,y:0,z:14,state:'dropped',settle:DROP_SETTLE_TICKS}
   v.burstShard({kind:'drop',shardId:s.id,victim:id,by:2,fromFitted:true,x:s.x,y:s.y,z:s.z},{id,fitted:i-1},true)
   const draw=()=>sv.update(true,[s],true,false,false,false,0,.016,false,v.camera.position)
   draw()
   const group=sv.visuals.get(s.id).group
   const glass=group.getObjectByName('slot'+i+'_Face')
   if(face.geometry!==glass.geometry)throw Error('wrong shard')
   glass.updateWorldMatrix(true,false)
   err.push(delta(face.matrixWorld,glass.matrixWorld))
   s.settle=0
   draw()
   err.push(group.position.distanceTo(s))
   s.state='carried'
   draw()
   if(group.parent||sv.visuals.has(s.id)||sv.dropTracks.has(s.id))throw Error('stale cue')
  }
  return err
 },'/@fs/'+process.cwd()+'/packages/manor/shards.ts')
 console.log('Seat, release and landing errors per slot',result)
 assert.ok(result.every(x=>x<.00001))
 assert.deepEqual(errors,[])
}finally{await browser.close();await server.close()}
