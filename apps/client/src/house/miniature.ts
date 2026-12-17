import * as T from 'three'

// Render once per change of player, using the actual coat and mask. This
// never reparents the live actor or changes visibility in a scoring mirror.
export function miniature(gl:T.WebGLRenderer,actor:T.Group,out:HTMLCanvasElement){
 const scene=new T.Scene(),model=actor.clone()
 model.position.set(0,0,0);model.rotation.set(0,-.17,0);model.visible=true
 model.traverse(o=>o.layers.set(0))
 const camera=new T.OrthographicCamera(-.408,.408,.50,-.50,.05,6)
 camera.position.set(0,1.39,3);camera.lookAt(0,1.24,0)
 const key=new T.DirectionalLight(0xffe3b6,2.3)
 key.position.set(-2,4,2)
 scene.add(model,key,new T.HemisphereLight(0xfff5e6,0xdd9363,1.85))
 scene.background=new T.Color(0x614338)
 const w=out.width,h=out.height,rt=new T.WebGLRenderTarget(w,h,{samples:2})
 rt.texture.colorSpace=T.SRGBColorSpace
 const previous=gl.getRenderTarget()
 gl.setRenderTarget(rt);gl.render(scene,camera);gl.setRenderTarget(previous)
 const data=new Uint8Array(w*h*4)
 gl.readRenderTargetPixels(rt,0,0,w,h,data)
 const c=out.getContext('2d')!,img=c.createImageData(w,h)
 for(let y=0;y<h;y++)img.data.set(data.subarray(y*w*4,(y+1)*w*4),(h-1-y)*w*4)
 c.putImageData(img,0,0)
 rt.dispose()
}
export const frame=`<canvas id="miniature" width="164" height="200" aria-hidden="true"></canvas>
<svg class="gilt" viewBox="0 0 100 124" aria-hidden="true">
 <defs>
  <linearGradient id="ormolu" x2="0.35" y2="1">
   <stop stop-color="#754024"/><stop offset=".17" stop-color="#ffe0a1"/><stop offset=".39" stop-color="#986030"/>
   <stop offset=".64" stop-color="#f9cc82"/><stop offset=".83" stop-color="#754523"/><stop offset="1" stop-color="#edb868"/>
  </linearGradient>
  <g id="crestLeaf" fill="url(#ormolu)" stroke="#5b361c" stroke-width=".75">
   <path d="M50 14Q40 12 34 17Q25 18 25 12C25 6 33 8 32 12Q28 9 28 13Q29 15 35 11Q42 7 50 14ZM48 13Q37 11 37 4Q44 5 48 13"/>
   <path d="M50 15Q42 10 50 0Q58 10 50 15Z"/>
  </g>
 </defs>
 <ellipse cx="50" cy="62" rx="42" ry="51" fill="none" stroke="url(#ormolu)" stroke-width="5"/>
 <ellipse cx="50" cy="62" rx="45" ry="54" fill="none" stroke="#e3b26a" stroke-dasharray="1.3 2.4" stroke-width="1.8"/>
 <use href="#crestLeaf"/><use href="#crestLeaf" transform="translate(100 0) scale(-1 1)"/>
 <use href="#crestLeaf" transform="rotate(180 50 62)"/><use href="#crestLeaf" transform="translate(0 124) scale(1 -1)"/>
</svg>`
