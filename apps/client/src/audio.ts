import type {Cue} from '../../../production/contracts'
import {random} from './materials'
import {MusicEngine,type DuckKind,type MusicMood} from './music'

// Synthesized Foley + Layer 1 Adaptive Music (5 synced stems, independent buses).
export class Sound{
 private ctx?:AudioContext
 private master?:GainNode
 private sfx?:GainNode
 private ambienceBus?:GainNode
 private noise?:AudioBuffer
 private hold?:GainNode
 private carrier?:AudioBufferSourceNode
 private filter?:BiquadFilterNode
 private room?:ConvolverNode
 private airFilter?:BiquadFilterNode
 private airGain?:GainNode
 private airShimmer?:BiquadFilterNode
 private airShimmerGain?:GainNode
 private music=new MusicEngine()
 private variation=0
 private lastDropAt=0
 gain=.64
 musicGain=.7
 ambienceGain=.7
 muted=false
 wake(){
  if(!window.AudioContext)return
  if(this.ctx){if(this.ctx.state==='suspended')void this.ctx.resume();return}
  const c=this.ctx=new AudioContext({latencyHint:'interactive'}),r=random(81263)
  const g=this.master=c.createGain(),lim=c.createDynamicsCompressor()
  lim.threshold.value=-10;lim.knee.value=6;lim.ratio.value=6;lim.release.value=.09;lim.attack.value=.003
  g.connect(lim).connect(c.destination)
  this.sfx=c.createGain();this.sfx.connect(g)
  this.ambienceBus=c.createGain();this.ambienceBus.connect(g)
  this.music.attach(c,g)
  this.level()
  this.noise=c.createBuffer(1,c.sampleRate*2,c.sampleRate)
  const data=this.noise.getChannelData(0)
  for(let i=0;i<data.length;i++)data[i]=r()*2-1
  const ir=c.createBuffer(2,Math.floor(c.sampleRate*.55),c.sampleRate)
  for(let j=0;j<2;j++){
   const d=ir.getChannelData(j)
   for(let i=c.sampleRate*.02|0;i<d.length;i++)d[i]=(r()*2-1)*Math.pow(1-i/d.length,5)
  }
  const wet=c.createGain();wet.gain.value=.22
  this.room=c.createConvolver();this.room.buffer=ir;this.room.connect(wet).connect(this.sfx)
  // Layer 2: living room-acoustic bed routed through ambienceBus, shaped per room mood.
  const air=c.createBufferSource(),lp=c.createBiquadFilter(),room=c.createGain()
  air.buffer=this.noise;air.loop=true;lp.type='lowpass';lp.frequency.value=270;lp.Q.value=.7;room.gain.value=.052
  air.connect(lp).connect(room).connect(this.ambienceBus);air.start()
  this.airFilter=lp;this.airGain=room
  const shimmer=c.createBufferSource(),bp=c.createBiquadFilter(),sg=c.createGain()
  shimmer.buffer=this.noise;shimmer.loop=true;bp.type='bandpass';bp.frequency.value=1100;bp.Q.value=2.4;sg.gain.value=.006
  shimmer.connect(bp).connect(sg).connect(this.ambienceBus);shimmer.start()
  this.airShimmer=bp;this.airShimmerGain=sg
 }
 setRoomTone(roomName:string){
  const c=this.ctx
  if(!c||!this.airFilter||!this.airGain||!this.airShimmer||!this.airShimmerGain)return
  const t=c.currentTime,n=roomName.toLowerCase()
  // Shape the room air & upper shimmer by architecture (glass conservatory, tiled bath, hearth salons, grand halls).
  let lowFreq=260,lowGain=.050,hiFreq=980,hiGain=.005
  if(n.includes('conservatory')||n.includes('veranda')||n.includes('observatory')){
   lowFreq=420;lowGain=.056;hiFreq=1950;hiGain=.013
  }else if(n.includes('bath')){
   lowFreq=340;lowGain=.054;hiFreq=1480;hiGain=.015
  }else if(n.includes('drawing')||n.includes('parlour')||n.includes('library')||n.includes('dining')||n.includes('study')){
   lowFreq=215;lowGain=.058;hiFreq=720;hiGain=.008
  }else if(n.includes('stair')||n.includes('hall')||n.includes('gallery')||n.includes('ballroom')){
   lowFreq=310;lowGain=.048;hiFreq=1240;hiGain=.009
  }
  this.airFilter.frequency.setTargetAtTime(lowFreq,t,.35)
  this.airGain.gain.setTargetAtTime(lowGain,t,.35)
  this.airShimmer.frequency.setTargetAtTime(hiFreq,t,.35)
  this.airShimmerGain.gain.setTargetAtTime(hiGain,t,.35)
 }
 playMirrorCatch(pos=10){
  this.play('catch',pos,false)
  if(!this.ctx||this.muted||document.hidden)return
  const v=this.voice.bind(this),p=(pos-10)*.054
  // Luminous silver-glass triad shimmer for +3 wall-mirror catches.
  v(1175,.075,.52,.015,false,p,.004,1182)
  v(1760,.065,.62,.045,false,p,.006,1770)
  v(2349,.055,.74,.08,false,p,.008,2360)
  v(3520,.032,.55,.11,false,p,.01,3535)
 }
 playFoley(kind:'jump'|'land'|'bounce'|'tick'){
  if(!this.ctx||this.muted||document.hidden)return
  const v=this.voice.bind(this)
  if(kind==='jump'){v(340,.065,.11,0,true,0,.008,760,1.4);v(145,.045,.09,0,false,0,.004,225)}
  else if(kind==='land'){v(120,.075,.09,0,false,0,.003,64);v(520,.065,.08,0,true,0,.004,260,1.2)}
  else if(kind==='bounce'){v(110,.11,.19,0,false,0,.005,215);v(280,.07,.16,.02,true,0,.01,620,1.6)}
  else if(kind==='tick'){v(1680,.038,.045,0,false,0,.002,1520);v(92,.06,.11,0,false,0,.004,58)}
 }
 playShard(kind:'pickup'|'fit_start'|'fit_done'|'fit_final'|'center_awake'|'upstairs'|'light_start'|'drop'|'break'|'return',pan=0,scale=1){
  if(!this.ctx||this.muted||document.hidden||scale<=.04)return
  const p=Math.max(-1,Math.min(1,pan)),s=Math.max(.08,Math.min(1,scale))
  const v=this.voice.bind(this)
  const now=this.ctx.currentTime
  if(kind==='drop'){
   // Throttle nearby simultaneous drops so they never drown out your own catch or break.
   if(now-this.lastDropAt<.09&&s<.85)return
   this.lastDropAt=now
   v(2350,.11*s,.09,0,false,p,.001,1820)
   v(3200,.14*s,.07,0,true,p,.002,1600,2.2)
   v(1920,.075*s,.085,.072,false,p,.001,1640)
   v(2650,.07*s,.06,.135,true,p,.002,1450,2.4)
   return
  }
  if(kind==='pickup'){
   v(2480,.085*s,.075,0,false,p,.001,2920)
   v(1240,.065*s,.12,.015,false,p,.003,1660)
   v(3800,.06*s,.05,0,true,p,.002,2900,3.2)
  }else if(kind==='fit_start'){
   v(920,.05*s,.075,0,false,p,.004,780)
   v(1750,.065*s,.065,0,true,p,.005,1120,2.8)
  }else if(kind==='center_awake'){
   // Luminous awakening bloom when your starter mirror comes alive!
   v(3200,.11*s,.05,0,true,p,.001,2400,3.8)
   v(587.3,.09*s,.48,.01,false,p,.004,589)
   v(880,.095*s,.58,.035,false,p,.005,884)
   v(1174.7,.085*s,.68,.065,false,p,.006,1180)
   v(1760,.045*s,.72,.10,false,p,.008,1768)
  }else if(kind==='upstairs'){
   // Warm distant chandelier swell when the upstairs lights come on!
   v(440,.075*s,.72,0,false,0,.025,442)
   v(659.3,.075*s,.78,.08,false,0,.025,662)
   v(880,.08*s,.88,.16,false,0,.025,885)
   v(1318.5,.06*s,.95,.24,false,0,.025,1324)
   v(2600,.04*s,.35,.10,true,0,.04,3400,2.6)
  }else if(kind==='light_start'){
   // House-wide golden Ballroom bell cue when someone begins lighting a whole mirror!
   v(523.3,.10*s,.85,0,false,0,.008,525)
   v(1046.5,.09*s,.95,.03,false,0,.01,1052)
   v(1568,.07*s,1.05,.07,false,0,.012,1576)
   v(2093,.045*s,.95,.11,false,0,.015,2102)
  }else if(kind==='fit_done'){
   v(3400,.12*s,.055,0,true,p,.001,2600,3.6)
   v(1318,.10*s,.32,.012,false,p,.002,1322)
   v(1976,.075*s,.40,.028,false,p,.003,1982)
   v(2637,.045*s,.44,.045,false,p,.004,2644)
  }else if(kind==='fit_final'){
   this.music.duck('catch',true)
   v(3600,.14*s,.06,0,true,p,.001,2800,3.8)
   v(880,.10*s,.95,.01,false,p,.003,882)
   v(1318,.095*s,1.05,.04,false,p,.004,1322)
   v(1760,.085*s,1.15,.08,false,p,.005,1766)
   v(2637,.06*s,1.25,.12,false,p,.008,2646)
  }else if(kind==='break'){
   v(4100,.22*s,.12,0,true,p,.001,1150,1.6)
   v(2520,.14*s,.14,0,false,p,.001,1480)
   v(2280,.11*s,.13,.025,false,p,.001,1190)
   v(1580,.085*s,.11,.085,false,p,.002,1260)
  }else if(kind==='return'){
   v(1568,.045*s,.26,0,false,p,.008,1860)
   v(2349,.03*s,.30,.04,false,p,.01,2480)
  }
 }
 level(){
  const hidden=document.hidden
  this.music.setMuted(this.muted)
  this.music.setHidden(hidden)
  this.music.setVolume(this.musicGain)
  if(this.master&&this.ctx){
   const t=this.ctx.currentTime
   this.master.gain.setTargetAtTime(this.muted||hidden?0:1,t,.012)
   this.sfx?.gain.setTargetAtTime(this.gain,t,.012)
   this.ambienceBus?.gain.setTargetAtTime(this.ambienceGain,t,.02)
  }
 }
 setMusicMood(mood:MusicMood){this.music.setMood(mood)}
 duckMusic(kind:DuckKind,active:boolean){this.music.duck(kind,active)}
 status(){
  return {
   effects:+this.gain.toFixed(2),
   ambience:+this.ambienceGain.toFixed(2),
   muted:this.muted,
   music:this.music.status(),
  }
 }
 private voice(freq:number,vol:number,duration:number,delay=0,noise=false,pan=0,attack=.002,end=freq,quality=.75){
  const c=this.ctx!
  const t=c.currentTime+delay
  const gain=c.createGain(),p=c.createStereoPanner()
  p.pan.value=pan
  let sound:AudioBufferSourceNode|OscillatorNode
  if(noise){
   const a=c.createBufferSource(),f=c.createBiquadFilter()
   a.buffer=this.noise!;f.type='bandpass';f.Q.value=quality
   f.frequency.setValueAtTime(freq,t);f.frequency.exponentialRampToValueAtTime(end,t+duration)
   a.connect(f).connect(gain);a.start(t,Math.random()*.7);sound=a
  }else{
   const a=c.createOscillator()
   a.frequency.setValueAtTime(freq,t);a.frequency.exponentialRampToValueAtTime(end,t+duration)
   a.connect(gain);a.start(t);sound=a
  }
  gain.gain.setValueAtTime(.0001,t);gain.gain.exponentialRampToValueAtTime(vol,t+attack)
  gain.gain.exponentialRampToValueAtTime(.0001,t+duration)
  gain.connect(p);p.connect(this.sfx!);p.connect(this.room!)
  sound.stop(t+duration+.01)
 }
 stop(){
  this.music.duck('hold',false)
  const c=this.ctx
  if(!c||!this.hold)return
  this.hold.gain.setTargetAtTime(0,c.currentTime,.008);this.carrier?.stop(c.currentTime+.04);this.hold=undefined
 }
 play(name:Cue['name'],pos=10,velvet=false){
  if(!this.ctx||this.muted||document.hidden)return
  const v=this.voice.bind(this),p=(pos-10)*.054
  const q=1+Math.sin(++this.variation*2.4)*.055
  switch(name){
   case 'ui':v(1430*q,.04,.079);v(3850,.08,.072,0,true);break
   case 'ready':v(475,.078,.25);v(1230,.055,.39,.04);v(2400,.08,.13,.03,true);break
   case 'step':v(velvet?114:163,.085,.14,0,false,p,.006,69);v(velvet?460:1120*q,.125,.125,.01,true,p);v(440,.08,.14,.04,true,p);break
   case 'raise':v(3200,.124,.14,0,true,p);v(1380*q,.038,.13,.006,false,p);v(630,.11,.17,.01,true,p,.03,2450);break
   case 'drop':v(840,.15,.19,0,true,p);v(310,.066,.1,0,false,p,.002,155);break
   case 'acquire':v(1920,.047,.19);v(533,.069,.19);break
   case 'warn':this.music.duck('warn',true);v(780,.37,.26,0,true,0,.064,3600);v(520,.12,.24,.01,false,0,.015,920);break
   case 'break':this.music.duck('hold',false);v(2390,.15,.18,0,true,0,.005,480);break
   case 'catch':
    this.music.duck('catch',true)
    v(182,.32,.27,0,false,p,.004,64);v(640,.35,.125,.003,true,p)
    v(4860,.34,.098,.01,true);v(1600,.1,.23,.012);v(2950,.053,.44,.019)
    v(2350,.22,.5,.067,true,0,.063,500);v(495,.18,.32,.085,true);break
   case 'trace':v(1830,.067,.52);v(2845,.03,.34,.009);break
   case 'mount':v(750,.19,.2,0,true);v(241,.14,.12,.024);v(1580,.072,.18,.027,true);break
   case 'time':case 'double':this.music.duck('time',true);v(260,.12,.28,0,false,0,.01,104);v(500,.19,.38,.04,true);break
   case 'result':v(260,.12,.28,0,false,0,.01,104);v(500,.19,.38,.04,true);break
  }
 }
 cue(cue:Cue){
  const c=this.ctx
  if(!c)return
  if(cue.name==='hold'){
   if(cue.mode==='end'){this.stop();return}
   this.music.duck('hold',true)
   if(!this.hold){
    this.carrier=c.createBufferSource();this.hold=c.createGain();this.filter=c.createBiquadFilter()
    this.carrier.buffer=this.noise!;this.carrier.loop=true;this.filter.type='bandpass';this.filter.Q.value=3.4
    this.hold.gain.value=0;this.carrier.connect(this.filter).connect(this.hold).connect(this.sfx!);this.carrier.start()
   }
   this.filter!.frequency.setTargetAtTime(750+1450*(cue.progress||0),c.currentTime,.018)
   this.hold.gain.setTargetAtTime(.075+.19*(cue.progress||0),c.currentTime,.018)
  }else if(cue.mode!=='end'){
   const [x,y]=cue.point||[10,0]
   this.play(cue.name,x,x>=8.5&&x<=11.5&&y>=9)
  }
 }
}

