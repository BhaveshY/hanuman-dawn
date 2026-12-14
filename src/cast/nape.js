// The last few centimetres of hair under the knot. Sample the two sides
// in world space so turning the head also accelerates the loose ends.
// The opaque locks and individual strands read the same displacement.
import {V,Q,sin,cos,min,max,clamp,smooth,ramp} from '../math.js'

function lock(side){
 return {side,last:V(),speed:V(),deflection:V(),velocity:V(),local:V(),ready:false}
}

// The ends are loose enough to ride up the collarbone. Model both
// shoulders in head space. A fast turn can bring the opposite shoulder
// beneath a lock before the inertia of the hair has time to respond.
function brush(a,b,scale,inv,d,axis){
 const tip=a.local
 let pressing=0
 for(const k of ['L','R']){
  const shoulder=b['upperArm'+k]
  axis.copy(b['foreArm'+k].here).sub(shoulder.here).applyQuaternion(inv).multiplyScalar(scale)
  d.copy(shoulder.here).sub(b.head.here).applyQuaternion(inv).multiplyScalar(scale)
  for(const u of [0,.49,.89]){
   const x=d.x+u*axis.x,y=d.y+u*axis.y,z=d.z+u*axis.z
   const x0=clamp(x*a.side,.014,.124)*a.side
   const z0=clamp(z,-.141,-.031)
   const far=Math.hypot(x-x0,z-z0)
   const press=ramp(.105,.029,far)*ramp(-.165,-.077,y)
   pressing=max(pressing,press)
  }
 }
 tip.y+=.043*pressing
 tip.z-=.013*pressing
 a.lift=pressing
}

export function nape(actor,light){
 const {root,b}=actor,ends=[lock(-1),lock(1)]
 const hinge=V(),motion=V(),drive=V(),wind=V(),inverse=Q(),localHead=Q(),at=V(),axis=V()
 let lastTime=null
 function reset(){
  for(const a of ends){
   a.ready=false
   a.deflection.set(0,0,0);a.speed.set(0,0,0);a.velocity.set(0,0,0);a.local.set(0,0,0)
  }
  lastTime=null
 }
 function step(time,dt,flight=0){
  const head=b.head
  if(!head.net||!head.here)return
  if(lastTime!=null&&(time<lastTime-.001||time-lastTime>.17))reset()
  if(dt<=0)return
  dt=min(dt,.067);lastTime=time
  localHead.copy(head.net).invert()
  inverse.multiplyQuaternions(root.quaternion,head.net).invert()
  const wet=clamp(light.u?.wetCloth?.value.w||0)
  const breeze=light.u?.breeze?.value??1
  const phase=time*2.7+.61*sin(time*2.93+root.position.x*.041)+root.position.z*.31
  const sail=clamp(flight||0)
  const ticks=Math.ceil(dt*120),h=dt/ticks
  for(const a of ends){
   const {velocity,speed,last,deflection,side,local}=a
   hinge.set(side*.148,.056,-.123).applyQuaternion(head.net).add(head.here)
    .multiplyScalar(actor.scale).applyQuaternion(root.quaternion).add(root.position)
   if(!a.ready||hinge.distanceToSquared(last)>max(.47,dt*22)**2){
    a.ready=true
    last.copy(hinge);speed.set(0,0,0);deflection.set(0,0,0);velocity.set(0,0,0)
   }
   motion.subVectors(hinge,last).multiplyScalar(1/dt)
   last.copy(hinge)
   const r=smooth(42,dt)
   drive.subVectors(motion,speed).multiplyScalar(-.146*r/dt)
   speed.lerp(motion,r)
   drive.clampLength(0,8.5).addScaledVector(speed,-.72)
   const air=breeze*(.54+.53*sin(phase+.38*side)+.17*cos(phase*1.77))
   wind.set(air,air*.28+.64*sail,air*.57)
   drive.add(wind).multiplyScalar(1-.39*wet)
   drive.y*=.74
   for(let j=0;j<ticks;j++){
    velocity.addScaledVector(drive,h).addScaledVector(deflection,-561*h)
     .multiplyScalar(Math.exp(-(20.7+11*wet)*h))
    deflection.addScaledVector(velocity,h)
   }
   local.copy(deflection).applyQuaternion(inverse).clampLength(0,.017)
   // Stay outside the neck on the inward arc. The ends lift into the
   // wind, while a wet lock droops slightly and settles more quickly.
   local.x=side*max(-.004,side*local.x)
   local.z=min(.0045,local.z)
   local.y+=max(0,-local.z)*.34-.00173*wet
   brush(a,b,actor.scale,localHead,at,axis)
  }
 }
 return {left:ends[0].local,right:ends[1].local,step,reset}
}

