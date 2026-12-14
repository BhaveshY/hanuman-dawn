// The cloth at the centre of Bal's waist hangs from its knot. Two
// articulated spans carry the original skinned, embroidered strip. Its
// first pivot follows the *deformed knot* on the same bones as the sash.
// The second pivots part-way down the fabric, inside the broad fold.
import {V,Q,X,UP as up,Z,abs,max,min,clamp,sin,cos,sqrt,ramp} from '../math.js'
import {fk} from './kinematics.js'

const knot=V(.006,.044,.226),bend=V(.014,-.105,.227)
const axisZ=Q(),axisX=Q(),axisY=Q(),aux=V()
const down=V(0,-1,0)

function fold(hinge,angle,side,twist){
 return hinge.copy(axisZ.setFromAxisAngle(Z,side))
  .multiply(axisX.setFromAxisAngle(X,-angle))
  .multiply(axisY.setFromAxisAngle(up,twist))
}
function seam(bone,anchor,pivot){
 // The bind bone is forward of the pleated cloth. A rotation about
 // that point would pull the upper edge out from under the knot.
 bone.position.copy(anchor).sub(aux.copy(pivot).applyQuaternion(bone.quaternion))
 fk(bone)
}
function joint(){
 return {p:0,v:0}
}
function move(k,to,w,z,dt,hit=0){
 // A stable implicit step, including large browser frames. Remove
 // inward velocity on contact so the knee cannot wind the spring up.
 const r=w*dt
 k.v=(k.v+r*w*(to-k.p))/(1+2*z*r+r*r)
 k.v=clamp(k.v,-7.2,7.2)
 k.p+=k.v*dt
 if(k.p<hit){k.p=hit;k.v=max(0,k.v)}
 return k.p
}
export function attachStrip(){
 return {rise:joint(),hang:joint(),tip:joint(),side:joint(),twist:joint(),push:0,
  at:V(),before:V(),speed:V(),delta:V(),q:Q(),gravity:V(),anchor:V(),hinge:V(),
  knee:V(),hip:V(),contact:V(),flight:0,ready:false,limit:0}
}
function knotPoint(f,b){
 const t=f.anchor.copy(knot).sub(b.spine.home)
 // The belt moves mostly with the hips. Match its seam at the knot.
 t.applyQuaternion(b.spine.quaternion).add(b.spine.home).lerp(knot,.888)
 return t
}
function sweep(f,b,rot){
 // Solve the upper tangent of the cloth over the advancing thigh.
 // The loose end can slide to one side of a knee. A tucked leap
 // loads both sides and lifts the full width of the strip.
 let contact=-.09,kick=0,anticipate=0
 for(const sign of [-1,1]){
  const side=sign<0?'R':'L'
  const hip=f.hip.copy(b['thigh'+side].here).sub(b.hips.here).applyQuaternion(rot)
  const knee=f.knee.copy(b['shin'+side].here).sub(b.hips.here).applyQuaternion(rot)
  const close=ramp(.307,.106,abs(knee.x-f.anchor.x))
  anticipate=max(anticipate,ramp(.191,.33,knee.z)*ramp(-.319,-.13,knee.y)*close)
  for(let i=1;i<=6;i++){
   const h=i/6,r=.123-.045*h*h
   const c=f.contact.lerpVectors(hip,knee,h).sub(f.anchor)
   if(c.z< -r||c.y<-.423)continue
   const width=.035+.018*h
   const x=max(0,abs(c.x-f.side.p*min(.267,max(.036,-c.y)))-width)
   if(x>=r)continue
   const depth=sqrt(max(0,r*r-x*x)),d=sqrt(c.y*c.y+c.z*c.z)
   if(d>.324+depth)continue
   let angle=Math.atan2(c.z,-c.y)+Math.asin(clamp(depth/max(.03,d)))
   if(c.y>0&&c.z<0)angle=-.09
   angle=clamp(angle,-.09,1.42)*ramp(.322+depth,.269+depth,d)*ramp(.0,.034,r-x)
   contact=max(contact,angle)
   kick-=.083*sign*clamp(angle+.17)*ramp(.025,.109,c.z+.081)
  }
 }
 f.limit=contact;f.lift=anticipate
 f.push=clamp(kick,-.221,.221)
}
export function flutter(actor,time,dt,run,squat,leap,mantle,profile){
 const {root,b}=actor,f=actor.strip??=attachStrip()
 const anchor=knotPoint(f,b)
 const now=f.at.copy(anchor).applyQuaternion(b.hips.net).add(b.hips.here)
  .multiplyScalar(actor.scale).applyQuaternion(root.quaternion).add(root.position)
 const fresh=!f.ready||dt>.15||now.distanceToSquared(f.before)>.356||time<f.time
 f.ready=true;f.time=time
 const rot=f.q.copy(b.hips.net).invert()
 sweep(f,b,rot)
 rot.multiply(auxQ.copy(root.quaternion).invert())
 f.gravity.copy(down).applyQuaternion(rot)
 // The strip reaches the rounded shoulder before the hands pull up.
 // Ease the contact in over the last reach, even on a slow climb.
 const left=mantle?0:profile?.finish?.()??Infinity
 const rollOver=mantle?mantle.braid&&mantle.u<.916&&mantle.guide.roll:left<.3&&profile.wood.roll
 let rim
 if(rollOver){
  rim=f.rim??={up:V(),normal:V(),side:V(),slide:V()}
  const p=aux.copy(b.hips.here).multiplyScalar(actor.scale).applyQuaternion(root.quaternion)
   .add(root.position).sub(rollOver.origin)
  rim.o=rollOver;rim.scale=actor.scale;rim.early=!mantle||mantle.u<.398
  // Keep the spans between adjacent nodes clear of the narrow ridges.
  rim.height=p.dot(rollOver.out)+.12*ramp(.126,.3,left)-.005
  rim.across=p.dot(rollOver.side)
  rim.s=p.dot(rollOver.up)
  rim.up.copy(rollOver.up).applyQuaternion(rot)
  rim.normal.copy(rollOver.out).applyQuaternion(rot)
  rim.side.copy(rollOver.side).applyQuaternion(rot)
  // The dhoti already fills the gap on the body side. Slide the
  // free strip up the ridge instead of packing it into the thighs.
  rim.slide.copy(rim.normal)
  rim.slide.z*=.83
  rim.slide.multiplyScalar(1/max(.51,rim.normal.dot(rim.slide)))
 }
 const h=clamp(dt,0,.056)
 if(fresh){
  f.before.copy(now);f.speed.set(0,0,0)
  for(const a of [f.rise,f.hang,f.tip,f.side,f.twist])a.p=a.v=0
 }
 const step=f.delta.subVectors(now,f.before).multiplyScalar(dt>.0001?1/dt:0)
 if(h>.0001){
  f.before.copy(now)
  step.sub(f.speed).clampLength(0,111*h)
  f.speed.addScaledVector(step,1-Math.exp(-19*h))
  step.multiplyScalar(1/h).applyQuaternion(rot)
 }
 const accel=clamp(-step.z/62,-1,1)
 const lateral=clamp(-step.x/58,-1,1)
 const wind=sin(time*2.9+.38*sin(time*1.77))
 const lift=.021+run*.113+.194*squat+.185*leap+.218*f.gravity.z+.136*accel+.018*wind
 // The fabric starts swinging over the outer thigh while his free
 // knee rises. It returns before the second foot takes the weight.
 const carry=rollOver&&mantle?ramp(.186,.326,mantle.u)*(1-ramp(.341,.588,mantle.u)):0
 const side=.17*lateral+.021*wind+.395*f.gravity.x+f.push+.846*carry
 const low=f.limit
 // On a running catch, carry the raised fold over the first knee.
 // As his weight settles on the stem the lower span can hang back
 // between his legs while the upper span stays outside the wrap.
 if(fresh||profile!==f.grip){
  f.grip=profile
  f.since=time
  f.tuck=profile?.strands&&!fresh?ramp(.234,.392,f.rise.p):0
 }
 const age=time-f.since
 const tuck=f.tuck*(1-ramp(.124,.2,age))
 const trail=profile?.strands?ramp(.016,.14,age)*(1-tuck)*(1-ramp(.01,.173,mantle?.u??0)):0
 const aim=clamp(max(lift,.566*low+.055,1.02*f.lift)-.151*trail,-.05+.037*trail,.979)
 // As the belt turns over, the loose end falls toward the chest.
 const inverted=ramp(.02,.93,f.gravity.y)
 const a=move(f.rise,max(aim,.675*tuck-.05,2.43*inverted-.05),25,.76,h,-.064)
 const c=move(f.side,side,20,.76,h,-.392)
 const roll=move(f.twist,clamp(.17*lateral+.39*c+.043*wind,-.37,.37),15,.61,h,-.47)
 const fall=.60*a+.19*f.gravity.z+.17*accel+.158*leap+.036*wind+.372*f.lift-.57*trail+1.49*inverted
 const tip=move(f.hang,fall,19,.742,h,max(-.094-.473*trail,a-.371-.216*trail))
 const s=move(f.tip,.76*c+.18*lateral+.036*cos(time*3.1),14,.62,h,-.478)
 const upper=b.fan0,lower=b.fan1
 fold(upper.quaternion,a,c,roll)
 seam(upper,anchor,f.hinge.copy(knot).sub(upper.home))
 const lowerRot=fold(f.q,clamp(tip,a-.59,a+.417),clamp(s,c-.38,c+.38),1.167*roll)
 lower.quaternion.copy(upper.quaternion).invert().multiply(lowerRot)
 const at=f.hinge.copy(bend).sub(upper.home)
 seam(lower,at,f.contact.copy(at).sub(lower.home))
 actor.tassel?.step(h,fresh,f.gravity,rim)
}
const auxQ=Q()

