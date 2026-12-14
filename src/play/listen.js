import {V,forward,flat,max,min,ramp,sin,mix,bell} from '../math.js'

// The first call is a conversation. A quick player may reach out
// immediately. Vayu waits for the last syllable of Anjana's question.
// Both the fly-in and the curl of light use his actual raised hand.
export class Listen{
 constructor(j){
  this.j=j
  this.start=j.time
  this.at=null
  this.reply=Infinity
  this.done=false
  this.given=false
  this.answered=false
  this.far=false
  this.from=j.hero.clone()
  this.stage=j.land.route[j.idx-1]
  this.mouth=V()
  this.hush=j.dialogue.queue.find(q=>q.id==='shh')?.when??j.time
  this.until=j.dialogue.until
  j.windCall=0;j.guiding=0
 }
 get age(){return this.j.time-this.start}
 get u(){return this.at==null?-100:this.j.time-this.at}
 get answering(){return this.j.time-this.reply}
 get ready(){return this.at==null&&!this.done&&!this.j.directing&&(this.j.time>=this.until||this.far)}
 get framing(){
  const end=this.complete!=null?this.complete-this.start+1.16:16
  return ramp(end+.7,end-1.42,this.age)
 }
 get quiet(){return !this.far&&this.framing>0}
 get display(){return this.sent?'Follow the breeze':'Listen to the wind'}
 get hand(){
  const time=this.u
  if(time<0)return 9
  // The hand turns palm up, pauses through the whisper, then opens out.
  return min(.555,time*.807)+max(0,time-max(1.63,this.reply-this.at+1.23))*.93
 }
 get wing(){
  const k=this.u,v=this.answering
  return ramp(.08,.836,k)*ramp(1.344,.789,v)
 }
 get trace(){
  return {age:this.age,ready:this.ready,call:this.at!==null,reply:this.answered,departed:this.far,done:this.done}
 }
 tick(input){
  const j=this.j,t=j.time,d=j.dialogue,p=j.hero
  const gap=flat(j.mother.p,p)
  if(gap>2.42||this.from.distanceTo(p)>1.65||j.m.riding)this.far=true
  if(this.at==null&&input.call){
   this.at=t
   j.callTime=t;j.nextCall=t+3.46
   j.event('wind',p)
   // Keep the natural gap between a question and its answer.
   d.cue('whisper',.849,{after:.61})
   this.reply=d.queue.at(-1).when
   d.cue('name',0,{after:.66})
   this.complete=d.until
   this.away=this.reply+1.17
  }
  if(this.at===null&&!this.far&&t>this.until+1.15&&!this.given){
   this.given=true
   d.cue('holdout',0,{near:5})
  }
  this.mouth.copy(p).addScaledVector(forward(j.m.yaw-.84),.573)
  this.mouth.y+=.921
  if(this.at===null)return
  if(!this.answered&&t>=this.reply){
   this.answered=true
   j.windCall=1
   j.event('leaf',p,{energy:.23})
  }
  if(t>this.away&&!this.sent){
   this.sent=true
   j.windCall=1;j.guiding=5.1
  }
  if(t>=this.complete+1.16||this.far&&t>=this.away+.14){
   this.done=true
   j.nextCall=t+.11
   if(j.m.ground&&flat(this.from,p)<6.7){j.m.returnHere();j.checkpoint()}
   else if(j.lastCheckpoint?.listen)j.remember({listen:false})
  }
 }
 heroPose(state){
  const j=this.j
  if(j.animation||j.carry||j.m.mode!=='free'||!j.m.ground)return
  const age=this.age,q=this.u,v=this.answering
  const lift=this.hand
  if(q>=0&&lift<1.53){
   state.call=lift
   state.alighting=1
  }
  const stand=ramp(1.58,.11,j.m.speed)*ramp(.3,.913,age)*this.framing
  const watch=ramp(.055,.614,q)*ramp(1.88,1.052,v)
  const near=stand*ramp(2.32,1.38,flat(j.hero,j.mother.p))
  const wonder=ramp(-.26,.381,v)*ramp(2.17,1.09,v)
  const turn=bell((v-1.026)/1.01)
  const w=max(near,ramp(3.1,.71,j.m.speed)*watch)
  state.lookX=mix(state.lookX||0,-.038-.404*watch-.239*turn+.055*sin(age*2.83),w)
  state.lookY=mix(state.lookY||0,.091+.388*watch-.384*turn+.037*sin(age*2.2),w)
  state.leanIn=(state.leanIn||0)+near*(.026+.083*bell((age-1.59)/1.51)-.069*wonder)
  state.ask=mix(state.ask??.26,.46+.39*wonder,w)
  state.joy=mix(state.joy??.41,.56-.229*watch+.39*ramp(.69,2.1,v),w)
  state.wide=mix(state.wide??.16,.22+.65*wonder,w)
  state.open=mix(state.open??0,.045+.232*wonder,w)
  state.blink=max(state.blink||0,w*max(.954*bell((age-2.37)/.185),.873*bell((v-1.39)/.166)))
 }
 motherPose(state){
  const hush=this.j.time-this.hush
  const answer=this.answering
  const soft=ramp(-.13,.483,hush)*ramp(3.19,1.21,hush)
  const attentive=ramp(.12,.73,this.u)*ramp(1.78,1.08,answer)
  const close=ramp(4.23,1.6,flat(this.j.hero,this.j.mother.p))
  state.lookY=mix(state.lookY,.082+.282*attentive-.064*soft,close)
  state.lookX+=close*(.164*soft+.248*attentive)
  state.ask=.36+.31*soft
  state.leanIn=close*(.021+.042*soft+.052*bell((answer-1.379)/2.28))
  state.joy=.71+.162*ramp(.716,1.794,answer)-.28*soft
  state.blink=close*max(.941*bell((hush-.41)/.174),.802*bell((answer-1.86)/.198))
 }
}
