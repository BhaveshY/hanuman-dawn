import {max,min,mix} from '../math.js'

// Cubics with a common time derivative at each join. Stationary keys
// (holds), descents and turns cannot overshoot their marks.
export function interpolate(keys,t){
 let i=1
 while(i<keys.length-1&&keys[i][0]<t)i++
 const a=keys[i-1],b=keys[i],prev=keys[i-2]||a,next=keys[i+1]||b
 const gap=b[0]-a[0],x=min(1,max(0,(t-a[0])/gap))
 const t2=x*x,t3=t2*x
 const v=(p,q,k)=>p===q?0:(q[k]-p[k])/(q[0]-p[0])
 const join=(p,q)=>p*q>0?2*p*q/(p+q):0
 return b.slice(1).map((value,index)=>{
  const k=index+1,slope=v(a,b,k)
  return mix(a[k],value,3*t2-2*t3)+gap*((t3-2*t2+x)*join(v(prev,a,k),slope)+(t3-t2)*join(slope,v(b,next,k)))
 })
}
