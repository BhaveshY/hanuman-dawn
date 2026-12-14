import {Euler} from 'three'
import {V,Q,UP,cos,sin,max,clamp} from '../math.js'

// Build a small contact hull in ankle space from the shipped skin. Include
// points that only carry weight after the toes have started to flex.
// The medial and lateral arches are different, so sample each foot.
export function soleProfiles(actor){
 const body=actor.fidelity?.list.find(m=>m.userData.skin==='Body')
 if(!body)return
 const {position,skinWeight,skinIndex}=body.geometry.attributes
 const rig=body.skeleton
 const feet={}
 for(const side of ['L','R']){
  const toe=actor.b['toe'+side],foot=actor.b['foot'+side]
  const joint=rig.bones.indexOf(toe),ankle=rig.bones.indexOf(foot)
  if(joint<0||ankle<0)return
  const space=rig.boneInverses[ankle].clone().multiply(body.bindMatrix)
  const pivot=toe.home,candidates=[]
  for(let i=0;i<position.count;i++){
   let share=0,base=0
   for(let j=0;j<4;j++){
    const index=skinIndex.getComponent(i,j)
    if(index===joint)share+=skinWeight.getComponent(i,j)
    if(index===ankle)base+=skinWeight.getComponent(i,j)
   }
   if(share+base<.908)continue
   const p=V().fromBufferAttribute(position,i).applyMatrix4(space)
   if(p.y>-.019)continue
   candidates.push({x:p.x,y:p.y,z:p.z,a:share*(p.y-pivot.y),b:share*(p.z-pivot.z)})
  }
  if(!candidates.length)return
  const support=new Set(),zones=new Map()
  // Include interior pads, in case the support under the arch is convex.
  for(const p of candidates){
   // Straddle the toe hinge with a narrow extra row. On an edge the
   // lowest point moves inside the outline as the ball takes the load.
   const cell=Math.floor(p.x/.053)+16*Math.floor((p.z+.029)/.059)
   if(!zones.has(cell)||zones.get(cell).y>p.y)zones.set(cell,p)
   if(Math.abs(p.z-pivot.z)<.011){
    const hinge=1024+Math.floor(p.x/.037)
    if(!zones.has(hinge)||zones.get(hinge).y>p.y)zones.set(hinge,p)
   }
  }
  for(const p of zones.values())support.add(p)
  for(const roll of [0,.223,.412,.642,.91,1.14]){
   const c=cos(roll)-1,s=sin(roll)
   for(const pitch of [-1.17,-.453,-.16,0,.137,.4,.713,1.023,1.281]){
    const up=cos(roll+pitch),front=sin(roll+pitch)
    for(const slope of [-1.2,-.723,-.36,-.113,0,.113,.36,.723,1.2]){
     let best,ground=Infinity
     for(const p of candidates){
      const h=up*(p.y+c*p.a+s*p.b)-front*(p.z+c*p.b-s*p.a)-slope*p.x
      if(h<ground){ground=h;best=p}
     }
     support.add(best)
    }
   }
  }
  feet[side]=[...support]
 }
 actor.soles=feet
}

// Height of a tilted sole on level ground with the toe joint articulated.
// Return a distance in the same model coordinates as the ankle target.
export function ankleHeight(actor,k,tilt,flex=0){
 const c=cos(flex)-1,s=sin(flex),up=cos(tilt),front=sin(tilt)
 let depth=0
 for(const p of actor.soles[k]){
  const y=p.y+c*p.a-s*p.b,z=p.z+c*p.b+s*p.a
  depth=max(depth,z*front-y*up)
 }
 return depth+.00053
}

const temp=V(),aim=Q(),axes=new Euler(),centre=V()
// Correct the ankle goal before the pelvis settles, while leaving its
// horizontal plant and the direction and rotation of the foot untouched.
export function loadPad(actor,state,step,side){
 const {root,scale}=actor
 const {goal,angle,roll,yaw,slope,plant}=step
 if(!actor.soles||!state.groundAt)return
 const surface=state.supportAt||state.groundAt
 const c=cos(.927*roll)-1,s=sin(.927*roll)
 aim.setFromEuler(axes.set(angle,yaw,slope,'YXZ')).premultiply(root.quaternion)
 centre.copy(goal).multiplyScalar(scale).applyQuaternion(root.quaternion).add(root.position)
 let delta=-Infinity
 for(const p of actor.soles[side]){
  temp.set(p.x,p.y+c*p.a+s*p.b,p.z+c*p.b-s*p.a).applyQuaternion(aim).multiplyScalar(scale).add(centre)
  const h=surface(temp)
  if(h>temp.y+.108||h<temp.y-.164)continue
  delta=max(delta,h-temp.y)
 }
 if(!Number.isFinite(delta))return
 goal.y+=clamp(delta+.00046,plant?-.052:0,.089)/scale
}

// A pivot or a landing blend may still hold the final pose clear of
// the floor. Check the solved ankle before playing the step or printing
// the sole. Usually the first pad close to ground takes the load.
export function hasSupport(actor,state,side,ankle,toe){
 if((!state.bough&&!state.supportAt)||!actor.soles||!state.groundAt)return true
 const surface=state.supportAt||state.groundAt
 const {root,scale}=actor
 const {x,w}=toe.quaternion,c=-2*x*x,s=-2*x*w
 aim.multiplyQuaternions(root.quaternion,ankle.net)
 centre.copy(ankle.here).multiplyScalar(scale).applyQuaternion(root.quaternion).add(root.position)
 for(const p of actor.soles[side]){
  temp.set(p.x,p.y+c*p.a+s*p.b,p.z+c*p.b-s*p.a).applyQuaternion(aim).multiplyScalar(scale).add(centre)
  const gap=temp.y-surface(temp)
  if(gap<=.0025&&gap>-.028)return true
 }
 return false
}


// The normal is the local gradient of the actual weathered edge.
// Resolve in the horizontal plane so turning or pausing below a ledge
// never pulls an ankle upwards through its side.
export function belowLip(actor,state,gait){
 if(!actor.soles||!state.flank)return
 const {o,land,high}=state.flank
 const {root,scale}=actor
 for(const side of ['L','R']){
  const g=gait.legs[side]
  const {goal,roll,angle,yaw,slope}=g
  if(goal.y*scale+root.position.y>high+.15)continue
  const c=cos(.927*roll)-1,s=sin(.927*roll)
  aim.setFromEuler(axes.set(angle,yaw,slope,'YXZ')).premultiply(root.quaternion)
  centre.copy(goal).multiplyScalar(scale).applyQuaternion(root.quaternion).add(root.position)
  let distance=.007,x=0,z=0
  for(const p of actor.soles[side]){
   temp.set(p.x,p.y+c*p.a+s*p.b,p.z+c*p.b-s*p.a).applyQuaternion(aim).multiplyScalar(scale).add(centre)
   if(temp.y>high-.001)continue
   const gap=land.edge(o,temp.x,temp.z)
   if(gap<distance){distance=gap;x=temp.x;z=temp.z}
  }
  if(distance>=.007)continue
  const dx=land.edge(o,x+.021,z)-land.edge(o,x-.021,z)
  const dz=land.edge(o,x,z+.021)-land.edge(o,x,z-.021)
  temp.set(dx,0,dz).multiplyScalar((.007-distance)*.042/max(.00039,dx*dx+dz*dz))
  if(g.fixed)g.fixed.p.add(temp)
  goal.addScaledVector(temp.applyAxisAngle(UP,-root.rotation.y),1/scale)
  loadPad(actor,state,g,side)
 }
}

