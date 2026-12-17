// Review the exported bytes through the same Three.js GLTFLoader as the game.
const {chromium}=require('playwright'),fs=require('node:fs'),path=require('node:path'),{spawn}=require('node:child_process')
const dir=path.dirname(require.resolve('three'))+'/..'
;(async()=>{
 const b=await chromium.launch({channel:'chrome'}),p=await b.newPage()
 p.on('pageerror',console.error)
 p.on('console',m=>{if(m.type()==='error')console.log(m.text().slice(0,140))})
 try{
 await p.route('http://studio.test/**',route=>{
 const name=new URL(route.request().url()).pathname
 if(name==='/')return route.fulfill({contentType:'text/html',body:'<script type="importmap">{"imports":{"three":"/build/three.module.js"}}</script>'})
 return route.fulfill({path:name==='/Pear.glb'?'apps/client/src/cast/Pear.glb':dir+name})
 })
 await p.goto('http://studio.test/')
 console.log(await p.evaluate(async()=>{
 const T=await import('three'),{GLTFLoader}=await import('/examples/jsm/loaders/GLTFLoader.js')
 const t=performance.now(),g=await new GLTFLoader().loadAsync('/Pear.glb'),load=performance.now()-t
 const mixer=new T.AnimationMixer(g.scene),action=mixer.clipAction(g.animations[0]);action.clampWhenFinished=true;action.setLoop(T.LoopOnce,1);action.play()
 const render=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true});render.setSize(1280,800);render.shadowMap.enabled=true;render.shadowMap.type=T.PCFShadowMap
 const sc=new T.Scene(),cam=new T.OrthographicCamera(-1,1,1,-1,.01,20)
 sc.background=new T.Color(0x183036)
 const soft=new T.DirectionalLight(0xffe4c6,2.04);soft.position.set(-2,3,3);soft.castShadow=true;soft.shadow.mapSize.set(1536,1536);Object.assign(soft.shadow.camera,{left:-1.6,right:1.6,top:2,bottom:-1});soft.shadow.normalBias=.003
 const edge=new T.DirectionalLight(0xffdaae,2.3);edge.position.set(1,2,-2)
 const fill=new T.DirectionalLight(0xcfe9ff,.88);fill.position.set(2,1,1)
 sc.add(g.scene,soft,edge,fill,new T.HemisphereLight(0xf0f7ff,0xffd8ab,1.17))
 g.scene.traverse(o=>{if(o.isMesh)o.castShadow=o.receiveShadow=true})
 const floor=new T.Mesh(new T.PlaneGeometry(80,80),new T.MeshStandardMaterial({color:0x193034}));floor.rotation.x=-Math.PI/2;floor.receiveShadow=true;sc.add(floor)
 const table=new T.Group();sc.add(table)
 function box(w,h,d,y){const m=new T.Mesh(new T.BoxGeometry(w,h,d),new T.MeshStandardMaterial({color:0x522b22}));m.position.set(1.09,y,.133);m.castShadow=m.receiveShadow=true;table.add(m)}
 box(.46,.04,.415,.82095);box(.08,.801,.08,.4005)
 const node=n=>g.scene.getObjectByName(n),point=n=>node(n).getWorldPosition(new T.Vector3())
 const vertices=[]
 node('Grip').traverse(o=>{if(o.isMesh)vertices.push(o)})
 const hold=node('Grip'),panes=[]
 mixer.setTime(0);sc.updateMatrixWorld(true)
 let top=Infinity
 for(const part of vertices){
 const pos=part.geometry.attributes.position,vec=new T.Vector3()
 for(let j=0;j<pos.count;j++){
 vec.fromBufferAttribute(pos,j).applyMatrix4(part.matrixWorld)
 if(vec.x>.86)top=Math.min(top,vec.y)
 }}
 table.position.y=top-.84095
 const pane=(x,y,w,h,a,e,at,sz)=>{
 const width=sz*w/h;cam.left=-width/2;cam.right=width/2;cam.top=sz/2;cam.bottom=-sz/2;cam.updateProjectionMatrix()
 cam.position.set(Math.sin(a)*Math.cos(e),Math.sin(e),Math.cos(a)*Math.cos(e)).multiplyScalar(4).add(at);cam.lookAt(at)
 render.setScissorTest(true);render.setViewport(x,y,w,h);render.setScissor(x,y,w,h);render.render(sc,cam)
 }
 window.draw=(i,turn)=>{
 mixer.setTime((turn?85:i)/24);table.visible=!turn
 const grip=point('Grip'),glass=point('GlassOrigin')
 if(turn){
 pane(0,0,1280,800,-.4+2*Math.PI*i/144,.12,new T.Vector3(0,.86,0),1.98)
 }else{
 pane(0,0,760,800,-.44,.08,new T.Vector3(.263,.87,0),2.14)
 pane(764,402,516,398,-1.04,.19,grip,.52)
 pane(764,0,516,398,-.2,1.07,new T.Vector3(.19,.94,0),1.98)
 let penetration=0
 const vec=new T.Vector3()
 for(const part of vertices){
 const pos=part.geometry.attributes.position
 for(let j=0;j<pos.count;j++){
 vec.fromBufferAttribute(pos,j).applyMatrix4(part.matrixWorld)
 if(vec.x>.86&&Math.abs(vec.z-.133)<.2075&&vec.y>top-.04&&vec.y<top-.00001)penetration++
 }}
 panes.push({frame:i,penetration,grip:grip.toArray(),glass:glass.toArray(),attachment:hold.position.toArray(),distance:grip.distanceTo(glass)})
 }
 return render.domElement.toDataURL('image/jpeg',.94).split(',')[1]
 }
 window.logs=panes
 return {top,clip:g.animations[0].name,duration:g.animations[0].duration,load}
 }))
 for(const [name,n,turn] of [['contact',156,false],['turntable',144,true]]){
 const ff=spawn('ffmpeg',['-loglevel','error','-y','-f','image2pipe','-r','24','-i','-','-pix_fmt','yuv420p','-c:v','libx264','-threads','3','-crf','17','-movflags','faststart','evidence/'+name+'.mp4'],{stdio:['pipe','ignore','inherit']})
 const exit=new Promise(resolve=>ff.on('exit',resolve))
 for(let i=0;i<n;i++){
 const a=Buffer.from(await p.evaluate(([i,t])=>draw(i,t),[i,turn]),'base64')
 if(!ff.stdin.write(a))await new Promise(r=>ff.stdin.once('drain',r))
 }
 ff.stdin.end();if(await exit)throw Error('ffmpeg');console.log(name)
 }
 fs.writeFileSync('evidence/kinematics.json',JSON.stringify(await p.evaluate(()=>logs)))
 }finally{await b.close()}
})()
