// Non-blocking OpenGame SDK bridge (ready, host pause, host mute, invite, player handle).
// Uses the bundled @opengamehq/sdk (or a platform-injected global, if present). The SDK
// handshakes with the opengame.io page; locally and offline it resolves at once and its
// invite link is null, so the game falls back to LAN links or a plain code.
import {og as sdk} from '@opengamehq/sdk'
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
const bridge=():OgGlobal|undefined=>{try{return window.OpenGame?.og??(sdk as unknown as OgGlobal)}catch{return undefined}}
let settle:()=>void=()=>{}
/** Resolves once the SDK has finished init (invite code and link are known), or after 5 s. */
export const openGameReady=new Promise<void>(r=>{settle=r;setTimeout(r,5000)})
let hostPaused=false
let hostMuted=false
let cachedHandle=''
const pauseListeners=new Set<(paused:boolean)=>void>()
const muteListeners=new Set<(muted:boolean)=>void>()
const handleListeners=new Set<(handle:string)=>void>()

export function initOpenGame(){
 const og=bridge()
 if(!og){settle();return}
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
  void Promise.resolve(og.init?.()).catch(()=>{}).finally(()=>{
   const h=og.player?.handle;if(h&&!cachedHandle)cachedHandle=h.trim()
   settle()
  })
 }catch{}
}

export function signalOpenGameReady(){
 if(readySent)return
 readySent=true
 try{bridge()?.ready?.()}catch{}
}

export function isOpenGameHost(){
 try{
  return Boolean(window.OpenGame?.og||(typeof location!=='undefined'&&/\.(opengame\.gg|opengamesandbox\.com)$/.test(location.hostname)))
 }catch{return false}
}

export function getOpenGameInviteCode(){
 try{
  const raw=bridge()?.invite?.code
  return typeof raw==='string'?raw.trim().toUpperCase():''
 }catch{return ''}
}

export function getOpenGameInviteLink(code:string){
 try{
  const url=bridge()?.invite?.link?.(code)
  return typeof url==='string'&&/^https?:\/\//.test(url)?url:''
 }catch{return ''}
}

export function getOpenGameHandle(){
 try{
  return (bridge()?.player?.handle||cachedHandle||'').trim()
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
