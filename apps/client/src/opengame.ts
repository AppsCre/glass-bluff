// Non-blocking OpenGame SDK bridge (ready, host pause, host mute, invite, player handle).
// Uses the platform-injected global when running inside OpenGame and degrades
// cleanly to a no-op locally or in the standalone offline edition.
type OgAudio={onHostMute?:(cb:(muted:boolean)=>void)=>void}
type OgInvite={
 code?:string|null
 link?:(code:string)=>string|null|undefined
}
type OgPlayer={
 handle?:string|null
 onChange?:(cb:(player:{handle?:string|null})=>void)=>void
}
type OgGlobal={
 init?:()=>Promise<unknown>|unknown
 ready?:()=>void
 onPause?:(cb:(paused:boolean)=>void)=>void
 audio?:OgAudio
 invite?:OgInvite
 player?:OgPlayer
}
declare global{
 interface Window{OpenGame?:{og?:OgGlobal}}
}

let readySent=false
let hostPaused=false
let hostMuted=false
let cachedHandle=''
const pauseListeners=new Set<(paused:boolean)=>void>()
const muteListeners=new Set<(muted:boolean)=>void>()
const handleListeners=new Set<(handle:string)=>void>()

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
  if(og.player?.handle){
   cachedHandle=og.player.handle.trim()
  }
  og.player?.onChange?.(player=>{
   cachedHandle=(player?.handle||'').trim()
   for(const fn of handleListeners)fn(cachedHandle)
  })
  void Promise.resolve(og.init?.()).catch(()=>{})
 }catch{}
}

export function signalOpenGameReady(){
 if(readySent)return
 readySent=true
 try{window.OpenGame?.og?.ready?.()}catch{}
}

export function isOpenGameHost(){
 try{
  return Boolean(window.OpenGame?.og||(typeof location!=='undefined'&&location.hostname.endsWith('.opengame.gg')))
 }catch{return false}
}

export function getOpenGameInviteCode(){
 try{
  const raw=window.OpenGame?.og?.invite?.code
  return typeof raw==='string'?raw.trim().toUpperCase():''
 }catch{return ''}
}

export function getOpenGameInviteLink(code:string){
 try{
  const url=window.OpenGame?.og?.invite?.link?.(code)
  return typeof url==='string'&&/^https?:\/\//.test(url)?url:''
 }catch{return ''}
}

export function getOpenGameHandle(){
 try{
  return (window.OpenGame?.og?.player?.handle||cachedHandle||'').trim()
 }catch{return cachedHandle}
}

export function onOpenGameHandle(fn:(handle:string)=>void){
 handleListeners.add(fn)
 const current=getOpenGameHandle()
 if(current)fn(current)
 return ()=>{handleListeners.delete(fn)}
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
