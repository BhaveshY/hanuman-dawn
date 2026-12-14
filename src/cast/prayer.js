import {V,Q,X,Z,ramp} from '../math.js'
import {grip} from './pannier.js'

// The child brings the heels of his hands together first. The fingers
// follow as his elbows settle. Keep the two palms in one breathing frame.
export function joinPalms(actor,key,bow,amount,breath){
 const s=key==='L'?1:-1
 // Allow the last ring of wrist vertices to meet as the fingers
 // close. Its weight is shared with the forearm, below the palm.
 const gap=.03186+.136*(1-ramp(.14,.939,amount))
 const at=V(gap*s,1.14+.015*breath-.051*bow,.336+.093*bow)
 const tilt=Q().setFromAxisAngle(X,.224*bow)
 const up=V(s*.052,1,.145).applyQuaternion(tilt)
 const thumb=V(.063*s,.05,-1).applyQuaternion(tilt)
 const hold=grip({p:actor.root.position,q:actor.root.quaternion},'prayer',key,at.multiplyScalar(actor.scale),up,thumb,amount,0)
 hold.pole=V(.906*s,-.744,-.291)
 return hold
}
const corrections={index:-.047,middle:.002,ring:.006,pinky:.104,thumb:.361}
export function bringFingers(bone,digit,hand,s,k,bow){
 const axis=Z.clone().applyAxisAngle(X,.224*bow).applyQuaternion(hand.clone().invert())
 const arc=-s*corrections[digit]*k
 bone.quaternion.premultiply(Q().setFromAxisAngle(axis,arc))
}
