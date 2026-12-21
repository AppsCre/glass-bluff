import * as T from 'three'
import {FullScreenQuad} from 'three/examples/jsm/postprocessing/Pass.js'

export type LensState={
 time:number
 lock:number
 flash:number
 bank:number
 fading:number
 safe:number
 night:number
 silver:number
 daze:number
 reduced:boolean
}
const neutral:LensState={time:0,lock:0,flash:0,bank:0,fading:0,safe:0,night:0,silver:0,daze:0,reduced:false}

const vertexShader=`varying vec2 vUv; void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}`

// Soft-knee HDR highlight extraction with firefly clamp (keeps lit walls clean, blooms lamps/chandeliers/traces).
const highFrag=`varying vec2 vUv;
uniform sampler2D image;
uniform vec2 pixel;
void main(){
 vec3 sum=vec3(0.);
 for(int i=-1;i<=1;i++)for(int j=-1;j<=1;j++){
  vec3 s=min(texture2D(image,vUv+vec2(float(i),float(j))*pixel*1.5).rgb,vec3(12.));
  float luma=dot(s,vec3(.2126,.7152,.0722));
  float knee=.45;
  float soft=clamp(luma-.86+knee,0.,2.*knee);
  soft=soft*soft/(4.*knee+.0001);
  float contrib=max(soft,luma-.86)/max(luma,.0001);
  sum+=s*max(0.,contrib);
 }
 gl_FragColor=vec4(sum/9.,1.);
}`

// 9-tap separable Gaussian blur for velvety, artefact-free optical halation.
const blurFrag=`varying vec2 vUv;
uniform sampler2D src;
uniform vec2 stepDir;
void main(){
 vec3 c=texture2D(src,vUv).rgb*.227027;
 c+=(texture2D(src,vUv+stepDir*1.384615).rgb+texture2D(src,vUv-stepDir*1.384615).rgb)*.316216;
 c+=(texture2D(src,vUv+stepDir*3.230769).rgb+texture2D(src,vUv-stepDir*3.230769).rgb)*.070270;
 gl_FragColor=vec4(c,1.);
}`

const frag=`varying vec2 vUv;
uniform sampler2D image;
uniform sampler2D depth;
uniform sampler2D bloom;
uniform sampler2D bloomWide;
uniform vec2 pixel;
uniform float focus;
uniform float uTime;
uniform float uLock;
uniform float uFlash;
uniform float uBank;
uniform float uFading;
uniform float uSafe;
uniform float uReduced;
uniform float uNight;
uniform float uSilver;
uniform float uDaze;

float distanceToEye(vec2 uv){return 3.5/(70.-texture2D(depth,uv).r*69.95);}
vec3 pos(vec2 uv){return vec3((uv-.5)*vec2(pixel.y/pixel.x,1.)*focus,-1.)*distanceToEye(uv);}
float hash(vec2 p){
 vec3 p3=fract(vec3(p.xyx)*.1031);
 p3+=dot(p3,p3.yzx+33.33);
 return fract((p3.x+p3.y)*p3.z);
}

void main(){
 vec3 p=pos(vUv);
 vec3 normal=normalize(cross(dFdx(p),dFdy(p)));
 float shade=0.;
 vec2 axis=vec2(.866,.5);
 float radius=clamp(.30/(focus*-p.z),pixel.y*4.,.095);
 for(int i=1;i<=12;i++){
  axis=mat2(-.73737,.67549,-.67549,-.73737)*axis;
  vec3 q=pos(vUv+pixel/pixel.y*axis*(float(i)*radius/12.))-p;
  float d=max(length(q),.0001);
  shade+=max(0.,dot(normal,q)/d-.12-.001/d)*(1.-smoothstep(.03,.49,d));
 }

 vec2 centered=vUv-.5;
 float edge=dot(centered,centered);
 float ca=(uFading*.0048+uFlash*.0032)*(1.-uReduced)*smoothstep(.04,.34,edge);
 vec3 sceneCol;
 if(ca>.00015){
  vec2 shift=centered*ca;
  sceneCol=vec3(
   texture2D(image,vUv+shift).r,
   texture2D(image,vUv).g,
   texture2D(image,vUv-shift).b
  );
 }else{
  sceneCol=texture2D(image,vUv).rgb;
 }
 // Dazzled: a second, drifting image of the room, brightest right after the portrait.
 if(uDaze>.003){
  vec2 sway=vec2(sin(uTime*3.1),cos(uTime*2.3))*.013*uDaze*(1.-uReduced);
  vec3 ghost=(texture2D(image,vUv+sway).rgb+texture2D(image,vUv-sway).rgb)*.5;
  sceneCol=mix(sceneCol,ghost,.5*uDaze)+vec3(.07,.1,.11)*uDaze*uDaze*smoothstep(.02,.35,edge);
 }

 vec3 light=sceneCol*max(.30,1.-shade*.215);

 // Dual-scale cinema optical bloom: crisp 1/4-res inner core + velvety 1/8-res atmospheric halation
 // plus a whisper-subtle wide horizontal anamorphic glint on the brightest highlights.
 vec3 hazeNear=texture2D(bloom,vUv).rgb;
 vec3 hazeFar=texture2D(bloomWide,vUv).rgb;
 vec3 anam=(texture2D(bloomWide,vUv+vec2(pixel.x*18.,0.)).rgb+texture2D(bloomWide,vUv-vec2(pixel.x*18.,0.)).rgb)*.5;
 vec3 halation=mix(vec3(1.04,.97,.90),vec3(1.10,.96,.76),uBank);
 light+=(hazeNear*.22+hazeFar*.28+anam*vec3(1.05,.94,.78)*.10)*halation*(.58+uFlash*.45+uSafe*.22);

 // Subtle silver-gold shutter pulse on catch (clamped so it never whites out).
 float flashAmp=uFlash*(1.-.45*uReduced);
 vec3 flashTint=mix(vec3(.76,.96,1.),vec3(1.,.86,.52),uBank);
 light+=flashTint*flashAmp*(.13+.18*smoothstep(.08,.42,edge));

 // Sanctuary dreamy aqua-gold warmth.
 light+=vec3(.04,.11,.12)*uSafe*(.35+smoothstep(.06,.38,edge));

 // Candles out: the house sinks into moonlight. Only glass, gilt and lamps still burn.
 if(uNight>.003){
  float glow=smoothstep(.62,1.7,dot(sceneCol,vec3(.2126,.7152,.0722)));
  float lantern=1.-smoothstep(.02,.24,edge);
  vec3 dusk=mix(vec3(.075,.12,.25),vec3(.36,.31,.3),lantern*lantern);
  light*=mix(vec3(1.),mix(dusk,vec3(1.15),glow),uNight);
 }
 // Silver hour: the whole house takes on the colour of a mirror.
 if(uSilver>.003){
  float grey=dot(light,vec3(.2126,.7152,.0722));
  light=mix(light,vec3(grey)*vec3(.94,1.04,1.18),uSilver*.55);
  light+=vec3(.05,.08,.11)*uSilver*smoothstep(.07,.45,edge);
 }

 // Filmic ACES shoulder in linear light (single tone curve).
 light*=.92;
 vec3 c=clamp((light*(2.51*light+.03))/(light*(2.43*light+.59)+.14),0.,1.);

 // Split-tone film grade: deep velvet cool shadows, subtly warm highlights.
 float luma=dot(c,vec3(.2126,.7152,.0722));
 c+=vec3(.005,.005,.0045)*pow(1.-c,vec3(3.2));
 c=mix(vec3(luma),c,.91);
 c*=mix(vec3(.99,1.,1.01),vec3(1.025,1.005,.985),smoothstep(.25,.85,luma));

 // Fading desaturation + subtle crimson-plum pulse at screen periphery.
 if(uFading>.001){
  float pulse=.5+.5*sin(uTime*6.8)*(1.-uReduced);
  float desat=uFading*(.26+.14*pulse)*smoothstep(.02,.32,edge);
  c=mix(c,vec3(luma),desat);
  c=mix(c,c*vec3(1.08,.76,.80)+vec3(.07,.01,.025),uFading*(.28+.18*pulse)*smoothstep(.10,.44,edge));
 }

 // Optical vignette + subtle mirror-lock focus pull.
 float vig=smoothstep(.16,.68,edge)*(.17+uLock*.15);
 c*=1.-vig;

 // Ultra-fine dynamic 35mm film grain (off in reduced motion).
 if(uReduced<.5){
  float n=hash(floor(gl_FragCoord.xy)+fract(uTime*17.3)*127.)-.5;
  c+=n*(.003+uFading*.005);
 }

 gl_FragColor=vec4(clamp(c,0.,1.),1.);
 #include <colorspace_fragment>
}`

function pass(fragmentShader:string,values:Record<string,T.IUniform>){
 return new FullScreenQuad(new T.ShaderMaterial({vertexShader,fragmentShader,uniforms:values,depthTest:false,depthWrite:false}))
}

export class Lens{
 scene=new T.WebGLRenderTarget(8,8,{type:T.HalfFloatType,samples:2,depthTexture:new T.DepthTexture(8,8)})
 glowA=new T.WebGLRenderTarget(8,8,{type:T.HalfFloatType,depthBuffer:false})
 glowB=new T.WebGLRenderTarget(8,8,{type:T.HalfFloatType,depthBuffer:false})
 wideA=new T.WebGLRenderTarget(8,8,{type:T.HalfFloatType,depthBuffer:false})
 wideB=new T.WebGLRenderTarget(8,8,{type:T.HalfFloatType,depthBuffer:false})
 pixel=new T.Vector2()
 stepH=new T.Vector2()
 stepV=new T.Vector2()
 wideH=new T.Vector2()
 wideV=new T.Vector2()
 focus={value:1}
 uTime={value:0}
 uLock={value:0}
 uFlash={value:0}
 uBank={value:0}
 uFading={value:0}
 uSafe={value:0}
 uReduced={value:0}
 uNight={value:0}
 uSilver={value:0}
 uDaze={value:0}
 high=pass(highFrag,{image:{value:this.scene.texture},pixel:{value:this.pixel}})
 blurH=pass(blurFrag,{src:{value:this.glowA.texture},stepDir:{value:this.stepH}})
 blurV=pass(blurFrag,{src:{value:this.glowB.texture},stepDir:{value:this.stepV}})
 wideBlurH=pass(blurFrag,{src:{value:this.glowA.texture},stepDir:{value:this.wideH}})
 wideBlurV=pass(blurFrag,{src:{value:this.wideB.texture},stepDir:{value:this.wideV}})
 tone=pass(frag,{
  image:{value:this.scene.texture},pixel:{value:this.pixel},depth:{value:this.scene.depthTexture},
  bloom:{value:this.glowA.texture},bloomWide:{value:this.wideA.texture},focus:this.focus,
  uTime:this.uTime,uLock:this.uLock,uFlash:this.uFlash,uBank:this.uBank,
  uFading:this.uFading,uSafe:this.uSafe,uReduced:this.uReduced,
  uNight:this.uNight,uSilver:this.uSilver,uDaze:this.uDaze
 })
 render(gl:T.WebGLRenderer,scene:T.Scene,camera:T.PerspectiveCamera,state:LensState=neutral){
  const {width:w,height:h}=gl.domElement
  const bw=Math.max(8,Math.ceil(w/4)),bh=Math.max(8,Math.ceil(h/4))
  const ww=Math.max(8,Math.ceil(w/10)),wh=Math.max(8,Math.ceil(h/10))
  this.pixel.set(1/w,1/h)
  this.stepH.set(1.25/bw,0);this.stepV.set(0,1.25/bh)
  this.wideH.set(1.85/ww,0);this.wideV.set(0,1.55/wh)
  this.focus.value=2*Math.tan(camera.fov*Math.PI/360)
  this.uTime.value=state.time
  this.uLock.value=state.lock
  this.uFlash.value=state.flash
  this.uBank.value=state.bank
  this.uFading.value=state.fading
  this.uSafe.value=state.safe
  this.uReduced.value=state.reduced?1:0
  this.uNight.value=state.night
  this.uSilver.value=state.silver
  this.uDaze.value=state.daze
  this.scene.setSize(w,h);this.glowA.setSize(bw,bh);this.glowB.setSize(bw,bh)
  this.wideA.setSize(ww,wh);this.wideB.setSize(ww,wh)
  gl.setRenderTarget(this.scene);gl.render(scene,camera)
  gl.setRenderTarget(this.glowA);this.high.render(gl)
  gl.setRenderTarget(this.glowB);this.blurH.render(gl)
  gl.setRenderTarget(this.glowA);this.blurV.render(gl)
  gl.setRenderTarget(this.wideB);this.wideBlurH.render(gl)
  gl.setRenderTarget(this.wideA);this.wideBlurV.render(gl)
  gl.setRenderTarget(null);this.tone.render(gl)
 }
}
