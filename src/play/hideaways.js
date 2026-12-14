import {V,sin,cos,max,ramp,clamp,abs,direction,turn,bell} from '../math.js'

export function hideouts(l){
 const make=(i,at,x,z,look)=>{
  const y=l.ground(x,z,at.y+.65,.014),p=V(x,y,z)
  return {i,p,look,mask:1<<(i/2),line:i?'gave':'quiet'}
 }
 const {crownlet,longArm}=l.banyan
 return [
  make(0,crownlet[2],317.132,-9.981,-1.906),
  make(2,longArm[4],359.427,-7.082,-1.199)
 ]
}

// Two campers spin the old game of tag into hide-and-seek. They are
// already crouched here on approach. Air rotates the leaves by their stems.
export class Hideaways{
 constructor(canopy){
  this.host=canopy
  this.j=canopy.j
  this.spots=this.j.land.hideouts.map(site=>({
   ...site,awake:false,found:!!(canopy.discovered&site.mask),time:1e3,peep:0,open:0,
   heading:site.look,distance:Infinity,reveal:0,last:-20,spring:0,rate:0
  }))
 }
 get close(){
  if(!this.around||this.j.m.mode!=='free'||!this.j.m.ground)return
  return this.spots.find(h=>h.awake&&!h.found&&h.distance<5.68&&abs(h.p.y-this.j.hero.y)<1.513)
 }
 get around(){return this.j.current.act===2&&this.j.hero.y<54}
 get scene(){
  if(!this.around)return null
  return this.spots.find(h=>h.awake&&h.time<h.visitEnd)
 }
 get hint(){
  const h=this.close
  if(!h||this.j.time<=this.j.nextCall)return null
  return {key:'call',text:'Rustle the leaves'}
 }
 reveal(){
  const h=this.close
  if(!h)return
  const j=this.j
  h.found=true;h.time=0;h.rate=2.1;j.guiding=0
  this.host.discovered|=h.mask
  j.event('leaf',h.p,{energy:.914})
  j.dialogue.cue(h.line,.52,{near:12.3})
  h.visitEnd=Math.max(3.38,j.dialogue.until-j.time+1.48)
  j.remember({friends:this.host.discovered})
 }
 update(dt){
  const j=this.j,t=j.time
  if(!this.around){
   for(const h of this.spots)h.awake=false
   return
  }
  for(const h of this.spots){
   const d=h.distance=h.p.distanceTo(j.hero),n=j.troop[h.i]
   if(d>25.4){h.awake=false;continue}
   const previous=h.awake
   h.awake=true
   if(!previous){
    h.p.y=j.land.ground(h.p.x,h.p.z,h.p.y+.47,.013)
    h.spring=+h.found;h.rate=0
   }
   h.time+=dt;h.clock=t
   const aim=direction(h.p,j.hero)
   const arc=Math.atan2(sin(aim-h.look),cos(aim-h.look))
   const listening=clamp(arc,-.639,.639)*ramp(10.24,2.1,d)
   const respond=h.found?ramp(.203,.74,h.time):0
   const head=h.look+listening
   h.heading=turn(h.heading,head,3.8,dt)
   n.yaw=h.heading
   n.p.copy(h.p);n.speed=0;n.air=false;n.vy=0
   n.impact=0;n.landing=0
   const shy=d<7.28&&t-h.last>=3.891&&abs(h.p.y-j.hero.y)<1.771
   if(!h.found&&shy){
    h.last=t
    j.event('leaf',n.p,{energy:.558})
   }
   h.reveal=respond
   h.peep=bell((t-h.last)/.976)*(1-respond)
   const rest=h.found?1:.033+.118*h.peep+.027*sin(3.43*t+h.i)
   const steps=max(1,Math.ceil(dt*120)),step=dt/steps
   for(let r=0;r<steps;r++){
    h.rate+=step*(101.63*(rest-h.spring)-(h.found?9.02:7.18)*h.rate)
    h.spring+=h.rate*step
   }
   h.open=clamp(h.spring,-.08,1.31)
  }
 }
}
