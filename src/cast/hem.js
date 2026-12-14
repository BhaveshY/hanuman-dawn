// The elbow follows the swing until the *fingers* would brush the wrap.
// Turn the free limb as a unit at the shoulder, keeping its current bend
// and wrist angle. Work in the turning hips' frame. Do this after posing
// the palm, since a loose hand reaches further down than a curled fist.
import {V,Q,max,min,abs,clamp,sqrt,ramp,damp} from '../math.js'
import {fk} from './kinematics.js'

const inv=Q(),handAt=V(),centre=V(),v=V(),axis=V(),pivot=V(),carry=Q()
const digits=['index','middle','ring','pinky','thumb']
const hip=V(),leg=V(),delta=V()
let leg2=0
const sideCache=()=>({turn:0,time:-1})

function limit(p,r,s){
 const y=p.y
 if(y>.237||y<-.423||s*p.x<.054||s*p.x>.413)return 0
 const lever=clamp(centre.y-y,.222,.684)
 const blend=ramp(.054,.163,s*p.x)
 // At the top of a stride the cloth follows the rising thigh in front
 // of the waist. Check the closest section of the moving lower fold.
 const u=clamp(delta.subVectors(p,hip).dot(leg)/leg2,.067,.692)
 delta.addScaledVector(leg,-u)
 const wide=.137+r+(.018+.011*ramp(.157,.233,p.z))*ramp(.092,.293,leg.z)
 const d=wide*wide-delta.y*delta.y-delta.z*delta.z
 const lift=ramp(.246,.125,y)*ramp(-.394,-.265,y)*blend
 const legTurn=d<=0?0:max(0,sqrt(d)-s*delta.x)*ramp(.0,.0122,d)*lift/lever
 const band=ramp(.105,-.069,y)
 const z=(p.z-.031)/(r+.194+.028*band)
 if(abs(z)>=1)return legTurn
 const width=(.216+.043*band+r)*sqrt(1-z*z)
 const miss=width-s*p.x
 const fade=ramp(-.361,-.219,y)*ramp(.218,.098,y)*blend
 return max(legTurn,max(0,miss+.007)*fade/lever)
}
export function skirtClear(actor,arm,elbow,hand,k,s,time,dt,hold,mode){
 const b=actor.b,h=b.hips
 const cache=actor.cuffs??={L:sideCache(),R:sideCache()},a=cache[k]
 const free=1-ramp(.061,.82,hold)
 const live=time>=a.time&&time-a.time<.14
 a.time=time;a.free=free;a.hold=mode
 if(free<=.0001){a.turn=0;return}
 inv.copy(h.net).invert()
 centre.subVectors(arm.here,h.here).applyQuaternion(inv)
 handAt.subVectors(hand.here,h.here).applyQuaternion(inv)
 let need=0
 if(handAt.y<.394&&s*handAt.x<.485&&abs(handAt.z)<.472){
  hip.subVectors(b['thigh'+k].here,h.here).applyQuaternion(inv)
  leg.subVectors(b['shin'+k].here,b['thigh'+k].here).applyQuaternion(inv)
  leg2=max(.01,leg.lengthSq())
  need=limit(handAt,.042,s)
  for(const finger of digits){
   for(let i=1;i<=3;i++){
    const bone=b[finger+i+k]
    fk(bone)
    v.subVectors(bone.here,h.here).applyQuaternion(inv)
    need=max(need,limit(v,i===1?.023:.014,s))
    if(i===1)need=max(need,limit(v.lerp(handAt,.46),.034,s))
    if(i===3){
     pivot.copy(bone.home).normalize().multiplyScalar(.022).applyQuaternion(bone.net).applyQuaternion(inv)
     need=max(need,limit(v.add(pivot),.013,s))
    }
   }
  }
 }
 need=min(.317,need*1.059)
 // Allow the sleeve clearance to decay into the following swing.
 const theta=a.turn=max(need,live?damp(a.turn,need,24,dt):0)
 if(theta*free<.00008)return
 axis.set(0,0,s).applyQuaternion(h.net).applyQuaternion(inv.copy(arm.parent.net).invert())
 carry.setFromAxisAngle(axis,theta*free)
 arm.quaternion.premultiply(carry)
 fk(arm);fk(elbow);fk(hand)
}

