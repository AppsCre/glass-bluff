import {preference,cameo} from '../cast/pear'
import {catalogue,labels,look as finish,recipe,houseLook} from '../../../../packages/manor/recipe'
import './style.css'
import {View} from './view'
import {Drama} from './drama'
import {Controls} from './controls'
import {canBluff} from '../../../../packages/manor/bluff'
import {RaceGuide, replayGuide} from './guidance'
import {setWinnerPlate} from './curios'
import {showGuest,hideGuest} from './showcase'
import {ManorLink,clearSavedSession,savedSession,type HouseState} from '../online/manor'
import type {Sound} from '../audio'
import {ManorAudioDirector} from '../manor-audio'
import {getOpenGameHandle,getOpenGameInviteCode,isHostPaused,onHostPause,onOpenGameHandle,openGameReady} from '../opengame'
import {advance,newRound,newShardRound,resetShardMatch,soleWinner,standings,validateName,DURATION,INTERMISSION,NAME_MAX,type Result} from '../../../../packages/manor/round'
import {sofas,drawers,interaction,contact,clear,visible,FADE,make,SHARD_SLOTS,HOLD,HZ,type Input,type Person,type Catch} from '../../../../packages/manor/sim'
import {visit} from '../../../../packages/manor/tour'
import {roomId,rooms,mirrors,stairs,walls,pieces,fittings,center,HEIGHT} from '../../../../packages/manor/plan'
import { CENTER_PIECE, SLOT_PIECES, toSvgPath } from './mirror-shape'
import {
  SHARD_SPAWNS, SHARD_DURATION, PEDESTALS, CENTER_PEDESTALS, BALLROOM_LIGHT, FIT_TICKS, LIGHT_TICKS,
  shardHint, carryingShardOf,
  type DamageRule, type GameMode, type ShardEvent
} from '../../../../packages/manor/shards'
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
// OpenGame hosts static files only. Online play needs our room server at VITE_MANOR_WS_URL;
// without one, the OpenGame build is offline-only and shows no online menus.
const roomServerMissing=location.hostname.endsWith('opengame.gg')&&!(import.meta as unknown as {env?:Record<string,string>}).env?.VITE_MANOR_WS_URL
const standalone=location.protocol==='file:'||document.documentElement.hasAttribute('data-offline')||roomServerMissing
const button=(id:string,label:string,style='')=>'<button type="button" class="'+style+'" data-house="'+id+'">'+label+'</button>'
const $=<T extends HTMLElement=HTMLElement>(id:string)=>document.getElementById(id)! as T
const back=button('close','Back','quiet')
const esc=(s:string)=>s.replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]!))
function ordinal(n:number){
 const mod100=n%100
 if(mod100>=11&&mod100<=13)return n+'th'
 return n+(n%10===1?'st':n%10===2?'nd':n%10===3?'rd':'th')
}
function formatClock(ticks:number){
 const sec=Math.max(0,Math.ceil(ticks/HZ))
 return Math.floor(sec/60)+':'+String(sec%60).padStart(2,'0')
}
function inviteLabel(kind:ManorLink['linkKind']){
 if(kind==='opengame')return 'Invite link'
 if(kind==='lan')return 'Invite link'
 return 'House code'
}
function copyText(text:string,btn:HTMLButtonElement,input?:HTMLInputElement|null){
 if(input)input.select()
 const done=()=>{const prev=btn.dataset.label||btn.textContent||'Copy invite';btn.dataset.label=prev;btn.textContent='Invite copied';window.setTimeout(()=>{if(btn.isConnected)btn.textContent=prev},1800)}
 const fallback=()=>{btn.textContent='Press Ctrl or ⌘ + C'}
 if(navigator.clipboard)navigator.clipboard.writeText(text).then(done,fallback)
 else fallback()
}

type Options={toggle:boolean,reduced:boolean,mute:boolean,volume:number,music:number,ambience:number}
const mirrorSvg =
  '<svg viewBox="0 0 64 78" aria-label="Hand mirror progress">' +
  '<rect class="handle" x="28.5" y="54" width="7" height="20" rx="3.5"/>' +
  '<ellipse class="frame" cx="32" cy="30" rx="22" ry="26"/>' +
  '<path id="mhSlot1" class="slot" d="' + toSvgPath(SLOT_PIECES[0].points, 32, 30, 20.5, 24.5) + '"/>' +
  '<path id="mhSlot2" class="slot" d="' + toSvgPath(SLOT_PIECES[1].points, 32, 30, 20.5, 24.5) + '"/>' +
  '<path id="mhSlot3" class="slot" d="' + toSvgPath(SLOT_PIECES[2].points, 32, 30, 20.5, 24.5) + '"/>' +
  '<path class="center" d="' + toSvgPath(CENTER_PIECE.points, 32, 30, 20.5, 24.5) + '"/>' +
  '<polygon class="loose" points="56,6 62,15 56,24 50,15"/>' +
  '</svg>'

const winningMirrorSvg =
  '<svg viewBox="0 0 64 78" aria-label="Completed mirror">' +
  '<defs><linearGradient id="winGold" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#fffef0"/><stop offset="48%" stop-color="#ffe79e"/><stop offset="100%" stop-color="#d4f4f8"/></linearGradient></defs>' +
  '<rect class="handle" x="28.5" y="54" width="7" height="20" rx="3.5"/>' +
  '<ellipse class="frame" cx="32" cy="30" rx="22" ry="26"/>' +
  '<path class="slot" d="' + toSvgPath(SLOT_PIECES[0].points, 32, 30, 20.5, 24.5) + '"/>' +
  '<path class="slot" d="' + toSvgPath(SLOT_PIECES[1].points, 32, 30, 20.5, 24.5) + '"/>' +
  '<path class="slot" d="' + toSvgPath(SLOT_PIECES[2].points, 32, 30, 20.5, 24.5) + '"/>' +
  '<path class="center" d="' + toSvgPath(CENTER_PIECE.points, 32, 30, 20.5, 24.5) + '"/>' +
  '</svg>'

export function installHouse(sound:Sound,opts:Options,apply:()=>void,legacy:()=>void){
 const musicDirector=new ManorAudioDirector()
  const params = new URLSearchParams(location.search)
  // Playtest defaults locked per brief: wall-breaks-fitted ON, mirror-width growth OFF, upstairs rollout ON.
  let shardDamageRule: DamageRule = params.get('shardDamage') === 'loose' ? 'loose-only' : 'wall-breaks-fitted'
  let shardApertureGrowth = params.get('shardGrowth') === '1'
  let shardUpstairsEnabled = params.get('shardUpstairs') !== '0'
  const devFlag = params.get('dev') === '1'

 let caughtThisFrame=false
 const holder=document.createElement('section')
 holder.id='manor';holder.hidden=true;document.body.append(holder)
 holder.innerHTML=
  '<canvas id="houseview" tabindex="0" aria-label="Third person view of Bellweather Manor"></canvas><div id="ambience"></div>'+
    '<div id="north"><small id="storey"></small><div id="place"></div></div>' +
    '<div id="guest"><div id="crest">♛</div><div id="mirrorHud" hidden>' + mirrorSvg + '</div><div><small id="crowd"></small><div><span id="portraitCount"></span><span id="rankPill"></span></div></div></div>' +
    '<div id="catchFeed"></div>' +
    '<div id="houseTools"><button data-house="pause" id="housePause" class="tool" aria-label="Pause and controls">Ⅱ</button></div>' +
    '<div id="bead"></div><div id="dangerArc" hidden></div><div id="shardCompass" hidden><i></i></div><div id="fitBar" hidden><small id="fitLabel">FITTING SHARD</small><div><i></i></div></div><div id="scorePop"></div><div id="mark" hidden><div id="ret"></div><span id="aimlabel"></span></div>' +
    '<div id="statusBar"><div id="notices" role="status"></div><div id="warning" role="alert"></div><div id="instruction" aria-live="polite"></div></div>' +
    '<div id="floorplan" hidden><div id="fpTitle"></div><canvas width="840" height="735" id="fp"></canvas><div id="fpLegend">◆ You &nbsp; · &nbsp; Turquoise mirrors &nbsp; · &nbsp; Gold stairs &amp; watches &nbsp; · &nbsp; M close</div></div>' +
  '<div id="ranking" hidden></div><div id="arrival" hidden></div>'+
  '<div id="roundClock" hidden></div>'+
  '<div id="raceGoal" hidden><b>Restore your mirror</b>Fit three shards, then light your mirror in the upstairs Ballroom.</div>'+
  '<div id="fadeDial" hidden><div id="enamel"><img id="likeness" alt="Your reflection"></div><span id="charge">30</span><svg viewBox="0 0 100 100"><path d="M17 10L28 34 21 42 42 60 20 82M28 34L43 28 46 21M42 60L36 78 48 96M82 12L75 34 64 38 69 57 57 70 72 88M69 57L92 50"/></svg></div>'+
  '<div id="prompt" hidden></div>'+
  '<div id="holdBanner" hidden role="status"></div>'+
  '<section id="countdownOverlay" hidden aria-live="assertive"><div class="countdown-card"><small id="countdownRound"></small><div id="countdownNum">3</div><p>Get ready</p></div></section>'+
  '<section id="pauseOverlay" hidden><div class="overlay-card"><small id="pauseEyebrow"></small><h2>Paused by host</h2><p id="pauseSub"></p><p id="pauseNotice" class="notice-line" role="status"></p><div id="pauseHostActions" class="action-row"></div><div class="action-row secondary-row"><button type="button" data-house="pause-settings">Settings</button><button type="button" data-house="quit" class="danger-quiet">Leave house</button></div></div></section>'+
  '<section id="houseOverlay" hidden><div class="overlay-card lobby-card">'+
   '<small id="lobbyEyebrow"></small><h2 id="lobbyHeading"></h2>'+
   '<p id="lobbyMeta" class="meta-line"></p>'+
   '<p id="lobbyWaitStatus" class="wait-banner" hidden></p>'+
   '<p id="lobbyNotice" class="notice-line" role="status"></p>'+
   '<div class="roster-section guest-book"><div class="roster-head"><span>Guest book</span><span id="rosterCount"></span></div><ul id="rosterList" class="roster-list"></ul></div>'+
   '<div class="invite-box"><small id="lobbyInviteLabel"></small><div class="invite-row"><input id="lobbyInviteInput" aria-label="House invitation" readonly><button type="button" data-house="copy-lobby">Copy invite</button></div></div>'+
   '<div id="lobbyPrimaryActions" class="action-row"></div>'+
   '<div class="action-row secondary-row"><button type="button" data-house="pause-settings">Settings</button><button type="button" data-house="quit" class="danger-quiet">Leave house</button></div>'+
  '</div></section>'+
  '<section id="results" hidden><div class="results-card">'+
   '<small id="resultHeading"></small><div id="winMirror" hidden>'+winningMirrorSvg+'</div><h2 id="victor"></h2><p id="resultSub" class="result-sub"></p><p id="resultSpoil" class="result-sub" hidden></p>'+
   '<div class="board-wrap" tabindex="0" role="region" aria-labelledby="resultHeading"><table class="board-table"><thead><tr><th scope="col">Place</th><th scope="col">Player</th><th scope="col">Points</th><th scope="col">Direct</th><th scope="col">Wall</th><th scope="col">Framed</th><th scope="col">Fades</th></tr></thead><tbody id="boardBody"></tbody></table></div>'+
   '<div id="soloNext"><button id="rematchBtn" data-house="rematch" hidden>Rematch now</button><div id="nextBar"><i></i></div><b id="nextRound"></b></div>'+
   '<div id="privateResultFooter" hidden>'+
    '<p id="resultNotice" class="notice-line" role="status"></p>'+
    '<div id="resultHouseStatus" class="house-strip"></div>'+
    '<div id="resultActions" class="action-row"></div>'+
    '<div class="action-row secondary-row"><button type="button" data-house="back-lobby">Back to lobby</button><button type="button" data-house="copy-result">Copy invite</button><button type="button" data-house="quit" class="danger-quiet">Leave house</button></div>'+
   '</div>'+
  '</div></section>'
 holder.insertAdjacentHTML('beforeend','<figure hidden id="trophy"><img alt=""><figcaption></figcaption></figure>')
 const portrait=$<HTMLImageElement>('likeness'),trophy=$('trophy')
 const drama=new Drama(holder,sound,{me:()=>me,announce,popScore,pushFeed,near:inOpenEarshot})
 const tailor=()=>'<label>Porcelain guest<select id="tailor">'+catalogue.map(key=>'<option value="'+key+'" '+(preference()===key?'selected':'')+'>'+labels[key]+'</option>').join('')+'</select></label>'
 function restore(fade:boolean){
  portrait.getAnimations().forEach(a=>a.cancel())
  if(!opts.reduced)portrait.animate(fade?[{opacity:0},{opacity:0,offset:.18},{opacity:1}]:[{filter:'brightness(1.6)'},{filter:'brightness(1)'}],{duration:fade?880:380})
 }
 const panel=document.createElement('dialog')
 panel.id='houseDialog';panel.setAttribute('aria-labelledby','houseHeading');document.body.append(panel)
 const canvas=$<HTMLCanvasElement>('houseview')
 let view:View|undefined,active=false,panelMode='',pausePage='main',link:ManorLink|undefined,pos:Person|undefined
 let agents:Person[]=[],me=1,yaw=0,latched=false,mouse=false,drag=false,danger=false
 let tLast=0,bank=0,foot=0,portraitTimer=0,started=0,lastRaise=false,netStatus='',mapOpen=false
 let message='',stamp='',netReady=false,arrival=false,sensitivity=1
 const nearGuests=new Map<number,number>()
 let guide = new RaceGuide()
 let clinkAt=0,localWinner='',bowStill=0,bowArmed=true,bookHouse='',bookSeen=new Set<number>(),bookNewest=0,bookAt=0
let round=newRound(),use=false,jumpBuffer=0,lastRound=0,lastFade=0,previousTime=FADE,wasSeated=false,lastDrawer=0,resultsKey='',prevVy=0,wasBounced=false,lastRoomShown='',lastUrgentSec=0
 let viewResults=true,lastPhase='',lastNoticeSeq=0,lastWarnSeq=0,lobbyStamp='',pauseStamp='',resultFooterStamp=''
 let pendingInviteCode='',pendingNameDraft='',pendingFill=true,startPending=false
 const feedItems:{text:string,bank:boolean,until:number}[]=[]
 const keys=new Set<string>()
  let droppedByCatch = new Map<number, number>()
  const remoteStepCooldown = new Map<number, number>()
  const telemetry = {
    rounds: 0,
    firstCenterSec: null as number | null,
    firstOuterSec: null as number | null,
    catchDrops: 0,
    fittedBreaks: 0,
    steals: 0,
    ballroomInterrupts: 0,
    finishes: 0,
    draws: 0,
  }
 const isShardMode=()=>round.mode==='shard-race'
 let partyMode:GameMode='shard-race'

 function reset(){keys.clear();controls?.reset();use=false;drama.wantsBluff=false;jumpBuffer=0;mouse=drag=latched=false;danger=lastRaise=false;sound.stop();$('ranking').hidden=true;mapOpen=false;$('floorplan').hidden=true}
 function overlayBlocking(){
  return !$('houseOverlay').hidden||!$('pauseOverlay').hidden||!$('results').hidden||!$('countdownOverlay').hidden
 }
 function inPlayableRound(){
  if(!active||panel.open||overlayBlocking())return false
  if(!link)return true
  return link.status==='live'&&round.phase==='playing'&&!link.isWaiting&&!link.house?.holdSeconds
 }
 // Fingers have buttons with names, not keys.
 function forHands(text:string){
  return holder.classList.contains('touch')?text.replace(/\b(hold|Hold) E\b/g,'$1 Use').replace(/^E ·/,'Use ·').replace(/\bSpace\b/g,'Frame').replace(/\bQ\b/g,'Bluff'):text
 }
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
  if(!inPlayableRound()||!canvas.requestPointerLock||document.pointerLockElement===canvas)return
  try{canvas.requestPointerLock()?.catch(()=>{})}catch{}
 }
 function release(){if(document.pointerLockElement===canvas)document.exitPointerLock()}
 function modal(id:string,heading:string,body:string){
  reset();panelMode=id;release()
  panel.innerHTML='<small>◆ &nbsp; Bellweather Manor &nbsp; ◆</small><h2 id="houseHeading">'+heading+'</h2>'+body
  if(!panel.open)panel.showModal()
  if(panel.querySelector('#tailor'))showGuest(panel,preference());else hideGuest()
  panel.scrollTop=0
 }
 function dismiss(){
  hideGuest()
  if(panel.open)panel.close()
  panelMode=''
  if(inPlayableRound()){canvas.focus();lock()}
 }
 function touring(){return active&&!link&&agents.length===1&&!!view&&!!pos}
 function tour(id:number){
  if(!touring()||!Number.isInteger(id)||id<0||id>=rooms.length)return
  const {pitch,...to}=visit(id)
  reset();Object.assign(pos!,to,{moving:false,raised:false,seat:0,vy:0,lift:0,reach:0,safe:0,cool:0})
  yaw=to.yaw;view!.pitch=pitch;view!.arm=view!.zoom=3.35
  view!.actors.get(me)!.placed=false
  stamp=''
 }
 function confirmEnd(){
  if(!link||!link.isHost)return
  modal('confirm-end','End this round?',
   '<p>No one wins it. Everyone stays in the house.</p>'+
   '<div class="confirm-row"><button type="button" data-house="close" autofocus>Cancel</button><button type="button" data-house="host-end-confirm" class="danger-btn">End round early</button></div>')
  panel.querySelector<HTMLButtonElement>('[autofocus]')?.focus()
 }
 // One short menu, with the rules and the sliders a step behind it.
 function pause(page:'main'|'help'|'settings'='main'){
  if(!active||(panel.open&&panelMode!=='pause'))return
  const shard=isShardMode(),online=!!link
  pausePage=page
  if(page==='help'){
   modal('pause','How to Play',
    '<p><b>WASD</b> move · <b>Shift</b> run · Mouse or <b>← →</b> turn<br>Wheel zoom · <b>V</b> camera · <b>M</b> map · Hold <b>Tab</b> for standings</p>'+
    (touring()?'<p><b>E</b> use · <b>J</b> jump · <b>[ ]</b> visit rooms</p>':
     shard?'<p>Tap <b>E</b> for glass. Stand still and hold <b>E</b> to fit the center, then three more pieces. Hold <b>E</b> in the upstairs Ballroom light to win.</p>'+
      '<p>Stand still and '+(opts.toggle?'tap':'hold')+' <b>Space</b> to frame a rival. Every portrait dazzles them and speeds you up. Watch for reflections in wall mirrors.</p>'+
      '<p><b>Q</b> leaves a porcelain double and hides you for a moment. Whoever frames the double is the one who shatters it.</p>'+
      button('replayGuide','Replay Shard Race hints','quiet'):
     '<p>Most points in 3 minutes wins. Stand still and hold <b>Space</b> on a rival: +1, or +3 through a wall mirror. Catch someone every 30 seconds or you fade and lose 2 points. <b>E</b> use · <b>J</b> jump.</p>')+
    button('pause-main','Back','primary'))
  }else if(page==='settings'){
   const devBlock = devFlag && shard && !link
    ? '<label>Dev damage rule<select id="devDamage"><option value="wall-breaks-fitted" ' + (shardDamageRule === 'wall-breaks-fitted' ? 'selected' : '') + '>Wall catches break fitted</option><option value="loose-only" ' + (shardDamageRule === 'loose-only' ? 'selected' : '') + '>Loose glass only (baseline)</option></select></label>' +
      '<label>Dev wider glass per fit<input type="checkbox" id="devGrowth" ' + (shardApertureGrowth ? 'checked' : '') + '></label>' +
      '<label>Dev upstairs lights rollout<input type="checkbox" id="devUpstairs" ' + (shardUpstairsEnabled ? 'checked' : '') + '></label>'
    : ''
   modal('pause','Settings',
    devBlock+
    '<label>Camera speed<input id="speed" type="range" min=".3" max="2" step=".1" value="'+sensitivity+'"></label>'+
    '<label>Effects<input id="houseSfx" type="range" min="0" max="100" value="'+opts.volume+'"></label>'+
    '<label>Music<input id="houseMusic" type="range" min="0" max="100" value="'+opts.music+'"></label>'+
    '<label>Ambience<input id="houseAmbience" type="range" min="0" max="100" value="'+opts.ambience+'"></label>'+
    '<label>Reduce motion<input type="checkbox" id="gently" '+(opts.reduced?'checked':'')+'></label>'+
    '<label>Mute sound<input type="checkbox" id="quietly" '+(opts.mute?'checked':'')+'></label>'+
    button('pause-main','Back','primary'))
  }else{
   const activePhase=round.phase==='playing'||round.phase==='paused'||round.phase==='countdown'
   const hostSection=online&&link!.isHost&&activePhase?
    '<div class="host-box"><small>Host</small>'+
     (round.phase==='playing'?button('host-pause','Pause for everyone','primary'):
      round.phase==='paused'?button('host-resume','Resume for everyone','primary'):'')+
     button('host-end','End round early','danger-outline')+
    '</div>':''
   modal('pause',online?'Menu':'Paused',
    (online?'<p>The game keeps going while this is open.</p>'+
     '<div class="invite-box compact"><small>'+esc(inviteLabel(link!.linkKind))+'</small><div class="invite-row"><input id="houseURL" aria-label="Invitation" readonly>'+button('copy','Copy invite')+'</div></div>':'')+
    hostSection+
    (touring()?'<label>Visit a room<select id="visit">'+rooms.map((v,i)=>'<option value="'+i+'" '+(roomId(pos!.x,pos!.y,pos!.z)===i?'selected':'')+'>'+v+'</option>').join('')+'</select></label>'+button('visit','Visit selected room'):'')+
    button('resume',online?'Close menu':'Resume','primary')+button('pause-help','How to Play')+button('pause-settings','Settings')+
    button('quit',online?'Leave house':'Exit to title','quiet danger-quiet'))
   if(link)$<HTMLInputElement>('houseURL').value=link.link||link.code
  }
  panel.querySelector<HTMLButtonElement>('[data-house="resume"],[data-house="pause-main"]')?.focus({preventScroll:true})
 }
 function savedName(){
  try{return (localStorage.getItem('manor.name')||'').trim()}catch{return ''}
 }
 function party(code='',error='',errorField=''){
  sound.setMusicMood('lobby')
  const locked=code.trim().toUpperCase()
  pendingInviteCode=locked
  const initialName=pendingNameDraft||savedName()||getOpenGameHandle()
  modal('party',locked?'Join house '+esc(locked):'Play together',
   '<form id="partyForm" novalidate>'+
    '<p>Up to 32 players. Others see your name. The server sees your IP address.</p>'+
    tailor()+
    (locked?'':'<label>Game<select id="partyMode"><option value="shard-race" '+(partyMode==='shard-race'?'selected':'')+'>Shard Race</option><option value="soiree" '+(partyMode==='soiree'?'selected':'')+'>Points Soirée</option></select></label>')+
    (locked?'<div class="invite-pill">House <b>'+esc(locked)+'</b></div>':'')+
    '<div class="field-block"><label for="username">Your name</label><input id="username" name="username" placeholder="Name" maxlength="'+NAME_MAX+'" autocomplete="nickname" required aria-invalid="false" data-error="nameError"><div id="nameError" class="field-error" role="alert"></div></div>'+
    (locked?'<input id="roomcode" type="hidden" value="'+esc(locked)+'">':
     '<div class="field-block"><label for="roomcode">House code</label><input id="roomcode" name="roomcode" placeholder="Leave blank to host" maxlength="6" autocomplete="off" aria-invalid="false" data-error="codeError"><div id="codeError" class="field-error" role="alert"></div></div>'+
     '<label id="fillRow">Fill empty seats with bots<input id="fillSeats" type="checkbox" '+(pendingFill?'checked':'')+'></label>')+
    '<button type="submit" class="primary" data-house="connect">'+(locked?'Join':'Host or join')+'</button>'+
    back+
   '</form>')
  const nameEl=$<HTMLInputElement>('username')
  nameEl.value=initialName
  const codeEl=$<HTMLInputElement>('roomcode')
  if(!locked)codeEl.value=''
  const syncFill=()=>{
   const fillEl=document.getElementById('fillSeats') as HTMLInputElement|null
   const fillRow=document.getElementById('fillRow')
   if(!fillEl||!fillRow)return
   const joining=!!codeEl.value.trim()
   fillEl.disabled=joining
   fillRow.classList.toggle('dimmed',joining)
  }
  if(!locked){
   codeEl.addEventListener('input',()=>{
    syncFill()
    setFieldError(codeEl,'')
   })
   syncFill()
  }
  let edited=!!initialName
  nameEl.addEventListener('input',()=>{
   edited=true
   pendingNameDraft=nameEl.value
   setFieldError(nameEl,'')
  })
  if(!edited){
   onOpenGameHandle(handle=>{
    if(!edited&&nameEl.isConnected&&panelMode==='party'&&handle)nameEl.value=handle.slice(0,NAME_MAX)
   })
  }
  const form=$<HTMLFormElement>('partyForm')
  form.addEventListener('submit',ev=>{
   ev.preventDefault()
   submitParty()
  })
  if(error){
   if(errorField==='code'&&!locked)setFieldError(codeEl,error)
   else setFieldError(nameEl,error)
  }
  nameEl.focus()
 }
 function setFieldError(input:HTMLInputElement,msg:string){
  const errId=input.dataset.error
  const box=errId?document.getElementById(errId):null
  if(msg){
   input.setAttribute('aria-invalid','true')
   if(errId)input.setAttribute('aria-describedby',errId)
   if(box)box.textContent=msg
  }else{
   input.setAttribute('aria-invalid','false')
   input.removeAttribute('aria-describedby')
   if(box)box.textContent=''
  }
 }
 function submitParty(){
  const nameEl=document.getElementById('username') as HTMLInputElement|null
  const codeEl=document.getElementById('roomcode') as HTMLInputElement|null
  const fillEl=document.getElementById('fillSeats') as HTMLInputElement|null
  if(!nameEl)return
  const rawName=nameEl.value
  pendingNameDraft=rawName
  const check=validateName(rawName)
  if(!check.ok){
   setFieldError(nameEl,check.error)
   nameEl.focus()
   return
  }
  setFieldError(nameEl,'')
  const code=(codeEl?.value||'').trim().toUpperCase()
  const fill=fillEl?fillEl.checked:pendingFill
  pendingFill=fill
  pendingInviteCode=code
  try{localStorage.setItem('manor.name',check.name)}catch{}
  start(0,code,check.name,fill,'',partyMode)
 }
 function quit(clearUrl=true){
  active=false;link?.close();link=undefined;startPending=false
  release();reset();drama.reset(view);dismiss();holder.hidden=true;$('title').hidden=false
  $('houseOverlay').hidden=$('pauseOverlay').hidden=$('countdownOverlay').hidden=$('holdBanner').hidden=$('results').hidden=true
  musicDirector.reset();sound.duckMusic('pause',false);sound.setMusicMood('title')
  if(clearUrl&&location.search.includes('manor='))history.replaceState(null,'',location.pathname)
 }
  function shardMenu() {
    sound.setMusicMood('lobby')
    modal('shards', 'Shard Race',
      (standalone ? '' : '<p class="pitch">Best with friends.</p>') +
      tailor()+button('shards4', 'Race 3 bots', 'primary') +
      button('shards2', 'Duel 1 bot') +
      (standalone ? '' : button('shardsOnline', 'Play with friends')) +
      back)
  }
 function start(count:number,code='',playerName='',fill=false,resumeToken='',mode:GameMode='soiree'){
  if(active)return
  active=true;dismiss();reset();musicDirector.reset();caughtThisFrame=false;startPending=false
  netReady=false;netStatus='';me=1;pos=undefined;viewResults=true;lastPhase='';lastNoticeSeq=0;lastWarnSeq=0
  lobbyStamp=pauseStamp=resultFooterStamp=''
  bank=yaw=foot=portraitTimer=0;stamp=message=''
  const settings={mode,damageRule:shardDamageRule,apertureGrowth:shardApertureGrowth,upstairsEnabled:shardUpstairsEnabled,look:preference()}
  round=count?(mode==='shard-race'?newShardRound(settings):newRound(count===1)):newRound(false,'lobby')
  guide = new RaceGuide()
  $('raceGoal').hidden = true
  droppedByCatch.clear();remoteStepCooldown.clear()
  trophy.hidden=true;view?.trophy.clear();portrait.dataset.look=''
  $('fitBar').hidden=$('shardCompass').hidden=$('mirrorHud').hidden=true
  lastRound=lastFade=lastDrawer=0;previousTime=FADE;resultsKey='';wasSeated=false;prevVy=0;wasBounced=false;lastRoomShown='';lastUrgentSec=0;feedItems.length=0;$('catchFeed').replaceChildren()
  $('results').hidden=$('prompt').hidden=$('roundClock').hidden=$('fadeDial').hidden=$('dangerArc').hidden=true
  $('houseOverlay').hidden=$('pauseOverlay').hidden=$('countdownOverlay').hidden=$('holdBanner').hidden=true
  holder.classList.remove('fading','ended')
  agents=Array.from({length:count},(_,i)=>({...make(i+1,names[i]),bot:i!==0,...(mode==='shard-race'?SHARD_SPAWNS[i%SHARD_SPAWNS.length]:{})}))
  if(agents[0]){agents[0].look=settings.look;yaw=agents[0].yaw}
  holder.hidden=false;$('title').hidden=true;canvas.focus()
  if(count)lock()
  arrival=true;$('arrival').hidden=false;$('arrival').textContent=count?'Entering Bellweather Manor…':'Connecting to house…'
  if(!count)window.setTimeout(()=>{if(arrival&&active&&link&&link.status!=='live')$('arrival').textContent='Waking the server… this can take up to a minute.'},4000)
  $('notices').textContent=$('warning').textContent=$('place').textContent=$('portraitCount').textContent=$('rankPill').textContent=$('crowd').textContent=$('instruction').textContent=''
  $('mark').hidden=true
  requestAnimationFrame(()=>requestAnimationFrame(()=>{
   if(!active)return
   try{
    view??=new View(canvas)
    view.pitch=.18;view.zoom=view.arm=3.35;view.resize();drama.reset(view)
    for(const a of view.actors.values())a.placed=false
    if(!count)link=new ManorLink(playerName,code,fill,settings,resumeToken)
    tLast=started=performance.now();frame(tLast)
   }catch(e){console.error(e);modal('error','Can’t start the game','<p>Turn on hardware acceleration in your browser, then reload.</p>'+button('quit','Return'))}
  }))
 }
 document.addEventListener('click',e=>{
  const b=(e.target as HTMLElement).closest<HTMLButtonElement>('button[data-house]')
  if(!b)return
  sound.wake();sound.play('ui')
  const a=b.dataset.house
    if (a === 'shards') shardMenu()
    if (a === 'shards4') start(4,'','',false,'','shard-race')
    if (a === 'shards2') start(2,'','',false,'','shard-race')
    if (a === 'shardsOnline') {partyMode='shard-race';party()}
    if (a === 'rematch') {
      if (round.phase === 'results') {
        if (link) link.rematch()
        else if (isShardMode()) resetShardMatch(round, agents)
        else round.left = 1
      }
    }
  if(a==='enter')start(12)
  if(a==='modes')modal('more','More ways to play',tailor()+button('empty','Explore alone','primary')+button('crowded','Full house · 31 bots')+button('classic','The Silver Salon')+back)
  if(a==='classic'){dismiss();legacy()}
  if(a==='empty')start(1)
  if(a==='crowded')start(32)
  if(a==='party'){pendingNameDraft='';party()}
  if(a==='connect'){e.preventDefault();submitParty()}
  if(a==='visit'&&touring()){tour(Number($<HTMLSelectElement>('visit').value));dismiss()}
  if(a==='replayGuide'){
   replayGuide()
   guide = new RaceGuide()
   b.disabled = true
   b.textContent = 'Hints restored'
  }
  if(a==='pause')pause()
  if(a==='pause-main')pause('main')
  if(a==='pause-help')pause('help')
  if(a==='pause-settings')pause('settings')
  if(a==='quit')quit(true)
  if(a==='close'||a==='resume'){
   const wasParty=panelMode==='party'
   dismiss()
   if(!active){
    sound.setMusicMood('title')
    if(wasParty&&location.search.includes('manor='))history.replaceState(null,'',location.pathname)
   }
  }
  if(a==='copy'){
   const input=$<HTMLInputElement>('houseURL')
   copyText(input.value,b,input)
  }
  if(a==='copy-lobby'){
   const input=$<HTMLInputElement>('lobbyInviteInput')
   copyText(input.value,b,input)
  }
  if(a==='copy-result'&&link){
   copyText(link.link||link.code,b)
  }
  if(a==='host-start'&&link&&link.canStart&&!startPending){
   startPending=true;b.disabled=true
   link.command('start')
  }
  if(a==='host-pause'&&link&&link.isHost){
   if(panel.open)dismiss()
   link.command('pause')
  }
  if(a==='host-resume'&&link&&link.isHost){
   if(panel.open)dismiss()
   link.command('resume')
  }
  if(a==='host-end'&&link&&link.isHost){
   confirmEnd()
  }
  if(a==='host-end-confirm'&&link&&link.isHost){
   dismiss()
   link.command('end')
  }
  if(a==='back-lobby'&&link&&round.phase==='results'){
   viewResults=false
   lobbyStamp=''
   syncHouseOverlays()
  }
  if(a==='view-results'&&link&&round.phase==='results'){
   viewResults=true
   resultsKey=''
   syncHouseOverlays()
  }
 })
 panel.oninput=e=>{
  const el=e.target as HTMLInputElement
    if (el.id === 'devDamage') {
      shardDamageRule = el.value === 'loose-only' ? 'loose-only' : 'wall-breaks-fitted'
      if (round.shard) round.shard.damageRule = shardDamageRule
    }
    if (el.id === 'devGrowth') {
      shardApertureGrowth = el.checked
      if (round.shard) round.shard.apertureGrowth = shardApertureGrowth
    }
    if (el.id === 'devUpstairs') {
      shardUpstairsEnabled = el.checked
      if (round.shard) round.shard.upstairsEnabled = shardUpstairsEnabled
    }
  if(el.id==='tailor'){try{localStorage.setItem('manor.look',finish(el.value))}catch{};showGuest(panel,finish(el.value))}
  if(el.id==='partyMode')partyMode=el.value==='shard-race'?'shard-race':'soiree'
  if(el.id==='gently')opts.reduced=el.checked
  if(el.id==='quietly')opts.mute=el.checked
  if(el.id==='houseSfx'){opts.volume=Number(el.value);opts.mute=false;$<HTMLInputElement>('quietly').checked=false}
  if(el.id==='houseMusic'){opts.music=Number(el.value);opts.mute=false;$<HTMLInputElement>('quietly').checked=false}
  if(el.id==='houseAmbience'){opts.ambience=Number(el.value);opts.mute=false;$<HTMLInputElement>('quietly').checked=false}
  if(el.id==='speed')sensitivity=Number(el.value)
  apply()
 }
 panel.oncancel=e=>{
  e.preventDefault()
  if(panelMode==='error')quit(true)
  else if(panelMode==='pause'&&pausePage!=='main')pause('main')
  else{
   const wasParty=panelMode==='party'
   dismiss()
   if(!active&&wasParty&&location.search.includes('manor='))history.replaceState(null,'',location.pathname)
  }
 }
 const look=(dx:number,dy:number)=>{
  if(!view||!inPlayableRound())return
  yaw+=dx*.00265*sensitivity;view.pitch=Math.max(-.57,Math.min(.92,view.pitch+dy*.0022*sensitivity))
 }
 const controls=new Controls(holder,canvas,{
  playing:inPlayableRound,look,
  use:()=>{if(inPlayableRound())use=true},
  jump:()=>{if(inPlayableRound())jumpBuffer=4},
  bluff:()=>{if(inPlayableRound())drama.wantsBluff=true},
  map:()=>{mapOpen=!mapOpen;$('floorplan').hidden=!mapOpen},
  menu:()=>{if(!active)return;if(panel.open){if(panelMode==='pause')dismiss()}else pause()},
  wake:()=>sound.wake()
 })
 canvas.oncontextmenu=e=>e.preventDefault()
 canvas.onmousedown=e=>{
  if(!inPlayableRound())return
  if(e.button===2)drag=true
  if(e.button===0){mouse=true;latched=!latched;lock()}
 }
 window.addEventListener('mouseup',e=>{if(e.button===2)drag=false;else mouse=false})
 window.addEventListener('mousemove',e=>{
  if(inPlayableRound()&&(document.pointerLockElement===canvas||drag))look(e.movementX,e.movementY)
 })
 canvas.onwheel=e=>{if(!inPlayableRound())return;e.preventDefault();if(view)view.zoom=Math.max(1.85,Math.min(5,view.zoom+e.deltaY*.0035))}
 window.addEventListener('keydown',e=>{
  if(!active||panel.open||e.ctrlKey||e.metaKey||e.altKey)return
  if(e.code==='Escape'||e.code==='KeyP'){
   if(mapOpen){mapOpen=false;$('floorplan').hidden=true}
   else pause()
   return
  }
  if(!inPlayableRound())return
  if(['Tab','Space','ArrowDown','ArrowUp','ArrowRight','ArrowLeft'].includes(e.code))e.preventDefault()
  if(e.repeat)return
  if(e.code==='KeyV'&&view){view.firstPerson=!view.firstPerson;announce(view.firstPerson?'Eye level':'Follow camera',1.2)}
  if(e.code==='KeyE')use=true
  if(e.code==='KeyQ')drama.wantsBluff=true
  if(e.code==='KeyJ')jumpBuffer=4
  if(touring()&&(e.code==='BracketLeft'||e.code==='BracketRight')){
   tour((roomId(pos!.x,pos!.y,pos!.z)+rooms.length+(e.code==='BracketRight'?1:-1))%rooms.length);return
  }
  if(e.code==='Space')latched=!latched
  if(e.code==='KeyM'){mapOpen=!mapOpen;$('floorplan').hidden=!mapOpen}
  keys.add(e.code)
 })
 window.addEventListener('keyup',e=>{keys.delete(e.code)})
 // A barely-there tick as the pointer moves onto something you can press on the title or in a menu.
 let hovered:Element|null=null,hoverAt=0
 document.addEventListener('pointerover',e=>{
  const t=(e.target as Element).closest?.('button,select,input,label')
  if(!t||t===hovered||!t.closest('#title,dialog'))return
  hovered=t
  if(performance.now()-hoverAt>70){hoverAt=performance.now();sound.playFoley('hover')}
 })
 document.addEventListener('pointerout',e=>{if(!(e.relatedTarget as Element|null)?.closest?.('button,select,input,label'))hovered=null})
 window.addEventListener('blur',reset)
 window.addEventListener('resize',()=>{if(active)view?.resize()})
 document.addEventListener('visibilitychange',()=>{if(document.hidden&&active){reset();if(!link)pause()}})
 onHostPause(paused=>{if(paused&&active){reset();if(!link)pause()}})
 canvas.addEventListener('webglcontextlost',e=>{
  e.preventDefault();modal('error','Graphics stopped','<p>Reload the page to continue.</p>'+button('quit','Return'))
 })
 if(standalone){
  const b=document.querySelector<HTMLButtonElement>('[data-house=party]')!
  b.dataset.house='empty';b.querySelector('span')!.textContent='Explore alone'
 }else{
  const incoming=getOpenGameInviteCode()||(new URLSearchParams(location.search).get('manor')||'').trim().toUpperCase()
  if(incoming){
   const nav=performance.getEntriesByType?.('navigation')[0] as PerformanceNavigationTiming|undefined
   const saved=savedSession()
   if(nav?.type==='reload'&&saved?.code===incoming&&saved.token){
    start(0,incoming,savedName(),false,saved.token)
   }else{
    party(incoming)
   }
  }else{
   // Opened from an OpenGame invite: the code arrives once the SDK settles.
   void openGameReady.then(()=>{const code=getOpenGameInviteCode();if(code&&!active&&!panel.open)party(code)})
  }
 }
 function announce(text:string,seconds=2.8){message=text;portraitTimer=performance.now()+seconds*1000}

  function spatialAudio(p: Person, x: number, y: number, z: number, maxDist = 24) {
    const dx = x - p.x, dy = y - p.y, dz = z - p.z
    const dist = Math.hypot(dx, dy * 1.4, dz)
    const scale = Math.max(0, 1 - dist / maxDist)
    const rx = Math.cos(yaw), rz = Math.sin(yaw)
    const pan = dist > .1 ? Math.max(-1, Math.min(1, (dx * rx + dz * rz) / dist)) : 0
    return { pan, scale, dist }
  }

  function inOpenEarshot(p: Person, x: number, y: number, z: number, maxDist = 14) {
    const s = spatialAudio(p, x, y, z, maxDist)
    if (s.scale <= .05) return null
    if (!clear(p.x, p.y + 1.5, p.z, x, y + 1.2, z)) return null
    return s
  }

  function handleShardEvents(events: ShardEvent[], p: Person) {
    for (const ev of events) {
      if (ev.kind === 'pickup') {
        const who = agents.find(a => a.id === ev.who)
        const prevVictim = droppedByCatch.get(ev.shardId)
        if (prevVictim && prevVictim !== ev.who) {
          telemetry.steals++
          droppedByCatch.delete(ev.shardId)
        }
        // Personal cue only: never leak rival pickups across walls or clutter busy rooms.
        if (ev.who === me) {
          sound.playShard('pickup', 0, 1)
          if (ev.shardKind !== 'center') {
            const stole = !!(prevVictim && prevVictim !== me)
            if (stole) popScore('STOLEN SHARD', true)
          }
        } else if (who && ev.shardKind === 'outer') {
          if (ev.fromGround) pushFeed(who.name + ' grabbed dropped glass', false)
        }
      } else if (ev.kind === 'fit_start') {
        if (ev.who === me) sound.playShard('fit_start', 0, 1)
      } else if (ev.kind === 'fit_cancel') {
        if (ev.who === me) {
          sound.stopShardChannel()
          sound.playShard('fit_cancel', 0, 1)
        }
      } else if (ev.kind === 'fit_done') {
        const who = agents.find(a => a.id === ev.who)
        view?.burstShard(ev, who, ev.who === me)
        if (ev.who === me) sound.stopShardChannel()
        if (ev.isCenter) {
          if (telemetry.firstCenterSec === null && round.shard) {
            telemetry.firstCenterSec = +(round.shard.shardTick / HZ).toFixed(2)
          }
          // Milestone 1 (starter center): personal signature only.
          if (ev.who === me) sound.playShard('center_awake', 0, 1)
        } else {
          if (telemetry.firstOuterSec === null && round.shard) {
            telemetry.firstOuterSec = +(round.shard.shardTick / HZ).toFixed(2)
          }
          if (ev.readyForBallroom) {
            // Milestone 2 (3rd outer piece): recognizable "whole mirror, now go!" house-wide cue,
            // distinct from both Ballroom lighting and Ballroom win.
            sound.playShard('mirror_whole', 0, ev.who === me ? 1 : 0.55)
            if (ev.who === me) {
              announce('Mirror complete  ·  Light it in the Ballroom upstairs', 3.6)
              popScore('TO THE BALLROOM', true)
            } else if (who) {
              announce(who.name + ' has a full mirror  ·  Stop them in the Ballroom', 3.6)
              pushFeed(who.name + ' has a full mirror', true)
            }
          } else if (ev.who === me) {
            // Ordinary outer fit (1/3 or 2/3): personal seat click only.
            sound.playShard('fit_done', 0, 1)
            announce('Piece fitted  ·  ' + ev.fitted + '/3', 2.1)
            popScore('FITTED  ' + ev.fitted + '/3', false)
          } else if (who) {
            pushFeed(who.name + ' fitted a piece  ·  ' + ev.fitted + '/3', false)
          }
        }
      } else if (ev.kind === 'upstairs_open') {
        sound.playShard('upstairs', 0, 1)
        announce('Upstairs is open', 3.6)
        pushFeed('Upstairs is open', true)
      } else if (ev.kind === 'light_start') {
        const who = agents.find(a => a.id === ev.who)
        sound.playShard('light_start', 0, 1)
        if (ev.who === me) {
          announce('Lighting your mirror…', 2.0)
        } else if (who) {
          announce(who.name + ' is lighting their mirror  ·  Ballroom', 3.0)
          pushFeed(who.name + ' is lighting in the Ballroom', true)
        }
      } else if (ev.kind === 'light_cancel') {
        if (ev.who === me) sound.stopShardChannel()
        if (ev.byCatch) {
          telemetry.ballroomInterrupts++
          sound.playShard('light_interrupt', 0, ev.who === me ? 1 : 0.45)
          const who = agents.find(a => a.id === ev.who)
          if (ev.who === me) {
            announce('Interrupted', 2.4)
          } else if (who) {
            pushFeed(who.name + ' was stopped in the Ballroom', true)
          }
        } else if (ev.who === me) {
          sound.playShard('fit_cancel', 0, 1)
        }
      } else if (ev.kind === 'drop') {
        telemetry.catchDrops++
        if (ev.fromFitted) telemetry.fittedBreaks++
        if (ev.by > 0) droppedByCatch.set(ev.shardId, ev.victim)
        const victim = agents.find(a => a.id === ev.victim)
        const catcher = agents.find(a => a.id === ev.by)
        view?.burstShard(ev, victim, ev.victim === me)
        if (ev.victim === me || ev.by === me) {
          sound.playShard(ev.fromFitted ? 'break' : 'drop', 0, 1)
          if (ev.victim === me) {
            announce(ev.fromFitted ? 'A piece broke off your mirror' : 'You dropped your glass', 2.4)
          } else if (victim) {
            announce(ev.fromFitted ? 'You broke a piece off ' + victim.name : 'You knocked ' + victim.name + '’s glass loose', 2.4)
            popScore(ev.fromFitted ? 'SHARD BROKEN' : 'SHARD DROPPED', ev.fromFitted)
          }
        } else {
          // Third-party drop/break: sight-gated so walls never leak hidden skirmishes.
          const ear = inOpenEarshot(p, ev.x, ev.y, ev.z, 14)
          if (ear) sound.playShard(ev.fromFitted ? 'break' : 'drop', ear.pan, ear.scale * 0.65)
          if (victim && catcher) {
            pushFeed(catcher.name + (ev.fromFitted ? ' broke glass off ' : ' knocked glass from ') + victim.name, ev.fromFitted)
          }
        }
      } else if (ev.kind === 'return') {
        droppedByCatch.delete(ev.shardId)
        view?.burstShard(ev)
        const ear = inOpenEarshot(p, ev.x, ev.y, ev.z, 12)
        if (ear) sound.playShard('return', ear.pan, ear.scale * 0.45)
      } else if (ev.kind === 'win') {
        sound.stopShardChannel()
        telemetry.rounds++
        if (ev.draw) telemetry.draws++
        else if (ev.reason === 'complete') {
          telemetry.finishes++
          sound.playShard('fit_final', 0, 1)
          const winner = agents.find(a => a.id === ev.winnerId)
          view?.burstShard(ev, winner)
          if (ev.winnerId === me) popScore('BALLROOM VICTORY', true)
        }
      }
    }
  }

 function renderBoard(board:Result[],heading:string,victorText:string,subText:string){
  $('resultHeading').textContent=heading
  $('victor').textContent=victorText
  $('resultSub').textContent=subText
  const race=isShardMode()
  const spoilId=round.shard?.spoilerId||0
  const spoiler=round.endReason!=='completed'||!race?'':link?link.spoiler:spoilId?board.find(r=>r.id===spoilId)?.name||'':''
  $('resultSpoil').textContent=spoiler?spoiler+' spoiled the lighting.':''
  $('resultSpoil').hidden=!spoiler
  $('winMirror').hidden=!(race&&round.shard?.endReason==='complete'&&round.endReason==='completed')
  $('rematchBtn').hidden=!race||!!link
  const heads=document.querySelectorAll<HTMLElement>('.board-table thead th')
  heads.forEach((th,i)=>{if(i>=2){th.hidden=race&&i>=4;th.textContent=(race?['Center','Outer']:['Points','Direct','Wall','Framed','Fades'])[i-2]??''}})
  const body=$('boardBody')
  body.replaceChildren()
  for(const row of board){
   const tr=document.createElement('tr')
   const isMe=!row.bot&&row.id===me
   if(isMe)tr.classList.add('is-me')
   if(row.left)tr.classList.add('is-left')
   const placeTd=document.createElement('td')
   placeTd.className='col-place'
   placeTd.textContent=(row.tied?'T-':'')+ordinal(row.place)
   const nameTh=document.createElement('th')
   nameTh.scope='row'
   nameTh.className='col-name'
   const nameSpan=document.createElement('span')
   nameSpan.textContent=row.name
   nameTh.append(nameSpan)
   if(isMe){
    const badge=document.createElement('span');badge.className='tag-badge you';badge.textContent='You';nameTh.append(badge)
   }
   if(row.bot){
    const badge=document.createElement('span');badge.className='tag-badge bot';badge.textContent='Bot';nameTh.append(badge)
   }
   if(row.left){
    const badge=document.createElement('span');badge.className='tag-badge left';badge.textContent='Left';nameTh.append(badge)
   }
   const cells=(race?[row.hasCenter?"Fitted":"Empty",row.fitted+" / 3"]:[row.score,row.directs,row.banks,row.framed,row.fades]).map(v=>{
    const td=document.createElement('td');td.className='col-num';td.textContent=String(v);return td
   })
   tr.append(placeTd,nameTh,...cells)
   body.append(tr)
  }
 }

 function buildResultsSummary(board:Result[]){
  const reason=round.endReason||'completed'
  if(!link&&reason==='completed')localWinner=soleWinner(board,round.mode,round.shard?.winnerId,round.shard?.draw)||localWinner
  if(round.shard){
   const sr=round.shard,winner=board.find(a=>a.id===sr.winnerId)
   const done=sr.endReason==='complete',official=reason==='completed'
   const heading='SHARD RACE '+round.number+'  ◆  '+(!official?'ENDED':done?'MIRROR LIT':'TIME')
   const victorText=!official?(reason==='early'?'Ended by host':'Not enough players'):sr.draw||!winner?'Draw':(winner.id===me?'You':winner.name)+(done?' lit the mirror':winner.id===me?' win':' wins')
   const subText=!official?'No winner':done?'':'Most pieces fitted wins.'
   return {heading,victorText,subText}
  }
  const heading=reason==='early'?'SOIRÉE '+round.number+'   ◆   ENDED BY HOST':
   reason==='not_enough_players'?'SOIRÉE '+round.number+'   ◆   NOT ENOUGH PLAYERS':
   'SOIRÉE '+round.number+'   ◆   RESULTS'
  const mineIdx=board.findIndex(a=>a.id===me&&!a.bot)
  const myRow=mineIdx>=0?board[mineIdx]:null
  let victorText=''
  let subText=''
  if(reason==='early'){
   victorText='Ended by host'
   subText='No winner'
  }else if(reason==='not_enough_players'){
   victorText='Not enough players'
   subText='Fewer than 2 players left. No winner.'
  }else{
   const best=board[0]
   const winners=best&&best.score>0?board.filter(r=>r.place===1):[]
   if(!winners.length){
    victorText='No winner'
   }else if(winners.length>1){
    victorText=winners.length<=3?'Tie  ·  '+winners.map(w=>w.name).join(' & '):winners.length+'-way tie'
   }else if(winners[0].id===me&&!winners[0].bot){
    victorText='You won'
   }else{
    victorText=winners[0].name+' wins'
   }
   subText=myRow?
    'You: '+(myRow.tied?'tied ':'')+ordinal(myRow.place)+' of '+board.length+'  ·  '+myRow.score+(myRow.score===1?' point':' points'):
    'You’ll play next round'
  }
  return {heading,victorText,subText}
 }

 function renderHouseLobby(house:HouseState){
  const waiting=!!link?.isWaiting
  const connected=house.members.filter(m=>m.connected).length
  const hostName=house.members.find(m=>m.host)?.name||'Host'
  const key=[
   house.code,house.phase,house.number,house.hostId,house.fill,house.bots,house.holdSeconds,
   waiting,link!.link,link!.linkKind,link!.canStart,startPending,house.notice?.seq||0,
   waiting&&house.phase==='playing'?Math.ceil(round.left/HZ):0,
   house.members.map(m=>`${m.id}:${m.name}:${+m.connected}:${+m.host}:${+m.waiting}:${+m.inRound}`).join(',')
  ].join('|')
  if(key===lobbyStamp)return
  lobbyStamp=key
  $('lobbyEyebrow').textContent=(isShardMode()?'SHARD RACE':'POINTS SOIRÉE')+'  ·  '+house.code
  $('lobbyHeading').textContent=waiting?'Waiting for next round':'House '+house.code
  $('lobbyMeta').textContent=
   connected+(connected===1?' player':' players')+'  ·  '+(house.fill?'bots fill to '+house.botTarget:'no bots')
  const waitEl=$('lobbyWaitStatus')
  if(waiting){
   waitEl.hidden=false
   waitEl.textContent=house.phase==='playing'?
    'Round in progress  ·  '+formatClock(round.left)+' left. You’ll join the next one.':
    'You’ll join the next round.'
  }else{
   waitEl.hidden=true
   waitEl.textContent=''
  }
  $('lobbyNotice').textContent=house.notice?.text||''
  $('rosterCount').textContent=connected+' / '+house.capacity
  const list=$('rosterList')
  list.replaceChildren()
  // Guest book: the newest arrival gets a soft wash that fades on its own.
  if(bookHouse!==house.code){bookHouse=house.code;bookSeen=new Set(house.members.map(m=>m.id));bookNewest=0}
  for(const m of house.members)if(!bookSeen.has(m.id)){bookSeen.add(m.id);bookNewest=m.id;bookAt=performance.now()}
  for(const m of house.members){
   const li=document.createElement('li')
   if(m.id===me)li.classList.add('is-me')
   if(m.id===bookNewest&&m.id!==me&&performance.now()-bookAt<12000){li.classList.add('is-new');li.style.animationDelay=-(performance.now()-bookAt)+'ms'}
   if(!m.connected)li.classList.add('is-dc')
   const nm=document.createElement('span')
   nm.className='roster-name'
   nm.textContent=m.name
   const tags=document.createElement('span')
   tags.className='roster-tags'
   const addTag=(label:string,cls:string)=>{const t=document.createElement('span');t.className='tag-badge '+cls;t.textContent=label;tags.append(t)}
   if(m.host)addTag('Host','host')
   if(m.id===me)addTag('You','you')
   if(!m.connected)addTag('Reconnecting…','warn')
   else if(m.waiting)addTag('Next round','wait')
   else if(m.inRound&&house.phase!=='lobby'&&house.phase!=='results')addTag('Playing','live')
   li.append(nm,tags)
   list.append(li)
  }
  $('lobbyInviteLabel').textContent=inviteLabel(link!.linkKind)
  $<HTMLInputElement>('lobbyInviteInput').value=link!.link||house.code
  const actions=$('lobbyPrimaryActions')
  actions.replaceChildren()
  if(!waiting&&(house.phase==='lobby'||house.phase==='results')){
   if(link!.isHost){
    const btn=document.createElement('button')
    btn.type='button'
    btn.className='primary'
    btn.dataset.house='host-start'
    btn.textContent=house.number>0?'Start next round':isShardMode()?'Start race':'Start soirée'
    btn.disabled=!link!.canStart||startPending
    actions.append(btn)
    if(!link!.canStart&&!house.fill){
     const hint=document.createElement('span')
     hint.className='start-hint'
     hint.textContent='Needs at least 2 players.'
     actions.append(hint)
    }
   }else{
    const hint=document.createElement('span')
    hint.className='start-hint'
    hint.textContent='Waiting for '+hostName+' to start…'
    actions.append(hint)
   }
   if(house.phase==='results'&&house.number>0){
    const peek=document.createElement('button')
    peek.type='button'
    peek.dataset.house='view-results'
    peek.textContent='Last results'
    actions.append(peek)
   }
  }
 }

 function renderPauseOverlay(house:HouseState){
  const hostName=house.members.find(m=>m.host)?.name||'Host'
  const key=[house.code,house.number,house.hostId,hostName,link!.isHost,house.notice?.seq||0].join('|')
  if(key===pauseStamp)return
  pauseStamp=key
  $('pauseEyebrow').textContent='HOUSE '+house.code+'  ·  '+(isShardMode()?'SHARD RACE ':'SOIRÉE ')+house.number
  $('pauseSub').textContent=hostName+' paused the game.'
  $('pauseNotice').textContent=house.notice?.text||''
  const box=$('pauseHostActions')
  box.replaceChildren()
  if(link!.isHost){
   const res=document.createElement('button')
   res.type='button';res.className='primary';res.dataset.house='host-resume';res.textContent='Resume'
   const end=document.createElement('button')
   end.type='button';end.className='danger-outline';end.dataset.house='host-end';end.textContent='End round early'
   box.append(res,end)
  }else{
   const wait=document.createElement('span')
   wait.className='start-hint'
   wait.textContent='Waiting for '+hostName+' to resume…'
   box.append(wait)
  }
 }

 function renderResultFooter(house:HouseState){
  const connected=house.members.filter(m=>m.connected)
  const hostName=house.members.find(m=>m.host)?.name||'Host'
  const key=[
   house.code,house.hostId,house.fill,link!.canStart,startPending,house.notice?.seq||0,
   house.members.map(m=>`${m.id}:${m.name}:${+m.connected}:${+m.host}`).join(',')
  ].join('|')
  if(key===resultFooterStamp)return
  resultFooterStamp=key
  $('resultNotice').textContent=house.notice?.text||''
  const strip=$('resultHouseStatus')
  strip.replaceChildren()
  const summary=document.createElement('div')
  summary.className='house-strip-summary'
  summary.textContent='House '+house.code+'  ·  '+connected.length+(connected.length===1?' player':' players')
  const pills=document.createElement('div')
  pills.className='house-strip-pills'
  for(const m of house.members){
   const pill=document.createElement('span')
   pill.className='member-pill'+(m.host?' host':'')+(m.connected?'':' dc')
   pill.textContent=m.name+(m.host?' ★':'')+(m.connected?'':' (reconnecting)')
   pills.append(pill)
  }
  strip.append(summary,pills)
  const actions=$('resultActions')
  actions.replaceChildren()
  if(link!.isHost){
   const btn=document.createElement('button')
   btn.type='button';btn.className='primary';btn.dataset.house='host-start';btn.textContent=isShardMode()?'Rematch now':'Start next round'
   btn.disabled=!link!.canStart||startPending
   actions.append(btn)
   if(!link!.canStart&&!house.fill){
    const hint=document.createElement('span')
    hint.className='start-hint'
    hint.textContent='Needs at least 2 players.'
    actions.append(hint)
   }
  }else{
   const hint=document.createElement('span')
   hint.className='start-hint'
   hint.textContent='Waiting for '+hostName+'…'
   actions.append(hint)
  }
 }

 function syncHouseOverlays(){
  if(!link||link.status!=='live'||!link.house)return
  const house=link.house
  if(house.notice&&house.notice.seq!==lastNoticeSeq){
   lastNoticeSeq=house.notice.seq
   if(!isShardMode()||house.phase!=='countdown')announce(house.notice.text,3.4)
  }
  if(link.warnSeq!==lastWarnSeq){
   lastWarnSeq=link.warnSeq
   announce(link.warnMessage,3.2)
  }
  if(round.phase!==lastPhase){
   const prev=lastPhase
   lastPhase=round.phase
   startPending=false
   if(round.phase==='paused'||prev==='paused'||round.phase==='countdown'||round.phase==='results'||round.phase==='lobby'){
    reset();link.clearPending()
   }
   if(round.phase==='results'){
    viewResults=true;resultsKey='';resultFooterStamp='';release()
   }
   if(round.phase==='countdown'){
    if(isShardMode()){message='';portraitTimer=0}
    viewResults=true;resultsKey='';feedItems.length=0;$('catchFeed').replaceChildren()
    if(panel.open&&panelMode==='confirm-end')dismiss()
    const meNow=agents.find(a=>a.id===me)
    if(meNow)yaw=meNow.yaw
   }
   if(round.phase==='playing'&&prev==='countdown'){
    sound.play('ready')
    if(isShardMode()){message='';portraitTimer=0}else announce('Soirée '+round.number+' begins',2.4)
   }
   if(round.phase==='paused'||round.phase==='lobby'||link.isWaiting)release()
  }
  const waiting=link.isWaiting
  const showLobby=round.phase==='lobby'||waiting||(round.phase==='results'&&!viewResults)
  const showResults=round.phase==='results'&&viewResults
  const showPaused=round.phase==='paused'&&!waiting
  const showCountdown=round.phase==='countdown'&&!waiting
  const showHold=round.phase==='playing'&&!waiting&&house.holdSeconds>0

  $('houseOverlay').hidden=!showLobby
  $('results').hidden=!showResults
  $('pauseOverlay').hidden=!showPaused
  $('countdownOverlay').hidden=!showCountdown
  $('holdBanner').hidden=!showHold
  $('soloNext').hidden=true
  $('privateResultFooter').hidden=false
  holder.classList.toggle('ended',showResults||showLobby||showPaused)

  if(showLobby){
   release()
   renderHouseLobby(house)
  }
  if(showPaused){
   release()
   renderPauseOverlay(house)
  }
  if(showCountdown){
   $('countdownRound').textContent=(isShardMode()?'SHARD RACE ':'SOIRÉE ')+round.number
   $('countdownNum').textContent=String(Math.max(1,Math.ceil(round.left/HZ)))
  }
  if(showHold){
   reset()
   $('holdBanner').textContent='A player dropped  ·  waiting '+house.holdSeconds+'s'
  }
  if(showResults){
   release()
   const key=round.number+':'+round.endReason+':'+round.board.length
   if(resultsKey!==key){
    resultsKey=key
    if(round.shard?.endReason!=='complete'||round.shard.draw)sound.play('result')
    const {heading,victorText,subText}=buildResultsSummary(round.board)
    renderBoard(round.board,heading,victorText,subText)
   }
   renderResultFooter(house)
  }
  if(showLobby||showResults||showPaused||showCountdown){
   $('mark').hidden=true;$('bead').hidden=true;$('dangerArc').hidden=true
   if(showLobby||showResults){
    $('roundClock').hidden=true;$('fadeDial').hidden=true;$('prompt').hidden=true
   }
  }
 }

 function tick(){
  const down=(...s:string[])=>Number(s.some(k=>keys.has(k)))
  const canInput=inPlayableRound()
  const input:Input=canInput?{
   forward:Math.max(-1,Math.min(1,down('KeyW','ArrowUp')-down('KeyS','ArrowDown')+controls.y)),
   strafe:Math.max(-1,Math.min(1,down('KeyD')-down('KeyA')+controls.x)),
   sprint:!!down('ShiftLeft','ShiftRight')||controls.sprint,
   yaw,raise:false
  }:{forward:0,strafe:0,sprint:false,yaw,raise:false}
  if(canInput){
   input.use=use;input.useHeld=keys.has("KeyE")||controls.hold;input.jump=jumpBuffer>0;use=false
   input.bluff=drama.wantsBluff;drama.wantsBluff=false
   if(jumpBuffer>0)jumpBuffer--
   if(input.forward||input.strafe||input.use||input.jump)latched=false
   input.raise=(opts.toggle?latched:mouse||!!down('Space'))||controls.raise
  }else{
   use=false;jumpBuffer=0;latched=false;drama.wantsBluff=false
  }
  let events:Catch[]
    let shardEvs: ShardEvent[] = []
    if (link) {
      link.update(input); events = link.drain(); shardEvs = link.drainShardEvents()
      agents = link.players; me = link.me; round = link.round
    } else {
      const inputs = new Map<number, Input>([[me, input]])
      events = advance(round, agents, inputs)
      shardEvs = round.shard?.shardEvents ?? []
    }
    pos = agents.find(a => a.id === me)
    if (!pos) return
    const p = pos
    const shard = isShardMode()
    if (lastRound !== round.number || (!shard && lastFade !== p.fades)) {
      const faded = !shard && lastRound === round.number
      if(!faded){trophy.hidden=true;view?.trophy.clear();portrait.getAnimations().forEach(a=>a.cancel())}
      else restore(true)
      if (lastRound) {
        yaw = p.yaw; latched = mouse = false
        droppedByCatch.clear()
        drama.reset(view)
        if (view) { view.pitch = .18; for (const a of view.actors.values()) a.placed = false }
        if (!shard) announce(faded ? 'You faded' : 'A new soirée begins')
        else { message = ''; portraitTimer = 0 }
        sound.play(faded ? 'break' : 'ready')
        if (active && !panel.open && !link) { canvas.focus(); lock() }
      }
      lastRound = round.number; lastFade = p.fades
    }
    if (!shard && p.reach && !lastDrawer) {
      sound.play('mount')
      if (touring()) announce('Drawer searched', 1.2)
      else if (p.fade > previousTime) announce('Pocket watch  ·  +' + Math.ceil((p.fade - previousTime) / HZ) + 's', 1.7)
    }
    if (p.seat && !wasSeated) yaw = Math.PI - sofas[p.seat - 1].turn * Math.PI / 2
    if (!!p.seat !== wasSeated) sound.play('step', 10, true)
    if (!shard && p.safe === 8 * HZ) sound.play('acquire')
    if (!shard && previousTime > 8 * HZ && p.fade <= 8 * HZ) sound.play('warn')
    if (!shard && round.phase === 'playing' && !p.safe && p.fade > 0 && p.fade <= 8 * HZ) {
      const sec = Math.ceil(p.fade / HZ)
      if (sec !== lastUrgentSec) { lastUrgentSec = sec; sound.playFoley('tick') }
    } else lastUrgentSec = 0
    if (p.vy > 2.5 && prevVy <= 0) sound.playFoley(p.bounced && !wasBounced ? 'bounce' : 'jump')
    else if (p.vy === 0 && prevVy < -1.4) { sound.playFoley('land'); if (prevVy < -4.2) sound.playFoley('rattle') }
    // Bumping another guest: one quiet china tap, at most every 1.2 s.
    for (const o of agents) {
      if (o.id === me || Math.abs(o.y - p.y) > 1) continue
      const d = Math.hypot(o.x - p.x, o.z - p.z), was = nearGuests.get(o.id) ?? 9
      nearGuests.set(o.id, d)
      if (d < 1.0 && was >= 1.0 && p.moving && performance.now() > clinkAt) { clinkAt = performance.now() + 1200; sound.playFoley('clink') }
    }
    // A bow to your own reflection, found by accident: Explore or the pre-match lobby only, close to and
    // facing a wall mirror, still for 3 s. Once per visit; walking away from the glass re-arms it.
    const hero = view?.actors.get(me) as {bowing?: {play(): void, cancel(): void}} | undefined
    const facing = mirrors.some(m => {
      const dx = p.x - m.x, dz = p.z - m.z, d = dx * m.nx + dz * m.nz
      return Math.abs(m.y - p.y) < 1 && d > .35 && d < 2 && Math.abs(dx * m.nz - dz * m.nx) < m.w / 2 && Math.sin(p.yaw) * m.nx - Math.cos(p.yaw) * m.nz < -.8
    })
    if (facing && (touring() || round.phase === 'lobby') && !p.moving && !p.raised && !p.vy && !p.seat) {
      if (++bowStill === 3 * HZ && bowArmed) { bowArmed = false; hero?.bowing?.play() }
    } else { bowStill = 0; hero?.bowing?.cancel() }
    if (!mirrors.some(m => Math.abs(m.y - p.y) < 1 && Math.hypot(p.x - m.x, p.z - m.z) < 2.8)) bowArmed = true
    if (p.vy > 0) jumpBuffer = 0
    prevVy = p.vy; wasBounced = p.bounced
    previousTime = p.fade; wasSeated = !!p.seat; lastDrawer = p.reach
    if (p.moving && !p.vy && --foot <= 0) { sound.play('step', 10, onCarpet(p)); foot = input.sprint ? 7 : 10 }
    // In Shard Race, let unobstructed nearby guests' footsteps be heard in the same open room/doorway
    // (strictly gated by clear() line-of-sight so walls never reveal hidden rivals).
    if (shard && round.phase === 'playing' && !link?.house?.holdSeconds) {
      for (const other of agents) {
        if (other.id === me || !other.moving || other.vy || other.veil) continue
        const left = (remoteStepCooldown.get(other.id) ?? 0) - 1
        if (left > 0) { remoteStepCooldown.set(other.id, left); continue }
        const ear = inOpenEarshot(p, other.x, other.y, other.z, 12)
        if (ear) {
          sound.playRemoteStep(ear.pan, ear.scale * 0.72, onCarpet(other))
          remoteStepCooldown.set(other.id, 9)
        }
      }
    }
    if (p.raised !== lastRaise) { sound.play(p.raised ? 'raise' : 'drop'); lastRaise = p.raised }
    const threat = agents.find(a => a.target === me && a.lock >= 3)
    const threatened = !!threat
    if (threatened && !danger) sound.play('warn')
    danger = threatened
    const arc = $('dangerArc')
    if (threat && round.phase !== 'results') {
      const src = (threat.via >= 0 ? contact(threat, p, threat.via) : null) ?? threat
      const bearing = Math.atan2(src.x - p.x, p.z - src.z) - yaw
      arc.hidden = false
      arc.style.transform = 'rotate(' + Math.round(bearing * 180 / Math.PI) + 'deg)'
    } else arc.hidden = true
    if (p.lock === 1) sound.play('acquire')
    if(round.phase!=='playing'||link?.house?.holdSeconds)sound.stop()
    else if (p.lock) sound.cue({ name: 'hold', mode: 'update', progress: p.lock / HOLD } as Parameters<Sound['cue']>[0])
    else {
      sound.stopHold()
      if (shard && round.phase === 'playing' && !link?.house?.holdSeconds) {
        if (p.light > 0) sound.setShardChannel(true, p.light / LIGHT_TICKS, 'light')
        else if (p.fit > 0) sound.setShardChannel(true, p.fit / FIT_TICKS, 'fit')
        else sound.stopShardChannel()
      }
    }
    for (const e of events) {
      if (shard && drama.portrait(e, agents, p, view, opts.reduced)) continue
      const framer = agents.find(a => a.id === e.who), victim = agents.find(a => a.id === e.subject)
      const isBank = e.via >= 0
      if (e.who === me || e.subject === me) {
        const person = (e.who === me ? victim : framer)?.name || 'Guest'
        if (!shard) {
          announce((e.who === me ? 'You framed ' + person : person + ' framed you') + (isBank ? '  ·  wall mirror' : '') + (e.who === me ? (isBank ? '  +3' : '  +1') : ''))
        } else {
          const hadDrop = shardEvs.some(se => se.kind === 'drop' && se.victim === e.subject && se.by === e.who)
          if (!hadDrop) announce((e.who === me ? 'Framed ' + person : person + ' framed you  ·  dazzled') + (isBank ? '  ·  wall mirror' : ''))
        }
        if (e.who === me) {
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
          if (isBank) sound.playMirrorCatch(10)
          else sound.play('catch')
          if (!shard) popScore(isBank ? '+3  MIRROR' : '+1', isBank)
        } else {
          // In Shard Race, let drop/break/light_interrupt speak cleanly without a muddy cloth-whoosh over top.
          const hadShardImpact = shard && shardEvs.some(se =>
            (se.kind === 'drop' && se.victim === me && se.by === e.who) ||
            (se.kind === 'light_cancel' && se.who === me && se.byCatch)
          )
          if (!hadShardImpact) sound.play('break')
        }
        if (framer && victim) view?.celebrate(framer, victim, e.via, e.who === me, opts.reduced)
        caughtThisFrame = true
      } else if (framer && victim && agents.length > 2 && !shard) {
        pushFeed(framer.name + ' framed ' + victim.name + (isBank ? ' · mirror' : ''), isBank)
      }
    }
    if (shard && shardEvs.length) { handleShardEvents(shardEvs, p); drama.events(shardEvs, p, agents, view, opts.reduced) }
  }

  function updateMirrorHud(p: Person) {
    const hud = $('mirrorHud')
    const shard = isShardMode()
    hud.hidden = !shard
    $('crest').hidden = shard
    if (!shard) return
    const whole = p.hasCenter && p.fitted >= SHARD_SLOTS
    hud.classList.toggle('empty', !p.hasCenter)
    hud.classList.toggle('carrying', p.carrying > 0)
    hud.classList.toggle('fitting', p.fit > 0)
    hud.classList.toggle('complete', whole)
    for (let k = 0; k < SHARD_SLOTS; k++) {
      const slot = $('mhSlot' + (k + 1))
      const on = p.hasCenter && p.fitted > k
      slot.classList.toggle('on', on)
      slot.classList.toggle('next', p.hasCenter && !on && p.fitted === k && p.fit > 0)
      slot.classList.toggle('final-ready', p.hasCenter && k === SHARD_SLOTS - 1 && !on && p.fitted === SHARD_SLOTS - 1)
    }
    const bar = $('fitBar')
    const channeling = (p.fit > 0 || p.light > 0) && round.phase !== 'results'
    bar.hidden = !channeling
    bar.classList.toggle('lighting', p.light > 0)
    if (p.light > 0) {
      bar.style.setProperty('--fit', Math.round((p.light / LIGHT_TICKS) * 100) + '%')
      $('fitLabel').textContent = 'LIGHTING'
    } else if (p.fit > 0) {
      bar.style.setProperty('--fit', Math.round((p.fit / FIT_TICKS) * 100) + '%')
      $('fitLabel').textContent = 'FITTING'
    }
  }

  function updateShardCompass(p: Person) {
    const comp = $('shardCompass')
    const sr = round.shard
    if (!sr || round.phase !== 'playing' || p.raised || mapOpen) {
      comp.hidden = true
      return
    }
    comp.classList.remove('ground', 'center', 'ballroom')
    // Whole mirror (3/3): guide gently toward the Ballroom (or nearest stair if downstairs)!
    if (p.hasCenter && p.fitted >= SHARD_SLOTS && p.carrying === 0) {
      const onUpper = p.y >= HEIGHT - 0.5
      const goal = onUpper
        ? BALLROOM_LIGHT
        : (Math.hypot(p.x - 21, p.z + 10) < Math.hypot(p.x, p.z - 3) ? { x: 21, z: -10 } : { x: 0, z: 3 })
      const dist = Math.hypot(goal.x - p.x, goal.z - p.z)
      if (onUpper && dist <= BALLROOM_LIGHT.radius) { comp.hidden = true; return }
      const bearing = Math.atan2(goal.x - p.x, p.z - goal.z) - yaw
      comp.hidden = false
      comp.classList.add('ballroom')
      comp.style.transform = 'rotate(' + Math.round(bearing * 180 / Math.PI) + 'deg)'
      return
    }
    if (p.carrying > 0) { comp.hidden = true; return }

    // Empty frame: point ONLY to starter centers. Equipped: point ONLY to outer shards & floor drops.
    const wantKind = p.hasCenter ? 'outer' : 'center'
    let best: { x: number, y: number, z: number, ground: boolean } | null = null
    let bestDist = Infinity
    for (const s of sr.shards) {
      if (s.state === 'carried' || s.kind !== wantKind) continue
      const d = Math.hypot(s.x - p.x, s.z - p.z) + Math.abs(s.y - p.y) * 4
      if (d < bestDist) { bestDist = d; best = { x: s.x, y: s.y, z: s.z, ground: s.state === 'dropped' } }
    }
    if (!best || bestDist < 2.1) { comp.hidden = true; return }
    const bearing = Math.atan2(best.x - p.x, p.z - best.z) - yaw
    const diff = Math.atan2(Math.sin(bearing), Math.cos(bearing))
    if (wantKind === 'center' && Math.abs(diff) < 0.55) { comp.hidden = true; return }
    comp.hidden = false
    if (wantKind === 'center') comp.classList.add('center')
    else if (best.ground) comp.classList.add('ground')
    comp.style.transform = 'rotate(' + Math.round(bearing * 180 / Math.PI) + 'deg)'
  }

 function roundUI(p:Person,now:number,dt:number,aimed:boolean){
  const shard=isShardMode()
  const playing=round.phase==='playing',ended=round.phase==='results',paused=round.phase==='paused'
  const counting=round.phase==='countdown',inLobby=round.phase==='lobby'
  const time=Math.ceil(round.left/HZ)
  const clock=$('roundClock'),meter=$('fadeDial'),prompt=$('prompt')
  const seconds=Math.ceil(p.fade/HZ)
  clock.hidden=ended||touring()||inLobby||counting||!!link?.isWaiting
  const modeTitle=shard?'SHARD RACE ':'SOIRÉE '
  clock.textContent=paused?modeTitle+round.number+'   ·   PAUSED   ·   '+formatClock(round.left):
   playing?modeTitle+round.number+'   ·   '+formatClock(round.left):'Waiting for a guest'
    if (shard) {
      meter.hidden = true
      holder.classList.remove('fading')
      updateMirrorHud(p)
      updateShardCompass(p)
      const sr = round.shard!
      const h = shardHint(p, sr.shards)
      const playingNow = playing && inPlayableRound()
      const show = playingNow && !mapOpen && !keys.has('Tab')
      if (playingNow) guide.begin(round.number)
      const tips = show && view ? guide.update(p, {
        dt, hint: h, danger, toggle: opts.toggle, locked: document.pointerLockElement === canvas,
        wallBreaks: sr.damageRule === 'wall-breaks-fitted',
        rival: guide.needsRival && p.hasCenter && (aimed || agents.some(a => {
          if (a.id === me || !a.hasCenter || a.immune || !view!.tags.get(a.id)?.visible) return false
          const point = view!.screen(a, 1.29)
          return point && point.x >= 0 && point.x <= view!.width && point.y >= 0 &&
            point.y <= view!.height && visible(p, a)
        })),
        mirror: guide.needsMirror && p.hasCenter && view.mirrors.some(m => m.visible &&
          Math.abs(m.position.y - 1.85 - p.y) < 1 && Math.hypot(m.position.x - p.x, m.position.z - p.z) < 5)
      }) : null
      $('raceGoal').hidden = !tips?.objective
      const hintText = tips?.prompt || (
        h === 'pickup_center' || h === 'pickup_outer' ? 'E · Pick up'
          : h === 'need_center' ? 'Find the glowing starter glass first'
          : h === 'fit_center' || h === 'fit_outer' ? 'Hold E · Fit'
          : h === 'light_ballroom' ? 'Hold E · Light'
          : h === 'stop_to_fit' || h === 'stop_to_light' ? 'Stop · Hold E'
          : h === 'go_ballroom' ? 'Upstairs · Ballroom' : '')
      if (prompt.textContent !== forHands(hintText)) prompt.textContent = forHands(hintText)
      prompt.hidden = !show || !hintText || p.raised || danger
      const instruction = !show || danger ? ''
        : p.light > 0 || p.fit > 0 ? 'Hold E  ·  Move to cancel'
        : p.raised ? 'Hold steady  ·  Move to cancel' : tips?.line || ''
      const line = $('instruction')
      if (line.textContent !== forHands(instruction)) line.textContent = forHands(instruction)
      const warning = danger && canBluff(p) ? 'In their mirror  ·  Move, or Q to leave a double'
        : tips?.warning || (danger ? 'In their mirror  ·  Move!' :
        p.immune ? 'Protected  ·  ' + Math.ceil(p.immune / HZ) + 's' : '')
      if ($('warning').textContent !== forHands(warning)) $('warning').textContent = forHands(warning)
    } else {
      $('mirrorHud').hidden = true
      $('crest').hidden = false
      $('fitBar').hidden = true
      $('shardCompass').hidden = true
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
  meter.hidden=!(playing||paused)||!!link?.isWaiting
  meter.style.setProperty('--life',(360*Math.min(1,p.fade/FADE))+'deg')
  $('charge').textContent=seconds+'s'
  const urgent=playing&&!paused&&!link?.house?.holdSeconds&&!p.safe&&seconds<=8
  holder.classList.toggle('fading',urgent)
  meter.classList.toggle('bonus',p.fade>FADE)
  const action=interaction(p)
  const hints:Record<string,string>={
   stand:'E   Stand up',sit:'E   Take a seat',bed:p.lift?'J   Bounce':'J + Move   Jump onto bed',
   bath:p.cool?'Sanctuary ready in '+Math.ceil(p.cool/HZ)+'s':'E   Take sanctuary  ·  8s'
  }
  const bit=1<<(action?.index||0)
  const text=p.safe?'Safe  ·  '+Math.ceil(p.safe/HZ)+'s':
   action?.kind==='draw'?(round.open&bit?'E   Close drawer':round.looted&bit?'E   Open empty drawer':'E   Search drawer'):
   action?hints[action.kind]:''
  const intro=playing&&round.left>DURATION-6*HZ&&!(now<portraitTimer&&message)
  prompt.textContent=urgent?'Fading in '+seconds+'s  ·  Catch a guest'+(text?'   /   '+text:''):
   text||(intro?'Most points wins   ·   Direct +1   ·   Mirror +3   ·   Catch within 30s':'')
  prompt.hidden=!playing||!prompt.textContent||p.raised||mapOpen||!!link?.house?.holdSeconds||!!link?.isWaiting
  }
  if(link)return
  holder.classList.toggle('ended',ended)
  $('results').hidden=!ended
  $('soloNext').hidden=false
  $('privateResultFooter').hidden=true
  if(!ended){resultsKey='';return}
  $('nextBar').style.setProperty('--next',Math.max(0,Math.min(100,100*round.left/INTERMISSION))+'%')
  const key=String(round.number)
  if(resultsKey!==key){
   resultsKey=key;reset();release();if(round.shard?.endReason!=='complete'||round.shard.draw)sound.play('result')
   const {heading,victorText,subText}=buildResultsSummary(round.board)
   renderBoard(round.board,heading,victorText,subText)
  }
  $('nextRound').textContent='Next round in '+time+'s'
 }
  function map(p: Person) {
    const c = $<HTMLCanvasElement>('fp').getContext('2d')!, floor = p.y >= HEIGHT - .01 ? HEIGHT : 0
    c.setTransform(17, 0, 0, 17, 420, 367.5); c.fillStyle = '#092126'; c.fillRect(-25, -22, 50, 44)
    const id = roomId(p.x, p.y, p.z)
    c.fillStyle = '#1c4848'; c.fillRect(id % 3 * 16 - 24, Math.floor(id % 9 / 3) * 14 - 21, 16, 14)
    for (const b of [...pieces, ...fittings, ...walls]) if (b.y === floor) {
      c.fillStyle = 'kind' in b ? '#4b4c48' : '#d8b988'; c.fillRect(b.x - b.w / 2, b.z - b.d / 2, b.w, b.d)
    }
    c.fillStyle = '#7af4df'
    for (const m of mirrors) if (m.y === floor) {
      const w = m.nx ? .35 : m.w, d = m.nz ? .35 : m.w; c.fillRect(m.x - w / 2, m.z - d / 2, w, d)
    }
    c.fillStyle = '#cb8c42'
    for (const a of stairs) for (let z = a.top; z < a.foot; z += .57) c.fillRect(a.x - a.w / 2, z, a.w, .26)
    if (isShardMode() && round.shard) {
      // Ballroom skylight zone on Upper Floor.
      if (floor >= HEIGHT - 0.5) {
        c.strokeStyle = '#ffe28a'; c.lineWidth = .24
        c.beginPath(); c.arc(BALLROOM_LIGHT.x, BALLROOM_LIGHT.z, BALLROOM_LIGHT.radius, 0, Math.PI * 2); c.stroke()
        c.fillStyle = '#ffe58833'; c.fill()
      }
      // Show outer pedestals (and starter center pedestals ONLY if local guest still has empty frame).
      for (const ped of PEDESTALS) {
        if (Math.abs(ped.y - floor) > 0.5) continue
        if (ped.phase === 2 && !round.shard.upstairsOpen) continue
        c.strokeStyle = '#9d7d4a'; c.lineWidth = .14
        c.beginPath(); c.moveTo(ped.x, ped.z - .52); c.lineTo(ped.x + .52, ped.z); c.lineTo(ped.x, ped.z + .52); c.lineTo(ped.x - .52, ped.z); c.closePath(); c.stroke()
      }
      if (!p.hasCenter && floor < 0.5) {
        for (const cp of CENTER_PEDESTALS) {
          c.strokeStyle = '#ffdf8a'; c.lineWidth = .14
          c.beginPath(); c.arc(cp.x, cp.z, .45, 0, Math.PI * 2); c.stroke()
        }
      }
      // Never broadcast enemy positions through walls — show available glass only!
      for (const s of round.shard.shards) {
        if (s.state === 'carried' || Math.abs(s.y - floor) > 0.5) continue
        if (s.kind === 'center' && p.hasCenter) continue
        if (s.state === 'pedestal') {
          c.fillStyle = s.kind === 'center' ? '#ffdf88' : '#9cfef0'
          c.beginPath(); c.moveTo(s.x, s.z - .68); c.lineTo(s.x + .68, s.z); c.lineTo(s.x, s.z + .68); c.lineTo(s.x - .68, s.z); c.closePath(); c.fill()
        } else {
          c.strokeStyle = '#ffe084'; c.lineWidth = .22
          c.beginPath(); c.arc(s.x, s.z, .65, 0, Math.PI * 2); c.stroke()
          c.fillStyle = '#fff5cc'; c.beginPath(); c.arc(s.x, s.z, .26, 0, Math.PI * 2); c.fill()
        }
      }
      $('fpLegend').innerHTML = '◆ You &nbsp; · &nbsp; ◇ Glass &nbsp; · &nbsp; ◎ Dropped glass &nbsp; · &nbsp; ○ Ballroom &nbsp; · &nbsp; M close'
    } else if (!touring()) {
      c.fillStyle = '#ffd977'
      for (const [idx, d] of drawers.entries()) {
        if (d.y !== floor || (round.looted & (1 << idx))) continue
        c.beginPath(); c.arc(d.x, d.z, .42, 0, Math.PI * 2); c.fill()
      }
      if (tubPiece && tubPiece.y === floor) {
        c.strokeStyle = '#88f6ea'; c.lineWidth = .22
        c.beginPath(); c.arc(tubPiece.x, tubPiece.z, .92, 0, Math.PI * 2); c.stroke()
      }
      $('fpLegend').innerHTML = '◆ You &nbsp; · &nbsp; Turquoise mirrors &nbsp; · &nbsp; Gold stairs &amp; watches &nbsp; · &nbsp; M to close'
    }
    c.fillStyle = '#fff0cf'; c.textAlign = 'center'; c.font = '700 1.1px "Alegreya Sans"'
    for (let i = 0; i < 9; i++) c.fillText(rooms[i + (floor ? 9 : 0)], i % 3 * 16 - 16, Math.floor(i / 3) * 14 - 17)
    c.save(); c.translate(p.x, p.z); c.rotate(yaw); c.fillStyle = '#fff4aa'; c.beginPath(); c.moveTo(0, -1.08); c.lineTo(.62, .75); c.lineTo(0, .43); c.lineTo(-.62, .75); c.fill(); c.restore()
    $('fpTitle').textContent = floor ? 'Upper floor  ·  Ballroom South' : 'Ground floor'
  }

 function frame(now:number){
  if(!active||!view)return
  const dt=Math.max(.001,Math.min((now-tLast)/1000,.18));tLast=now
  controls.poll(dt)
  if((panel.open||isHostPaused())&&!link){
   musicDirector.update(sound,{active:true,paused:true,lobby:false,shardRace:isShardMode(),ballroomLighting:false,roundEnded:round.phase==="results",alone:agents.length<=1,hasTargetInView:false,raised:false,locking:false,danger:false,caughtThisTick:false,roomName:$('place').textContent||'',nowMs:now})
   requestAnimationFrame(frame);return
  }
  if(link&&link.status!==netStatus){
   netStatus=link.status
   if(netStatus==='closed'){
    const err=link.error,field=link.errorField,code=pendingInviteCode||link.code
    if(field==='name'||field==='code'||field==='expired'){
     if(field==='expired')clearSavedSession()
     quit(false)
     party(field==='code'?'':code,err,field)
     return
    }
    modal('error','House unavailable','<p id="problem"></p>'+button('quit','Back to title'))
    $('problem').textContent=err
    return
   }
   if(netStatus==='live'){
    const meNow=link.players.find(a=>a.id===link!.me)
    if(meNow)yaw=meNow.yaw
    if(!netReady){
     history.replaceState(null,'',location.pathname+'?manor='+link.code)
     netReady=true
    }
   }else{
    $('arrival').hidden=false
    $('arrival').textContent=netStatus==='connecting'?'Joining the house…':'Reconnecting…'
    arrival=true
   }
  }
  if(inPlayableRound()){
   yaw+=dt*(Number(keys.has('ArrowRight'))-Number(keys.has('ArrowLeft')))*(pos?.raised?1.26:2.22)
  }
  bank+=dt*HZ;while(bank>=1){tick();bank--}
  if(link&&link.status==='live'){
   if(arrival){$('arrival').hidden=true;arrival=false;started=performance.now()}
   syncHouseOverlays()
  }
  const p=pos
  if(p&&(!link||link.status==='live')){
   if(arrival){$('arrival').hidden=true;arrival=false;started=performance.now()}
      const shard = isShardMode()
      const seen = drama.people(agents, round)
      drama.frame(p, agents, round, view, dt, round.phase === 'playing' && !link?.house?.holdSeconds, opts.reduced)
      const aim = view.draw(
        p, seen, yaw, dt,
        keys.has('ShiftLeft') || keys.has('ShiftRight'),
        opts.reduced, round.open, round.looted, round.phase === 'playing',
        shard, round.shard?.shards ?? [], round.shard?.apertureGrowth ?? false,
        round.shard?.upstairsOpen ?? false
      )
      const id = roomId(p.x, p.y, p.z), onStairs = p.y > .001 && p.y < HEIGHT - .01
      const place = onStairs ? (p.x > 15 ? 'Service Stair' : 'Grand Stair') : rooms[id]
      const lock = document.pointerLockElement === canvas
      roundUI(p, now, dt, !!aim)
      renderFeed(now)
      const bots = agents.filter(a => a.bot).length
      const rank = touring() ? 0 : standings(agents, round.mode).findIndex(a => a.id === me) + 1
      const label = [place, round.phase, round.mode, bots, agents.length, p.score, p.hasCenter, p.fitted, p.carrying > 0, p.fit > 0, p.light > 0, rank, danger, p.immune > 0, Math.ceil(p.immune / HZ), p.raised, lock, now - started < 9000, now < portraitTimer ? message : '', !!link, opts.toggle].join('/')
      if (label !== stamp) {
        stamp = label
        $('storey').textContent = onStairs ? 'Between floors' : id >= 9 ? 'Upper floor' : 'Ground floor'
        const placeEl = $('place')
        if (place !== lastRoomShown) {
          lastRoomShown = place; placeEl.textContent = place
          placeEl.classList.remove('arrive'); void placeEl.offsetWidth; placeEl.classList.add('arrive')
        }
        $('crowd').textContent = link
          ? 'House ' + link.code + '  ·  ' + (agents.length - bots) + ' online' + (bots ? ' + ' + bots + ' bots' : '')
          : agents.length === 1 ? 'Free exploration' : 'You + ' + (agents.length - 1) + ' bots'
        if (shard) {
          if (!p.hasCenter) {
            $('portraitCount').textContent = ''
          } else if (p.fitted >= SHARD_SLOTS) {
            $('portraitCount').textContent = '3 / ' + SHARD_SLOTS + '  ·  Ballroom'
          } else {
            $('portraitCount').textContent = p.fitted + ' / ' + SHARD_SLOTS + (p.carrying > 0 ? '  +1' : '')
          }
        } else {
          $('portraitCount').textContent = touring() ? 'Bellweather Manor' : p.score + (p.score === 1 ? ' point' : ' points')
        }
        const rp = $('rankPill'), cr = $('crest')
        const lead = shard ? (rank === 1 && p.fitted > 0) : (rank === 1 && p.score > 0 && !touring())
        rp.textContent = touring() || !rank ? '' : (rank === 1 ? '1st' : rank === 2 ? '2nd' : rank === 3 ? '3rd' : rank + 'th') + ' / ' + agents.length
        rp.classList.toggle('lead', lead); cr.classList.toggle('lead', lead)
        $('notices').textContent = now < portraitTimer ? message : ''
        holder.classList.toggle('danger', danger)
        if (!shard) {
          $('warning').textContent = danger ? 'In their mirror  ·  Move!' : p.immune ? 'Protected  ·  ' + Math.ceil(p.immune / HZ) + 's' : ''
          $('instruction').textContent = p.raised ? 'Hold steady  ·  Move to cancel' : now - started < 9000 ?
            'WASD  Move     Shift  Run     ' + (lock ? 'Mouse' : 'Right drag') + '  Look     ' + (agents.length > 1 ? 'Space  Frame     E  Use     J  Jump     ' : ' E  Use    J  Jump    [  ]  Visit rooms     ') + 'M  Map     P  Menu' :
            (lock ? '' : 'Right drag  Look     ') + (agents.length > 1 ? 'E  Use     J  Jump     Stand still + ' + (opts.toggle ? 'tap' : 'hold') + ' Space     Tab  Scores     ' : ' E  Use    J  Jump    [  ]  Visit rooms     ') + 'M  Map     P  Menu'
        }
      }
      const other = seen.find(v => v.id === aim?.target), mark = $('mark')
      const focus = other && aim ? view.focus(p, other, aim.via) : null
      mark.hidden = !focus || overlayBlocking(); $('bead').hidden = !!focus || overlayBlocking()
      mark.classList.toggle('mirror', !!aim && aim.via >= 0)
      if (focus && other && aim) {
        mark.style.transform = 'translate(' + Math.round(focus.x) + 'px,' + Math.round(focus.y) + 'px)'
        if (shard) {
          const wallBreak = aim.via >= 0 && round.shard?.damageRule === 'wall-breaks-fitted' && !other.carrying && other.fitted > 0
          const tag = other.light > 0 ? ' · Stop them'
            : other.carrying > 0 ? ' · Knock loose'
              : wallBreak ? ' · Break a piece'
                : aim.via >= 0 ? ' · Wall mirror' : ''
          $('aimlabel').textContent = other.name + tag
        } else {
          $('aimlabel').textContent = other.name + (aim.via >= 0 ? ' · Mirror +3' : '')
        }
        $('ret').style.setProperty('--lock', p.lock / HOLD * 360 + 'deg')
      }
      musicDirector.update(sound, {
        active: true,
        paused: round.phase==='paused'||(panel.open && !link),
        lobby: round.phase==='lobby'||round.phase==='countdown'||round.phase==='waiting',
        alone: agents.length <= 1,
        hasTargetInView: !!focus,
        raised: p.raised,
        locking: p.lock > 0,
        danger,
        caughtThisTick: caughtThisFrame,
        roomName: place,
        nowMs: now,
        shardRace: shard,
        ballroomLighting: shard && p.light > 0,
        roundEnded: round.phase === 'results',
      })
      caughtThisFrame = false
      $('ranking').hidden = !keys.has('Tab')||!inPlayableRound()
      setWinnerPlate(link ? link.house?.lastWinner || '' : localWinner)
      if (keys.has('Tab')) {
        const board = standings(agents, round.mode)
        $('ranking').textContent = shard
          ? 'Pieces fitted  ·  ♙ bot\n' + board.map((a, i) => (i + 1) + '.  ' + a.name + (a.bot ? ' ♙' : '') + (a.id === me ? ' ◆' : '') + '    ' + (a.hasCenter ? a.fitted + '/' + SHARD_SLOTS : '–')).join('\n')
          : 'Points  ·  ♙ bot\n' + board.map((a, i) => (i + 1) + '.  ' + a.name + (a.bot ? ' ♙' : '') + (a.id === me ? ' ◆' : '') + '    ' + a.score).join('\n')
      }
      if (mapOpen) map(p)
    } else if(link&&link.status==='live'){
   musicDirector.update(sound,{
    active:true,
    paused:round.phase==='paused',
    lobby:round.phase!=='results',shardRace:isShardMode(),roundEnded:round.phase==='results',
    alone:true,
    hasTargetInView:false,
    raised:false,
    locking:false,
    danger:false,
    caughtThisTick:false,
    roomName:'',
    nowMs:now,
   })
  }
  requestAnimationFrame(frame)
 }

  Object.defineProperty(window, 'manorState', {
    value: () => ({
      active, mode: panelMode, gameMode: round.mode,house:link?.house,link:link?.link,isHost:link?.isHost,isWaiting:link?.isWaiting,canStart:link?.canStart,
      looks:agents.map(a=>[a.id,a.look,a.score]),firstPerson:view?.firstPerson,
      round: { ...round, shard: round.shard ? { ...round.shard, shards: round.shard.shards.map(s => ({ ...s })) } : undefined },
      seats: agents.map(a => a.seat),
      me, place: $('place').textContent, people: agents.length, status: link?.status, code: link?.code,
      frames: view?.frames, draws: view?.gl.info.render.calls, tris: view?.gl.info.render.triangles,
      arm: view?.arm, mirrors: view?.mirrors.filter(m => m.visible).length, yaw,
      p: pos ? { ...pos } : null,
      agents: agents.map(a => ({ id: a.id, name: a.name, x: a.x, y: a.y, z: a.z, yaw: a.yaw, hasCenter: a.hasCenter, fitted: a.fitted, carrying: a.carrying, fit: a.fit, light: a.light, raised: a.raised, immune: a.immune, bot: a.bot })),
    })
  })

  Object.defineProperty(window, 'shardDev', {
    value: {
      get damageRule() { return round.shard?.damageRule ?? shardDamageRule },
      get apertureGrowth() { return round.shard?.apertureGrowth ?? shardApertureGrowth },
      get upstairsEnabled() { return round.shard?.upstairsEnabled ?? shardUpstairsEnabled },
      telemetry: () => ({ ...telemetry }),
      setDamageRule(rule: DamageRule) {
        shardDamageRule = rule === 'loose-only' ? 'loose-only' : 'wall-breaks-fitted'
        if (round.shard) round.shard.damageRule = shardDamageRule
      },
      setApertureGrowth(on: boolean) {
        shardApertureGrowth = !!on
        if (round.shard) round.shard.apertureGrowth = shardApertureGrowth
      },
      setUpstairsEnabled(on: boolean) {
        shardUpstairsEnabled = !!on
        if (round.shard) round.shard.upstairsEnabled = shardUpstairsEnabled
      },
      startShardRace(count = 4, rule?: DamageRule) {
        if (rule) shardDamageRule = rule
        if (active) quit()
        start(count,'','',false,'','shard-race')
      },
      setCameraYaw(rad: number) { yaw = rad },
    }
  })
}
