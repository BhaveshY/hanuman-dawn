import {V,UP,PI,TAU,sin,cos,min,max,sqrt,abs,mix,clamp,spline,damp,ramp,deltaAngle} from '../math.js'

import {loadPad} from './sole.js'
import {fallFoot} from './backstep.js'
import {readyFeet,placeFoot} from './stand.js'

// The ankle-to-ground distance for a given foot roll, measured against
// the skinned heel, pads and toes in tools/roll.mjs. Units are rig metres.
const arcs={
 rakshasa:[.0684,.0675,.0665,.0652,.0658,.0688,.0786,.0892,.0978,.1055,.1121,.1177,.1222,.1254,.1279,.1274,.1246,.1188,.1145],
 bal:[.0784,.0772,.0758,.075,.0758,.0791,.0899,.102,.1115,.1199,.1272,.1334,.1383,.1419,.1444,.1436,.1401,.1352,.1302],
 kesari:[.0813,.0802,.0788,.0774,.0797,.084,.0982,.1134,.1263,.138,.1482,.1571,.1644,.1701,.1753,.177,.1747,.171,.1659],
 anjana:[.0797,.0785,.0776,.0768,.0769,.0806,.0928,.1058,.1158,.1249,.1332,.1407,.1468,.1515,.1554,.1562,.1536,.1466,.1408]
}
const angles=[-.21,-.15,-.09,-.03,0,.03,.132,.25,.35,.45,.55,.65,.75,.85,.99,1.17,1.3,1.47,1.6]
for(const key in arcs)arcs[key]=arcs[key].map((h,i)=>[angles[i],h])
const cycle=t=>t-Math.floor(t)
const mount=[ [0,0],[.146,-.163],[.26,-.088],[.44,.274],[.584,.602],[.728,.903],[.849,1.012],[.915,1.057],[.953,1.045],[1,1] ]
const arch=[ [0,0],[.173,.539],[.329,.817],[.463,1],[.603,.72],[.764,.477],[.835,.309],[.93,.164],[1,0] ]
// Recovery runs through a knee drive and a relaxed follow-through. A
// sagittal arc avoids the IK singularity when a heel passes under the hip.
const thigh=[ [0,-.309],[.118,-.537],[.222,-.365],[.32,.004],[.46,.538],[.614,.96],[.704,1.043],[.815,.91],[.91,.735],[1,.62] ]
const shin=[ [0,-.965],[.114,-1.207],[.225,-1.548],[.34,-1.838],[.46,-1.68],[.593,-1.245],[.72,-.63],[.824,-.049],[.893,.201],[.952,.179],[1,.016] ]
const boot=[ [0,.748],[.17,1.269],[.34,1.158],[.55,.682],[.755,.098],[.868,-.062],[1,.039] ]
// Child and adult rigs have different feet and leg lengths. Drive cadence
// from travel per leg length. Slow steps overlap, running has a flight phase.
export function stride(actor,dt,state){
 const {root,role,scale,b}=actor,child=role==='bal'||role==='troop'
 const speed=state.speed||0,moving=state.ground!==false&&!state.climb&&state.action!=='climb'
 const L=b.shinL.home.length()+b.footL.home.length()
 const norm=sqrt(.46/(L*scale))
 const wade=actor.wade=damp(actor.wade||0,state.wade||0,moving?11.2:18,dt)
 const pace=speed*norm
 const run=actor.running=damp(actor.running,moving?ramp(.029,1.14,pace):0,pace>1.01?17:14.8,dt)
 const fast=actor.sprint=damp(actor.sprint||0,ramp(1.67,5.87,pace),12.8,dt)
 const jog=actor.jog=damp(actor.jog||0,ramp(1.14,2.526,pace)*(1-.81*wade),17,dt)
 const stair=state.stair,cross=stair?cos(root.rotation.y)*stair.nz+sin(root.rotation.y)*stair.nx:0
 const stepsNear=stair?stair.weight*ramp(.174,.86,abs(cross)):0
 const cycleRate=norm*(.92+.492*ramp(0,1.4,pace)+.39*ramp(1.1,2.87,pace)+.466*ramp(2.45,6.41,pace))*(1.-.137*wade)
 const stepRate=stepsNear?clamp(abs(cross)*speed/(stair.spacing*2*mix(1,2,ramp(1.416,2.122,speed))),1.11,2.45):cycleRate
 const rate=actor.rate=damp(actor.rate,mix(cycleRate,stepRate,stepsNear),17,dt)
 const authored=state.phase!=null
 const turn=actor.prevYaw==null?0:deltaAngle(actor.prevYaw,root.rotation.y)
 actor.prevYaw=root.rotation.y
 const change=dt>.00001?(speed-(actor.lastSpeed??speed))/dt:0
 actor.lastSpeed=speed
 const spring=actor.power=damp(actor.power||0,moving?clamp(change/21,-1,1):0,9.52,dt)
 const off=actor.tilt=damp(actor.tilt||0,clamp(turn/max(.001,dt)/6.7,-1,1),12.1,dt)
 const stop=run>.048&&moving
 const touchdown=role==='troop'&&actor.recover?.clock<=dt+.00001&&speed>2.91
 if(stop)actor.phase=cycle(actor.phase+dt*rate*mix(.44,1,run)*(touchdown?.429:1))
 if(authored)actor.phase=cycle(state.phase)
 const phase=actor.phase
 const recent=actor.recentSpeed=max(speed,damp(actor.recentSpeed??speed,speed,6.12,dt))
 const scurry=role==='troop'?ramp(3.47,6.52,speed):0
 // Contact time depends on the distance covered per leg length. A small
 // child at a full sprint cannot stay on the ground for an adult stride.
 const dart=child?ramp(3.63,6.23,speed)*(1.-stepsNear)*(1-wade)*run:0
 // Keep a little flexion in the trailing knee. A longer stance at
 // sprint speed would force a nearly straight leg just before recovery.
 const nominal=clamp(min(mix(.602,.376,jog),rate*scale*L*(.994+.014*jog-.058*fast-.015*scurry-.183*stepsNear-.094*dart)/max(.01,recent)),.149-.023*scurry-.028*dart,.59)
 // Place the foot slightly uphill of its level-ground mark. That leaves
 // room to bend the knee on the low side of a fast, pitched stride.
 const field=state.bough||state.onSoil&&!state.riser
 const slopeRun=field&&!state.narrow&&role==='bal'?ramp(.144,.974,speed)*(1-dart):0
 const hill=actor.hill=damp(actor.hill||0,(dart+slopeRun)>.02&&moving&&state.groundAt&&!state.narrow&&!stair?
   clamp((state.groundAt(V(.193*sin(root.rotation.y),0,.193*cos(root.rotation.y)).add(root.position))-root.position.y)/.193,-.29-.116*slopeRun,.29+.184*slopeRun):0,touchdown?112:22.64,dt)
 // A steep slope shortens the loaded arc. Increase the float and
 // advance the uphill landing so the foot can push off before the
 // trailing leg would have to straighten or drop the pelvis.
 const pitchRun=ramp(.05,.286,abs(hill))*slopeRun
 const contact=nominal*(1.-pitchRun*(hill>0?.168:.147))
 const front=.436-.039*fast-.023*scurry-.063*stepsNear*cross-.060*dart+hill*(.427*dart+(hill>0?.265:.522)*slopeRun)
 const extent=clamp(speed/max(.78,rate*scale)*contact,0,L*1.034)
 actor.stride=damp(actor.stride,extent,18,dt)
 const movingFeet=actor.stride
 // A turn in place is four small transfers. Each foot stays in the
 // previous orientation until its partner can support the next step.
 const pivot=run<.112&&moving?state.footTurn:null
 const steps=pivot?.arc*4||0
 const shuffle=sin(PI*steps)
 const lead=pivot&&pivot.span>0?1:-1
 // Keep the body lowest around mid-stance and highest in the float.
 const heel=cos(TAU*2*(phase-mix(.02,contact*.502,jog)))
 const dip=(.045+.034*jog+.015*fast)+(.016+.015*jog)*heel*(1-jog*.32)
 // The smallest runners land on the ball of the foot. Keep their
 // centre moving across that short, very fast support arc.
 const scamp=cycle(phase*2)*.5
 const bow=cos((scamp-.055)*TAU*4.)
 // The pelvis is already settling as the ball of the foot meets the
 // ground. On a descending run that extra room prevents a straight
 // knee followed by a hard fold on the next loaded frame.
 const receive=role==='bal'?dart*(.012+.019*ramp(.013,-.254,hill))*(.5+.5*cos((scamp+.018)*TAU*2))**1.943:0
 // Lower the centre ahead of contact. The longer the downhill stride,
 // the sooner the supporting knee has to bend to receive the body.
 const rollIn=.5+.5*cos((scamp+.017)*TAU*2)
 const walk=1-jog
 const banked=max(0,-hill)
 const takeLoad=role==='bal'?(slopeRun*banked*(.122+.079*walk)+.0311*jog*(1-ramp(2.42,3.98,speed))*(1-stepsNear)*(1-wade))*(.229+.771*rollIn):0
 const getUp=slopeRun*max(0,hill)*(.051+.106*walk)*(.646+.354*cos((scamp-.221*walk+.26)*TAU*2))
 const bob=run*(-dip+.005-receive-takeLoad-getUp+scurry*(.017+.017*bow-.006*cos((scamp+.017)*TAU*2.)))*L/.68
 const weight=cos(TAU*(phase-.46*contact))
 const swing=cos(TAU*(phase+.056-.39*contact))
 const unit=state.narrow?.057:child?.112:role==='rakshasa'?.223:.138
 const grade=stair?clamp((stair.y-root.position.y)/scale,-.108,.108):0
 const out={grade,stepsNear:stair?stair.weight:0,run,fast,jog,rate,phase,wade,bob:bob*(1.-.179*wade),power:spring,turn:off,swing,weight,down:0,up:0,legs:{},running:stop&&!state.kneel}
 // Keep authored foot contacts through a stationary greeting, including
 // the first frame of the turn back into play. Release each ankle on its
 // own pivot step. The pelvis comes up when the rear leg can follow.
 out.bob-=state.skyward?.lower??(state.arrival?.lower||0)*ramp(2,1,steps)
 if(pivot){
  out.sway=-.032*shuffle*lead
  out.bob-=.011*shuffle*shuffle
 }
 const inv=root.quaternion.clone().invert()
 const travelYaw=root.rotation.y
 actor.floor??={}
 const post=child&&role==='bal'&&(actor.station||state.keepGround)?readyFeet(actor,state,out,dt):null
 for(const sign of [-1,1]){
  const k=sign===1?'L':'R',tick=cycle(phase+(sign<0?.5:0))
  // Quantize only the landing, to the closest simulation tick. A toe
  // a fraction of a millisecond from the floor can already bear weight.
  const pre=stop&&!post&&!stair&&!state.narrow&&(1.-tick)<rate*min(dt,.017)*.52
  const u=pre?0:tick
  const ankle=b['foot'+k],toe=b['toe'+k]
  const touch=stop&&u<contact&&speed>.18
  const stance=clamp(u/contact),air=clamp((u-contact)/(1-contact))
  const toeOff=ramp(.492-.387*jog,1,stance)*(1-ramp(.0,.32,air))
  const airborne=sin(PI*air)
  const descending=stepsNear*ramp(.174,.86,cross)
  const initial=mix(mix(-.145,.039,jog),.146,descending)
  const pitch0=initial*(1.-ramp(0,.348,stance))
  const tilt=mix(.492,.748,jog)
  const angle0=mix(pitch0+tilt*toeOff,.186+.76*stance,scurry)
  const angle1=mix(.49*cos(PI*air)*ramp(1,.73,air)-.15*ramp(.69,.936,air),spline(boot,air),jog)
  const readyAngle=mix(angle1,mix(.611,.146,ramp(.392,1,air)),descending*ramp(.361,.713,air))
  const pitch= u<contact?angle0:readyAngle+scurry*(.198*ramp(.231,0,air)+.147*ramp(.881,1,air))
  const sprintPitch=u<contact?.341+.766*stance:angle1+.359*ramp(.193,0,air)+.302*ramp(.829,1.,air)
  let angle=run*mix(pitch,sprintPitch,dart)
  const rest=spline(arcs[role]||arcs.bal,angle)
  const length=toe.home.z,drop=-toe.home.y
  let yaw=sign*(.095-.056*run)*(state.narrow?.174:1)
  // Rotate around the ball of the foot. The toe stays in place as the
  // heel rises. On a walk the initial contact rolls in from the heel.
  let roll=max(angle,0)
  const back=length*(1.-cos(angle))+drop*sin(angle)
  const apex=mix(.08,.31+.104*fast,jog)*L/.68
  const step=mix(airborne*(.91+.24*cos(PI*air)),spline(arch,air),jog)
  let y=rest+run*apex*step
  const span=movingFeet
  const along=u<contact?front-stance:front-1+mix(air*air*(3-2*air)-.054*sin(TAU*air),spline(mount,air),jog)
  let z=.018+span*along*run+back,x=sign*(mix(unit,state.narrow?.058:role==='rakshasa'?.162-.038*fast:.087-.017*fast,run)+.018*airborne*run)
  if(air>0&&jog>.001){
   const drive=jog*run*ramp(.01,.162,air)*ramp(1-.031*scurry,.876-.068*scurry,air)
   const thighAngle=spline(thigh,air)*(.812+.188*fast)
   const shinAngle=spline(shin,air)*(.887+.113*fast)
   const a=b['shin'+k].home.length(),c=ankle.home.length()
   const reach=b.hips.home.y+b['thigh'+k].home.y+bob
   const bottom=reach-a*cos(thighAngle)-c*cos(shinAngle)
   const front=.021+a*sin(thighAngle)+c*sin(shinAngle)
   const clearance=mix(.051,.114,fast)*airborne*L
   y=mix(y,max(rest+clearance,bottom),drive)
   z=mix(z,front,drive)
  }
  if(dart>.001&&u>.831){
   // The foot is already coming back as it meets the ground. Begin
   // that sweep in the air so the shin does not reverse in one tick.
   const before=(1.-u)/max(rate,.5)
   const overshoot=speed*before/scale*Math.exp(-before/.0164)
   const reach=.018+span*front*run+back+overshoot
   const aim=rest+(.82*before+.011*sin(PI*clamp(before/.054)))/scale
   const part=dart*ramp(.831,.985,u)
   z=mix(z,reach,part)
   y=mix(y,aim,part)
  }
  if(wade>.001&&air>0){
   // Lift the knee through the surface and bring the ball of the foot
   // forward before setting it down. Water resists a backward kick.
   const clear=wade*run*airborne
   y+=.203*clear
   z+=clear*(.055+.064*cos(air*PI))
   x+=sign*clear*.041
  }
  const goal=V(x,y,z)
  const leg=actor.floor[k]??={u,active:false,released:1,hip:V(),lag:V(),foot:V()}
  const ready=!!state.groundAt&&!authored&&moving&&!state.kneel
  // Track a support through its whole stance. Never relatch the same
  // step if decelerating makes the theoretical stance time longer.
  if(u<leg.u||!ready||!stop)leg.passed=false
  leg.u=u
  const toeWorld=(yaw)=>V(toe.home.x,0,length-back).applyAxisAngle(UP,yaw)
  const begin=ready&&touch&&!leg.passed&&(!leg.liftOut||leg.liftOut.t>.089)
  // Preview the next metatarsal contact. Resolve the whole footprint
  // to a single tread before weight arrives and keep that anchor until
  // push-off. A lip under the arch can't support the ball of the foot.
  const ledges=ready&&state.treads?.length&&!state.narrow
  out.treads=ledges
  let scout=null
  if(!ledges||!stair||speed<.16)leg.preview=null
  if(ledges&&(air>.003||leg.spring)&&(!leg.active||!touch)&&speed>.23){
   const seconds=(1-u)/max(.83,rate)
   // Account for braking on approach. Don't plan for the length of
   // an unimpeded sprint from the courtyard onto the first tread.
   const runup=stair?mix(1,min(1,3.376/speed),ramp(.016,.109,seconds)*ramp(.44,.82,abs(cross))):1
   const q=V(x,0,.018+front*span*run+length).multiplyScalar(scale)
    .applyQuaternion(root.quaternion).add(root.position).addScaledVector(state.velocity,seconds*runup)
   const align=chooseTread(state.treads,q,travelYaw+yaw,scale)
   if(stair){
    const target=align?q.clone().add(align):q.clone()
    const old=leg.preview
    const reach=old?Math.hypot(old.x-root.position.x-state.velocity.x*seconds*runup,old.z-root.position.z-state.velocity.z*seconds*runup):Infinity
    if(reach>.316||Math.hypot(old.x-q.x,old.z-q.z)>.155){
     leg.preview=target
    }else if(air<.87&&state.stairAt(old)===state.stairAt(target)){
     old.lerp(target,1-Math.exp(-dt*17.82))
    }
    // A sudden speed change may move the planned landing to an
    // adjacent step. Carry the swinging foot across, never replace
    // its screen position in one frame.
    if(!leg.toward||air<.071||air<leg.prevAir)leg.toward=leg.preview.clone()
    else leg.toward.lerp(leg.preview,1-Math.exp(-dt*mix(14,79,ramp(.649,.932,air))))
    leg.prevAir=air
    const turnIn=leg.toward.clone().sub(q).applyQuaternion(inv)
    turnIn.y=0
    goal.addScaledVector(turnIn,stair.weight*ramp(.092,.833,air)/scale)
    q.copy(leg.preview)
    const floor=state.stairAt(q)
    const shift=q.clone().sub(root.position).addScaledVector(state.velocity,-seconds*runup).applyQuaternion(inv).multiplyScalar(1/scale)
    scout={floor,shift,time:seconds}
    if(descending>.01&&leg.floor>floor+.042){
     // Reach over the lip before lowering the heel, so the sole
     // clears the last tread while the opposite knee is still bent.
     const reach=q.clone().sub(root.position).applyQuaternion(inv)
      .multiplyScalar(1/scale).sub(toeWorld(yaw))
     const advance=descending*ramp(.429,.783,air)
     goal.x=mix(goal.x,reach.x,advance)
     goal.z=mix(goal.z,min(reach.z,.452),advance)
    }
   }
  }
  let plant=false,fixed=null
  if(begin&&!leg.active){
   const q=goal.clone().add(toeWorld(yaw))
   leg.foot.copy(q).setY(0).multiplyScalar(scale).applyQuaternion(root.quaternion).add(root.position)
   leg.yaw=yaw+travelYaw
   if(ledges){
    if(leg.preview&&Math.hypot(leg.preview.x-leg.foot.x,leg.preview.z-leg.foot.z)<.196)leg.foot.copy(leg.preview).setY(root.position.y)
    leg.preview=null;leg.toward=null
    const shift=chooseTread(state.treads,leg.foot,leg.yaw,scale)
    if(shift)leg.foot.add(shift)
   }
   leg.active=true;leg.released=1
  }
  if(leg.active){
   const twist=deltaAngle(travelYaw,leg.yaw)
   const loaded=clamp(twist,-.68,.68)
   const locked=leg.foot.clone().sub(root.position).applyQuaternion(inv).multiplyScalar(1/scale).sub(toeWorld(loaded))
   const delta=Math.hypot(locked.x-x,locked.z-z)
   const stretch=Math.hypot(locked.x-sign*.092,locked.z-.018)
   const crossing=locked.x*sign<-.013
   // A burst of acceleration can overtake the ball of the foot
   // before the usual toe-off phase. Free the trailing ankle when
   // the last sliver of reach would pull the body sharply backwards.
   let releaseEarly=false
   if((field||state.supportAt)&&role==='bal'&&!state.narrow&&ready&&touch&&locked.z<-.231&&u>.077){
    const drop=clamp((root.position.y-state.groundAt(leg.foot))/scale,-.054,.097)
    releaseEarly=stretch+drop*.786>L*(.538+.026*fast)
   }
   const entering=stair&&touch&&u<.156
   const breakStep=stretch>L*(entering?.754:.607)||abs(twist)>.887||crossing||delta>L*(entering?.633:.48)
   if(ready&&touch&&!breakStep&&!releaseEarly){
    goal.x=locked.x;goal.z=locked.z;yaw=loaded
    fixed={p:leg.foot.clone()};plant=true
    leg.offset=goal.clone().sub(V(x,y,z))
   }else{
    leg.active=false;leg.passed=u>=.05
    if(ready&&leg.offset){
     leg.lag.copy(leg.offset)
     leg.released=0
     leg.depart=loaded
     leg.pivot=breakStep&&touch&&!stair&&!releaseEarly||speed<.817||abs(twist)>.655
     leg.spring=leg.pivot?null:{
      y:(actor.baseY??root.position.y)+ankle.here.y*scale,
      tilt:actor.stepPitch?.[k]||0,clock:0
     }
    }
   }
  }
  if(!ready)leg.released=1
  if(!ready||plant)leg.spring=null
  if(!ready||!stair)leg.floor=null
  if(!plant&&leg.released<1){
   const span=leg.pivot?.147:.087
   const k=leg.released=clamp(leg.released+dt/span)
   const f=1-ramp(0,1,k)
   goal.addScaledVector(leg.lag,f)
   goal.x=sign*max(.027,sign*goal.x)
   yaw=mix(yaw,leg.depart,f)
   if(leg.pivot)goal.y+=sin(PI*k)*.058
   if(leg.spring&&!stair&&!state.narrow){
    // Leave the forefoot behind as the heel comes free. Without this
    // short follow-through, the toes instantly inherit the full forward
    // speed of the body and skim the ground at the end of a fast step.
    const since=leg.spring.clock+dt
    const release=.798*ramp(.079,.001,since)*jog
    const old=leg.foot.clone().sub(root.position).applyQuaternion(inv).multiplyScalar(1/scale).sub(toeWorld(yaw))
    const dx=old.x-goal.x,dz=old.z-goal.z
    const k=release*min(1,.119/Math.max(.001,Math.hypot(dx,dz)))
    goal.x+=k*dx;goal.z+=k*dz
   }
  }
  const arrival=state.arrival?.[k]
  if(pivot){
   const {arc,span}=pivot
   const first=sign===lead
   const start=ramp(first?0:1,first?1:2,steps)
   const finish=ramp(first?2:3,first?3:4,steps)
   const pivotAt=mix((first?.363:.624)*start,1,finish)
   const lift=sin(PI*start)+sin(PI*finish)
   const axis=(pivotAt-arc)*span
   const x=sign*(unit+.029*lift),z=.018+.032*lift
   goal.set(arrival?mix(arrival.x,x,start):x,rest+.081*lift,arrival?mix(arrival.z,z,start):z).applyAxisAngle(UP,axis)
   yaw=axis+(arrival?mix(arrival.yaw,yaw,start):yaw)
   // The existing step event places both the contact shadow and the
   // footstep sound. Suppress an extra onset on the already loaded foot.
   if(lift<.006&&steps>.16){
    fixed={p:goal.clone().setY(0).multiplyScalar(scale).applyQuaternion(root.quaternion).add(root.position)}
    plant=true
   }
  }else if(arrival){
   goal.x=arrival.x;goal.z=arrival.z;yaw=arrival.yaw
  }
  if(role==='bal'){
   yaw=placeFoot(leg,post,root,inv,scale,dt,k,goal,yaw,rest)
   if(post){
    // The stand already owns ankle travel and the loaded foot. An old
    // running follow-through must never lift the other ankle as well.
    if(state.duelStep){
     leg.spring=null
     leg.released=1
     const f=post[k]
     angle=f.arrive==null||plant?0:f.toe*ramp(.092,0,f.arrive)
     roll=max(angle,0)
     if(!plant&&f.arrive!=null)goal.y=max(goal.y,rest+f.above*ramp(.115,0,f.arrive))
    }
    plant=post.sign!==sign||post.lift<.005
    if(plant)fixed={p:leg.flatPoint.clone().add(toeWorld(yaw).multiplyScalar(scale).applyQuaternion(root.quaternion))}
   }
  }
  if(state.backstep){
   const f=fallFoot(actor,state,k,goal,leg,angle,yaw,rest)
   angle=f.angle;yaw=f.yaw;roll=max(0,angle);plant=f.loaded;fixed=f.fixed
  }
  let bank=0,slope=0,under=0
  if(state.groundAt&&moving&&!state.kneel){
   const q=goal.clone().multiplyScalar(scale).applyQuaternion(root.quaternion).add(root.position)
   if(ledges&&stair&&leg.floor!=null&&leg.spring){
    const t=leg.spring.clock+dt,target=leg.floor
    if((scout?.floor??stair.y)>target+.04){
     // Keep the ball just short of the riser until it has risen
     // past it. Let the knee lead the forward motion.
     const delay=mix(.106,.066,jog)
     const follow=ramp(.43*delay,delay*1.35,t)*stair.weight+1-stair.weight
     const ball=toeWorld(yaw).multiplyScalar(scale).applyQuaternion(root.quaternion).add(q)
     const shift=leg.foot.clone().sub(ball).applyQuaternion(inv)
     shift.y=0
     goal.addScaledVector(shift,(1-follow)/scale)
     q.copy(goal).multiplyScalar(scale).applyQuaternion(root.quaternion).add(root.position)
    }
   }
   const {offset:delta,bank:incline,slope:banking}=grounding(state,q,root.position.y,travelYaw+yaw,scale,length,back,airborne)
   if(Number.isFinite(delta)){
    bank=incline;slope=banking||0;under=rest/cos(bank)+delta
    // A recovering heel already clear of a ledge must not be lifted
    // a second time when the terrain under it changes height.
    const free=plant?0:ramp(.008,.111,airborne)
    const gap=max(0,goal.y-rest)
    const lift=mix(delta,max(0,delta-.782*gap),free)
    goal.y+=lift+rest*(1./cos(bank)-1)
    if(plant){
     const roll=angle+bank
     const correction=(length*(cos(angle)-cos(roll))+drop*(sin(roll)-sin(angle)))
     goal.x+=sin(yaw)*correction;goal.z+=cos(yaw)*correction
    }
    // A recovering foot can arrive at ground height while it is still
    // overtaking the body. Preserve daylight through the forward swing.
    // Time to the next load, in seconds, sets the final approach speed.
    if(!plant&&!post&&!stair&&air>.47&&speed>.16&&!state.narrow){
     const time=(1-u)/max(.87,rate)
     const speedUp=mix(.66,1.746,jog)*run
     const clear=min(.094*L,time*speedUp/scale)
     const turnOver=ramp(.47,.712,air)
     goal.y=max(goal.y,under+turnOver*clear)
    }
    if(ledges&&stair){
     if(plant)leg.floor=root.position.y+scale*delta
     else if(air>0&&speed>.23){
      const h=leg.floor??stair.y,other=scout?.floor??h
      const start=clamp((h-root.position.y)/scale,-.269,.403)
      const end=clamp((other-root.position.y)/scale,-.367,.403)
      const between=mix(start,end,end>start?ramp(.15,.644,air):ramp(.094,.839,air))
      // Carry the high step through the same arc as the knee. The
      // baseline lift already clears much of a riser. Adding both
      // entire heights would fold the shin into its own thigh.
      const level=grade
      const extra=mix(gap*.22,gap*.973,ramp(.19,.035,abs(between-level)))
      const clear=rest+max(between+min(extra,.052*airborne),level+gap*.665-(level-between)*ramp(.633,.933,air))
      goal.y=mix(goal.y,max(rest+delta,clear),stair.weight)
     }
    }
    out.up=max(out.up,lift*(1.-free))
    // Let the heel rise from the last real point of contact. The
    // support can be well below the hips on a slope. Switching to
    // the height of the body at toe-off snaps the tibia backwards.
    if(leg.spring){
     const dtSince=leg.spring.clock+=dt
     const follow=ramp(.003,mix(.151,.084,jog),dtSince)
     const departure=(leg.spring.y+dtSince*(.519+.513*jog+.644*fast)-root.position.y)/scale
     const minimum=rest/cos(bank)+delta
     let liftOff=mix(min(departure,goal.y),goal.y,follow)
     if(stair&&leg.floor!=null){
      const stepHeight=(scout?.floor??stair.y)-leg.floor
      if(stepHeight>.055){
       const span=mix(.106,.066,jog)
       const high=leg.floor+min(.144,stepHeight+.023)
       const up=mix(leg.spring.y,high+rest*scale,ramp(0,span,dtSince))
       const arc=mix((up-root.position.y)/scale,goal.y,ramp(span*.88,span*1.381,dtSince))
       liftOff=mix(liftOff,arc,stair.weight)
      }
     }
     const lift=1-Math.exp(-dtSince*33.8)
     const recoil=stair?0:min(.107*L*lift,dtSince*1.946/scale)*run*jog
     goal.y=max(minimum+recoil,liftOff)
     bank=mix(clamp(leg.spring.tilt-angle,-.27,.23),bank,ramp(0,.063,dtSince))
     if(follow>=1)leg.spring=null
    }
   }
  }
  out.legs[k]={goal,under,scout,angle:angle+bank,yaw,slope,roll,plant,fixed,air,stance,u,held:!!arrival&&!pivot}
  if(ready&&actor.soles&&(state.bough||state.supportAt))loadPad(actor,state,out.legs[k],k)
 }
 if(role==='bal'){
  const strideLift=actor.liftOnWood=damp(actor.liftOnWood||0,field?out.up:0,13,dt)
  if(field)out.up=mix(out.up,strideLift*.642,ramp(.07,.88,run))
 }
 return out
}

// The forward and rear extents come from the actual skinned toes
// and heel. Treads can face any direction. Only correct the nearer
// edge and ignore the vertical face hidden behind the next riser.
function chooseTread(treads,anchor,angle,scale){
 const sx=sin(angle),sz=cos(angle)
 const x=anchor.x-.043*scale*sx,z=anchor.z-.043*scale*sz
 let shift=null,top=-Infinity
 for(const t of treads){
  if(t.p.y>anchor.y+.429||t.p.y<anchor.y-.419||t.p.y<top)continue
  const dx=x-t.p.x,dz=z-t.p.z
  const u=dx*t.nz-dz*t.nx,v=dx*t.nx+dz*t.nz
  const gu=abs(u)-t.w,gv=abs(v)-t.d
  if(max(gu,gv)>.124)continue
  top=t.p.y
  let nx=t.nx,nz=t.nz,dist=gv,sign=v
  if(gu>gv){nx=t.nz;nz=-t.nx;dist=gu;sign=u}
  const span=scale*(.151*abs(sx*nx+sz*nz)+.059*abs(sz*nx-sx*nz)+.006)
  if(abs(dist)>=span){shift=null;continue}
  // Prefer the near tread when either side of the lip can
  // accept the foot. A distant plant on the lower step would
  // exceed the leg's reach before the hips cross the riser.
  const approach=(sx*nx+sz*nz)*(sign<0?-1:1)
  const nudge=(dist<approach*.058?-span-dist:span-dist)*(sign<0?-1:1)
  shift=V(nx*nudge,0,nz*nudge)
 }
 return shift
}

// Find the lowest supportable pelvis height before solving the two legs.
// Keep a small bend in the knee at full extension. The stance calculation
// uses the pelvis rotation that will actually be rendered.
export function settle(actor,gait,dt){
 const b=actor.b,H=b.hips
 let must=0
 for(const k of ['L','R']){
  const {goal,plant,scout,held}=gait.legs[k]
  if(!plant&&!held&&!scout&&!gait.tug)continue
  const start=b['thigh'+k].home.clone().applyQuaternion(H.net).add(H.here)
  // Leave spring in a running leg even if the landing is downhill.
  const length=b['shin'+k].home.length()+b['foot'+k].home.length()
  const L=length-(gait.tug?.014:.0017)-.026*gait.run*gait.jog
  const x=start.x-goal.x,z=start.z-goal.z
  if(plant||held||gait.tug){
   const cap=goal.y+sqrt(max(.03,L*L-x*x-z*z))
   must=max(must,start.y-cap)
  }else if(scout&&scout.time<.173){
   const step=(scout.floor-actor.root.position.y)/actor.scale
   const z=start.z-scout.shift.z+b['toe'+k].home.z,x=start.x-scout.shift.x
   const cap=.076+step+sqrt(max(.03,L*L-x*x-z*z))
   const factor=ramp(.161,0,scout.time)
   must=max(must,(start.y-cap)*factor)
  }
 }
 const prev=actor.support||0
 actor.support=clamp(max(must,damp(prev,must,gait.treads?15:18,dt)),0,gait.treads?.285:.108)
 H.position.y-=actor.support
 H.here.copy(H.position)
 if(gait.stepsNear&&gait.running){
  for(const k of ['L','R']){
   const {goal,plant,under}=gait.legs[k]
   if(plant)continue
   const start=b['thigh'+k].home.clone().applyQuaternion(H.net).add(H.here)
   const z=start.z-goal.z
   const cap=start.y-.281+.37*abs(z)
   goal.y=mix(goal.y,max(under,min(goal.y,cap)),gait.stepsNear)
  }
 }
 if(!gait.running||gait.jog<.05)return
 for(const k of ['L','R']){
  const {goal,plant}=gait.legs[k]
  if(plant||gait.stepsNear>.53&&gait.legs[k].air<.23)continue
  const start=b['thigh'+k].home.clone().applyQuaternion(H.net).add(H.here)
  const length=b['shin'+k].home.length()+b['foot'+k].home.length()
  if(gait.stepsNear>.153&&goal.z>start.z){
   const x=goal.x-start.x,z=goal.z-start.z
   const flex=mix(.053,.014,ramp(.691,.968,gait.legs[k].air))
   goal.y=max(goal.y,start.y-sqrt(max(.036,(length-flex)**2-x*x-z*z)))
   continue
  }
  const span=goal.distanceTo(start)
  // As the toes leave the floor, relax into the bend. Do not let an
  // unsupported ankle drive the knee through full extension.
  const shoulder=length*(1.-.094*gait.run*gait.jog)
  const room=.054*gait.run*gait.jog*length
  if(span>shoulder&&room>0){
   const natural=shoulder+room*(1.-Math.exp(-(span-shoulder)/room))
   goal.lerp(start,1-natural/span)
  }
 }
}



// Sample the same sole footprint on arrival from a climb and at rest.
// A foot may straddle a high ridge in the centre of a narrow branch.
export function grounding(state,q,floor,ta,scale,length,back=0,airborne=0){
   if(state.narrow||state.bough)return branchPlane(state.groundAt,q,floor,ta,scale,airborne,state.bough)
   const alongX=sin(ta)*scale,alongZ=cos(ta)*scale
   const rear=state.onStep?-.055:-.023,fore=length+(state.onStep?.072:.026)-back
   const rearY=state.groundAt(q.clone().add(V(alongX*rear,0,alongZ*rear)))
   const toeY=state.groundAt(q.clone().add(V(alongX*fore,0,alongZ*fore)))
   let high=max(rearY,toeY)
   const sole=high>floor+.018||abs(toeY-rearY)>.013||state.onStep
   if(sole){
    const lateralX=cos(ta)*scale*.052,lateralZ=-sin(ta)*scale*.052
    for(const side of [-1,1]){
     const shift=V(lateralX*side,0,lateralZ*side)
     const a=state.groundAt(q.clone().add(shift).add(V(alongX*(rear-.012),0,alongZ*(rear-.012))))
     const b=state.groundAt(q.clone().add(shift).add(V(alongX*(fore+.034),0,alongZ*(fore+.034))))
     high=max(high,a,b)
    }
   }
   const dh=(toeY-rearY)/scale
   if(Number.isFinite(high)){
    const curve=ramp(.57,.27,abs(dh)/max(.041,fore-rear))
    const offset=high>max(rearY,toeY)+.041?high:mix(high,mix(rearY,toeY,-rear/(fore-rear)),curve)
    const delta=clamp((offset-floor)/scale,state.onStep?-.176:-.148,state.onStep?.348:.238)
    const bank=-Math.atan2(dh,fore-rear)*curve*(1.-ramp(.04,.27,airborne))
    return {offset:delta,bank}
   }
   return {offset:0,bank:0}
}
// Fit a small tilted sole to the facets of a round bough. A rigid
// horizontal sole balanced on an average height would cut through the
// crown at one side and float on the other.
function branchPlane(height,q,floor,angle,scale,air,broad){
 const s=sin(angle),c=cos(angle),samples=[]
 const heights=(x,z)=>{
  const p=q.clone()
  p.x+=(x*c+z*s)*scale;p.z+=(z*c-x*s)*scale
  const h=(height(p)-floor)/scale
  if(!Number.isFinite(h)||h<(broad?-.355:-.26)||h>(broad?.407:.28))return
  samples.push([x,z,h]);return h
 }
 const left=[],right=[],fore=[],rear=[]
 for(const x of [-.04,0,.04])for(const z of [-.023,.081,.164]){
  const h=heights(x,z)
  if(h==null)continue
  if(x>0)left.push(h)
  if(x<0)right.push(h)
  if(z>.11)fore.push(h)
  if(z<0)rear.push(h)
 }
 const avg=a=>a.reduce((w,v)=>w+v,0)/a.length
 const f=1-ramp(.021,.344,air)
 const rise=fore.length&&rear.length?clamp((avg(fore)-avg(rear))/.187,-.574,.626)*f:0
 const cross=left.length&&right.length?clamp((avg(left)-avg(right))/.08,-.424,.424)*f:0
 const bank=-Math.atan(rise)
 let high=-.177
 for(const [x,z,h] of samples)high=max(high,h-z*rise-x*cross)
 return {offset:samples.length?clamp(high,broad?-.192:-.106,broad?.269:.198):0,bank,slope:Math.atan(cross*cos(bank))}
}


// A backwards step measured from the first footprint instead of the hips.
// The lead foot unloads, rolls past the stance foot and gets a new support
// plane. While the player lets go, the points stay on the original timbers.
export function towStep(actor,state,s,step){
 const {root,scale}=actor,{u:phase,edge}=state.tug
 const t=phase*2,cycle=Math.floor(t),u=t-cycle
 const v=s>0?ramp(0,.499,u):ramp(.501,1,u)
 const lift=sin(PI*v)
 const q=edge.clone().add(V(-.006+s*.076,0,.016-(cycle+v)*.5205))
 const side=s*(.084+.021*lift)
 const plane=grounding({...state,bough:true},q,root.position.y,root.rotation.y+side,scale,0)
 const goal=actor.modelPoint(q)
 goal.y=plane.offset+.0763/cos(plane.bank)+.131*lift
 step.angle=plane.bank+.176*lift;step.roll=0
 step.yaw=side;step.slope=plane.slope
 step.goal.copy(goal)
 step.plant=lift<.046
 if(step.plant){
  q.y=root.position.y+plane.offset*scale
  step.fixed={p:q}
 }
}
