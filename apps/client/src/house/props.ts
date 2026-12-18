// Authored in metres. Floor at y=0, front along +Z. Each placement gets
// independent transforms and borrows the template's geometries and materials.
import * as T from 'three'

type P=[number,number,number]
const {sin,cos,PI,abs,pow}=Math, tau=2*PI
const wood=0x673422,grain=0x954c2c,bark=0x381f1d,ebony=0x201921
const gold=0xedba60,brass=0xaf6b2f,copper=0xd26938,ivory=0xf7e4c3,paper=0xe5c899
const sea=0x12767a,deep=0x13444c,ruby=0x9e2538,wine=0x571b2c,leaf=0x3b9461
const flame=0xffe49a,fire=0xf05523
const palettes=new Map<number,T.MeshStandardMaterial>()
function finish(c:number){
  let m=palettes.get(c)
  if(!m){
    const metal=c===gold||c===brass||c===copper
    m=new T.MeshStandardMaterial({color:c,roughness:metal?.32:c===ebony?.31:.72,
      metalness:metal?.32:.03, emissive:c===flame||c===fire?c:0,emissiveIntensity:c===flame?1.45:.84})
    palettes.set(c,m)
  }
  return m
}
const cube=new T.BoxGeometry(),orb=new T.SphereGeometry(1,10,6),pin=new T.SphereGeometry(1,6,4)
const pole=new T.CylinderGeometry(1,1,1,8),plate=new T.CylinderGeometry(1,1,1,24)
const piping=new T.CylinderGeometry(1,1,1,5)
const rounded=new T.BoxGeometry(1,1,1,3,3,3)
const axis=new T.Vector3(0,1,0)
for(let i=0;i<rounded.attributes.position.count;i++){
  const pos=rounded.attributes.position
  const v=new T.Vector3().fromBufferAttribute(pos,i)
  const center=new T.Vector3(Math.sign(v.x)*.33,Math.sign(v.y)*.33,Math.sign(v.z)*.33)
  const n=new T.Vector3(...v.toArray().map(q=>abs(q)>.4?Math.sign(q):0)).normalize()
  rounded.attributes.normal.setXYZ(i,n.x,n.y,n.z)
  v.copy(center).addScaledVector(n,.17)
  pos.setXYZ(i,v.x,v.y,v.z)
}
// Parametric fabric and porcelain. Faces are wound in increasing U then V.
function surface(nx:number,ny:number,fn:(u:number,v:number)=>P){
  const xyz:number[]=[],uv:number[]=[],indices:number[]=[]
  for(let y=0;y<=ny;y++)for(let x=0;x<=nx;x++){
    xyz.push(...fn(x/nx,y/ny));uv.push(x/nx,y/ny)
    const a=x+(nx+1)*y
    if(x<nx&&y<ny)indices.push(a,a+1,a+nx+1,a+1,a+nx+2,a+nx+1)
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(xyz,3))
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  g.setIndex(indices);g.computeVertexNormals()
  return g
}
const models=new Map<string,T.Group>()
export function prop(kind:string,room=-1):T.Group{
  const key=kind==='bed'?kind+room:kind
  const saved=models.get(key)
  if(saved)return saved.clone()
  const root=new T.Group()
  root.name=kind
  const mesh=(g:T.BufferGeometry,c:number,x=0,y=0,z=0,w=1,h=1,d=1)=>{
    const m=new T.Mesh(g,finish(c))
    m.position.set(x,y,z);m.scale.set(w,h,d)
    root.add(m);return m
  }
  const box=(c:number,x:number,y:number,z:number,w:number,h:number,d:number,soft=false)=>
    mesh(soft?rounded:cube,c,x,y,z,w,h,d)
  const ball=(c:number,x:number,y:number,z:number,rx:number,ry=rx,rz=rx)=>
    mesh(rx>.07?orb:pin,c,x,y,z,rx,ry,rz)
  const disc=(c:number,x:number,y:number,z:number,r:number,h:number,rz=r)=>
    mesh(r>.11?plate:pole,c,x,y,z,r,h,rz)
  const rod=(c:number,a:P,b:P,r:number)=>{
    const u=new T.Vector3(...a),v=new T.Vector3(...b).sub(u)
    u.addScaledVector(v,.5)
    const m=mesh(r<=.018?piping:pole,c,u.x,u.y,u.z,r,v.length(),r)
    m.quaternion.setFromUnitVectors(axis,v.normalize())
  }
  const spun=(c:number,x:number,y:number,z:number,points:P2[],n=10)=>{
    const g=new T.LatheGeometry(points.map(p=>new T.Vector2(...p)),n)
    return mesh(g,c,x,y,z)
  }
  type P2=[number,number]
  const ring=(c:number,x:number,y:number,z:number,rx:number,ry:number,t:number,flat=false)=>{
    const m=mesh(new T.TorusGeometry(1,t/rx,5,24),c,x,y,z,rx,ry,rx)
    if(flat)m.rotation.x=-PI/2
  }
  const signs=[-1,1]
  const leg=(x:number,z:number,h:number,c=wood,r=.09)=>{
    spun(c,x,0,z,[[r*.58,0],[r*.93,h*.06],[r*.62,h*.15],[r*.55,h*.52],
      [r,h*.66],[r*.75,h*.78],[r,h*.9],[r,h]],8)
    for(const f of [.13,.8])disc(gold,x,h*f,z,r*.84,.028)
  }
  const welt=(points:P[],thick:number,c:number,closed=false)=>{
    const path=new T.CatmullRomCurve3(points.map(p=>new T.Vector3(...p)),closed)
    return mesh(new T.TubeGeometry(path,Math.max(14,points.length*2),thick,5,closed),c)
  }
  const seam=(fn:(u:number)=>P,c:number,r=.008,n=26)=>
    welt(Array.from({length:n+1},(_,i)=>fn(i/n)),r,c)
  function cloth(g:T.BufferGeometry,c:number,w:number,h:number,factor:(u:number,v:number)=>number=()=>1){
    const a=g.attributes.uv,shade=new Float32Array(a.count)
    for(let i=0;i<a.count;i++){
      const u=a.getX(i),v=a.getY(i)
      shade[i]=factor(u,v)
      a.setXY(i,u*w,v*h)
    }
    g.setAttribute('shade',new T.BufferAttribute(shade,1))
    const m=mesh(g,c)
    m.userData.woven=w>0
    return m
  }
  // Two stuffed panels share a piped perimeter. The medial crease changes
  // with tension and the seams pull into folds at each end.
  function cushion(x:number,y:number,z:number,w:number,h:number,d:number,c:number,
    pitch:number,roll:number,pattern=false,flat=false){
    const e=new T.Euler(pitch,0,roll,'YXZ')
    const point=(u:number,v:number,sign:number):P=>{
      const a=2*u-1,b=2*v-1,A=1-a*a,B=1-b*b
      const swell=pow(Math.max(0,A*B),flat?.176:.365)
      const wrinkle=flat?0:.018*(sin(31*a+3*b)+.55*cos(43*b+4*a))*pow(Math.max(abs(a),abs(b)),5)
      const edge=flat?-.045:.064
      const xx=a*w*.5*(1-edge*B*B),yy=b*h*.5*(1-edge*A*A)
      const zz=sign*(d*.5*swell+wrinkle*swell-.013*pow(A*B,6))
      const pt=new T.Vector3(xx,yy,zz).applyEuler(e)
      return [pt.x+x,pt.y+y,pt.z+z]
    }
    for(const side of signs)cloth(surface(24,16,(u,v)=>point(side===1?u:1-u,v,side)),
      c,pattern?1:0,1,(u,v)=>.7+.43*pow(16*u*v*(1-u)*(1-v),.28))
    const pts:P[]=[]
    for(let i=0;i<8;i++)pts.push(point(i/8,0,0))
    for(let i=0;i<8;i++)pts.push(point(1,i/8,0))
    for(let i=0;i<8;i++)pts.push(point(1-i/8,1,0))
    for(let i=0;i<8;i++)pts.push(point(0,1-i/8,0))
    welt(pts,flat?.008:.006,pattern?0xd6ad6b:c===ivory?paper:deep,true)
  }
  const drawer=(x:number,y:number,z:number,w:number,h:number,c=wood)=>{
    const first=root.children.length
    box(bark,x,y,z,w,h,.052)
    box(c,x,y,z+.025,w-.048,h-.04,.045)
    box(brass,x,y,z+.049,w-.095,h-.081,.008)
    box(c,x,y,z+.054,w-.12,h-.106,.009)
    for(const a of w>.91?signs:[0]){
      const X=x+w*.28*a
      ball(brass,X,y+.01,z+.064,.068,.052,.012)
      ring(gold,X,y+.01,z+.074,.053,.038,.005)
      ball(gold,X,y+.023,z+.088,.021,.021,.025)
      ring(brass,X,y-.014,z+.106,.045,.041,.009)
      ball(gold,X,y-.056,z+.107,.021,.013,.012)
    }
    if((kind==='desk'&&x===0)||(kind==='cabinet'&&x>0&&y>1.2)){
      // The tray is short enough to stop inside the body's wall clearance.
      box(bark,x,y-h*.37,z-.15,w-.055,.036,.29)
      box(deep,x,y-h*.37+.022,z-.15,w-.088,.014,.256)
      for(const s of signs)box(wood,x+s*(w/2-.039),y,z-.15,.031,h*.78,.28)
      for(const part of root.children.slice(first))part.userData.tray=true
      disc(gold,x,y-.04,z-.106,.089,.034).userData.watch=true
      disc(ivory,x,y-.018,z-.106,.073,.012).userData.watch=true
    }
  }
  const candle=(x:number,y:number,z:number,h:number)=>{
    disc(brass,x,y+.015,z,.088,.03)
    disc(gold,x,y+.072,z,.022,.1)
    disc(gold,x,y+.117,z,.062,.022)
    disc(ivory,x,y+.116+(h-.19)/2,z,.036,h-.19)
    ball(flame,x,y+h-.041,z,.023,.047,.025)
  }
  const sides=(fn:(s:number,t:number)=>void)=>{for(const s of signs)for(const t of signs)fn(s,t)}
  // Grooved panel with a brass sunburst.
  const sun=(x:number,y:number,z:number,r:number)=>{
    for(let i=0;i<16;i++){
      const a=i*PI/8
      box(brass,x+sin(a)*r*.61,y+cos(a)*r*.61,z,.018,r*(i%2?.47:.74),.018).rotation.z=-a
    }
    ring(gold,x,y,z,r*.47,r*.47,.015)
    ball(gold,x,y,z,r*.29,r*.29,.028)
  }

  switch(kind){
  case 'bookcase':{
    box(bark,0,1.75,-.273,3,3.42,.078)
    for(const s of [-1,0,1]){
      const x=s*1.465
      box(wood,x,1.73,-.035,.15,3.28,.55)
      box(grain,x,1.73,.243,.128,3.28,.055)
      for(const dx of signs)box(brass,x+.043*dx,1.73,.275,.012,3.2,.015)
      for(const y of [.29,3.22])box(gold,x,y,.232,.188,.066,.12)
    }
    for(const y of [.116,3.402]){
      box(wood,0,y,0,3.12,.214,.597)
      box(gold,0,y+.088,0,3.16,.022,.61)
      box(bark,0,y-.084,0,3.19,.064,.63)
    }
    box(grain,0,3.555,0,3.2,.09,.64)
    let seed=1234
    const rng=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
    const covers=[sea,wine,ruby,deep,grain,wood,0x355359,0x6c7142,0x704055]
    for(let j=0;j<6;j++){
      const y=.26+.502*j
      box(wood,0,y-.026,-.035,2.92,.052,.55)
      box(brass,0,y-.026,.244,2.92,.012,.014)
      for(const s of signs){
        const center=s*.73
        if(j===3&&s===1){
          disc(brass,center,y+.032,0,.135,.064)
          ball(sea,center,y+.23,0,.178)
          for(let n=0;n<3;n++){
            const hoop=mesh(new T.TorusGeometry(.19,.009,4,18),gold,center,y+.23,0)
            hoop.rotation.set(n*.73,.37,n*.57)
          }
          continue
        }
        let x=center-.637
        if((j+s+2)%3===0){
          for(let k=0;k<4;k++){
            box(covers[k+2],x+.2,y+.044+k*.086,.017,.38,.081,.32).rotation.y=.11*sin(k*3)
            box(paper,x+.2,y+.044+k*.086,.15,.335,.05,.077)
          }
          x+=.45
        }
        while(x<center+.557){
          const w=.068+.091*rng(),h=.264+.16*rng(),z=.18+.052*rng()
          if(x+w>center+.65)break
          const color=covers[Math.floor(rng()*covers.length)]
          box(color,x+w*.5,y+h*.5,z-.152,w,h,.304)
          for(const t of [.16,.84])box(gold,x+w*.5,y+h*t,z+.004,w*.86,.011,.012)
          if(rng()>.35)box(paper,x+w*.5,y+h*.618,z+.006,w*.62,.05,.01)
          x+=w+.008
        }
      }
    }
    break
  }
  case 'sofa':{
    sides((s,t)=>leg(s*1.22,t*.374,.236,bark,.087))
    box(bark,0,.24,0,2.86,.155,1.016,true)
    box(wood,0,.24,.5,2.76,.102,.061,true)
    for(const y of [.20,.287])box(brass,0,y,.532,2.66,.012,.015)
    for(let i=-18;i<=18;i++)ball(gold,i*.071,.244,.536,.009,.009,.006)
    // Buttoned camelback. The peaks of each diamond sit proud of the
    // folds. A separate carved rail follows the same changing silhouette.
    const crown=(u:number)=>1.112+.104*cos((u-.5)*Math.PI*2)**6-.039*sin(PI*u*2)**2
    const tuck=(u:number,v:number)=>{
      const a=PI*(9*u+1.65*v),b=PI*(9*u-1.65*v)
      return pow(abs(cos(a)),10)+pow(abs(cos(b)),10)
    }
    const back=(u:number,v:number):P=>[(u-.5)*2.65,
      .405+(crown(u)-.405)*v,-.099-.123*v-.034*tuck(u,v)-.051*(2*u-1)**4+.028*sin(PI*v)]
    cloth(surface(108,32,back),sea,0,0,(u,v)=>1.02-.145*tuck(u,v))
    const rail=(u:number):P=>[(u-.5)*2.69,crown(u)+.004,-.324]
    cloth(surface(48,6,(u,v)=>[(u-.5)*2.69,crown(u)-v*.023,-.21-.301*v]),deep,0,0)
    mesh(surface(48,1,(u,v)=>[(.5-u)*2.69,.25+v*(crown(u)-.268),-.506]),deep)
    seam(rail,wood,.055,40)
    seam(u=>[(u-.5)*2.69,crown(u)+.03,-.275],brass,.012,40)
    seam(u=>[(u-.5)*2.65,crown(u)-.014,-.202],gold,.006,40)
    for(let i=0;i<43;i++)ball(brass,(i/42-.5)*2.61,crown(i/42)-.034,-.213,.009)
    for(let j=1;j<=3;j++)for(let i=0;i<10-j%2;i++){
      const [x,y,z]=back((i+.5*(j%2))/9,j/3.3)
      ball(deep,x,y,z+.021,.025,.025,.017)
      ball(brass,x,y,z+.038,.012,.012,.009)
    }
    for(const s of signs){
      box(deep,s*.577,.371,.14,1.10,.149,.731,true)
      cushion(s*.575,.443,.14,1.092,.789,.256,sea,-PI/2,0,false,true)
      const x=1.308*s
      box(deep,x,.482,0,.313,.474,.954,true)
      const roll=(u:number,v:number):P=>{
        const t=u*tau,r=.165+.019*Math.sin(PI*v)+.008*cos(12*t)*v**8
        return [x+r*cos(t),.745+.207*v**3+r*sin(t),.5-v*.966]
      }
      cloth(surface(36,12,(u,v)=>roll(1-u,v)),sea,0,0)
      ball(wood,x,.745,.49,.177,.177,.038)
      ring(brass,x,.745,.526,.14,.14,.011)
      ball(deep,x,.745,.532,.126,.126,.023)
      for(let j=0;j<12;j++){
       const a=j*PI/6
       ball(gold,x+.103*cos(a),.745+.103*sin(a),.551,.008)
      }
      ring(gold,x,.745,.557,.046,.046,.008)
      ball(brass,x,.745,.559,.031,.031,.015)
      seam(v=>[x-s*.105,.596+.208*v**3,.486-v*.94],brass,.009,12)
      cushion(.895*s,.786,.065,.565,.527,.348,s===1?0xe7c686:sea,-.33,-s*.215,true)
    }
    break
  }
  case 'bed':{
    box(bark,0,.334,0,2.984,.418,3.614)
    box(gold,0,.407,0,3.005,.045,3.634)
    const bedding=root.children.length
    box(ivory,0,.614,0,2.977,.326,room===15?3.44:3.636,true)
    // Each cloth rolls past the top edge, then falls in gathered folds.
    // Keep the loaded mattress near the physical landing height (0.86 m).
    function bedspread(u:number,v:number,layer=0):P{
      const a=2*u-1,b=1-v
      const edge=Math.max(0,(abs(a)-.856)/.144),foot=Math.max(0,(b-.86)/.14)
      const drop=Math.max(edge,foot)
      const x=a*1.704-Math.sign(a)*.14*edge**1.42
      const z=-.883+3.13*b-.354*foot**1.39-(room===15?.273*b**4:0)
      const fold=sin(18*z+.54*sin(7*z)+a)+.41*sin(31*z+3*a)
      const scallop=sin(29*x+2*z)+.43*sin(45*x+5*z)
      const puff=.012*sin((x+z)*8.5)**2*sin((x-z)*8.5)**2
      const billow=.006*cos(6*z+sin(x*5))+.007*sin(x*10+cos(z*7))
      const hem=.035*sin(x*4.9+z)+.029*cos(14*z)
      return [x+Math.sign(a)*(.024*fold*edge+layer*edge),
        .834+puff+billow+layer-(.453+hem)*drop**1.72+.028*fold*edge+.023*scallop*foot,
        z+.022*scallop*foot+.016*cos(x*6)*b+layer*foot]
    }
    const quiltShade=(u:number,v:number)=>{
      const a=(u-.5)*12,b=v*10
      const seam=pow(abs(cos(PI*(a+b))),10)+pow(abs(cos(PI*(a-b))),10)
      return 1.12-.12*seam-.38*pow(v,7)
    }
    const cover=cloth(surface(96,80,bedspread),ruby,6,5,quiltShade)
    cover.userData.quilt=true
    seam(u=>bedspread(u,.008,.006),brass,.008,80)
    seam(u=>bedspread(u,.027,.006),wine,.01,80)
    // Reverse the silk over a standing ivory fold and lay a jacquard
    // runner across the foot. Borders trace the fabric, including its drop.
    const fold=(u:number,v:number)=>bedspread(u,.655+.132*v+.008*sin(u*11),.017+.041*sin(PI*v))
    cloth(surface(88,10,fold),ivory,0,0)
    const runner=(u:number,v:number)=>bedspread(u,.185+.197*v+.006*sin(7*u),.014+.006*cos(10*u))
    const accent=room===9?0x83a3c9:room===14?0xf3bf89:0x9ab69b
    cloth(surface(96,16,runner),accent,6,1)
    for(const y of [.018,.063,.935,.982])seam(u=>runner(u,y),y<.03||y>.97?wine:gold,.007,60)
    for(const y of [.068,.117])seam(u=>fold(u,y),accent,.005,64)
    for(const s of signs){
      const t=s>0?1:0
      seam(v=>bedspread(t,v,.009),brass,.009,60)
      for(let i=0;i<22;i++){
       const [x,y,z]=runner(t,i/21)
       rod(paper,[x,y,z],[x+s*.006,y-.074-.012*sin(i),z+.011*sin(i)],.005)
      }
      cushion(.668*s,.883,-1.268,1.29,.774,.357,ivory,-1.39,-.03*s)
      cushion(.634*s,1.103,-1.267,1.175,.71,.41,ivory,-.47,.036*s)
      cushion(.565*s,1.035,-.946,.927,.508,.31,ruby,-.36,.052*s,true)
    }
    cushion(.028,1.007,-.747,.581,.435,.235,accent,-.42,-.043,true)
    for(const part of root.children.slice(bedding))part.userData.bedding=true
    box(wood,0,1.028,-1.774,3.061,1.75,.195,true)
    box(brass,0,1.293,-1.658,2.86,1.002,.075,true)
    box(wine,0,1.303,-1.623,2.77,.914,.117,true)
    sun(0,1.628,-1.55,.179)
    if(room===15){
      // Lower travelling bed with a rolled footboard and cane inlay.
      for(const s of signs){
        box(grain,0,s<0?1.42:.648,1.78*s,3.099,s<0?.98:.696,.152,true)
        rod(brass,[-1.546,s<0?1.967:1.04,1.782*s],[1.546,s<0?1.967:1.04,1.782*s],.057)
        if(s>0)for(let j=-10;j<=10;j++)box(gold,j*.131,.626,1.861,.028,.486,.034).rotation.z=.22
      }
      sides((s,t)=>{
        leg(s*1.472,t*1.766,1.072,wood,.114)
        ball(gold,s*1.472,t<0?2.028:1.093,t*1.766,.114)
      })
      break
    }
    if(room===9){
      // Scalloped midnight headboard with a low bolster at the foot.
      for(let j=-8;j<=8;j++){
        const h=1.88+.615*cos(j*.18),x=j*.176
        box(wine,x,h*.5,-1.649,.179,h,.187,true)
        ball(gold,x,h,-1.649,.051)
      }
      for(const s of signs)leg(s*1.455,1.74,.407)
      rod(wine,[-1.297,.963,1.482],[1.297,.963,1.482],.151)
      for(const s of signs)ball(brass,s*1.315,.963,1.482,.138)
      break
    }
    sides((s,t)=>{
      const x=s*1.499,z=t*1.781
      spun(wood,x,0,z,[[.104,0],[.104,.208],[.082,.25],[.087,.73],[.115,.805],
        [.086,.951],[.068,2.927],[.118,3.046],[.103,3.353]])
      for(const y of [.158,.75,.87,2.925,3.271])disc(gold,x,y,z,.119,.053)
      ball(gold,x,3.352,z,.091,.097,.091)
      // Pleated tie-backs frame the bed while keeping the foot open.
      const drape=(u:number,v:number):P=>{
        const a=tau*u,b=.087+.574*pow(abs(v-.39)*1.55,1.47)
        const pleat=1+.099*cos(a*10)
        return [x-s*.062+cos(a)*.136*pleat,.231+v*2.906,
          z-t*b*.94-sin(a)*b*pleat]
      }
      cloth(surface(60,18,drape),t<0?wine:ruby,0,0,(u,v)=>.78+.26*cos(10*tau*u)+.06*sin(4*v))
      for(const h of [1.316,1.412])disc(brass,x-s*.062,h,z-t*.082,.166,.015,.129)
      const X=x-s*.223,Z=z-t*.077
      seam(u=>[X+s*.046*sin(PI*u),1.372-.32*u,Z-.018*sin(u*PI)],gold,.01,10)
      ball(brass,X,1.052,Z,.033)
      spun(gold,X,.914,Z,[[.051,0],[.046,.059],[.029,.111],[.015,.117]],14)
      disc(gold,x-s*.062,1.366,z-t*.082,.164,.089,.128)
    })
    box(bark,0,3.212,0,3.245,.089,3.877)
    box(brass,0,3.245,0,3.264,.04,3.89)
    for(const s of signs){
      for(const side of [true,false]){
        const swag=(u:number,v:number):P=>{
          const a=PI*3*u
          const drop=.221+.242*sin(a)**2+.02*cos(10*a)
          const pos=(u-.5)*(side?3.578:3.037)*(side?-s:s)
          const p=side?1.566:1.879,q=p+.034*cos(10*a)
          return [side?s*q:pos,3.192-(1-v)*drop,side?pos:s*q]
        }
        cloth(surface(84,8,swag),ruby,7,1,(u,v)=>.83+.16*cos(30*PI*u))
        for(let j=0;j<30;j++)rod(gold,swag(j/30,0),swag((j+1)/30,0),.016)
      }
    }
    break
  }
  case 'table':{
    sides((s,t)=>leg(s*1.501,t*.52,.817,wood,.129))
    box(wood,0,.752,0,3.187,.175,1.163)
    box(gold,0,.698,0,3.204,.032,1.176)
    box(wood,0,.879,0,3.588,.147,1.538,true)
    box(gold,0,.862,0,3.6,.019,1.55)
    box(wine,0,.957,0,3.56,.018,.438)
    for(const s of signs){
      box(gold,0,.97,s*.18,3.56,.009,.019)
      candle(s*.883,.972,0,.258)
      for(const x of [-1.116,0,1.116]){
        const z=s*.485
        disc(ivory,x,.969,z,.224,.032)
        ring(brass,x,.988,z,.196,.196,.009,true)
        disc(paper,x,.987,z,.147,.01)
        for(const t of signs){
          box(gold,x+t*.282,.964,z,.016,.017,.301)
          ball(ivory,x+t*.282,.966,z+.069*s,.023,.014,.08)
        }
        const gx=x-.386*s
        disc(gold,gx,.966,z,.057,.023)
        disc(brass,gx,1.011,z,.014,.089)
        ball(ruby,gx,1.112,z,.064,.088,.064)
        disc(gold,gx,1.16,z,.059,.016)
      }
    }
    disc(brass,0,1.012,0,.192,.082)
    for(let i=0;i<7;i++)ball(i%2?ruby:leaf,.117*sin(i*2.4),1.09+i*.011,.113*cos(i*2.4),.074)
    break
  }
  case 'desk':{
    sides((s,t)=>leg(s*.976,t*.435,.786,wood,.092))
    box(wood,0,.72,0,2.136,.278,1)
    box(grain,0,.889,0,2.39,.099,1.19,true)
    box(gold,0,.849,0,2.4,.021,1.2)
    box(brass,0,.942,0,1.744,.011,.932)
    box(deep,0,.948,0,1.711,.01,.898)
    for(const x of [-.697,0,.697])drawer(x,.713,.47,.677,.239)
    const page=box(ivory,-.114,.962,.013,.547,.012,.659)
    page.rotation.y=-.118
    for(let i=0;i<9;i++)box(wood,-.128,.971,-.167+i*.038,.281+.123*cos(i),.005,.007).rotation.y=-.118
    disc(ebony,.573,1.034,-.214,.116,.156)
    disc(gold,.573,1.11,-.214,.092,.03)
    rod(gold,[.573,1.1,-.214],[.896,1.256,-.244],.012)
    ball(ivory,.811,1.219,-.24,.126,.032,.026).rotation.z=.43
    candle(-.965,.942,-.198,.329)
    break
  }
  case 'fern':{
    // Fluted urn and arching, lobed fronds. Each frond is a closed
    // folded ribbon so either side can be seen without double-sided shading.
    spun(deep,0,0,0,[[.269,0],[.292,.055],[.171,.159],[.168,.247],[.299,.336],
      [.367,.57],[.319,.732],[.363,.79],[.357,.861],[.309,.861],[.286,.787],[0,.787]],16)
    for(const [r,y] of [[.292,.066],[.181,.215],[.357,.532],[.367,.817]]){
      disc(gold,0,y,0,r+.009,.037)
    }
    disc(bark,0,.822,0,.318,.023)
    for(let i=0;i<24;i++){
      const layer=i<4?0:i<9?1:i<16?2:3
      const angle=layer<3?i*2.39996:(i-16)*PI/4,dx=cos(angle),dz=sin(angle)
      const height=1.402-.172*layer+.034*sin(i*3)
      const reach=.225+.146*layer
      const tip=.087*layer*layer
      mesh(surface(4,17,(u,t)=>{
        const v=-tau*u
        const w=sin(PI*pow(t,.85))*(.112+.024*cos(t*17*PI))
        const r=.056+reach*t+cos(v)*w*.16
        const side=sin(v)*w
        return [dx*r-dz*side,.808+height*(2*t-t*t)-tip*t**3+.039*abs(sin(v))*sin(PI*t),
          dz*r+dx*side]
      }),[0x80b355,leaf,0x2f8156,0x215d45][layer])
    }
    break
  }
  case 'cabinet':{
    sides((s,t)=>leg(1.105*s,.296*t,.197,wood,.091))
    box(bark,0,.788,-.041,2.473,1.23,.65)
    box(grain,0,.21,-.008,2.562,.112,.734)
    box(gold,0,.261,-.01,2.583,.021,.755)
    for(const s of signs){
      const x=s*.819
      for(let i=0;i<4;i++)drawer(x,.408+i*.273,.273,.704,.261)
      for(const t of [1.19,.409]){
        box(grain,t*s,.811,.288,.066,1.12,.121)
        box(brass,t*s,.81,.353,.016,1.086,.011)
      }
    }
    box(wood,0,.816,.287,.74,1.066,.079)
    box(brass,0,.816,.331,.658,.991,.013)
    box(bark,0,.816,.344,.626,.953,.015)
    sun(0,.883,.355,.302)
    ball(gold,0,.502,.367,.036)
    box(grain,0,1.411,0,2.588,.129,.791,true)
    box(gold,0,1.403,0,2.596,.025,.794)
    box(ebony,0,1.475,0,2.6,.05,.8)
    break
  }
  case 'piano':{
    box(ebony,0,.775,-.484,2.265,1.55,.556)
    box(bark,0,.393,-.183,2.093,.57,.057)
    box(ebony,0,.089,-.41,2.324,.117,.681)
    box(brass,0,1.218,-.174,2.117,.593,.076)
    box(ebony,0,1.218,-.133,2.086,.561,.034)
    sun(0,1.236,-.106,.251)
    for(const s of signs){
      box(gold,s*.622,1.242,-.105,.591,.016,.014)
      ring(brass,s*.917,1.242,-.1,.047,.047,.01)
      box(ebony,s*1.09,1.192,-.11,.089,.684,.2,true)
      for(const y of [1.44,.952])box(gold,s*1.09,y,-.11,.103,.028,.212)
      leg(s*1.046,.168,.726,ebony,.085)
    }
    box(ebony,0,1.583,-.425,2.4,.131,.684,true)
    box(gold,0,1.562,-.425,2.373,.019,.689)
    box(ebony,0,.752,.006,2.285,.134,.547,true)
    box(gold,0,.745,.274,2.163,.031,.016)
    for(let i=0;i<35;i++){
      const x=(i-17)*.057
      box(ivory,x,.842,.064,.054,.061,.363)
      if(i%7!==2&&i%7!==6)box(ebony,x+.028,.892,-.024,.033,.043,.198)
    }
    for(const i of [-1,0,1])box(gold,i*.084,.069,.039,.063,.041,.336,true).rotation.x=.15
    sides((s,t)=>leg(.544*s,.568+.138*t,.433,ebony,.058))
    box(ebony,0,.408,.56,1.3,.079,.428)
    box(wine,0,.486,.56,1.293,.145,.427,true)
    break
  }
  case 'vanity':{
    sides((s,t)=>leg(s*1.007,.25*t,.799,wood,.085))
    box(wood,0,.731,-.055,2.189,.227,.587)
    for(const i of [-1,0,1])drawer(i*.714,.736,.232,.696,.204)
    box(brass,0,.868,0,2.37,.066,.757)
    box(ivory,0,.918,0,2.4,.082,.779,true)
    // A decorative oval painted with an iris inlay. Only the house's
    // designated wall mirrors should read as playable glass.
    for(const s of signs){
      disc(brass,.601*s,1.331,-.253,.033,.746)
      disc(gold,.601*s,.988,-.253,.077,.051)
      ball(gold,.601*s,1.709,-.252,.061)
      box(wood,.562*s,1.676,-.254,.127,.062,.055)
    }
    disc(wood,0,1.673,-.243,.574,.086,.738).rotation.x=PI/2
    disc(deep,0,1.673,-.195,.507,.029,.667).rotation.x=PI/2
    ring(gold,0,1.673,-.166,.512,.679,.029)
    ring(brass,0,1.673,-.166,.461,.618,.012)
    for(const s of signs){
      ball(leaf,.103*s,1.494,-.142,.053,.217,.031).rotation.z=-.47*s
      ball(gold,.108*s,1.755,-.144,.074,.176,.041).rotation.z=-.83*s
    }
    ball(gold,0,1.892,-.141,.071,.182,.042)
    ball(ruby,0,1.684,-.116,.067,.067,.034)
    for(const i of [-1,0,1]){
      const x=.815+i*.204,z=.097+cos(i*3)*.119,y=1.038+(i+1)*.027
      ball([sea,ruby,copper][i+1],x,y,z,.089,y-.954,.09)
      disc(brass,x,2*y-.947,z,.041,.048)
      ball(gold,x,2*y-.897,z,.039)
    }
    disc(ruby,-.817,1.022,.083,.165,.132)
    disc(gold,-.817,1.099,.083,.168,.034)
    break
  }
  case 'tub':{
    sides((s,t)=>{
      const x=.712*s,z=.376*t
      ball(brass,x,.157,z,.08,.157,.085).rotation.z=-s*.315
      ball(gold,x-s*.046,.061,z,.103,.06,.087)
      for(let i=0;i<3;i++)ball(brass,x-s*.07+.049*(i-1),.038,z+t*.058,.036)
    })
    // Elliptical enamel shell curves up into a rolled rim and back down
    // to the basin. The lift at one end creates a slipper profile.
    const profile=[[0,.212],[.56,.202],[.715,.235],[.84,.378],[.917,.689],[.957,.755],
      [1,.772],[1,.814],[.953,.835],[.903,.786],[.798,.493],[.649,.332],[0,.334]]
    const shape=(u:number,v:number):P=>{
      const a=tau*u,[r,h]=profile[Math.round(v*(profile.length-1))]
      const x=sin(a)*r,z=cos(a)*r
      return [1.236*x,h+.172*pow(Math.max(0,-x),4),.711*z]
    }
    mesh(surface(48,profile.length-1,shape),ivory)
    for(let i=0;i<36;i++)rod(gold,shape(i/36,.5),shape((i+1)/36,.5),.012)
    disc(ebony,.534,.337,0,.054,.006)
    for(const s of signs){
      const z=.118*s
      disc(brass,1.05,.524,z,.031,.902)
      ball(gold,1.05,.971,z,.042)
      box(gold,1.05,1.015,z,.124,.034,.035)
    }
    rod(gold,[1.05,.936,-.118],[1.05,.936,.118],.029)
    rod(gold,[1.05,.936,0],[.842,.936,0],.032)
    disc(brass,.842,.905,0,.037,.072)
    break
  }
  case 'stove':{
    sides((s,t)=>leg(s*1.183,t*.37,.179,ebony,.103))
    box(ebony,0,.576,-.044,2.682,.883,.867)
    box(brass,0,.224,-.048,2.687,.052,.884)
    box(ebony,0,1.006,-.02,2.796,.097,1.002)
    for(const s of signs){
      const x=.643*s
      box(copper,x,.553,.393,1.143,.509,.058)
      box(ebony,x,.553,.426,1.06,.45,.041)
      box(s===1?fire:bark,x,.535,.451,.806,.265,.017)
      for(let j=-4;j<=4;j++)box(ebony,x+j*.089,.534,.467,.041,.284,.027)
      rod(gold,[x-.413,.762,.474],[x+.413,.762,.474],.031)
      for(let j=-1;j<=1;j++)disc(brass,x+j*.329,.888,.433,.065,.098).rotation.x=PI/2
    }
    box(ebony,0,1.646,-.459,2.714,1.189,.128)
    box(copper,0,1.642,-.388,2.536,1.056,.042)
    box(bark,0,1.638,-.357,2.49,1.019,.026)
    box(brass,0,2.217,-.324,2.79,.059,.395)
    rod(gold,[-1.213,2.047,-.182],[1.213,2.047,-.182],.026)
    for(const s of signs)rod(brass,[s*1.18,2.047,-.358],[s*1.18,2.047,-.178],.03)
    for(let j=-2;j<=2;j++){
      const x=j*.479
      ring(gold,x,2.045,-.177,.046,.052,.011)
      rod(brass,[x,1.991,-.185],[x,1.751,-.185],.021)
      ball(copper,x,1.676,-.181,j%2?.091:.156,.141,.054)
    }
    for(const i of [-1,0,1]){
      const x=.82*i,z=.055
      disc(brass,x,1.071,z,.32,.036)
      disc(ebony,x,1.093,z,.296,.014)
      if(i){
        const h=i===1?.228:.304
        disc(copper,x,1.103+h/2,z,.236,h)
        for(const s of signs)ring(gold,x+s*.247,1.015+h,z,.088,.051,.019)
        ball(brass,x,1.104+h,z,.244,.074,.244)
        ball(ebony,x,1.209+h,z,.049)
      }
    }
    break
  }
  default:throw new Error('Unknown manor prop '+kind)
  }
  models.set(key,root)
  return root.clone()
}
