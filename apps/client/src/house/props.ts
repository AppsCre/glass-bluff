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
  const drawer=(x:number,y:number,z:number,w:number,h:number,c=wood)=>{
    const first=root.children.length
    box(bark,x,y,z,w,h,.052)
    box(c,x,y,z+.025,w-.048,h-.04,.045)
    box(brass,x,y,z+.049,w-.095,h-.081,.008)
    box(c,x,y,z+.054,w-.12,h-.106,.009)
    for(const a of w>.91?signs:[0]){
      ball(brass,x+w*.28*a,y,z+.063,.06,.048,.014)
      ball(gold,x+w*.28*a,y,z+.092,.035,.035,.034)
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
    sides((s,t)=>leg(s*1.22,t*.374,.235,bark,.083))
    box(wood,0,.243,0,2.89,.157,1.028,true)
    box(gold,0,.27,.51,2.67,.027,.024)
    box(deep,0,.691,-.4,2.77,.817,.289,true)
    // Stitched diamonds taper inward around each button.
    const back=(u:number,v:number):P=>{
      const a=10*u,b=v*3
      const dart=pow(abs(cos(PI*a)*cos(PI*b)),6)
      const seam=pow(Math.max(abs(cos(PI*(a+b))),abs(cos(PI*(a-b)))),16)
      return [(u-.5)*2.56,.41+v*.74+.049*v*cos(u*tau*2),
        -.125-v*.043-.062*dart-.021*seam]
    }
    mesh(surface(60,24,back),sea)
    mesh(surface(30,1,(u,v)=>{
      const [x,y,z]=back(u,1)
      return [x,y-v*.112,z-v*.282]
    }),deep)
    for(let j=0;j<20;j++)rod(gold,back(j/20,1),back((j+1)/20,1),.021)
    for(let i=0;i<=10;i++)for(const j of [1,2]){
      const [x,y,z]=back(i/10,j/3)
      ball(brass,x,y,z+.011,.025,.025,.018)
    }
    for(const s of signs){
      box(sea,s*.584,.429,.143,1.158,.254,.808,true)
      box(gold,s*.584,.423,.546,1.058,.012,.007)
      box(deep,s*1.318,.464,.04,.31,.48,.922,true)
      const x=1.318*s
      disc(sea,x,.734,.006,.181,.989).rotation.x=PI/2
      ring(gold,x,.734,.506,.131,.131,.015)
      ball(brass,x,.734,.511,.061,.061,.022)
      box(s===1?ruby:deep,s*.935,.75,.051,.425,.441,.215,true).rotation.set(-.19,.09,-s*.29)
      ball(gold,s*.935,.75,.164,.02)
    }
    box(sea,0,1.054,-.292,2.55,.168,.25,true)
    break
  }
  case 'bed':{
    box(bark,0,.334,0,3.09,.418,3.738)
    box(gold,0,.407,0,3.134,.045,3.744)
    const bedding=root.children.length
    box(ivory,0,.623,0,3.019,.333,3.659,true)
    box(ruby,0,.646,.481,3.106,.377,2.76,true)
    box(wine,0,.806,1.174,3.125,.102,.692,true)
    for(const z of [.916,1.438])box(gold,0,.862,z,3.052,.012,.044)
    for(const part of root.children.slice(bedding))part.userData.bedding=true
    box(wood,0,1.028,-1.774,3.061,1.75,.195,true)
    box(brass,0,1.293,-1.658,2.86,1.002,.075,true)
    box(wine,0,1.303,-1.623,2.77,.914,.117,true)
    sun(0,1.43,-1.55,.253)
    for(const s of signs){
      box(ivory,.665*s,.916,-1.257,1.261,.314,.741,true).rotation.x=.16
      box(wine,.596*s,1.058,-.931,.847,.433,.341,true).rotation.x=-.236
    }
    if(room===15){
      // Lower travelling bed with a rolled footboard and cane inlay.
      for(const s of signs){
        box(grain,0,s<0?1.42:.648,1.78*s,3.099,s<0?.98:.696,.152,true)
        rod(brass,[-1.546,s<0?1.967:1.04,1.782*s],[1.546,s<0?1.967:1.04,1.782*s],.057)
        for(let j=-10;j<=10;j++)box(gold,j*.131,.626,1.874,.028,.486,.034).rotation.z=.22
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
      mesh(surface(40,9,drape),t<0?wine:ruby)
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
        mesh(surface(60,3,swag),ruby)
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
