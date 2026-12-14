import {V,flat,clamp,projectXZ,atan2,turn,deltaAngle,ramp,bell,sin,cos,min,max,abs} from '../math.js'
import {nearestBough,topOfFork} from './bark.js'
import {castScale} from '../scale.js'
import {wallGap} from './footing.js'

const crown=castScale.bal.height
const bottom=(o,x,z)=>o.fork?topOfFork(o.tree,o.shape,x,z,Infinity,-Infinity,-1):o.sapwood.bottom(x,z)
const top=(o,x,z)=>o.fork?topOfFork(o.tree,o.shape,x,z,Infinity,-Infinity):o.sapwood.top(x,z)
const width=.151,hangDepth=1.62,clearance=hangDepth+.03
// A jump and a glancing pass both have to meet the bark. The branch
// meshes are shared across cells, so reject distant rings before sampling.
function hit(o,p,old){
 if(o.fork){
  if(p.y+crown<o.low||p.y+.15>o.hi||p.x<o.minX-width||p.x>o.maxX+width||p.z<o.minZ-width||p.z>o.maxZ+width)return
 }else if(!o.sapwood||o.type!=='limb'||max(o.a.y,o.b.y)<p.y+.15||
   min(o.a.y,o.b.y)>p.y+1.53+2.5*o.r)return
 const x=p.x,z=p.z
 const chord=o.fork?null:o.a.clone().lerp(o.b,projectXZ(p,o.a,o.b))
 if(chord&&flat(p,chord)>o.r+.38)return
 const centre=bottom(o,x,z)
 const rim=min(bottom(o,x-width,z),bottom(o,x+width,z),bottom(o,x,z-width),bottom(o,x,z+width))
 const limit=min(centre-crown,rim-1.11)
 if(p.y<=limit)return
 const near=o.fork?nearestBough(o,x,z):null
 const axis=near?.p||chord
 const h=top(o,axis.x,axis.z)
 if(!Number.isFinite(h)||max(old.y,p.y)>=h-.17)return
 const dx=near?.rail.dx??o.b.x-o.a.x,dz=near?.rail.dz??o.b.z-o.a.z
 const normal=V(dz,0,-dx).normalize()
 if(normal.dot(old.clone().sub(axis))<0)normal.negate()
 return {o,limit,axis,h,normal}
}

// Walk the cross section once on contact. The tail seats on the exposed
// edge and the body swings outside it before it can spring up.
function seat(m,contact,falling=false){
 const {o,axis,h,normal}=contact
 const {land,p}=m
 const at=d=>axis.clone().addScaledVector(normal,d)
 let inner=0,outer=1.65
 for(let i=0;i<9;i++){
  const d=(inner+outer)*.5,q=at(d)
  if(Number.isFinite(top(o,q.x,q.z)))inner=d
  else outer=d
 }
 if(inner<.074||inner>1.61)return
 const perch=at(max(0,inner-.32))
 perch.y=land.timberTop(o,perch.x,perch.z)
 if(!Number.isFinite(perch.y)||abs(perch.y-h)>.55)return
 const side=at(outer+.354)
 const foot=land.ground(side.x,side.z,perch.y+.24,.08)
 if(foot>perch.y-clearance||flat(p,side)>1.64)return
 for(const block of land.get(side.x,side.z).blocks){
  if(block.top>perch.y-1.24&&wallGap(block,side.x,side.z,null,perch.y-.45)<.27)return
 }
 const rim=at(inner*.84)
 rim.y=top(o,rim.x,rim.z)
 if(!Number.isFinite(rim.y))return
 // The topknot and relaxed hands swing below the standing foot plane.
 side.y=max(foot+.49,rim.y-hangDepth)
 const path=[]
 // Follow the lip in one direction, even on a broad, nearly flat limb.
 const start=inner*.94,wrap=min(.45,inner*1.52)
 for(let i=0;i<=5;i++){
  const q=at(start-wrap*i/5)
  q.y=top(o,q.x,q.z)+.037
  if(!Number.isFinite(q.y))return
  path.push(q)
 }
 const lip=at(outer+.049).setY(path[0].y-.049)
 path.unshift(lip)
 return latch(m,o,perch,side,path,normal,rim,falling)
}

// The Banyan has supporting wood below its walking surfaces. Only on
// contact, sweep the inverted head through the arc and choose the
// nearest clear position within a tail's reach of the anchored tuft.
function clearCollar(land,side,normal,tangent){
 const best=side.clone()
 let score=Infinity
 for(const out of [0,.23,.46,.65]){
  for(const shift of [0,.28,-.28,.54,-.54,.79,-.79]){
   const cost=out*out+shift*shift
   if(cost>=score||cost>.75)continue
   const q=side.clone().addScaledVector(normal,out).addScaledVector(tangent,shift)
   let floor=side.y-.43
   for(const offset of [-.42,-.19,0,.19,.42]){
    const x=q.x+offset*tangent.x,z=q.z+offset*tangent.z
    for(const wood of land.collars){
     if(wood.bottom(x,z)<side.y+1.23)floor=max(floor,wood.top(x,z))
    }
   }
   const lift=max(0,floor+.43-side.y)
   if(!cost&&!lift)return
   const effort=cost+1.5*lift*lift
   if(effort<score){
    best.copy(q);best.y+=min(.64,lift)
    score=effort
   }
  }
 }
 side.copy(best)
}

function latch(m,o,perch,side,path,normal,rim,falling){
 const tangent=V(normal.z,0,-normal.x)
 if(o.tree===true&&m.land.collars)clearCollar(m.land,side,normal,tangent)
 const travel=flat(m.p,side)
 m.begin('branch',o)
 const a=m.attach
 const drift=clamp(a.vel.dot(tangent)*.048,-.19,.19)
 const speed=clamp(a.vel.y,-6,2.4)
 const spin=drift<-.02?-1:1
 // The grip stays put. Measure the free tail to the hips, leaving the
 // part that curls over the bark out of the pendulum.
 const length=clamp(path[0].y-side.y-.52,.67,1.18)
 const rate=spin*(.68+min(.24,abs(a.vel.dot(normal))*.043))+.97*drift
 const descent=max(.32,m.p.y-side.y)
 const flight=(speed+Math.sqrt(speed*speed+2*m.gravity*descent))/m.gravity
 const duration=falling?max(.19,flight*.7):.24+.142*travel
 const caught=falling?max(.32,flight+.055):duration+clamp((side.y-m.p.y)*.112,.055,.237)
 Object.assign(a,{perch,side,path,normal,tangent,drift,duration,caught,falling,speed,
  spin,length,rate,angle:0,roll:0,invert:0,sway:0,tuck:0})
 m.bracing=m.reaching=m.takeoff=m.approach=null
 m.crest=m.fromTree=null
 m.glide=0;m.grabs++
 m.emit('brushBark',rim,{energy:.56})
 return true
}

// A safe crossing should keep its momentum. Predict the downward part
// of the arc once, as the last supported foot passes the edge.
function crossingAhead(m,height){
 if(!m.takeoff)return false
 if(m.magnet||m.reaching||m.kicked)return true
 const {p,v,land,gravity}=m
 if(m.airStep){
  const {to}=m.airStep
  if((to.x-p.x)*v.x+(to.z-p.z)*v.z>flat(p,to)*m.speed*.56)return true
 }
 const apex=max(0,v.y/gravity)
 const end=(v.y+Math.sqrt(max(0,v.y*v.y+2*gravity*(p.y-height+1.16))))/gravity
 for(let t=apex;t<=end+.035;t+=.035){
  const y=p.y+t*(v.y-.5*gravity*t)
  const floor=land.ground(p.x+v.x*t,p.z+v.z*t,y+.17,.077)
  if(floor>height-1.16&&floor>=y-.25)return true
 }
 return false
}

// Probe back along the actual departure. This also works at the rounded
// end of a limb, where the normal need not be perpendicular to the rail.
export function catchEdge(m,old,foot,below,was){
 // Let a deliberate dismount clear the wood until the next landing.
 if(m.takeoff?.dismount)return
 const edge=m.departure
 if(edge){
  if(!m.takeoff&&m.clock<edge.until&&!was)return
  m.departure=null
  if(was||below.y>edge.foot.y-clearance)return
  old=edge.old;foot=edge.foot
 }
 const p=m.p,o=foot.room
 if(!o?.tailGrip||(!o.fork&&!o.sapwood)||m.carry||
    below.y>foot.y-clearance||old.y>foot.y+2.18||old.y<foot.y-.3)return
 if(was&&!m.takeoff){
  // Keep the last few frames of a running jump available before the
  // tail takes over. A held key must not also spring out of the hang.
  m.departure={old,foot,until:m.clock+.09}
  return
 }
 if(!m.takeoff&&!edge)return
 const normal=V(p.x-old.x,0,p.z-old.z)
 if(normal.lengthSq()<1e-10||crossingAhead(m,foot.y))return
 normal.normalize()
 if(departAlong(m,old,foot,normal))return true
 // At a grazing angle the last foot may be on the padded margin for
 // the entire stride. Find the rim from the centre of the bark instead.
 const axis=o.fork?nearestBough(o,old.x,old.z).p:o.a.clone().lerp(o.b,projectXZ(old,o.a,o.b))
 const away=p.clone().sub(axis).setY(0).normalize()
 if(away.dot(normal)>0)return seat(m,{o,axis,h:foot.y,normal:away},true)
}

function departAlong(m,old,foot,normal){
 const o=foot.room,land=m.land
 const at=d=>old.clone().addScaledVector(normal,d)
 const on=d=>{
  const q=at(d)
  q.y=land.timberTop(o,q.x,q.z)
  if(Number.isFinite(q.y)&&abs(q.y-foot.y)<.78)return q
 }
 let inner=0
 while(inner>-.68&&!on(inner))inner-=.058
 if(inner<=-.68)return
 let outer=inner+.56
 // Avoid a false catch at a join between segments of the same bough.
 if(on(outer))return
 for(let i=0;i<8;i++){
  const d=(inner+outer)*.5
  if(on(d))inner=d
  else outer=d
 }
 const path=[]
 for(let i=0;i<7;i++){
  const q=on(inner-.018-.062*i)
  if(!q)break
  path.push(q.add(V(0,.034,0)))
 }
 if(path.length<3)return
 const perch=path.at(-1).clone()
 perch.y-=.034
 const rim=path[0]
 const side=at(outer+.425)
 const floor=land.ground(side.x,side.z,perch.y+.24,.08)
 if(floor>perch.y-clearance)return
 for(const block of land.get(side.x,side.z).blocks){
  if(block.top>perch.y-1.24&&wallGap(block,side.x,side.z,null,perch.y-.45)<.27)return
 }
 side.y=max(floor+.49,rim.y-hangDepth)
 path.unshift(at(outer+.044).setY(rim.y-.077))
 return latch(m,o,perch,side,path,normal,rim,true)
}

export function meetBranch(m,cell,old){
 const {p,v}=m
 for(const group of [cell.rooms,cell.boughs]){
  for(const o of group){
   const c=hit(o,p,old)
   if(!c)continue
   const below=c.limit>=old.y-.043
   if(below&&v.y<=0)continue
   if(below){p.y=max(old.y,c.limit);v.y=0}
   else{
    // At a lip preserve upward momentum for a jump onto the top.
    if(flat(p,c.axis)>=flat(old,c.axis)-.00001)continue
    p.x=old.x;p.z=old.z
    const inward=min(0,c.normal.dot(v))
    v.addScaledVector(c.normal,-inward)
    if(v.y>0&&p.y+v.y*v.y/(2*m.gravity)>c.h+.04)return
   }
   if(o.tailGrip&&m.carry!=='fawn'&&!m.rootDelay&&!m.treeDelay&&m.takeoff&&!m.takeoff.dismount&&seat(m,c))return true
   if(below){m.magnet=m.reaching=null;m.duck=.24;m.emit('brushBark',p.clone().setY(p.y+1.16),{energy:.47})}
   return
  }
 }
}
// The first arc comes from the catch. Leaning along the branch adds
// torque. A small shift of weight at the bottom keeps an idle sway.
function swingTail(a,dt,input){
 const drive=clamp(input.move.dot(a.tangent),-1,1)
 const energy=a.rate*a.rate+9.81/a.length*a.angle*a.angle
 const pump=.63*(1-ramp(.14,.41,energy))
 const drag=.44+2.6*ramp(.96,1.64,energy)
 a.rate+=dt*(1.46*drive-9.81/a.length*sin(a.angle)+(pump-drag)*a.rate)
 a.angle+=dt*a.rate
}

export function hang(m,dt,input){
 const {p,age:t,attach:a}=m
 const {side,normal,perch,duration}=a
 const age=max(0,t-a.caught)
 if(!a.spring){
  if(!a.exit&&(input.reach||input.tap)){
   a.exit=input.reach||input.up<-.5?'drop':'up'
   a.push=input.move.dot(a.tangent)
  }
  const u=ramp(0,duration,t)
  p.copy(a.start).lerp(side,u)
  const pull=ramp(a.falling?0:duration*.65,a.caught,t)
  const swing=sin(age*6.2)*Math.exp(-1.86*age)
  // Roll around the hips only after clearing the lip. The incoming
  // impulse decays into a slower pendulum about the fixed tail grip.
  const curl=ramp(a.falling?duration*.55:duration*.81,a.caught+.345,t)
  if(a.exit&&age>=.055&&!a.windup){
   a.windup=t
   a.fromCurl=curl
   a.unroll=.141+.266*curl
  }
  const leave=a.windup?ramp(0,a.unroll,t-a.windup):0
  const roll=(a.fromCurl??curl)*(1-leave)
  if(age>0)swingTail(a,min(dt,age),input)
  const angle=a.angle*(1-leave)
  a.sway=a.length*sin(angle)
  a.invert=ramp(.1,.94,roll)
  a.roll=a.spin*Math.PI*roll+angle*a.invert
  a.tuck=.65*bell(roll)+.45*leave
  p.y=a.start.y+(side.y-a.start.y)*pull-.052*bell(u)-.072*swing
   +a.length*(1-cos(angle))+.084*bell(roll)-.043*leave
  if(a.falling){
   const k=clamp(t/a.caught)
   // Preserve the launch direction until the tail tightens, then
   // brake into the pendulum instead of teleporting to the hang.
   p.y+=a.caught*k*(1-k)*(a.speed*(1-k)+2.4*k)
   p.addScaledVector(normal,.137*bell(k))
  }
  p.addScaledVector(normal,.108*swing+.046*bell(pull))
  p.addScaledVector(a.tangent,a.drift*bell(u)*.42+a.sway)
  m.yaw=turn(m.yaw,atan2(normal.x,normal.z),10,dt)
  if(!a.latched&&pull>.93){a.latched=true;m.emit('grip',a.path[1],{mat:'bark',energy:.75,side:1})}
  if(leave<1)return
  if(a.exit==='drop'){
   m.mode='free';m.attach=null;m.sinceLeap=0;m.descending=true
   m.rootDelay=m.treeDelay=.35
   m.v.copy(normal).multiplyScalar(2.23).addScaledVector(a.tangent,2.35*a.push+.64*a.length*a.rate*cos(a.angle)).setY(1.48)
   m.homeY=p.y;m.jumps++
   m.takeoff={speed:m.speed,at:t,vy:m.v.y,id:m.jumps,dismount:true}
   m.emit('loose',p,{power:.45})
   return
  }
  a.spring=t;a.launch=p.clone()
  a.launchYaw=m.yaw
  a.turn=deltaAngle(m.yaw,atan2(-normal.x,-normal.z))
  a.durationUp=Math.sqrt(2*(perch.y+.34-p.y)/m.gravity)+Math.sqrt(.68/m.gravity)
  m.emit('jump',a.path[1],{mat:'bark'});m.jumps++
 }
 const u=clamp((t-a.spring)/a.durationUp)
 const elapsed=u*a.durationUp
 p.copy(a.launch).lerp(perch,ramp(.48,.97,u))
 p.y=a.launch.y+m.gravity*elapsed*(a.durationUp-Math.sqrt(.68/m.gravity)-.5*elapsed)
 // Clear the loaded tail first. The eyes lead the turn and the feet
 // square to the branch before the downward half of the landing.
 m.yaw=a.launchYaw+a.turn*ramp(.139,.859,u)
 if(u>=1){
  m.mode='free';m.attach=null;m.ground=true;m.justLanded=.17;m.landBeat=.48
  m.v.set(0,0,0);m.homeY=p.y=perch.y
  m.foot=m.land.surface(p.x,p.z,p.y+.065,.08)
  m.returnHere();m.emit('land',p,{mat:'bark',energy:.54,fromTail:true})
 }
}
