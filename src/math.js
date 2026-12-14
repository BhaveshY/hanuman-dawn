import {Vector3,Color,Quaternion,Matrix4} from 'three'
export const {sin,cos,PI,atan2,abs,sqrt,hypot,max,min,exp,floor,pow}=Math
export const TAU=2*PI
export const V=(x=0,y=0,z=0)=>new Vector3(x,y,z),Q=()=>new Quaternion(),M=()=>new Matrix4()
export const vec=a=>a.isVector3?a:V(...a)
export const UP=V(0,1,0),X=V(1,0,0),Z=V(0,0,1)
export const clamp=(x,a=0,b=1)=>max(a,min(x,b))
export const mix=(a,b,t)=>a+(b-a)*t
export const ease=x=>(x=clamp(x),x*x*(3-2*x))
export const ramp=(a,b,x)=>ease((x-a)/(b-a))
export const smooth=(rate,dt)=>1-exp(-rate*dt)
export const damp=(a,b,r,dt)=>mix(a,b,smooth(r,dt))
export const deltaAngle=(a,b)=>atan2(sin(b-a),cos(b-a))
export const turn=(a,b,r,dt)=>a+deltaAngle(a,b)*smooth(r,dt)
export const flat=(a,b)=>hypot(a.x-b.x,a.z-b.z)
export const gauss=(x,y)=>exp(-x*x-y*y)
export const color=x=>x?.isColor?x.clone():new Color(x)
export const tint=(a,b,f)=>color(a).lerp(color(b),f)
export const scaled=(x,a)=>color(x).multiplyScalar(a)
export function rand(seed=78){
 let s=seed|0
 const r=(a=0,b=1)=>{s=(Math.imul(1664525,s)+1013904223)|0;return a+(b-a)*(s>>>0)/4294967296}
 r.pick=xs=>xs[floor(r(0,xs.length))]
 r.int=(a,b)=>floor(r(a,b+1))
 r.sign=()=>r()<.5?-1:1
 return r
}
export function h2(x,z){
 let u=Math.imul(x,170303)+Math.imul(z,310919)
 u=Math.imul(u^(u>>>15),0x7feb352d);u=Math.imul(u^(u>>>16),0x846ca68b)
 return ((u^(u>>>16))>>>0)/4294967296
}
export function noise(x,z){
 const i=floor(x),k=floor(z),a=ease(x-i),b=ease(z-k)
 return mix(mix(h2(i,k),h2(i+1,k),a),mix(h2(i,k+1),h2(i+1,k+1),a),b)
}
export function spline(knots,x){
 const n=knots.length-1
 let i=0
 while(i<n-1&&x>knots[i+1][0])i++
 const a=knots[max(i-1,0)],b=knots[i],c=knots[i+1],d=knots[min(i+2,n)]
 const len=c[0]-b[0],t=clamp((x-b[0])/len),t2=t*t
 const u=(c[1]-a[1])*len/(c[0]-a[0]),v=(d[1]-b[1])*len/(d[0]-b[0])
 return mix(b[1],c[1],t2*(3-2*t))+t*(1-t)*((1-t)*u-t*v)
}
export const bell=t=>sin(PI*clamp(t))
export const forward=(yaw,dist=1)=>V(sin(yaw)*dist,0,cos(yaw)*dist)
export const direction=(a,b)=>atan2(b.x-a.x,b.z-a.z)
export function projectXZ(p,a,b){
 const dx=b.x-a.x,dz=b.z-a.z
 return clamp(((p.x-a.x)*dx+(p.z-a.z)*dz)/(dx*dx+dz*dz||1))
}
