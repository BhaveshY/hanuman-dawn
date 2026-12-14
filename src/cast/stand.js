// Short changes of stance at rest. In a turn the outside foot steps
// round before the other follows. A resting sole stays in world space.
import {V,PI,UP,flat,sin,max,min,abs,mix,ramp,damp,clamp,deltaAngle} from '../math.js'

const roles=['R','L']
function target(actor,k,wide,step){
 const {root,scale}=actor
 const s=k==='L'?1:-1
 const p=V(s*(.112+.097*wide),0,.018+wide*(s*.169-.044))
 if(step&&wide){
  const lead=s*step.lead
  p.z=mix(p.z,lead*(.185+step.spread*.588)-.012,step.full)
  p.x+=s*.042*step.full
 }
 return {p:p.multiplyScalar(scale).applyQuaternion(root.quaternion).add(root.position),
  yaw:root.rotation.y+s*(.095+wide*(s>0?.015:.397))}
}
function begin(actor,k,changing){
 const {scale}=actor
 const floor=actor.floor[k],home=target(actor,k,0)
 if(!floor?.flatPoint||flat(floor.flatPoint,home.p)>(changing?.566:.163)*scale)return home
 home.p.copy(floor.flatPoint)
 home.yaw=floor.flatYaw
 return home
}
function need(q,d){
 return max(flat(q.p,d.p)/.071,abs(deltaAngle(q.yaw,d.yaw))/.34)
}
export function readyFeet(actor,state,out,dt){
 const r=actor.root,scale=actor.scale
 const use=state.keepGround&&state.ground!==false&&!state.narrow&&!state.footTurn&&!state.climb&&!state.kneel&&!state.stair
 const changing=state.duelStep?.quick
 const speed=state.speed||0
 const settling=changing&&speed<(actor.station?2.276:1.877)
 const slow=settling||out.run<.143&&(state.speed||0)<.153
 const aim=use&&slow
 let hold=actor.station
 if(!hold&&!aim)return
 if(!hold){
  hold=actor.station={L:begin(actor,'L',changing),R:begin(actor,'R',changing),sign:1,weight:0}
  if(changing){
   const f=actor.floor
   const gap=(f.L?.flatRaise||0)-(f.R?.flatRaise||0)
   if(actor.recover&&actor.recover.clock<.083)hold.first=actor.recover.lead===1?'R':'L'
   else if(abs(gap)>.024)hold.first=gap>0?'L':'R'
   for(const k of roles){
    hold[k].arrive=0
    hold[k].toe=clamp(actor.stepPitch?.[k]||0,-.331,.832)
    hold[k].above=clamp(f[k]?.flatRaise||0,0,.248)
   }
  }
 }
 if(!slow||!use&&(state.ground===false||state.footTurn||state.kneel||state.climb||state.stair)){
  actor.station=null
  for(const k of roles){
   const f=actor.floor[k]
   if(!f)continue
   f.liftOut={yaw:f.flatYaw,pos:f.flatPoint?.clone(),height:f.flatRaise||0,t:0}
  }
  return
 }
 const home={L:target(actor,'L',+!!aim,state.duelStep),R:target(actor,'R',+!!aim,state.duelStep)}
 const needL=need(hold.L,home.L),needR=need(hold.R,home.R)
 const wide=hold.weight=damp(hold.weight,+!!aim,aim?9.83:7.94,dt)
 if(!hold.step){
  if(max(needL,needR)>(aim?1:.099)){
   // A retreating ankle can reach the centre line before the
   // planted lead. Move whichever foot is running out of hip room.
   const room=p=>p.clone().sub(r.position).applyAxisAngle(UP,-r.rotation.y).x/scale
   const next=state.duelStep
   const swap=next&&next.lead!==hold.lead
   const k=hold.first||(swap?(next.lead===1?'L':'R'):room(hold.R.p)>-.127&&needR>.53?'R':room(hold.L.p)<.116&&needL>.53?'L':needL>.84*needR?'L':'R')
   hold.first=null
   hold.lead=next?.lead
   const from=hold[k]
   const urgency=ramp(.245,.78,abs(deltaAngle(from.yaw,home[k].yaw)))
   hold.step={k,goal:+!!aim,p:from.p.clone(),yaw:from.yaw,progress:0,duration:next?.quick?(swap?.124:.108):mix(k==='L'?.158:.183,.092,urgency)}
  }else if(!aim&&wide<.017){
   actor.station=null
   return
  }
 }
 const s=hold.step
 hold.lift=0
 if(s){
  const at=hold[s.k],dest=s.goal===+!!aim?home[s.k]:target(actor,s.k,s.goal)
  const u=s.progress=clamp(s.progress+dt/s.duration),f=ramp(.031,.975,u)
  const lift=hold.lift=sin(PI*u)**1.384*(state.duelStep?.quick?1.451:1)
  hold.sign=s.k==='R'?-1:1
  at.p.lerpVectors(s.p,dest.p,f)
  at.yaw=s.yaw+deltaAngle(s.yaw,dest.yaw)*f
  out.sway=-.032*lift*hold.sign
  if(u===1)hold.step=null
 }
 // A rapid change of heading can overtake the stepping foot. Let the
 // other turn on the ball, never letting the legs scissor across one another.
 for(const k of roles){
  const q=hold[k],to=home[k]
  if(q.arrive!=null){
   q.arrive+=dt
   if(q.arrive>.13)q.arrive=null
  }
  const bend=deltaAngle(q.yaw,to.yaw)
  const spin=abs(bend)
  if(spin>.942||flat(q.p,to.p)>.373*scale){
   const pivot=clamp(max(spin-.942,flat(q.p,to.p)/scale-.373)*1.15,0,.49)
   const move=changing?min(pivot,.029/max(.001,flat(q.p,to.p))):pivot
   q.p.lerp(to.p,move)
   q.yaw+=bend*move
  }
 }
 out.open=wide
 return hold
}
export function placeFoot(f,hold,root,inv,scale,dt,k,goal,yaw,rest){
 const s=k==='R'?-1:1
 if(hold){
  f.liftOut=null;f.active=false;f.released=1;f.spring=null
  const p=hold[k].p
  const lift=hold.sign===s?hold.lift:0
  goal.copy(p).sub(root.position).applyQuaternion(inv).multiplyScalar(1/scale)
  goal.x=s*max(-.017,goal.x*s)+s*.028*lift
  goal.y=rest+lift*.084
  yaw=deltaAngle(root.rotation.y,hold[k].yaw)
 }else if(f.liftOut){
  const q=f.liftOut
  const u=clamp((q.t+=dt)/.117)
  const shift=q.pos?.clone().sub(root.position).applyQuaternion(inv).multiplyScalar(1/scale)
  if(shift&&shift.length()<.876&&!f.active){
   yaw+=deltaAngle(root.rotation.y+yaw,q.yaw)*ramp(1,0,u)
   const w=ramp(1,0,u)
   const gap=max(abs(shift.z),abs(shift.x))
   const keep=w*ramp(.847,.273,gap)
   shift.setY(max(goal.y,rest+q.height*w+.044*sin(PI*u)))
   goal.lerp(shift,keep)
   goal.x=s*max(.034,goal.x*s)
  }else f.liftOut=null
  if(u>=1)f.liftOut=null
 }
 f.flatRaise=goal.y-rest
 f.flatPoint??=V()
 f.flatPoint.copy(goal).setY(0).multiplyScalar(scale).applyQuaternion(root.quaternion).add(root.position)
 f.flatYaw=yaw+root.rotation.y
 return yaw
}

// Twisting over a planted foot changes the distance from that hip to
// its ankle. Settle the pelvis inside both leg spans before solving the
// knees. Travel toward a loaded ankle and release gradually on departure.
export function giveKneeRoom(actor,state,gait,dt){
 const active=state.duelStep&&actor.station&&state.ground&&!(state.monsoon>=0)
 const shift=actor.plantShift??=V()
 const {b}=actor
 if(!active&&shift.lengthSq()<1.e-7)return false
 if(!state.ground||state.monsoon>=0){shift.set(0,0,0);return false}
 shift.multiplyScalar(Math.exp(-dt*17.53))
 if(active){
  for(let pass=0;pass<2;pass++)for(const k of roles){
   const leg=gait.legs[k]
   if(!leg.plant)continue
   const gap=b['thigh'+k].home.clone().applyQuaternion(b.hips.net)
    .add(b.hips.here).add(shift).sub(leg.goal)
   const reach=b['shin'+k].position.length()+b['foot'+k].position.length()
   const distance=gap.length()
   const limit=reach-.008
   if(distance>limit)shift.addScaledVector(gap,(limit-distance)/distance)
  }
  shift.clampLength(0,.176)
 }
 b.hips.position.add(shift)
 return true
}


// A new journey has no previously weighted foot, take-off or elbow
// plane. Preserve the rig and materials but discard their pose history.
export function resetStance(a){
 for(const key of ['offset','phase','running','squat','air','hang','kneel','rate','lean','grip','load','stride','pitch','bend','balance','lookX','lookY','wave','soft','salute','unfurl','prayer','quietTail','turn','stairEase','grade','wade','tilt','balancing','liftOnWood','sprint','hill','jog','power'])a[key]=0
 for(const key of ['prevYaw','baseY','beltY','support','lastSpeed','recentSpeed','lastLead','woodRate','vaulting','recover','station','plantShift','highStep','floor','stepPitch','contact','mounting','cuffs'])a[key]=undefined
 a.plants={L:false,R:false};a.onGround=false
 for(const k of ['L','R']){
  const arm=a.b['upperArm'+k]
  arm.stroke=arm.parting=null
  arm.lastPlane=a.b['thigh'+k].lastPlane=null
 }
 a.tresses?.reset()
 a.pendants?.reset()
 if(a.strip)a.strip.ready=false
 if(a.tail)a.tail.first=true
}

export function resetPerformance(cast){
 for(const a of [cast.hero,cast.ma,cast.father,...cast.troop])resetStance(a)
 const g=cast.marut
 g.hold=g.motion=g.pair=g.startPose=g.prev=g.feet=null
 g.brace=0;g.visible=false
 if(g.model)g.model.visible=false
 cast.forest.reset()
}

