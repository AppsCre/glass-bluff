// Original procedural portraits. Local forward is +Z. Each rigid part is one
// indexed mesh, including all its trim. No external asset request or skin solver.
import * as T from 'three'
import { CENTER_PIECE, SLOT_PIECES, type MirrorPiece } from '../house/mirror-shape'

type P = [number, number, number]
type Row = [number,number,number,string,number?,number?]
const {sin,cos,PI}=Math
const gold='#fab953', gleam='#ffeb9e', bronze='#99542b', ink='#181321', pearl='#ffedd1'
const v=(...p:P)=>new T.Vector3(...p)
const up=v(0,1,0)

// Horizontal rings of a garment. Optionally distort each point for seams,
// scallops, fabric folds, curved brims and puffs of the cap.
class Detail {
  p:number[]=[]
  c:number[]=[]
  i:number[]=[]
  form(rows:Row[], n=12, cut?:(p:T.Vector3,a:number,k:number)=>void, phase=0) {
    const base=this.p.length/3
    const q=v(0,0,0)
    rows.forEach(([y,rx,rz,hex,x=0,z=0],k)=>{
      const color=new T.Color(hex)
      for(let j=0;j<n;j++){
        const a=2*PI*j/n+phase
        q.set(x+rx*sin(a),y,z+rz*cos(a))
        cut?.(q,a,k)
        this.p.push(q.x,q.y,q.z)
        this.c.push(color.r,color.g,color.b)
        if(k) {
          const b=base+(k-1)*n, l=b+j, r=b+(j+1)%n
          this.i.push(l,r,l+n,l+n,r,r+n)
        }
      }
    })
  }
  oval(pos:P,r:P,hex:string,rot:P=[0,0,0],n=10,m=6) {
    const angle=new T.Euler(...rot)
    const rows:Row[]=[]
    for(let i=0;i<=m;i++){
      const a=PI*(i/m-.5)
      rows.push([r[1]*sin(a),r[0]*cos(a),r[2]*cos(a),hex])
    }
    const offset=v(...pos)
    this.form(rows,n,(p)=>p.applyEuler(angle).add(offset))
  }
  stroke(a:P,b:P,width:number,hex:string,end=width) {
    const start=v(...a), d=v(...b).sub(start), length=d.length()
    const quat=new T.Quaternion().setFromUnitVectors(up,d.normalize())
    this.form([[0,width,width,hex],[length,end,end,hex]],7,p=>p.applyQuaternion(quat).add(start))
  }
  medal(x:number,y:number,z:number,r:number,fox:boolean,color:string,pitch=0){
    const rows:Row[]=[[0,r,r,bronze],[.009,r,r,gold],[.018,r*.88,r*.88,gleam],
      [.018,r*.7,r*.7,gold],[.017,r*.63,r*.63,ink],[.021,r*.56,r*.56,color],[.036,0,0,pearl]]
    const q=new T.Quaternion().setFromAxisAngle(v(1,0,0),pitch),o=v(x,y,z)
    this.form(rows,fox?4:14,p=>p.applyQuaternion(q).add(o))
  }
  build(name:string,material:T.Material,parent:T.Object3D) {
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute(this.p,3))
    g.setAttribute('color',new T.Float32BufferAttribute(this.c,3))
    g.setIndex(this.i)
    g.computeVertexNormals()
    const part=new T.Mesh(g,material)
    part.castShadow=true
    part.name=name
    parent.add(part)
    return part
  }
}

export function createActor(seat:0|1) {
  const fox=seat===1
  const cloth=fox?'#f24226':'#00b8c7', edge=fox?'#ff9350':'#7fffe9'
  const velvet=fox?'#a71e23':'#006880', deep=fox?'#68162a':'#103b56'
  const hair=fox?'#8e3021':'#211e3a', curl=fox?'#d65727':'#393162'
  const skin=fox?'#ffc191':'#c47c55'
  const wool=new T.MeshStandardMaterial({vertexColors:true,roughness:.72,metalness:.03})
  const metal=new T.MeshStandardMaterial({vertexColors:true,roughness:.28,metalness:.14})
  const root=new T.Group(), upper=new T.Group()
  root.name=fox?'Fox':'Lark'
  root.add(upper)
  const torso=new Detail()
  torso.form([[.405,0,0,deep],[.42,.24,.18,deep],[.46,.24,.18,gold],[.485,.24,.18,velvet],
    [.62,.177,.136,cloth],[.63,.185,.15,ink],[.688,.192,.15,ink],[.696,.195,.15,gold],
    [.844,.229,.176,cloth],[.925,.226,.14,velvet],[.99,.108,.114,deep],[1,.001,.001,skin]])
  torso.medal(0,.652,.14,.055,fox,deep,PI/2)
  for(const side of [-1,1]){
    torso.stroke([side*.157,.913,.126],[side*.04,.694,.15],.027,pearl,.013)
    torso.oval([side*.22,.881,0],[.119,.082,.14],gold)
    torso.oval([side*.224,.903,0],[.12,.077,.143],edge)
    torso.oval([side*.257,.85,.107],[.027,.057,.024],gold)
  }
  // Pleated ivory ruff and enamel seal.
  for(let j=0;j<12;j++) {
    const a=PI*j/6
    torso.oval([.178*sin(a),.932,.156*cos(a)],[.078,.064,.073],j%2?pearl:'#f2c38c',[0,a,0],7,4)
  }
  torso.medal(0,.884,.221,.085,fox,cloth,1.13)
  torso.build('Embroidered waistcoat',wool,upper)

  const drape=new Detail()
  // Closed bell silhouette for Lark, two long points for Fox.
  drape.form([[.38,0,0,deep,0,-.22],[.37,.372,.29,deep,0,-.239],
    [.39,.403,.318,gold,0,-.23],[.411,.403,.32,gleam,0,-.23],[.42,.40,.318,velvet,0,-.229],
    [.45,.398,.317,cloth,0,-.22],[.48,.386,.315,edge,0,-.21],
    [.51,.38,.31,cloth,0,-.20],[.81,.324,.221,velvet,0,-.109],
    [.89,.298,.186,cloth,0,-.083],[.93,.259,.175,edge,0,-.061],
    [.96,.191,.14,velvet,0,-.04],[.96,0,0,deep]],48,(p,a,k)=>{
      if(k===0)return
      const hem=Math.max(0,1-(p.y-.365)/.5)
      const fold=.036*cos(8*a)*hem
      p.z+=fold*cos(a)
      p.x+=fold*sin(a)
      if(fox){
        const notch=Math.pow(Math.max(0,-cos(a)),20)*hem
        p.y+=.31*notch
        p.z+=.20*notch
      } else {
        p.y+=fold
      }
      p.y+=Math.max(0,cos(a))*.20*hem
      p.z-=.06*hem
    })
  // A compass rose stitched into Lark's folds. Interpolate the actual two
  // triangles of the cloth panel so the piping stays flush as the cape swings.
  if(!fox){
    function stitch(x:number,t:number):P{
      const u=24+x,j=Math.floor(u),a=u-j,b=3*(7*48+j)
      const coord=(i:number)=>{
        const p=drape.p,k=b+i
        return a+t<1?p[k]*(1-a-t)+p[k+3]*a+p[k+144]*t:
          p[k+147]*(a+t-1)+p[k+3]*(1-t)+p[k+144]*(1-a)
      }
      return [coord(0),coord(1)+.002,coord(2)-.004]
    }
    for(let j=0;j<8;j++){
      const a=j*PI/4,k=j%2?.61:1
      const p=stitch(.54*sin(a),.48+.072*cos(a))
      const mid=stitch(1.55*k*sin(a),.48+.197*k*cos(a))
      const tip=stitch(2.54*k*sin(a),.48+.329*k*cos(a))
      drape.stroke(p,mid,.018,gleam,.011)
      drape.stroke(mid,tip,.011,gold,.002)
      for(const side of [-1,1]){
        const b=a+side*PI/8
        drape.stroke(p,stitch(.54*sin(b),.48+.072*cos(b)),.005,gold)
      }
    }
    for(const side of [-1,1]){
      let last=stitch(0,.96)
      for(let x=1;x<=5;x++){
        const next=stitch(side*x,.96-.131*x)
        drape.stroke(last,next,.0065,gold)
        last=next
      }
      drape.oval(last,[.018,.023,.018],gleam,[0,0,0],6,4)
    }
  }
  const cape=drape.build(fox?'Forked train':'Scalloped cape',wool,upper)
  // Pivot the cloth at the back of the collar.
  cape.geometry.translate(0,-.93,.12)
  cape.position.set(0,.93,-.12)

  const face=new Detail()
  face.oval([0,0,-.035],[.264,.257,.245],hair,[0,0,0],16,10)
  face.oval([0,-.018,.042],[.231,.222,.214],skin,[0,0,0],18,10)
  for(const s of [-1,1]){
    face.oval([s*.217,-.025,.022],[.054,.074,.05],skin)
    face.oval([s*.23,-.101,.053],[.019,.043,.022],gleam)
    face.oval([s*.192,-.006,-.093],[.096,.2,.15],hair,[.21,0,s*.08])
    face.oval([s*.212,.064,.083],[.059,.12,.061],curl,[.48,0,s*.15])
    face.oval([s*.235,-.154,-.077],[.061,.103,.082],curl,[.46,0,-s*.1])
    // Gilt, upswept wing masks. Offset eye pupils create a clear gaze.
    const rot:P=[.1,s*.39,s*.20]
    face.oval([s*.1,.007,.223],[.139,.088,.042],gold,rot,12)
    face.oval([s*.1,.007,.229],[.132,.078,.045],deep,rot,12)
    face.oval([s*.093,.004,.268],[.056,.035,.019],pearl,rot)
    face.oval([s*.088,.003,.281],[.031,.037,.018],ink,rot)
    face.oval([s*.088-.008,.019,.297],[.009,.009,.007],'#fff9da',[0,0,0],6,4)
    face.stroke([s*.046,.057,.277],[s*.159,.082,.223],.008,gleam,.005)
    face.oval([s*.134,-.077,.196],[.045,.021,.012],fox?'#f68a6e':'#b15a46',[0,s*.54,0])
  }
  face.oval([0,-.055,.245],[.032,.035,.033],skin)
  face.stroke([-.041,-.113,.232],[0,-.12,.231],.006,'#79312a')
  face.stroke([0,-.12,.231],[.052,-.105,.23],.006,'#79312a',.003)
  face.oval([-.074,.136,.148],[.168,.079,.101],hair,[0,.15,.32])
  face.oval([.083,.14,.14],[.135,.062,.11],curl,[0,.13,-.28])
  if(!fox)face.oval([0,.055,-.25],[.15,.153,.137],hair)
  else for(let j=-1;j<=1;j++)face.oval([j*.121,-.067,-.201],[.106,.202,.111],j===0?hair:curl,[.70,0,j*.32])
  const head=face.build('Masquerade',wool,upper)

  const cap=new Detail()
  // Soft beret, pinched cavalier tricorn and a swept, two-sided feather.
  if(fox) {
    cap.form([[.144,0,0,deep],[.143,.228,.214,deep],[.17,.318,.308,velvet],
      [.189,.35,.339,gold],[.203,.347,.338,gleam],[.21,.335,.322,cloth],
      [.179,.304,.285,velvet],[.174,.24,.224,deep],[.205,.229,.206,cloth],
      [.264,.201,.187,cloth],[.279,.178,.16,edge],[.288,0,0,cloth]],30,(p,a,k)=>{
      const peak=cos(3*a)
      if(k>=2&&k<=6){
        p.x*=1+.205*peak
        p.z*=1+.205*peak
        p.y+=.041*(1-peak)
      }
    },PI/3)
  } else {
    cap.form([[.112,0,0,deep],[.113,.239,.237,deep],[.134,.252,.239,gold],
      [.157,.249,.236,velvet],[.161,.308,.285,velvet,-.014],
      [.18,.32,.292,edge,-.02],[.218,.313,.29,cloth,-.028],
      [.267,.267,.241,cloth,-.04],[.303,.164,.147,cloth,-.064],[.316,0,0,edge,-.079]],24)
  }
  const emblemX=fox?-.047:-.079
  cap.medal(emblemX,fox?.279:.307,.016,.097,fox,deep)
  // Two overlapping quills curve around one side, their split vanes swept backwards.
  for(let j=0;j<2;j++){
    const length=j===0?.44:.327
    const rows:Row[]=[]
    for(let i=0;i<=12;i++){
      const t=i/12, w=(.006+.086*Math.pow(sin(t*PI),.72))*(i===7||i===10?.7:1)
      rows.push([t*length,w*(j?.68:1),.017,t>.88?gleam:t>.49?(j?edge:pearl):edge])
    }
    cap.form(rows,8,(p,_a,k)=>{
      const t=k/12
      const dz=p.z
      p.z=.167-p.y+j*.035
      p.y=.183+dz+.143*sin(t*1.9)+j*.022
      p.x+=.186+.122*sin(t*2.15)+j*.044
    })
  }
  cap.medal(.204,.202,.169,.064,fox,cloth,.65)
  const hat=cap.build(fox?'Tricorn':'Beret',wool,head)
  hat.rotation.z=fox?.05:-.123
  head.position.set(0,1.147,.042)
  head.rotation.x=-.39

  const legs=[-1,1].map(s=>{
    const leg=new Detail()
    leg.form([[-.403,.074,.085,ink],[-.273,.084,.088,deep],[-.206,.102,.108,deep],
      [-.187,.102,.107,gold],[-.175,.096,.1,ink],[-.099,.11,.102,velvet],[.012,.093,.093,deep]])
    leg.oval([0,-.395,.036],[.099,.082,.158],ink)
    leg.oval([0,-.401,.05],[.1,.055,.151],'#472d35')
    leg.oval([0,-.366,.092],[.067,.02,.046],gold)
    const boot=leg.build('Boot',wool,root)
    boot.position.set(s*.125,.476,0)
    return boot
  })

  const arms=[-1,1].map(s=>{
    const sleeve=new Detail(), lower=new Detail(), glove=new Detail()
    sleeve.form([[0,.092,.098,deep],[.2,.125,.121,cloth],[.55,.13,.114,cloth],
      [.85,.089,.089,velvet],[.9,.094,.094,gold],[1,.068,.073,ink]])
    lower.form([[-.11,.075,.069,deep],[.39,.072,.074,deep],[.7,.088,.093,edge],
      [.75,.088,.093,gold],[.93,.081,.082,gleam],[1,.072,.079,pearl]])
    glove.oval([0,0,0],[.081,.076,.09],pearl)
    glove.oval([-s*.057,.031,.022],[.045,.04,.05],pearl)
    return {shoulder:v(s*.234,.876,.046), elbow:v(0,0,0),arm:sleeve.build('Puff sleeve',wool,upper),
      wrist:lower.build('Sleeve trim',wool,upper), hand:glove.build('Kid glove',wool,upper)}
  })
  const handle=new Detail()
  handle.stroke([0,0,-.15],[0,0,.204],.026,bronze,.032)
  for(const d of [-.144,.116,.171])handle.oval([0,0,d],[.043,.036,.038],gold)
  // Oval brass backing. Face normal is +Y. The grip remains inside the palm
  // through every transition. Three crown points identify the forward edge.
  const R=.329
  handle.form([[-.043,0,0,bronze],[-.035,.143,.16,bronze],[-.014,.186,.211,gold],
    [.012,.195,.216,bronze],[.029,.191,.21,gleam],[.035,.181,.198,gold],
    [.029,.167,.185,bronze],[.025,.157,.172,ink]],24,p=>{p.z+=R})
  handle.medal(0,-.04,R,.095,fox,deep,PI)
  for(const i of [-1,0,1])handle.oval([i*.052,.006,.541-Math.abs(i)*.021],[.023,.022,i===0?.046:.03],gleam,[0,.35*i,0],6,4)
  const grip=handle.build('Hand glass',metal,arms[0].hand)
  // Deep dark matte recessed backing inside the original brass frame so missing
  // areas read unmistakably hollow with high contrast against the silver glass.
  const recess=new Detail()
  recess.form([[.021,.157,.173,'#241a17'],[.022,0,0,'#1b1311']],28)
  const cavity=recess.build('mirror_recess',new T.MeshStandardMaterial({vertexColors:true,roughness:.96,metalness:0}),grip)
  cavity.castShadow=false
  cavity.position.z=R

  // Single agreed glass plane (y = .030): 1 broad permanent center + 3 exact-edge
  // interlocking outer pieces from mirror-shape.ts (zero extra seams).
  const RX=.156, RZ=.172
  const silver=new T.MeshBasicMaterial({vertexColors:true})
  const paneMat=new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide})
  const edgeMat=new T.LineBasicMaterial({color:0xf4ffff,transparent:true,opacity:.92})
  function buildMirrorPiece(piece:MirrorPiece, colEdge:string, colCenter:string){
    const cE=new T.Color(colEdge), cC=new T.Color(colCenter)
    const pos:number[]=[], col:number[]=[], idx:number[]=[]
    const edgePos:number[]=[]
    for(const [u,v] of piece.points){
      const x=u*RX, z=v*RZ
      const rad=Math.min(1,Math.hypot(u,v))
      // Gentle diagonal window-light sheen gradient across the single plane.
      const sheen=Math.max(0,Math.min(1,.5+.38*(v*.7-u*.5)))
      const c=cE.clone().lerp(cC,sheen*(1-.22*rad))
      pos.push(x,.030,z)
      col.push(c.r,c.g,c.b)
      edgePos.push(x,.032,z)
    }
    for(const [a,b,c] of piece.triangles)idx.push(a,b,c)
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute(pos,3))
    g.setAttribute('color',new T.Float32BufferAttribute(col,3))
    g.setIndex(idx);g.computeVertexNormals()
    const m=new T.Mesh(g,paneMat)
    m.name='mirror_'+piece.id;m.castShadow=false;m.position.z=R
    const eg=new T.BufferGeometry()
    eg.setAttribute('position',new T.Float32BufferAttribute(edgePos,3))
    const outline=new T.LineLoop(eg,edgeMat)
    m.add(outline)
    grip.add(m)
    return m
  }
  const centerPane=buildMirrorPiece(CENTER_PIECE,'#9cbcc4','#f6ffff')
  const slotPanes=SLOT_PIECES.map(piece=>buildMirrorPiece(piece,'#8db2bc','#effcff'))
  // Exact-shape breakaway clone per removable slot: detaches straight out of its exact gap!
  const breakPanes=SLOT_PIECES.map(piece=>{
    const m=buildMirrorPiece(piece,'#b4dce6','#ffffff')
    m.name='mirror_breakaway_'+piece.id
    m.visible=false
    return m
  })
  let breakSlot=-1, breakAge=0
  const BREAK_DUR=.85
  function triggerBreakaway(slotIndex:number){
    if(slotIndex<0||slotIndex>=3)return
    breakSlot=slotIndex;breakAge=0
  }

  // Keep original mirror_socket reference for classic Soirée compatibility (hidden in Shard Race).
  const lens=new Detail()
  lens.form([[.025,.16,.176,'#72a7ba'],[.03,.138,.155,'#c5f8ff'],[.032,0,0,'#f5fff7']],28)
  const mirror=lens.build('mirror_socket',silver,grip)
  mirror.castShadow=false
  mirror.position.z=R

  // Distinct loose shard prop held in the right hand when carrying an unfitted shard.
  const shardGeo=new T.OctahedronGeometry(.115,0)
  shardGeo.scale(.62,1.38,.22)
  const shardMat=new T.MeshStandardMaterial({
    color:0xd8ffff,emissive:0x4cc4d4,emissiveIntensity:.65,roughness:.12,metalness:.35
  })
  const carriedShard=new T.Mesh(shardGeo,shardMat)
  carriedShard.name='carried_shard'
  carriedShard.position.set(0,.09,.08)
  carriedShard.rotation.set(.35,.25,-.28)
  carriedShard.visible=false
  arms[1].hand.add(carriedShard)

  const delta=v(0,0,0)
  function bone(b:T.Mesh,a:T.Vector3,end:T.Vector3){
    delta.subVectors(end,a)
    b.position.copy(a)
    b.scale.y=delta.length()
    b.quaternion.setFromUnitVectors(up,delta.normalize())
  }

  let gait=0, move=0, lift=0, sit=0, fitBlend=0
  function update(
    facing:number,open:number,speed:number,time:number,dt:number,
    seated=false,vy=0,reach=0,
    shardMode=false,fitted=3,carrying=false,fitProgress=0
  ) {
    root.rotation.y=PI/2-facing
    const u=T.MathUtils.clamp(open/10,0,1)
    const target=u*(2-u)
    const elapsed=Math.min(.067,Math.max(0,dt))
    lift=open||!elapsed?target:Math.max(0,lift-elapsed*12)
    fitBlend=T.MathUtils.damp(fitBlend,fitProgress>0?1:0,16,elapsed||.016)
    const activeGlow=open||fitProgress>0
    silver.color.set(activeGlow?'#ffffff':'#47454c')
    paneMat.color.set(activeGlow?'#ffffff':'#c4d8de')
    // Toggle classic full lens vs modular Shard Race slots on the same brass frame.
    mirror.visible=!shardMode
    cavity.visible=shardMode
    centerPane.visible=shardMode
    for(let k=0;k<3;k++)slotPanes[k].visible=shardMode&&fitted>k
    // Animate exact-shape one-piece breakaway detaching straight out of its gap.
    if(breakSlot>=0){
      breakAge+=elapsed
      if(!shardMode||breakAge>=BREAK_DUR){
        breakPanes[breakSlot].visible=false
        breakSlot=-1
      }else{
        const k=breakAge/BREAK_DUR
        const ease=1-Math.pow(1-k,2.4)
        const piece=SLOT_PIECES[breakSlot]
        const bm=breakPanes[breakSlot]
        bm.visible=true
        bm.position.set(piece.outward[0]*.24*ease, .095*Math.sin(k*PI*.85)+.04*ease, R+piece.outward[1]*.22*ease)
        bm.rotation.set(.28*ease, -.32*ease, -.48*ease*Math.sign(piece.outward[0]||1))
        bm.scale.setScalar(1-.14*k*k)
      }
    }
    for(let k=0;k<3;k++)if(k!==breakSlot)breakPanes[k].visible=false
    carriedShard.visible=shardMode&&carrying
    if(carriedShard.visible){
      carriedShard.rotation.y=.25+sin(time*3.2)*.18
      shardMat.emissiveIntensity=.55+fitProgress*.85+.18*sin(time*5.5)
    }

    move=open||fitProgress>0?0:T.MathUtils.damp(move,speed,24,elapsed)
    gait+=elapsed*4*PI*speed
    const stride=sin(gait)*move, step=Math.abs(cos(gait))*move
    sit=T.MathUtils.damp(sit,seated?1:0,16,elapsed)
    const leap=Math.min(1,Math.abs(vy)*.29),pull=Math.sin(PI*reach/12)
    const breath=.007*sin(time*2.2+seat)
    upper.position.y=breath+.041*step-.023*target+.132*sit-.018*fitBlend
    upper.rotation.x=.063*move+.18*leap+.33*pull-.088*sit+.14*fitBlend
    head.rotation.x=-.39+.053*move+.014*sin(time*2.6)+.023*target+.22*fitBlend
    head.rotation.z=.022*stride
    cape.rotation.x=.49*leap-.51*sit+.295*move+.05*step+.024*sin(time*1.98+seat)
    cape.rotation.z=.09*stride
    for(let i=0;i<2;i++){
      const s=i?1:-1
      const boot=legs[i]
      boot.position.x=s*(.125+.072*target+.03*fitBlend)
      boot.position.z=s*stride*.229+s*.057*target+.218*sit
      boot.position.y=.476+.142*sit+.084*leap+.094*Math.max(0,s*cos(gait))*move
      boot.rotation.x=-s*stride*.27-.74*sit+leap*(i?.51:.86)
      boot.rotation.y=s*(.092+.22*target)
      const {arm,wrist,elbow,hand,shoulder}=arms[i]
      const p=hand.position
      if(i===0){
        p.set(-.366+.347*lift,.584+.393*lift+.07*step,.168+.327*lift+stride*.118)
        elbow.set(-.385-.043*sin(lift*PI),.703+.101*lift,.018+.247*lift)
        if(fitBlend>.001){
          // Bring brass mirror frame centered in front of chest for clear seating visibility.
          p.x=T.MathUtils.lerp(p.x,-.11,fitBlend)
          p.y=T.MathUtils.lerp(p.y,.80,fitBlend)
          p.z=T.MathUtils.lerp(p.z,.36,fitBlend)
          elbow.x=T.MathUtils.lerp(elbow.x,-.32,fitBlend)
          elbow.y=T.MathUtils.lerp(elbow.y,.74,fitBlend)
          elbow.z=T.MathUtils.lerp(elbow.z,.16,fitBlend)
        }
      }else{
        const carryLift=shardMode&&carrying?1:0
        p.set(.343-.197*lift,.585+.27*lift+.094*step+.14*carryLift,.153+.245*lift-stride*.294+.13*carryLift)
        elbow.set(.347+.024*lift,.689+.06*lift,.027+.143*lift-stride*.114)
        if(fitBlend>.001){
          // Guide carried shard smoothly onto the mirror face as fitProgress climbs 0 -> 1.
          const seatEase=fitProgress*fitProgress*(3-2*fitProgress)
          p.x=T.MathUtils.lerp(p.x,T.MathUtils.lerp(.12,-.03,seatEase),fitBlend)
          p.y=T.MathUtils.lerp(p.y,T.MathUtils.lerp(.94,.86,seatEase),fitBlend)
          p.z=T.MathUtils.lerp(p.z,T.MathUtils.lerp(.38,.44,seatEase),fitBlend)
          elbow.x=T.MathUtils.lerp(elbow.x,.29,fitBlend)
          elbow.y=T.MathUtils.lerp(elbow.y,.77,fitBlend)
          elbow.z=T.MathUtils.lerp(elbow.z,.18,fitBlend)
        }
      }
      p.x+=s*.173*leap
      p.y+=.257*leap+.112*sit
      p.z+=.162*sit
      if(i===1){p.z+=pull*.494;elbow.z+=pull*.22;p.y+=pull*.205}
      bone(arm,shoulder,elbow)
      bone(wrist,elbow,p)
    }
    grip.rotation.x=T.MathUtils.lerp(1.966-2.37*lift,.32,fitBlend)
  }
  update(0,0,0,0,0)
  return {root,mirror,update,triggerBreakaway}
}
