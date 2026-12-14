import {staircase} from './footing.js'
import {dampness} from './moisture.js'
import {nearestBough} from './bark.js'
import {channel,stoneHeight} from './land.js'
import {V,PI,forward,clamp,sin,cos,min,max,sqrt,abs,hypot,atan2,damp,deltaAngle,ramp,mix} from '../math.js'

export const pace={walk:1.26,jog:3.18,run:6.24}
const friction={
 dirt:[1,1],grass:[.978,.942],leaves:[.977,.926],water:[.916,.873],bark:[.988,.975],stone:[1,1]
}
// Feet under the centre of mass, stem in the left hand. Let the body
// turn only as far as the approach requires. The plucking leap and the
// standing sidestep share this exact shoulder line.
export function pluckingStep(m,fruit){
 const p=m.p,dx=fruit.x-p.x,dz=fruit.z-p.z,gap=hypot(dx,dz)
 const approach=deltaAngle(m.yaw,atan2(dx,dz))
 const follow=clamp(approach,-1.62,1.62)*ramp(.021,.337,gap)
 const facing=m.yaw+follow*.63-.086*ramp(.231,.8,gap)
 return {facing,at:fruit.clone().addScaledVector(forward(facing+.841),-.311)}
}
// Feel for a place to put the next foot. Use the same wood, stone
// and earth as a landing, including intersecting branches at a turn.
// A little lateral room lets the ball of the foot turn along the edge.
// Otherwise shorten the stride briefly. Continuing to press outward,
// sprinting or jumping always wins, even at a very high drop.
export function checkStep(m,x,z,dt){
 const pace=hypot(x,z)
 if(pace<.27)return null
 const {p,land}=m,dx=x/pace,dz=z/pace
 const ahead=.203+.082*pace
 const room=(sx,sz,d)=>{
  const at=land.ground(p.x+sx*d,p.z+sz*d,p.y+.432,.027)
  return at>=p.y-.388-.18*d
 }
 if(room(dx,dz,ahead))return null
 const old=m.checkStep
 const duration=old&&old.dx*dx+old.dz*dz>.786?old.duration+dt:0
 const hold=ramp(.54,.273,duration)
 let turn=0,brake=.941,near=false
 if(hold>0){
  near=!room(dx,dz,ahead*.644)
  const offset=near?.465:.318
  const sideA=room(dx+dz*offset,dz-dx*offset,ahead*.94)
  const sideB=room(dx-dz*offset,dz+dx*offset,ahead*.94)
  if(sideA!==sideB){
   turn=(sideA?1:-1)*offset*hold
   brake=near?.62:.273
  }else if(!near)brake=.564
 }
 const factor=(1.-brake*hold)/sqrt(1.+turn*turn)
 return {dx,dz,duration,x:(x+z*turn)*factor,z:(z-x*turn)*factor,turn,brace:brake*hold}
}

export function traction(m,input,carry,dt){
 const {v,foot:s}=m
 const {move,run,walk}=input
 const magnitude=min(1,move.length())
 const moving=magnitude>.05
 const airborne=!m.ground
 const strong=carry==='fawn'
 const wet=dampness(s,m.land.weather)
 const [paceOn,grip]=friction[s.mat]||friction.dirt
 const sticky=s.mat==='stone'||s.mat==='bark'
 const deep=!airborne&&s.depth>.01?ramp(0,.387,s.depth):0
 const surfaceGrip=grip*(1.-(sticky?.154:.048)*wet)*(1.-.19*deep)
 const settle=m.ground&&!(run||input.tap)?1-.29*ramp(0,.253,m.plant):1
 const sprint=input.sprint??(run?1:0)
 const top=input.precise?pace.run:walk&&!run?pace.walk:mix(pace.jog,pace.run,sprint)
 let full=top*(airborne||input.precise?1:paceOn)*(strong?.822:1)*settle*(1.-(walk?.21:.527)*deep)
 const swim=airborne||input.precise?0:s.afloat||0
 full*=1-.087*swim*cos(2*m.stroke)
 if(!airborne&&moving){
  if(m.riser){
   // Collect the last running stride for a high step. A flat stone
   // neither imposes a speed limit nor affects the next jump.
   const {t,effort}=m.riser
   const brace=ramp(-.225,-.12,t)*ramp(.133,.026,t)
   full=mix(full,min(full,5.291-1.026*effort),brace)
  }
  const step=staircase(m.land,m.p)
  if(step){
   // Take short steps at a walk, two at a time at a run. Crossing
   // parallel to the lip should not slow the player.
   const cross=abs(move.x*step.nx+move.z*step.nz)
   const cap=(run?3.336:2.398)*clamp(magnitude,.54,1)
   full=mix(full,min(full,cap),step.weight*ramp(.087,.874,cross))
  }
 }
 // A child carrying the doe's young checks a wet edge with the
 // front foot. Take a shorter last stride, then let a sustained push,
 // jump or sprint carry him over. A turn back toward safety is free.
 let testing=0
 const stone=s.room
 if(!airborne&&strong&&stone?.type==='rock'&&moving&&!run&&!input.tap&&!m.coil&&magnitude>.078){
  const ahead=.257/magnitude,x=m.p.x,z=m.p.z
  const here=m.land.edge(stone,x,z),next=m.land.edge(stone,x+move.x*ahead,z+move.z*ahead)
  const outward=ramp(.014,.194,next-here)
  testing=ramp(-.766,-.183,here)*outward
  const caution=testing*ramp(.69,.287,m.atLip)
  full*=1-.726*caution
 }
 m.atLip=testing>.217?m.atLip+dt:0
 const speed=m.speed
 let angle=moving?atan2(move.x,move.z):speed>.18?atan2(v.x,v.z):m.yaw
 const turn=deltaAngle(m.yaw,angle)
 // Pivot through the planted foot. Start turning toward the new input
 // immediately, but retain some of the previous momentum into the cut.
 const drive=airborne||input.precise?1:mix(1,.17,ramp(.55,2.64,abs(turn)))
 let x=move.x*full*drive,z=move.z*full*drive
 // A stationary foot anchors on the gravel. The current tugs the
 // unloaded leg downstream during transfer, most at mid-shin depth.
 if(deep>0&&moving&&m.p.x>61&&!input.precise){
  const u=m.p.x,drift=deep*(.407+m.land.rise*.58)*ramp(.014,.713,magnitude)
  if(m.land.stream){
   const f=m.land.stream.at(u,m.p.z,m.land.rise)
   const scale=drift*min(1.21,.933/max(.041,hypot(f.x,f.z)))
   x+=f.x*scale;z+=f.z*scale
  }else{
   x-=drift
   z-=drift*(channel(u+.5)-channel(u-.5))
  }
 }
 if(!airborne&&moving&&s.room?.fork){
  // Feel for the crown beneath the next foot. Steer against the local
  // tangent, never a chord through the inside of a curved branch.
  const b=s.room,now=nearestBough(b,m.p.x,m.p.z)
  const {rail,r}=now
  const forward=(rail.dx*move.x+rail.dz*move.z)/sqrt(rail.d2)
  const along=ramp(.36,.904,abs(forward)/magnitude)
  if(along>0){
   const axis=Math.sign(forward),u=axis/sqrt(rail.d2)
   let tx=u*rail.dx,tz=u*rail.dz
   const gap=(.186+.064*speed)
   const next=nearestBough(b,now.p.x+tx*gap,now.p.z+tz*gap)
   const dx=next.p.x-now.p.x,dz=next.p.z-now.p.z,L=hypot(dx,dz)
   if(L>.025){tx=dx/L;tz=dz/L}
   const side=tx*(m.p.z-now.p.z)-tz*(m.p.x-now.p.x)
   const drift=ramp(.014,.57,abs(side)/r)
   const across=z*tx-x*tz
   const strength=along*(.566+.434*drift)
   // Near the far end, relinquish the correction rather than braking
   // against empty space. A lateral push can always step off the branch.
   const end=ramp(.027,.712,L/gap)
   const ease=end*strength
   const offset=clamp(side*9.67,-2.61,2.61)*drift
   const normal=clamp(across*(1.-ease)-offset*along,-full,full)
   const speedLimit=min(full,3.83+clamp(r/.695)*1.71)
   const drive=hypot(x,z)*(1.-ease*(1-speedLimit/full))
   const speedAlong=sqrt(max(0,drive*drive-normal*normal))
   x=tx*speedAlong-tz*normal
   z=tz*speedAlong+tx*normal
  }
  // Meet the bole squarely. While walking inward, brake in the last
  // half step instead of feeding the oblique impact back as a sideways
  // run along the rim of a narrow branch.
  const touch=m.bracing
  if(touch?.tree===b.tree){
   const phi=touch.angle+PI,off=deltaAngle(angle,phi)
   const inward=ramp(-.319,-.666,forward/magnitude)
   const weight=ramp(.932,.482,touch.gap)*ramp(1.911,1.398,abs(off))*inward
   if(weight>0){
    const cap=max(0,(touch.gap-.372)*13.43)
    const drive=min(cap,hypot(x,z))
    x=mix(x,sin(phi)*drive,weight);z=mix(z,cos(phi)*drive,weight)
    angle+=weight*off
    const brake=weight*clamp((speed-cap)/max(.01,speed))
    v.x*=1-brake;v.z*=1-brake
   }
  }
 }else if(!airborne&&moving&&s.room?.type==='limb'){
  const o=s.room,dx=o.b.x-o.a.x,dz=o.b.z-o.a.z,L2=dx*dx+dz*dz||1
  // Balance across a bough only. Projecting on a clamped segment
  // would pull back toward a cut end when he steps beyond the joint.
  const p=m.p,k=((p.x-o.a.x)*dx+(p.z-o.a.z)*dz)/L2
  const ex=o.a.x+dx*k-p.x,ez=o.a.z+dz*k-p.z
  if(o.crossing){
   // When the view is following a bend, the same held direction slowly
   // rotates across the log. Put the next step on the crown while the
   // player is still driving along it. A sideways step or jump stays free.
   const inv=1/sqrt(L2),tx=dx*inv,tz=dz*inv
   const along=tx*x+tz*z,across=tz*x-tx*z,speed=hypot(x,z)
   const error=tz*ex-tx*ez
   const weight=ramp(.34,.81,abs(along)/max(.001,speed))*ramp(.071,.353,abs(error-.122*across)/o.r)
   const lean=clamp(error*6.92,-.406*speed,.406*speed)
   const shift=mix(across,lean,weight)
   const stride=Math.sign(along)*sqrt(max(0,speed*speed-shift*shift))
   x=tx*stride+tz*shift;z=tz*stride-tx*shift
   angle+=deltaAngle(angle,atan2(x,z))*weight
  }else{
   const balance=ramp(.57,.86,abs(dx*move.x+dz*move.z)/sqrt(L2))*ramp(.08,.51,hypot(ex,ez)/o.r)
   const assist=balance*min(4.38,.471*hypot(x,z)/max(.001,hypot(ex,ez)))
   x+=ex*assist;z+=ez*assist
  }
 }
 // The perch at the end of a braid widens into a bough. A diagonal
 // step can cross its side first, even when the destination is ahead.
 // Sample it like any other support. A sustained push still walks off.
 m.checkStep=m.secure&&moving&&!airborne&&!strong&&!input.precise&&!run&&!input.tap&&!m.coil&&s.room?checkStep(m,x,z,dt):null
 if(m.checkStep){
  const step=m.checkStep
  x=step.x;z=step.z
  angle+=Math.atan(step.turn)*.677
 }
 if(airborne)return {x,z,angle,moving}
 const dx=x-v.x,dz=z-v.z,r=hypot(dx,dz)
 const braking=dx*v.x+dz*v.z<-.01
 const acceleration=(input.precise?47:braking?32.8+1.6*speed:22.83+3.41*ramp(0,1.81,speed))*(strong?.9:1)
 const delta=acceleration*surfaceGrip*dt
 // The hands drive two small surges per cycle. Keep momentum through
 // recovery and let water drag take the speed off after input stops.
 const response=mix(input.precise?20:braking?27.2:17.2,braking?5.8:7.8,swim)
 const fraction=r>.0001?min(1,delta/r,1.-Math.exp(-response*dt)):1
 v.x+=fraction*dx;v.z+=fraction*dz
 if(!moving&&m.speed<.043)v.x=v.z=0
 return {x,z,angle,moving}
}

// Size the push for this particular crossing, including where a stone
// will be when the leading foot gets there. Resolve a free ballistic arc
// at launch. No change of gravity or snap of the body at the other end.
export function springOff(m,goal,stone,gap,run){
 const g=m.gravity,held=m.carry==='fawn'
 const lake=m.foot.depth>.022
 const reach=ramp(1.62,5.47,gap)
 const speed=ramp(.43,5.7,m.speed)
 const want=held?5.66:run?6.62:5.86
 // A short hop over two neighbouring stones can ride through a stride.
 // Jumps out of the ford need extra clearance for the lip.
 const lift=.334+.589*reach+(lake?.259:0)+.079*(1-speed)+.031*run
 let flight=clamp(gap/want,.395,.791),up,rise
 for(let k=0;k<4;k++){
  const move=stone?.amp?stoneHeight(stone,m.land.worldTime+flight,m.land.rise):0
  rise=goal.y+move-m.p.y
  const clear=sqrt(2*g*(max(0,rise)+lift))
  const t=gap/want
  const impulse=rise/max(.1,t)+.5*g*t
  up=max(clear,min(held?7.53:7.96,impulse))
  flight=(up+sqrt(max(.01,up*up-2*g*rise)))/g
 }
 return {rise,flight,up,reach,effort:clamp((up-3.54)/4.3)}
}
export function steer(m,input,target,dt){
 const {v,p}=m
 const {x,z,moving}=target
 const spring=m.magnet
 const want=input.move
 let dx=x,dz=z
 if(spring){
  const next=spring.target,rx=next.x-p.x,rz=next.z-p.z,gap=hypot(rx,rz)
  const yDist=p.y-next.y
  const left=max(.065,(v.y+sqrt(max(.1,v.y*v.y+2*m.gravity*yDist)))/m.gravity)
  const along=gap>.12?(rx*want.x+rz*want.z)/gap:0
  // A deliberate change of direction breaks the aim entirely. Steering
  // never accelerates the body back toward an abandoned landing.
  if(m.sinceLeap>spring.until+.068||moving&&along<-.37&&gap>.42){
   m.magnet=null
  }else{
   const ideal=V(rx/left,0,rz/left).clampLength(0,spring.windKick?10.37:spring.rope?10.3:7.8)
   const gain=(spring.windKick?.946:spring.rope?.974:.79)*spring.weight*ramp(.079,.23,left)
   // A released stick after take-off preserves momentum. With
   // direction held the normal air steering still applies.
   const coast=spring.timber&&!moving
   dx=mix(coast?v.x:dx,ideal.x,gain)
   dz=mix(coast?v.z:dz,ideal.z,gain)
   const factor=1.-Math.exp(-(spring.rope?7.34:5.24)*dt)
   v.x+=(dx-v.x)*factor;v.z+=(dz-v.z)*factor
   return
  }
 }
 if(m.reaching&&m.sinceLeap<.413){
  v.x=damp(v.x,0,3.18,dt);v.z=damp(v.z,0,3.18,dt)
  return
 }
 const cancel=moving&&(v.x*x+v.z*z)<-.11
 const intensity=cancel?15.7:moving?10.5:5.38
 const diff=hypot(dx-v.x,dz-v.z)
 const gain=min(intensity*dt/max(.001,diff),1.-Math.exp(-(moving?3.9:1.48)*dt))
 v.x+=(dx-v.x)*gain;v.z+=(dz-v.z)*gain
}

export function turnBody(m,dt,input,target){
 const {v}=m,ground=m.ground
 const speed=m.speed
 const reach=!ground&&m.reaching?ramp(.411,.219,m.sinceLeap):0
 let direction=speed>.32?atan2(v.x,v.z):m.yaw
 if(target.moving&&(ground||speed<.87)){
  const offset=deltaAngle(target.angle,direction)
  const ease=(input.precise?0:ramp(.23,1.71,speed)*ramp(2.39,.77,abs(offset))*.33)
  direction=target.angle+offset*ease
 }
 if(reach>0)direction+=reach*deltaAngle(direction,m.reaching.aim)
 if(input.face!=null)direction+=deltaAngle(direction,input.face)*(input.turnWeight??1)
 if(target.moving||speed>.48||reach||input.face!=null){
  m.facing=direction;m.turnTime=.24
 }else if(m.turnTime>0&&!input.precise){
  m.turnTime=max(0,m.turnTime-dt)
  direction=m.facing
 }
 let diff=deltaAngle(m.yaw,direction)
 if(abs(diff)>PI-.108&&m.spin*diff<0&&abs(m.spin)>1.21)diff-=Math.sign(diff)*2*PI
 const cap=m.carry==='fawn'?(ground?6.695:4.744):input.precise||reach?14.1:ground?(input.walk?8.47:11.42):7.26
 const request=clamp(diff*(ground?16.65:10.4),-cap,cap)
 const turnRate=(abs(request)<abs(m.spin)?35:21.2)
 m.spin=damp(m.spin,request,turnRate,dt)
 const inc=m.spin*dt
 m.yaw+=abs(inc)>abs(diff)&&diff*inc>0?diff:inc
 if(abs(diff)<.007)m.spin=0
 const bank=clamp(.17*diff+m.spin*.092,-.96,.96)*ramp(.56,4.27,speed)
 m.lean=damp(m.lean,bank,11.3,dt)
}

