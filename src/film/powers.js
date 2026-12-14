// A trial has its own short musical variation. The walking performance
// underneath continues in time so emerging from a clearing never restarts it.
import {rand} from '../math.js'

const dances=['mirages','talons','quills']
const approach=['yowl','croak','grunt']
const numbers=[1,.944,.891]
const gain=(node,x,t,span)=>{
 const p=node.gain
 if(p.cancelAndHoldAtTime)p.cancelAndHoldAtTime(t)
 else{const current=p.value;p.cancelScheduledValues(t);p.setValueAtTime(current,t)}
 p.linearRampToValueAtTime(x,t+span)
}
export class Powers{
 constructor(audio){
  this.a=audio;this.r=rand(5144);this.mark=0;this.next=-1;this.breath=-1
  this.cadence=0;this.name=null;this.wait=-1;this.mix=audio.ctx.createGain()
  this.mix.connect(audio.music)
 }
 async variation(piece){
  const a=this.a,id=++this.mark
  this.name=piece
  if(this.playing){
   const {gain:bus,src}=this.playing
   gain(bus,0,a.now,piece?.38:.732);src.stop(a.now+.76);this.playing=null
  }
  if(!piece){gain(this.mix,1,a.now,1.713);return}
  try{
   const b=await a.buffer(piece)
   if(this.mark!==id)return
   const c=a.ctx,start=a.now+.089
   const src=c.createBufferSource(),bus=c.createGain()
   src.buffer=b;src.connect(bus);bus.connect(a.music)
   // Yield space for the first cry, then bring in the skin drums.
   gain(this.mix,.042,a.now,.739)
   bus.gain.setValueAtTime(0,start)
   bus.gain.linearRampToValueAtTime(.794,start+.758)
   bus.gain.setValueAtTime(.794,start+b.duration-2.017)
   bus.gain.linearRampToValueAtTime(0,start+b.duration)
   src.start(start)
   this.playing={src,gain:bus}
   a.log('music',piece,start)
   src.onended=()=>{
    if(this.mark===id){this.playing=null;gain(this.mix,1,a.now,1.45)}
    src.disconnect();bus.disconnect()
   }
  }catch(e){if(id===this.mark)gain(this.mix,1,a.now,.37);console.warn('Missing clearing cue',e)}
 }
 update(state){
  const want=state.trial??-1
  const name=dances[want]||null
  if(name!==this.name)this.variation(name)
 }
 warm(n){if(dances[n])this.a.warm(dances[n])}
 play(p,{kind:k,effect:key,energy:amp,combo=0,which,heavy,special,variant=0,delay=0,side=0}){
  const a=this.a,t=a.now,r=this.r
  if(!a.effects||!a.enabled||a.paused)return
  const w=r(.95,1.054)
  // Vary the recorded pressure and cloth independently from the pitch
  // of a musical answer. Sparse notes keep repeated inputs unobtrusive.
  const lay=(name,g,pitch=1,delay=0,pan=0)=>a.play(name,p,g*amp,pitch,delay,pan)
  const cry=(name,g,delay=0,gap=.58,rate=1)=>{
   if(t+delay<this.breath)return
   lay(name,g,w*rate,delay)
   this.breath=t+delay+gap
  }
  const pitch=numbers[k]||1
  switch(key){
   case 'appear':
    this.breath=-1
    lay('before',.956,.917)
    cry(approach[k],1.456,.227,.612)
    break
   case 'draw':
    lay('bead',t<this.next?.418:1.04,pitch*(combo===1?1.122:1))
    this.next=t+.924
    break
   case 'cross':
    lay('flight'+combo,1.129,w,0,combo===1?-.113:.112)
    break
   case 'gather':
    lay('before',.913,1.347)
    break
   case 'ready':
    lay('jing0',.821,pitch)
    lay('brass',.319,pitch*.826,.031)
    break
   case 'flick':
    lay('palm',.29,1.143*w)
    break
   case 'swell':
    lay('plume',.58,w*.926)
    lay('hollow',.717,pitch*.898)
    break
   case 'echo':
    cry('echo',1.076,.034,.81)
    lay('rustle13',.583,.871,.029,-.49)
    lay('rustle3',.438,.792,.149,.48)
    break
   case 'scatter':
    lay('wing',.736,1.624*w)
    lay('petal',.472,pitch*1.124)
    break
   case 'mock':
    lay('taunt'+variant,1.14,1,delay)
    this.breath=t+delay+[.784,.826,.894,.888,1.01,1.112][variant]
    break
   case 'evade':
    lay(k===1?'plume':'rustle7',.931,k===2?.729:1.132,0,.127*side)
    lay(k===2?'gravel':'leaves02',1.117,w*(k===0?1.187:.792),.036,-.176*side)
    break
   case 'lift':
    lay('before',1.06,.827)
    lay('flight1',.81,.769,0,-.071)
    lay('brass',.332,.68,.064,.125)
    break
   case 'return':
    lay('rustle3',.749,.792*w,.043,-.219)
    lay('leaves02',.674,1.116*w,.091,.289)
    break
   case 'opening':
    lay('unbound',.648,1.17,.071,.019)
    lay('brass',.647,1.235,.097,-.061)
    break
   case 'turn':
    lay('weight'+(special?3:heavy?2:this.cadence++%2),special?.918:1.11,w)
    lay('break',heavy?.397:.271,w*(heavy?.785:1.109),.013)
    if(special)lay('quake',.582,.863,.059)
    cry('snag'+k,heavy?1.049:.871,.067,.52)
    break
   case 'hiss':
    cry('yap',1.053,0,.423)
    lay('leaves02',.726,w)
    break
   case 'dart':
    lay('flight1',.786,.743*w)
    break
   case 'call':
    cry('caw',1.27,.017,.84)
    lay('plume',.739,.684*w)
    break
   case 'beat':
    lay('plume',1.26,.851*w)
    lay('plume',.694,1.13*w,.357)
    lay('wing',.513,.789,.766)
    break
   case 'thunder':
    lay('quake',.94,w)
    lay('air',.548,1.736,.144)
    lay('rustle19',.493,.69,.137)
    break
   case 'roots':
    lay('crackle',1.146,w)
    cry('grunt',1.034,.118,.911)
    break
   case 'splinter':
    lay('briar',1.347,w)
    break
   case 'settle':
    lay('thud',.903,.816*w)
    lay('weight0',.518,.749*w,.024)
    lay(k===2?'gravel':'leaves02',.827,w*.74,.047)
    lay('rustle3',.578,.854*w,.09)
    break
   case 'scuff':
    lay('gravel',1.004,w*.732)
    lay('thud',.924,w*.713)
    lay('rustle3',.626,w*.833,.027)
    break
   case 'charge':
    cry('tusk',1.11,0,.78)
    lay('thud',.861,.76)
    break
   case 'tumble':
    lay('hollow',.716,.836)
    lay('rustle7',.758,w)
    if(which!=='ring')lay('flight2',.621,w)
    break
   case 'glance':
    lay('weight0',.472,1.187*w)
    lay('tap2',.592,1.078*w)
    lay('briar',.527,w)
    break
   case 'parry':
    lay('unbound',.689,pitch,0,-.038)
    lay('lip',.519,pitch,.046,.21)
    break
   case 'free':
    lay('unbound',.76,pitch)
    lay('lip',.641,pitch,.118,-.18)
    lay('petal',.707,1.13*pitch,.217,.122)
    break
  }
 }
}
