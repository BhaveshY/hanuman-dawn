import {CubicBezierCurve3} from 'three'
import {V,PI,UP,clamp,sin,cos,ramp,bell} from '../math.js'
import {toss,flight,caught,lowered,seated,clear} from '../play/mango.js'

// Root-relative metres. The throw inherits the stride, while the
// receiving end tracks the wicker in its own moving frame.
export function catchPath(hero,basket,room,age){
 const inv=hero.root.quaternion.clone().invert()
 const lip=V(room.p.x*.71,.172+Math.max(0,room.p.y-.043)*.51,.018+room.p.z*.69)
 lip.applyQuaternion(basket.quaternion).add(basket.position).sub(hero.root.position).applyQuaternion(inv)
 const catchAt=V(.407,1.008,-.448)
 const take=ramp(caught+.036,lowered,age)
 const centre=catchAt.clone().lerp(lip,take)
 centre.x+=.053*bell(take)
 centre.y+=.078*bell(take)-.06*bell((age-caught)/.163)
 centre.z-=.055*bell(take)
 return {age,centre,lip,catchAt,take}
}

// A short toss outboard of the ear. Start at the solved fingers and
// reach the base of the curl on the descending side of the parabola.
export function tossedFruit(hero,path,release,room,basket,mesh){
 const {age,centre,catchAt,take}=path
 const t=clamp((age-toss)/flight)
 const p=release.p.clone().lerp(catchAt,t)
 p.y+=.5*16.4*flight*flight*t*(1-t)
 p.x+=.042*bell(t)
 if(age>=caught)p.copy(centre)
 const d=clamp((age-lowered)/(seated-lowered))
 const q=hero.root.quaternion.clone()
 mesh.position.copy(p).applyQuaternion(q).add(hero.root.position)
 mesh.quaternion.copy(q).multiply(release.q).multiply(q.setFromAxisAngle(UP,2.38*t+.24*take))
 if(d>0){
  const at=room.p.clone().applyQuaternion(basket.quaternion).add(basket.position)
  mesh.position.lerp(at,d*d)
 }
 const settled=basket.quaternion.clone().multiply(room.q)
 mesh.quaternion.slerp(settled,ramp(caught,seated,age))
}

// Swing the free end behind the hips, form a cup before impact and
// draw the tuft out behind the rim as the fruit drops onto its seat.
export function cupFruit(points,path,scale){
 const {age,centre,take}=path
 const blend=ramp(-.023,caught-.078,age)*ramp(clear,lowered+.061,age)
 if(!blend)return
 const fold=ramp(toss+.05,caught+.031,age)
 const open=ramp(lowered-.041,seated+.009,age)
 const radius=.058+.036*(1-fold)+.018*open
 const pivot=centre.clone()
 pivot.x-=.19*(1-fold)
 pivot.z-=.147*(1-fold)+.133*open
 pivot.y-=.113*(1-fold)
 const start=pivot.clone();start.x-=radius
 const base=points[0].clone().multiplyScalar(scale)
 const curve=new CubicBezierCurve3(base,
  base.clone().add(V(-.198-.106*take,.011,-.438-.292*take)),
  start.clone().add(V(-.146-.031*take,.23+.084*take,-.145-.08*take)),start)
 curve.arcLengthDivisions=24
 const count=points.length-1,lock=count-11
 const goal=V()
 for(let n=1;n<=count;n++){
  if(n<=lock)curve.getPointAt(n/lock,goal)
  else{
   const u=(n-lock)/11
   const angle=PI+u*(PI+.62*fold-.47*open)
   goal.copy(pivot)
   goal.x+=radius*cos(angle)
   goal.y+=radius*sin(angle)
   goal.z+=.029*(u-.5)
  }
  // Lead the whip with the base and let the tip follow through.
  const wave=bell(blend)*n/count
  goal.z-=.32*wave
  points[n].lerp(goal.multiplyScalar(1/scale),blend)
 }
}
