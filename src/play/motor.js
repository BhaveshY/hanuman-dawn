import {leavingPorch,porchStance} from './porch.js'
import {approachStone,nearSide,passRoots} from './threshold.js'
import {stepOnAir,crossing} from './second-step.js'
import {catchWind,rideWind,windPose} from './lift.js'
import {reachVine,swing,swingAim,coilAt,looseVine} from './swing.js'
import {traction,steer,turnBody,pace,pluckingStep,springOff} from './locomotion.js'
import {climbTree,treePose,climbRoot,approaching} from './climb.js'
import {balanceInput} from './perch.js'
import {nearestBough,trunkAt} from './bark.js'
import {collide,staircase} from './footing.js'
import {meetBranch,catchEdge,hang} from './branch.js'
import {buoyancy,kickOff,paddle} from './swim.js'
import {castScale} from '../scale.js'
import {V,PI,TAU,forward,flat,clamp,sin,cos,min,max,sqrt,abs,hypot,atan2,turn,damp,deltaAngle,bell,ramp,mix,ease,projectXZ} from '../math.js'
import {floorWater} from './land.js'

export const gravity=19.8
export const blank=()=>({move:V(),tap:false,jump:false,reach:false,grab:false,run:false,up:0,call:false})
const XZ=(a,b)=>V(b.x-a.x,0,b.z-a.z)
function area(o){return o.type==='rock'?min(o.rx,o.rz):o.r}
function toCentre(o,p){
 if(o.fork)return nearestBough(o,p.x,p.z).p
 if(o.type==='rock')return o.p.clone()
 const t=projectXZ(p,o.a,o.b);return o.a.clone().lerp(o.b,t)
}
// The last bough, the child's flight and the petals in his wake all use
// the same trajectory, so a change of speed cannot separate them.
export function flightPoint(p,origin,t){
 const u=max(0,t-.311),clock=u-.94*ramp(1.02,3.54,u)
 const run=clock*(4.64+1.82*clock+.216*clock*clock)
 p.copy(origin)
 p.x+=run;p.z+=run*.079+.41*sin(clock*1.67)
 p.y+=3.83*(1-Math.exp(-3.42*clock))+5.32*(1-Math.exp(-.671*clock))+.176*run
 return p
}
const landingGrip=(drive,room)=>drive>.08?(room?.type==='rock'?.7:.894):.44
export class Motor {
 constructor(land,emit){
  this.land=land;this.emit=emit;this.gravity=gravity;this.clock=0
  this.p=V();this.v=V();this.safe=V();this.yaw=PI;this.hand=V()
  this.sinceLeap=99;this.age=0;this.jumps=0;this.grabs=0;this.falls=0
  this.reset(V(),PI)
 }
 get speed(){return hypot(this.v.x,this.v.z)}
 get riding(){return this.mode==='swing'||this.mode==='root'||this.mode==='tree'||this.mode==='lift'||this.mode==='branch'}
 reset(p,yaw=this.yaw,support=null){
  this.departure=null
  this.rootBias=0;this.rootHeight=null;this.riser=null
  this.mode='free';this.attach=null;this.age=0;this.p.copy(p);this.yaw=yaw
  this.airStep=null;this.kicked=null;this.drive=0;this.coil=null;this.checkStep=null;this.atLip=0;this.spin=0;this.turnTime=0;this.takeoff=null;this.facing=yaw
  this.v.set(0,0,0);this.ground=true;this.vy=0;this.lean=0;this.landBeat=0;this.duck=0;this.prep=0;this.travel=0;this.dropTime=0
  this.magnet=null;this.reaching=null;this.grace=.115;this.buffer=0;this.catchTime=0;this.palmHeld=false;this.sinceLeap=99;this.justLanded=0;this.plant=0
  // A stone may have risen since the save or during recovery. Resolve
  // its current surface before applying the ordinary walking ceiling.
  const height=support?this.land.timberTop(support,p.x,p.z,.18):-Infinity
  const cap=Number.isFinite(height)&&abs(height-p.y)<2.78?height+.12:p.y+.5
  this.foot=this.land.surface(p.x,p.z,cap,.18);this.p.y=this.foot.y;this.homeY=this.p.y
  this.highReturn=null;this.descending=false
  this.safe.copy(this.p);this.safety=this.foot.room;this.returnHere()
  this.fallGrace=0;this.wet=false;this.stroke=0
  this.climb=0;this.vault=0;this.atVine=null;this.leavingVine=null;this.soar=0;this.kick=0;this.glide=0;this.drive=0
  this.approach=null;this.rootDelay=0;this.treeDelay=0;this.crest=null;this.bracing=null;this.slap=-1;this.fromTree=null;this.release=0;this.blockJump=0;this.hang=0
 }
 snap(p,dir=this.yaw){
  this.reset(p,dir);this.safe.copy(this.p)
 }
 // Save a point with actual support under it. A moving stone is sampled again on return.
 returnHere(p=this.p){
  const land=this.land
  const foot=p===this.p&&this.foot?this.foot:land.surface(p.x,p.z,p.y+.34,.18)
  if(foot.depth>.03)return false
  if(this.highReturn&&p.y>=this.highReturn.p.y-.45)this.highReturn=null
  this.safe.copy(p);this.safety=foot.room
  if(!foot.room)return true
  const o=foot.room
  // A toe can land past the visible bevel. A recovery cannot start there.
  const mid=toCentre(o,p)
  const stone=o.type==='rock'&&o.p.y<2.81&&p.x>72&&p.x<255
  const inset=stone?min(area(o)*.906,this.carry==='fawn'?1.68:1.425):o.amp?.52:.29
  const lip=land.edge(o,p.x,p.z)
  if(o.sapwood&&!o.sill){
   // A log rounds off before its nominal radius, especially on the
   // inside of a bend. Return both feet to the centre of its upper
   // surface so he can stand up, turn and walk away in either direction.
   this.safe.lerp(mid,.88)
  }else if(lip>-inset){
   const ratio=(inset+lip)/max(.001,area(o)+lip)
   this.safe.lerp(mid,clamp(ratio))
  }
  const support=land.timberTop(o,this.safe.x,this.safe.z)
  if(!Number.isFinite(support))this.safe.copy(mid)
  const y=land.timberTop(o,this.safe.x,this.safe.z,.106)
  this.safe.y=Number.isFinite(y)?y:p.y
  return true
 }
 tether(reason){
  if(this.mode==='back'||this.mode==='sun')return
  const wet=reason==='water'
  this.airStep=null;this.kicked=null;this.mode='back';this.age=0;this.falls++;this.atVine=null;this.magnet=null;this.ground=false
  const high=reason==='call'&&this.highReturn
  const a=(high?high.p:this.safe).clone()
  const room=high?high.room:this.safety
  this.descending=false
  const h=room?this.land.timberTop(room,a.x,a.z):-Infinity
  a.y=Number.isFinite(h)?h:this.land.ground(a.x,a.z,a.y+.36,.18)
  this.attach={from:this.p.clone(),to:a,room,reason,look:this.yaw,duration:clamp(.65+a.distanceTo(this.p)*.039,.79,1.76)}
  this.emit(wet?'splash':'wind',this.p,{reason})
  this.buffer=0;this.catchTime=0;this.palmHeld=false
 }
 tryRoot(o){
  if(this.mode!=='free'||this.rootDelay>0||flat(this.p,o.foot)>1.49||abs(this.p.y-o.foot.y)>1.76)return false
  if(!this.approach)this.approach={o,t:0}
  return true
 }
 tryRope(o){
  if(this.mode!=='free'||flat(this.p,o.take)>max(2.35,o.distance*.23)||abs(this.p.y-o.take.y)>2.24)return false
  return reachVine(this,o)
 }
 tryGust(o){
  if(this.mode!=='free'||flat(this.p,o.p)>o.r+.4||abs(this.p.y-o.p.y)>1.82)return false
  catchWind(this,o);return true
 }
 begin(mode,o){
  this.departure=null
  this.rootBias=0;this.rootHeight=null;this.riser=null;this.coil=null;this.mode=mode;this.age=0;this.ground=false;this.grace=0;this.catchTime=0;this.palmHeld=false;this.buffer=0;this.magnet=null
  this.attach={o,start:this.p.clone(),vel:this.v.clone(),heading:this.yaw}
  this.v.set(0,0,0);this.sinceLeap=0;this.prep=0;this.rootDelay=0;this.climb=0
 }
 sunrise(){
  this.begin('sun',null);this.emit('leap',this.p)
 }
 moveAttach(dt,input){
  const pos=this.p,old=pos.clone(),a=this.attach,t=this.age
  switch(this.mode){
   case 'branch':hang(this,dt,input);break
   case 'tree':climbTree(this,dt,input);break
   case 'back':{
    const k=clamp(t/a.duration)
    if(a.room?.amp)a.to.y=this.land.platform(a.room,a.to.x,a.to.z)
    pos.copy(a.from).lerp(a.to,ease(k))
    pos.y+=bell(k)*(.95+min(2.1,flat(a.from,a.to)*.18))
    this.soar=bell(k);this.lean=sin(k*TAU)*.41
    if(k>=1){
     const n=this.falls,high=a.reason==='call'?null:this.highReturn
     this.reset(a.to,a.look,a.room)
     this.highReturn=high;this.falls=n
     this.landBeat=.92;this.blockJump=.09;this.emit('land',pos)
    }
    break
   }
   case 'root':climbRoot(this,dt,input);break
   case 'swing':swing(this,dt,input);break
   case 'lift':rideWind(this,dt,input);break
   case 'sun':{
    const u=max(0,t-.311)
    this.yaw=turn(this.yaw,1.49+.043*sin(u*1.77),10.32,dt)
    // His first leap still has the steep acceleration of his little legs.
    // Once Vayu takes over, speed increases along the sun's azimuth.
    flightPoint(pos,a.start,t)
    this.lean=.21*sin(u*1.71)*ramp(0,1.33,u)
    this.soar=ramp(.28,.92,t);this.prep=1.32*bell(t/.308)
    break
   }
  }
  if(this.mode!=='free')this.v.copy(pos).sub(old).multiplyScalar(1/dt)
 }
 jump(input,target){
  const m=input.move.clone(),power=m.length(),vel=this.v,pos=this.p
  const speed=this.speed,fawn=this.carry==='fawn'
  const energy=clamp(speed/pace.run)
  this.v.y=(fawn?7.27:7.52)+energy*.54
  this.mode='free';this.grace=0;this.buffer=0;this.ground=false;this.sinceLeap=0
  this.magnet=null;this.jumps++;this.homeY=pos.y
  this.takeoff={speed,at:this.age,vy:vel.y,id:this.jumps}
  if(power>.075){
   m.normalize()
   const push=max(speed,(input.run?4.95:input.walk?1.77:3.34)*clamp(power*1.14))
   const drive=ramp(-.4,.74,m.dot(vel)/max(speed,.01))
   const strength=1.-ramp(.18,1.76,speed)*(.32+.45*drive)
   vel.x=mix(vel.x,m.x*push,strength);vel.z=mix(vel.z,m.z*push,strength)
  }
  // Restrict assistance to an actual landing across a change in footing.
  // Leave the player's launch alone on paths and in open space.
  const returnTo=this.foot.room?.shape?.crossing
  const branch=returnTo&&power>.15&&XZ(pos,returnTo).normalize().dot(m)>.49
  const goal=branch?returnTo:crossing(this,target,m)||target?.p
  if(goal&&power>.15&&target.kind!=='tag'&&target.kind!=='guide'){
   const diff=XZ(pos,goal),gap=diff.length(),rise=goal.y-pos.y
   const aim=diff.normalize(),facing=aim.dot(m)
   const pad=this.land.surface(goal.x,goal.z,goal.y+.74,.08)
   const source=this.departure?.foot.room||this.foot.room
   const sameLimb=source?.type==='limb'&&(source===pad.room||source.sapwood&&source.sapwood===pad.room?.sapwood)
   const ledge=pad.room&&pad.room!==source||source&&rise<-.26
   if(!sameLimb&&(ledge||target.kind==='land')&&gap>1.17&&gap<(branch?8.21:5.96)&&rise<1.64&&rise>(branch?-6.34:-3.7)&&facing>(branch?.49:.57)){
    const step=target.stone&&!branch?springOff(this,goal,pad.room,gap,input.run):null
    vel.y=step?step.up:max(vel.y,sqrt(2*gravity*max(0,rise+.26)))
    // A lip can be high enough to leave too little time in the air
    // even at full extension. Resolve the needed impulse at push-off.
    const timber=!!(pad.room?.type==='limb'&&!step&&!branch&&rise>.167&&facing>.75)
    if(timber){
     const span=gap/7.108
     if(span*span*gravity>2*rise)vel.y=max(vel.y,min(9.64,rise/span+.5*gravity*span))
    }
    const t=step?.flight??(vel.y+sqrt(max(.12,vel.y*vel.y-2*gravity*rise)))/gravity
    if(step)this.takeoff.stone={...step,arc:deltaAngle(this.yaw,atan2(aim.x,aim.z))}
    const magnitude=min(7.46,gap/t)
    const weight=ramp(.57,.905,facing),guide=branch?.57+.34*weight:.37+.46*weight
    vel.x=mix(vel.x,aim.x*magnitude,guide)
    vel.z=mix(vel.z,aim.z*magnitude,guide)
    const end=step?goal.clone().setY(pos.y+step.rise):goal
    this.magnet={target:end,until:t+.1,branch,timber,weight:branch?.729+.271*weight:.51+.49*weight}
   }
  }
  this.reaching=null
  if(target?.jump&&target.fruit&&(input.grab||input.reach)&&flat(pos,target.fruit.p)<1.35){
   // A plucking leap has a different takeoff from a long jump. Turn
   // slightly so the left shoulder passes under the stem on the way up.
   const fruit=target.fruit.p,dy=fruit.y-pos.y
   const {facing:aim,at}=pluckingStep(this,fruit)
   this.reaching={aim,fruit}
   vel.y=sqrt(2*gravity*clamp(dy-.951,.61,1.56))
   const t=vel.y/gravity
   const push=XZ(pos,at).multiplyScalar(1.34/t).clampLength(0,5.57)
   vel.x=push.x;vel.z=push.z
   this.magnet=null
  }
  if(this.foot.afloat)kickOff(this,input)
  this.takeoff.vy=vel.y
  this.emit('jump',pos,{mat:this.foot.mat,depth:this.foot.depth})
 }
 step(dt,input,target,carry='',guide=target?.p){
  if(this.crest)input=balanceInput(this,input,dt)
  this.treeDelay=max(0,this.treeDelay-dt)
  this.rootDelay=max(0,this.rootDelay-dt)
  if(this.approach&&this.mode==='free')input=approaching(this,dt,input)
  this.clock+=dt;this.age+=dt;this.sinceLeap+=dt;this.blockJump=max(0,this.blockJump-dt);this.carry=carry
  this.duck=max(0,this.duck-dt)
  this.plant=max(0,this.plant-dt);this.landBeat=max(0,this.landBeat-dt*3.85);this.justLanded=max(0,this.justLanded-dt)
  this.kick=damp(this.kick,0,4.2,dt)
  if(this.mode!=='free'){this.moveAttach(dt,input);return}
  const land=this.land,p=this.p,v=this.v
  const was=this.ground,old=p.clone(),surf=this.foot
  const wish=input.move,mag=min(1,wish.length())
  this.drive=mag
  this.soar=0;this.vault=0
  this.grace=was?(surf.room?.type==='rock'?.155:.132):max(0,this.grace-dt)
  this.buffer=input.tap?.184:max(0,this.buffer-dt)
  if(this.kicked&&(was||this.clock-this.kicked.at>1.82))this.kicked=null
  stepOnAir(this,input)
  // Carry an intentional reach through a jump. Normal taps keep their
  // short buffer. Letting go, landing or mounting consumes the held reach.
  this.palmHeld=!was&&input.grab&&(input.reach||this.palmHeld||this.catchTime>0)
  this.catchTime=input.reach?.24:max(0,this.catchTime-dt)
  if(was&&surf.room?.amp)p.y=land.platform(surf.room,p.x,p.z,.23)
  if(this.buffer>0&&this.grace>0&&!this.blockJump&&!this.coil){
   const push=was&&!this.justLanded?mix(.048,.023,ramp(0,5,this.speed)):0
   this.coil={left:push,total:push,grab:input.reach||input.grab,dir:wish.clone(),run:input.run}
  }
  if(this.coil){
   const a=this.coil
   if(a.left>0&&was){
    a.left-=dt
    this.prep=(.49-.196*ramp(0,5,this.speed))*ramp(0,1,1-a.left/a.total)
   }else{
    this.jump({...input,move:mag>.095?wish:a.dir,run:input.run||a.run,grab:a.grab||input.grab},target)
    this.coil=null;this.prep=0
   }
  }
  const spring=this.magnet
  const drive=traction(this,input,carry,dt)
  if(!this.ground&&this.magnet?.rope)swingAim(this,input.move,dt)
  if(!this.ground&&(!this.fromTree||this.sinceLeap>.178))steer(this,input,drive,dt)
  turnBody(this,dt,input,drive)
  p.x+=dt*v.x;p.z+=dt*v.z
  this.people?.(old)
  const support=land.get(p.x,p.z)
  collide(support,p,v,castScale.bal.radius,this.ground,dt)
  land.constrainRocks(p,v,.177,this.ground?.431:v.y<=0?.18:.043)
  const h0=p.y
  const yCap=p.y+(this.ground?.43:v.y<=0?.19:.027)
  let surface=land.surface(p.x,p.z,yCap,this.ground?.167:.176)
  const water=floorWater(p.x,p.z,land.rise)
  if(surface.depth>.53)surface=buoyancy(this,surface,water,dt)
  // Toe room helps retain a foothold. At the approach to a taller
  // rock, that same margin would lift the child alongside the wall,
  // well before either ankle could reach a glancing corner.
  if(this.ground&&surface.room?.type==='rock'&&surface.room!==surf.room&&surface.y-h0>.112){
   const lip=land.surface(p.x,p.z,yCap,.037)
   if(lip.room===surface.room||!surf.room)surface=lip
  }
  const rise=surface.y-h0
  this.glide=damp(this.glide,!this.ground&&this.wind&&input.jump&&v.y<-.3&&this.sinceLeap>.43&&!spring?1:0,6.6,dt)
  const stepDown=surf.room?.type==='rock'&&surface.room!==surf.room
  if(this.ground&&(rise>=(stepDown?-.114:-.313)||!surface.room&&rise>=-.432&&leavingPorch(this,old))&&rise<.61){
   p.y=surface.y;v.y=0;this.homeY=p.y
  }else{
   if(this.ground)this.sinceLeap=0
   if(was||this.takeoff||this.fromTree)this.descending=true
   this.ground=false
   v.y-=dt*gravity
   v.y=max(v.y,-18+this.glide*13.4)
   p.y+=dt*v.y+dt*dt*.5*gravity
   const x=p.x,z=p.z
   if(catchEdge(this,old,surf,surface,was)||meetBranch(this,support,old))return
   if(p.x!==x||p.z!==z){
    surface=land.surface(p.x,p.z,yCap,.176)
    if(surface.depth>.53)surface=buoyancy(this,surface,water,0)
   }
   if(v.y<=0&&p.y<=surface.y+.002){
    this.ground=true;this.justLanded=.17;this.takeoff=null
    p.y=surface.y;this.homeY=p.y;this.magnet=null;this.glide=0
    const energy=clamp(abs(v.y)*.105,.18,1)
    this.landBeat=energy
    if(v.y<-2){
     if(surface.room&&area(surface.room)<2.33)this.plant=.286*energy
     if(!surface.afloat)this.emit('land',p,{energy,mat:surface.mat})
     const grip=landingGrip(mag,surface.room)
     v.x*=grip;v.z*=grip
    }
    v.y=0
   }
  }
  if(was&&!this.ground&&surf.room?.fork){
   // Keep air steering for a crossing from a free-climb fork.
   const tree=surf.room.tree
   this.fromTree={tree,base:tree.minY,high:old.y,depart:old}
  }
  this.foot=surface
  approachStone(this,was,old,surf,dt)
  passRoots(this,dt)
  if((p.x<-60||p.x>383||p.z<-103||p.z>35||p.x>60&&abs(p.z)>46)&&this.mode==='free'){this.tether('edge');return}
  if(this.ground){
   this.departure=null
   // Resolve the actual landing before judging a drop. A distant guide
   // above us is not a collision. Keep that route available by request.
   if((this.descending||this.fromTree)&&surface.depth<.018){
    if(!this.highReturn&&this.safe.y-p.y>1.21&&guide&&guide.y-p.y>1.84&&!land.canWalk(p,guide,.02)){
     this.highReturn={p:this.safe.clone(),room:this.safety}
    }
    this.returnHere()
   }
   this.descending=false;this.fromTree=null
   if(surface.mat==='water'&&!this.wet)this.emit('splash',p.clone().setY(water),{energy:surface.afloat?1:.6})
   if(this.wet&&surface.mat!=='water')this.returnHere()
   this.wet=surface.mat==='water'
   if(this.wet){
    this.travel+=flat(old,p)
    return
   }
   // A high guide may be uphill on the same bank. If the whole path
   // is dry and walkable, allow the step down and claim the new footing.
   // Below a hanging branch or across deep water, keep the old anchor.
   if(this.secure&&!surface.room&&guide&&this.safe.y-p.y>1.21&&guide.y-p.y>1.84){
    if(surface.depth<-.04&&land.canWalk(p,guide,.02))this.returnHere()
    else{this.tether('branch');return}
   }
   if(this.secure&&surface.depth<-.04){
    const on=surface.room
    if(on&&land.edge(on,p.x,p.z)<-.21||!on&&(!guide||guide.y<p.y+2.08))this.returnHere()
   }
  }
  if(this.secure&&this.ground&&p.y<this.safe.y-1.42&&!surface.room&&this.safe.y>3.62)this.tether('branch')
  const near=land.trunks.length&&!this.carry&&!this.reaching&&this.mode==='free'?trunkAt(land,p,forward(this.yaw),.939+.128*this.speed):null
  if(near){
   const inward=-this.v.x*sin(near.angle)-this.v.z*cos(near.angle)
   near.closing=clamp(inward,0,6.51)
  }
  const touch=near&&near.alignment>.189&&near.gap<.421
  if(touch&&(this.bracing?.tree!==near.tree||this.bracing.gap>=.421||this.bracing.alignment<=.189)&&this.clock>this.slap+.32&&
     (this.v.y< -1.13||flat(old,p)>dt*1.1)){
   this.slap=this.clock;this.emit('grip',near.surface,{mat:'bark',energy:.28,side:this.yaw>0?1:-1})
  }
  this.bracing=near
  this.travel+=flat(old,p)
 }
 pose(){
  const {p,land,mode,attach:m}=this
  const treads=land.get(p.x,p.z).steps
  const hung=mode==='swing',root=mode==='root',end=mode==='sun'
  const state={
   push:this.takeoff?.speed,stonePush:this.takeoff?.stone,loadJump:this.coil?this.prep*1.78:0,
   speed:this.speed,turn:this.lean,ground:this.ground||end&&this.age<.26,vy:this.v.y,
   blink:.78*bell(this.duck/.24),crouch:bell(1-this.landBeat)*.82+this.prep+.29*bell(this.duck/.24),action:hung?'swing':root?'climb':'',climb:this.climb,vault:this.vault,
   rise:max(this.soar,this.glide*.94),atVine:this.atVine,
   onStep:treads.length>0,treads,bough:this.ground&&this.foot.room?.sapwood,velocity:this.v,stair:this.ground&&staircase(land,p),
   onSoil:this.ground&&!this.foot.room&&!treads.length&&this.foot.depth<.018&&mode==='free',
   flank:this.ground&&mode==='free'?nearSide(this):null,
   riser:this.ground&&mode==='free'?this.riser:null,
   supportAt:this.ground&&mode==='free'?q=>land.ground(q.x,q.z,p.y+.313,0):null,
   stairAt:q=>land.ground(q.x,q.z,p.y+.432,0),
   groundAt:loc=>land.ground(loc.x,loc.z,p.y+(treads.length?.248:this.foot.room?.sapwood?.313:.219),treads.length?0:.07)
  }
  if(state.flank||state.riser&&!state.riser.on){
   const below=q=>land.ground(q.x,q.z,p.y+.098,0)
   state.groundAt=below;state.supportAt=below
  }
  if(treads.length)porchStance(this,state)
  if(mode==='free'&&this.ground&&this.checkStep)state.edgeBalance=this.checkStep.brace
  if(mode==='free'&&this.bracing&&this.bracing.alignment>-.309)state.bracing=this.bracing
  if(this.ground&&this.foot.depth>0)state.wade=ramp(.006,.372,this.foot.depth)
  if(this.ground&&this.foot.afloat)paddle(this,state)
  if(mode==='branch'){
   const release=m.spring?ramp(0,.17,this.age-m.spring):0
   const age=max(0,this.age-m.caught)
   const swing=sin(age*6.2-.44)*Math.exp(-1.86*age)
   const {tuck,invert,sway,roll,rate}=m
   const load=ramp(.03,m.duration,this.age)*(1-release)
   state.branch={path:m.path,weight:load,swing,tuck,age,invert,sway,roll,rate,
    wrap:ramp(m.duration*.67,m.caught,this.age)*(1-release)}
   state.leanIn=load*(.126+.23*tuck-.114*swing-.086*invert)
   state.roll=load*(m.drift*swing+.038*sin(age*3.1)-.37*sway)
   state.lookX=m.spring?Math.sign(m.turn)*.578*ramp(.46,.13,this.age-m.spring):load*(.23+.36*tuck)
   state.action=m.spring?'':'swing';state.joy=.71;state.lookY=-.28+.47*invert
   state.speed=0;state.landing=m.spring?ramp(m.durationUp-.16,m.durationUp,this.age-m.spring):0
  }
  if(this.ground&&this.foot.room?.fork){
   const b=this.foot.room
   state.narrow=true;state.supportAt=null
   state.groundAt=q=>land.platform(b,q.x,q.z)
  }
  if(!this.ground&&mode==='free'){
   if(this.kicked){
    const t=state.kickAge=this.clock-this.kicked.at
    state.joy=.71+.242*bell(t/.68);state.wide=.831;state.ask=.352
    state.open=.09+.317*bell(t/.53)
   }
   const v=this.v,dy=max(0,p.y-this.foot.y)
   const t=(v.y+sqrt(max(.001,v.y*v.y+2*gravity*dy)))/gravity
   const dt=clamp(t,.0,.135)
   const h=land.ground(p.x+dt*v.x,p.z+dt*v.z,p.y+.13,.116)
   const time=(v.y+sqrt(max(.001,v.y*v.y+2*gravity*max(0,p.y-h))))/gravity
   state.landing=v.y<0?ramp(.234,.007,min(t,time)):0
   state.touchSpeed=this.speed*landingGrip(this.drive,this.foot.room)
  }
  if(mode==='tree'||root)treePose(this,state)
  if(mode==='lift')windPose(state,m,this.age)
  if(hung){state.swing=m;state.lookY=-.144;state.joy=.88;state.open=.64}
  if(this.leavingVine&&mode==='free'){
   const o=this.leavingVine
   if(o.after&&this.clock-o.after.when<.227){
    const d=looseVine(o,this.clock)
    state.pastVine={p:coilAt(o,d),up:d.negate()}
   }else this.leavingVine=null
  }
  if(end){
   state.sunrise=m
   const t=this.age,k=ramp(.297,1.11,t),extend=ramp(2.94,5.27,t)
   state.speed=0;state.flight=k;state.extend=extend;state.windBeat=t
   state.lookY=-.46+.263*k-.197*extend;state.lookX=.02*bell((t-1.42)/2.99)
   state.gazeX=.048+.023*extend;state.gazeY=.11+.042*extend
   state.joy=.55+.35*bell((t-.72)/4.21)+.36*extend
   state.open=.09+.57*bell((t-.28)/1.44)+.12*k+.38*bell((t-2.37)/1.91)
   state.ask=.18+.43*bell((t-1.41)/2.51);state.wide=.57+.34*bell((t-1.73)/2.43)
   state.blink=.88*bell((t-.085)/.26)+.96*bell((t-2.29)/.167)
   state.gesture='sun';state.amount=ramp(.28,.92,t)
  }
  return state
 }
}
