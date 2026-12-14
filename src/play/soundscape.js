import {V,ramp,clamp,sin,cos,max,hypot} from '../math.js'
import {bank,pond,channel} from './land.js'

// The river is a broad source. Find a weighted centre of the moving
// surface around us, biased towards fast and aerated patches. Keep the
// two large impact zones audible above and beyond the waterline.
const samples=[]
for(const [r,n,w] of [[1.63,7,1],[4.13,11,.75],[8.65,13,.4],[14.5,17,.213]])
 for(let k=0;k<n;k++){
  const a=k*2*Math.PI/n+r
  samples.push([r*sin(a),r*cos(a),w/n])
 }
const impacts=[V(189,-.7,12.5),V(284.68,-.76,-4.24)]
function river(j,p){
 const pool=p.x<49
 const h=pool?-1.45:-2.33+j.water*1.38
 const water=pool?.397*ramp(8,-.81,pond(p.x,p.z)):ramp(17,-1,bank(p.x,p.z))*ramp(31,2,p.y-h)
 const stream=pool?V(-19,h,-58):V(p.x,h,channel(p.x))
 let falls=0,busy=0
 if(!pool){
  const at=V(),point=V()
  let mass=0
  if(j.land.stream&&water>.01){
   for(const [x,z,k] of samples){
    const u=p.x+x,v=p.z+z
    const a=j.land.stream.at(u,v,j.water,point)
    const power=clamp(.24*hypot(a.x,a.z)+.68*a.y)
    const w=power*power*k
    at.x+=w*u;at.z+=w*v;mass+=w
   }
   if(mass>.005){
    at.multiplyScalar(1/mass);at.y=h
    stream.lerp(at,.913*ramp(.002,.165,mass))
    busy=ramp(.12,1.1,mass)*water
   }
  }
  for(const q of impacts){
   const f=ramp(38,5.63,q.distanceTo(p))
   if(f<=0)continue
   stream.lerp(q,ramp(.006,.61,f))
   falls=max(falls,f)
  }
 }
 return {water,stream,falls,busy}
}
export function soundscape(j){
 const p=j.hero
 if(!j.audible||j.time<j.audible.time||j.time-j.audible.time>.132||p.distanceToSquared(j.audible.at)>4)
  j.audible={...river(j,p),at:p.clone(),time:j.time}
 const {water,stream,falls,busy}=j.audible
 const wind=clamp(.17+j.m.speed*.034+.33*j.clouds+.28*j.windCall+(j.m.riding?.35:0))
 const trial=j.trial?.live&&!j.trial.done&&j.trial.mode!=='return'?j.trial.kind:-1
 return {water,wind,trial,night:j.night*(1-j.dawn),storm:j.rain,woods:ramp(77,23,p.x),stream,falls,busy,high:j.clouds}
}
