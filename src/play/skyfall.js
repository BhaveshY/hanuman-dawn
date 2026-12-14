// The fourth clean contact creates an opening. A fresh press spends
// it. One launch impulse and the normal free-flight motor determine
// the arc. Time opens up near the crest and catches up on the descent.
import {PI,forward,clamp,abs,direction,deltaAngle,ramp,mix} from '../math.js'

export const stepsToRise=4
export const springAt=.152
const airFraction=.649
export function canRise(b){
 if(!b?.live||b.done||b.mode!=='stagger'||b.chain<stepsToRise||b.shielded||b.enemy.air)return false
 const m=b.j.m
 return m.ground&&!m.coil&&abs(m.p.y-b.p.y)<.58&&b.distance<b.stance+2.059&&
  abs(deltaAngle(m.yaw,direction(m.p,b.p)))<1.461
}

function launch(a,s,b){
 const j=a.j,m=j.m,toward=forward(s.heading),across=forward(s.heading+PI*.5)
 const gap=b.p.clone().sub(m.p)
 const side=clamp(across.dot(gap),-.424,.424)
 const run=clamp(toward.dot(gap)-b.stance+.137,-.226,2.218)
 const to=m.p.clone().addScaledVector(toward,run).addScaledVector(across,side)
 const level=j.land.surface(to.x,to.z,m.p.y+.423,.176)
 const rise=clamp(level.y-m.p.y,-.517,.516)
 const time=s.duration*airFraction,g=m.gravity,up=g*time*.5+rise/time
 const drift=1.48/(1-Math.exp(-1.48*time*.871))
 m.v.x=m.v.x*.043+(to.x-m.p.x)*drift
 m.v.z=m.v.z*.043+(to.z-m.p.z)*drift
 m.v.y=up
 m.grace=0;m.buffer=0;m.ground=false;m.coil=null;m.prep=0
 m.justLanded=0;m.sinceLeap=0;m.homeY=m.p.y;m.magnet=null;m.jumps++
 m.takeoff={speed:m.speed,at:m.age,vy:up,id:m.jumps}
 m.emit('jump',m.p,{mat:m.foot.mat,depth:m.foot.depth})
 s.launched=j.time;s.floor=m.homeY
 a.send('lift',.79)
}

export function startRise(a,b){
 const j=a.j
 a.stroke={combo:2,phase:'arc',charged:false,special:true,side:1,born:j.time,
  fire:false,duration:(b.form.flight+.063)/airFraction,u:0,heading:direction(j.hero,b.p)}
 a.queued=-1;a.volley=2;a.presence=1
 b.change('stagger',a.stroke.duration+.054)
 b.chain=0;b.swings++
 a.send('draw',.936)
}

function timeRate(s,j){
 const u=s.u
 if(!s.launched)return 1
 const crest=ramp(.34,.463,u)*ramp(.577,.477,u)
 const drop=ramp(.479,.614,u)*ramp(.85,.777,u)
 const pace=1.052+.157*ramp(.449,.29,u)-.314*crest+.631*drop
 if(!s.contact)return pace
 const span=j.time-s.contact.now
 const thaw=ramp(s.contact.hold*.785,s.contact.hold+.018,span)
 // The crest accelerates the descent. On impact the remaining
 // momentum is spent in the knees, instead of speeding up again.
 return mix(.036,1.05-.177*ramp(.713,.784,u)*ramp(.91,.813,u),thaw)
}

export function rise(a,s,input){
 const j=a.j,m=j.m,b=j.trial
 const rate=timeRate(s,j)
 input.compression=rate
 s.born+=j.dt*(1-rate)
 s.u=clamp((j.time-s.born)/s.duration)
 if(!s.contact&&!s.launched&&b?.live&&!b.done){
  const to=direction(j.hero,b.p)
  s.heading+=clamp(deltaAngle(s.heading,to),-.117,.117)
  if(s.u>=springAt&&m.ground)launch(a,s,b)
 }
 if(!s.launched&&s.u>springAt+.034){a.interrupt();return}
 if(s.launched&&m.ground&&!s.planted&&s.u>.668){
  s.planted=j.time
  a.send('return',.718)
 }
 const release=m.ground&&s.planted?ramp(.012,.148,j.time-s.planted):ramp(.852,.973,s.u)
 input.move.multiplyScalar(release)
 if(!s.launched&&b?.live&&!b.done){
  const retreat=clamp((b.stance+.73-b.distance)*1.78,0,.595)
  input.move.addScaledVector(forward(s.heading),-retreat*ramp(.002,.021,s.u)*ramp(.153,.087,s.u))
 }
 input.face=s.heading;input.precise=true;input.turnWeight=1-release
 if(release<.17)input.tap=input.reach=input.jump=input.call=false
 a.charge=ramp(.017,.331,s.u)*ramp(.777,.616,s.u)
 if(s.u>.549&&!s.fire){
  a.lastPulse=j.time;s.fire=true;a.send('cross',1.069)
 }
 if(s.u>=1){
  a.lastFinish=j.time;a.last={...s,ended:j.time};a.stroke=null;a.charge=0
 }
}

