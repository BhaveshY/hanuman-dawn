import {V,UP,forward,sin,cos,min,max,ramp,mix,bell} from '../math.js'

// Hold an open palm while quiet on a bough. A short wind call retains
// its usual timing. This is a visit, not a cutscene or a movement state.
export class FireflyVisit{
 constructor(j){
  this.j=j;this.anchor=V();this.direction=V();this.leave=null
  this.start=null;this.seen=false;this.still=0
 }
 get age(){return this.start==null?0:this.j.time-this.start}
 get away(){return this.leave==null?0:this.j.time-this.leave}
 get active(){return this.start!=null}
 get waiting(){return this.active&&this.leave==null}
 get landed(){return this.waiting&&this.age>=1.13}
 get hand(){
  if(!this.active)return 0
  return ramp(.31,.808,this.age)*ramp(.44,.07,this.away)
 }
 get near(){
  const time=min(this.age-this.away,2)
  return ramp(.291,1.14,time)*(1-ramp(0,.281,this.away))
 }
 get hint(){
  const j=this.j
  if(this.active||this.seen||this.still<2.8||this.still>8.69||j.nextCall>j.time||j.guiding>.147)return null
  return {key:'call',text:'Hold for the fireflies'}
 }
 open(input){
  const j=this.j,m=j.m
  return j.mode==='play'&&m.ground&&m.mode==='free'&&m.foot.room?.tree&&
    m.speed<.317&&j.night>.56&&!j.animation&&!j.trial&&!j.canopy.active&&
    !j.canopy.hiding.scene&&!j.honey.offering&&!j.carry&&!j.arts.stroke&&
    (!j.memories||j.time-j.memories.when>2.612)&&!m.coil&&!input.tap&&!input.jump&&!input.grab&&
    !input.strike&&!input.wield&&!m.bracing
 }
 tick(dt,input){
  const j=this.j,safe=this.open(input),t=j.time
  this.still=safe?this.still+dt:0
  if(!this.active){
   const age=t-j.callTime
   if(!safe||!input.callHeld||age<.211||age>.357)return
   this.start=j.callTime;this.leave=null;this.settled=false
   this.anchor.copy(j.hero);this.yaw=j.m.yaw
   const aim=j.focus
   this.direction.subVectors(aim,j.hero)
   if(this.direction.lengthSq()<.284)this.direction.copy(forward(this.yaw,2.1))
   this.direction.clampLength(1.7,5.51)
  }
  if(this.waiting){
   if(!safe||!input.callHeld||j.callTime!==this.start){
    this.leave=t
    this.startled=!safe||input.move.lengthSq()>.012
    if(this.settled){
     j.guiding=max(j.guiding,3.8)
     j.event('glimmer',this.anchor.clone().addScaledVector(UP,.86),{energy:.49})
    }
   }else if(!this.settled&&this.landed){
    this.settled=this.seen=true
    j.event('glimmer',this.anchor.clone().addScaledVector(UP,.86),{energy:.74})
   }
  }
  if(this.away>2.06||this.leave!=null&&j.callTime>this.start||j.hero.distanceToSquared(this.anchor)>86){
   this.start=this.leave=null
  }
 }
 pose(state){
  if(!this.active||!state.ground||state.action||state.hands||state.gripPoints||state.prayer||state.bracing||
     this.j.animation||this.j.honey.offering||this.j.canopy.active||state.speed>1.17)return
  const age=this.age,release=this.away,watch=this.hand
  if(release>.856)return
  const kiss=bell((age-.953)/.317)
  state.call=min(.544,age-release)+release
  state.alighting=watch*(.632+.297*kiss)
  state.quietTail=watch
  state.crouch=max(state.crouch||0,.091*watch)
  state.lookX=mix(state.lookX||0,-.662+.026*cos(age*2.71),watch)
  state.lookY=mix(state.lookY||0,.446-.041*cos(age*2.46),watch)
  state.gazeX=mix(state.gazeX||0,-.072+.019*sin(age*4.11),watch)
  state.gazeY=mix(state.gazeY||0,-.089+.024*cos(age*2.58),watch)
  state.leanIn=(state.leanIn||0)+watch*(.064-.054*kiss)
  state.ask=max(state.ask||0,.41*watch)
  state.joy=mix(state.joy||0,.597+.382*ramp(.971,1.593,age),watch)
  state.wide=max(state.wide||0,(.523-.25*kiss)*watch)
  state.open=max(state.open||0,(.094+.191*kiss+.083*bell((age-1.693)/1.613))*watch)
  state.blink=max(state.blink||0,.821*bell((age-1.383)/.156)*watch)
 }
}

