import {flat,mix,ramp} from '../math.js'
import {voices} from '../cast/readings.js'
import {names} from './story.js'

// Staged exchanges own the shot through pauses between speakers. Calls
// during traversal (e.g. on a swinging vine) must never take away steering.
const staged=new Set(['ma','top','dare','mine','catch','enough','whirl','race',
 'sweetest','shh','listen','holdout','whisper','name','relief','safe','afraid','own','gold','echo'])
export class Dialogue{
 constructor(j){
  this.j=j
  this.queue=[]
  this.heard=new Set()
  this.until=-1
  this.live=null
  this.settle=0
 }
 get directing(){
  return this.live?.staged||this.j.time<this.settle||this.queue.some(line=>line.staged)
 }
 cue(id,delay=0,{optional=false,near=0,after=.43,part=null}={}){
  const line=voices[id]
  if(!line||this.heard.has(id))return
  const j=this.j
  const first=j.time+delay
  const when=Math.max(first,this.until+after)
  if(optional&&when-first>1.17)return
  this.heard.add(id)
  this.until=when+line.duration
  this.queue.push({id,who:line.who,what:line.what,when,duration:line.duration,near,part,staged:staged.has(id)})
 }
 start(part){
  switch(part){
   case 'home':
    this.cue('ma',.68)
    this.cue('top',0,{after:.48})
    this.cue('dare',0,{after:.6,near:18})
    break
   case 'return':this.cue('enough',.49,{near:12});break
   case 'breeze':this.cue('shh',.96,{near:22});this.cue('listen',0,{after:.62,near:24});break
   case 'storm':this.cue('cry',.81);break
   case 'dusk':this.cue('safe',.58);break
   case 'roots':this.cue('tree',.65);break
   case 'sunrise':this.cue('gold',2.52);this.cue('echo',0,{after:.69});break
  }
 }
 resume(){
  if(!this.live)return
  const {j,live:line}=this
  const offset=line.age||0
  j.send('speak',this.locate(line.who),{...line,clip:voices[line.id],offset,onEnd:()=>{line.ended=true}})
 }
 stolen(){
  this.cue('mine',.12,{part:'tag'})
  this.cue('catch',0,{part:'tag',after:.53})
 }
 action(where){
  if(where.kind==='pickUp')this.cue('relief',.58)
  if(where.kind==='give')this.cue('sweetest',.4)
  if(where.kind==='greet')this.cue('whirl',.36)
  if(where.kind==='tag'){
   if(!where.lane)this.cue('pilu',.47)
   if(where.lane===1)this.cue('throw',.07,{near:9})
  }
 }
 locate(who){
  const j=this.j
  if(who==='Hanuman')return j.hero
  if(who==='Vayu')return j.listening?.mouth||j.hero
  if(who==='Anjana')return j.mother.p
  if(who==='Kesari')return j.companion.p
  return j.troop[names.indexOf(who)]?.p||j.hero
 }
 watch(){
  const j=this.j,w=j.current
  if(w.part==='home'){
   if(w.root&&j.m.mode==='root'&&j.land.route[w.id+1]?.fruit?.last)this.cue('high',.13,{optional:true,part:'home'})
  }
  if(w.part==='gorge'&&j.m.mode==='swing')this.cue('tail',.08,{part:'gorge'})
  if(w.part==='hollow'&&w.wind?.chimney&&j.m.mode==='lift')this.cue('breathe',.24,{part:'hollow'})
  if(w.kind==='tag'&&j.timeIn>2.66){
   if(w.lane===1)this.cue('keep',0,{optional:true,part:'tag'})
   if(w.lane===2)this.cue('last',0,{optional:true,part:'tag'})
  }
  if(w.kind==='greet'&&flat(j.companion.p,j.hero)<12.6)this.cue('father')
  if(w.part==='gates'&&w.fromWind)this.cue('again',.09)
  if(w.kind==='pickUp'&&flat(j.hero,w.p)<7.8)this.cue('there',.07)
  if(w.part==='safe'&&w.id===77)this.cue('hold',.11,{optional:true,part:'safe'})
  if(w.part==='dusk'&&j.timePart>3.32&&!j.quietReunion&&j.timePart<8.1)this.cue('lights')
  if(w.part==='skywalk'&&j.hero.y>96&&j.hero.x<324)this.cue('topworld',.38,{part:'skywalk'})
 }
 tick(){
  const j=this.j,now=j.time
  if(j.mode==='play')this.watch()
  if(this.live){
   // The simulation caps a long frame, but an audio buffer plays through
   // it. Mouth, captions and the resume offset share one playback cursor.
   const line=this.live
   const elapsed=j.voiceTime?.(line.id)??(line.age+now-line.last)
   line.age=Math.max(line.age,elapsed)
   line.last=now
   if(line.ended||line.age>=line.duration){
    if(line.staged)this.settle=now+.34
    this.live=null
   }
  }
  if(this.live||!this.queue.length||now<this.queue[0].when)return
  const line=this.queue.shift()
  if(line.part&&line.part!==j.part)return
  const p=this.locate(line.who)
  if(line.near&&p.distanceTo(j.hero)>line.near)return
  line.last=line.when=now
  line.age=0
  this.live=line
  j.news=line
  this.resume()
 }
}
// Every two characters store a sample of the articulation. Jaw opening,
// vowel rounding and accent are derived from the finished recording.
const alphabet='0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz-_'
const codes=new Uint8Array(128)
for(let i=0;i<64;i++)codes[alphabet.charCodeAt(i)]=i
export function performLine(j,who,state){
 const cue=j.dialogue.live
 if(!cue||cue.who!==who)return
 const track=voices[cue.id]
 const clock=cue.age??(j.time-cue.when)
 if(clock<0||clock>cue.duration)return
 const frames=track.face,n=frames.length/2-1
 const sample=Math.min(n-.001,(clock+.028)*track.rate)
 const a=Math.max(0,Math.floor(sample)),k=sample-a
 const get=(i,off=0)=>codes[frames.charCodeAt(i*2+off)]
 const opening=mix(get(a),get(a+1),k)/63
 const round=mix(get(a,1)>>3,get(a+1,1)>>3,k)/7
 const accent=mix(get(a,1)&7,get(a+1,1)&7,k)/7
 const attention=ramp(0,.14,clock)*ramp(cue.duration,cue.duration-.15,clock)
 state.speech={opening,round,accent}
 state.ask=mix(state.ask??.22,.19+.56*accent,attention)
 state.wide=mix(state.wide??.16,.11+.43*accent,attention)
 const soft=['safe','relief','cry','there','hold','listen','shh','breathe','sleep','holdout','name'].includes(cue.id)
 state.joy=mix(state.joy??.37,soft?.27+.19*accent:.43+.25*accent,attention)
 state.lookY=(state.lookY??0)+attention*(.07-.13*accent)
}

