import {V,clamp,sin,ramp,mix,bell} from '../math.js'
import {armAxes,plane,arc} from './arms.js'

// Keep the stance, wrist and elbow from the last real stride, including
// the case where he starts his catch from an ordinary airborne jump.
export function airborne(actor,state){
 const token=state.swing||state.sunrise
 if(!token){actor.take=null;return null}
 if(actor.take?.token!==token){
  const first=actor.take={token}
  const b=actor.b
  for(const k of ['L','R']){
   first[k]={...armAxes(b,k),wrist:b['hand'+k].net.clone(),
    foot:b['foot'+k].here.clone(),pitch:actor.stepPitch?.[k]||0}
  }
 }
 const take=actor.take
 const a=state.swing
 if(a){
  const u=a.flight,fall=ramp(.346,.947,u)
  const over=ramp(-.386,.247,a.angle)
  const ride=ramp(.021,.307,a.age)
  const load=a.strain
  take.open=ramp(.04,.886,u)
  take.pump=clamp(a.pump*.217+over*.824,-.219,1)*ride
  take.power=ride*clamp(a.rate*.84,-1,1)
  take.bow=.154*bell((u-.031)/1.047)-.139*fall+.102*load-.09*take.pump
  take.twist=.161*bell(u)-.103*fall+.144*take.pump
  take.lateral=-.048*fall+.058*take.pump
  take.fall=fall;take.ride=ride
  take.tuck=load;take.sway=a.drift
  take.phase=u
  take.go=ramp(0,.633,u)
 }else{
  take.t=state.windBeat;take.go=ramp(0,.277,take.t)
 }
 return take
}

export function tuckLeg(take,s,k,goal,tilt,state){
 const before=take[k]
 if(state.swing){
  const {phase:u,pump,tuck,ride,sway}=take
  const forward=s>0
  const push=bell((u-.027)/.942)
  const power=tuck*.072
  const reach=forward?.222+.196*push+.168*pump:-.306-.184*push+.359*pump
  const y=forward?.217+.082*push+.068*ride+.065*pump:.174+.179*push+.034*ride
  const spread=.137+.033*push+.045*ride
  goal.copy(before.foot).lerp(V(s*spread-sway*.114,y+power,reach),take.go)
  return mix(before.pitch,forward?.357+.241*push-.154*pump:.769+.487*push-.341*pump,take.go)
 }
 const t=take.t
 const windup=ramp(.086,.311,t),thrust=ramp(.274,.736,t)
 if(t<.78){
  const from=before.foot.clone().lerp(V(s*.159,.077,s*.084),windup)
  goal.lerp(from,1-thrust)
  return mix(mix(before.pitch,.032,windup),tilt,thrust)
 }
 return tilt
}
function sweep(from,to,motion){
 const bend=a=>Math.atan2(a.z,-a.y)
 const spread=a=>Math.asin(clamp(a.x,-1,1))
 return plane(mix(bend(from),bend(to),motion),mix(spread(from),spread(to),motion))
}
export function reachInFlight(take,state,s,k,arm,elbow,hand,target,pole){
 let ha,la,curl
 const prev=take[k],w=take.go
 if(state.swing){
  const {phase:u,ride,pump,fall,sway,tuck}=take
  const open=bell((u-.121)/.896),lead=s<0
  // Lead the jump with the right hand, close the elbow at the instant
  // of loading and open it again as he drives both feet forward.
  const approach=lead?.443+1.032*open:-.672+.44*open
  const drift=lead?.929+.537*pump+.184*take.power:-.156-.333*pump
  const a=mix(approach,drift,fall)
  const flare=lead?.404+.138*open+.068*ride:.49+.344*open+.762*ride-.165*tuck
  const flex=lead?.718-.269*open-.322*ride+.283*tuck:.548-.126*open-.164*ride+.188*tuck
  ha=plane(a+.086*sway,s*flare)
  la=plane(a+flex+.104*sway,s*(flare*.859-.133+(lead?0:.185*ride)))
  curl=.117+.267*tuck+.052*open
 }else{
  const time=take.t,z=state.extend||0
  const stretch=ramp(.236,.748,time),handUp=s<0
  const breeze=sin(time*4.21+s*.7)
  const angle=handUp?1.071+.697*z:-.526-.63*z
  const weight=handUp?.665-.528*z:1.074-.273*z
  const lift=mix(-.812+.153*s,angle,stretch)+.044*breeze*stretch
  const out=mix(.357,weight,stretch)
  const bend=mix(.536,handUp?.404-.222*z:.277,stretch)
  ha=plane(lift,s*out)
  la=plane(lift+bend,s*(out*.932-.089+.087*breeze*stretch))
  curl=.105+.139*bell(time/.596)+.029*breeze
 }
 // A raised forearm can point almost opposite its backswing. Travel
 // through the forward arc as the elbow opens. A shortest 3D rotation
 // would sweep the hand sideways through the chest on this transition.
 const a=arc(prev.high,ha,w),b=state.swing?arc(prev.low,la,w):sweep(prev.low,la,w)
 target.copy(arm.here).addScaledVector(a,elbow.home.length()).addScaledVector(b,hand.home.length())
 pole.copy(a)
 return curl
}
