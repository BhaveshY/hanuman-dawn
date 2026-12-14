// The last beat travels through the hips, shoulders and trailing limbs.
// Keep the creature present long enough for its weight to reach the soil.
import {V,Q,UP,forward,bell,clamp,max,mix,ramp} from '../math.js'
import {samplePose} from './contact-skin.js'

const airborne=[.399,.462,.329]
const duration=b=>airborne[b.kind]*(b.reaction?.special?.71:1)
export function fold(s,b){
 const age=b.age,landing=duration(b)
 const rise=ramp(.003,landing*.797,age)
 const fall=ramp(landing*.668,landing+.017,age)
 const shift=bell(clamp((age-landing+.055)/.267))
 const loose=ramp(landing,landing+.462,age)
 const side=b.reaction.side
 const crush=b.reaction.special
 if(crush){
  // The head and shoulders fold first. The knees receive the weight,
  // then the spine rebounds a little before the wind carries it off.
  const pressed=ramp(-.024,.171,age),knees=ramp(.031,.248,age)
  const breath=bell(clamp((age-.175)/.241))
  const give=b.done?1:ramp(.717,.343,age)
  const sink=pressed*give
  // The foot nearest the viewer catches first. Keep the chest pitched
  // over the bent knee. A small secondary movement releases the back.
  s.speed*=1-give
  s.blow*=1-give
  s.kneel=knees*give*.573
  s.leanBack=-.316*sink+.058*breath
  s.yield=.058*sink
  s.arcTwist=.315*side*sink
  s.roll=.102*side*sink
  s.tiltAway=side*.311*rise*give
  s.crouch=mix(s.crouch,.593+.377*pressed-.048*breath-.163*loose,give)
  s.stagger=(.246-.093*pressed)*give
  s.flightBend=.093*sink
  s.tuck=.8*sink
  s.lookY=mix(s.lookY,.316+.247*sink-.034*breath,give)
  s.open=(.636-.564*pressed)*give
  s.spread=mix(s.spread,.174+.416*rise-.49*fall,give)
  s.wingBeat=-.729*rise*give
  s.blink=.944*sink
  s.brace=.976*ramp(0,.206,age)*give
  s.reach=0
  return
 }
 // The upper arms catch up late. The wing on the leading side folds
 // against the shoulder while the trailing wing opens to check the turn.
 s.speed*=1-ramp(0,landing*.619,age)
 s.lookY+=.321*fall-.19*shift
 s.leanBack=(s.leanBack||0)*(1-.66*rise)+.187*rise-.403*fall+.183*loose
 s.stagger=(s.stagger||0)*(1-rise)+rise*(1.057-.811*loose)
 s.tiltAway=side*s.stagger
 s.arcTwist=(s.arcTwist||0)*(1-rise)+side*(.586*rise-.345*loose)
 s.crouch=clamp(s.crouch+.341*rise+.496*shift-.41*loose,0,1.3)
 s.flightBend=.27*rise-.17*loose
 s.spread=max(s.spread,.82*rise*(1-.89*fall))
 s.wingBeat=-.306*rise-.534*fall
 s.blink=max(s.blink,.89*fall)
 s.open=.077+.434*rise-.369*loose
 s.reach*=1-rise
 s.weave*=1-rise
 s.brace=clamp(.83*fall+.237*shift-.548*loose)
}

// Reduce the underside of the actual rotating skin to low points in
// 11 cm patches. Test the lowest patch and all neighbours on a slope.
const underside=new Int32Array(40*40)
function floorUnder(a,b,j){
 const pts=samplePose(a.skin,a),q=a.root.position
 let lowest=Infinity,at=-1
 underside.fill(-1)
 for(let i=0;i<pts.length;i+=3){
  const y=pts[i+1]
  if(y<lowest){lowest=y;at=i}
  if(y>lowest+.71)continue
  const x=clamp(Math.floor(20+(pts[i]-q.x)*9),0,39)
  const z=clamp(Math.floor(20+(pts[i+2]-q.z)*9),0,39)
  const slot=z*40+x,prev=underside[slot]
  if(prev<0||y<pts[prev+1])underside[slot]=i
 }
 let correction=-Infinity
 for(const i of underside){
  if(i<0||pts[i+1]>lowest+.64)continue
  const diff=j.land.ground(pts[i],pts[i+2],b.p.y+.369,.034)-pts[i+1]
  if(diff>correction){correction=diff;at=i}
 }
 return {correction,point:V(pts[at],pts[at+1]+correction,pts[at+2])}
}

export function settle(a,b,j,emit){
 const age=b.age
 if(!(age>.001))return
 const {side,push,special}=b.reaction,span=duration(b)
 const t=age/span,land=age-span
 const receive=ramp(-.021,1.044,t)
 const settle=ramp(0,.328,land)
 const recoil=bell(clamp(land/.226))
 const f=forward(b.enemy.yaw)
 const rollSide=side>0?1:-1
 const back=push.clone().multiplyScalar(.64).addScaledVector(f,-.36).setY(0).normalize()
 const axis=UP.clone().cross(back)
 // Tip around the pelvis, not the toes. Preserve the knockback velocity
 // from the motor and let the visible body tumble only as far as the
 // planted support and its available room allow.
 const spent=b.done?1:ramp(.687,.317,age)
 const tilt=special?-.143*spent:[1.141,.968,.897][b.kind]
 const rotation=Q().setFromAxisAngle(axis,tilt*(receive+.138*settle-.097*recoil))
 const twist=Q().setFromAxisAngle(f,(.319*receive+.165*settle-.147*recoil)*rollSide*(special?.347*spent:1))
 rotation.multiply(twist)
 const centre=a.local('hips').sub(a.root.position)
 const offset=centre.clone().sub(centre.applyQuaternion(rotation))
 const root=a.root
 root.quaternion.premultiply(rotation)
 const drift=back.clone().multiplyScalar(max(0,offset.dot(back)))
 offset.sub(drift).multiplyScalar(.634).addScaledVector(drift,.186)
 root.position.x+=offset.x;root.position.z+=offset.z
 const foot=floorUnder(a,b,j)
 const first=special?0:max(0,9.9*age*(span-age))
 const hop=special?0:max(0,9.9*land*(.136-land))
 root.position.y+=foot.correction*ramp(0,.082,t)*spent+first+hop+.002*receive
 root.updateMatrixWorld(true)
 if(t>=1&&a.plunge!==b.reaction){
  a.plunge=b.reaction
  emit('spirit',foot.point,{effect:'settle',kind:b.kind,energy:[.834,.802,1.08][b.kind],direction:push})
 }
}
