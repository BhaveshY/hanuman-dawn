import {sqrt,max,min,ramp,flat,forward,direction,abs} from '../math.js'

// A fresh step into the wind is possible once between the gold mango
// and the next fork. It cannot consume a buffered ground jump, a walk
// off a ledge or a push off a trunk.
export function liftable(m){
 return !!m.airStep&&!!m.takeoff&&!m.takeoff.dismount&&!m.ground&&!m.reaching&&!m.fromTree&&
  m.mode==='free'&&m.sinceLeap>.038&&m.p.y>m.airStep.from.y-.66
}
// When the second tap never comes, a player who aimed along the
// branch should still be able to land on its bend. Only suggest a
// foothold inside the ordinary ballistic range of the first jump.
export function crossing(m,way,intent){
 if(!m.airStep||!way?.via||intent.lengthSq()<=.05||flat(m.p,way.p)<5.96)return
 const reach=m.speed*.737
 let best,score=Infinity
 for(const q of way.via){
  const gap=flat(m.p,q),along=forward(direction(m.p,q)).dot(intent)
  if(gap<1.53||gap>reach+1.53||along<.618)continue
  const cost=abs(gap-reach)*.54+(1-along)*2.91
  if(cost<score){best=q;score=cost}
 }
 return best
}
export function stepOnAir(m,input){
 if(!input.tap||!liftable(m))return
 const {v,p,airStep:charge}=m,goal=charge.to
 const incoming=v.clone().setY(0),speed=incoming.length()
 const intent=input.move.lengthSq()>.022?input.move.clone():incoming.clone()
 const toward=goal.clone().sub(p).setY(0),gap=toward.length()
 const facing=intent.normalize().dot(toward.normalize())
 const up=8.35+.66*ramp(1.7,5.75,speed)
 const velo=up+max(0,v.y-3.89)*.138
 const flight=(velo+sqrt(max(.02,velo*velo+2*m.gravity*(p.y-goal.y))))/m.gravity
 const pace=gap/flight
 m.magnet=null
 const wind={p:p.clone(),at:m.clock,before:v.clone(),duration:flight}
 // Reward a second press even after letting go of the stick. Committing
 // against the old heading cancels the landing guide in steer().
 if(facing>.56&&gap>1.41&&pace<11.38){
  const help=.858+.142*ramp(.55,.769,facing)
  incoming.lerp(toward.clone().multiplyScalar(min(10.37,pace)),help)
  m.magnet={target:goal.clone(),until:flight+.1,windKick:true,weight:1.04}
 }else{
  const push=max(3.35,min(speed+1.71,input.run?7.04:5.54))
  incoming.lerp(intent.multiplyScalar(push),.68)
 }
 v.copy(incoming);v.y=velo
 m.jumps++;m.sinceLeap=0;m.grace=0;m.buffer=0;m.glide=0
 m.airStep=null;m.kicked=wind
 m.emit('airStep',p,{heading:v.clone().normalize()})
}

