// Balance belongs to the whole movement. A reaching palm alone cannot
// carry the hips from the supporting heel to the lead foot. The balance
// curve gives each movement a distinct change of support.
import {clamp,max,abs,mix,ramp,bell,damp} from '../math.js'

export function perform(track,state,j,actor,dt,s,a,twist,weight,alert){
 const m=j.m,previous=track.feet
 const close=weight*max(alert,s?.phase==='arc'?.88:0)
 const air=s?.special
 const set=s?.phase==='draw',gather=s?.phase==='gather'
 const attack=s&&!air
 const open=state.keepGround&&m.ground
 const keep=clamp(close*ramp(3.64,1.09,m.speed))
 const following=!s&&previous&&j.time-previous.last<.231
 const lead=s?.combo===1&&!s?.charged?-1:1
 const u=s?.u??0
 // Store the two independent axes in model metres. The hand reaches
 // its fastest travel after the hips have already left the back foot.
 let forward=0,side=0,turn=0,spread=0,roll=0,lean=0
 if(attack){
  const high=gather||s.charged,rise=s.combo===2&&!high
  const load=set?ramp(0,.847,u):gather?1:ramp(.348,.143,u)
  const travel=set||gather?0:ramp(.08,.38,u)*ramp(1.09,.648,u)
  const returning=set||gather?0:ramp(.49,.753,u)*ramp(1.1,.867,u)
  forward=-.139*load+(rise?.145:high?.212:.191)*travel+.046*returning
  side=lead*(-.097*load+.086*travel+.039*returning)
  spread=.186*load+.241*travel+.143*returning
  turn=lead*load*-.228+lead*travel*.14
  roll=lead*(.152*load-.179*travel+.052*returning)
  lean=.072*travel-.082*load
  if(s.contact?.blocked){
   const recoil=ramp(.003,.101,j.time-s.contact.now)
   forward=mix(forward,-.123,recoil)
   turn-=lead*.17*recoil
  }
 }else if(air){
  const collect=ramp(.018,.092,u)*ramp(.207,.124,u)
  const landing=ramp(.66,.803,u)*ramp(1.023,.848,u)
  forward=.117*collect+.13*landing
  side=.037*collect-.058*landing
  spread=.121*collect+.181*landing
  roll=-.134*landing+.07*bell(u)
  lean=.128*collect+.132*landing
 }
 const feet=track.feet??={side:0,depth:0,roll:0,lean:0,turn:0,spread:0,lead:1,last:-10}
 const speed=s?32:11.81
 if(s){
  feet.last=j.time
  if(!air&&(s.phase==='draw'||s.phase==='gather'))feet.lead=lead
  if(air||s.charged)feet.lead=1
 }else if(!following)feet.lead=1
 const moving=air?1:keep
 feet.depth=damp(feet.depth,forward*moving,speed,dt)
 feet.side=damp(feet.side,side*moving,speed,dt)
 feet.roll=damp(feet.roll,roll*weight,speed,dt)
 feet.lean=damp(feet.lean,lean*weight,speed,dt)
 feet.turn=damp(feet.turn,turn*weight,speed,dt)
 feet.spread=damp(feet.spread,spread*keep,speed,dt)
 state.drive=feet.depth
 state.crossStep=feet.side
 state.leanIn+=feet.lean
 state.roll=feet.roll*.816
 state.tuck=weight*(air?ramp(.012,.196,u)*ramp(.987,.786,u):clamp(.507*alert+.67*abs(twist)))
 state.arcTwist+=feet.turn
 state.hipTurn=clamp(keep*(.486+.514*abs(twist)))
 state.weightShift*=1-.717*keep
 if(open&&keep>.094){
  state.duelStep={lead:feet.lead,spread:feet.spread,full:keep,quick:!!attack}
  // The actual root keeps moving. The short approach below jogging
  // speed uses successive planted steps instead of the running cycle.
  if(m.speed<1.46)state.speed*=ramp(1.42,1.84,m.speed)
  state.crouch=max(state.crouch,keep*.47+.146*max(0,feet.spread))
 }
}
