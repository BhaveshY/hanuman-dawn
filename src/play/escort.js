import {V,PI,forward,direction,flat,clamp,sin,cos,min,max,sqrt,abs,hypot,turn,smooth,damp,deltaAngle,ramp,mix} from '../math.js'
import {terrain} from './land.js'
import {wallGap,collide} from './footing.js'

// Run with the player. A corner is negotiated before a direct path to
// the moving shoulder would cut through a trunk or another person.
const normal=V()
function freeWay(j,c,aim){
 const {land,m}=j
 const speed=c.speed,reach=clamp(.19*speed+.327,.4,1.58)
 let heading=aim
 const avoid=(nx,nz,gap)=>{
  const into=Math.atan2(-nx,-nz),diff=deltaAngle(into,heading)
  if(abs(diff)>1.59)return
  const w=ramp(reach,0,gap)
  heading+=Math.sign(diff||1)*(1.593-abs(diff))*w
 }
 const x=c.p.x-m.p.x,z=c.p.z-m.p.z
 if(abs(c.p.y-m.p.y)<1.186)avoid(x,z,(hypot(x,z)-.66)*1.579)
 const step=forward(heading,reach*.59)
 for(const o of land.get(c.p.x+step.x,c.p.z+step.z).blocks){
  if(c.p.y+.177>o.top||o.p.y>c.p.y+1.79)continue
  const dx=c.p.x-o.p.x,dz=c.p.z-o.p.z
  const pad=reach+o.r+(o.w?o.w+o.d:.238)+1.55
  if(dx*dx+dz*dz>pad*pad)continue
  const bottom=c.p.y+(o.outcrop?.276:.762)
  const gap=wallGap(o,c.p.x,c.p.z,normal,bottom)-.429
  if(gap<reach)avoid(normal.x,normal.z,gap)
 }
 return heading
}
function footfall(j,c,dir,floor,dt,finishing){
 const {m,land}=j
 c.wait=max(0,(c.wait||0)-dt)
 c.load=0
 const pushed=m.takeoff&&m.takeoff.id!==c.matched&&m.sinceLeap<.233
 if(!c.air&&!c.wait&&!finishing&&!c.follows&&pushed&&c.speed>3.491&&flat(m.p,c.p)<3.728&&m.mode==='free'){
  // He answers his son's leap, with a shorter push and a late takeoff.
  const forward=sin(dir)*m.v.x+cos(dir)*m.v.z
  if(forward>2.91){
   c.matched=m.takeoff.id;c.follows=j.time+.156
  }
 }
 if(c.follows){
  const remaining=c.follows-j.time
  c.load=.303*ramp(.174,.058,remaining)*ramp(-.02,.049,remaining)
  if(remaining<=0){
   const q=c.p.clone().add(forward(dir,c.speed*.38))
   const end=land.ground(q.x,q.z,terrain(q.x,q.z)+.49)
   const slope=(end-floor)/.38
   if(!finishing&&c.speed>3.197&&abs(slope)<2.488&&abs(deltaAngle(c.yaw,dir))<.32){
    c.air=true;c.vy=3.64+slope;c.wait=2.1
    j.event('leaves',c.p,{energy:.56})
   }
   c.follows=0
  }
 }
 // A steep drop is a fall, not a series of teleports onto lower floors.
 if(!c.air&&c.p.y-floor>max(.118,dt*4.786)){c.air=true;c.vy=min(0,c.floorSpeed||0)}
 const grade=c.floorY==null?0:clamp((floor-c.floorY)/max(dt,.001),-3.3,3.8)
 c.floorSpeed=grade;c.floorY=floor
 if(c.air){
  c.vy-=18.72*dt;c.p.y+=c.vy*dt
  if(c.p.y<=floor){
   const force=clamp((grade-c.vy)*.117)
   if(force>.149){
    const type=land.surface(c.p.x,c.p.z,floor+.19,.054).mat
    j.event('step',c.p,{energy:.352+.56*force,mat:type,side:-1})
    c.strike=j.time;c.force=force
   }
   c.air=false
  }
 }
 if(!c.air){c.vy=0;c.p.y=floor;c.landing=0}
 else{
  const v=c.vy-grade
  const toLand=(v+sqrt(v*v+37.44*max(0,c.p.y-floor)))/18.72
  c.landing=ramp(.213,.006,toLand)
 }
}
// Keep the wished-for point continuous as the pair enter the court. Without
// this blend the adult can change heading by a right angle in one stride.
export function runHome(j,dt,charge,greet,u){
 const {m,land:l,companion:c}=j
 const gap=flat(c.p,m.p),distHome=flat(m.p,l.home)
 const finish=j.current.kind==='give'?ramp(11.98,5.63,distHome):0
 const heading=direction(m.p,j.guide)
 const way=c.run=c.run==null?heading:turn(c.run,heading,4.52,dt)
 const dash=ramp(1.5,6.12,m.speed)
 const shoulder=1.42+.138*dash
 const wish=m.p.clone().add(forward(way,1.418+1.66*dash)).add(forward(way+PI*.5,shoulder))
 wish.lerp(l.courtyard,finish)
 const dist=flat(c.p,wish)
 const look=direction(c.p,m.p)
 const aim=dist>.035?freeWay(j,c,direction(c.p,wish)):c.yaw
 const departing=greet&&u>.682
 const intent=charge*min(8.27,dist*3.47,sqrt(32*dist))
 const advancing=departing||intent>.311||c.speed>.459
 const turnTo=advancing?aim:look
 const limit=mix(9.68,3.74,ramp(1.926,7.383,c.speed))
 const change=deltaAngle(c.yaw,turnTo)
 c.yaw+=clamp(change*smooth(11.97,dt),-limit*dt,limit*dt)
 const steering=deltaAngle(c.yaw,aim)
 const along=advancing?c.yaw+clamp(.638*steering,-.231,.231):aim
 const desired=intent*ramp(1.496,.29,abs(steering))
 const drive=desired<c.speed?10.51:6.37
 let speed=damp(c.speed,desired,drive,dt)
 speed=clamp(speed,c.speed-dt*18.77,c.speed+dt*14.817)
 if(!advancing&&abs(steering)>.74)speed=0
 const before=c.p.clone(),velocity=forward(along,min(speed,dist/max(.001,dt)))
 if(velocity.lengthSq()<.00049)velocity.set(0,0,0)
 c.p.addScaledVector(velocity,dt)
 collide(l.get(c.p.x,c.p.z),c.p,velocity,.322,!c.air,dt)
 const space=flat(c.p,m.p)
 if(space<.537&&space<gap&&space>.0001&&abs(c.p.y-m.p.y)<1.2){
  const limit=min(gap,.537)-space
  c.p.x+=limit*(c.p.x-m.p.x)/space
  c.p.z+=limit*(c.p.z-m.p.z)/space
 }
 c.speed=flat(c.p,before)/max(.001,dt)
 c.bank=damp(c.bank||0,clamp(steering*.66,-.81,.81),8.36,dt)
 const floor=l.ground(c.p.x,c.p.z,terrain(c.p.x,c.p.z)+.49)
 footfall(j,c,along,floor,dt,finish>.23)
 c.skip+=dt*(2.33+c.speed*.19)
 if(j.time-(c.strike||-2)<.18)c.load=max(c.load,.412*c.force*ramp(.18,.04,j.time-c.strike))
}

