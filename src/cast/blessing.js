import {Euler} from 'three'
import {V,Q,UP,clamp,sin,cos,mix,ramp,bell,max,deltaAngle} from '../math.js'

// The point of contact is in head space. A nod of the child's head
// moves the hand and the curl of the fingers together. At this roll,
// the curved tips sit on the forelock ahead of the sacred thread.
const touch=Q().setFromEuler(new Euler(-.66891,-2.49707,-1.14125,'YXZ'))
export function blessing(son,u,state){
 const head=son.b.head
 const k=ramp(.047,.354,u)*ramp(.746,.507,u)
 const high=bell(k),lower=ramp(.263,.362,u)*ramp(.618,.499,u)
 const tap=.003*bell((u-.367)/.119)
 const lift=(1-lower)*.134+tap
 const p=head.localToWorld(V(.01954,.29378+lift,.30994+.052*(1-lower)+tap))
 const rotation=head.getWorldQuaternion(Q()).multiply(touch)
 state.gripPoints={R:{side:'blessing',p,rotation,at:V(),strength:k,curl:.071,
  curve:V(-.079*high,.191*high,-.183*high),pole:V(-.784,-.132,-.419)}}
 state.leanIn=.127*k
 state.gesture='ask';state.amount=.46*(1-u)
 state.kneel=.81*ramp(.776,.516,u);state.joy=.98;state.ask=.59;state.open=.29
 state.blink=.71*bell((u-.404)/.127)
}

// Sample the heel and toe pads through the turn onto the ball of the
// rear foot. Coordinates come from the father's posed bare foot.
function floor(actor,state,x,z){
 if(!state.groundAt)return 0
 const q=V(x,0,z).multiplyScalar(actor.scale).applyQuaternion(actor.root.quaternion).add(actor.root.position)
 return (state.groundAt(q)-actor.root.position.y)/actor.scale
}
export function lowerBody(actor,state,sit){
 const b=actor.b,phase=ramp(.457,.805,sit)
 if(phase<=0)return
 const floorY=floor(actor,state,-.238,-.016)
 const y=.472+floorY
 b.hips.position.y=mix(b.hips.position.y,y,phase)
 b.hips.position.x=mix(b.hips.position.x,.053,phase)
}
function slideLeg(actor,state,s,goal,step,angle,u){
 const lead=s>0,root=actor.root,head=root.rotation.y
 const key=lead?'lead':'back'
 const hold=actor.greetingFeet??={}
 if(u<.55||!hold[key]){
  hold[key]={place:root.localToWorld(goal.clone()),turn:head+step.yaw}
 }
 const at=hold[key]
 if(u<.55)return angle
 // Weight transfers onto the rear toe pad. The knee can turn while
 // rising, but the pad itself stays in the same patch of dirt.
 const toe=lead?V():V(.012,0,.011)
 const spin=deltaAngle(head,at.turn)
 const yaw=mix(spin,clamp(spin,-.34,.34),ramp(.577,.746,u))
 const t=lead?ramp(.581,.803,u):ramp(.805,.878,u)
 const roll=lead?-.084*bell(t):1.215+.071*bell((u-.608)/.22)
 const bearing=lead?0:1
 const start=actor.root.worldToLocal(at.place.clone())
 start.add(toe.clone().applyAxisAngle(UP,spin)).sub(toe.applyAxisAngle(UP,yaw))
 const x=lead?.011:-.011
 const rise=lead?.144:.076
 const up=bell(t)
 goal.x=mix(start.x,goal.x,t)+x*up
 goal.z=mix(start.z,goal.z,t)-.046*up
 const pad=lead?.0813:max(.0797,.077*cos(roll)+.218*sin(roll),.074*cos(roll)+.222*sin(roll),.068*cos(roll)+.226*sin(roll))
 const sole=floor(actor,state,goal.x+.012*bearing,goal.z+.013*bearing)+pad+.002
 goal.y=mix(sole,goal.y,t)+up*rise
 const pitch=mix(roll,angle,t)
 step.yaw=mix(yaw,step.yaw,t);step.roll*=t
 step.slope=(step.slope||0)*t
 return pitch
}

export function kneelingStep(actor,state,sit,s,goal,step,angle){
 const lead=s>0
 const u=state.blessing||0
 if(u>=.55&&u<.897)return slideLeg(actor,state,s,goal,step,angle,u)
 // Stagger entry. The left foot steps forward before the right knee
 // descends. Neither toe is dragged across the earth as the legs part.
 const place=lead?ramp(.009,.354,sit):ramp(.335,.736,sit)
 const plant=lead?ramp(.004,.246,sit):ramp(.317,.49,sit)
 angle=mix(angle,lead?0:1.215,place)
 goal.z=mix(goal.z,lead?.319:-.38,place)
 goal.x=mix(goal.x,lead?.209:-.147,place)
 const tilt=cos(angle),roll=sin(angle)
 const toe=floor(actor,state,goal.x-s*.025,goal.z+.217*tilt-.073*roll)
 const rear=floor(actor,state,goal.x,goal.z-.042)
 const y=lead?max(.0803+toe,.0791+rear):max(.0797,.077*tilt+.218*roll,.074*tilt+.222*roll,.068*tilt+.226*roll)+toe
 const load=lead?.086:.103
 goal.y=mix(goal.y,y+.0018,plant)+(u<.51?load*bell(place):0)
 step.roll*=1-place
 step.yaw=mix(step.yaw,s*.117,place)
 step.slope=(step.slope||0)*(1-place)
 return u>=.462&&u<.856?slideLeg(actor,state,s,goal,step,angle,u):angle
}

// His other hand bears on the cloth over the forward thigh. Release it
// as he starts to drive upwards, before the knee extends.
export function brace(father,state,u,prepare=0){
 const fold=ramp(.24,.779,father.kneel)
 const lift=ramp(.459,.68,u)
 const strength=max(prepare,ramp(.048,.462,father.kneel),ramp(.967,.843,u)*ramp(.273,.418,u))
 if(!strength)return
 const raised=1-fold*(1-lift)
 const up=.971-.261*clamp(father.kneel/.81)
 const p=father.root.localToWorld(V(.335+.132*raised,.725-.0054*ramp(.768,.806,father.kneel)+(up-.628)*raised+.092*bell(raised),.208-.145*raised))
 const rotation=father.root.quaternion.clone().multiply(Q().setFromEuler(new Euler(.042+.192*raised,-.729+.89*raised,.93-.74*raised,'YXZ')))
 state.gripPoints??={}
 state.gripPoints.L={p,rotation,side:'brace',at:V(),strength,curl:.164,pole:V(.874,-.39,-.924)}
}

