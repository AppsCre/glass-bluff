import * as T from 'three'

// Evaluate the vista along the sight line through every window. Window glass,
// the courtyard fence, lamps, trees and distant hills have different depths.
export function grounds(){
 return new T.ShaderMaterial({
 vertexShader:`varying vec3 pane;
 void main(){
  pane=(modelMatrix*vec4(position,1.)).xyz;
  gl_Position=projectionMatrix*viewMatrix*vec4(pane,1.);
 }`,
 fragmentShader:`varying vec3 pane;
 float rand(vec2 p){
  vec3 p3=fract(vec3(p.xyx)*.1031);p3+=dot(p3,p3.yzx+33.33);return fract((p3.x+p3.y)*p3.z);
 }
 float soft(vec2 p){
  vec2 t=fract(p);t=t*t*(3.-2.*t);vec2 f=floor(p);
  return mix(mix(rand(f),rand(f+vec2(1.,0.)),t.x),mix(rand(f+vec2(0.,1.)),rand(f+1.),t.x),t.y);
 }
 void main(){
  vec3 r=normalize(pane-cameraPosition);
  vec3 moon=normalize(vec3(.352,.145,-1.));
  float d=distance(moon,r);
  float az=atan(r.x,r.z);
  vec2 clouds=r.xz*11.+r.y*vec2(7.,40.);
  float n=soft(clouds)*.7+soft(clouds*2.4)*.3;
  vec3 c=mix(vec3(.39,.84,1.42),vec3(.009,.032,.117),smoothstep(-.05,.56,r.y+n*.07));
  c+=vec3(.78,.88,1.)*(.011/(d*d+.013)+2.4*(1.-smoothstep(.045,.047,d)));
  c+=smoothstep(.45,.89,n)*vec3(.09,.17,.27);
  vec2 star=vec2(az,r.y)*66.;
  c+=step(.956,rand(floor(star)))*(1.-smoothstep(.016,.096,length(fract(star)-.5)));
  float horizon=.03+.076*sin(az*5.)+.036*cos(az*17.)+.026*n;
  if(r.y<horizon)c=mix(vec3(.058,.15,.217),vec3(.17,.31,.34),n);
  bool lateral=abs(pane.x)>23.5;
  float axis=lateral?r.z:r.x;
  float oblique=max(.11,abs(lateral?r.x:r.z));
  float start=lateral?pane.z:pane.x;
  for(int j=0;j<3;j++){
   float range=39.-float(j)*14.;
   vec2 p=vec2(start,pane.y)+vec2(axis,r.y)*range/oblique;
   if(j==0){
    float block=floor(p.x/5.);
    float height=3.+3.6*rand(vec2(block,2.));
    float roof=height+1.8*(1.-abs(fract(p.x*.2)-.5)*2.);
    if(p.y<roof){
     c=vec3(.027,.073,.119)*(.68+.44*rand(vec2(block,1.)));
     vec2 tile=p*vec2(.92,.64);
     if(p.y<height&&rand(floor(tile))>.68&&abs(fract(tile.x)-.5)<.122&&abs(fract(tile.y)-.5)<.236)c+=vec3(1.1,.48,.117);
    }
   }else{
    float cell=floor(p.x*.28);
    float t=abs(fract(p.x*.28)-.5);
    float h=rand(vec2(cell,range))*5.+1.;
    float tree=h*(1.-t*t*5.)+.72*soft(p*2.)+.35*soft(p*7.);
    if(p.y<tree)c=mix(vec3(.006,.021,.034),vec3(.026,.119,.143),soft(p)*soft(p*4.));
    if(p.y<.35)c=vec3(.02,.064,.087);
   }
  }
  vec2 yard=vec2(start,pane.y)+vec2(axis,r.y)*5./oblique;
  float x=(fract(yard.x/8.)-.5)*8.;
  float gl=length(vec2(x,yard.y-2.77));
  if(abs(x)<.045&&yard.y<2.64)c*=.11;
  c+=vec3(1.,.51,.125)*(.035/(gl*gl+.016)+2.*(1.-smoothstep(.124,.15,gl)));
  float frost=soft(vec2(start,pane.y)*7.)*soft(vec2(start,pane.y)*37.);
  gl_FragColor=vec4(c+vec3(.086,.18,.22)*(frost+.37),1.);
 }`
 })
}
