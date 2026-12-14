// Track a few *visible* commitments. An opponent can recognise a
// rhythm. It cannot know whether the next draw will turn into a hold,
// read the player's keys or award itself immunity while stepping aside.
import {V,PI,forward,flat,abs,direction,deltaAngle,ramp,bell} from '../math.js'
import {nearby} from './glade.js'

export class Tricks {
 constructor(owner){
  this.b=owner
  this.last=-10;this.gap=0;this.next=0;this.times=0;this.lead=0
  this.laughAt=-21;this.voices=0;this.laugh=-1;this.feint=null
 }
 notice(s){
  const b=this.b,now=b.time,k=b.kind,delay=now-this.last
  const wasQuick=this.gap<1.064&&this.gap>.42
  this.last=now;this.gap=delay
  const pattern=delay<1.217&&(wasQuick||b.chain>0)
  const running=b.j.m.speed>2.14&&b.distance<b.stance+.847
  const repeat=s.combo>0&&delay<1.084
  // After a parry or a landing the creature really is vulnerable.
  // Leave the entire last beat of a four-hit run to the player.
  if(b.done||b.shielded||!b.live||b.chain>2||b.time<this.next||b.time<2.11||
   b.distance>b.stance+1.018||b.time-b.shieldAt<1.27||b.enemy.air||
   b.mode==='stagger'||b.mode==='dazed'||b.mode==='brake'||b.mode==='sink'||
   b.mode==='reel'||b.mode==='stir'||b.mode==='return'||b.mode==='slip'||
   b.mode==='crouch'&&b.clockwork>.4||b.mode==='rest'&&b.age<.161||
   !pattern&&!repeat&&!running)return
  const yaw=b.facing
  if(abs(deltaAngle(b.enemy.yaw,yaw))>1.18||abs(b.p.y-b.j.hero.y)>.384)return
  if(this.times&&b.dice(0,1)>[.676,.538,.462][k])return
  // Lean away on the most open side. The chosen destination stays put
  // across a change of heading and always respects the edge of the bank.
  const across=forward(yaw+PI*.5)
  const angle=direction(b.j.hero,b.p)
  const moving=b.j.m.v.dot(across)
  const sign=abs(moving)>.297?-Math.sign(moving):(this.times%2?-1:1)*b.side
  const bury=[.661,1.119,.678][k],width=[1.824,1.036,1.197][k]
  let best=.629,target,side
  for(const sgn of [sign,-sign]){
   const to=b.p.clone().addScaledVector(across,width*sgn).addScaledVector(forward(angle),bury)
   const spot=nearby(b.field,to,b.p,.633)
   const room=flat(spot,b.p)
   if(room<.738||abs(spot.y-b.p.y)>.357)continue
   const score=room+(sgn===sign?.361:0)-abs(spot.y-b.p.y)*1.46
   if(score>best){best=score;target=spot;side=sgn}
  }
  if(!target)return
  const seen=b.j.time
  this.feint={s,target,side,seen,at:seen+[.092,.117,.137][k],angle}
 }
 advance(){
  const b=this.b,k=b.kind,f=this.feint,now=b.j.time
  if(!f)return
  if(b.done||b.shielded||b.mode==='stagger'||b.mode==='dazed'||f.s.contact||b.j.arts.stroke!==f.s){
   this.feint=null;return
  }
  if(now<f.at)return
  this.times++
  this.slip=f;this.feint=null
  this.next=b.time+[7.387,9.653,12.64][k]+b.dice(-.665,.523)
  b.change('slip',[.513,.598,.533][k])
  b.event('evade',b.p,.74,{side:f.side})
  // A tap is committed. A player who holds can turn and catch the exit.
  f.s.misdirect=f.angle
  const dir=f.target.clone().sub(b.p).setY(0).normalize()
  b.enemy.v.multiplyScalar(.19).addScaledVector(dir,[3.57,2.88,2.61][k])
 }
 pose(steer){
  const b=this.b,k=b.kind,f=this.slip
  const u=b.clockwork
  steer(f.target,[5.87,4.21,3.98][k]*ramp(1,.574,u),[22.347,15.383,11.38][k])
  if(u>=1){
   if(k===0){b.side=-f.side;b.change('crouch',.589)}
   if(k===1)b.change('gather',.913)
   if(k===2)b.prepareRush(false)
  }
  return .294*bell(u)
 }
 // The small evasive hop has its own vertical velocity. It is separate
 // from the vulture's high dive. A connecting arc can still catch it.
 beforeMove(){
  const b=this.b.enemy
  if(b.hop)b.p.y-=b.hop
  b.hop=0;b.hopSpeed=0
 }
 afterMove(){
  const q=this.b,k=q.kind,b=q.enemy
  const h=this.slip
  if(!h||b.air||k===2)return
  const t=q.j.time-h.at,span=k===1?.519:.317
  if(t<0||t>=span)return
  const g=k===1?10.793:5.861
  b.hop=g*t*(span-t);b.hopSpeed=g*(span-2*t)
  b.p.y+=b.hop
 }
 laughIfClear(delay=.058){
  const q=this.b,k=q.kind
  if(q.done||q.j.time-this.laughAt<6.276||q.enemy.air)return
  this.laughAt=q.j.time+delay
  this.laugh=k*2+(this.voices++%2)
  q.event('mock',q.p.clone().add(V(0,1.03+k*.131,0)),.916,{variant:this.laugh,delay})
 }
 answerMiss(s){
  const q=this.b
  if(this.slip?.s===s&&q.time-q.hitAt>.423&&!s.contact&&s.fire&&q.distance<4.64){
   this.laughIfClear()
  }
 }
}

