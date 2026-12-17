// Stage 1 non-blocking OpenGame SDK bridge (ready, host pause, host mute).
// Uses the platform-injected global when running inside OpenGame and degrades
// cleanly to a no-op locally or in the standalone offline edition.
type OgAudio={onHostMute?:(cb:(muted:boolean)=>void)=>void}
type OgGlobal={
 init?:()=>Promise<unknown>|unknown
 ready?:()=>void
 onPause?:(cb:(paused:boolean)=>void)=>void
 audio?:OgAudio
}
declare global{
 interface Window{OpenGame?:{og?:OgGlobal}}
}

let readySent=false
let hostPaused=false
let hostMuted=false
const pauseListeners=new Set<(paused:boolean)=>void>()
const muteListeners=new Set<(muted:boolean)=>void>()

export function initOpenGame(){
 const og=window.OpenGame?.og
 if(!og)return
 try{
  og.onPause?.(paused=>{
   hostPaused=!!paused
   for(const fn of pauseListeners)fn(hostPaused)
  })
  og.audio?.onHostMute?.(muted=>{
   hostMuted=!!muted
   for(const fn of muteListeners)fn(hostMuted)
  })
  void Promise.resolve(og.init?.()).catch(()=>{})
 }catch{}
}

export function signalOpenGameReady(){
 if(readySent)return
 readySent=true
 try{window.OpenGame?.og?.ready?.()}catch{}
}

export function isHostPaused(){return hostPaused}
export function isHostMuted(){return hostMuted}
export function onHostPause(fn:(paused:boolean)=>void){
 pauseListeners.add(fn)
 if(hostPaused)fn(true)
 return ()=>{pauseListeners.delete(fn)}
}
export function onHostMute(fn:(muted:boolean)=>void){
 muteListeners.add(fn)
 if(hostMuted)fn(true)
 return ()=>{muteListeners.delete(fn)}
}
