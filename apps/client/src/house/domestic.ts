import type {Kit} from './kit'

const {PI,cos,sin}=Math
const bronze=0xb47c38,gold=0xffce72,copper=0xd26938,wax=0xffedcf,plum=0x751834
const walnut=0x482830,oak=0x793f31,iron=0x201921,toast=0xde8838
const jade=0x12767a,indigo=0x224062,china=0xf8f1dc
const ends=[-1,1]

// Details are anchored to the placed furnishings, in local metres. The
// occupied floor space is defined alongside the original pieces in plan.ts.
export function domestic(id:number,kit:Kit){
 if(id!==2&&id!==5&&id!==11&&id!==17)return
 const {box,ball,rod,ring,cyl,light,glow,support}=kit
 const dial=(x:number,y:number,z:number,r:number,h:number,c:number)=>cyl(x,y,z,r,h,c,0,PI/2)
 function bottle(x:number,y:number,z:number,c:number,s=1){
  cyl(x,y+.161*s,z,.104*s,.322*s,c)
  ball(x,y+.318*s,z,.104*s,.077*s,.104*s,c)
  cyl(x,y+.42*s,z,.044*s,.171*s,c)
  cyl(x,y+.510*s,z,.056*s,.055*s,bronze)
  cyl(x,y+.175*s,z,.106*s,.108*s,0xe7cda4)
 }
 function stack(x:number,y:number,z:number,n:number,c:number){
  for(let i=0;i<n;i++) {
   const h=y+.052*i
   cyl(x,h+.025,z,.209,.046,china)
   cyl(x,h+.039,z,.211,.01,i%2?c:bronze)
  }
 }
 function cloth(x:number,y:number,z:number,w:number,d:number,n:number,c:number){
  for(let i=0;i<n;i++){
   const a=.053*sin(i*7+x),h=y+.059+i*.119
   box(x+a,h,z,w,.113,d,i%3===1?c:china)
   // The woven stripes wrap across the visible folded edge.
   for(const s of ends)box(x+a+w*.32*s,h,z,.034,.118,d+.012,i%3===1?wax:c)
  }
 }
 function pendant(x:number,z:number,height:number){
  cyl(x,4.48,z,.191,.112,bronze)
  cyl(x,2.27+height/2,z,.026,4.54-height,iron)
  cyl(x,height+.19,z,.095,.23,bronze)
  ball(x,height+.054,z,.345,.187,.345,iron)
  cyl(x,height,z,.37,.054,copper)
  cyl(x,height-.038,z,.322,.033,china)
  glow(x,height-.135,z,.152,0xffdf96)
  light(x,height-.23,z,3.1)
 }
 if(id===2){
  // Massive range hood, stepped chimney, pot rack and cross-timbering.
  for(const z of [-5.9,-3,-.1,2.8,5.7]){
   box(-2.21,4.38,z,11.38,.29,.25,walnut)
   box(-2.21,4.225,z,11.37,.025,.235,oak)
   rod([-7.64,3.49,z],[-6.62,4.37,z],.126,walnut)
  }
  for(const x of [-5.67,-.47,3.29])box(x,4.46,0,.257,.26,13.53,oak)
  box(-7.29,3.83,-4.6,.72,1.55,1.55,iron)
  for(let i=0;i<5;i++){
   box(-7.13-i*.028,2.73+.105*i,-4.6,1.45-.137*i,.109,3.32-.33*i,i===0?iron:copper)
  }
  box(-7.127,2.71,-4.6,1.495,.046,3.34,gold)
  light(-6.12,.83,-5.26,2.15)
  for(const i of ends)for(const j of ends){
   const x=-2.85+.61*i,z=1.8+1.71*j
   cyl(x,3.96,z,.028,1.19,iron)
   ball(x,3.32,z,.077,.093,.077,gold)
  }
  for(const s of ends){
   box(-2.85+s*.61,3.421,1.8,.09,.097,3.5,iron)
   box(-2.85,3.421,1.8+s*1.71,1.19,.095,.09,bronze)
  }
  for(let i=-2;i<=2;i++){
   const z=1.8+i*.675,h=2.58+.09*cos(i*3),x=-2.85+(i%2?.38:-.38),r=.219+.05*cos(i*2)
   box(-2.85,3.435,z,1.18,.055,.058,iron)
   rod([x,3.43,z],[x,h+r*.68,z],.033,bronze)
   ring(x,3.366,z,.066,.089,gold,PI/2)
   cyl(x,h,z,r,.181,copper,PI/2,PI/2)
   cyl(x+.087,h,z,r*.9,.013,0x99432b,PI/2,PI/2)
   cyl(x+.097,h,z,r*.76,.012,0x68281d,PI/2,PI/2)
   ring(x+.096,h,z,r,r,gold,PI/2)
   if(i%2===0)for(let j=-2;j<=2;j++){
    const k=-2.49+.063*j
    rod([-2.49,3.43,z],[k,3.001,z+.04*j],.014,0x879634)
    ball(k,3.003+.04*cos(j*3),z+.04*j,.062,.18,.087,j%2?0x5a8944:0x839330)
   }
  }
  pendant(-2.85,-2.96,3.27)
  pendant(.83,2.8,3.33)
  // Pastry counter with cream stone top and duck-egg blue fronts.
  support(-.25,.49,-6.13,4.34,.98,.927,0x233f43)
  for(let j=-2;j<=2;j++){
   const x=-.25+j*.838
   box(x,.513,-5.643,.813,.837,.054,jade)
   box(x,.514,-5.611,.687,.719,.018,0x205960)
   ball(x+.203,.738,-5.566,.045,.045,.047,gold)
  }
  box(-.25,1.029,-6.12,4.4,.102,1,china)
  for(let j=0;j<2;j++){
   const y=1.95+j*.736
   box(-.25,y,-6.36,4.4,.081,.55,oak)
   box(-.25,y,-6.078,4.404,.041,.019,bronze)
   for(const s of ends)rod([-.25+s*1.87,y-.359,-6.67],[-.25+s*1.87,y,-6.185],.037,bronze)
   for(let i=0;i<6;i++){
    const x=-2.093+i*.342,c=[0x54785e,copper,plum,indigo][(i+j)%4]
    if((i+j)%3===0)bottle(x,y+.043,-6.329,c,.85)
    else{
     const h=.3+.099*cos(i+j)
     cyl(x,y+.042+h/2,-6.32,.132,h,c)
     cyl(x,y+.071+h,-6.32,.144,.058,bronze)
     box(x,y+.185,-6.186,.128,.097,.012,china)
    }
   }
   for(let k=0;k<3;k++){
    const x=.412+k*.547
    dial(x,y+.295,-6.415,.25,.069,china)
    dial(x,y+.295,-6.378,.202,.018,indigo)
    dial(x,y+.295,-6.361,.178,.018,china)
    dial(x,y+.295,-6.35,.082,.016,jade)
   }
  }
  box(-.035,1.113,-6.023,1.422,.066,.588,oak,-.115)
  ball(-.137,1.169,-6.04,.451,.09,.225,0xefcd90)
  rod([-.539,1.324,-5.98],[.336,1.324,-6.13],.076,toast)
  rod([-.653,1.324,-5.96],[.45,1.324,-6.15],.037,walnut)
  for(let i=0;i<3;i++){
   const z=-6.39+i*.28
   ball(-1.475,1.169,z,.388,.124,.139,toast)
   for(let j=-1;j<=1;j++)box(-1.475+.152*j,1.284-.009*j*j,z,.041,.018,.133,0xf6c475,.34)
  }
  bottle(1.357,1.08,-6.28,0x2a5d45)
  stack(1.066,1.08,-5.95,5,jade)
  stack(-4.354,1.5,6.1,4,indigo)
  cloth(-5.36,1.5,6.09,.725,.514,3,jade)
 }
 if(id===5){
  // A formal supper in progress. The red seats face the plates on both
  // sides of each table. Leave a long aisle between the two rows.
  for(const s of ends){
   const m=3.35*s
   for(const t of ends)for(const z of [-1.116,0,1.116]){
    const x=m+1.16*t,b=x+.276*t
    for(const a of ends)for(const k of ends){
     box(x+a*.25,.259,z+k*.25,.064,.513,.064,walnut,0,.064*k,-a*.07)
    }
    support(x,.502,z,.64,.143,.664,oak)
    box(x,.605,z,.618,.069,.637,plum)
    box(x,.57,z,.66,.019,.68,gold)
    for(const a of ends){
     box(b,.932,z+a*.299,.072,.794,.066,walnut)
     ball(b,1.323,z+a*.299,.046,.055,.046,bronze)
    }
    box(b,1.053,z,.054,.45,.589,walnut)
    box(b,1.069,z,.075,.35,.467,plum)
    box(b,1.278,z,.096,.055,.619,bronze)
    box(b,1.311,z,.092,.051,.457,oak)
    box(b,1.342,z,.084,.028,.296,bronze)
    for(const a of ends){
     box(b+a*.041,1.066,z,.013,.119,.119,gold,0,PI/4)
     box(b+a*.049,1.066,z,.011,.078,.078,walnut,0,PI/4)
    }
    // folded napkins and portions on the laid plates
    const u=m+t*.485
    if(z===0||s*t*z>0){
     cyl(u,1.007,z,.119,.032,0xd69547)
     ball(u,1.036,z,.098,.041,.092,plum)
     box(u,1.081,z,.056,.014,.102,0x659335,.55)
    }else{
     box(u,1.015,z,.18,.052,.253,china,.27)
     box(u,1.046,z,.183,.015,.058,bronze,.27)
    }
   }
   for(const t of ends) {
    const z=1.518*t
    bottle(m,.968,z,0x214037,.97)
    light(m,1.373,t*.883,.82)
   }
   const x=s*4.7
   stack(x+.76,1.50,6.19,6,indigo)
   for(let i=-1;i<=1;i++)bottle(x-.46+.33*i,1.5,6.219,i===0?jade:plum,.97+.13*i)
  }
  // Raised serving dishes under gilt cloches.
  for(const x of [3.97,4.72,5.47]){
   cyl(x,1.532,-6.196,.311,.064,china)
   ball(x,1.561,-6.196,.303,.252,.303,bronze)
   cyl(x,1.574,-6.196,.308,.024,gold)
   ball(x,1.837,-6.196,.052,.052,.052,gold)
  }
  for(const s of ends){
   const x=s*3.35
   for(const k of ends){
    box(x+k*1.44,4.517,0,.16,.166,11.3,walnut)
    box(x+k*1.44,4.422,0,.082,.033,11.3,bronze)
    box(x,4.52,4.23*k,2.85,.163,.175,walnut)
    box(x,4.424,4.23*k,2.85,.033,.084,bronze)
   }
   for(const z of [-2.75,0,2.75]){
    ring(x,4.519,z,1.03,1.03,gold,0,PI/2)
    ring(x,4.508,z,.898,.898,bronze,0,PI/2)
    for(let j=0;j<8;j++){
     const a=j*PI/4
     box(x+.541*cos(a),4.509,z+.541*sin(a),.428,.057,.16,bronze,-a)
    }
   }
  }
 }
 if(id===11){
  // Laundry overhead. Long drying rails and folded lengths suspended
  // from pulleys with the lower hems above head height.
  for(const z of [-5.7,-2.92,0,2.91,5.7]){
   box(0,4.49,z,15.52,.227,.203,0x5b4941)
   for(const s of ends)rod([s*7.57,3.79,z],[s*6.71,4.437,z],.082,oak)
  }
  pendant(.805,-2.92,3.405)
  pendant(.805,2.91,3.405)
  for(const z of [-4.48,5.267]){
   for(const s of ends){
    const x=-4.01+s*2.715
    dial(x,4.313,z,.15,.092,bronze)
    dial(x,4.313,z,.095,.109,walnut)
    cyl(x,4.533,z,.027,.236,bronze)
    cyl(x,3.955,z,.018,.716,0xe8c68c)
   }
   rod([-6.926,3.605,z],[-1.092,3.605,z],.038,bronze)
   for(let j=0;j<5;j++){
    const x=-6.236+j*1.1,h=1.16+.197*sin(j*3.93+z),c=[china,0xb1cae3,0xe3bdb5,0xeee0ba,china][j]
    for(let k=-3;k<=3;k++){
     const X=x+k*.1413,H=h+.023*cos(1.87*k),Z=z+.022*cos(2.44*k)
     box(X,3.643-H*.5+.0015*(k%2),Z,.145,H,.075,c,.21*sin(2.44*k))
     for(const a of [.092,.16])box(X,3.643-H+a,Z,.143,.025,.086,indigo,.21*sin(2.44*k))
    }
    for(const s of ends)box(x+s*.379,3.646,z,.039,.154,.136,oak,0,.18*s)
   }
  }
  // Willow laundry cart. Brass corner stays and an alternating weave
  // hold a pile of folded sheets, a rolled quilt and a hand towel.
  const X=-4.45,Z=-3.6
  support(X,.26,Z,3.33,.11,1.035,walnut)
  for(const s of ends){
   for(const t of ends){
    const x=X+s*1.554,z=Z+.438*t
    dial(x,.126,z,.124,.073,iron)
    dial(x,.126,z,.067,.08,bronze)
    box(x,.57,z,.051,.84,.051,bronze)
   }
   box(X,.551,Z+s*.473,3.28,.513,.069,0x98603a)
   box(X+s*1.591,.553,Z,.094,.542,.946,0x98603a)
   for(let i=0;i<8;i++){
    box(X,.338+.059*i,Z+s*.507,3.271,.028,.022,0xc18d53)
    box(X+s*1.637,.338+.059*i,Z,.018,.028,1,0xc18d53)
   }
   for(let j=-8;j<=8;j++)box(X+j*.187,.561,Z+s*.515,.035,.477,.019,0x805134)
   box(X,.819,Z+s*.484,3.33,.069,.089,oak)
   box(X+s*1.627,.82,Z,.089,.069,.924,oak)
  }
  box(X,.639,Z,3.071,.288,.871,china)
  cloth(X-1.025,.783,Z,.858,.849,3,indigo)
  cloth(X-.036,.783,Z,.89,.84,4,0xb67371)
  for(const i of [-1,0,1]){
   const x=X+1.017+i*.276
   dial(x,.922,Z,.136,.818,china)
   dial(x,.922,Z,.074,.832,0x84a4a4)
   dial(x,.922,Z,.036,.842,china)
  }
  box(X-.438,.673,Z+.543,.48,.498,.056,0x86b0ae)
  box(X-.438,.842,Z+.263,.482,.061,.611,0x86b0ae)
  for(const z of [-4.2,4.2]){
   for(let i=-1;i<=1;i++){
    const c=[0x779dba,0xd08271,0xb7a073][i+1]
    cloth(-7.194,1.5,z+i*.751,.505,.629,3+i,c)
   }
   // Three adjacent rolls of ticking and a stack of pillows.
   box(-7.43,2.337,z,.555,.067,2.65,oak)
   for(let i=0;i<5;i++){
    const a=z-1.053+i*.527,c=i%2?0xb9d5d4:wax
    cyl(-7.375,2.834,a,.197,.931,c)
    for(const y of [2.533,3.14])cyl(-7.375,y,a,.204,.039,indigo)
   }
   box(-7.43,3.331,z,.554,.062,2.65,oak)
   for(const s of ends){
    box(-7.464,2.636,z+s*1.283,.476,2.29,.069,walnut)
    for(const y of [3.46,3.675])ball(-7.423,y,z+s*.609,.284,.153,.591,china)
   }
  }
  for(let j=0;j<4;j++){
   const x=-4.296+.2*j
   cyl(x,1.104,4.165,.077,.272,[plum,jade,0x996530,indigo][j])
   for(const y of [.984,1.243])cyl(x,y,4.165,.086,.035,oak)
  }
 }
 if(id===17){
  // Repeated ivory ribs with a turquoise under-arch. Each pair follows
  // the same crown profile, with a broad flat crown over the bath.
  for(const z of [-5.334,-2.667,0,2.667,5.334]){
   for(const s of ends){
    for(let i=0;i<9;i++){
     const a=i*PI/18,b=(i+1)*PI/18
     const x=5.938+1.77*cos(a),y=3.011+1.5*sin(a)
     const X=5.938+1.77*cos(b),Y=3.011+1.5*sin(b)
     const w=Math.hypot(X-x,Y-y),r=s*Math.atan2(Y-y,X-x)
     box(s*(x+X)*.5,(y+Y)*.5,z,w+.029,.24,.307+.009*(i%2),i%2?0xe2ddcd:china,0,0,r)
     box(s*(x+X)*.5,(y+Y)*.5-.113,z,w+.024,.082,.142+.009*(i%2),jade,0,0,r)
    }
    box(s*7.632,2.936,z,.278,.174,.386,bronze)
   }
   {
    box(0,4.512,z,11.88,.244,.317,china)
    box(0,4.399,z,11.879,.083,.133,jade)
   }
  }
  // Spa taps with a swan-neck riser, rain head and petal bath.
  const x=3.98,z=3.65
  cyl(x+1.051,1.508,z,.034,1.154,bronze)
  for(let j=0;j<10;j++){
   const a=j*PI/10,b=(j+1)*PI/10
   rod([x+.664+.387*cos(a),2.078+.387*sin(a),z],[x+.664+.387*cos(b),2.078+.387*sin(b),z],.034,bronze)
  }
  ball(x+.277,2.098,z,.224,.093,.224,bronze)
  cyl(x+.277,2.041,z,.246,.057,gold)
  cyl(x+.277,2.009,z,.214,.011,0x397785)
  ball(x,.683,z,1.06,.061,.616,0x52b7bd)
  for(let i=0;i<26;i++){
   const a=i*2.4,r=.525+.415*cos(i*.76),d=.059+.033*sin(i*5)
   ball(x+.913*cos(a)*r,.732-.022*r,z+.541*sin(a)*r,d,d*.547,d*.896,i%4?0xe7feff:0xd96880)
  }
  light(x,2.58,z,-4.1)
  // Three hinged screens in bottle-green enamel, ribbed silk and brass.
  for(let i=-1;i<=1;i++){
   const Z=3.63+i*.977,X=2.07+(i===0?-.069:.069),a=.281*i
   support(X,.987,Z,.101,1.744,.983,jade,a)
   for(const s of ends){
    const x=X+.467*sin(a)*s,z=Z+.467*cos(a)*s
    cyl(x,1,z,.044,2,bronze)
    ball(x,2.03,z,.069,.069,.069,gold)
    box(X,.189+(s+1)*.826,Z,.126,.066,.976,bronze,a)
   }
   for(let j=-5;j<=5;j++){
    const d=.077*j
    box(X+d*sin(a),1.028,Z+d*cos(a),.119,1.514,.033,0x489490,a)
   }
   for(const s of ends){
    const u=X+s*.069*cos(a),v=Z-s*.069*sin(a)
    ring(u,1.049,v,.341,.493,gold,PI/2+a)
    ring(u,1.049,v,.283,.417,bronze,PI/2+a)
    for(let j=-1;j<=1;j++){
     const d=j*.125
     box(u+d*sin(a),1.069,v+d*cos(a),.024,.387,.063,china,a,.55*j)
    }
   }
  }
  support(5.65,.377,3.63,.49,.701,.811,indigo)
  box(5.65,.757,3.63,.613,.094,.931,china)
  for(const h of [.092,.681])box(5.65,h,3.63,.537,.046,.86,bronze)
  bottle(5.66,.804,3.858,plum,.73)
  bottle(5.683,.804,3.573,jade,.612)
  cyl(5.52,.845,3.356,.103,.082,bronze)
  for(let j=-1;j<=1;j++)cloth(5.221+.772*j,1.5,-6.224,.613,.541,3+j,jade)
  for(const a of [-1,1]){
   const X=3.513+.571*a
   cyl(X,2.287,6.454,.029,1.068,bronze)
   for(const y of [1.79,2.773])rod([X,y,6.432],[X,y,6.734],.031,bronze)
  }
  for(const y of [1.829,2.745]){
   rod([2.88,y,6.447],[4.146,y,6.447],.029,bronze)
   box(3.51,y-.388,6.398,.886,.853,.11,china)
   for(const k of [-1,1])box(3.51,y-.69+k*.049,6.397,.89,.039,.118,jade)
  }
 }
}
