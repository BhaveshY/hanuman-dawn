import {V,clamp,sin,ease,bell,ramp,mix,damp,turn,min,atan2,flat} from '../math.js'

// The current has a direction and a place where it deposits the child.
// It carries his take-off velocity and responds to a shift of weight with
// acceleration, including when a digital control reverses in a single tick.
export function catchWind(m,o){
 const ready=m.ground&&m.foot.room
 m.begin('lift',o)
 const a=m.attach,dx=o.end.x-o.p.x,dz=o.end.z-o.p.z
 a.dir=V(dx,0,dz).normalize()
 a.across=V(-a.dir.z,0,a.dir.x)
 a.distance=flat(a.start,o.end);a.u=0
 a.press=ready?.078:0
 a.vel.y=0
 a.push=a.vel.clone().clampLength(0,6.42)
 a.push.lerp(a.dir.clone().multiplyScalar(o.chimney?1.32:3.64),.591)
 a.push.multiplyScalar(o.seconds)
 a.exit=o.chimney?1.21:2.99
 a.drift=a.slip=a.drive=a.glide=a.squeeze=a.roll=0;a.hold=.415
 a.spill=V()
 m.emit('lift',m.p)
}
export function rideWind(m,dt,input){
 const a=m.attach,o=a.o,stem=!!o.chimney,t=m.age
 if(t<a.press){
  m.prep=.376*ramp(0,a.press,t)
  m.p.addScaledVector(a.vel,dt*ramp(a.press+.037,0,t))
  a.start.copy(m.p)
  return
 }
 const damping=1.-ramp(.683,.924,a.u)
 const scale=dt*damping
 const turnRate=stem?.69:1.47,reach=stem?.312:.683
 const slip=clamp(input.move.dot(a.across),-1,1)
 const drive=clamp(input.move.dot(a.dir),-1,1)
 // Limit the transverse force even when the player reverses the stick.
 // Release pressure over the last part of the arc, before the sole lands.
 const follow=(p,v,want,limit)=>{
  const change=clamp(23.7*(want-a[p])-9.71*a[v],-limit,limit)
  a[v]+=scale*change
  a[p]+=scale*a[v]
 }
 a.slip=damp(a.slip,slip,8.16,scale)
 follow('drift','roll',a.slip,9.7)
 follow('glide','drive',drive,8.4)
 follow('hold','squeeze',+input.jump,6.45)
 const prop=bell(a.u)**2
 a.u=clamp(a.u+dt/o.seconds*(1+prop*(.118*a.glide+.128*(1.-a.hold)-.048)))
 const k=a.u,s=ease(k),lift=bell(k),landing=ramp(.618,.942,k)
 // Fore-aft momentum enters the stream and rolls out over the leading
 // foot on arrival. The limit on the opening tangent keeps the small
 // updrafts in the hollow clear of the trunk on the opposite side.
 const carry=(k-1)*k*k*o.seconds*a.exit
 const pos=m.p.copy(a.start).lerp(o.end,s)
 pos.addScaledVector(a.push,k*(k-1)**2)
 pos.addScaledVector(a.dir,carry)
 if(stem){
  // Let the column carry him clear of the underside before he crosses
  // over the crown. Cross the middle of the opening regardless of which
  // side of the bough his last foot was on.
  const entrance=ramp(.0,.436,k),above=ramp(.529,1,k)
  pos.copy(a.start).lerp(o.p,entrance)
  pos.addScaledVector(a.dir,.659*entrance)
  // The south fork hangs into the last column. Follow the open
  // north face on the way past it and bank back to the crown.
  pos.z-=(o.bow||0)*bell((k-.01)/.605)**2
  pos.addScaledVector(a.push,k/(1+k*2.7)*(1-entrance)*.342)
  pos.lerp(o.end,above)
  pos.addScaledVector(a.dir,carry*ramp(.507,.884,k))
  pos.y=mix(a.start.y,o.end.y,ease(k))+.223*(o.end.y-a.start.y)*bell(k)**2
 }
 pos.addScaledVector(a.across,a.drift*(turnRate*lift*lift+reach*landing))
 pos.addScaledVector(a.dir,a.glide*((stem?.347:.651)*lift*lift+.267*landing))
 const point=a.spill.copy(o.end).addScaledVector(a.across,reach*a.drift).addScaledVector(a.dir,.267*a.glide)
 const floor=m.land.ground(point.x,point.z,o.end.y+.35,.112)
 pos.y+=(floor-o.end.y)*landing+lift*o.loft*(.777+.223*a.hold)
 m.prep=.376*ramp(.092,0,t-a.press)*+(a.press>0)
 m.yaw=turn(m.yaw,atan2(a.dir.x,a.dir.z)-a.drift*.225*lift,7.16,dt)
 m.lean=-a.drift*.609*lift
 m.soar=ramp(.013,.218,k)*ramp(1,.779,k)
 if(k===1){
  const normal=(o.end.y-a.start.y)/o.seconds
  const exit=m.v.clone().setY(0).clampLength(0,.64)
  m.snap(pos,m.yaw)
  m.v.copy(a.dir).multiplyScalar(a.exit*.705).add(exit)
  m.landBeat=clamp((o.loft/o.seconds+normal*.072)*.331,.42,.88)
  m.blockJump=.065;m.justLanded=.161;m.plant=.153
  m.emit('alight',m.p,{o})
 }
}
export function windPose(state,a,age){
 const k=a.u,up=!!a.o.chimney
 const draw=bell(k),free=ramp(.052,.411,k)*ramp(.91,.623,k)
 const blink=.97*bell((k-.023)/.097)+.83*bell((k-.612)/.082)
 state.ground=age<a.press
 state.sail={k,free,up,drift:a.drift,drive:a.glide,hold:a.hold,phase:age*4.26+a.o.id*2.52}
 state.flightBend=up?.069*draw:.287*bell((k-.072)/.765)
 state.landing=ramp(.768,.989,k)
 state.touchSpeed=a.exit*.705+min(.64,state.speed)
 state.lookX=-.286*a.drift+.103*sin(5.62*k)*free
 state.lookY=(up?-.524:-.183)*draw-.071*free+.321*ramp(.657,.935,k)
 state.joy=.56+.381*draw;state.open=.174+.507*bell((k-.041)/.61)
 state.ask=.268*draw;state.wide=.363+.491*free;state.blink=blink
 state.gazeX=-a.slip*.103;state.gazeY=(up?.11:.044)*draw-.168*state.landing
 state.leanIn=free*(up?.037:.186+.062*a.glide)
}
