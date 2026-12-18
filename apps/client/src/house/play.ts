import {preference,cameo} from '../cast/pear'
import {catalogue,labels,look as finish,recipe,houseLook} from '../../../../packages/manor/recipe'
import './style.css'
import {View} from './view'
import {ManorLink} from '../online/manor'
import type {Sound} from '../audio'
import {ManorAudioDirector} from '../manor-audio'
import {isHostPaused,onHostPause} from '../opengame'
import {advance,newRound,standings,DURATION,INTERMISSION} from '../../../../packages/manor/round'
import {sofas,drawers,interaction,contact,FADE,make,HOLD,HZ,type Input,type Person,type Catch} from '../../../../packages/manor/sim'
import {visit} from '../../../../packages/manor/tour'
import {roomId,rooms,mirrors,stairs,walls,pieces,fittings,center,HEIGHT} from '../../../../packages/manor/plan'
const tubPiece=pieces.find(b=>b.kind==='tub')
const rugRooms=new Set([0,3,4,5,6,7,8,9,10,11,12,14,15])
function onCarpet(p:Person){
 const id=roomId(p.x,p.y,p.z)
 if(!rugRooms.has(id))return false
 const o=center(id),dx=Math.abs(p.x-o.x),dz=Math.abs(p.z-o.z)
 if(id===4||id===7)return dx<2.1
 if(id===11)return dx<1.65&&dz<3.6
 return dx<4.2&&dz<3.6
}
const names='Lark Fox Marlow Iris Thistle Juniper Violet Sable Merle Orson Sage Pearl Jade Kit Hazel Olive Rose Finch Goldie Noir Sylvie Onyx Ren Briar Pip Echo Pepper Moss Ivory Wren Amber Sol'.split(' ')
const standalone=location.protocol==='file:'||document.documentElement.hasAttribute('data-offline')
const button=(id:string,label:string,style='')=>'<button class="'+style+'" data-house="'+id+'">'+label+'</button>'
const $=<T extends HTMLElement=HTMLElement>(id:string)=>document.getElementById(id)! as T
const back=button('close','Back','quiet')
type Options={toggle:boolean,reduced:boolean,mute:boolean,volume:number,music:number,ambience:number}
export function installHouse(sound:Sound,opts:Options,apply:()=>void,legacy:()=>void){
 const musicDirector=new ManorAudioDirector()
 let caughtThisFrame=false
 const holder=document.createElement('section')
 holder.id='manor';holder.hidden=true;document.body.append(holder)
 holder.innerHTML='<canvas id="houseview" tabindex="0" aria-label="Third person view of Bellweather Manor"></canvas><div id="ambience"></div>'+
 '<div id="north"><small id="storey"></small><div id="place"></div></div>'+
 '<div id="guest"><div id="crest">♛</div><div><small id="crowd"></small><div><span id="portraitCount"></span><span id="rankPill"></span></div></div></div>'+
 '<div id="catchFeed"></div>'+
 '<div id="houseTools"><button data-house="pause" id="housePause" class="tool" aria-label="Pause and controls">Ⅱ</button></div>'+
 '<div id="bead"></div><div id="dangerArc" hidden></div><div id="scorePop"></div><div id="mark" hidden><div id="ret"></div><span id="aimlabel"></span></div>'+
 '<div id="statusBar"><div id="notices" role="status"></div><div id="warning"></div><div id="instruction"></div></div>'+
 '<div id="floorplan" hidden><div id="fpTitle"></div><canvas width="840" height="735" id="fp"></canvas><div>◆ You &nbsp; · &nbsp; Turquoise mirrors &nbsp; · &nbsp; Gold stairs &amp; watches &nbsp; · &nbsp; M to close</div></div>'+
 '<div id="ranking" hidden></div><div id="arrival" hidden></div>'
 holder.insertAdjacentHTML('beforeend','<div id="roundClock" hidden></div><div id="fadeDial" hidden><div id="enamel"><img id="likeness" alt="Your reflection"></div><span id="charge">30</span><svg viewBox="0 0 100 100"><path d="M17 10L28 34 21 42 42 60 20 82M28 34L43 28 46 21M42 60L36 78 48 96M82 12L75 34 64 38 69 57 57 70 72 88M69 57L92 50"/></svg></div><div id="prompt" hidden></div><section id="results" hidden><div><small id="resultHeading"></small><h2 id="victor"></h2><div id="podium"></div><p id="myResult"></p><div id="nextBar"><i></i></div><b id="nextRound"></b></div></section>')
 holder.insertAdjacentHTML('beforeend','<figure hidden id="trophy"><img alt=""><figcaption></figcaption></figure>')
 const portrait=$<HTMLImageElement>('likeness'),trophy=$('trophy')
 const tailor=()=>'<label>Porcelain guest<select id="tailor">'+catalogue.map(key=>'<option value="'+key+'" '+(preference()===key?'selected':'')+'>'+labels[key]+'</option>').join('')+'</select></label>'
 function restore(fade:boolean){
  portrait.getAnimations().forEach(a=>a.cancel())
  if(!opts.reduced)portrait.animate(fade?[{opacity:0},{opacity:0,offset:.18},{opacity:1}]:[{filter:'brightness(1.6)'},{filter:'brightness(1)'}],{duration:fade?880:380})
 }
 const panel=document.createElement('dialog')
 panel.id='houseDialog';panel.setAttribute('aria-labelledby','houseHeading');document.body.append(panel)
 const canvas=$<HTMLCanvasElement>('houseview')
 let view:View|undefined,active=false,panelMode='',link:ManorLink|undefined,pos:Person|undefined
 let agents:Person[]=[],me=1,yaw=0,latched=false,mouse=false,drag=false,danger=false
 let tLast=0,bank=0,foot=0,portraitTimer=0,started=0,lastRaise=false,netStatus='',mapOpen=false
 let message='',stamp='',netReady=false,arrival=false,sensitivity=1
 let round=newRound(),use=false,jumpBuffer=0,lastRound=0,lastFade=0,previousTime=FADE,wasSeated=false,lastDrawer=0,resultsKey='',prevVy=0,wasBounced=false,lastRoomShown='',lastUrgentSec=0
 const feedItems:{text:string,bank:boolean,until:number}[]=[]
 const keys=new Set<string>()
 function reset(){keys.clear();use=false;jumpBuffer=0;mouse=drag=latched=false;danger=lastRaise=false;sound.stop();$('ranking').hidden=true;mapOpen=false;$('floorplan').hidden=true}
 function popScore(text:string,bank:boolean){
  const el=$('scorePop')
  el.textContent=text;el.classList.remove('pop','bank')
  void el.offsetWidth
  if(bank)el.classList.add('bank')
  el.classList.add('pop')
 }
 function pushFeed(text:string,bank:boolean){
  if(touring())return
  feedItems.push({text,bank,until:performance.now()+3600})
  if(feedItems.length>3)feedItems.shift()
  renderFeed(performance.now())
 }
 function renderFeed(now:number){
  while(feedItems.length&&feedItems[0].until<=now)feedItems.shift()
  const box=$('catchFeed')
  if(box.childElementCount===feedItems.length&&feedItems.every((f,i)=>box.children[i]?.textContent===f.text))return
  box.replaceChildren(...feedItems.map(f=>{
   const d=document.createElement('div');d.textContent=f.text;if(f.bank)d.className='bank';return d
  }))
 }
 function lock(){
  if(!active||panel.open||!canvas.requestPointerLock||document.pointerLockElement===canvas)return
  try{canvas.requestPointerLock()?.catch(()=>{})}catch{}
 }
 function release(){if(document.pointerLockElement===canvas)document.exitPointerLock()}
 function modal(id:string,heading:string,body:string){
  reset();panelMode=id;release()
  panel.innerHTML='<small>◆ &nbsp; Bellweather Manor &nbsp; ◆</small><h2 id="houseHeading">'+heading+'</h2>'+body
  if(!panel.open)panel.showModal()
  panel.scrollTop=0
 }
 function dismiss(){panel.close();panelMode='';if(active){canvas.focus();lock()}}
 function touring(){return active&&!link&&agents.length===1&&!!view&&!!pos}
 function tour(id:number){
  if(!touring()||!Number.isInteger(id)||id<0||id>=rooms.length)return
  const {pitch,...to}=visit(id)
  reset();Object.assign(pos!,to,{moving:false,raised:false,seat:0,vy:0,lift:0,reach:0,safe:0,cool:0})
  yaw=to.yaw;view!.pitch=pitch;view!.arm=view!.zoom=3.35
  view!.actors.get(me)!.placed=false
  stamp=''
 }
 function pause(){
  if(!active||panel.open)return
  modal('pause',link?'Inside the manor':'Paused',
   (link?'<p>Play continues while this menu is open.</p><input id="houseURL" aria-label="Invitation" readonly>'+button('copy','Copy invitation'):'')+
   '<p><b>WASD</b> move · <b>Shift</b> run · Mouse or <b>← →</b> turn<br>Wheel zooms · <b>M</b> map · Hold <b>Tab</b> for standings</p>'+
   (touring()?'<label>Visit a room<select id="visit">'+rooms.map((v,i)=>'<option value="'+i+'" '+(roomId(pos!.x,pos!.y,pos!.z)===i?'selected':'')+'>'+v+'</option>').join('')+'</select></label>'+button('visit','Visit selected room'):
   '<p>Most points in 3 minutes wins. Stop and hold click or <b>Space</b> for 0.6s. Direct +1, mirror +3. Catch someone within 30s or fade, lose up to 2 points and respawn. Mirror catches restore 40s. <b>E</b> use · <b>J</b> jump.</p>')+
   '<label>Camera speed<input id="speed" type="range" min=".3" max="2" step=".1" value="'+sensitivity+'"></label>'+
   '<label>Effects<input id="houseSfx" type="range" min="0" max="100" value="'+opts.volume+'"></label>'+
   '<label>Music<input id="houseMusic" type="range" min="0" max="100" value="'+opts.music+'"></label>'+
   '<label>Ambience<input id="houseAmbience" type="range" min="0" max="100" value="'+opts.ambience+'"></label>'+
   '<label>Lower resolution<input type="checkbox" id="draft" '+(view?.tier===.75?'checked':'')+'></label>'+
   '<label>Reduce motion<input type="checkbox" id="gently" '+(opts.reduced?'checked':'')+'></label>'+
   '<label>Mute sound<input type="checkbox" id="quietly" '+(opts.mute?'checked':'')+'></label>'+
   button('resume','Resume','primary')+button('quit','Exit to title','quiet'))
  if(link)$<HTMLInputElement>('houseURL').value=link.link
 }
 function party(code=''){
  sound.setMusicMood('lobby')
  modal('party',code?'Join the manor':'Play together',
   '<p>Up to 32 people on the same network. Your display name is visible in the house. The host receives your IP address.</p>'+
   (code?'':'<label>Fill to 12 with bots<input id="fillSeats" type="checkbox" checked></label>')+
   tailor()+'<label>Your name<input id="username" placeholder="Guest" maxlength="18" autocomplete="off"></label>'+
   '<label>House code<input id="roomcode" placeholder="Leave blank to host" maxlength="6" autocomplete="off"></label>'+
   button('connect',code?'Join house':'Create or join','primary')+back)
  $<HTMLInputElement>('roomcode').value=code
  try{$<HTMLInputElement>('username').value=localStorage.getItem('manor.name')||''}catch{}
 }
 function quit(){
  active=false;link?.close();link=undefined
  release();reset();dismiss();holder.hidden=true;$('title').hidden=false
  musicDirector.reset();sound.duckMusic('pause',false);sound.setMusicMood('title')
  if(location.search.includes('manor='))history.replaceState(null,'',location.pathname)
 }
 function start(count:number,code=''){
  if(active)return
  const fill=$<HTMLInputElement>('fillSeats')?.checked??false
  const name=$<HTMLInputElement>('username')?.value?.trim()||''
  if(name)try{localStorage.setItem('manor.name',name)}catch{}
  active=true;dismiss();reset();musicDirector.reset();caughtThisFrame=false
  netReady=false;netStatus='';me=1;pos=undefined
  bank=yaw=foot=portraitTimer=0;stamp=message=''
  round=newRound(count===1);lastRound=lastFade=lastDrawer=0;previousTime=FADE;resultsKey='';wasSeated=false;prevVy=0;wasBounced=false;lastRoomShown='';lastUrgentSec=0;feedItems.length=0;$('catchFeed').replaceChildren()
  $('results').hidden=$('prompt').hidden=$('roundClock').hidden=$('fadeDial').hidden=$('dangerArc').hidden=true
  holder.classList.remove('fading','ended')
  trophy.hidden=true;view?.trophy.clear();portrait.dataset.look=''
  agents=Array.from({length:count},(_,i)=>({...make(i+1,names[i]),look:i?houseLook(i+1):preference(),bot:i!==0}))
  holder.hidden=false;$('title').hidden=true;canvas.focus();lock()
  arrival=true;$('arrival').hidden=false;$('arrival').textContent='Entering Bellweather Manor…'
  $('notices').textContent=$('warning').textContent=$('place').textContent=$('portraitCount').textContent=$('crowd').textContent=$('instruction').textContent=''
  $('mark').hidden=true
  requestAnimationFrame(()=>requestAnimationFrame(()=>{
   if(!active)return
   try{
    view??=new View(canvas)
    view.pitch=.18;view.zoom=view.arm=3.35;view.resize()
    for(const a of view.actors.values())a.placed=false
    if(!count)link=new ManorLink(name,code,fill,preference())
    tLast=started=performance.now();frame(tLast)
   }catch(e){console.error(e);modal('error','Unable to enter','<p>Check WebGL 2 and hardware acceleration, then try again.</p>'+button('quit','Return'))}
  }))
 }
 document.addEventListener('click',e=>{
  const b=(e.target as HTMLElement).closest<HTMLButtonElement>('button[data-house]')
  if(!b)return
  sound.wake();sound.play('ui')
  const a=b.dataset.house
  if(a==='enter')start(12)
  if(a==='modes')modal('more','More ways to play','<p>Enter the manor to hunt reflections among eleven roaming guests. Explore without rivals, try a full crowd, or visit the original overhead duel.</p>'+tailor()+button('empty','Explore alone','primary')+button('crowded','Play with 31 bots')+button('classic','The Silver Salon')+back)
  if(a==='classic'){dismiss();legacy()}
  if(a==='empty')start(1)
  if(a==='crowded')start(32)
  if(a==='party')party()
  if(a==='connect')start(0,$<HTMLInputElement>('roomcode').value.trim())
  if(a==='visit'&&touring()){tour(Number($<HTMLSelectElement>('visit').value));dismiss()}
  if(a==='pause')pause()
  if(a==='quit')quit()
  if(a==='close'||a==='resume'){dismiss();if(!active)sound.setMusicMood('title')}
  if(a==='copy'){
   const input=$<HTMLInputElement>('houseURL');input.select()
   const fallback=()=>{b.textContent='Press Ctrl or ⌘ + C'}
   if(navigator.clipboard)navigator.clipboard.writeText(input.value).then(()=>b.textContent='Invitation copied',fallback)
   else fallback()
  }
 })
 panel.oninput=e=>{
  const el=e.target as HTMLInputElement
  if(el.id==='tailor')try{localStorage.setItem('manor.look',finish(el.value))}catch{}
  if(el.id==='draft'&&view){view.tier=el.checked?.75:1;view.resize()}
  if(el.id==='gently')opts.reduced=el.checked
  if(el.id==='quietly')opts.mute=el.checked
  if(el.id==='houseSfx'){opts.volume=Number(el.value);opts.mute=false;$<HTMLInputElement>('quietly').checked=false}
  if(el.id==='houseMusic'){opts.music=Number(el.value);opts.mute=false;$<HTMLInputElement>('quietly').checked=false}
  if(el.id==='houseAmbience'){opts.ambience=Number(el.value);opts.mute=false;$<HTMLInputElement>('quietly').checked=false}
  if(el.id==='speed')sensitivity=Number(el.value)
  apply()
 }
 panel.oncancel=e=>{e.preventDefault();if(panelMode==='error')quit();else dismiss()}
 const look=(dx:number,dy:number)=>{
  if(!view)return
  yaw+=dx*.00265*sensitivity;view.pitch=Math.max(-.57,Math.min(.92,view.pitch+dy*.0022*sensitivity))
 }
 canvas.oncontextmenu=e=>e.preventDefault()
 canvas.onmousedown=e=>{
  if(!active||panel.open)return
  if(e.button===2)drag=true
  if(e.button===0){mouse=true;latched=!latched;lock()}
 }
 window.addEventListener('mouseup',e=>{if(e.button===2)drag=false;else mouse=false})
 window.addEventListener('mousemove',e=>{
  if(active&&!panel.open&&(document.pointerLockElement===canvas||drag))look(e.movementX,e.movementY)
 })
 canvas.onwheel=e=>{e.preventDefault();if(view)view.zoom=Math.max(1.85,Math.min(5,view.zoom+e.deltaY*.0035))}
 window.addEventListener('keydown',e=>{
  if(!active||panel.open||e.ctrlKey||e.metaKey||e.altKey)return
  if(e.code==='Escape'||e.code==='KeyP'){if(mapOpen){mapOpen=false;$('floorplan').hidden=true}else pause();return}
  if(['Tab','Space','ArrowDown','ArrowUp','ArrowRight','ArrowLeft'].includes(e.code))e.preventDefault()
  if(e.repeat)return
  if(e.code==='KeyE')use=true
  if(e.code==='KeyJ')jumpBuffer=4
  if(touring()&&(e.code==='BracketLeft'||e.code==='BracketRight')){
   tour((roomId(pos!.x,pos!.y,pos!.z)+rooms.length+(e.code==='BracketRight'?1:-1))%rooms.length);return
  }
  if(e.code==='Space')latched=!latched
  if(e.code==='KeyM'){mapOpen=!mapOpen;$('floorplan').hidden=!mapOpen}
  keys.add(e.code)
 })
 window.addEventListener('keyup',e=>{keys.delete(e.code)})
 window.addEventListener('blur',reset)
 window.addEventListener('resize',()=>{if(active)view?.resize()})
 document.addEventListener('visibilitychange',()=>{if(document.hidden&&active&&!link)pause()})
 onHostPause(paused=>{if(paused&&active){reset();if(!link)pause()}})
 canvas.addEventListener('webglcontextlost',e=>{
  e.preventDefault();modal('error','Graphics interrupted','<p>Wait for the graphics device to recover or reload this page.</p>'+button('quit','Return'))
 })
 if(standalone){const b=document.querySelector<HTMLButtonElement>('[data-house=party]')!;b.dataset.house='empty';b.querySelector('span')!.textContent='Explore alone'}
 else{
  const code=new URLSearchParams(location.search).get('manor')
  if(code)party(code)
 }
 function announce(text:string,seconds=2.5){message=text;portraitTimer=performance.now()+seconds*1000}
 function tick(){
  const down=(...s:string[])=>Number(s.some(k=>keys.has(k)))
  const input:Input={forward:down('KeyW','ArrowUp')-down('KeyS','ArrowDown'),strafe:down('KeyD')-down('KeyA'),sprint:!!down('ShiftLeft','ShiftRight'),yaw,raise:false}
  input.use=use;input.jump=jumpBuffer>0;use=false
  if(jumpBuffer>0)jumpBuffer--
  if(input.forward||input.strafe||input.use||input.jump)latched=false
  input.raise=opts.toggle?latched:mouse||!!down('Space')
  let events:Catch[]
  if(link){
   link.update(input);events=link.drain()
   agents=link.players;me=link.me;round=link.round
  }else{
   const inputs=new Map<number,Input>([[me,input]])
   events=advance(round,agents,inputs)
  }
  pos=agents.find(a=>a.id===me)
  if(!pos)return
  const p=pos
  if(lastRound!==round.number||lastFade!==p.fades){
   const faded=lastRound===round.number
   if(lastRound){
    yaw=p.yaw;latched=mouse=false
    if(view){view.pitch=.18;for(const a of view.actors.values())a.placed=false}
    announce(faded?'You faded  ·  Up to 2 points lost':'A new soirée begins')
    sound.play(faded?'break':'ready')
   }
   if(!faded){trophy.hidden=true;view?.trophy.clear();portrait.getAnimations().forEach(a=>a.cancel())}
   else restore(true)
   lastRound=round.number;lastFade=p.fades
  }
  if(p.reach&&!lastDrawer){
   sound.play('mount')
   if(touring())announce('Drawer searched',1.2)
   else if(p.fade>previousTime)announce('Pocket watch  ·  +'+Math.ceil((p.fade-previousTime)/HZ)+'s',1.7)
  }
  if(p.seat&&!wasSeated)yaw=Math.PI-sofas[p.seat-1].turn*Math.PI/2
  if(!!p.seat!==wasSeated)sound.play('step',10,true)
  if(p.safe===8*HZ)sound.play('acquire')
  if(previousTime>8*HZ&&p.fade<=8*HZ)sound.play('warn')
  if(round.phase==='playing'&&!p.safe&&p.fade>0&&p.fade<=8*HZ){
   const sec=Math.ceil(p.fade/HZ)
   if(sec!==lastUrgentSec){lastUrgentSec=sec;sound.playFoley('tick')}
  }else lastUrgentSec=0
  if(p.vy>2.5&&prevVy<=0)sound.playFoley(p.bounced&&!wasBounced?'bounce':'jump')
  else if(p.vy===0&&prevVy<-1.4)sound.playFoley('land')
  if(p.vy>0)jumpBuffer=0
  prevVy=p.vy;wasBounced=p.bounced
  previousTime=p.fade;wasSeated=!!p.seat;lastDrawer=p.reach
  if(p.moving&&!p.vy&&--foot<=0){sound.play('step',10,onCarpet(p));foot=input.sprint?7:10}
  if(p.raised!==lastRaise){sound.play(p.raised?'raise':'drop');lastRaise=p.raised}
  const threat=agents.find(a=>a.target===me&&a.lock>=3)
  const threatened=!!threat
  if(threatened&&!danger)sound.play('warn')
  danger=threatened
  const arc=$('dangerArc')
  if(threat&&round.phase!=='results'){
   const src=(threat.via>=0?contact(threat,p,threat.via):null)??threat
   const bearing=Math.atan2(src.x-p.x,p.z-src.z)-yaw
   arc.hidden=false
   arc.style.transform='rotate('+Math.round(bearing*180/Math.PI)+'deg)'
  }else arc.hidden=true
  if(p.lock===1)sound.play('acquire')
  if(p.lock)sound.cue({name:'hold',mode:'update',progress:p.lock/HOLD} as Parameters<Sound['cue']>[0])
  else sound.stop()
  for(const e of events){
   const framer=agents.find(a=>a.id===e.who),victim=agents.find(a=>a.id===e.subject)
   const isBank=e.via>=0
   if(e.who===me||e.subject===me){
    const person=(e.who===me?victim:framer)?.name||'Guest'
    announce((e.who===me?'You framed '+person:person+' framed you')+(isBank?'  ·  wall mirror':'')+(e.who===me?(isBank?'  +3':'  +1'):''));
    if(e.who===me){
     restore(false)
     const captured=e.portrait??victim
     if(captured&&view){
      const snapshot=recipe(captured.look)
      trophy.dataset.look=snapshot.palette
      trophy.querySelector('img')!.src=cameo(view.gl,snapshot.palette)
      trophy.querySelector('figcaption')!.textContent=captured.name+(captured.bot?' · Bot':'')+' · '+e.subject
      void view.trophy.hang(trophy.querySelector('img')!,trophy.querySelector('figcaption')!.textContent!)
      trophy.hidden=false
     }
     if(isBank)sound.playMirrorCatch(10)
     else sound.play('catch')
     popScore(isBank?'+3  MIRROR':'+1',isBank)
    }else sound.play('break')
    if(framer&&victim)view?.celebrate(framer,victim,e.via,e.who===me,opts.reduced)
    caughtThisFrame=true
   }else if(framer&&victim&&agents.length>2){
    pushFeed(framer.name+' framed '+victim.name+(isBank?' · mirror':''),isBank)
   }
  }
 }

 function roundUI(p:Person,now:number){
  const playing=round.phase==='playing',ended=round.phase==='results'
  const time=Math.ceil(round.left/HZ)
  const clock=$('roundClock'),meter=$('fadeDial'),prompt=$('prompt')
  const seconds=Math.ceil(p.fade/HZ)
  clock.hidden=ended||touring()
  clock.textContent=playing?'SOIRÉE '+round.number+'   ·   '+Math.floor(time/60)+':'+String(time%60).padStart(2,'0'):'Waiting for a guest'
  meter.hidden=!playing
  const keyLook=finish(p.look)
  if(playing&&view&&portrait.dataset.look!==keyLook){
   portrait.dataset.look=keyLook
   portrait.src=cameo(view.gl,keyLook)
  }
  if(playing){
   const life=Math.min(1,p.fade/FADE)
   portrait.style.filter='saturate('+life+') sepia('+(.23*(1-life))+') brightness('+(1.08-.08*life)+')'
   portrait.style.opacity=String(.57+.43*life)
  }
  meter.style.setProperty('--life',(360*Math.min(1,p.fade/FADE))+'deg')
  $('charge').textContent=seconds+'s'
  const urgent=playing&&!p.safe&&seconds<=8
  holder.classList.toggle('fading',urgent)
  meter.classList.toggle('bonus',p.fade>FADE)
  const action=interaction(p)
  const hints:Record<string,string>={
   stand:'E   Stand up',sit:'E   Take a seat',bed:p.lift?'J   Bounce':'J + Move   Jump onto bed',
   bath:p.cool?'Sanctuary ready in '+Math.ceil(p.cool/HZ)+'s':'E   Take sanctuary  ·  8s'
  }
  const bit=1<<(action?.index||0)
  const text=p.safe?'Sanctuary  ·  '+Math.ceil(p.safe/HZ)+'s  ·  Mirror lowered':
   action?.kind==='draw'?(round.open&bit?'E   Close drawer':round.looted&bit?'E   Open empty drawer':'E   Search drawer'):
   action?hints[action.kind]:''
  const intro=playing&&round.left>DURATION-6*HZ&&!(now<portraitTimer&&message)
  prompt.textContent=urgent?'Fading in '+seconds+'s  ·  Catch a guest'+(text?'   /   '+text:''):
   text||(intro?'Most points wins   ·   Direct +1   ·   Mirror +3   ·   Catch within 30s':'')
  prompt.hidden=ended||!prompt.textContent||p.raised||mapOpen
  holder.classList.toggle('ended',ended)
  $('results').hidden=!ended
  if(!ended){resultsKey='';return}
  $('nextBar').style.setProperty('--next',Math.max(0,Math.min(100,100*round.left/INTERMISSION))+'%')
  const key=String(round.number)
  if(resultsKey!==key){
   resultsKey=key;reset();sound.play('result')
   const [best,second]=round.board
   const mine=round.board.findIndex(a=>a.id===me&&!a.bot&&a.name===p.name)
   const tied=second&&best.score===second.score&&best.banks===second.banks&&best.fades===second.fades
   $('resultHeading').textContent='SOIRÉE '+round.number+'   ◆   FINAL STANDINGS'
   $('victor').textContent=!best?.score?'No winner':tied?'A shared victory':mine===0?'You won':best.name+' wins'
   const podium=$('podium')
   podium.replaceChildren()
   for(const [index,row] of round.board.slice(0,3).entries()){
    const line=document.createElement('div')
    const title=document.createElement('span'),score=document.createElement('b')
    title.textContent=(index+1)+'   '+row.name+(row.bot?'  ·  Bot':'')
    score.textContent=row.score+' pts'
    line.append(title,score);podium.append(line)
   }
   const n=mine,row=round.board[n]
   $('myResult').textContent=row?'Your place  '+(n+1)+' / '+round.board.length+'    ·    '+row.score+' points    ·    '+row.banks+' mirror catches    ·    '+row.fades+' fades':'You’re in the next soirée'
  }
  $('nextRound').textContent='Next soirée in '+time+'s'
 }
 function map(p:Person){
  const c=$<HTMLCanvasElement>('fp').getContext('2d')!,floor=p.y>=HEIGHT-.01?HEIGHT:0
  c.setTransform(17,0,0,17,420,367.5);c.fillStyle='#092126';c.fillRect(-25,-22,50,44)
  const id=roomId(p.x,p.y,p.z)
  c.fillStyle='#1c4848';c.fillRect(id%3*16-24,Math.floor(id%9/3)*14-21,16,14)
  for(const b of [...pieces,...fittings,...walls])if(b.y===floor){
   c.fillStyle='kind' in b?'#4b4c48':'#d8b988';c.fillRect(b.x-b.w/2,b.z-b.d/2,b.w,b.d)
  }
  c.fillStyle='#7af4df'
  for(const m of mirrors)if(m.y===floor){
   const w=m.nx?.35:m.w,d=m.nz?.35:m.w;c.fillRect(m.x-w/2,m.z-d/2,w,d)
  }
  c.fillStyle='#cb8c42'
  for(const a of stairs)for(let z=a.top;z<a.foot;z+=.57)c.fillRect(a.x-a.w/2,z,a.w,.26)
  // Mark unlooted pocket-watch drawers (gold dots) and the upstairs sanctuary tub (aqua ring).
  if(!touring()){
   c.fillStyle='#ffd977'
   for(const [idx,d] of drawers.entries()){
    if(d.y!==floor||(round.looted&(1<<idx)))continue
    c.beginPath();c.arc(d.x,d.z,.42,0,Math.PI*2);c.fill()
   }
   if(tubPiece&&tubPiece.y===floor){
    c.strokeStyle='#88f6ea';c.lineWidth=.22
    c.beginPath();c.arc(tubPiece.x,tubPiece.z,.92,0,Math.PI*2);c.stroke()
   }
  }
  c.fillStyle='#fff0cf';c.textAlign='center';c.font='700 1.1px "Alegreya Sans"'
  for(let i=0;i<9;i++)c.fillText(rooms[i+(floor?9:0)],i%3*16-16,Math.floor(i/3)*14-17)
  c.save();c.translate(p.x,p.z);c.rotate(yaw);c.fillStyle='#fff4aa';c.beginPath();c.moveTo(0,-1.08);c.lineTo(.62,.75);c.lineTo(0,.43);c.lineTo(-.62,.75);c.fill();c.restore()
  $('fpTitle').textContent=floor?'Upper floor':'Ground floor'
 }
 function frame(now:number){
  if(!active||!view)return
  const dt=Math.max(.001,Math.min((now-tLast)/1000,.18));tLast=now
  if((panel.open||isHostPaused())&&!link){
   musicDirector.update(sound,{active:true,paused:true,lobby:false,alone:agents.length<=1,hasTargetInView:false,raised:false,locking:false,danger:false,caughtThisTick:false,roomName:$('place').textContent||'',nowMs:now})
   requestAnimationFrame(frame);return
  }
  if(link&&link.status!==netStatus){
   netStatus=link.status
   if(netStatus==='closed'){modal('error','House unavailable','<p id="problem"></p>'+button('quit','Back to title'));$('problem').textContent=link.error;return}
   if(netStatus==='live'){
    const meNow=link.players.find(a=>a.id===link!.me)
    if(meNow)yaw=meNow.yaw
    if(!netReady){history.replaceState(null,'',location.pathname+'?manor='+link.code);netReady=true;announce('House '+link.code+'  ·  Press P to invite friends',6)}
   }else{$('arrival').hidden=false;$('arrival').textContent=netStatus==='connecting'?'Joining the house…':'Reconnecting…';arrival=true}
  }
  yaw+=dt*(Number(keys.has('ArrowRight'))-Number(keys.has('ArrowLeft')))*(pos?.raised?1.26:2.22)
  bank+=dt*HZ;while(bank>=1){tick();bank--}
  const p=pos
  if(p&&(!link||link.status==='live')){
   if(arrival){$('arrival').hidden=true;arrival=false;started=performance.now()}
   const aim=view.draw(p,agents,yaw,dt,keys.has('ShiftLeft')||keys.has('ShiftRight'),opts.reduced,round.open,round.looted,round.phase==='playing')
   const id=roomId(p.x,p.y,p.z),onStairs=p.y>.001&&p.y<HEIGHT-.01
   const place=onStairs?(p.x>15?'Service Stair':'Grand Stair'):rooms[id]
   const lock=document.pointerLockElement===canvas
   roundUI(p,now)
   renderFeed(now)
   const bots=agents.filter(a=>a.bot).length
   const rank=touring()?0:standings(agents).findIndex(a=>a.id===me)+1
   const label=[place,round.phase,bots,agents.length,p.score,rank,danger,p.immune>0,Math.ceil(p.immune/HZ),p.raised,lock,now-started<9000,now<portraitTimer?message:'',!!link,opts.toggle].join('/')
   if(label!==stamp){
    stamp=label
    $('storey').textContent=onStairs?'Between floors':id>=9?'Upper floor':'Ground floor'
    const placeEl=$('place')
    if(place!==lastRoomShown){
     lastRoomShown=place;placeEl.textContent=place
     placeEl.classList.remove('arrive');void placeEl.offsetWidth;placeEl.classList.add('arrive')
    }
    $('crowd').textContent=link?'House '+link.code+'  ·  '+(agents.length-bots)+' online'+(bots?' + '+bots+' bots':''):agents.length===1?'Free exploration':'You + '+(agents.length-1)+' bots'
    $('portraitCount').textContent=touring()?'Bellweather Manor':p.score+(p.score===1?' point':' points')
    const rp=$('rankPill'),cr=$('crest')
    const lead=rank===1&&p.score>0&&!touring()
    rp.textContent=touring()||!rank?'':(rank===1?'1st':rank===2?'2nd':rank===3?'3rd':rank+'th')+' / '+agents.length
    rp.classList.toggle('lead',lead);cr.classList.toggle('lead',lead)
    $('notices').textContent=now<portraitTimer?message:''
    $('warning').textContent=danger?'In their mirror  ·  Move!':p.immune?'Protected  ·  '+Math.ceil(p.immune/HZ)+'s':''
    holder.classList.toggle('danger',danger)
    $('instruction').textContent=p.raised?'Hold steady  ·  Move to cancel':now-started<9000?
     'WASD  Move     Shift  Run     '+(lock?'Mouse':'Right drag')+'  Look     '+(agents.length>1?'Space  Frame     E  Use     J  Jump     ':' E  Use    J  Jump    [  ]  Visit rooms     ')+'M  Map     P  Menu':
     (lock?'':'Right drag  Look     ')+(agents.length>1?'E  Use     J  Jump     Stand still + '+(opts.toggle?'tap':'hold')+' Space     Tab  Scores     ':' E  Use    J  Jump    [  ]  Visit rooms     ')+'M  Map     P  Menu'
   }
   const other=agents.find(v=>v.id===aim?.target),mark=$('mark')
   const focus=other&&aim?view.focus(p,other,aim.via):null
   mark.hidden=!focus||round.phase==='results'; $('bead').hidden=!!focus||round.phase==='results'
   mark.classList.toggle('mirror',!!aim&&aim.via>=0)
   if(focus&&other&&aim){
    mark.style.transform='translate('+Math.round(focus.x)+'px,'+Math.round(focus.y)+'px)'
    $('aimlabel').textContent=other.name+(other.bot?' · Bot':'')+' · '+other.id+(aim.via>=0?' · Mirror +3':'')
    $('ret').style.setProperty('--lock',p.lock/HOLD*360+'deg')
   }
   musicDirector.update(sound,{
    active:true,
    paused:panel.open&&!link,
    lobby:false,
    alone:agents.length<=1,
    hasTargetInView:!!focus,
    raised:p.raised,
    locking:p.lock>0,
    danger,
    caughtThisTick:caughtThisFrame,
    roomName:place,
    nowMs:now,
   })
   caughtThisFrame=false
   $('ranking').hidden=!keys.has('Tab')
   if(keys.has('Tab')){
    const board=standings(agents)
    $('ranking').textContent='Points  ·  ♙ House guest\n'+board.map((a,i)=>(i+1)+'.  '+a.name+(a.bot?' · Bot':'')+' · '+a.id+(a.id===me?' ◆':'')+'    '+a.score).join('\n')
   }
   if(mapOpen)map(p)
  }
  requestAnimationFrame(frame)
 }
 Object.defineProperty(window,'manorState',{value:()=>({active,mode:panelMode,round:{...round},looks:agents.map(a=>[a.id,a.look,a.score]),seats:agents.map(a=>a.seat),me,place:$('place').textContent,people:agents.length,status:link?.status,code:link?.code,frames:view?.frames,tier:view?.tier,draws:view?.gl.info.render.calls,tris:view?.gl.info.render.triangles,arm:view?.arm,mirrors:view?.mirrors.filter(m=>m.visible).length,yaw,p:pos?{...pos}:null})})
}
