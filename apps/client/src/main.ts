import {ready} from './cast/pear'
import {installHouse} from './house/play'
import {replayGuide} from './house/guidance'
import {initOpenGame,signalOpenGameReady,isHostMuted,onHostMute,onHostPause} from './opengame'

import './style.css'
import {Theatre,names,paneNames} from './renderer'
import {Sound} from './audio'
import {FriendRoom,resumableRoom} from './online'
import type {Match,Proof,Seat,Input,XY,Cue} from '../../../production/contracts'
import {createMatch,idle,step,aim16} from '../../../packages/rules/index.ts'
import {createHouse} from '../../../packages/house/index.ts'
import spec from '../../../production/baseline.json'

const $=<T extends HTMLElement=HTMLElement>(id:string)=>document.getElementById(id)! as T
const panel=$<HTMLDialogElement>('panel'),title=$('title'),court=$('court'),overlay=$<HTMLCanvasElement>('overlay')
const sound=new Sound()
const opts={toggle:false,contrast:false,reduced:matchMedia('(prefers-reduced-motion: reduce)').matches,level:'easy' as 'easy'|'normal',volume:64,music:70,ambience:70,mute:false}
try{Object.assign(opts,JSON.parse(localStorage.getItem('salon.options')||'{}'))}catch{}
function apply(){
 sound.muted=!!opts.mute||isHostMuted();sound.gain=opts.volume/100;sound.musicGain=opts.music/100;sound.ambienceGain=opts.ambience/100;sound.level()
 document.body.classList.toggle('reduced',opts.reduced);document.body.classList.toggle('contrast',opts.contrast)
 $('waves').setAttribute('d',opts.mute?'M16 9l6 6m-6 0 6-6':'M16 9q3 3 0 6M19 6q5 6 0 12')
 $('speaker').setAttribute('aria-label',opts.mute?'Enable sound':'Mute sound')
 try{localStorage.setItem('salon.options',JSON.stringify(opts))}catch{}
}
initOpenGame()
await ready
onHostMute(()=>apply())
apply()
sound.setMusicMood('title')
const wakeOnce=()=>{sound.wake();window.removeEventListener('pointerdown',wakeOnce);window.removeEventListener('keydown',wakeOnce)}
window.addEventListener('pointerdown',wakeOnce,{passive:true})
window.addEventListener('keydown',wakeOnce,{passive:true})
for(let i=0;i<46;i++){
 const el=document.createElement('i')
 el.style.cssText='left:'+Math.random()*100+'%;top:'+Math.random()*115+'%;animation-delay:-'+Math.random()*13+'s;animation-duration:'+(7+Math.random()*8)+'s'
 $('dust').append(el)
}
type Mode='home'|'house'|'local'|'learn'|'friend'
let stage:Theatre|undefined,mode:Mode='home',match=createMatch(),room:FriendRoom|undefined,me:Seat=0
let proof:Proof|null=null,lesson=0,house=createHouse(1,'easy',1),historyList:Proof[]=[],inspect=-1
let menu='',lastRoom='',hudStamp='',drawCount=0,acc=0,lastTime=0,preparing=false
// Registered after mode and menu exist: inside OpenGame the host can report a pause straight away.
onHostPause(paused=>{if(paused&&mode!=='home'&&mode!=='friend'&&!menu)settings()})
const pressed=new Set<string>(),aim=[0,Math.PI],latched=[false,false],tapped=[false,false],dropped=[false,false]
let pointer:XY|null=null,mouse=false,until=0,lastReveal=-1
const btn=(a:string,t:string,style='')=>'<button data-act="'+a+'" class="'+style+'">'+t+'</button>'
const back=(text='Back')=>btn('back',text,'quiet')
const key=(word:string)=>'<kbd>'+word+'</kbd>'
const toggle=(id:string,label:string,on:boolean)=>'<label>'+label+'<input type="checkbox" id="'+id+'" '+(on?'checked':'')+'></label>'
function clearControls(){
 pressed.clear();latched.fill(false);tapped.fill(false);dropped.fill(false);mouse=false;sound.stop()
}
function dialog(id:string,heading:string,body:string,over='The Silver Salon'){
 menu=id;clearControls()
 panel.innerHTML='<div class="eyebrow">◆ &nbsp; '+over+' &nbsp; ◆</div><h2 id="heading">'+heading+'</h2>'+body
 if(!panel.open)panel.showModal()
 panel.scrollTop=0
 panel.querySelector<HTMLButtonElement>(id==='settings'?'button.primary':'button:not(:disabled)')?.focus({preventScroll:true})
}
function dismiss(){
 if(panel.open)panel.close()
 menu='';clearControls();(document.activeElement as HTMLElement)?.blur()
}
function controls(){
 return mode==='local'?
 '<p class="a">Lark &nbsp; WASD moves · Q / E turns · Space raises</p><p class="b">Fox &nbsp; Arrows move · , / . turn · / raises</p>':
 '<p class="keys">'+key('WASD')+' Move &nbsp; '+key('Mouse')+' Aim &nbsp; '+key('Space')+' or click to raise</p>'
}
function howToPlay(){
 dialog('guide','How to Play',
  '<div class="race-rules">'+
  '<p><b>Restore your mirror</b>Find the glowing glass. Tap '+key('E')+' to pick it up, then stand still and hold '+key('E')+' to fit it. Once your reflection appears, fit three more pieces.</p>'+
  '<p><b>Guard your reflection</b>Stand still, aim at a rival and '+(opts.toggle?'tap':'hold')+' '+key('Space')+' to take their portrait: it dazzles them, speeds you up and knocks loose the glass they carry. A catch through a wall mirror can even break a fitted piece. Move out of sight when a rival targets you.</p>'+
  '<p><b>Bluff</b>Press '+key('Q')+' to leave a porcelain double and vanish for a moment. Whoever frames your double shatters it, gets dazzled and drops their glass.</p>'+
  '<p><b>Light the glass</b>Follow the gold diamond upstairs. Be first to hold '+key('E')+' in the Ballroom light until your mirror blazes. Anyone can stop you, but the glass remembers half. If time runs out, the player with the most fitted pieces wins.</p>'+
  '<p><b>The house stirs</b>Candles go out, gilded glass worth two pieces appears, and in the silver hour any portrait breaks a piece.</p></div>'+
  '<p class="keys">'+key('WASD')+' Move &nbsp; '+key('Mouse')+' Look &nbsp; '+key('Shift')+' Run &nbsp; '+key('Q')+' Bluff<br>'+key('M')+' Map &nbsp; '+key('V')+' Camera &nbsp; '+key('P')+' Pause &amp; controls</p>'+
  btn('dismiss','Back','primary'),'Shard Race')
}
function settings(){
 dialog('settings',mode==='home'?'Settings':mode==='friend'?'Duel continues':'Paused',
 (mode==='home'?btn('replayGuide','Replay Shard Race hints','quiet'):
 controls()+'<p>Stop moving. Keep your rival in the glass for half a second, directly or in a wall mirror.</p>')+
 (mode==='home'||mode==='house'?'<label>House rival<select id="level"><option value="easy">Easy</option><option value="normal">Normal</option></select></label>':'')+
 toggle('toggle','Toggle instead of hold',opts.toggle)+toggle('reduced','Reduced motion',opts.reduced)+toggle('contrast','Higher contrast',opts.contrast)+
 '<label>Effects<input type="range" id="volume" min="0" max="100" value="'+opts.volume+'"></label>'+
 '<label>Music<input type="range" id="musicVol" min="0" max="100" value="'+opts.music+'"></label>'+
 '<label>Ambience<input type="range" id="ambienceVol" min="0" max="100" value="'+opts.ambience+'"></label>'+
 toggle('mute','Mute all sounds',opts.mute)+
 btn('dismiss',mode==='home'?'Done':'Resume','primary')+(mode!=='home'?btn('home','Leave duel','quiet'):btn('about','Credits & Salon controls','quiet')),mode==='home'?'Bellweather Manor':'The Silver Salon')
 if($('level'))$<HTMLSelectElement>('level').value=opts.level
}
function pause(){
 if(menu==='settings'||menu==='guide'){dismiss();return}
 if(menu==='about'){settings();return}
 if(menu==='friend'||menu==='local'){friendsBack();return}
 if(menu==='result'||menu==='complete'||menu==='lobby'||menu==='error'){goHome();return}
 if(inspect!==-1){inspect=-1;result();return}
 if(menu)return
 settings()
}
const roomServerMissing=location.hostname.endsWith('opengame.gg')&&!(import.meta as unknown as {env?:Record<string,string>}).env?.VITE_ROOM_URL
const standalone=location.protocol==='file:'||document.documentElement.hasAttribute('data-offline')||roomServerMissing
function friendsBack(){if(menu==='local'&&!standalone)friends();else dismiss()}
function friends(){
 dialog('friend','Duel a friend','<p>Share a keyboard or send an invitation to a second browser on this network.</p>'+
 btn('local','Share one keyboard','primary')+btn('host','Create a room')+
 '<p class="keys">Rooms use the match server, which receives your IP address. No sign-in needed.</p>'+back())
}
function result(){
 if(lesson){dialog('complete','You’re ready','<p>You framed Fox, used the Crown and escaped a reflection. Now try it against a moving rival.</p>'+btn('house','Play the house','primary')+btn('home','Back to salon','quiet'),'Lesson complete');return}
 const [a,b]=match.scores,draw=match.blanks>=spec.duel.blankLimit
 const winner=a>b?0:1
 const votes=room?.again
 const msg=draw?'Three blank rounds. Neither player takes the set.':(mode==='local'?names[winner]:winner===me?'You':names[winner])+' captured three portraits.'
 const prints=historyList.map((p,k)=>{
  const f=p.outcome.winners[0]
  if(p.outcome.kind!=='portrait'||!f)return ''
  return '<button class="print '+(f.winner?'b':'a')+'" data-act="proof-'+k+'" aria-label="Inspect round '+p.round+'"><span class="bust '+(f.subject?'fox':'lark')+'"></span><small>'+paneNames[f.path.route]+'</small></button>'
 }).join('')
 dialog('result',draw?'A draw':names[winner]+' wins', '<p class="eyebrow"><span class="a">Lark &nbsp; '+a+'</span> &nbsp; / &nbsp; <span class="b">'+b+' &nbsp; Fox</span></p><p>'+msg+'</p><div class="prints">'+prints+'</div>'+
 (votes?.[me]?'<p>Waiting for a rematch…</p>':btn('again',votes?.[1-me]?'Accept rematch':'Play again','primary'))+
  (historyList.length?btn('inspect','Inspect portraits'):'')+btn('home','Leave duel','quiet'),'Set complete')
 panel.querySelector<HTMLButtonElement>('.primary')?.focus()
}
function goHome(){
 room?.close();room=undefined;dismiss();mode='home';me=0;proof=null;lesson=0;inspect=-1
 title.hidden=false;court.hidden=true;lastRoom='';hudStamp='';historyList=[]
 sound.duckMusic('pause',false);sound.setMusicMood('title')
 const u=new URL(location.href)
 if(u.searchParams.has('join')){u.searchParams.delete('join');history.replaceState(null,'',u)}
}
function prepare(){
 if(stage)return true
 try{
  stage=new Theatre($<HTMLCanvasElement>('scene'),overlay)
  return true
 }catch(e){
  console.error(e);dialog('error','The room couldn’t open','<p>This court needs WebGL 2. Check hardware acceleration or try a different browser.</p>'+btn('reload','Retry','primary')+btn('home','Back','quiet'))
  return false
 }
}
function station(n:number){
 if(n===1)escapes=0
 lesson=n;proof=null;lastReveal=-1
 match=createMatch(1);match.round=n;match.phase='live';match.phaseEndExclusive=54000
 match.players[0].p=[5.5,7.5];match.players[1].p=n===1?[10,10]:[14.5,7.5]
 aim[0]=0;aim[1]=Math.PI
 clearControls()
}
function start(what:Exclude<Mode,'home'>,code?:string){
 if(preparing)return
 preparing=true
 dialog('loading','Opening the salon','<p>Polishing the glass…</p>')
 requestAnimationFrame(()=>requestAnimationFrame(()=>{
  preparing=false
  if(!prepare())return
  room?.close();room=undefined;me=0;mode=what;proof=null;lesson=0;historyList=[];inspect=-1;lastRoom='';hudStamp='';lastReveal=-1
  dismiss();court.hidden=false;title.hidden=true
  const set=match.set+1
  match=createMatch(set)
  aim[0]=0;aim[1]=Math.PI;pointer=null
  if(mode==='house')house=createHouse(1,opts.level,Math.random()*4294967295>>>0)
  if(mode==='learn')station(1)
  if(mode==='friend'){
   room=new FriendRoom(code)
   updateRoom()
  }
  lastTime=performance.now();acc=0
  render(0)
 }))
}
function updateRoom(){
 if(!room)return
 const r=room
 me=r.me
 if(r.state){
  const newRound=r.state.round!==match.round||r.state.set!==match.set
  if(r.state.set!==match.set){historyList=[];inspect=-1}
  if(newRound||r.state.phase==='live'&&match.phase!=='live'){
   clearControls();aim[me]=me===r.state.startLeft?0:Math.PI
  }
  match=r.state;proof=r.proof
  if(proof)saveProof(proof)
 }
 const id=[r.status,r.code,r.link,...r.here,...r.ready,...r.again,r.error].join('/')
 if(lastRoom===id)return
 lastRoom=id
 if(r.status==='connecting'||r.status==='rejoining'){
  dialog('lobby',r.status==='connecting'?'Finding a seat':'Reconnecting','<p>Connecting to the private room…</p>'+btn('home','Cancel','quiet'));return
 }
 if(r.status==='closed'){
  dialog('error','Room closed','<p>'+(r.error||'The other seat is empty.')+'</p>'+btn('host','New room','primary')+btn('house','Play the house')+btn('home','Back to salon','quiet'));return
 }
 if(r.status==='waiting'){
  const both=r.here.every(Boolean)
  dialog('lobby',both?'Take your marks':'Invite a friend',
   '<p>You’re <b class="'+(me?'b':'a')+'">'+names[me]+'</b>. '+(both?(r.ready[1-me]?'Your rival is ready.':'Both players are here.'):'Open this link on a second browser on the same network.')+'</p>'+
   (!both?(r.link?'<input id="invite" aria-label="Room link" readonly>'+btn('copy','Copy invitation'):'<p>Preparing your invitation…</p>'):'')+
   (r.ready[me]?'<p>Waiting for your rival…</p>':btn('ready','Ready','primary'))+btn('home','Leave','quiet'),'Room '+r.code)
  if($('invite'))$<HTMLInputElement>('invite').value=r.link
 }else if(r.status==='playing'){
  if(menu==='lobby'||menu==='result'||inspect!==-1){inspect=-1;dismiss()}
 }else if(r.status==='result'&&inspect===-1)result()
}
function saveProof(p:Proof){
 if(!historyList.some(h=>h.id===p.id))historyList.push(p)
}
function handle(a:string){
 sound.wake()
 if(a!=='mute')sound.play('ui')
 if(a.startsWith('proof-')){inspect=Number(a.slice(6));dismiss();return}
 switch(a){
  case 'mute':opts.mute=!opts.mute;apply();sound.play('ui');break
  case 'guide':howToPlay();break
  case 'replayGuide':{
   replayGuide()
   const button=panel.querySelector<HTMLButtonElement>('[data-act="replayGuide"]')!
   button.disabled=true
   button.textContent='Hints restored for your next race'
   break
  }
  case 'settings':settings();break
  case 'pause':pause();break
  case 'about':dialog('about','Glass Bluff','<p>First to three portraits wins. Three scoreless rounds draw the set. Simultaneous catches count as a blank.</p><p>Move with WASD or the arrows. Aim with your mouse or Q and E. Stop and hold Space or click. Move to cancel.</p><p>Built with Three.js. Cinzel and Alegreya Sans are used under the SIL Open Font License. Original illustrated cover made with OpenAI image generation.</p>'+btn('settings','Back'));break
  case 'back':friendsBack();break
  case 'dismiss':dismiss();break
  case 'house':case 'learn':start(a);break
  case 'friend':if(!standalone){friends();break}
  // The offline edition opens the shared-keyboard instructions directly.
  case 'local':dialog('local','Shared keyboard','<p>Both players use the same screen. Stop and hold your mirror toward the other player or their reflection.</p><p class="a">Lark · WASD to move<br>Q / E to turn · Space to raise</p><p class="b">Fox · Arrow keys to move<br>Comma / period to turn · Slash to raise</p>'+btn('share','Start duel','primary')+back());break
  case 'share':start('local');break
  case 'host':start('friend');break
  case 'ready':room?.vote();break
  case 'copy':{
   const link=$<HTMLInputElement>('invite');link.select()
   const b=panel.querySelector('[data-act="copy"]')!
   if(navigator.clipboard)navigator.clipboard.writeText(link.value).then(()=>b.textContent='Copied!',()=>b.textContent='Select and copy link')
   else b.textContent='Press Ctrl or ⌘ + C'
   break
  }
  case 'again':if(room)room.vote();else if(mode!=='home')start(mode);break
  case 'inspect':inspect=historyList.length-1;dismiss();break
  case 'prev':inspect=(inspect+historyList.length-1)%historyList.length;break
  case 'next':inspect=(inspect+1)%historyList.length;break
  case 'summary':inspect=-1;result();break
  case 'home':goHome();break
  case 'reload':location.reload();break
 }
}
document.addEventListener('click',e=>{
 const target=(e.target as HTMLElement).closest<HTMLButtonElement>('button[data-act]')
 if(target){target.blur();handle(target.dataset.act!)}
})
panel.oncancel=e=>{e.preventDefault();pause()}
panel.oninput=e=>{
 const el=e.target as HTMLInputElement
 switch(el.id){
  case 'level':opts.level=el.value==='easy'?'easy':'normal';house=createHouse(1,opts.level,match.tick+51);break
  case 'volume':opts.volume=Number(el.value);opts.mute=false;$<HTMLInputElement>('mute').checked=false;break
  case 'musicVol':opts.music=Number(el.value);opts.mute=false;$<HTMLInputElement>('mute').checked=false;break
  case 'ambienceVol':opts.ambience=Number(el.value);opts.mute=false;$<HTMLInputElement>('mute').checked=false;break
  case 'toggle':case 'reduced':case 'contrast':case 'mute':opts[el.id]=el.checked;break
 }
 apply()
}
const left=['KeyA','KeyD','KeyW','KeyS','KeyQ','KeyE','Space']
const right=['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','Comma','Period','Slash']
function map(id:Seat){return id===1&&mode==='local'?right:left}
function input(id:Seat):Input{
 const i=idle(match)
 if(menu||inspect!==-1||document.hidden)return i
 const keys=map(id)
 const down=(n:number)=>pressed.has(keys[n])||(mode!=='local'&&n<4&&pressed.has(right[n]))
 i.dx=(+down(1)- +down(0)) as Input['dx'];i.dy=(+down(3)- +down(2)) as Input['dy']
 const move=tapped[id]||down(0)||down(1)||down(2)||down(3)
 i.moved=move;tapped[id]=false
 const rotate=+down(5)- +down(4)
 if(rotate){
  aim[id]+=rotate*(match.players[id].open?1.5:3)*Math.PI/180
  if(me===id)pointer=null
 }else if(pointer&&me===id&&mode!=='local'){
  aim[id]=stage!.aim(match.players[id].p,match.players[1-id].p,...pointer,aim[id])
 }
 if(move)latched[id]=false
 i.aim16=aim16(aim[id])
 i.raise=!dropped[id]&&(opts.toggle?latched[id]:down(6)||(me===id&&mouse))
 dropped[id]=false
 if(i.raise&&move&&mode!=='local')until=match.tick+35
 return i
}
function keyEvent(e:KeyboardEvent,on:boolean){
 if(e.code==='Escape'&&on&&!panel.open&&mode!=='home'){e.preventDefault();pause();return}
 if(mode==='home'||panel.open||e.metaKey||e.ctrlKey||e.altKey||inspect!==-1)return
 if(!left.includes(e.code)&&!right.includes(e.code))return
 if(mode!=='local'&&right.indexOf(e.code)>=4)return
 e.preventDefault();if(e.repeat)return
 const id=mode==='local'?(right.includes(e.code)?1:0):me
 if(on){
  sound.wake();pressed.add(e.code)
  if(map(id)[6]===e.code)latched[id]=!latched[id]
  if(left.slice(0,4).includes(e.code)||right.slice(0,4).includes(e.code))tapped[id]=true
 }else{
  pressed.delete(e.code)
  if(!opts.toggle&&e.code===map(id)[6])dropped[id]=true
 }
}
window.addEventListener('keydown',e=>keyEvent(e,true))
window.addEventListener('keyup',e=>keyEvent(e,false))
overlay.onpointermove=e=>pointer=[e.clientX,e.clientY]
overlay.onpointerdown=e=>{
 if(e.button||menu||mode==='local')return
 overlay.setPointerCapture(e.pointerId);pointer=[e.clientX,e.clientY];mouse=true;latched[me]=!latched[me];sound.wake()
}
overlay.onpointerup=()=>{mouse=false;if(!opts.toggle)dropped[me]=true}
overlay.onpointercancel=clearControls
window.addEventListener('blur',clearControls)
document.addEventListener('visibilitychange',()=>{
 sound.level();clearControls()
 if(document.hidden&&mode!=='home'&&mode!=='friend'&&!menu&&inspect<0)settings()
 lastTime=performance.now()
})
window.addEventListener('resize',()=>stage?.resize())

function cues(events:readonly Cue[]){
 for(const e of events)if(e.audience==='both'||e.audience===me||mode==='local')sound.cue(e)
}
let escapes=0
function tick(){
 if(mode==='home')return
 if(room){
  updateRoom();room.update(input(me));cues(room.drain());return
 }
 if(menu||inspect!==-1)return
 if(lesson&&lesson<3&&match.phase==='reveal'&&match.tick>=match.phaseEndExclusive-1){
  station(lesson+1);return
 }
 const was=match.phase
 const a=input(0),b=mode==='house'?house(match):mode==='local'?input(1):idle(match)
 if(lesson){
  if(lesson<3&&match.tick>36000){match.phaseEndExclusive+=36000}
  if(lesson===3){
   if(match.phase==='reveal'){if(match.tick>=match.phaseEndExclusive-1){station(3);escapes++;return}}else if(match.tick>72)b.raise=true
   b.aim16=aim16(Math.atan2(-7.5,-4.5))
   if(match.players[0].p[0]>=6.1&&match.players[0].p[1]>=7.1){result();return}
   if(match.phase==='live'&&match.tick>250){station(3);escapes++;return}
  }
 }
 const change=step(match,[a,b])
 if(lesson&&lesson<3&&change.proof&&change.proof.outcome.kind!=='portrait'){station(lesson);return}
 match=change.state;cues(change.cues)
 if(change.proof){
  proof=change.proof;saveProof(proof);clearControls()
  if(lesson)match.phaseEndExclusive=match.tick+(lesson===3?60:110)
 }
 if(was!==match.phase){
  if(match.phase==='live'){
   if(was==='reveal'){clearControls();aim[0]=match.startLeft?Math.PI:0;aim[1]=aim[0]+Math.PI}
   proof=null;until=0;lastReveal=-1
  }
  if(match.phase==='result')result()
 }
}
const hints=[
 '',
 'Move with <b>WASD</b>. Stop, point at Fox and hold the <b>left mouse button</b>.',
 'The cabinet blocks Fox. Hold on the reflected face in the <b>Crown</b> mirror above.',
 'Break the angle. Hold <b>D</b> to move right behind the cabinet.'
]
function render(dt:number){
 if(!stage||mode==='home')return
 const display=inspect>=0?historyList[inspect]:proof
 const revealing=match.phase==='reveal'&&!!display
 const age=revealing?match.tick-display!.tick:0
 if(revealing){
  if(age>=34&&lastReveal<34&&display?.outcome.winners.some(w=>w.path.route!=='D'))sound.play('trace')
  if(age>=88&&lastReveal<88&&display?.outcome.kind==='portrait')sound.play('mount')
  lastReveal=age
 }else lastReveal=-1
 const duration=Math.max(0,Math.ceil((match.phaseEndExclusive-match.tick)/60))
 const incoming=room?room.incoming:(match.players[1-me].lock?.ticks??0)>=spec.duel.warn
 // Classic Silver Salon adaptive music sync (uses the same 5 stems as Bellweather Manor).
 sound.duckMusic('pause',menu==='settings'&&mode!=='friend')
 if(menu==='lobby'||lesson||inspect>=0)sound.setMusicMood('lobby')
 else if(match.phase==='result'||menu==='result'||menu==='complete')sound.setMusicMood('title')
 else if(match.phase==='countdown')sound.setMusicMood('silent')
 else if(match.phase==='live'){
  const matchPoint=Math.max(match.scores[0],match.scores[1])>=spec.duel.portraits-1
  const myLock=(match.players[me].lock?.ticks??0)>0
  if(incoming||myLock||matchPoint||duration<=8)sound.setMusicMood('pressure')
  else if(duration<=16||match.players[me].open>0)sound.setMusicMood('encounter')
  else sound.setMusicMood('stalk')
 }
 const id=[match.phase,match.round,...match.scores,match.blanks,lesson,duration,inspect,mode,me,age>=86,until>match.tick,opts.toggle,opts.level].join('/')
 if(hudStamp!==id){
  hudStamp=id
  $('round').textContent=lesson?'Lesson '+lesson+' / 3':inspect>=0?'Portrait '+(inspect+1):'Round '+match.round
  $('clock').textContent=lesson?'Practice':match.phase==='live'?String(duration).padStart(2,'0'):match.phase==='countdown'?'Ready':match.scores.join(' – ')
  for(const i of [0,1] as const){
   $('seat'+i).textContent=mode==='local'?'P'+(i+1):i===me?'YOU':mode==='friend'?'GUEST':lesson?'GUIDE':'CPU'
   const count=lesson?(i===0?lesson-1:0):match.scores[i]-(revealing&&age<86&&display?.outcome.kind==='portrait'&&display.outcome.winners[0].winner===i?1:0)
   $('slots'+i).innerHTML=[0,1,2].map(n=>'<i class="'+(n<count?('bust '+(i?'lark':'fox')):'')+'"></i>').join('')
   $('slots'+i).setAttribute('aria-label',match.scores[i]+' of 3 portraits')
  }
  let msg=''
  if(match.phase==='countdown')msg='<small>First to three</small>'+duration
  if((revealing||inspect>=0)&&display){
   const win=display.outcome.winners[0]
   msg=display.outcome.kind==='portrait'?'<small>'+paneNames[win!.path.route]+'</small>'+names[win!.winner]+' frames '+names[win!.subject]:'<small>No portrait</small>'+(win?'Same instant':'Time')
  }
  $('announcement').hidden=!msg;$('announcement').innerHTML=msg
  let text=mode==='local'?'<b class="a">Lark</b> WASD · Q/E turn · Space &nbsp; &nbsp; <b class="b">Fox</b> Arrows · ,/. turn · / raise':
    '<b>WASD</b> move &nbsp; · &nbsp; <b>Mouse</b> aim &nbsp; · &nbsp; '+(opts.toggle?'Click to toggle':'Hold <b>click</b> or <b>Space</b>')+' while still &nbsp; · &nbsp; First to 3'
  if(match.blanks&&!lesson)text+=' &nbsp; · &nbsp; '+match.blanks+'/3 blanks'
  if(lesson)text='<span>'+hints[lesson]+(lesson===3&&escapes?' &nbsp; Try again.':'')+'</span>'
  if(until>match.tick)text='Stop moving to raise your mirror.'
  if(inspect>=0)text=btn('prev','‹ Previous')+btn('summary','Back to results')+btn('next','Next ›')
  $('tip').innerHTML=text
 }
 stage.draw(match,display,me,aim,dt,mode==='local',incoming,lesson,opts.reduced,inspect>=0)
 drawCount++
}
function loop(now:number){
 const delta=Math.min(100,Math.max(0,now-lastTime));lastTime=now
 if(mode!=='home'&&stage){
  if(room)updateRoom()
  acc+=delta
  while(acc>=1000/60){tick();acc-=1000/60}
  if(!menu||mode==='friend'&&room?.status==='playing'||!drawCount)render(delta/1000)
 }
 requestAnimationFrame(()=>{signalOpenGameReady();requestAnimationFrame(loop)})
}
$('scene').addEventListener('webglcontextlost',e=>{
 e.preventDefault();clearControls()
 dialog('graphics','Graphics interrupted','<p>Waiting for the display to recover.</p>'+btn('reload','Reload'))
})
$('scene').addEventListener('webglcontextrestored',()=>{stage?.resize();stage?.glass.refresh();if(menu==='graphics')dismiss()})
installHouse(sound,opts,apply,()=>dialog("legacy","The Silver Salon",btn("house","Play the house","primary")+btn("friend","Duel a friend")+btn("learn","Learn the mirrors")+btn("dismiss","Back","quiet")))

title.inert=false
title.removeAttribute('aria-busy')
const join=!standalone&&(new URLSearchParams(location.search).get('join')||resumableRoom())
if(join)start('friend',join)
requestAnimationFrame(()=>{signalOpenGameReady();requestAnimationFrame(loop)})
// Read-only snapshots for integration testing. No player data, credentials or game overrides.
Object.defineProperty(window,'salonStatus',{value:()=>({mode,menu,me,lesson,inspect,phase:match.phase,tick:match.tick,round:match.round,players:structuredClone(match.players),scores:[...match.scores],drawCount,draws:stage?.calls,triangles:stage?.tris,scale:stage?.s,cy:stage?.cy,proof:proof?.id,room:room?.status,muted:sound.muted})})
Object.defineProperty(window,'audioState',{value:()=>sound.status()})

