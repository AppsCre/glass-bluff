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
 private fitGain?:GainNode
 private fitOsc1?:OscillatorNode
 private fitOsc2?:OscillatorNode
 private fitAir?:AudioBufferSourceNode
 private fitAirFilter?:BiquadFilterNode
 private fitAirGain?:GainNode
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
 playFoley(kind:'jump'|'land'|'bounce'|'tick'|'clink'|'rattle'|'hover'){
  if(!this.ctx||this.muted||document.hidden)return
  const v=this.voice.bind(this)
  if(kind==='jump'){v(340,.065,.11,0,true,0,.008,760,1.4);v(145,.045,.09,0,false,0,.004,225)}
  else if(kind==='land'){v(120,.075,.09,0,false,0,.003,64);v(520,.065,.08,0,true,0,.004,260,1.2)}
  else if(kind==='bounce'){v(110,.11,.19,0,false,0,.005,215);v(280,.07,.16,.02,true,0,.01,620,1.6)}
  else if(kind==='tick'){v(1680,.038,.045,0,false,0,.002,1520);v(92,.06,.11,0,false,0,.004,58)}
  // Porcelain: one dry china tap for a bump, a short nervous rattle for a hard landing.
  else if(kind==='clink'){v(2630,.028,.05,0,false,0,.001,2480);v(3950,.012,.035,.003,false,0,.001,3860)}
  else if(kind==='hover'){v(3150,.011,.022,0,false,0,.001,3020)}
  else if(kind==='rattle'){v(2240,.02,.04,0,false,0,.001,2150);v(2810,.016,.035,.05,false,0,.001,2700);v(2460,.012,.03,.095,false,0,.001,2390)}
 }
 playShard(kind:'pickup'|'fit_start'|'fit_cancel'|'fit_done'|'mirror_whole'|'fit_final'|'center_awake'|'upstairs'|'light_start'|'light_interrupt'|'drop'|'break'|'return',pan=0,scale=1){
  if(!this.ctx||this.muted||document.hidden||scale<=.04)return
  const p=Math.max(-1,Math.min(1,pan)),s=Math.max(.08,Math.min(1,scale))
  const v=this.voice.bind(this)
  const now=this.ctx.currentTime
  const seatClick=()=>{
   // Crisp dry glass-into-brass seat click with a short gentle music dip for room.
   this.music.duck('seat',true)
   v(3600,.20*s,.028,0,true,p,.001,2100,3.2,true)
   v(1480,.11*s,.022,.002,false,p,.001,980,.75,true)
   v(220,.09*s,.035,0,false,p,.001,130,.75,true)
  }
  if(kind==='drop'){
   // Loose carried shard knocked free -> soft slip, then clean resonant glass-on-floor clink & bounce.
   if(now-this.lastDropAt<.09&&s<.85)return
   this.lastDropAt=now
   v(1600,.04*s,.03,0,true,p,.002,900,2.2,true)
   v(3280,.105*s,.095,.58,false,p,.001,3190)
   v(4640,.07*s,.075,.58,false,p,.001,4520)
   v(1180,.095*s,.03,.58,true,p,.001,780,2.6)
   v(3040,.065*s,.072,.69,false,p,.001,2960)
   v(4310,.042*s,.055,.69,false,p,.001,4210)
   v(1080,.05*s,.022,.69,true,p,.001,740,2.8)
   v(3420,.032*s,.045,.78,false,p,.001,3360)
   return
  }
  if(kind==='pickup'){
   // Light nimble glass lift (personal, never sounds like a victory).
   v(3900,.065*s,.032,0,true,p,.001,2600,3.2,true)
   v(880,.055*s,.075,0,false,p,.002,1174.7)
  }else if(kind==='fit_start'){
   // Quiet dry rim contact as stationary fit begins; continuous glass tone carries anticipation.
   v(1650,.055*s,.04,0,true,p,.002,1080,2.8,true)
   v(620,.042*s,.038,0,false,p,.002,520,.75,true)
  }else if(kind==='fit_cancel'){
   // Clean dry unseat brush on cancel — no pitch, no success note.
   v(1850,.06*s,.048,0,true,p,.002,860,2.4,true)
  }else if(kind==='center_awake'){
   // Milestone 1 (permanent starter center): dry seat click + small two-note D-minor signature (D5 -> A5).
   if(s>=.9)seatClick()
   v(587.33,.085*s,.36,.022,false,p,.004,588.5)
   v(1174.66,.022*s,.30,.024,false,p,.004,1176)
   v(880,.092*s,.48,.135,false,p,.005,882)
   v(1760,.024*s,.42,.138,false,p,.006,1763)
  }else if(kind==='fit_done'){
   // Ordinary outer piece (1/3 or 2/3): dry seat click + single restrained D-minor glass resonance.
   if(s>=.9)seatClick()
   v(698.46,.058*s,.22,.02,false,p,.003,700)
   v(1174.66,.028*s,.24,.024,false,p,.004,1176)
  }else if(kind==='mirror_whole'){
   // Milestone 2 (3rd outer piece): poised "whole mirror, now go!" D-minor call ending unresolved on C6.
   if(s>=.9)seatClick()
   v(587.33,.082*s,.28,.025,false,p,.003,588)
   v(698.46,.08*s,.30,.115,false,p,.003,700)
   v(880,.088*s,.42,.205,false,p,.004,882)
   v(1046.5,.095*s,.64,.315,false,p,.005,1049)
   v(2093,.024*s,.48,.32,false,p,.006,2097)
  }else if(kind==='upstairs'){
   // House-wide distant chandelier swell in D minor, delayed slightly so 1st outer seat click lands cleanly.
   v(293.66,.06*s,.68,.26,false,0,.025,294.5)
   v(440,.065*s,.72,.34,false,0,.025,441.5)
   v(698.46,.062*s,.78,.42,false,0,.025,700)
   v(880,.058*s,.84,.50,false,0,.025,882.5)
   v(2400,.032*s,.30,.36,true,0,.04,3100,2.8)
  }else if(kind==='light_start'){
   // House-wide poised Ballroom skylight toll (distinct from mirror_whole & Ballroom win).
   v(293.66,.088*s,.78,0,false,0,.008,294.2)
   v(440,.078*s,.85,.02,false,0,.01,441.2)
   v(587.33,.068*s,.92,.045,false,0,.012,588.8)
   v(1174.66,.028*s,.72,.06,false,0,.014,1177)
  }else if(kind==='light_interrupt'){
   // Dry brittle quench when a Ballroom lighting attempt is interrupted — zero victory pitch.
   v(4400,.19*s,.045,0,true,p,.001,1600,2.0,true)
   v(860,.11*s,.095,.004,false,p,.001,520,.75,true)
   v(260,.09*s,.07,0,false,p,.001,120,.75,true)
  }else if(kind==='fit_final'){
   // Milestone 3 (ONLY confirmed Ballroom win): quotes starter D5 -> A5 signature and resolves home to full D tonic!
   this.music.duck('win',true)
   v(587.33,.098*s,.54,0,false,p,.004,588.5)
   v(880,.105*s,.64,.11,false,p,.004,882)
   v(293.66,.092*s,1.35,.24,false,p,.008,294.2)
   v(587.33,.088*s,1.35,.24,false,p,.006,588.5)
   v(880,.085*s,1.38,.25,false,p,.006,882)
   v(1174.66,.115*s,1.42,.245,false,p,.005,1177)
   v(1760,.058*s,1.42,.27,false,p,.008,1764)
   v(2349.32,.038*s,1.45,.30,false,p,.01,2354)
  }else if(kind==='break'){
   // Fitted outer piece dislodged -> Stage 1: sharp bone-dry brittle snap at the mirror (0ms),
   // Stage 2: distinct floor clink + bounce where it lands (+580ms / +690ms, when the arc lands).
   v(5400,.27*s,.030,0,true,p,.001,2100,1.6,true)
   v(6300,.145*s,.022,0,false,p,.001,3100,.75,true)
   v(2700,.14*s,.028,.006,true,p,.001,1250,2.2,true)
   v(360,.115*s,.030,0,false,p,.001,145,.75,true)
   v(3160,.095*s,.085,.58,false,p,.001,3060)
   v(4480,.065*s,.065,.58,false,p,.001,4360)
   v(1200,.095*s,.030,.58,true,p,.001,780,2.6)
   v(2920,.052*s,.06,.69,false,p,.001,2840)
   v(4120,.032*s,.045,.69,false,p,.001,4010)
  }else if(kind==='return'){
   v(1174.66,.038*s,.22,0,false,p,.008,1396.9)
   v(1760,.024*s,.26,.04,false,p,.01,1764)
  }
 }
 // Bluffs, portraits and the house's own noises.
 playDrama(kind:'bluff'|'shatter'|'dazzled'|'portrait'|'rush'|'heartbeat'|'omen'|'candles'|'gilded'|'silver'|'calm'|'fade'|'ready'|'hurry'|'cheer',pan=0,scale=1){
  if(!this.ctx||this.muted||document.hidden||scale<=.04)return
  const p=Math.max(-1,Math.min(1,pan)),s=Math.max(.08,Math.min(1,scale))
  const v=this.voice.bind(this),r=()=>Math.random()
  if(kind==='bluff'){
   // A breath drawn in and a china figure set down.
   v(900,.1*s,.3,0,true,p,.12,3200,1.6)
   v(1320,.06*s,.1,.02,false,p,.002,1180);v(196,.09*s,.14,.03,false,p,.002,110)
  }else if(kind==='shatter'){
   // A whole porcelain guest coming apart: body thud, bright burst, then pieces skittering on boards.
   this.music.duck('catch',true)
   v(150,.34*s,.34,0,false,p,.002,46);v(5200,.3*s,.1,0,true,p,.001,1800,1.2,true);v(2400,.24*s,.2,.008,true,p,.001,900,.9)
   for(let i=0;i<22;i++){
    const at=.02+Math.pow(r(),1.6)*.95,f=1900+r()*4400
    v(f,(.035+r()*.07)*s*(1-at*.6),.03+r()*.08,at,false,Math.max(-1,Math.min(1,p+(r()-.5)*.6)),.001,f*(.93+r()*.06))
   }
  }else if(kind==='dazzled'){
   this.music.duck('catch',true)
   v(3300,.11*s,.9,0,false,0,.004,3240);v(3342,.085*s,.9,0,false,0,.004,3280)
   v(120,.22*s,.4,0,false,0,.004,52);v(700,.1*s,.45,0,true,0,.01,200,.9)
  }else if(kind==='portrait'){
   v(1568,.07*s,.4,.05,false,p,.004,1571);v(2349,.055*s,.45,.11,false,p,.004,2353)
  }else if(kind==='rush'){
   v(380,.12*s,.55,.04,true,p,.2,2600,1.8)
  }else if(kind==='heartbeat'){
   v(72,.3*s,.14,0,false,0,.008,48,.75,true);v(68,.2*s,.13,.17,false,0,.008,44,.75,true)
  }else if(kind==='omen'){
   for(let i=0;i<3;i++){v(220,.11*s,1.1,i*.62,false,0,.006,219);v(523.25,.045*s,.9,i*.62,false,0,.01,521);v(91,.06*s,1,i*.62,false,0,.01,89)}
  }else if(kind==='candles'){
   // Every flame gutters at once.
   v(1500,.2*s,.9,0,true,0,.02,110,.8);v(98,.16*s,1.6,.1,false,0,.3,65)
  }else if(kind==='gilded'){
   const notes=[1046.5,1318.5,1568,2093,2637]
   notes.forEach((f,i)=>{v(f,.07*s,.55,i*.075,false,p,.003,f*1.002);v(f*2,.018*s,.35,i*.075,false,p,.003,f*2.004)})
  }else if(kind==='silver'){
   v(880,.07*s,1.7,0,false,-.4,.25,884);v(1318.5,.055*s,1.7,.06,false,.4,.3,1325);v(1760,.038*s,1.6,.12,false,0,.35,1768);v(6000,.05*s,1.2,0,true,0,.4,3000,3)
  }else if(kind==='calm'){
   v(587.33,.05*s,.7,0,false,0,.02,588);v(880,.035*s,.8,.1,false,0,.02,881)
  }else if(kind==='fade'){
   v(2600,.07*s,.5,0,true,p,.05,700,2);v(990,.035*s,.4,0,false,p,.02,620)
  }else if(kind==='ready'){
   v(1760,.035*s,.12,0,false,0,.003,1765);v(2637,.02*s,.14,.06,false,0,.003,2640)
  }else if(kind==='hurry'){
   v(1180,.09*s,.07,0,false,0,.002,1060);v(330,.07*s,.09,0,false,0,.003,240)
  }else{
   for(let i=0;i<36;i++)v(1100+r()*2600,.05*s*r(),.05+r()*.06,r()*1.5,true,(r()-.5)*1.6,.002,900+r()*900,2.4)
   for(const [i,f] of [523.25,659.25,783.99,1046.5,1318.5].entries())v(f,.075*s,1.2,.1+i*.11,false,0,.006,f*1.003)
  }
 }
 setShardChannel(active:boolean,progress:number,mode:'fit'|'light'='fit'){
  const c=this.ctx
  if(!c||this.muted||document.hidden||!active){this.stopShardChannel();return}
  const t=c.currentTime,pr=Math.max(0,Math.min(1,progress))
  if(!this.fitGain){
   const g=this.fitGain=c.createGain()
   g.gain.setValueAtTime(.0001,t)
   // Route strictly DRY to sfx so cancel cuts cleanly with zero reverb tail and no success note.
   g.connect(this.sfx!)
   const o1=this.fitOsc1=c.createOscillator(),o2=this.fitOsc2=c.createOscillator(),o2g=c.createGain()
   o1.type='sine';o2.type='sine';o2g.gain.value=.34
   o1.frequency.setValueAtTime(mode==='light'?587.33:864,t)
   o2.frequency.setValueAtTime(mode==='light'?880:1728,t)
   o1.connect(g);o2.connect(o2g).connect(g)
   o1.start(t);o2.start(t)
   const air=this.fitAir=c.createBufferSource(),af=this.fitAirFilter=c.createBiquadFilter(),ag=this.fitAirGain=c.createGain()
   air.buffer=this.noise!;air.loop=true;af.type='bandpass';af.Q.value=6.0;af.frequency.setValueAtTime(2800,t);ag.gain.setValueAtTime(.0001,t)
   air.connect(af).connect(ag).connect(g);air.start(t)
  }
  if(mode==='light'){
   // Ballroom lighting: poised singing glass fifth (D5 + A5) tightening delicately by a quarter-tone as light builds.
   this.fitOsc1!.frequency.setTargetAtTime(587.33+10*pr,t,.03)
   this.fitOsc2!.frequency.setTargetAtTime(880+22*pr,t,.03)
   this.fitGain.gain.setTargetAtTime(.014+.036*pr,t,.03)
   this.fitAirFilter!.frequency.setTargetAtTime(2400+1200*pr,t,.03)
   this.fitAirGain!.gain.setTargetAtTime(.09+.14*pr,t,.03)
  }else{
   // Stationary shard fit: delicate crystal wine-glass rim tone (near A5, tightening gently ~16 Hz -> "almost...").
   // Stays glassy and restrained — no slide-whistle sweep, leaving footsteps cleanly audible.
   const f1=862+16*pr
   this.fitOsc1!.frequency.setTargetAtTime(f1,t,.025)
   this.fitOsc2!.frequency.setTargetAtTime(f1*1.5,t,.025)
   this.fitGain.gain.setTargetAtTime(.008+.032*pr,t,.025)
   this.fitAirFilter!.frequency.setTargetAtTime(2600+900*pr,t,.025)
   this.fitAirGain!.gain.setTargetAtTime(.08+.12*pr,t,.025)
  }
 }
 stopShardChannel(){
  const c=this.ctx
  if(!c||!this.fitGain)return
  const t=c.currentTime,g=this.fitGain,o1=this.fitOsc1,o2=this.fitOsc2,air=this.fitAir
  this.fitGain=this.fitOsc1=this.fitOsc2=this.fitAir=this.fitAirFilter=this.fitAirGain=undefined
  g.gain.cancelScheduledValues(t)
  g.gain.setValueAtTime(Math.max(.0001,g.gain.value),t)
  g.gain.linearRampToValueAtTime(.0001,t+.012)
  try{o1?.stop(t+.02);o2?.stop(t+.02);air?.stop(t+.02)}catch{}
 }
 playRemoteStep(pan:number,scale:number,velvet=false){
  if(!this.ctx||this.muted||document.hidden||scale<=.05)return
  const p=Math.max(-1,Math.min(1,pan)),s=Math.max(.06,Math.min(.58,scale))
  const v=this.voice.bind(this),q=1+Math.sin(++this.variation*2.4)*.055
  v(velvet?118:168,.08*s,.12,0,false,p,.005,72)
  v(velvet?480:1180*q,.115*s,.11,.008,true,p)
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
 setMusicBedTrim(trim:number){this.music.setBedTrim(trim)}
 duckMusic(kind:DuckKind,active:boolean){this.music.duck(kind,active)}
 status(){
  return {
   effects:+this.gain.toFixed(2),
   ambience:+this.ambienceGain.toFixed(2),
   muted:this.muted,
   music:this.music.status(),
  }
 }
 private voice(freq:number,vol:number,duration:number,delay=0,noise=false,pan=0,attack=.002,end=freq,quality=.75,dry=false){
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
  gain.connect(p);p.connect(this.sfx!);if(!dry)p.connect(this.room!)
  sound.stop(t+duration+.01)
 }
 stopHold(){
  this.music.duck('hold',false)
  const c=this.ctx
  if(!c||!this.hold)return
  this.hold.gain.setTargetAtTime(0,c.currentTime,.008);this.carrier?.stop(c.currentTime+.04);this.hold=undefined
 }
 stop(){
  this.stopHold()
  this.stopShardChannel()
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

