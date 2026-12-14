// An impact pushes a moving root. Each foot remembers its own point
// in the clearing. One leg gathers under the weight before the other
// can leave. Only the long bound into a finisher has a flight phase.
import {V,PI,sin,max,min,ramp,mix,clamp,abs,direction,deltaAngle} from '../math.js'

function plant(actor,k){
 const p=actor.local('foot'+k),yaw=direction(p,actor.local('toe'+k))
 return {p,yaw}
}
export function catchStep(a,b,trial,j){
 const h=trial.reaction
 if(!h||h.blocked||h.special||trial.done||b.air||b.hop>.02||a.placed!==b){
  a.braceStep=null;return
 }
 const t=j.time-h.now-h.hold
 if(t>.102&&a.braceStep?.hit!==h){a.braceStep=null;return}
 if(a.braceStep?.hit!==h){
  // Read the feet on the last fully posed frame, before the next
  // integration of the body moves the actor's transform.
  const L=plant(a,'L'),R=plant(a,'R')
  const roll=h.side||0,long=trial.mode==='stagger'
  if(trial.mode==='feint'||trial.mode==='slip')return
  const speed=b.v.length(),energy=clamp(speed/5.67)
  const towards=L.p.clone().sub(R.p).dot(b.v)
  let first=(abs(towards)>.121?towards:roll)>=0?'L':'R'
  const lift=f=>f.p.y-j.land.ground(f.p.x,f.p.z,b.p.y+.226,.046)
  const height=lift(L)-lift(R)
  if(abs(height)>.074)first=height>0?'L':'R'
  const launch=ramp(3.66,4.76,speed/a.scale)
  const time=long?.282:mix(.193,.125,energy)+.051*launch
  const span=time+mix(.166,.22,energy)
  const free=long?.063:min(time,.427*a.scale/max(.1,speed))
  a.braceStep={hit:h,L,R,first,energy,time,span,long,free,
   height:long?.096:.064+.043*energy,sign:first==='L'?1:-1}
 }
 const q=a.braceStep
 q.t=t
 // Leave the two prints in the clearing through the pause that follows
 // impact. A new stride can take them over once the actor moves again.
 if(t>q.time+.055&&b.speed>3.53&&!q.long)q.release??=t
 if(t>=q.span){
  q.bearing??=b.yaw
  if(b.speed>.318||abs(deltaAngle(q.bearing,b.yaw))>.266)q.release??=t
 }
 if(q.release!=null&&t>q.release+.125)a.braceStep=null
}
export function pressStep(a,state){
 const q=a.braceStep
 if(!q||q.t<0)return
 const {time,span,sign,long,energy,t}=q
 if(t<q.free){
  // A turn or an interrupted run can bring the planted foot across
  // the centreline. Let the heel leave just before the knee runs out
  // of room. The other leg is already on its way to the next support.
  const p=a.modelPoint(q[q.first==='L'?'R':'L'].p)
  const reach=Math.hypot(p.x+sign*.17,p.z-.018)
  if(-sign*p.x<.129||reach>.312)q.free=t
 }
 const out=q.out=q.release==null?1:ramp(q.release+.125,q.release,t)
 if(out<=0)return
 const brace=ramp(.004,time,t)*ramp(span+.088,time,t)
 const carry=ramp(.018,time*.718,t)*ramp(span,.265,t)
 state.backstep=q
 state.speed*=1-out
 state.crossStep=(state.crossStep||0)+sign*(.056*brace-.025*carry)*energy
 state.drive=(state.drive||0)+.039*carry*energy
 const airborne=ramp(q.free-.04,q.free+.03,t)*ramp(time+.087,time-.025,t)
 const fly=ramp(.009,.087,time-q.free)*airborne
 state.crouch+=((long?.176:.107)*brace-(long?.461:.271)*fly)*energy
}
// Set in ankle space before terrain fitting. The transfer and step
// events go through the same contact test as normal locomotion.
export function fallFoot(a,state,k,goal,leg,angle,yaw,rest){
 const q=state.backstep,f=q[k],first=k===q.first
 const {time,span,long,energy,t}=q,root=a.root
 const begin=first?0:q.free
 const end=first?time:span
 const u=clamp((t-begin)/(end-begin))
 const lift=sin(PI*u)
 const handover=q.out
 const ease=ramp(0,1,u)
 const sign=k==='L'?1:-1
 const stance=V(sign*.223,0,.018).multiplyScalar(a.scale).applyQuaternion(root.quaternion).add(root.position)
 if(!f.stop){
  // Estimate the remaining travel while airborne. Commit once on
  // arrival so the plant stays still even as the shoulders turn.
  const velocity=state.velocity
  const remain=clamp(velocity.length()/(long?30:28),0,.136)
  const goal=stance.clone().addScaledVector(velocity,remain)
  if(u>=1)f.stop={p:goal,yaw:root.rotation.y+sign*.095}
  f.aim=goal
 }
 const aim=f.stop?.p||f.aim
 const heading=f.stop?.yaw??root.rotation.y+sign*.095
 const world=f.p.clone().lerp(aim,ease)
 const local=a.modelPoint(world)
 const fixed=deltaAngle(root.rotation.y,f.yaw+deltaAngle(f.yaw,heading)*ease)
 const drift=first?.087:.059
 local.x+=sign*drift*energy*lift
 local.x=sign*clamp(sign*local.x,.034,.689)
 local.z=clamp(local.z,-.601,.611)
 const previous=ramp(.128,0,t)*max(0,f.p.y-state.groundAt(f.p)-rest*a.scale)
 const high=q.height*(first?1.12:1)
 local.y=.0652+high*lift+previous/a.scale
 const rolled=(.29-.18*ease)*lift
 const footAngle=mix(angle,rolled,handover)
 goal.lerp(local,handover)
 const loaded=handover>.915&&lift<.045&&previous<.015
 leg.active=false;leg.released=1;leg.spring=null
 if(loaded&&u===0)(a.contact??={})[k]=true
 return {angle:footAngle,yaw:mix(yaw,fixed,handover),loaded,
  fixed:loaded?{p:world.setY(state.groundAt(world))}:null}
}

// The shoulder follows the contact, the thorax takes the load, then the
// pelvis carries it onto the receiving leg. A second blow can interrupt
// the recovery. The following motion decays on the same side of neutral.
export function takeBlow(pose,hit,kind,now){
 const age=now-hit.now-hit.hold
 if(age>.685)return
 const {blocked,side,heavy,special,charged,combo,high}=hit
 const rise=charged?.128:heavy?.111:blocked?.057:.083
 const hold=charged?.057:heavy?.042:.017
 const span=blocked?.234:special?.389:charged?.559:heavy?.492:.407
 const impulse=(lead,end,delay=0,plateau=hold)=>ramp(delay,lead,age)*ramp(end,lead+plateau,age)
 const snap=impulse(.049,.192,-.006,.008)
 const load=impulse(rise,span,-.003)
 const lag=impulse(rise+.041,span+.052,.014)
 const absorb=impulse(rise+.098,span+.101,.043)
 const power=min(1.181,hit.jolt*[1.161,1.044,.934][kind])
 const lift=clamp((high+.14)*1.13)
 const cross=combo===1&&!charged?1:0
 const trail=power*lag
 const twist=power*side*load
 pose.blow*=ramp(-.004,.051,age)*(blocked?.338:.774)
 pose.blink=max(pose.blink,snap)
 pose.arcTwist=(.593+.228*cross+.089*(1-lift))*twist
 pose.roll=(.194+.072*lift)*twist
 pose.yield=(.059*load-.026*absorb)*power
 pose.stagger=trail*(blocked?.29:.842)
 pose.tiltAway=side*pose.stagger
 pose.leanBack=(.154+.237*lift-.067*cross)*power*load
 pose.flinch=(.253+.147*lift)*side*power*(snap-.159*lag)
 pose.crouch+=(.129+.107*(1-lift))*absorb*power
 pose.roar=max(pose.roar,trail)
 pose.reach=clamp(pose.reach-.245*load*power)
 pose.spread=clamp(pose.spread+.53*pose.stagger)
 pose.spines+=.218*trail
 pose.weave*=1-clamp(.88*load*power)
 if(!blocked&&!special&&cross){
  // The return stroke catches the exposed side lower down. The
  // creature curls over that side, pulls one arm across its belly
  // and lets the farther shoulder lead the turn away.
  const inside=power*impulse(.164,.554,.018,.052)*(1-.563*lift)
  const curl=inside*(kind===2?1.27:kind===0?1:.86)
  pose.leanBack-=.307*curl
  pose.yield-=.053*curl
  pose.roll+=.267*side*curl
  pose.arcTwist+=.151*side*curl
  pose.crouch+=.497*curl
  pose.stagger*=1-.626*curl
  pose.tiltAway=side*pose.stagger
  pose.tuck=.716*curl
  pose.lookY+=.302*curl
  pose.guardRibs=curl
  pose.shieldSide=side
 }
 if(blocked){
  pose.deflect=impulse(.073,.277,-.009)
  pose.shieldSide=side
 }
}

