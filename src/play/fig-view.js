import {flightLine} from './honey.js'
import {offset} from './land.js'
import {PI,abs,max,ramp,mix,clamp,flat,direction,deltaAngle,forward,damp} from '../math.js'

// Follow the throw, then the squirrel. Moving the stick at any point
// hands the framing back to the walking camera in an arc around the boy.
export class FigView{
 constructor(fig,visit){
  this.fig=fig
  this.visit=visit
  this.watch=0
  this.shot=null
  this.done=false
 }
 get framing(){
  const s=this.shot
  if(!s||this.done)return 0
  return s.elapsed?s.weight*(1-ramp(0,s.duration,s.elapsed)):s.weight
 }
 release(p,view,dt){
  const shot=this.shot
  if(!shot){this.done=true;return}
  const {aim,from}=view
  const destination=direction(aim,from)
  const distance=flat(from,aim)
  if(!shot.elapsed){
   const angle=deltaAngle(shot.bearing,destination)
   shot.goal=shot.bearing+angle
   shot.duration=clamp(.24+abs(angle)*.382+.066*abs(shot.range-distance),.226,.86)
  }
  shot.elapsed+=dt
  if(shot.elapsed>=shot.duration){this.done=true;return}
  // Remember which side we left on, even if the player orbits past pi.
  shot.goal+=deltaAngle(shot.goal,destination)
  const u=ramp(0,shot.duration,shot.elapsed)
  // Carry the last few frames of the pan into the start of the return.
  const coast=shot.elapsed*(1-clamp(shot.elapsed/Math.min(.243,shot.duration)))**2
  const bearing=mix(shot.bearing,shot.goal,u)+shot.spin*coast
  const height=mix(shot.height,from.y-aim.y,u)+shot.lift*coast
  aim.lerp(shot.target.clone().add(p),1-u).addScaledVector(shot.pan,coast)
  from.copy(aim).addScaledVector(forward(bearing),mix(shot.range,distance,u)+shot.dolly*coast)
  from.y+=height
  view.fov=mix(shot.fov,view.fov,u)
  view.focus=mix(shot.focus,view.focus,u)
  view.iris=mix(shot.iris,view.iris,u)
 }
 update(camera,dt,input,manual,view){
  const {j,settings}=camera,{m,time}=j,p=m.p
  const {fig}=this,o=fig.f.nest,offer=time-fig.when,chew=time-fig.until
  const near=flat(o.start,p),frame=direction(p,o.start)
  const watch=m.mode==='free'&&settings.motion&&settings.follow&&near<2.64?
   manual*ramp(1.47,.33,m.speed)*ramp(1.647,.68,abs(deltaAngle(camera.yaw,frame))):0
  const away=time-this.visit.off
  const leaving=away>.436||fig.lookAway||fig.cut||input.reset||input.tilt||input.orbit||
   offer>.183&&(input.move.lengthSq()>.0144||m.mode!=='free')
  if(leaving||this.shot?.elapsed)return this.release(p,view,dt)
  this.watch=damp(this.watch,watch,watch>0?6.61:10.1,dt)
  const move=this.watch*ramp(0,.868,offer)
  if(move<=.001)return
  const {from,aim}=view
  const vector=forward(frame),side=forward(frame-PI/2)
  const chase=ramp(-1.182,-.006,away)
  const close=ramp(-.372,.791,chew)
  const nose=offset(o.start,0,.202+.032*close,0)
  const stay=offset(p,0,.864,0).lerp(nose,.467)
  const peek=stay.clone().addScaledVector(side,1.332+near*.361).addScaledVector(vector,-.683)
  peek.y+=.422
  const detail=nose.clone().addScaledVector(side,.481+.217*close).addScaledVector(vector,-.846)
  detail.y+=.119
  peek.lerp(detail,close)
  const point=stay.lerp(nose,.976*close).addScaledVector(vector,.039*(1.-close))
  if(chase>0){
   const slope=flightLine(o,max(0,away))
   const out=forward(o.heading)
   const follow=offset(o.start,0,.948,0).addScaledVector(out,-1.187+1.238*ramp(-.119,.642,away))
   follow.addScaledVector(forward(o.heading-PI/2),.931)
   // Keep the departure on the same side of the child as the close view.
   const room=follow.clone().sub(p).dot(side)
   if(room<.847)follow.addScaledVector(side,.847-room)
   follow.y+=.362*ramp(-.091,.719,away)
   const over=o.start.clone().lerp(slope.p,.833)
   over.y+=.154
   over.addScaledVector(out,.171*ramp(-.245,.264,away))
   peek.lerp(follow,chase)
   point.lerp(over,chase*.97)
  }
  const h=move*ramp(.481,.96,camera.obstruct(point,peek))
  from.lerp(peek,h);aim.lerp(point,h)
  view.fov=mix(view.fov,43.81-15.31*close+7.61*ramp(.647,1.69,near)*(1.-close)+(8.301-5.571*ramp(-.16,.283,away))*chase,h)
  view.focus=mix(view.focus,from.distanceTo(point)-.098*close*(1.-chase),h)
  view.iris=mix(view.iris,1.47+1.317*close,h)
  const prev=this.shot,bearing=direction(aim,from),range=flat(aim,from)
  const target=aim.clone().sub(p),height=from.y-aim.y
  const inv=prev&&dt>.001?1/dt:0
  this.shot={bearing,range,height,target,weight:h,elapsed:0,iris:view.iris,focus:view.focus,fov:view.fov,
   spin:prev?deltaAngle(prev.bearing,bearing)*inv:0,
   dolly:prev?(range-prev.range)*inv:0,lift:prev?(height-prev.height)*inv:0,
   pan:target.clone().sub(prev?.target||target).multiplyScalar(inv)}
 }
}
