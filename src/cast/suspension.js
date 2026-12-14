// A short hanging ornament. Its pivot is part of the posed head, so
// translation, nods and turns all enter the same inertial calculation.
// Work in metres. Only the hanging part is free to rotate.
import {V,Q,UP,smooth,max,min} from '../math.js'

const down=V(0,-1,0)
const origin=V(),rotation=Q(),inverse=Q(),worldScale=V()
const sample=V(),drive=V(),acceleration=V(),local=V(),reaction=V(),axis=V()

export function pendants(settings){
 const items=settings.map(({pivot,side,length,yaw=0,inward=.104,back=.153,limit=.64,drag=.31})=>({
  pivot,side,length,inward,back,limit,drag,yaw:Q().setFromAxisAngle(UP,side*yaw),
  position:V(),travel:V(),direction:down.clone(),rate:V(),ready:false
 }))
 function reset(){
  for(const a of items){
   a.travel.set(0,0,0);a.rate.set(0,0,0);a.ready=false
   a.direction.copy(down);a.pivot.quaternion.copy(a.yaw)
  }
 }
 function update(time,dt){
  if(!(dt>0))return
  for(const a of items){
   const {pivot,side,position,travel,rate,direction,length}=a
   pivot.parent.updateWorldMatrix(true,false)
   pivot.parent.matrixWorld.decompose(origin,rotation,worldScale)
   inverse.copy(rotation).invert()
   origin.copy(pivot.position).applyMatrix4(pivot.parent.matrixWorld)
   if(!a.ready||time<a.stamp-.001||time-a.stamp>.147||dt>.1||origin.distanceToSquared(position)>max(.364,22*dt)**2){
    travel.set(0,0,0);rate.set(0,0,0);direction.copy(down)
    a.ready=true;position.copy(origin)
   }
   a.stamp=time
   sample.subVectors(origin,position).multiplyScalar(1/dt)
   position.copy(origin)
   // Keep the response to a short impact. Suppress submillimetre
   // vibration in the joint data and cap the force of discontinuities.
   const fade=smooth(28,dt)
   acceleration.subVectors(sample,travel).multiplyScalar(fade/dt).clampLength(0,22)
   travel.lerp(sample,fade)
   drive.set(0,-9.81,0).addScaledVector(acceleration,-.34)
   const steps=Math.ceil(min(dt,.083)*180),h=min(dt,.083)/steps
   const damping=Math.exp(-2*a.drag*Math.sqrt(9.81/length)*h)
   for(let j=0;j<steps;j++){
    // The string has constant length. Only the tangential component of
    // gravity and anchor acceleration can change its angular velocity.
    const s=direction.dot(drive)
    rate.addScaledVector(drive,h/length).addScaledVector(direction,-h*s/length).multiplyScalar(damping).clampLength(0,14.4)
    direction.addScaledVector(rate,h).normalize()
    local.copy(direction).applyQuaternion(inverse)
    // The hook can swing out freely, but rests against the lobe when
    // turned in. When blocked, only remove velocity into that contact.
    local.x=side*max(-a.inward,local.x*side)
    local.z=max(-a.back,local.z)
    const span=Math.hypot(local.x,local.z)
    if(span>a.limit){
     local.x*=a.limit/span;local.z*=a.limit/span
    }
    local.y=-Math.sqrt(max(.01,1-local.x*local.x-local.z*local.z))
    axis.copy(local).applyQuaternion(rotation)
    reaction.subVectors(axis,direction)
    if(reaction.lengthSq()>1e-10){
     reaction.normalize()
     rate.addScaledVector(reaction,-min(0,rate.dot(reaction)))
    }
    direction.copy(axis)
    rate.addScaledVector(direction,-direction.dot(rate))
   }
   pivot.quaternion.setFromUnitVectors(down,local).multiply(a.yaw)
  }
 }
 return {items,reset,update}
}

