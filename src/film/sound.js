import {Powers} from './powers.js'
import {audioContext,resumePlayback} from './playback.js'
import {V,X,clamp,rand,ramp,mix} from '../math.js'

// Cues never wrap. A long pause or detour gives the birds, foliage and
// current room to play. Each new passage has an event that can start it.
const suites={
 welcome:['footsteps'],orchard:['mangoes'],race:['thieves'],hearth:['returns'],wind:['breeze'],
 river:['shallows'],stones:['stones'],ravine:['arc'],flood:['cloudburst'],carry:['fawn'],
 moon:['dusk'],roots:['roots'],canopy:['lamps'],stranded:['splinter'],reunited:['grasp'],
 throat:['hollow'],high:['clouds'],morning:['crown'],leap:['sky'],silence:[],
}
const solo=new Set(['footsteps','dusk','breeze','returns','mangoes'])
function fader(ctx,to,level=1){
 const g=ctx.createGain();g.gain.value=level;g.connect(to);return g
}
function move(param,level,t,sec){
 if(param.cancelAndHoldAtTime)param.cancelAndHoldAtTime(t)
 else{const current=param.value;param.cancelScheduledValues(t);param.setValueAtTime(current,t)}
 param.linearRampToValueAtTime(level,t+Math.max(.011,sec))
}
export class Sound {
 constructor(settings){
  this.settings=settings;this.call=0;this.next=0;this.movement='welcome';this.enabled=false
  this.paused=true;this.blocked=false
  this.rng=rand(41);this.tracks=new Map();this.places=new Map();this.pending=new Set()
  this.events=[];this.lines=[];this.centre=V();this.right=V(1,0,0);this.previous=new Map()
  this.current=null;this.shots=0;this.lost=0;this.peaks=0
 }
 get now(){return this.ctx?.currentTime||0}
 prepare(){
  // Decode the opening notes and footfalls during loading. Start remains
  // a direct player gesture, even if the device defers audio permission.
  if(!window.AudioContext||this.ctx)return
  try{
   this.setup()
   if(this.ctx.state==='running')this.ctx.suspend().catch(()=>{})
  }catch(e){console.warn('Deferring audio setup',e)}
 }
 setup(){
  if(this.ctx)return
  const c=this.ctx=audioContext()
  c.addEventListener('statechange',()=>this.checkOutput())
  const main=this.main=fader(c,c.destination,0)
  const meter=this.meter=c.createAnalyser();meter.fftSize=1024;meter.smoothingTimeConstant=.08;meter.connect(main)
  this.samples=new Float32Array(1024)
  const guard=this.guard=c.createDynamicsCompressor()
  Object.entries({threshold:-14,knee:12,ratio:6,attack:.004,release:.27}).forEach(([key,value])=>guard[key].value=value)
  guard.connect(meter)
  const sum=this.sum=fader(c,guard,1)
  this.duck=fader(c,sum,1);this.field=fader(c,sum,1)
  this.music=fader(c,this.duck,1);this.fx=fader(c,this.field,1);this.amb=fader(c,this.field,1)
  this.voices=fader(c,sum,1)
  this.clearing=new Powers(this)
  this.orchestra=fader(c,this.clearing.mix,1)
  // Soft, filtered reflections follow the direct voice. By feeding them
  // from the voice bus they obey the dialogue slider independently.
  for(const [ms,energy,pan] of [[.032,.048,-.57],[.061,.026,.64]]){
   const delay=c.createDelay(.12),filter=c.createBiquadFilter(),lr=c.createStereoPanner()
   lr.pan.value=pan;delay.delayTime.value=ms;filter.frequency.value=2950;filter.Q.value=.15
   this.voices.connect(delay);delay.connect(filter);filter.connect(lr);lr.connect(fader(c,sum,energy))
  }
  this.room=fader(c,this.fx,.31)
  // Very short, dark early reflections. Direct contact always arrives first.
  for(const [ms,feedback,pan] of [[.073,.17,-.55],[.118,.12,.58]]){
   const delay=c.createDelay(.4),filter=c.createBiquadFilter(),panNode=c.createStereoPanner()
   panNode.pan.value=pan;delay.delayTime.value=ms;filter.frequency.value=2450;filter.Q.value=.15
   const path=fader(c,delay,feedback)
   delay.connect(filter);filter.connect(panNode);panNode.connect(this.room);filter.connect(path)
   this.returns??=[];this.returns.push(path)
  }
  this.master();this.enabled=true
  this.loadEffects().catch(err=>console.warn('Missing foley',err))
  this.voiceReady=this.buffer('english').then(b=>{
   this.english=b
   if(this.waiting&&!this.paused){
    const {line,point,offset,at}=this.waiting;this.waiting=null
    this.speak(line,point,offset+this.now-at)
   }
  }).catch(err=>{this.missingVoice=true;console.warn('Dialogue captions enabled',err)})
  for(const name of ['canopy','ridge','footsteps'])this.warm(name)
 }
 loadEffects(){
  // Share the in-flight fetch with the test bell. A failed transfer can
  // be retried from Settings without restarting a saved journey.
  return this.effectsReady??=Promise.all([
   this.buffer('hands'),fetch('art/sound/hands.json').then(r=>r.json())
  ]).then(([audio,times])=>{
   this.effects=audio;this.times=times
  }).catch(error=>{this.effectsReady=null;throw error})
 }
 get audible(){return !this.settings.muted&&this.settings.volume>0}
 checkOutput(){
  clearTimeout(this.checkTimer)
  this.blocked=false
  if(this.paused||!this.audible||!this.ctx)return
  // A resume promise can stay pending until another user gesture. Watch
  // the clock, since a quiet passage should never trigger a warning.
  const at=this.now
  this.checkTimer=setTimeout(()=>{
   this.blocked=!this.paused&&this.audible&&(this.ctx.state!=='running'||this.now===at)
  },680)
 }
 wake(){
  if(!this.ctx||this.paused)return
  this.checkOutput()
  resumePlayback(this.ctx,this.audible).catch(()=>this.checkOutput())
 }
 retry(){
  if(this.paused||!this.audible||!this.ctx)return
  if(this.ctx.state!=='running')this.wake()
  else if(this.blocked){
   // WebKit can say it is running while its clock is frozen. Restart
   // the output without discarding decoded buffers or the story time.
   this.blocked=false
   this.ctx.suspend().then(()=>this.wake(),()=>this.wake())
  }
 }
 master(){
  if(!this.ctx)return
  const {muted,volume=.83,music=.74,effects=.95,ambient=.74,voices=.94}=this.settings
  move(this.main.gain,muted||this.paused?0:volume,this.now,.12)
  move(this.voices.gain,voices,this.now,.12)
  move(this.music.gain,music,this.now,.22);move(this.fx.gain,effects,this.now,.16);move(this.amb.gain,ambient,this.now,.2)
 }
 start(movement='welcome'){
  if(!window.AudioContext)return
  this.setup();clearTimeout(this.wait);this.stopVoice();this.waiting=null
  this.paused=false;this.wake();this.master()
  this.stopPrayer();this.clearing.update({});this.switch(movement,true)
 }
 coda(){
  // The leap is a through-composed cue. Let it resolve under the credits.
  if(!this.ctx)return
  this.next=Infinity
  for(const [key,bed] of this.places){
   bed.vol=key==='ridge'?.048:0
   move(bed.g.gain,bed.vol,this.now,3.8)
  }
 }
 pause(on){
  if(!this.ctx)return
  if(on){this.stopVoice();this.waiting=null}
  this.paused=on;this.master();clearTimeout(this.wait)
  if(on){
   this.checkOutput()
   this.wait=setTimeout(()=>{if(this.paused)this.ctx.suspend().catch(()=>{})},160)
  }else this.wake()
 }
 async buffer(name,folder='sound'){
  const dest='art/'+folder+'/'+name+'.mp3'
  if(folder!=='sound')name=folder+'/'+name
  if(this.tracks.has(name))return this.tracks.get(name)
  const p=fetch(dest).then(r=>{if(!r.ok)throw Error('Missing audio '+name);return r.arrayBuffer()}).then(b=>this.ctx.decodeAudioData(b))
  this.tracks.set(name,p)
  try{return await p}catch(e){this.tracks.delete(name);throw e}
 }
 warm(name){if(this.ctx&&!this.tracks.has(name))this.buffer(name).catch(()=>{})}
 stopPrayer(){
  this.blessed=null
  if(!this.orchestra)return
  if(this.prayer){
   const {src,g}=this.prayer
   move(g.gain,0,this.now,.15);src.stop(this.now+.18);this.prayer=null
  }
  move(this.orchestra.gain,1,this.now,.25)
 }
 // The prayer comes from behind the temple doorway. Movement changes
 // the level, direction and softness of the sound, never the pitch.
 async invoke(p){
  if(!this.ctx||!this.enabled||this.blessed)return
  const visit=this.blessed=p.clone()
  try{
   const b=await this.buffer('threshold')
   if(this.blessed!==visit)return
   const c=this.ctx,src=c.createBufferSource(),lr=c.createStereoPanner()
   const filter=c.createBiquadFilter(),g=fader(c,this.music,0)
   filter.frequency.value=7200;filter.Q.value=.15
   src.buffer=b;src.connect(filter);filter.connect(lr);lr.connect(g)
   const start=this.now+.11
   this.prayer={src,g,filter,lr,p:visit}
   this.soundOfPrayer()
   src.onended=()=>{
    if(this.prayer?.src===src){this.prayer=null;move(this.orchestra.gain,1,this.now,1.34)}
    src.disconnect();lr.disconnect();filter.disconnect();g.disconnect()
    this.tracks.delete('threshold')
   }
   this.log('prayer','threshold',start)
   src.start(start)
  }catch(e){this.blessed=null;console.warn('Missing temple sound',e)}
 }
 soundOfPrayer(){
  const {p,lr,g,filter}=this.prayer,d=p.distanceTo(this.centre)
  const [pan]=this.space(p),proximity=ramp(24,3,d)/(1+.024*Math.max(0,d-3)**1.62)
  const now=this.now
  lr.pan.setTargetAtTime(pan*.81,now,.139)
  g.gain.setTargetAtTime(proximity*.973,now,.219)
  filter.frequency.setTargetAtTime(mix(1280,7580,proximity),now,.27)
  this.orchestra.gain.setTargetAtTime(1-.936*proximity,now,.342)
 }
 async switch(name,force=false){
  if(name===this.movement&&!force)return
  this.movement=name
  if(!this.ctx)return
  this.index=0;this.next=Infinity
  const id=++this.call
  const fade=name==='leap'?.57:name==='silence'?1.26:name==='reunited'?.179:name==='stranded'?.72:2.55
  if(this.current){
   const a=this.current;move(a.gain.gain,0,this.now,fade)
   a.node.stop(this.now+fade+.04);this.current=null
  }
  const wait=['leap','reunited','welcome','race','carry','flood'].includes(name)?0:name==='morning'?.32:.54
  await this.perform(name,id,wait)
 }
 async perform(name,id,wait=0){
  const list=suites[name]||[]
  if(!list.length||id!==this.call)return
  const cue=list[this.index]
  if(!cue)return
  try{
   const b=await this.buffer(cue)
   if(this.call!==id)return
   const ctx=this.ctx,start=ctx.currentTime+wait
   const n=ctx.createBufferSource(),g=fader(ctx,this.orchestra,0)
   n.buffer=b;n.connect(g)
   const level=solo.has(cue)?.893:cue==='thieves'?.817:cue==='sky'?.95:.85
   g.gain.setValueAtTime(0,start)
   g.gain.linearRampToValueAtTime(level,start+(['leap','reunited'].includes(name)?.023:this.index?.94:.48))
   n.start(start);this.current={cue,node:n,gain:g,start}
   this.log('music',cue,start)
   this.next=this.index+1>=list.length?Infinity:start+b.duration+this.rng(9.5,17)
   this.index++
   for(const k of this.tracks.keys())if(k!=='hands'&&k!=='english'&&k!==cue&&!this.places.has(k)&&!this.pending.has(k)&&!suites.leap.includes(k)&&k!=='crown'&&k!=='thieves')this.tracks.delete(k)
   n.onended=()=>{if(this.current?.node===n)this.current=null;n.disconnect();g.disconnect()}
  }catch(e){this.next=this.now+15;console.warn(e)}
 }
 log(kind,key,time){this.events.push([kind,key,+time.toFixed(3)]);if(this.events.length>320)this.events.splice(0,120)}
 space(pos,bias=0){
  if(!pos)return [bias,1]
  const x=pos.x-this.centre.x,y=pos.y-this.centre.y,z=pos.z-this.centre.z
  const d=Math.hypot(x,y,z),lat=(x*this.right.x+y*this.right.y+z*this.right.z)/(1+d)
  return [clamp(bias+lat*.91,-.97,.97),1/(1+.049*d+.0091*d*d)]
 }
 play(key,pos,level=1,rate=1,after=0,pan=0){
  if(!this.effects||!this.enabled||this.paused||!this.times[key])return
  const now=this.now+after
  if(now-(this.previous.get(key)??-10)<.038){this.lost++;return}
  const [lateral,power]=this.space(pos,pan)
  if(power*level<.016)return
  const ctx=this.ctx
  this.previous.set(key,now);this.shots++
  const [at,len]=this.times[key]
  const src=ctx.createBufferSource(),lr=ctx.createStereoPanner(),g=fader(ctx,this.fx,level*power)
  src.buffer=this.effects;src.playbackRate.value=rate;lr.pan.value=lateral
  src.connect(lr);lr.connect(g)
  for(const output of this.returns)g.connect(output)
  src.start(now,at,len)
  src.onended=()=>{src.disconnect();lr.disconnect();g.disconnect()}
  this.log('hit',key,now)
 }
 stopVoice(){
  if(!this.ctx)return
  const t=this.now
  if(this.reading){
   const {node,g}=this.reading
   move(g.gain,0,t,.018)
   node.stop(t+.024)
   this.reading=null
  }
  move(this.duck.gain,1,t,.28)
  move(this.field.gain,1,t,.32)
 }
 voiceTime(id){
  const clip=this.reading
  if(clip?.id!==id||this.ctx.state!=='running')return null
  return Math.max(clip.offset,this.now-clip.start+clip.offset)
 }
 speak(line,point,offset=0){
  if(!this.ctx||this.paused||!this.enabled)return
  const {id,clip}=line
  const left=clip.duration-offset
  if(left<=.027)return
  if(!this.english){
   this.waiting={line,point,offset,at:this.now}
   return
  }
  this.waiting=null
  const c=this.ctx,t=this.now,start=t+.012
  if(this.reading)this.stopVoice()
  const src=c.createBufferSource(),lr=c.createStereoPanner()
  const main=line.who==='Hanuman'
  const [pan,dist]=main?[0,1]:this.space(point)
  const g=fader(c,this.voices,0)
  const wind=line.who==='Vayu'
  if(wind){
   lr.pan.setValueAtTime(mix(-.29,.29,offset/clip.duration),start)
   lr.pan.linearRampToValueAtTime(.29,start+left)
  }else lr.pan.value=pan*.35
  src.buffer=this.english
  src.connect(lr);lr.connect(g)
  const natural=.71+.29*dist
  const energy=main?1.06:wind?1.17:1.13*natural
  g.gain.setValueAtTime(0,t)
  g.gain.linearRampToValueAtTime(energy,start+(offset?.017:.007))
  g.gain.setValueAtTime(energy,start+Math.max(.018,left-.022))
  g.gain.linearRampToValueAtTime(0,start+left)
  this.reading={id,node:src,lr,g,who:line.who,point,start,offset}
  // Leave the sound of the world in place under a line. Bring music
  // back slightly later than footsteps and rain so replies feel connected.
  const level=clamp((this.settings.voices??.94)*1.5)
  for(const [bus,depth,release] of [[this.duck,wind?.77:.51,wind?1.39:.81],[this.field,wind?.47:.24,.53]]){
   const low=1-depth*level
   move(bus.gain,low,t,.076)
   bus.gain.setValueAtTime(low,Math.max(t+.09,start+left-.026))
   bus.gain.linearRampToValueAtTime(1,start+left+release)
  }
  src.start(start,clip.start+offset,left)
  this.lines.push([id,line.who,+start.toFixed(3),+left.toFixed(3),+offset.toFixed(3),+line.when.toFixed(3)])
  if(this.lines.length>180)this.lines.splice(0,90)
  this.log('voice',id,start)
  src.onended=()=>{
   if(this.reading?.node===src){
    this.reading=null
    line.onEnd?.()
   }
   src.disconnect();lr.disconnect();g.disconnect()
  }
 }
 contact(material,pos,side,energy=1,hand=false,body=0,film=0){
  const r=this.rng
  const p=r(.90,1.08)*(side>0?1.014:.982)*(1-.121*body),l=energy*(1+.139*body)*r(.82,1.07)*(hand?.55:.80)
  let sound='mud02'
  if(material==='water')sound=r.pick(['ripple1','ripple2'])
  else if(material==='bark'||material==='timber')sound=r.pick(['wood01','wood02','wood03'])
  else if(material==='stone')sound='stone01'
  else if(material==='grass'||material==='leaves')sound=r.pick(['leaves01','leaves02','mud02'])
  else sound=r.pick(['mud02','gravel','mud02'])
  this.play(sound,pos,l,p*(hand?1.18:1),0,side*.084)
  this.play(hand?'palm':'thud',pos,l*(material==='stone'?.42:.27),p*.84,.008,side*.079)
  if(film>.12)this.play(side>0?'ripple2':'ripple1',pos,l*.36*film,p*1.288,.018,side*.08)
  if(material==='grass'&&r()<.32)this.play('rustle'+r.pick([3,9,16]),pos,l*.18,p,.049)
 }
 event(key,pos,value=1){
  const rng=this.rng,p=rng(.94,1.09)
  const at=(name,volume,rate=p,after=0,side=0)=>this.play(name,pos,volume*value,rate,after,side)
  switch(key){
   case 'croak':at('frog'+rng.int(1,3),.82,p);break
   case 'bat':at('leather',.67,p*1.142);at('leather',.32,p*1.367,.176);break
   case 'crane':at('pinion',.944,p*.91);break
   case 'hop':at('rustle9',.36,p*1.44);break
   case 'plip':at('ripple2',.71,p*1.66);break
   case 'sail':at('wing',.39,p*.74);at('rustle3',.19,p*1.12,.071);break
   case 'wings':at('wing',.55,p*.93);at('rustle3',.31,p*1.35,.067);at('wing',.36,p*1.22,.19);break
   case 'hooves':at('leaves01',.51,p*.96);at('thud',.32,p*1.16,.031);at('mud02',.43,p,.083);break
   case 'leaf':at('rustle'+rng.pick([1,3,7,9,13,16,19]),.62,p*.88,.013);break
   case 'bush':at('rustle'+rng.pick([1,3,7,9,13,16,19]),.38,p*.94);break
   case 'jump':at('mud02',.47,.84);at('wing',.36,p*1.14);break
   case 'lift':at('air',.77,p*1.36);at('rustle13',.34,p);at('leaves02',.27,1.36,.017);break
   case 'brushBark':at('wood03',.41,.84);at('rustle3',.24,p,.026);break
   case 'catch':at('wood03',.67,.82);at('rustle1',.36,p*1.3);at('hollow',.29,.89);break
   case 'unwind':at('rustle13',.47,p*1.41);at('wing',.52,p*1.19,.041);if(value>.83)at('leaves01',.36,p,.034);break
   case 'swing':at('wing',.45,p*.62);at('air',.8,p*1.68);break
   case 'drop':at('palm',.56);at('tap0',.41,.84,.025);break
   case 'land':at('thud',.65,p*.79);at('rustle16',.21,p*1.22,.04);break
   case 'splash':at('splash'+rng.int(1,2),1.04,p);at('shore',.54,1.46);break
   case 'pick':at('rustle9',.43,1.2);at('bud'+rng.int(0,1),.681,1.02*p,.038);at('leaves01',.369,p,.149);break
   case 'bite':at('juice'+rng.int(0,1),.709,p);at('rustle'+rng.pick([3,7,9]),.228,p*1.65,.064);break
   case 'fig':at('bud0',.79,p);at('rustle7',.36,1.316*p,.044);break
   case 'tailCatch':at('palm',.196,p*1.27);at('rustle3',.134,p*1.34,.016);break
   case 'inBasket':at('palm',.24,p*1.11);at('rim'+rng.int(0,2),.424,p*.92,.012);at('rustle3',.137,p*.87,.027);break
   case 'fasten':at('palm',.31,p*.87);at('rim1',.574,1.107,.023);at('jing1',.244,1.074,.042);break
   case 'basket':at('rustle3',.49,p);at('palm',.339,.88,.093);at('rim0',.52,p,.068);break
   case 'flex':at('wood01',.46,.63);at('rustle16',.41,.84,.026);break
   case 'catchHand':at('palm',.81,p*.9);at('rustle9',.43,.97,.034);at('brass',.087,.89,.052);break
   case 'airStep':at('rustle16',.33,p*.91);at('air',.71,1.27);at('jing0',.49,p,.026,-.16);at('wing',.433,1.1,.14,.13);break
   case 'glimmer':at('wing',.102,p*1.173);at('petal',.414,p*(value>.6?1.18:.934),.063,-.087);break
   case 'wind':at('air',.91,.73);at('rustle13',.294,p*.875,.025,-.38);at('wing',.507,1.072,.402,.34);break
   case 'secret':at('petal',.633,p*.894);at('puja',.582,1.054,.129);break
   case 'friends':at('wood01',.48,.97);at('tap2',.48,1.1,.079);at('tap1',.54,1.18,.19);break
   case 'rain':at('boom',.94,.72);at('shore',.65,.53,.44);break
   case 'carry':at('rustle16',.36,.74);at('leaves01',.307,p*.853,.39);break
   case 'dawn':at('air',.58,.59);at('brass',.18,.66,.23);break
   case 'leap':at('boom',.78,.73);at('air',1.04,.81);at('wing',.48,.63);break
  }
 }
 async bed(key,volume,pan=0,speed=1){
  const old=this.places.get(key)
  if(old){
   if(Math.abs(old.speed-speed)>.013){
    old.src.playbackRate.setTargetAtTime(speed,this.now,.62)
    old.speed=speed
   }
   if(Math.abs(old.vol-volume)>.008||volume===0&&old.vol>0){
    old.vol=volume
    old.g.gain.setTargetAtTime(volume,this.now,.78)
    if(volume===0)old.off=this.now
   }
   if(Math.abs(old.pan-pan)>.055){old.lr.pan.setTargetAtTime(pan,this.now,.55);old.pan=pan}
   if(!old.vol&&this.now-old.off>4){old.src.stop();this.places.delete(key);this.tracks.delete(key)}
   return
  }
  if(volume<.01||this.pending.has(key))return
  this.pending.add(key)
  try{
   const buf=await this.buffer(key),c=this.ctx
   const src=c.createBufferSource(),lr=c.createStereoPanner(),g=fader(c,this.amb,0)
   src.buffer=buf;src.loop=true;src.playbackRate.value=speed;src.connect(lr);lr.pan.value=pan;lr.connect(g)
   g.gain.setTargetAtTime(volume,this.now,.77)
   src.start(0,this.rng(0,buf.duration*.71))
   this.places.set(key,{src,g,lr,pan,speed,vol:volume})
   src.onended=()=>{src.disconnect();lr.disconnect();g.disconnect()}
  }catch(err){console.warn(err)}finally{this.pending.delete(key)}
 }
 update(pos,camera,state={}){
  if(!this.enabled||this.paused)return
  const {water=0,wind=.19,night=0,storm=0,woods=1,stream=null,high=0,falls=0,busy=0}=state
  this.clearing.update(state)
  this.centre.copy(pos);this.right.copy(X).applyQuaternion(camera.quaternion)
  if(this.now>=this.next){this.next=Infinity;this.perform(this.movement,this.call)}
  if(this.now<(this.nextBed||0))return
  this.nextBed=this.now+.16
  if(this.prayer)this.soundOfPrayer()
  if(this.reading&&this.reading.who!=='Hanuman'&&this.reading.who!=='Vayu'){
   const v=this.reading
   v.lr.pan.setTargetAtTime(this.space(v.point)[0]*.35,this.now,.095)
  }
  const p=this.space(stream)[0]
  this.bed('canopy',(.22+.30*woods)*(1-.9*storm)*(1-night)*(1-high),-.12)
  this.bed('calls',.27*(1-woods)*(.83-night*.83)*(1-high),.39,.936)
  // Moving patches of white water follow the banks in stereo. The
  // lower roar is broad under the lens. Close rain has its own field
  // recording and fades separately as we climb out of the flood.
  this.bed('rapids',.413*water+.235*busy+.428*falls+.057*storm,p*(.51+.218*falls),.96+.057*busy)
  this.bed('current',.418*water+.223*falls+.121*storm,p*.173,.823-.096*falls)
  this.bed('shower',.623*storm*(1-.123*falls),.052-p*.133,.933)
  this.bed('ridge',.14+wind*.44+storm*.12,.07,.87)
  this.bed('cicadas',.28*night*(1-high),.14,.91)
  this.meter.getFloatTimeDomainData(this.samples)
  for(const f of this.samples)this.peaks=Math.max(this.peaks,Math.abs(f))
 }
}
