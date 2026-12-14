import {V,Q,M,UP,cos,sin,max,ramp,bell,mix} from '../math.js'
import {breach,contact} from './cues.js'
import {interpolate} from './curve.js'
import {lift,wake,cup,reach,brace,heel,pitch} from './air.js'
import {ankleHeight} from '../cast/sole.js'
import {clothHands} from './fold.js'
import {palmBind} from '../cast/pannier.js'

// The pins of the paper figure give way to the same skeleton used in
// the valley. Everywhere on the arc we solve the toes, knees, wrists
// and elbows in model coordinates, then articulate the fingers.
// Land directly in the staggered stance of the greeting. Both heels
// follow arcs about the ball joints. On the first turn to Anjana each
// footprint is handed to the gait solver until that foot leaves the floor.
export const restYaw=Math.PI-.43
const bearing=2.766
const lead=V(.153,0,.211)
const rear=V(-.144,0,-.241)
const setback=lead.clone().sub(V(.182,0,.129))
const stance=(p,yaw)=>({...p.clone().applyAxisAngle(UP,bearing-restYaw),yaw:yaw+bearing-restYaw})
export const greetingFeet={L:stance(lead,.111),R:stance(rear,-.22),lower:.038}
const bind=['R','L'].map(palmBind)
function face(finger,palm,right){
 const z=finger.normalize(),y=V().crossVectors(z,palm).normalize().multiplyScalar(right?1:-1)
 const x=V().crossVectors(y,z)
 return Q().setFromRotationMatrix(M().makeBasis(x,y,z)).multiply(bind[right?0:1])
}
// When the paper gives way his hands sweep down to his waist.
// The elbows fold behind his ribs while he tucks both feet, then the
// right hand passes the knees and opens to brace on the courtyard.
// Time, shoulder ray, reach, elbow pole, roll relative to the forearm.
const rightArm=[
 [.18,-.783,-.123,.505,.866,-.43,-1,-.28,1.39],
 [.342,-.788,-.287,.415,.883,-.63,-1,-.518,1.124],
 [.461,-.618,-.631,.195,.894,-.748,-.361,-.971,.711],
 [.594,-.497,-.891,.003,.852,-.708,-.348,-.914,.747],
 [.735,-.362,-.912,-.183,.777,-.613,-.258,-1,.962],
 [.874,-.347,-.867,.109,.747,-.564,-.139,-1,.847],
 [1.029,-.461,-.736,.636,.81,-.768,-.401,-.738,.56],
 [1.168,-.529,-.715,.685,.938,-1,-.318,-.621,.295],
 [1.369,-.528,-.86,.494,.985,-1,.123,-.623,.151]
]
const leftArm=[
 [.184,.715,.052,.597,.858,.41,-1,-.529,1.39],
 [.339,.801,-.054,.369,.861,.64,-1,-.527,1.077],
 [.471,.821,-.462,-.039,.909,.652,-.871,-1,.637],
 [.597,.572,-.835,-.263,.84,.767,-.456,-1,.652],
 [.737,.396,-.839,-.429,.791,.528,-.173,-1,.898],
 [.875,.452,-.871,-.391,.87,.481,-.284,-1,.972],
 [1.038,.577,-.877,-.241,.9,.683,-.188,-1,.787],
 [1.224,.696,-.629,-.371,.889,.831,-.214,-.951,.368],
 [1.397,.792,-.161,-.494,.931,.74,.141,-.739,.15]
]
// The cloth takes his full weight. The feet trail behind him, then one
// knee comes through before the other. He only needs his soles on arrival.
// Coordinates in the scale of the rig (left first), plus ankle pitch.
const stepThrough=[
 [-2.35,.098,.16,-.176,.683,-.142,.176,-.229,.794],
 [-1.537,.139,.106,-.151,.719,-.12,.148,-.237,.846],
 [-1.19,.153,.102,-.076,.759,-.118,.155,-.215,.863],
 [-.871,.173,.129,-.128,.656,-.138,.147,-.211,.773],
 [-.335,.148,.11,-.028,.815,-.142,.177,-.242,1.01],
 [0,.17,.167,.051,.741,-.137,.151,-.219,1.079],
 [.146,.204,.237,.066,.58,-.154,.154,-.245,1.097],
 [.247,.234,.313,.08,.431,-.16,.19,-.293,1.146],
 [.302,.233,.332,.116,.414,-.163,.226,-.34,1.179],
 [.439,.217,.385,.132,.512,-.149,.233,-.392,1.216],
 [.625,.198,.42,.134,.599,-.165,.365,-.214,1.086],
 [.789,.196,.449,.209,.458,-.198,.404,-.054,.828],
 [.965,.163,.391,.241,.196,-.174,.358,-.127,.773],
 [1.162,.151,.234,.178,-.083,-.172,.238,-.355,.884],
 [1.402,.146,.074,.089,.023,-.168,.163,-.49,.949]
]
// A trail of eight points behind the sacrum, read from base to tip.
// The ordinary tail solver still enforces length and responds to contact.
const streamer=[
 [-.067,-.027,-.241],[-.077,-.063,-.429],[-.036,-.079,-.609],
 [.09,-.057,-.791],[.281,.061,-.89],[.482,.218,-.901],
 [.637,.194,-.77],[.661,-.084,-.642]
]
const fold={index:.819,middle:.895,ring:.947,pinky:.95,thumb:.851}
export class Skyward{
 constructor(t,yaw=2.766){
  this.u=t-breach;this.h=t-contact
  const h=this.h
  this.step=ramp(-.035,-.171,h)
  this.compression=ramp(-.034,.112,h)*ramp(.56,.104,h)
  this.earth=ramp(-.251,.084,h)*ramp(.481,.194,h)
  this.heading=bearing-yaw
  this.lower=greetingFeet.lower*ramp(.308,.513,h)
  this.gather=ramp(-.536,-.202,h)*ramp(.577,.302,h)
  this.offset=setback.clone().multiplyScalar(this.gather).applyAxisAngle(UP,this.heading)
  this.pinned=(2.766-yaw)*ramp(-.031,.076,h)*ramp(.328,.221,h)
  this.palmLoad=ramp(-.103,.065,h)*ramp(.3,.191,h)
  this.balance=ramp(.374,-.063,h)
 }
 tail(points,base){
  if(this.u<.14||this.h>.75)return
  for(let i=1;i<=8;i++){
   const k=i/8,u=this.u-.179*k
   const take=ramp(.14,.841,u)*ramp(.75,.302,this.h)
   const arc=ramp(.387,1.241,u)
   const [x,y,z]=streamer[i-1]
   const delay=bell((u-.214)/.871)
   const lift=bell((u-1.062)/.597)
   // The base pitches up with the pelvis. The last third keeps falling
   // while the hand takes load, then follows the rebound of the hips.
   const dip=ramp(-.193,.116,this.h)*ramp(.59,.329,this.h)
   const tip=k*(-.251*delay+.079*lift)-.263*dip*ramp(.387,1,k)
   const root=.081*ramp(.463,.168,k)*this.compression
   const swing=V(x,base+y+root+tip,z)
   const turn=.989*(1-arc)+.022*lift
   const c=cos(turn),s=sin(turn)
   swing.x=c*x+s*z
   swing.z=c*z-s*x
   points[i].lerp(swing,take)
  }
 }
 leg(actor,s,k,p,pole,angle,step){
  const u=this.u,h=this.h,r=this.step
  const left=s>0
  if(r>.001){
   const path=interpolate(stepThrough,u)
   const k=left?0:4
   p.lerp(V(path[k],path[k+1],path[k+2]).add(this.offset),r)
   pole.lerp(V(left?.289:-.268,.376,1),r)
   angle=mix(angle,path[k+3],r)
  }
  if(r>0)step.yaw=mix(step.yaw,left?.071:-.104,r)
  // Both balls of the feet stay on the same pair of stones as the
  // heels lower. Roll around the toe hinge with the measured foot
  // geometry, then finish at the unmodified standing pose.
  const approach=left?ramp(-.333,-.035,h):ramp(-.298,-.016,h)
  if(approach>0){
   const f=left?.262*ramp(.043,-.055,h):.631*ramp(.463,.213,h)
   const pad=actor.b['toe'+k].home
   const aim=(left?lead:rear).clone()
   const turn=greetingFeet[k].yaw+restYaw-bearing
   const toe=V(0,0,pad.z*(1-cos(f))-pad.y*sin(f)).applyAxisAngle(UP,turn)
   aim.add(toe).applyAxisAngle(UP,this.heading)
   p.x=mix(p.x,aim.x,approach)
   p.z=mix(p.z,aim.z,approach)
   step.yaw=mix(step.yaw,this.heading+turn,approach)
   angle=mix(angle,f,approach)
   step.flex=-f*approach
   const sole=ankleHeight(actor,k,angle,step.flex)
   const fall=left?ramp(-.154,.001,h):ramp(-.109,.044,h)
   const air=left?0:.051*approach*ramp(.044,-.043,h)
   p.y=mix(p.y,sole,fall*ramp(.693,.63,h))+air
   const forward=left?V(.57-.496*ramp(.174,.336,h),.799,1):V(-.399,-.957,.844)
   pole.lerp(forward,approach*ramp(.499,.293,h))
  }
  return angle
 }
 arm(s,shoulder,length,target,elbow,curl){
  const r=this.balance,u=this.u
  const right=s<0
  const step=this.earth
  if(r>.001){
   const [x,y,z,reach,px,py,pz,roll]=interpolate(right?rightArm:leftArm,u)
   const goal=V(x,y,z).setLength(reach*length).add(shoulder)
   target.lerp(goal,r)
   elbow.lerp(V(px,py,pz),r)
   this.roll=roll*ramp(.36,.143,this.h)
   curl=mix(curl,.134,r)
  }
  if(step>.001){
   const follow=ramp(.087,.501,this.h)
   const trailing=V(.764,-.434,-.411).lerp(V(.773,.198,-.696),ramp(-.127,.124,this.h)).lerp(V(.466,-.826,.451),follow)
   trailing.setLength(length*(.971-.106*follow)).add(shoulder)
   // The wrist rises over the pads before the last finger lets go.
   const unload=ramp(.2,.324,this.h)
   const roll=sin(.182*ramp(.202,.307,this.h))*.146
   const goal=right?V(-.296,heel+roll+.119*unload,.304).add(setback).applyAxisAngle(UP,this.pinned):trailing
   target.lerp(goal,step)
   elbow.lerp(V(s,right?-.46:.556-.734*follow,-.57),step)
   curl=mix(curl,right?.011:.341,step)
  }
  // Sweep the hands outside the rising knees before the palms join.
  const part=bell((this.h-(right?.251:.203))/(right?.267:.317))
  if(part>0){
   target.x+=s*(right?.089:.153)*part
   target.z+=part*(right?.079:.031)
   elbow.x+=s*.238*part
  }
  // A hard reach limit straightens an elbow in one frame, then pops
  // it back as the chest rises. Ease toward extension before the limit.
  // Keep the loaded palm exactly on the ground during the crouch.
  const h=this.h
  const support=right?ramp(.083,.096,h)*ramp(.247,.199,h):0
  const d=target.clone().sub(shoulder)
  const l=d.length()/length
  if(l>.873&&h>-.31){
   const extend=.873+.111*(1-Math.exp(-((l-.873)/.111)))
   const ease=ramp(-.31,-.183,h)*ramp(.539,.389,h)*(1-support)
   target.addScaledVector(d,ease*(extend/l-1))
  }
  return curl
 }
 // Relax the grip as the folded edge escapes. The fingers curl as the
 // elbows come through, then each fingertip opens ahead of contact.
 fingers(side,digit,i,bone){
  const u=this.u,h=this.h,front=side==='R'
  if(u<-.04){
   const ready=ramp(-2.127,-1.806,u)*ramp(-.043,-.377,u)
   if(ready){
    const pose=digit==='thumb'?clothHands[side].fingers:lift[side]
    bone.quaternion.slerp(pose[digit][i-1],ready)
   }
   return
  }
  const delay={index:0,middle:.019,ring:.044,pinky:.064,thumb:.029}[digit]+i*.008
  const arm=front?0:.104
  const w=ramp(.077+arm,.279+arm,u)*ramp(.577,.347,h)
  if(!w)return
  const spread=ramp(-.48,-.156,h)*ramp(.467,.243,h)
  const scoop=ramp(.373+delay,.641+delay,u)*ramp(1.192-delay,.801-delay,u)
  const q=lift[side][digit][i-1].clone()
  q.slerp((front?cup:wake)[side][digit][i-1],scoop*fold[digit]*(front?.758:.871))
  q.slerp(reach[side][digit][i-1],spread*(front?1:.807))
  if(front)q.slerp(brace.R[digit][i-1],ramp(-.163,.086,h)*ramp(.374,.204,h))
  bone.quaternion.slerp(q,w)
  if(digit==='thumb'){
   const v=u+(front?.027:-.036)
   bone.quaternion.slerp(clothHands[side].fingers.thumb[i-1],ramp(.356,.298,v))
  }
 }
 hand(side,hand){
  const front=side==='R',u=this.u
  // As his shoulders rise, roll the bracing palm off the paving
  // into the same local wrist frame as the standing character. A
  // second projection onto a falling forearm would wind the wrist up.
  if(front&&this.h>=.179){
   const turn=-.362+this.pinned
   const aim=pitch+.228*ramp(.202,.342,this.h)
   const rest=face(V(sin(turn)*cos(aim),-sin(aim),cos(turn)*cos(aim)),V(0,-1,0),true)
   const goal=hand.parent.net.clone().invert().multiply(rest)
   hand.quaternion.slerp(goal,ramp(.497,.251,this.h))
   return
  }
  let amount=front?this.balance:ramp(.564,.264,this.h)
  // Direct the knuckles along the solved forearm. Roll is measured
  // around that line, so the wrist cannot droop when the elbow rises.
  const finger=hand.here.clone().sub(hand.parent.here).normalize()
  const flow=ramp(.28,.513,u)*ramp(1.215,.863,u)
  finger.y+=flow*(front?.04:.036)
  finger.normalize()
  const stop=ramp(-.239,-.032,this.h)
  const sweep=ramp(.182,.346,this.h)
  const palm=front?V(0,-1,-.692*stop):V(-.847*sweep,-1+.875*sweep,-.119*stop)
  palm.applyAxisAngle(finger,(front?-1:1)*(this.roll||0))
  const release=ramp(-.151,.089,this.h)
  if(front&&release>0){
   const turn=-.362+this.pinned
   const aim=pitch+.153*ramp(.091,.057,this.h)
   finger.lerp(V(sin(turn)*cos(aim),-sin(aim),cos(turn)*cos(aim)),release)
   palm.lerp(V(0,-1,0),release)
   amount=max(amount,release)
  }
  const orientation=face(finger,palm,front)
  const goal=hand.parent.net.clone().invert().multiply(orientation)
  hand.quaternion.slerp(goal,amount)
 }
}
