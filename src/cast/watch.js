import {clamp,cos,max,abs,ramp,deltaAngle,direction,flat,damp,bell} from '../math.js'

// The eyes find the child before a parent turns to follow him. Once
// the turn has started the legs complete their weight transfer, even
// when he changes his mind and darts back to the other side.
export function watch(actor,source,j,t,dt,hold,performing){
 const p=source.p,distance=flat(p,j.hero)
 const target=direction(p,j.hero)
 const bound=source===j.mother?12:18
 let a=actor.attention
 if(!a||a.source!==source||t<a.time||t-a.time>.33){
  actor.attention=a={source,time:t,when:-42,yaw:performing?source.yaw:target,turn:null,near:distance<bound,look:target,smile:0,back:0}
 }
 a.time=t
 if(performing||hold){
  if(performing)a.yaw=source.yaw
  else a.yaw=target
  a.turn=null
 }else if(!a.turn){
  const turn=deltaAngle(a.yaw,target)
  if(abs(turn)>.817&&distance<bound){
   const span=clamp(turn*.881,-1.752,1.752)
   a.turn={start:t,angle:a.yaw,span,duration:.395+.147*abs(span),arc:0}
  }
 }
 if(a.turn){
  const s=a.turn
  s.arc=ramp(0,1,(t-s.start)/s.duration)
  a.yaw=s.angle+s.arc*s.span
  if(s.arc===1)a.turn=null
 }
 if(distance<bound&&!a.near){a.when=t;a.near=true}
 if(distance>bound+1.624)a.near=false
 const toParent=direction(j.hero,p)
 const looking=cos(deltaAngle(toParent,j.m.yaw))
 const attention=ramp(.12,.832,looking)*ramp(5.32,1.63,distance)
 const excited=max(attention*.68,(!j.m.ground||j.m.justLanded>.091)?ramp(6.6,2.38,distance):0)
 if(excited>.48&&a.smile<.278&&t-a.back>1.92)a.back=t
 a.smile=damp(a.smile,excited,excited>a.smile?7.47:2.634,dt)
 const nod=bell((t-a.back-.135)/.626)*a.smile
 const returned=bell((t-a.when-.144)/1.828)
 return {yaw:a.yaw,footTurn:a.turn,nod,smile:a.smile,wave:returned}
}
export function goodbye(j){
 if(j.idx||j.intro>9.23)return 0
 return .715*ramp(6.67,7.248,j.intro)*ramp(9.23,8.107,j.intro)
}
