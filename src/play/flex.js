import {CatmullRomCurve3} from 'three'
import {V,Q,UP,sin,cos,max,ramp} from '../math.js'

// A tapered cantilever with a primary bending mode and a second,
// slower, lateral response. Integrating segment rotations preserves
// the length along the grain. The rendered rings and the walk surface
// at its tip always read the same frame.
export function suppleBranch(perch){
 const source=perch[4].clone().add(V(.051,-1.053,-.086))
 const shape=new CatmullRomCurve3([source,V(344.41,49.665,14.921),V(345.31,48.784,14.466),
  V(346.18,48.359,13.61),V(347.786,46.94,12.734),V(348.68,46.536,12.264),
  V(348.798,46.522,11.632),V(348.822,46.58,11.187)])
 const rest=shape.getSpacedPoints(27)
 const axis=rest.at(-1).clone().sub(source).setY(0).normalize().cross(UP)
 const n=rest.length-1
 const width=[],height=[]
 for(let i=0;i<=n;i++){
  const t=i/n
  width.push(.378-.184*t+.086*ramp(.68,.964,t)+.089*sin(t*16.84)*ramp(.72,.1,t))
  height.push(.34-.147*t+.041*cos(t*18.62)*ramp(1,.49,t))
 }
 return {rest,axis,width,height,n,shape}
}
export class Flex {
 constructor(spec){
  this.spec=spec
  this.rings=spec.rest.map(p=>({p:p.clone(),q:Q()}))
  this.tip=V();this.up=V()
  this.pitch=0;this.side=0;this.angular=0;this.swing=0
  this.spin=Q();this.frame()
 }
 frame(){
  const {axis,n,rest,height}=this.spec,r=this.rings,spin=this.spin
  for(let i=1;i<=n;i++){
   // Curvature is greatest at the union, with a stiffer saddle
   // under the paired foot pads close to the tip.
   const k=(i-.5)/n,w=k*(2-k)
   const {p,q}=r[i]
   q.setFromAxisAngle(axis,w*this.pitch).premultiply(spin.setFromAxisAngle(UP,w*this.side))
   p.subVectors(rest[i],rest[i-1]).applyQuaternion(q).add(r[i-1].p)
  }
  const i=n-1,a=r[i],t=r[n].p.clone().sub(r[i-1].p).normalize()
  const across=t.clone().cross(UP).normalize()
  this.up.crossVectors(across,t).normalize()
  this.tip.copy(a.p).addScaledVector(this.up,height[i])
  this.tangent=t;this.right=across
 }
 ground(x,z){
  const n=this.up,p=this.tip,xz=x-p.x,w=z-p.z
  const side=this.right.x*xz+this.right.z*w
  return p.y-(n.x*xz+n.z*w)/n.y-.826*side*side
 }
 recoil(amount){
  this.angular-=amount;this.swing+=amount*.334
 }
 step(dt,t,load,gust){
  const count=max(1,Math.ceil(dt*120)),h=dt/count
  for(let i=0;i<count;i++){
   const k=t-dt+h*(i+1)
   const y=.088*(1-load)+.181*gust+.0291*sin(k*2.88)+.0073*cos(k*5.77+.354)
   const side=.038*sin(k*2.18+1.23)+.011*cos(k*4.17)+.008*gust
   this.angular+=h*((42-5.77*load)*(y-this.pitch)-4.96*this.angular)
   this.swing+=h*(13.338*(side-this.side)-2.46*this.swing)
   this.pitch+=h*this.angular
   this.side+=h*this.swing
  }
  this.frame()
 }
}

