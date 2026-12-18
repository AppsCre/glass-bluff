import * as T from 'three'
import {HEIGHT,center,facade,fittings,mirrors,pieces,roomId,rooms,stairs} from '../../../../packages/manor/plan'
import {HOLD,HZ,contact,drawers,type Person} from '../../../../packages/manor/sim'
import {random} from '../materials'

const {PI,sin,cos,min,max,abs,atan2}=Math
const tmpA=new T.Vector3(),tmpB=new T.Vector3(),tmpC=new T.Vector3(),tmpDir=new T.Vector3()
const tmpMat=new T.Matrix4(),tmpQuat=new T.Quaternion(),tmpScale=new T.Vector3()
const upVec=new T.Vector3(0,1,0)

// ── 1. Mirror Optical Glass & Antique Mercury Shader ────────────────────────
// Sits 1.2 cm in front of every wall mirror on layer 1 (never recurses into
// Reflector cameras). Live mirrors get translucent Fresnel glass sheen, beveled
// edge catchlights, angle-driven silk sweep, and a focal caustic burst on lock.
// Inactive distant mirrors get deep parallax antique-mercury reflections instead
// of a flat blue gradient.
const mirrorVert=`
varying vec2 vUv;
varying vec3 vWorld;
varying vec3 vNormal;
void main(){
 vUv=uv;
 vec4 wp=modelMatrix*vec4(position,1.);
 vWorld=wp.xyz;
 vNormal=normalize(mat3(modelMatrix)*normal);
 gl_Position=projectionMatrix*viewMatrix*wp;
}
`
const mirrorFrag=`
varying vec2 vUv;
varying vec3 vWorld;
varying vec3 vNormal;
uniform float uTime;
uniform float uLive;
uniform float uFocus;
uniform float uLock;
uniform vec2 uHitUv;
uniform vec2 uSize;
uniform float uReduced;

float hash(vec2 p){
 vec3 p3=fract(vec3(p.xyx)*.1031);
 p3+=dot(p3,p3.yzx+33.33);
 return fract((p3.x+p3.y)*p3.z);
}
float noise(vec2 p){
 vec2 i=floor(p),f=fract(p);
 f=f*f*(3.-2.*f);
 return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),mix(hash(i+vec2(0.,1.)),hash(i+1.),f.x),f.y);
}

void main(){
 vec3 V=normalize(cameraPosition-vWorld);
 vec3 N=normalize(vNormal);
 float nv=clamp(dot(N,V),0.,1.);
 float fresnel=pow(1.-nv,3.2);

 // Real metric distance from all 4 glass edges for a crisp 5cm antique bevel.
 vec2 mPos=vUv*uSize;
 vec2 edgeDist=min(mPos,uSize-mPos);
 float minEdge=min(edgeDist.x,edgeDist.y);
 float bevel=smoothstep(.085,.042,minEdge)*(1.-smoothstep(.018,.003,minEdge));
 float innerRim=smoothstep(.022,.004,minEdge);
 float foxing=smoothstep(.26,.0,minEdge)*(.55+.45*noise(vUv*14.));

 // Angle-coupled diagonal specular silk sheen (glides realistically as player walks).
 vec3 R=reflect(-V,N);
 float sweepCoord=vUv.x*.85+vUv.y*.55+dot(R,vec3(.55,.25,.55))*.9;
 float sweep1=pow(max(0.,cos((sweepCoord+uTime*.035*(1.-uReduced))*6.28318)),18.)*.24;
 float sweep2=pow(max(0.,cos((sweepCoord*1.7-.42-uTime*.02*(1.-uReduced))*6.28318)),28.)*.18;
 float shimmer=(sweep1+sweep2)*(.45+.55*fresnel);

 // Micro-imperfection patina so the glass reads as antique hand-silvered mercury.
 float patina=noise(vUv*vec2(9.,11.)+vec2(1.7,3.1))*.5+noise(vUv*vec2(27.,31.))*.5;
 float antiqueEdge=foxing*(.38+.32*patina);

 vec3 col=vec3(0.);
 float alpha=0.;

 if(uLive<.5){
  // Distant / inactive mirror: deep smoked antique-mercury glass with warm chandelier glints & bevel shine.
  float horizon=smoothstep(-.35,.55,R.y);
  vec3 darkGlass=mix(vec3(.028,.048,.058),vec3(.085,.135,.165),horizon);
  float warmA=pow(max(0.,dot(R,normalize(vec3(.42,.38,.82)))),12.);
  float warmB=pow(max(0.,dot(R,normalize(vec3(-.55,.32,.77)))),16.);
  float warmC=pow(max(0.,dot(R,normalize(vec3(.08,.55,.83)))),8.);
  float coolMoon=pow(max(0.,dot(R,normalize(vec3(.12,.68,-.72)))),10.);
  vec3 refl=darkGlass
   +vec3(1.25,.76,.32)*(warmA*.52+warmB*.40+warmC*.22)
   +vec3(.34,.68,.92)*(coolMoon*.22)
   +vec3(.82,.94,.92)*(fresnel*.42+shimmer*1.35);
  refl*=1.-antiqueEdge*.62;
  refl+=vec3(.96,.90,.74)*bevel*(.48+fresnel*.55);
  refl+=vec3(1.05,.86,.52)*innerRim*.42;
  col=refl;
  alpha=1.;
 }else{
  // Active planar Reflector overlay: gleaming translucent optical glass, crisp bevel & silky angle sheen.
  vec3 glassTint=mix(vec3(.88,.96,.98),vec3(1.05,.92,.64),uLock*.65+uFocus*.25);
  col+=glassTint*(fresnel*.34+shimmer*1.25);
  col+=vec3(.98,.94,.82)*bevel*(.44+fresnel*.55);
  col+=vec3(1.08,.88,.54)*innerRim*(.34+uFocus*.45+uLock*.75);
  alpha=clamp(fresnel*.28+shimmer*.68+bevel*.42+innerRim*.45,0.,.84);
 }

 // Focal caustic shimmer when aiming/locking through THIS mirror.
 if(uFocus>.001||uLock>.001){
  vec2 delta=(vUv-uHitUv)*uSize;
  float dist=length(delta);
  float ang=atan(delta.y,delta.x);
  float pulse=.78+.22*sin(uTime*8.5*(1.-uReduced));
  float core=exp(-dist*dist*6.5)*(.32*uFocus+.95*uLock);
  float ringR=mix(.46,.14,uLock);
  float ring=exp(-pow((dist-ringR)*11.,2.))*uLock*1.25;
  float rays=pow(max(0.,cos(ang*4.+uTime*1.8*(1.-uReduced))),10.)*exp(-dist*3.2)*uLock*.95;
  float edgeGlow=smoothstep(.16,.0,minEdge)*(.22*uFocus+.85*uLock)*pulse;
  vec3 magicCol=mix(vec3(.55,1.05,1.0),vec3(1.45,1.12,.52),uLock);
  col+=magicCol*(core+ring+rays+edgeGlow);
  alpha=max(alpha,clamp((core+ring+rays+edgeGlow)*.85,0.,.92));
 }

 gl_FragColor=vec4(col,alpha);
}
`

// ── 2. Optical Lamp Corona + 4-Point Crystal Starburst Shader ───────────────
// One instanced draw call for every chandelier candle, wall sconce, newel
// lantern, and pendant in the manor. Soft Gaussian atmospheric mist + warm
// incandescent core + subtle crystal star diffraction, near-camera faded.
const coronaVert=`
attribute vec4 aData; // xyz = world pos, w = base radius
attribute vec4 aStyle; // x = phase, y = starStrength, z = warmth(0=cool,1=warm), w = intensity
varying vec2 vUv;
varying float vAlpha;
varying float vStar;
varying float vWarm;
varying float vFlicker;
uniform float uTime;
uniform float uReduced;

void main(){
 vUv=uv;
 vec3 worldPos=aData.xyz;
 float radius=aData.w;
 float phase=aStyle.x;
 vStar=aStyle.y;
 vWarm=aStyle.z;

 float flick=1.;
 if(uReduced<.5){
  flick=1.+.07*sin(uTime*5.3+phase)+.045*sin(uTime*10.7+phase*2.1)+.025*cos(uTime*16.3+phase*3.7);
 }
 vFlicker=flick;

 vec4 mvCenter=viewMatrix*vec4(worldPos,1.);
 float dist=-mvCenter.z;
 float nearFade=smoothstep(.55,1.8,dist);
 float farFade=1.-smoothstep(18.,38.,dist);
 vAlpha=nearFade*farFade*aStyle.w;

 float scaled=radius*(.94+.06*flick);
 vec4 mvPos=mvCenter+vec4(position.xy*scaled,0.,0.);
 gl_Position=projectionMatrix*mvPos;
}
`
const coronaFrag=`
varying vec2 vUv;
varying float vAlpha;
varying float vStar;
varying float vWarm;
varying float vFlicker;

void main(){
 vec2 p=(vUv-.5)*2.;
 float r2=dot(p,p);
 if(r2>1.)discard;
 float r=sqrt(r2);

 // Wide velvety atmospheric mist + bright incandescent core.
 float mist=exp(-r2*4.5)*.34;
 float core=exp(-r2*28.)*.78;

 // Delicate optical 4-point crystal diffraction + whisper anamorphic horizontal streak.
 float crossStar=(exp(-abs(p.y)*24.)*exp(-abs(p.x)*3.6)+exp(-abs(p.x)*24.)*exp(-abs(p.y)*4.2))*.38*vStar;
 float streak=exp(-abs(p.y)*20.)*exp(-abs(p.x)*2.2)*.26*vStar;

 float energy=(mist+core+crossStar+streak)*vAlpha*vFlicker;
 vec3 warmMist=vec3(1.05,.52,.17);
 vec3 warmCore=vec3(1.55,1.22,.75);
 vec3 coolMist=vec3(.42,.82,1.08);
 vec3 coolCore=vec3(1.1,1.45,1.55);

 vec3 colMist=mix(coolMist,warmMist,vWarm);
 vec3 colCore=mix(coolCore,warmCore,vWarm);
 vec3 col=mix(colMist,colCore,clamp(core*1.15+streak,0.,1.));
 // Smooth edge zeroing; output alpha=1 for AdditiveBlending (no double premultiply).
 float edgeMask=smoothstep(1.,.62,r);
 gl_FragColor=vec4(col*energy*edgeMask,1.);
}
`

// ── 3. Volumetric Moonlight Window Shafts Shader ────────────────────────────
const shaftVert=`
varying vec2 vUv;
varying vec3 vWorld;
varying vec3 vNormal;
void main(){
 vUv=uv;
 vec4 wp=modelMatrix*vec4(position,1.);
 vWorld=wp.xyz;
 vNormal=normalize(mat3(modelMatrix)*normal);
 gl_Position=projectionMatrix*viewMatrix*wp;
}
`
const shaftFrag=`
varying vec2 vUv;
varying vec3 vWorld;
varying vec3 vNormal;
uniform float uTime;
uniform float uReduced;

float hash(vec2 p){
 vec3 p3=fract(vec3(p.xyx)*.1031);
 p3+=dot(p3,p3.yzx+33.33);
 return fract((p3.x+p3.y)*p3.z);
}
float noise(vec2 p){
 vec2 i=floor(p),f=fract(p);
 f=f*f*(3.-2.*f);
 return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),mix(hash(i+vec2(0.,1.)),hash(i+1.),f.x),f.y);
}

void main(){
 vec3 V=normalize(cameraPosition-vWorld);
 // Soft view-angle fade so crossed light planes never show hard side edges.
 float viewFade=pow(abs(dot(normalize(vNormal),V)),1.35);
 float distFade=smoothstep(1.1,3.2,length(cameraPosition-vWorld));
 // Soft fade on all 4 edges + natural length decay from window down to floor.
 float across=sin(vUv.x*3.14159);
 across=pow(max(0.,across),1.6);
 float along=smoothstep(0.,.14,vUv.y)*pow(max(0.,1.-vUv.y),1.45);

 // Subtle drifting moonlit dust wisps inside the shaft.
 float t=uTime*(1.-uReduced);
 float wisp=.65+.35*noise(vec2(vUv.x*5.5+t*.06,vUv.y*3.2-t*.09));
 float rays=.72+.28*sin(vUv.x*18.+vWorld.x*.4);

 float alpha=across*along*viewFade*distFade*wisp*rays*.115;
 vec3 col=mix(vec3(.34,.68,1.02),vec3(.72,.90,1.15),along*.5);
 gl_FragColor=vec4(col*alpha,1.);
}
`

// ── 4. Procedural Volumetric Hearth Fire Shader (Replaces Solid Orange Cones) ─
const fireVert=`
varying vec2 vUv;
varying vec3 vWorld;
void main(){
 vUv=uv;
 vec4 wp=modelMatrix*vec4(position,1.);
 vWorld=wp.xyz;
 gl_Position=projectionMatrix*viewMatrix*wp;
}
`
const fireFrag=`
varying vec2 vUv;
varying vec3 vWorld;
uniform float uTime;
uniform float uSeed;
uniform float uReduced;

float hash(vec2 p){
 vec3 p3=fract(vec3(p.xyx)*.1031);
 p3+=dot(p3,p3.yzx+33.33);
 return fract((p3.x+p3.y)*p3.z);
}
float noise(vec2 p){
 vec2 i=floor(p),f=fract(p);
 f=f*f*(3.-2.*f);
 return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),mix(hash(i+vec2(0.,1.)),hash(i+1.),f.x),f.y);
}
float fbm(vec2 p){
 float s=0.,a=.52;
 for(int i=0;i<4;i++){s+=a*noise(p);p=p*2.07+vec2(1.3,2.7);a*=.5;}
 return s;
}

void main(){
 float t=uTime*(1.-uReduced*.75);
 vec2 uv=vUv;
 // Tapered flame silhouette with scrolling upward FBM turbulence.
 float x=abs(uv.x-.5)*2.;
 float n=fbm(vec2(uv.x*4.2+uSeed,uv.y*3.4-t*2.9));
 float n2=fbm(vec2(uv.x*8.5-uSeed*1.7,uv.y*6.2-t*4.6));
 float sway=(n-.5)*.28*uv.y;
 float width=mix(.98,.24,pow(uv.y,.75));
 float shape=1.-smoothstep(width*.22,width,abs((uv.x-.5+sway)*2.));
 float heightMask=smoothstep(0.,.10,uv.y)*smoothstep(1.,.18,uv.y+(n-.44)*.48);
 float heat=clamp(shape*heightMask*(.88+.65*n2),0.,1.6);
 if(heat<.04)discard;

 // Physically inspired blackbody flame gradient: deep crimson -> amber -> white-gold core.
 vec3 col=mix(vec3(.95,.14,.02),vec3(1.55,.56,.08),smoothstep(.08,.45,heat));
 col=mix(col,vec3(2.4,1.6,.72),smoothstep(.42,.92,heat));
 col=mix(col,vec3(3.1,2.65,1.95),smoothstep(.86,1.3,heat)*(1.-uv.y*.7));
 float alpha=clamp(heat*.95,0.,1.)*smoothstep(1.,.72,x);
 gl_FragColor=vec4(col*alpha,1.);
}
`

// ── 5. Rising Bath Steam / Sanctuary Veil / Fountain Mist Shaders ───────────
const veilVert=`
varying vec2 vUv;
varying vec3 vWorld;
varying vec3 vNormal;
void main(){
 vUv=uv;
 vec4 wp=modelMatrix*vec4(position,1.);
 vWorld=wp.xyz;
 vNormal=normalize(mat3(modelMatrix)*normal);
 gl_Position=projectionMatrix*viewMatrix*wp;
}
`
const veilFrag=`
varying vec2 vUv;
varying vec3 vWorld;
varying vec3 vNormal;
uniform float uTime;
uniform float uStrength;
uniform vec3 uColorA;
uniform vec3 uColorB;

void main(){
 vec3 V=normalize(cameraPosition-vWorld);
 float rim=pow(1.-abs(dot(normalize(vNormal),V)),1.7);
 float band=sin(vUv.x*25.1327+uTime*2.1)*.5+.5;
 float rise=sin(vUv.y*12.566-uTime*3.6)*.5+.5;
 float vert=smoothstep(0.,.18,vUv.y)*smoothstep(1.,.12,vUv.y);
 float a=(rim*.72+.18)*(0.55+0.45*band*rise)*vert*uStrength;
 vec3 col=mix(uColorA,uColorB,vUv.y*.7+band*.3);
 gl_FragColor=vec4(col*a*1.15,1.);
}
`

// ── 6. Animated Travelling Pulse Ribbon Shader (Mirror Lock & Catch Beams) ──
const beamVert=`
varying vec2 vUv;
void main(){
 vUv=uv;
 gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
}
`
const beamFrag=`
varying vec2 vUv;
uniform float uProgress;
uniform float uOpacity;
uniform float uTime;
uniform vec3 uColor;
uniform vec3 uCore;

void main(){
 // Travelling shutter pulse races from subject (u=0) toward framer (u=1).
 float head=uProgress;
 float trail=smoothstep(head+.05,head-.12,vUv.x);
 float pulse=exp(-pow((vUv.x-head)*7.5,2.))*1.6;
 float coreProfile=sin(vUv.y*3.14159);
 coreProfile=pow(max(0.,coreProfile),1.2);
 float shimmer=.78+.22*sin(vUv.x*34.-uTime*18.);
 float energy=(trail*.58+pulse)*coreProfile*shimmer*uOpacity;
 vec3 col=mix(uColor,uCore,clamp(pulse*.65+coreProfile*.35,0.,1.));
 gl_FragColor=vec4(col*energy,1.);
}
`

// ── 7. Pooled Soft Particle System (Sparkles, Embers, Steam, Fading Mist) ───
type Particle={
 active:boolean
 x:number;y:number;z:number
 vx:number;vy:number;vz:number
 age:number;life:number
 size:number;drag:number;grav:number
 r:number;g:number;b:number
 kind:number // 0=sparkle, 1=soft mist/steam, 2=ember
}

const particleVert=`
attribute float aSize;
attribute vec3 aColor;
attribute float aAlpha;
attribute float aKind;
varying vec3 vColor;
varying float vAlpha;
varying float vKind;
void main(){
 vColor=aColor;
 vAlpha=aAlpha;
 vKind=aKind;
 vec4 mv=modelViewMatrix*vec4(position,1.);
 float dist=-mv.z;
 float nearFade=smoothstep(.45,1.2,dist);
 vAlpha*=nearFade;
 gl_PointSize=clamp(aSize*240./max(dist,.4),1.,52.);
 gl_Position=projectionMatrix*mv;
}
`
const particleFrag=`
varying vec3 vColor;
varying float vAlpha;
varying float vKind;
void main(){
 vec2 p=(gl_PointCoord-.5)*2.;
 float r2=dot(p,p);
 if(r2>1.)discard;
 float shape=0.;
 if(vKind<.5){
  // Crystalline sparkle with subtle 4-point glint.
  float core=exp(-r2*7.5);
  float star=(exp(-abs(p.y)*11.)*exp(-abs(p.x)*2.4)+exp(-abs(p.x)*11.)*exp(-abs(p.y)*2.4))*.65;
  shape=max(core,star)*(1.-r2);
 }else if(vKind<1.5){
  // Silky feathered vapor / mist / dust puff (soft Gaussian-like tail, zero round edges).
  shape=exp(-r2*4.2)*(1.-r2)*.34;
 }else{
  // Glowing hearth ember.
  shape=exp(-r2*5.2);
 }
 float a=shape*vAlpha;
 gl_FragColor=vec4(vColor*a,1.);
}
`

type MirrorOverlay={
 index:number
 room:number
 mesh:T.Mesh
 mat:T.ShaderMaterial
}

type CatchBurst={
 age:number
 duration:number
 group:T.Group
 beamMats:T.ShaderMaterial[]
 ringA?:T.Mesh
 ringB?:T.Mesh
 star?:T.Mesh
 halo?:T.Mesh
 dispose:()=>void
}

const MAX_PARTICLES=420

export class ManorFX {
 private scene:T.Scene
 private mirrorOverlays:MirrorOverlay[]=[]
 private coronaMesh:T.InstancedMesh
 private coronaMat:T.ShaderMaterial
 private coronaCount=0
 private shaftMat:T.ShaderMaterial
 private shafts:T.Mesh[]=[]
 private fireMats:T.ShaderMaterial[]=[]
 private hearthPos?:T.Vector3
 private tubPos?:T.Vector3
 private fountainPos?:T.Vector3
 private orreryPos?:T.Vector3

 // Live focus thread (shown subtly while locking onto a target)
 private lockGroup=new T.Group()
 private lockLegA:T.Mesh
 private lockLegB:T.Mesh
 private lockMat:T.ShaderMaterial

 // Sanctuary & immunity per-player auras
 private sanctuaryVeil:T.Mesh
 private sanctuaryMat:T.ShaderMaterial
 private wardRings:T.Mesh[]=[]
 private wardMat:T.ShaderMaterial

 // Catch bursts (travelling light ribbon + mirror starburst + rings)
 private bursts:CatchBurst[]=[]

 // Pooled GPU particle emitter
 private particles:Particle[]=[]
 private pPos=new Float32Array(MAX_PARTICLES*3)
 private pCol=new Float32Array(MAX_PARTICLES*3)
 private pSize=new Float32Array(MAX_PARTICLES)
 private pAlpha=new Float32Array(MAX_PARTICLES)
 private pKind=new Float32Array(MAX_PARTICLES)
 private pGeo=new T.BufferGeometry()
 private pPoints:T.Points

 // State tracking for reactive spawns (drawers, fades, bounces, footsteps)
 private prevLooted=0
 private prevFades=new Map<number,number>()
 private prevBounced=new Map<number,boolean>()
 private prevMoved=new Map<number,number>()
 private rand=random(90210)
 private accum=0

 constructor(scene:T.Scene){
  this.scene=scene
  this.buildMirrorOverlays()
  const {mesh,mat,count}=this.buildLampCoronas()
  this.coronaMesh=mesh;this.coronaMat=mat;this.coronaCount=count
  this.shaftMat=new T.ShaderMaterial({
   vertexShader:shaftVert,fragmentShader:shaftFrag,
   uniforms:{uTime:{value:0},uReduced:{value:0}},
   transparent:true,depthWrite:false,side:T.DoubleSide,blending:T.AdditiveBlending
  })
  this.buildMoonShafts()
  this.buildHeroRoomFX()

  // Live lock focus filament
  this.lockMat=new T.ShaderMaterial({
   vertexShader:beamVert,fragmentShader:beamFrag,
   uniforms:{
    uProgress:{value:0},uOpacity:{value:0},uTime:{value:0},
    uColor:{value:new T.Color(.85,1.8,1.75)},
    uCore:{value:new T.Color(2.4,2.1,1.25)}
   },
   transparent:true,depthWrite:false,blending:T.AdditiveBlending
  })
  const unitCyl=new T.CylinderGeometry(.012,.012,1,6,1,true)
  unitCyl.translate(0,.5,0)
  this.lockLegA=new T.Mesh(unitCyl,this.lockMat)
  this.lockLegB=new T.Mesh(unitCyl,this.lockMat)
  this.lockLegA.layers.set(0);this.lockLegB.layers.set(0)
  this.lockGroup.add(this.lockLegA,this.lockLegB)
  this.lockGroup.visible=false
  scene.add(this.lockGroup)

  // Sanctuary translucent aqua-gold veil
  this.sanctuaryMat=new T.ShaderMaterial({
   vertexShader:veilVert,fragmentShader:veilFrag,
   uniforms:{
    uTime:{value:0},uStrength:{value:0},
    uColorA:{value:new T.Color(.38,1.15,1.1)},
    uColorB:{value:new T.Color(1.2,1.02,.55)}
   },
   transparent:true,depthWrite:false,side:T.DoubleSide,blending:T.AdditiveBlending
  })
  this.sanctuaryVeil=new T.Mesh(new T.CylinderGeometry(.82,.94,2.25,28,1,true),this.sanctuaryMat)
  this.sanctuaryVeil.layers.mask=13
  this.sanctuaryVeil.visible=false
  scene.add(this.sanctuaryVeil)

  // Immunity subtle rotating pearlescent ward rings (pool of 12)
  this.wardMat=new T.ShaderMaterial({
   vertexShader:veilVert,fragmentShader:veilFrag,
   uniforms:{
    uTime:{value:0},uStrength:{value:.65},
    uColorA:{value:new T.Color(.95,1.25,1.2)},
    uColorB:{value:new T.Color(1.35,1.08,.55)}
   },
   transparent:true,depthWrite:false,side:T.DoubleSide,blending:T.AdditiveBlending
  })
  const wardGeo=new T.CylinderGeometry(.56,.62,.42,24,1,true)
  for(let i=0;i<12;i++){
   const m=new T.Mesh(wardGeo,this.wardMat)
   m.layers.mask=13;m.visible=false
   this.wardRings.push(m);scene.add(m)
  }

  // Pooled GPU particle mesh
  for(let i=0;i<MAX_PARTICLES;i++){
   this.particles.push({active:false,x:0,y:-100,z:0,vx:0,vy:0,vz:0,age:0,life:1,size:0,drag:1,grav:0,r:1,g:1,b:1,kind:0})
  }
  this.pGeo.setAttribute('position',new T.BufferAttribute(this.pPos,3))
  this.pGeo.setAttribute('aColor',new T.BufferAttribute(this.pCol,3))
  this.pGeo.setAttribute('aSize',new T.BufferAttribute(this.pSize,1))
  this.pGeo.setAttribute('aAlpha',new T.BufferAttribute(this.pAlpha,1))
  this.pGeo.setAttribute('aKind',new T.BufferAttribute(this.pKind,1))
  const pMat=new T.ShaderMaterial({
   vertexShader:particleVert,fragmentShader:particleFrag,
   transparent:true,depthWrite:false,blending:T.AdditiveBlending
  })
  this.pPoints=new T.Points(this.pGeo,pMat)
  this.pPoints.frustumCulled=false
  this.pPoints.layers.mask=13
  scene.add(this.pPoints)
 }

 private buildMirrorOverlays(){
  const planeGeo=new T.PlaneGeometry(1,2.94)
  for(const [index,m] of mirrors.entries()){
   const mat=new T.ShaderMaterial({
    vertexShader:mirrorVert,fragmentShader:mirrorFrag,
    uniforms:{
     uTime:{value:0},uLive:{value:0},uFocus:{value:0},uLock:{value:0},
     uHitUv:{value:new T.Vector2(.5,.5)},
     uSize:{value:new T.Vector2(m.w,2.94)},
     uReduced:{value:0}
    },
    transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2
   })
   const mesh=new T.Mesh(planeGeo,mat)
   mesh.position.set(m.x+m.nx*.014,m.y+1.85,m.z+m.nz*.014)
   mesh.scale.x=m.w
   mesh.rotation.y=atan2(m.nx,m.nz)
   // Layer 1 matches Reflector so main camera sees it, reflection cameras never recurse.
   mesh.layers.set(1)
   this.scene.add(mesh)
   this.mirrorOverlays.push({index,room:roomId(m.x,m.y,m.z),mesh,mat})
  }
 }

 private buildLampCoronas(){
  const list:{x:number,y:number,z:number,r:number,star:number,warm:number,power:number}[]=[]
  const hero=[7,4,13,16,10,5,1,3]

  for(let id=0;id<rooms.length;id++){
   const o=center(id)
   // Wall sconces along doorway facades
   for(let side=0;side<4;side++){
    const {X,Z,gate,edge,mounts,occupied}=facade(id,side)
    if(!gate)continue
    for(const s of [-1,1]){
     const a=s*(edge+.59)
     if(!occupied(a,.38)&&!mounts.some(m=>abs(m-a)<1.9)){
      list.push({x:o.x+X(a,.49),y:o.y+2.42,z:o.z+Z(a,.49),r:1.75,star:.75,warm:1,power:.54})
     }
    }
   }
   // Chandeliers (central soft atmospheric pool + subtle crystal star glints)
   if(hero.includes(id)&&id!==4&&id!==1){
    const y=id===13?2.31:id===7?3.54:3.41,sc=id===13?1.28:id===7?.78:.73
    list.push({x:o.x,y:o.y+y+.32*sc,z:o.z,r:3.8*sc,star:.5,warm:1,power:.38})
    for(let j=0;j<6;j++){
     const a=j*PI/3
     list.push({x:o.x+cos(a)*1.1*sc,y:o.y+y+.52*sc,z:o.z-sin(a)*1.1*sc,r:1.2*sc,star:1.05,warm:1,power:.48})
    }
   }else if(![1,2,4,11].includes(id)){
    const yc=id===13?3.03:id===7?3.37:3.55,R=id===13?1.18:.81
    list.push({x:o.x,y:o.y+yc+.18,z:o.z,r:2.9,star:.4,warm:1,power:.34})
    for(let j=0;j<5;j++){
     const a=j*2*PI/5
     list.push({x:o.x+sin(a)*R,y:o.y+yc+.37,z:o.z+cos(a)*R,r:1.05,star:.9,warm:1,power:.44})
    }
   }
  }
  // Stair newel lanterns (grand + service stairs)
  for(const st of stairs){
   for(const s of [-1,1]){
    const x=st.x+s*st.w*.5
    for(const z of [st.foot,st.top]){
     const y=z===st.foot?0:HEIGHT
     list.push({x,y:y+1.56,z,r:1.95,star:.95,warm:1,power:.58})
    }
   }
  }
  // Drawing room fireplace hearth warm atmospheric spill
  const hearthFit=fittings.find(f=>f.kind==='hearth')
  if(hearthFit)list.push({x:hearthFit.x+.48,y:hearthFit.y+.75,z:hearthFit.z,r:3.2,star:.2,warm:1,power:.42})
  // Orrery warm celestial core
  const orr=fittings.find(f=>f.kind==='orrery')
  if(orr)list.push({x:orr.x,y:orr.y+1.65,z:orr.z,r:2.7,star:1.15,warm:.68,power:.52})

  const count=list.length
  const geo=new T.PlaneGeometry(1,1)
  const data=new Float32Array(count*4),style=new Float32Array(count*4)
  for(let i=0;i<count;i++){
   const it=list[i]
   data.set([it.x,it.y,it.z,it.r],i*4)
   style.set([this.rand()*6.28318,it.star,it.warm,it.power],i*4)
  }
  geo.setAttribute('aData',new T.InstancedBufferAttribute(data,4))
  geo.setAttribute('aStyle',new T.InstancedBufferAttribute(style,4))
  const mat=new T.ShaderMaterial({
   vertexShader:coronaVert,fragmentShader:coronaFrag,
   uniforms:{uTime:{value:0},uReduced:{value:0}},
   transparent:true,depthWrite:false,blending:T.AdditiveBlending
  })
  const mesh=new T.InstancedMesh(geo,mat,count)
  mesh.frustumCulled=false
  mesh.layers.mask=13
  for(let i=0;i<count;i++)mesh.setMatrixAt(i,tmpMat.identity())
  mesh.instanceMatrix.needsUpdate=true
  this.scene.add(mesh)
  return {mesh,mat,count}
 }

 private buildMoonShafts(){
  // Crossed angled translucent light beams slanting inward from exterior windows.
  const geo=new T.PlaneGeometry(2.35,4.9)
  geo.translate(0,-2.45,0)
  for(let id=0;id<rooms.length;id++){
   const o=center(id)
   for(let side=0;side<4;side++){
    const {r,X,Z,glazed}=facade(id,side)
    for(const s of [-1,1]){
     const a=s*3.83
     if(!glazed(a))continue
     const wx=o.x+X(a,.22),wy=o.y+3.85,wz=o.z+Z(a,.22)
     for(const twist of [-.34,.34]){
      const m=new T.Mesh(geo,this.shaftMat)
      m.position.set(wx,wy,wz)
      m.rotation.order='YXZ'
      m.rotation.y=r+twist
      m.rotation.x=-.58 // Slants downward and inward across the room floor
      m.layers.set(0)
      this.scene.add(m)
      this.shafts.push(m)
     }
    }
   }
  }
 }

 private buildHeroRoomFX(){
   // 1. Drawing Room Fireplace volumetric shader flames + ember origin
  const hearth=fittings.find(f=>f.kind==='hearth')
  if(hearth){
   this.hearthPos=new T.Vector3(hearth.x+.36,hearth.y+.52,hearth.z)
   const fireGeo=new T.PlaneGeometry(1.02,1.52)
   fireGeo.translate(0,.72,0)
   for(let i=-3;i<=3;i++){
    for(const ang of [PI/2,PI/2+.5,PI/2-.5]){
     const mat=new T.ShaderMaterial({
      vertexShader:fireVert,fragmentShader:fireFrag,
      uniforms:{uTime:{value:0},uSeed:{value:i*1.9+ang*3.1},uReduced:{value:0}},
      transparent:true,depthWrite:false,side:T.DoubleSide,blending:T.AdditiveBlending
     })
     const m=new T.Mesh(fireGeo,mat)
     m.position.set(hearth.x+.34+(abs(i)%2?-.04:.04),hearth.y+.26,hearth.z+i*.34)
     m.rotation.y=ang
     m.scale.set(.92+.24*cos(i*1.3),.88+.36*cos(i*1.9),1)
     m.layers.mask=13
     this.scene.add(m)
     this.fireMats.push(mat)
    }
   }
  }
  // 2. Bathing Room Sanctuary tub steam anchor
  const tub=pieces.find(b=>b.kind==='tub')
  if(tub)this.tubPos=new T.Vector3(tub.x,tub.y+.88,tub.z)
  // 3. Winter Garden Fountain mist anchor
  const basin=fittings.find(f=>f.kind==='basin')
  if(basin)this.fountainPos=new T.Vector3(basin.x,basin.y+1.15,basin.z)
  // 4. Moon Gallery Orrery stardust anchor
  const orr=fittings.find(f=>f.kind==='orrery')
  if(orr)this.orreryPos=new T.Vector3(orr.x,orr.y+1.65,orr.z)
 }

 private emit(x:number,y:number,z:number,vx:number,vy:number,vz:number,life:number,size:number,r:number,g:number,b:number,kind=0,grav=0,drag=.96){
  for(let i=0;i<MAX_PARTICLES;i++){
   const pt=this.particles[i]
   if(pt.active)continue
   pt.active=true;pt.x=x;pt.y=y;pt.z=z;pt.vx=vx;pt.vy=vy;pt.vz=vz
   pt.age=0;pt.life=life;pt.size=size;pt.r=r;pt.g=g;pt.b=b
   pt.kind=kind;pt.grav=grav;pt.drag=drag
   return
  }
 }

 celebrate(who:Person,subject:Person,via:number,reduced=false){
  const isBank=via>=0
  const p0=new T.Vector3(subject.x,subject.y+1.38+subject.lift,subject.z)
  const p2=new T.Vector3(who.x,who.y+1.38+who.lift,who.z)
  const hit=isBank?contact(who,subject,via):null
  const pts=hit?[p0,new T.Vector3(hit.x,hit.y,hit.z),p2]:[p0,p2]

  const group=new T.Group()
  const beamMats:T.ShaderMaterial[]=[]
  const disposables:(T.BufferGeometry|T.Material)[]=[]
  const mainCol=isBank?new T.Color(1.9,1.35,.48):new T.Color(.55,1.65,1.55)
  const coreCol=isBank?new T.Color(3.2,2.6,1.4):new T.Color(1.9,2.8,2.7)

  for(let i=0;i<pts.length-1;i++){
   const a=pts[i],b=pts[i+1]
   if(a.distanceTo(b)<.05)continue
   const curve=new T.LineCurve3(a,b)
   const geo=new T.TubeGeometry(curve,16,isBank?.036:.026,8,false)
   const mat=new T.ShaderMaterial({
    vertexShader:beamVert,fragmentShader:beamFrag,
    uniforms:{uProgress:{value:0},uOpacity:{value:1},uTime:{value:0},uColor:{value:mainCol},uCore:{value:coreCol}},
    transparent:true,depthWrite:false,blending:T.AdditiveBlending
   })
   const mesh=new T.Mesh(geo,mat)
   mesh.layers.mask=13
   group.add(mesh);beamMats.push(mat);disposables.push(geo,mat)
  }

  // Expanding concentric bounce rings + anamorphic optical starburst on the mirror surface!
  let ringA:T.Mesh|undefined,ringB:T.Mesh|undefined,star:T.Mesh|undefined
  if(hit&&mirrors[via]){
   const m=mirrors[via]
   const rGeo=new T.RingGeometry(.12,.21,36)
   const rMatA=new T.MeshBasicMaterial({color:new T.Color(2.9,2.25,1.0),transparent:true,opacity:1,side:T.DoubleSide,depthWrite:false,blending:T.AdditiveBlending})
   const rMatB=new T.MeshBasicMaterial({color:new T.Color(.95,2.3,2.1),transparent:true,opacity:.85,side:T.DoubleSide,depthWrite:false,blending:T.AdditiveBlending})
   ringA=new T.Mesh(rGeo,rMatA);ringB=new T.Mesh(rGeo,rMatB)
   const ry=atan2(m.nx,m.nz)
   ringA.position.set(hit.x+m.nx*.035,hit.y,hit.z+m.nz*.035);ringA.rotation.y=ry;ringA.layers.mask=13
   ringB.position.set(hit.x+m.nx*.04,hit.y,hit.z+m.nz*.04);ringB.rotation.y=ry;ringB.layers.mask=13

   // Crisp 4-point optical lens glint right at the mirror reflection contact point
   const sGeo=new T.PlaneGeometry(1.4,1.4)
   const sMat=new T.ShaderMaterial({
    vertexShader:beamVert,
    fragmentShader:`varying vec2 vUv; uniform float uOpacity;
    void main(){
     vec2 p=(vUv-.5)*2.;
     float core=exp(-dot(p,p)*18.);
     float h=exp(-abs(p.y)*24.)*exp(-abs(p.x)*2.4);
     float v=exp(-abs(p.x)*22.)*exp(-abs(p.y)*3.2);
     float e=(core*1.5+h*1.1+v*.85)*uOpacity;
     vec3 c=mix(vec3(1.2,2.1,2.0),vec3(3.1,2.45,1.3),clamp(core+h*.5,0.,1.));
     gl_FragColor=vec4(c*e,1.);
    }`,
    uniforms:{uOpacity:{value:1}},
    transparent:true,depthWrite:false,side:T.DoubleSide,blending:T.AdditiveBlending
   })
   star=new T.Mesh(sGeo,sMat)
   star.position.set(hit.x+m.nx*.05,hit.y,hit.z+m.nz*.05);star.rotation.y=ry;star.layers.mask=13
   group.add(ringA,ringB,star)
   disposables.push(rGeo,rMatA,rMatB,sGeo,sMat)

   // Mirror bounce crystalline sparks
   if(!reduced)for(let k=0;k<18;k++){
    const a=this.rand()*PI*2,sp=.8+this.rand()*2.1
    this.emit(hit.x+m.nx*.05,hit.y,hit.z+m.nz*.05,
     m.nx*(.6+this.rand()*1.2)+cos(a)*sp*.45,sin(a)*sp*.6+.4,m.nz*(.6+this.rand()*1.2)+sin(a)*sp*.45,
     .55+this.rand()*.5,.12+this.rand()*.12,2.4,1.95,.9,0,-1.8,.94)
   }
  }

  // Expanding portrait capture halo around the framed rival
  const haloGeo=new T.RingGeometry(.38,.52,36).rotateX(-PI/2)
  const haloMat=new T.MeshBasicMaterial({color:mainCol,transparent:true,opacity:.95,side:T.DoubleSide,depthWrite:false,blending:T.AdditiveBlending})
  const halo=new T.Mesh(haloGeo,haloMat)
  halo.position.set(subject.x,subject.y+.95+subject.lift,subject.z)
  halo.layers.mask=13
  group.add(halo);disposables.push(haloGeo,haloMat)

  // Crystalline portrait-shutter sparkle burst around the framed subject
  if(!reduced){
   const count=isBank?34:22
   for(let k=0;k<count;k++){
    const a=this.rand()*PI*2,sp=.7+this.rand()*2.4
    const gold=isBank||k%3===0
    this.emit(subject.x+(this.rand()-.5)*.45,subject.y+.8+this.rand()*.9+subject.lift,subject.z+(this.rand()-.5)*.45,
     cos(a)*sp,.55+this.rand()*1.8,sin(a)*sp,
     .5+this.rand()*.65,.11+this.rand()*.14,
     gold?2.5:1.1,gold?2.0:2.4,gold?.95:2.25,0,-2.1,.93)
   }
  }

  this.scene.add(group)
  this.bursts.push({
   age:0,duration:isBank?1.65:1.25,group,beamMats,ringA,ringB,star,halo,
   dispose:()=>{this.scene.remove(group);for(const d of disposables)d.dispose()}
  })
 }

 private spawnWatchBurst(x:number,y:number,z:number){
  for(let k=0;k<22;k++){
   const a=this.rand()*PI*2,sp=.4+this.rand()*1.3
   this.emit(x,y+.88,z,cos(a)*sp,.8+this.rand()*1.6,sin(a)*sp,.55+this.rand()*.55,.11+this.rand()*.11,2.5,2.05,.82,0,-1.4,.95)
  }
 }

 private spawnFadeBurst(x:number,y:number,z:number){
  for(let k=0;k<26;k++){
   const a=this.rand()*PI*2,sp=.5+this.rand()*1.8
   const crimson=k%2===0
   this.emit(x,y+.5+this.rand()*1.1,z,cos(a)*sp,.4+this.rand()*1.5,sin(a)*sp,
    .7+this.rand()*.6,.18+this.rand()*.16,
    crimson?1.9:1.1,crimson?.42:1.35,crimson?.58:1.5,k%3===0?0:1,-.4,.94)
  }
 }

 private placeSegment(mesh:T.Mesh,a:T.Vector3,b:T.Vector3){
  tmpDir.subVectors(b,a)
  const len=tmpDir.length()
  if(len<.04){mesh.visible=false;return}
  mesh.visible=true
  mesh.position.copy(a)
  tmpQuat.setFromUnitVectors(upVec,tmpDir.normalize())
  mesh.quaternion.copy(tmpQuat)
  mesh.scale.set(1,len,1)
 }

 update(
  p:Person,
  people:Person[],
  activeMirrorIndices:number[],
  target:{target:number,via:number}|null,
  roomMasks:Uint8Array,
  looted:number,
  dt:number,
  time:number,
  reduced:boolean,
  playing:boolean
 ){
  const redVal=reduced?1:0
  this.coronaMat.uniforms.uTime.value=time
  this.coronaMat.uniforms.uReduced.value=redVal
  this.shaftMat.uniforms.uTime.value=time
  this.shaftMat.uniforms.uReduced.value=redVal
  this.sanctuaryMat.uniforms.uTime.value=time
  this.wardMat.uniforms.uTime.value=time
  for(const m of this.fireMats){m.uniforms.uTime.value=time;m.uniforms.uReduced.value=redVal}

  // 1. Update every wall mirror overlay (live vs antique distant + lock focal point)
  const targetPerson=target?people.find(q=>q.id===target.target):undefined
  let hitWorld:T.Vector3|null=null
  if(target&&target.via>=0&&targetPerson){
   const c=contact(p,targetPerson,target.via)
   if(c)hitWorld=tmpC.set(c.x,c.y,c.z)
  }
  const lockNorm=p.raised?min(1,p.lock/HOLD):0

  for(const mo of this.mirrorOverlays){
   const vis=!!(roomMasks[mo.room]&1)
   mo.mesh.visible=vis
   if(!vis)continue
   const u=mo.mat.uniforms
   u.uTime.value=time
   u.uReduced.value=redVal
   u.uLive.value=activeMirrorIndices.includes(mo.index)?1:0
   const isTargeted=!!target&&target.via===mo.index
   u.uFocus.value=isTargeted?(p.raised?1:.45):0
   u.uLock.value=isTargeted&&p.raised?lockNorm:0
   if(isTargeted&&hitWorld){
    const m=mirrors[mo.index]
    const across=(hitWorld.x-m.x)*m.nz-(hitWorld.z-m.z)*m.nx
    const uCoord=max(0,min(1,.5-across/m.w))
    const vCoord=max(0,min(1,(hitWorld.y-(m.y+1.85))/2.94+.5))
    ;(u.uHitUv.value as T.Vector2).set(uCoord,vCoord)
   }
  }

  // 2. Live subtle optical focus filament while actively locking (p.lock > 0)
  if(p.raised&&p.lock>0&&target&&targetPerson){
   this.lockGroup.visible=true
   const isBank=target.via>=0
   this.lockMat.uniforms.uTime.value=time
   this.lockMat.uniforms.uProgress.value=lockNorm
   this.lockMat.uniforms.uOpacity.value=.18+.52*lockNorm
   ;(this.lockMat.uniforms.uColor.value as T.Color).setRGB(isBank?1.65:.55,isBank?1.25:1.55,isBank?.48:1.5)
   tmpA.set(p.x,p.y+1.32+p.lift,p.z)
   tmpB.set(targetPerson.x,targetPerson.y+1.35+targetPerson.lift,targetPerson.z)
   if(isBank&&hitWorld){
    this.placeSegment(this.lockLegA,tmpA,hitWorld)
    this.placeSegment(this.lockLegB,hitWorld,tmpB)
   }else{
    this.placeSegment(this.lockLegA,tmpA,tmpB)
    this.lockLegB.visible=false
   }
  }else{
   this.lockGroup.visible=false
  }

  // 3. Sanctuary veil (local or any guest currently in sanctuary)
  const safeGuest=people.find(v=>v.safe>0)
  if(safeGuest){
   this.sanctuaryVeil.visible=true
   this.sanctuaryVeil.position.set(safeGuest.x,safeGuest.y+1.12,safeGuest.z)
   this.sanctuaryMat.uniforms.uStrength.value=min(1,safeGuest.safe/(HZ*.8))*.72
  }else{
   this.sanctuaryVeil.visible=false
  }

  // 4. Subtle 3D immunity shimmer rings on protected guests
  let wardIdx=0
  for(const v of people){
   if(v.immune>0&&wardIdx<this.wardRings.length){
    const ring=this.wardRings[wardIdx++]
    ring.visible=true
    ring.position.set(v.x,v.y+.24+v.lift,v.z)
    ring.rotation.y=time*1.4
    const fade=min(1,v.immune/(HZ*.9))
    ring.scale.set(1,fade,1)
   }
  }
  while(wardIdx<this.wardRings.length)this.wardRings[wardIdx++].visible=false

  // 5. Reactive gameplay & ambient particle emissions
  const newlyLooted=looted&~this.prevLooted
  if(newlyLooted&&!reduced){
   for(let i=0;i<drawers.length;i++){
    if(newlyLooted&(1<<i))this.spawnWatchBurst(drawers[i].x,drawers[i].y,drawers[i].z)
   }
  }
  this.prevLooted=looted

  this.accum+=dt
  const emitStep=this.accum>=.055
  if(emitStep)this.accum=0

  if(!reduced){
   for(const v of people){
    // Fade-out burst when a guest fades
    const prevF=this.prevFades.get(v.id)
    if(prevF!==undefined&&v.fades>prevF)this.spawnFadeBurst(v.x,v.y,v.z)
    this.prevFades.set(v.id,v.fades)

    // Bed bounce feather/gold puff
    const prevB=this.prevBounced.get(v.id)||false
    if(v.bounced&&!prevB&&v.vy>2.5){
     for(let k=0;k<12;k++){
      const a=k*PI/6
      this.emit(v.x+cos(a)*.3,v.y+.9,v.z+sin(a)*.3,cos(a)*1.3,.6+this.rand()*.9,sin(a)*1.3,.55+this.rand()*.35,.22,1.35,1.2,.95,1,-1.2,.92)
     }
    }
    this.prevBounced.set(v.id,v.bounced)

    if(emitStep){
     // Urgent fading mist peeling off guests under 8s
     if(playing&&!v.safe&&v.fade>0&&v.fade<=8*HZ&&this.rand()<.45){
      this.emit(v.x+(this.rand()-.5)*.45,v.y+.4+this.rand()*.9,v.z+(this.rand()-.5)*.45,
       (this.rand()-.5)*.25,.55+this.rand()*.5,(this.rand()-.5)*.25,
       .75+this.rand()*.45,.20,1.55,.45,.62,1,-.1,.96)
     }
     // Subtle golden sprint footstep motes
     if(v.moving&&!v.vy&&v.id===p.id){
      const d=this.prevMoved.get(v.id)||0
      if(d>2){
       this.emit(v.x+(this.rand()-.5)*.25,v.y+.08,v.z+(this.rand()-.5)*.25,
        (this.rand()-.5)*.25,.28+this.rand()*.2,(this.rand()-.5)*.25,
        .45,.16,1.15,.98,.72,1,-.2,.92)
       this.prevMoved.set(v.id,0)
      }else this.prevMoved.set(v.id,d+1)
     }
    }
   }

   // Continuous ambient hero room emitters (only when their room is visible!)
   if(emitStep){
    if(this.hearthPos&&(roomMasks[6]&1)&&this.rand()<.72){
     this.emit(this.hearthPos.x+(this.rand()-.5)*.2,this.hearthPos.y+this.rand()*.3,this.hearthPos.z+(this.rand()-.5)*1.9,
      (this.rand()-.5)*.25,.85+this.rand()*.9,(this.rand()-.5)*.25,
      .9+this.rand()*.9,.075+this.rand()*.05,2.6,1.15,.28,2,-.15,.98)
    }
    if(this.tubPos&&(roomMasks[17]&1)&&this.rand()<.55){
     this.emit(this.tubPos.x+(this.rand()-.5)*1.45,this.tubPos.y,this.tubPos.z+(this.rand()-.5)*.85,
      (this.rand()-.5)*.16,.28+this.rand()*.22,(this.rand()-.5)*.16,
      1.8+this.rand()*1.1,.44+this.rand()*.26,.65,.92,.96,1,0,.99)
    }
    if(this.fountainPos&&(roomMasks[1]&1)&&this.rand()<.6){
     const a=this.rand()*PI*2
     this.emit(this.fountainPos.x+cos(a)*.15,this.fountainPos.y,this.fountainPos.z+sin(a)*.15,
      cos(a)*.45,.55+this.rand()*.45,sin(a)*.45,.55+this.rand()*.3,.09,.75,1.25,1.45,0,-2.6,.98)
    }
    if(this.orreryPos&&(roomMasks[10]&1)&&this.rand()<.42){
     const a=this.rand()*PI*2,r=.45+this.rand()*.55
     this.emit(this.orreryPos.x+cos(a)*r,this.orreryPos.y+(this.rand()-.5)*.6,this.orreryPos.z+sin(a)*r,
      -sin(a)*.35,.14+this.rand()*.15,cos(a)*.35,1.2+this.rand()*.7,.085,1.8,1.5,.75,0,0,.99)
    }
   }
  }

  // 6. Step active catch bursts
  for(let i=this.bursts.length-1;i>=0;i--){
   const b=this.bursts[i]
   b.age+=dt
   if(b.age>=b.duration){b.dispose();this.bursts.splice(i,1);continue}
   const k=b.age/b.duration
   const fade=Math.pow(1-k,1.65)
   const prog=min(1.25,k*4.2)
   for(const m of b.beamMats){
    m.uniforms.uProgress.value=prog
    m.uniforms.uOpacity.value=fade
    m.uniforms.uTime.value=time
   }
   if(b.ringA){
    b.ringA.scale.setScalar(1+k*3.6)
    ;(b.ringA.material as T.MeshBasicMaterial).opacity=fade
   }
   if(b.ringB){
    b.ringB.scale.setScalar(.8+k*5.2)
    ;(b.ringB.material as T.MeshBasicMaterial).opacity=fade*.75
   }
   if(b.star){
    const s=.7+Math.sin(min(1,k*3.5)*PI)*.95
    b.star.scale.setScalar(s)
    ;(b.star.material as T.ShaderMaterial).uniforms.uOpacity.value=Math.pow(1-k,2.1)
   }
   if(b.halo){
    b.halo.scale.setScalar(1+k*2.3)
    b.halo.position.y+=dt*.46
    ;(b.halo.material as T.MeshBasicMaterial).opacity=fade*.85
   }
  }

  // 7. Integrate GPU particle pool
  let anyActive=false
  const dampFactor=Math.pow(.95,dt*60)
  for(let i=0;i<MAX_PARTICLES;i++){
   const pt=this.particles[i]
   if(!pt.active){this.pAlpha[i]=0;continue}
   pt.age+=dt
   if(pt.age>=pt.life){pt.active=false;this.pAlpha[i]=0;continue}
   anyActive=true
   pt.vy+=pt.grav*dt
   const d=pt.drag<1?Math.pow(pt.drag,dt*60):dampFactor
   pt.vx*=d;pt.vy*=d;pt.vz*=d
   pt.x+=pt.vx*dt;pt.y+=pt.vy*dt;pt.z+=pt.vz*dt
   const u=pt.age/pt.life
   const env=Math.sin(min(1,u*5)*PI*.5)*Math.pow(1-u,1.35)
   this.pPos[i*3]=pt.x;this.pPos[i*3+1]=pt.y;this.pPos[i*3+2]=pt.z
   this.pCol[i*3]=pt.r;this.pCol[i*3+1]=pt.g;this.pCol[i*3+2]=pt.b
   this.pSize[i]=pt.size*(pt.kind===1?1+u*1.4:1-u*.35)
   this.pAlpha[i]=env
   this.pKind[i]=pt.kind
  }
  if(anyActive||this.pPoints.visible){
   this.pGeo.attributes.position.needsUpdate=true
   this.pGeo.attributes.aColor.needsUpdate=true
   this.pGeo.attributes.aSize.needsUpdate=true
   this.pGeo.attributes.aAlpha.needsUpdate=true
   this.pGeo.attributes.aKind.needsUpdate=true
  }
 }
}
