// Forward transforms and two-bone articulation, shared by every rig.
// All positions and pole vectors are in the actor's rest-unit space.
import * as T from 'three'
import {V,Q,abs,clamp,sqrt,max,ramp} from '../math.js'
import {clearHinge} from './climber.js'
const neutral=Q()
const euler=new T.Euler()
export function fk(t){
 if(t.parent.isBone){
  t.net.copy(t.parent.net).multiply(t.quaternion)
  t.here.copy(t.position).applyQuaternion(t.parent.net).add(t.parent.here)
 }else{t.net.copy(t.quaternion);t.here.copy(t.position)}
}
export function rotate(t,x=0,y=0,z=0){
 t.quaternion.setFromEuler(euler.set(x,y,z,'YXZ'));fk(t)
}
export function half(helper,src,weight=.5){if(helper)helper.quaternion.copy(neutral).slerp(src.quaternion,weight)}
export function swivel(bone,from,to){
 const d=to.clone().normalize().applyQuaternion(bone.parent.net.clone().invert())
 bone.quaternion.setFromUnitVectors(from.clone().normalize(),d)
 fk(bone)
}
// In a low twisting stance the pelvis can turn past a planted foot.
// Open the raised knee around the hip-to-ankle line before the inside
// of the thigh reaches the fixed knot at the centre of the belt.
function clearKnot(leg,axis,along,rise,pole){
 if(rise<.024)return
 const hip=leg.parent.net,sign=Math.sign(leg.position.x)
 const knee=axis.clone().multiplyScalar(along).addScaledVector(pole,rise)
  .applyQuaternion(hip.clone().invert()).add(leg.position)
 const tuck=ramp(.14,.293,knee.z)*ramp(-.32,-.18,knee.y)
 const gap=.031+.12*tuck+.056*ramp(-.222,.143,knee.y)-sign*knee.x
 if(!tuck||gap<=-.04)return
 // Ease the first contact and retain a little lateral movement as
 // the knee rises past the hem. A fixed stop flattens the whole arc.
 const lift=.958*tuck*(gap<.04?(gap+.04)**2/.16:gap)
 const side=V(sign,0,0).applyQuaternion(hip)
 const x=pole.dot(side),y=V().crossVectors(axis,pole).dot(side)
 const arc=Math.atan2(y,x)
 const limit=Math.acos(clamp((x+lift/rise)/max(.001,Math.hypot(x,y)),-1,1))
 pole.applyAxisAngle(axis,Math.sign(arc)*clamp(abs(arc)-limit,0,.96))
}
// Two-bone solve. The bend plane is chosen anatomically, even when reaching
// across the body. Roll helpers share shoulder, elbow, wrist and knee motion.
export function reach(A,B,C,end,pole,keep=0,actor,state,arm=false){
 const a=B.position.length(),b=C.position.length()
 fk(A)
 const d=end.clone().sub(A.here),L=clamp(d.length(),abs(a-b)+.002,a+b-.0004)
 d.normalize();pole.addScaledVector(d,-pole.dot(d)).normalize()
 // A folded knee can briefly point straight at its preferred pole.
 // Carry the bend plane with the limb to avoid the 180° reversal there.
 if(keep>0&&A.lastPlane){
  const n=A.lastPlane.applyQuaternion(Q().setFromUnitVectors(A.lastAxis,d))
  const diff=Math.atan2(d.dot(V().crossVectors(n,pole)),clamp(n.dot(pole),-1,1))
  const roll=11.46*keep
  pole.copy(n).applyAxisAngle(d,clamp(diff,-roll,roll)).normalize()
 }
 const run=(a*a+L*L-b*b)/(2*L),rise=sqrt(max(0,a*a-run*run))
 if(state?.trunk||state?.bracing)clearHinge(actor,state,A,d,run,rise,pole,arm)
 else if(!arm&&state?.monsoon!=null&&actor?.tassel&&(A===actor.b.thighL||A===actor.b.thighR))clearKnot(A,d,run,rise,pole)
 if(keep>0){
  A.lastPlane=pole.clone();A.lastAxis=d.clone()
 }else A.lastPlane=null
 const v=d.clone().multiplyScalar(run).addScaledVector(pole,rise)
 swivel(A,B.position,v)
 swivel(B,C.position,d.multiplyScalar(L).sub(v))
 fk(C)
}
// Let the shoulder blade glide around the ribs before the elbow reaches
// full extension. Intersect the actual upper-arm and clavicle reach arcs.
export function shoulderReach(sh,arm,elbow,hand,wrist,weight){
 const d=wrist.clone().sub(sh.here),L=d.length(),a=arm.home.length()
 const span=elbow.home.length()+hand.home.length()-.007
 if(L<.01||arm.here.distanceTo(wrist)<span)return
 d.divideScalar(L)
 const axis=arm.here.clone().sub(sh.here).normalize()
 const angle=Math.acos(clamp(axis.dot(d),-1,1))
 const limit=Math.acos(clamp((L*L+a*a-span*span)/(2*a*L),-1,1))
 const swing=clamp(angle-limit,0,.967)*weight
 if(swing<.0001)return
 const turn=Q().setFromAxisAngle(V().crossVectors(axis,d).normalize(),swing)
 sh.quaternion.premultiply(sh.parent.net.clone().invert().multiply(turn).multiply(sh.parent.net))
 fk(sh);fk(arm)
}
export function worldSpace(t,x,y,z){
 t.quaternion.copy(t.parent.net).invert().multiply(Q().setFromEuler(euler.set(x,y,z,'YXZ')))
 fk(t)
}
