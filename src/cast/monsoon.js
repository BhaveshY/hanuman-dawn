// Both arms follow one moving ornament. Drive the second palm from
// the solved first one, including clavicle travel and the fitted finger
// hollow. The two wrists are free to roll independently about that line.
import {V,Q,UP,Z,mix,ramp,clamp,spline,bell} from '../math.js'
import {shoulderReach,reach,fk,half} from './kinematics.js'
import {around,centre,slant} from './wind-hand.js'
import {Matrix4} from 'three'
import {grip} from './pannier.js'

const mirrored=d=>V(-d.x,d.y,d.z)
const leftPalm=mirrored(centre)
const leftAxis=mirrored(UP.clone().applyQuaternion(slant))
const closedLeft=Object.fromEntries(Object.entries(around).map(([k,pose])=>
 [k,pose.map(q=>Q().set(q.x,-q.y,-q.z,q.w))]))

// Right palm from shoulder, direction, shoulder rotation, lean,
// compression and balance. The knees and the tail follow separately.
const sequence=[
 [0,-.191,-.204,.251, -.756,.583,.192, -.31,-.033,.419,.483],
 [.088,.031,-.154,.402, .589,.633,.484, -.21,.065,.933,.236],
 [.13,.008,-.099,.423, .553,.72,.414, -.174,-.086,.686,.182],
 [.196,.078,.007,.423, .54,.823,.21, -.154,-.148,.09,.176],
 [.305,.129,.124,.383, .477,.897,.12, -.106,-.246,0,.207],
 [.411,.113,.171,.344, .399,.94,-.118, -.196,-.317,0,.258],
 [.486,.119,.172,.349, .412,.93,-.175, -.232,-.326,0,.266],
 [.54,.106,.183,.348, .468,.924,-.129, -.216,-.266,0,.313],
 [.606,.113,.137,.379, .455,.852,.149, -.118,-.103,0,.246],
 [.647,.099,.007,.381, .355,.717,.581, .052,.147,.081,.217],
 [.68,.077,-.143,.371, .228,.234,1, .201,.312,.106,.128],
 [.716,.058,-.251,.344, .199,-.256,1, .38,.413,.18,.073],
 [.776,.051,-.292,.234, .177,-.565,.903, .491,.346,.697,.023],
 [.824,.059,-.272,.24, .197,-.565,.916, .587,.197,.91,.011],
 [.879,.044,-.219,.286, .163,-.463,.943, .54,.136,.823,.027],
 [.935,-.106,-.179,.341, -.361,.083,.891, .26,.088,.644,.287],
 [1,-.169,-.218,.183, -.663,.727,.208, -.379,.086,.26,.367]
]
const arc=sequence[0].slice(1).map((_,i)=>sequence.map(r=>[r[0],r[i+1]]))
export function surge(s){
 let u=s.u
 const hit=s.contact
 if(hit){
  const t=(s.u-hit.u)*s.duration
  // The arms yield with the impact while the body continues to fall.
  u-=.017*ramp(.003,.051,t)*ramp(.156,.051,t)
 }
 const out=arc.map(row=>spline(row,u))
 if(hit){
  const fold=bell((s.u-hit.u)/.181)
  out[1]+=.026*fold
  out[2]-=.044*fold
  out[4]+=.073*fold
  out[7]-=.068*fold
 }
 return out
}
function orient(axis,d){
 const x=V().crossVectors(axis,d).normalize(),z=V().crossVectors(x,axis)
 return Q().setFromRotationMatrix(new Matrix4().makeBasis(x,axis,z))
}
const axes=[UP.clone().applyQuaternion(slant),leftAxis]
const neutral=axes.map((v,k)=>orient(v,V(k?.027:-.027,-.031,.051)).invert())
function roll(axis,dir,k){
 return orient(axis,dir).multiply(neutral[k])
}
export const link=.09
export function bracePalms(hero,state,marut){
 const {root,b}=hero,{a,special:u,weight}=marut.motion
 const take=ramp(.022,.115,u)*ramp(.956,.847,u)
 if(take<=0||!marut.hold||!state.gripPoints?.L)return
 const front=marut.hold,aside=state.gripPoints.L
 const axis=V(a[3],a[4],a[5]).normalize()
 const below=ramp(.526,.698,u)
 const high=ramp(.223,.451,u)*ramp(.661,.567,u)
 const guides=[V(1.11,.175+.413*high-.187*below,1.119-.757*below),V(-1.163,.075+.418*high,.987-.814*below)]
 const local=roll(axis,guides[0],0)
 const q=root.quaternion.clone().multiply(local)
 const shared=front.rotation.clone().multiply(marut.relative)
 front.rotation.slerp(q,take)
 front.relax=null
 front.pole.lerp(V(-1.372,-.882+1.063*high,.118),take)
 marut.relative=front.rotation.clone().invert().multiply(shared)
 const hold=grip({p:aside.p,q:root.quaternion},'wind','L',V(),Z,UP,weight,.85)
 hold.relax=null
 hold.pole=aside.pole.clone().lerp(V(1.117,-.872+1.161*high,-.107),take)
 hold.fingers=closedLeft;hold.fingerWeight=take*weight
 hold.solve=()=>{
  const hand=b.handR
  const actual=hand.net.clone().multiply(marut.relative)
  const d=UP.clone().applyQuaternion(actual)
  const offset=centre.clone().applyQuaternion(hand.net).add(hand.here)
  const p=root.localToWorld(offset.addScaledVector(d,link/hero.scale))
  hold.p.copy(aside.p).lerp(p,take)
  const slip=u>.82?ramp(.846,.861,u)*ramp(.921,.876,u):0
  hold.p.addScaledVector(V(.082,.038,.071).applyQuaternion(root.quaternion),bell(take))
  if(slip){
   // Peel the leading hand away across its own side. At full arm
   // extension an axial slide just pulls the knuckles together.
   const outward=V(.096,.02,.036).applyQuaternion(root.quaternion)
   hold.p.addScaledVector(outward,slip)
  }
  hold.rotation.copy(aside.rotation).slerp(root.quaternion.clone().multiply(roll(d,guides[1],1)),take)
  hold.at.copy(aside.at).lerp(leftPalm,take)
 }
 marut.pair=state.gripPoints.L=hold
}

// Kick up the hind heel on the rise. The other knee folds beneath the
// wrists, then both legs open in preparation for the ground.
export function riseLeg(state,side,ankle,angle){
 const u=state.monsoon
 const lift=ramp(.141,.27,u)*ramp(.806,.639,u)
 if(lift<=.001||state.ground)return angle
 const front=side>0
 const bend=bell((u-.174)/.5)
 const z=front?.024+.261*bend:-.263-.235*bend
 const t=V(side*(.153+.033*bend),front?.193+.188*bend:.207+.183*bend,z)
 ankle.lerp(t,lift)
 return mix(angle,front?.416+.143*bend:.813+.486*bend,lift)
}



// A moving shoulder can exhaust the reach of the far arm. Bring both
// palms in by the remaining distance. Never stretch a bone or the grip.
const originOf=(a,k,w)=>a.b['hand'+k].here.clone().add(w.clone().applyQuaternion(a.b['hand'+k].net))
function solve(a,k,p,q,pad,paired=true){
 const b=a.b,arm=b['upperArm'+k],low=b['foreArm'+k],hand=b['hand'+k]
 const wrist=p.clone().sub(pad.clone().applyQuaternion(q))
 const hinge=low.here.clone().sub(arm.here)
 const aim=hand.here.clone().sub(arm.here).normalize()
 hinge.addScaledVector(aim,-hinge.dot(aim))
 if(hinge.lengthSq()<.000017)hinge.set(k==='L'?.82:-.82,-.714,-.511)
 if(!paired)shoulderReach(b['shoulder'+k],arm,low,hand,wrist,1)
 reach(arm,low,hand,wrist,hinge)
 hand.quaternion.copy(low.net).invert().multiply(q)
 fk(hand)
 half(b['shoulderHalf'+k],arm);half(b['elbow'+k],low)
 half(b['foreArmTwistA'+k],hand,.34);half(b['foreArmTwistB'+k],hand,.69)
 b['shoulder'+k].updateMatrixWorld(true)
 return originOf(a,k,pad)
}
function pairUp(hero,right,axis){
 const ql=hero.b.handL.net.clone(),qr=hero.b.handR.net.clone()
 const separation=axis.clone().multiplyScalar(link/hero.scale)
 for(let i=0;i<3;i++){
  const want=right.clone().add(separation)
  const left=solve(hero,'L',want,ql,leftPalm)
  if(left.distanceToSquared(want)<1.e-7)break
  right=solve(hero,'R',left.sub(separation),qr,centre)
 }
}
export function steady(hero,rod){
 if(!(rod.pair?.fingerWeight>.996))return
 const axis=UP.clone().applyQuaternion(hero.b.handR.net.clone().multiply(rod.relative))
 const right=originOf(hero,'R',centre)
 const delta=originOf(hero,'L',leftPalm).sub(right).addScaledVector(axis,-link/hero.scale)
 if(delta.lengthSq()>1.e-6)pairUp(hero,right,axis)
}

export function plant(hero,rod,end,distance){
 // Redirect both hands together. The minimum rotation is about the
 // wrist. Only the residual radial error has to travel up the two arms.
 const tip=hero.modelPoint(end)
 const r=hero.b.handR
 const d=distance/hero.scale
 const axis=UP.clone().applyQuaternion(r.net.clone().multiply(rod.relative))
 const from=originOf(hero,'R',centre).addScaledVector(axis,d).sub(r.here).normalize()
 const to=tip.clone().sub(r.here).normalize()
 const rotation=Q().setFromUnitVectors(from,to)
 const gain=clamp((rod.pair?.fingerWeight>.996?1.425:.839)/Math.max(.00001,rotation.angleTo(Q())))
 const swing=Q().slerp(rotation,gain)
 axis.applyQuaternion(swing)
 const q=r.net.clone().premultiply(swing)
 const paired=rod.pair?.fingerWeight>.996
 const right=solve(hero,'R',tip.addScaledVector(axis,-d),q,centre,paired)
 if(paired){
  const left=hero.b.handL.net.clone().premultiply(swing)
  hero.b.handL.net.copy(left)
  pairUp(hero,right,axis)
 }
}

