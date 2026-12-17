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
float albedo=1.;
float spec=.014;
vec3 base=diffuseColor.rgb;
#ifdef SLAB
 float marble=step(.5,vKind-5.0);
 float rowIdForFloor=floor((vWorld.x+24.)/16.)+3.*floor((vWorld.z+21.)/14.)+9.*step(4.,vWorld.y);
 vec2 uvDist=abs(vMapUv-.5);
 float rug=step(uvDist.x,.262)*step(uvDist.y,.259);
 if(rowIdForFloor==4.||rowIdForFloor==7.)rug=step(uvDist.x,.1295);
 if(rowIdForFloor==11.)rug=step(uvDist.x,.100)*step(uvDist.y,.26);
 if(rowIdForFloor==1.||rowIdForFloor==2.||rowIdForFloor==13.||rowIdForFloor>=16.)rug=0.;
 rug=clamp(rug,0.,1.);
 float geode=fbm(st*1.65);
 float vein=1.-smoothstep(.0,.036+fwidth(geode),abs(geode-.46));
 albedo*=.68;
 albedo+=marble*(1.-rug)*(.32*tooth+vein*.25);
 spec=mix(.076,.26,marble)*(1.-.96*rug);
 if(rowIdForFloor==16.)spec=.184;
 base=mix(base,base*vec3(.8,.87,.95),marble);
 velvet=rug;
#else
 if(wood>.5){
  vec2 w=st.yx;
  if(abs(N.y)>.59||abs(N.y)<.01&&mod(st.y,1.)<.22) w=w.yx;
  float k=fbm(w*vec2(2.4,13.5));
  albedo*=.59+.7*k+.094*cos(210.*w.y+k*27.+tooth*2.);
  spec=.064;
 }
 if(brass>.5){
  base*=vec3(1.1,1.14,1.1);spec=.36;
  albedo*=1.+tooth*.46;
 }
 if(roc>.5)albedo+=.33*tooth;
 if(crystal>.5)spec=.94;
#endif
 albedo+=fleck.x*(.11+velvet*.23)+tooth*.155;
 base*=max(.1,albedo);
 float grazing=pow(1.-nv,3.);
 N=normalize(N+fleck*(.019+.025*wood+.023*velvet));
 vec3 R=reflect(-V,N);
 vec3 specCol=mix(vec3(1.),base,brass*.85);
 vec3 pools=vec3(0.),shine=vec3(0.);
 vec3 anchor=floor((vWorld+vec3(8.,.0,7.))/vec3(16.,4.8,14.));
 float row=clamp(anchor.x+1.,0.,2.)+3.*clamp(anchor.z+1.,0.,2.)+9.*clamp(anchor.y,0.,1.);
 #ifdef SLAB
 row=rowIdForFloor;
 #endif
 if(abs(vWorld.x)<8.&&abs(vWorld.z)<7.&&vWorld.y>4.58&&vWorld.y<4.797)row=4.;
 for(int i=0;i<18;i++){
  vec4 lamp=texelFetch(uSites,ivec2(i,int(row)),0);
  if(abs(lamp.w)<.001)break;
  vec3 delta=lamp.xyz-vWorld;
  float d=dot(delta,delta);
  vec3 L=delta*inversesqrt(.00001+d);
  float moon=step(lamp.w,0.);
  float light=abs(lamp.w)/(d+.4+1.5*moon);
  if(uTime>0.&&moon<.5){
   float flick=1.+.048*sin(uTime*4.7+lamp.x*2.3+lamp.z*1.9)+.028*sin(uTime*8.9+lamp.y*5.1)+.016*cos(uTime*13.7+lamp.x*4.1);
   light*=flick;
  }
  if(i==0&&(isLamp>.5||crystal>.5))light*=.013;
  if(i==0&&vWorld.y>4.55&&vWorld.y<4.797)light*=.23;
  light*=1.-smoothstep(28.,105.,d);
  vec3 paint=mix(vec3(1.,.496,.187),vec3(.241,.68,1.),moon)*light;
  float ndl=max(dot(N,L),.0);
  pools+=paint*(ndl*.74+.15);
  float power=mix(41.,105.,brass)+crystal*55.;
  float hotspot=pow(max(.0,dot(R,L)),power*.36);
  shine+=paint*hotspot*(1.6+brass*3.0+crystal*3.);
 }
 float ceiling=mod(max(vWorld.y,.0)+.002,4.8);
 float seam=1.-smoothstep(0.,.58,ceiling);

 float occlusion=(1.-seam*.44*(1.-abs(N.y)))*(1.-smoothstep(4.07,4.8,ceiling)*.36);
 float form=clamp(.56+dot(N,vec3(.22,.39,-.23)),.12,1.);
 vec3 fill=vec3(.087,.185,.268)*form+vec3(.07,.045,.03);
 vec3 surface=base*(pools+fill)*occlusion;
 float gleam=pow(max(0.,dot(R,normalize(vec3(.22,.38,-.75)))),12.);
 float band=smoothstep(.36,.42,R.y)*(1.-smoothstep(.56,.62,R.y));
 vec3 env=vec3(.117,.193,.27)*(.27+.73*max(R.y,0.))+vec3(.98,.69,.42)*(band+.04)+vec3(.29,.52,.85)*gleam;
 surface+=specCol*spec*(shine+env*(brass+crystal+grazing));
 surface+=base*velvet*(.5+tooth)*grazing;
 surface+=crystal*(env*1.8+vec3(.06,.17,.2));
 if(vKind>7.5)surface=surface*.74+base*(env+.14)*1.4;
 if(vKind>6.5&&vKind<7.5)surface=surface*.36+vec3(.7,.418,.23);
 outgoingLight=surface+outgoingLight*(.195+.087*brass);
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
  vec2 uvf=uvp.xy/uvp.w+fleck.xy*.004+tooth*.003;
  float spread=.002+.007*nv;
  vec3 sum=texture2D(uFloor,uvf).rgb*2.;
  for(int i=0;i<6;i++){
   float a=float(i)*2.4;sum+=texture2D(uFloor,uvf+vec2(cos(a),sin(a)*2.)*spread).rgb;
  }
  outgoingLight+=min(sum/8.,vec3(2.1))*spec*(.49+1.9*grazing);
 }
#endif
`
export function material(map?:T.Texture,slab=false){
 const m=new T.MeshPhongMaterial({map:map||null,vertexColors:true,specular:0x16191a,shininess:40})
 m.onBeforeCompile=s=>{
  Object.assign(s.uniforms,{uNoise:{value:grain},uSites:{value:lights},uProjection:reflected,uLevel:ground,uFloor:polish,uTime:lightClock})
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
