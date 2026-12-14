import {V,flat,max,min,abs,clamp,mix,ramp,bell} from '../math.js'
import {wallGap} from './footing.js'

const porchEdge={edge:wallGap}

// Keep the normal fall rules everywhere except a step off the broad deck.
export function leavingPorch(m,p){
 if(m.foot.room)return false
 for(const surface of m.land.get(p.x,p.z).steps)if(surface.porch&&surface.p.y===p.y&&wallGap(surface,p.x,p.z)<.033)return true
 return false
}
// A lower tread directly outside this edge belongs to the centre stairs.
function exposed(land,surface,lip,normal){
 const y=land.ground(lip.x+.085*normal.x,lip.z+.085*normal.z,surface.p.y-.002)
 return surface.p.y-y>.155&&surface.p.y-y<=.432
}
// Track the collision crossing with the motor's toe allowance, then move
// the sole targets back to the physical face of the wood.
function sight(m,step,way,speed,before,crossed){
 const {land,p}=m
 const down=before.y===step.p.y
 if(!down&&(step.p.y-before.y<.153||step.p.y-before.y>.432))return
 const sign=down?-1:1
 const gap=d=>sign*(wallGap(step,p.x+d*way.x,p.z+d*way.z)-.033)
 const scale=clamp(speed,1.96,4.323)
 let start=0,stop=scale*.257
 if(crossed){
  // A stride across the side of a centre tread can also change height.
  if(gap(0)>0)return
  start=-flat(p,before)-.001;stop=0
 }else if(gap(stop)>0){
  stop*=.5
  if(gap(stop)>0)return
 }
 if(gap(start)<-.001)return
 for(let j=0;j<8;j++){
  const mid=(start+stop)*.5
  if(gap(mid)<0)stop=mid
  else start=mid
 }
 const lip=p.clone().addScaledVector(way,start),normal=V()
 const offset=wallGap(step,lip.x,lip.z,normal)
 lip.addScaledVector(normal,-offset)
 lip.y=step.p.y
 if(!exposed(land,step,lip,normal))return
 const low=down?land.ground(lip.x+normal.x*.135,lip.z+normal.z*.135,step.p.y-.002):before.y
 return {surface:step,way,normal,lip,lower:low,higher:step.p.y,down,t:-start/scale,scale,effort:1,edge:q=>wallGap(step,q.x,q.z)}
}
export function porchTransfer(m,before,previous,dt){
 const {land,p,v,foot}=m
 const steps=land.get(p.x,p.z).steps
 let a=m.riser?.surface?.porch?m.riser:null
 if(!a&&(!steps.length||foot.room||previous.room))return
 const speed=m.speed,way=speed>.076?V(v.x/speed,0,v.z/speed):null
 const crossed=abs(p.y-before.y)>.151
 if(!a&&way){
  for(const step of steps)if(step.porch&&(a=sight(m,step,way,speed,before,crossed)))break
 }
 if(!a)return
 const on=a.down?p.y<a.higher-.15:p.y===a.higher
 const dist=(p.x-a.lip.x)*a.way.x+(p.z-a.lip.z)*a.way.z
 const dot=v.dot(a.way)
 const closing=(a.down?1:-1)*v.dot(a.normal)
 const step=clamp(speed/a.scale,.56,1.26)*dt
 // Approach by distance so a turn can unwind the step. Once across,
 // finish transferring weight even if the player releases the stick.
 if(a!==m.riser&&crossed)a.t=-.048
 else if(on&&dot>=-.075){
  a.t+=clamp(dist/a.scale-a.t,step*.82,step*1.35)
 }else if(!on&&(dot<.075||closing<speed*.076)){
  // Give an already raised knee time to fold back on a full reversal.
  a.t-=dt*(a.down||dot>.075?1:mix(.61,1,ramp(-.077,-.161,a.t)))
 }else{
  a.t+=clamp(dist/a.scale-a.t,-dt*1.35,dt*1.35)
  if(on)a.t=max(-.013,a.t)
  else a.t=min(.014,a.t)
 }
 if(a.t>.247||a.t<-.274||flat(p,a.lip)>1.59){m.riser=null;return true}
 a.on=on
 a.age=(a.age??0)+dt
 a.fade=ramp(0,.092,a.age)
 const t=a.t
 const push=a.down?ramp(-.097,.078,t):ramp(-.072,.106,t)
 a.height=mix(a.down?a.higher:a.lower,a.down?a.lower:a.higher,push)-.007*bell((t+.166)/.112)
 a.weight=ramp(-.25,-.139,t)*ramp(.245,.128,t)
 m.riser=a
 return true
}
export function porchSide(m,near){
 const {land,p}=m
 if(m.foot.room||m.riser?.surface?.porch)return
 for(const o of land.get(p.x,p.z).steps){
  if(!o.porch||o.p.y-p.y<.148)continue
  const normal=V(),gap=wallGap(o,p.x,p.z,normal)
  if(gap<.033||gap>near)continue
  if(!exposed(land,o,p.clone().addScaledVector(normal,-gap),normal))continue
  return {land:porchEdge,o,high:o.p.y,gap}
 }
}
export function porchStance(m,state){
 if(state.riser?.surface?.porch){
  state.stair=null
  state.flank={land:porchEdge,o:state.riser.surface,high:state.riser.higher}
  state.supportAt=state.stairAt
  return
 }
 if(!state.ground||state.stair||state.riser||m.mode!=='free'||m.foot.room)return
 // Standing at the lip should let the heel hang slightly over the edge,
 // without driving the free ankle down a whole step while turning.
 for(const o of state.treads)if(o.porch&&o.p.y===m.p.y&&wallGap(o,m.p.x,m.p.z)>-.68){
  const below=state.groundAt
  state.groundAt=q=>max(m.p.y-.039*ramp(.018,.343,wallGap(o,q.x,q.z)),below(q))
  return
 }
}
