import {lumber} from './joinery'
import * as T from 'three'
import {random} from '../materials'
import {Reflector} from 'three/examples/jsm/objects/Reflector.js'

// Practical lights stored per room. One row holds the chandelier, the sconces,
// and light entering through windows. This stays fixed when crossing a door.
const entries=new Float32Array(18*18*4)
const lights=new T.DataTexture(entries,18,18,T.RGBAFormat,T.FloatType)
const offsets=new Uint8Array(18)
export function fixture(id:number,x:number,y:number,z:number,energy:number){
 const slot=offsets[id]++
 if(slot<18)entries.set([x,y,z,energy],(id*18+slot)*4)
 lights.needsUpdate=true
}
function noiseMap(){
 const r=random(448),ar=new Uint8Array(256*256*4)
 for(let i=0;i<ar.length;i++)ar[i]=r()*256
 const m=new T.DataTexture(ar,256,256)
 m.magFilter=T.LinearFilter;m.minFilter=T.LinearMipMapLinearFilter;m.generateMipmaps=true
 m.wrapS=m.wrapT=T.RepeatWrapping;m.needsUpdate=true
 return m
}
const grain=noiseMap()
const polish={value:null as T.Texture|null},reflected={value:new T.Matrix4()},ground={value:-80},lightClock={value:0}
export function setLightTime(t:number){lightClock.value=t}
const header=`
varying vec3 vRoom;
varying vec3 vWorld;
varying float vKind;
uniform sampler2D uSites;
uniform sampler2D uNoise;
uniform sampler2D uOak;
uniform sampler2D uWalnut;
uniform samplerCube uRoom;
uniform sampler2D uFloor;
uniform mat4 uProjection;
uniform float uLevel;
uniform float uTime;
float fbm(vec2 v){
 return dot(vec3(.57,.29,.14),vec3(texture2D(uNoise,v*.004).x,texture2D(uNoise,v*.011).y,texture2D(uNoise,v*.031).z));
}
`
const finish=`
// Shared material features in metre space, locked to the mesh.
vec3 N=normalize(inverseTransformDirection(normal,viewMatrix));
vec3 V=normalize(cameraPosition-vWorld);
float nv=max(0.,dot(N,V));
vec2 st=abs(N.y)>.59?vWorld.xz:vec2(abs(N.x)>.66?vWorld.z:vWorld.x,vWorld.y);
vec3 fleck=texture2D(uNoise,st*.69).xyz-.5;
float tooth=fbm(st*5.3)-.5;
float isLamp=step(6.5,vKind);
 float brass=1.-step(.45,abs(vKind-1.));
float wood=1.-step(.45,abs(vKind-2.));
float velvet=1.-step(.45,abs(vKind-3.));
float roc=1.-step(.45,abs(vKind-4.));
float crystal=1.-step(.45,abs(vKind-5.));
 float rough=.61;
 float spec=.012;
 vec3 base=diffuseColor.rgb;
 float grazing=pow(clamp(1.-nv,0.,1.),3.);
#ifdef SLAB
 float marble=step(5.5,vKind);
 float rowIdForFloor=floor((vWorld.x+24.)/16.)+3.*floor((vWorld.z+21.)/14.)+9.*step(4.,vWorld.y);
 vec2 uvDist=abs(vMapUv-.5);
 float rug=step(uvDist.x,.265)*step(uvDist.y,.261);
 if(rowIdForFloor==11.)rug=step(uvDist.x,.1)*step(uvDist.y,.261);
 if(rowIdForFloor==1.||rowIdForFloor==2.||rowIdForFloor==4.||rowIdForFloor==7.||rowIdForFloor==13.||rowIdForFloor>=16.)rug=0.;
 if(marble<.5 && rug<.5){
  // A diagonal panel spans 1.6 metres. Rotate its slopes back to world axes.
  vec2 uv=vec2(st.x+st.y,st.y-st.x)*.70710678/4.8;
  vec4 board=texture2D(uOak,uv);
  vec2 slope=board.rg-.502;
  N=normalize(N+vec3(slope.x-slope.y,0.,slope.x+slope.y)*.48);
  float value=board.b/.62;
  base*=vec3(.195,.076,.032)*pow(value,2.18)*(.87+.26*tooth);
  rough=board.a*.91;
  spec=.074*(1.5-rough*1.55)*smoothstep(.13,.54,board.b);
 }else{
  float geode=fbm(st*1.65);
  float vein=1.-smoothstep(.0,.036+fwidth(geode),abs(geode-.46));
  base*=.64+marble*(1.-rug)*(.28*tooth+vein*.19);
  rough=mix(.27,.85,rug);
  spec=mix(.145,.002,rug);
 }
 velvet=rug;
#else
 if(wood>.5){
  bool vertical=vKind>2.1&&abs(N.y)<.59;
  vec4 board=texture2D(uWalnut,(vertical?st.yx:st)*vec2(.57,1.14));
  vec2 slope=(vertical?board.gr:board.rg)-.502;
  vec3 tangent=abs(N.x)>.66?vec3(0,0,1):vec3(1,0,0);
  N=normalize(N+.38*(slope.x*tangent+slope.y*(abs(N.y)>.59?vec3(0,0,1):vec3(0,1,0))));
  base*=pow(board.b/.62,1.65)*(.93+tooth*.23);
  rough=board.a+.06;spec=.025;
 }
 if(brass>.5){
  rough=.33+tooth*.21;spec=.42;
  base*=.62+tooth*.41;
 }
 if(crystal>.5){spec=.8;rough=.23;}
#endif
 base*=1.+fleck.x*(.07+velvet*.23)+tooth*.12;
 N=normalize(N+fleck*(.011+.023*velvet+.011*brass));
 vec3 R=reflect(-V,N);
 vec3 specCol=mix(vec3(1.),vec3(1.,.65,.3),brass);
 vec3 pools=vec3(0.),shine=vec3(0.);
 vec3 anchor=floor((vWorld+vec3(8.,.0,7.))/vec3(16.,4.8,14.));
 float row=clamp(anchor.x+1.,0.,2.)+3.*clamp(anchor.z+1.,0.,2.)+9.*clamp(anchor.y,0.,1.);
 #ifdef SLAB
 row=rowIdForFloor;
 #endif
 if(abs(vWorld.x)<8.&&abs(vWorld.z)<7.&&vWorld.y>4.58&&vWorld.y<4.797)row=4.;
 float a2=pow(rough,4.);
 for(int i=0;i<18;i++){
  vec4 lamp=texelFetch(uSites,ivec2(i,int(row)),0);
  if(abs(lamp.w)<.001)break;
  vec3 delta=lamp.xyz-vWorld;
  float d=dot(delta,delta);
  vec3 L=delta*inversesqrt(.00001+d);
  float moon=step(lamp.w,0.);
  float light=abs(lamp.w)/(d+.43+1.5*moon);
  if(uTime>0.&&moon<.5){
   light*=1.+.033*sin(uTime*4.7+lamp.x*2.3+lamp.z*1.9)+.012*sin(uTime*8.9+lamp.y*5.1);
  }
  bool sconce=abs(lamp.w-3.55)<.01;
  if(sconce){
   // White glass through the centre with larger pools above and below.
   float aperture=smoothstep(.27,.94,abs(L.y));
   light*=.52+1.08*aperture;
  }
  if(i==0&&(isLamp>.5||crystal>.5))light*=.013;
  if(i==0&&vWorld.y>4.55&&vWorld.y<4.797)light*=.23;
  light*=1.-smoothstep(28.,105.,d);
  vec3 paint=mix(vec3(1.,.627,.354),vec3(.48,.72,1.),moon)*light;
  float ndl=max(dot(N,L),.0);
  pools+=paint*(ndl*.68+.096);
  // GGX with a finite emitter radius to bound near-field highlights.
  float nh=max(0.,dot(N,normalize(V+L)));
  float alpha=min(1.,a2+.036/(1.+d));
  float den=nh*nh*(alpha-1.)+1.;
  float D=alpha/(3.14159*den*den);
  float k=.125*(rough+1.)*(rough+1.);
  float G=ndl/(mix(ndl,1.,k)*mix(nv,1.,k));
  shine+=paint*min(5.,.155*D*G);
 }
 float ceiling=mod(max(vWorld.y,.0)+.002,4.8);
 float seam=1.-smoothstep(0.,.58,ceiling);
 float occlusion=(1.-seam*.51*(1.-abs(N.y)))*(1.-smoothstep(4.07,4.8,ceiling)*.44);
 float form=clamp(.56+dot(N,vec3(.22,.39,-.23)),.12,1.);
 vec3 fill=vec3(.097,.151,.185)*form+vec3(.058,.041,.029);
 vec3 surface=base*(pools+fill)*occlusion;
 vec3 env=textureLod(uRoom,R,rough*5.2).rgb;
 #ifdef SLAB
 // The elongated image of a wall light breaks up on the worn finish.
 if(marble<.5&&rug<.5)shine*=vec3(2.65,2.15,1.72);
 #endif
 surface+=specCol*spec*(shine+env*(brass*1.65+crystal+grazing*.6))*occlusion;
 surface+=base*velvet*(.32+tooth*.3)*grazing;
 surface+=crystal*(env*1.65+vec3(.05,.085,.12));
 if(vKind>7.5)surface=surface*.74+base*(env+.14)*1.4;
 if(vKind>6.5&&vKind<7.5)surface=surface*.36+vec3(.7,.418,.23);
 #ifdef SLAB
 outgoingLight=surface+outgoingLight*mix(vec3(.082,.057,.042),vec3(.112),max(marble,rug));
 #else
 outgoingLight=surface+outgoingLight*(.112+.03*brass);
 #endif
 #if NUM_DIR_LIGHT_SHADOWS > 0
 if(receiveShadow){
  DirectionalLightShadow s=directionalLightShadows[0];
  float shadow=getShadow(directionalShadowMap[0],s.shadowMapSize,s.shadowIntensity,s.shadowBias,s.shadowRadius,vDirectionalShadowCoord[0]);
  outgoingLight*=mix(vec3(.30,.37,.51),vec3(1.),shadow);
 }
 #endif
#ifdef SLAB
 if(abs(vWorld.y-uLevel)<.03 && spec>.02){
  vec4 uvp=uProjection*vec4(vWorld,1.);
  vec2 uvf=uvp.xy/uvp.w+fleck.xy*.002+tooth*.008+N.xz*.11;
  float spread=.002+rough*rough*(.032+.078*nv);
  vec3 sum=texture2D(uFloor,uvf).rgb*2.;
  for(int i=0;i<6;i++){
   float a=float(i)*2.4;sum+=texture2D(uFloor,uvf+vec2(cos(a),sin(a)*2.)*spread).rgb;
  }
  outgoingLight+=min(sum/8.,vec3(2.1))*spec*(.34+1.7*grazing);
 }
#endif
`
// Capture the actual entrance, stair and chandelier once, before guests
// arrive. No reflective cameras are on the architecture layer during capture.
const probe={value:null as T.CubeTexture|null}
export function captureBrass(gl:T.WebGLRenderer,scene:T.Scene){
 const target=new T.WebGLCubeRenderTarget(128,{type:T.HalfFloatType,generateMipmaps:true,minFilter:T.LinearMipmapLinearFilter})
 const camera=new T.CubeCamera(.08,23,target)
 camera.position.set(0,1.95,12)
 probe.value=null
 camera.update(gl,scene)
 probe.value=target.texture
}
export function material(map?:T.Texture,slab=false){
 const m=new T.MeshPhongMaterial({map:map||null,vertexColors:true,specular:0x16191a,shininess:40})
 m.onBeforeCompile=s=>{
  const {parquet,timber}=lumber()
  Object.assign(s.uniforms,{uOak:{value:parquet},uWalnut:{value:timber},uRoom:probe,uNoise:{value:grain},uSites:{value:lights},uProjection:reflected,uLevel:ground,uFloor:polish,uTime:lightClock})
  s.vertexShader='attribute float kind; varying float vKind; varying vec3 vWorld; varying vec3 vRoom;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvRoom=position;vWorld=(modelMatrix*vec4(position,1.)).xyz;vKind=kind;')
  s.fragmentShader=(slab?'#define SLAB 1\n':'')+header+s.fragmentShader.replace('#include <opaque_fragment>',finish+'\n#include <opaque_fragment>')
 }
 m.customProgramCacheKey=()=>slab?'stone':'millwork'
 return m
}
// The horizontal camera is updated outside the scene traversal. It sees only
// layers for the main architecture, never other reflectors.
export class Parquet{
 inverse=new T.Matrix4()
 plane=new Reflector(new T.PlaneGeometry(1,1),{textureWidth:512,textureHeight:320,clipBias:.002,multisample:0})
 constructor(){this.plane.rotation.x=-Math.PI/2}
 draw(gl:T.WebGLRenderer,scene:T.Scene,camera:T.PerspectiveCamera,y:number){
  const proxy=this.plane
  ground.value=-80;polish.value=null
  if(camera.position.y<y+.15)return
  proxy.position.y=y;proxy.updateMatrixWorld()
  proxy.getReflectionCamera(camera).layers.set(5)
  proxy.onBeforeRender(gl,scene,camera,proxy.geometry,proxy.material as T.Material,null as unknown as T.Group)
  // Reflector takes plane-local vertices, whereas each slab sends a world
  // point. Cancel the plane rotation and storey height exactly once.
  const projection=(proxy.material as T.ShaderMaterial).uniforms.textureMatrix.value
  reflected.value.multiplyMatrices(projection,this.inverse.copy(proxy.matrixWorld).invert())
  polish.value=proxy.getRenderTarget().texture;ground.value=y
 }
}
