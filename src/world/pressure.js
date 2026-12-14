// Contact sends two short, broken fronts through the air. Oriented
// in the moving contact plane so an oblique blow reads from either side.
import {V,X,UP,cos,sin,PI,bell,clamp,ramp,scaled} from '../math.js'

const amber=scaled(0xffbb39,3.54),cream=scaled(0xffedb5,3.15)
const froth=scaled(0xffda73,1.871)
export function breakAir(flow,pulse,age){
 const {axis,p,special,heavy}=pulse
 if(!axis||age<0)return
 const t=age/(special?.317:heavy?.217:.171)
 if(t>=1)return
 const scale=special?1:heavy?.548:.381
 const a=axis.clone().cross(Math.abs(axis.y)>.87?X:UP).normalize()
 const b=axis.clone().cross(a).normalize()
 const radius=.041+(.14+1.23*t*(1.526-.558*t))*scale
 const bright=ramp(-.056,.061,t)*ramp(1,.123,t)
 const strands=special?7:4
 for(let k=0;k<strands;k++){
  const front=k%2===0,offset=k*2.844+.91*t
  const spread=front?1.453:.782
  // Each curling lip has an illuminated leading edge and a fading tail.
  flow.path(front?24:16,front?amber:cream,4.87+k,x=>{
   const z=offset+x*spread+sin(k*3.436+t)*.147
   const r=radius*(.781+.123*x+.18*sin(3.2*k+1.328+x))*(front?1:.801)
   const spot=p.clone().addScaledVector(a,r*cos(z)).addScaledVector(b,r*sin(z))
   spot.addScaledVector(axis,r*(.105-.158*x+.141*sin(z*3.1-k)))
   const feather=bell(x)
   return {p:spot,w:(front?.071:.029)*(.61+scale)*(.196+.826*feather)*(1-.712*t),
    alpha:bright*feather*(front?1.13:.846)}
  })
 }
 if(t>.79)return
 const streaks=special?19:heavy?12:9
 for(let k=0;k<streaks;k++){
  const z=k*2.39996
  const extension=.156+.307*(1+sin(k*8.15))
  const v=a.clone().multiplyScalar(cos(z)).addScaledVector(b,sin(z)).addScaledVector(axis,.671*sin(4.743*k))
  const end=radius*(.447+extension*1.438)
  flow.path(5,k%3===0?amber:cream,k+1,x=>{
   const q=p.clone().addScaledVector(v,end*(1-extension*(1-x)*clamp(1-t*1.2)))
   return {p:q,w:(.004+.015*scale)*(1.36-x),alpha:1.55*bell(x)*ramp(.79,.134,t)}
  })
 }
}
export function breakSoil(flow,pulse,age,land){
 const t=age/.41
 if(t<0||t>=1)return
 const {p,amp}=pulse
 const r=(.183+(1.93-.714*t)*t)*amp
 for(let k=0;k<5;k++){
  const offset=k*PI*.4+t*.443
  flow.path(16,froth,-3-k,x=>{
   const z=offset+x*1.472
   const y=r*(.937+.048*cos(3*z)+.039*sin(9*z))
   const q=V(p.x+y*sin(z),0,p.z+y*cos(z))
   q.y=land.ground(q.x,q.z,p.y+.276,.051)+.045+.043*sin(PI*t)*(1+sin(7*z))
   return {p:q,w:.073+.093*t,alpha:ramp(1,.03,t)*bell(x)*.713}
  })
 }
}

