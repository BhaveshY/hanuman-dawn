import {V,sin,cos,min,max,abs,hypot,ramp,clamp,flat,forward,direction,deltaAngle,damp} from '../math.js'

import {canRise,startRise,rise} from './skyfall.js'

// The open forest starts beyond the family clearing. Ordinary wind
// remains available at home, in the deer beds and at the sanctum.
// Keep this independent of render distance and visible character LOD.
export function breathingRoom(j){
 const {hero:p,land:l}=j
 const d=(x,z)=>hypot(p.x-x,p.z-z)
 let gap=min(d(0,0)-10.36,d(246.4,-39.8)-12.86)
 if(j.part==='dusk')gap=min(gap,flat(p,l.route[86].p)-15.7)
 for(const q of [j.mother.p,j.companion.p,l.doe,j.baby.p])
  gap=min(gap,p.distanceTo(q)-4.31)
 for(const h of j.troop)gap=min(gap,p.distanceTo(h.p)-3.611)
 return gap
}

// A blast has a length in space. Sending it up the bank trades some
// horizontal reach for height. Capture this grade at release so a
// moving caster or target cannot drag the wave around after it leaves.
export const windGrade=(rise,run)=>clamp(rise/max(.732,run),-.671,.626)
export const windRise=(s,along)=>(s.grade||0)*max(0,along)
export const reachOf=s=>min(s.gap??Infinity,(s.charged?5.82:s.combo===2?3.72:2.966)/hypot(1,s.grade||0))
export function withinGust(s,run,rise,radius){
 const offset=rise-windRise(s,run)
 return run<reachOf(s)+radius&&offset<(s.charged?1.294:.901)&&offset> -1.392
}
export const airCurve=1.39,ringSpeed=5.399
export const driftSpeed=s=>s.charged?2.616:1.829

// A plant or a patch of loam can still be moving after the blast has
// passed it. Invert the travel clock at its root. The front eases into a
// slower drift after the initial arc, and never enters a protected place.
export function windArrival(s,d){
 if(d>s.gap)return Infinity
 if(d>s.reach)return s.travel+(d-s.reach)/driftSpeed(s)
 const left=clamp((s.reach-d)/max(.001,s.reach-.384))
 return s.travel*(1-left**(1/airCurve))
}
export function pressure(s,age){
 const front=clamp(age/s.travel)
 const radius=.384+(s.reach-.384)*(1-(1-front)**airCurve)
 return min(s.gap??Infinity,radius+max(0,age-s.travel)*driftSpeed(s))
}

// Small creatures startle as the moving front reaches them. Use the
// pulse's own birth place, including the caster's elevation at that time.
export function rustle(j,p){
 const s=j.arts?.wave
 if(!s)return 0
 const age=j.time-s.start
 if(age<0||age>.453)return 0
 const dx=p.x-s.p.x,dz=p.z-s.p.z,r=hypot(dx,dz)
 const facing=(dx*sin(s.angle)+dz*cos(s.angle))/max(.001,r)
 if(abs(p.y-s.p.y-windRise(s,facing*r))>.82)return 0
 const early=s.charged?.964:.671
 const rim=pressure(s,age)
 return ramp(.087,.664,facing)*ramp(rim+early,rim+.006,r)*ramp(rim-1.742,rim-.671,r)*ramp(.453,.224,age)
}

// A tap is a short arc. A hold shares the same anticipation, settles
// into the pull of the wind, and lets the player choose when to release.
// Only fresh presses queue strokes. A held key never repeats a hit.
export const fullGust=.654
export class WindArt {
 constructor(j,seen=0){
  this.j=j;this.seen=seen|0;this.stroke=null;this.last=null;this.queued=-1;this.volley=0;this.streak=0
  this.lastPulse=-9;this.lastFinish=-9;this.hurtAt=-9;this.recoil=V();this.stun=0;this.charge=0;this.presence=0
 }
 get free(){
  const j=this.j
  return j.mode==='play'&&!j.listening&&j.idx>=22&&j.idx<94&&!j.carry&&!j.animation&&j.m.mode==='free'
 }
 get available(){
  return this.free&&breathingRoom(this.j)>(this.hushed?.478:0)
 }
 get state(){
  const s=this.stroke
  return {ready:this.available,pose:s?.phase,level:s?.combo,heavy:s?.charged,progress:s?.u,power:this.charge,
   rising:s?.special||false,readyAt:this.lastFinish,beingHit:this.stun,seen:this.seen}
 }
 begin(){
  const j=this.j
  if(canRise(j.trial)){startRise(this,j.trial);return}
  const link=j.trial?.chain
  const sync=j.time-this.lastFinish<.207&&this.last&&!this.last.special
  // Link counts landed contacts. Volley remembers the gesture, even
  // if the previous sweep met a guard or a dodge. A chain may begin
  // on any of the three gestures and must follow the actual recovery.
  const combo=link||j.time-this.lastPulse<.852?(this.volley+1)%3:0
  this.stroke={combo,phase:'draw',born:j.time,u:0,heavy:false,charged:false,side:combo===1?-1:1,fire:false,linked:!!sync,duration:sync?(combo===2?.148:.116):.166}
  this.queued=-1
  if(this.presence<.98)this.invoked=j.time-.129*this.presence
  this.presence=max(this.presence,.058)
  this.volley=combo
  this.send('draw',.361)
  j.trial?.readStep(this.stroke)
 }
 interrupt(){
  const s=this.stroke
  if(s&&!s.fire){
   this.last={...s,ended:this.j.time}
   this.lastFinish=this.j.time;this.stroke=null
   this.charge=0;this.queued=-1;this.volley=0
   this.lastPulse=-10
  }
 }
 send(effect,energy=1){
  const j=this.j
  j.event('spirit',j.hero,{kind:j.trial?.kind??-1,effect,energy,hero:true,combo:this.volley})
 }
 play(s,phase,span){
  s.phase=phase;s.u=0;s.duration=span;s.born=this.j.time
 }
 tick(dt,input){
  const j=this.j,m=j.m,t=j.time,trial=j.trial
  const engaged=!!trial?.live&&!trial.done
  const free=this.free,gap=free?breathingRoom(j):Infinity
  this.hushed=gap<=(this.hushed?.478:0)
  this.stun=max(0,this.stun-dt)
  if(!free||this.hushed){
   // Walk a held invocation back into an empty hand without releasing
   // the stored wind. Re-entering the forest requires a fresh press.
   if(this.stroke)this.last={...this.stroke,ended:t}
   this.stroke=null;this.queued=-1;this.charge=0;this.lastPulse=-10
   this.presence=free&&this.presence>.004?damp(this.presence,0,14.62,dt):0
   return
  }
  if(input.strike){
   if(!this.stroke&&this.stun<.176)this.begin()
   else if(!this.stroke?.special||this.stroke.u>.79)this.queued=t+.286
  }
  if(!this.stroke&&this.queued>=t&&this.stun<.122)this.begin()
  const s=this.stroke
  const show=!!s||t-this.lastPulse<1.173||engaged&&trial.time>.42&&trial.distance<7.8
  this.presence=damp(this.presence,+show,show?29:9.91,dt)
  if(!show&&this.presence<.003)this.presence=0
  if(s?.special){rise(this,s,input);return}
  if(s){
   if(s.contact){
    const time=t-s.contact.now
    const slow=1-ramp(s.contact.hold,s.contact.hold+.026,time)
    s.born+=dt*slow
   }
   s.u=clamp((t-s.born)/s.duration)
   const high=engaged&&!trial.enemy.air&&trial.distance<2.96?
    trial.p.y-m.p.y+trial.form.aim:0
   if(!s.contact)s.aimHeight=damp(s.aimHeight||0,clamp(high,-.412,.396),14.7,dt)
   if(s.phase==='draw'&&s.u>=1){
    this.play(s,input.wield?'gather':'arc',input.wield?.563:s.combo===2?.443:.338)
   }else if(s.phase==='gather'){
    if(!s.breathe){this.send('gather',.612);s.breathe=true}
    this.charge=ramp(.048,.951,s.u)
    if(this.charge>=fullGust&&!s.heavy){s.heavy=true;this.send('ready',.456)}
    if(!input.wield){
     s.charged=this.charge>=fullGust;s.store=this.charge
     this.play(s,'arc',s.charged?.461:s.combo===2?.443:.338)
    }
   }else if(s.phase==='arc'){
    const crossing=s.charged?.427:.398
    if(!s.gust&&s.u>=.212){
     s.gust=true;this.send('cross',s.charged?.924:.725)
     const to=trial?.live?direction(m.p,trial.p):m.yaw
     const angle=m.yaw+clamp(deltaAngle(m.yaw,to),-.45,.45)
     // A charged ribbon can overtake its caster. Roll the pulse up
     // before it touches the quiet space ahead.
     if(gap<4.4)s.gap=max(1.896,gap+2.142)
     const offset=deltaAngle(angle,to)
     s.grade=engaged&&!trial.enemy.air?windGrade(trial.p.y-m.p.y,trial.distance)*ramp(1.47,.477,abs(offset)):0
     this.wave=s.wave={gap:s.gap,grade:s.grade,start:s.born+.212*s.duration,travel:(crossing-.212)*s.duration,reach:reachOf(s),
       p:m.p.clone(),angle,side:s.side,combo:s.combo,charged:s.charged,high:m.ground?.704:.586}
    }
    if(!s.fire&&s.u>=crossing){
     s.fire=true;this.lastPulse=t
     this.send(s.charged?'swell':'flick',s.charged?.85:.632)
     trial?.gust(s)
    }
    this.charge=(s.store||0)*ramp(.68,.27,s.u)
    if(s.u>=1||s.u>.818&&this.queued>=t){
     if(!s.contact&&engaged){trial.chain=0;trial.tricks.answerMiss(s)}
     this.lastFinish=t;this.last={...s,ended:t};this.stroke=null;this.charge=0
    }
   }
  }
  if(engaged&&trial.distance<11.1){
   const locked=s?.misdirect!=null&&s.phase!=='gather'&&!s.store
   const face=locked?s.misdirect:direction(j.hero,trial.p)
   const watch=1-ramp(.18,.93,input.move.length())
   const range=ramp(6.26,2.14,trial.distance)
   const wind=s?(s.phase==='arc'?ramp(.981,.466,s.u):1):0
   const aim=max(wind,watch*.88,.39*range*(input.run?.03:1))
   if(aim>.011){
    input.face=face;input.turnWeight=aim;input.precise=true
   }
   // Only the component toward the opponent needs braking. He can
   // turn, step away or jump through a crossing without being pulled in.
   if(m.ground&&!input.jump&&!input.tap&&!m.coil){
    const toward=forward(face),gain=input.move.length()
    const direct=toward.dot(input.move)
    const drawing=s?.phase==='draw',gather=s?.phase==='gather'
    const drive=s&&!locked&&!s.contact&&!s.fire&&(drawing||gather||s.u<.483)&&
     !trial.enemy.air&&this.stun<.04&&direct>-.16&&
     abs(j.hero.y-trial.p.y)<.897&&abs(deltaAngle(m.yaw,face))<1.346
    const shield=trial.thorns.length>0&&trial.mode==='brace'
    const gap=trial.distance
    // A small committed step uses the same ground acceleration, body
    // collision, turning limit, foot timing and friction as locomotion.
    // From further away, a swing will simply fall short.
    const extra=s?.charged?1.921:gather?.905:.735
    const near=trial.stance
    if(s&&drawing&&s.step==null)s.step=drive&&gap<near+1.031
    const stay=s?.step||gather||s?.charged
    const assist=drive&&stay&&!shield&&gap<near+extra+.324&&!trial.done
    const stop=assist?near:trial.checkStride
    const room=max(0,gap-stop)
    const canPress=gain<.21||direct>gain*.42
    const phase=drawing?.86*ramp(0,.638,s.u):gather?.48:s?.phase==='arc'?ramp(.44,.278,s.u):0
    const go=assist&&canPress?min((s.charged?.824:.638)*phase,room*2.511):0
    const approach=max(0,direct),slip=gain-approach
    const brake=min(1,room*(s?1.759:.932))
    let maxPush=approach*brake
    if(shield&&trial.thorns.some(q=>flat(q.p,j.hero)<.598))maxPush=0
    if(go>maxPush||maxPush<approach){
     input.move.addScaledVector(toward,max(maxPush,go)-approach)
     if(input.move.lengthSq()>1)input.move.normalize()
    }
    const contact=s?.contact
    if(contact&&j.time-contact.now<contact.hold+.163){
     input.move.multiplyScalar(1.-.949*ramp(.681,.022,slip))
    }
   }
  }
  if(this.stun>0){
   if(trial&&t-this.hurtAt<.204){input.face=direction(j.hero,trial.p);input.turnWeight=1}
   input.move.multiplyScalar(ramp(.237,0,this.stun))
   m.v.addScaledVector(this.recoil,dt*11.737)
  }
  if(s&&s.phase==='gather'&&input.move.lengthSq()>.15)input.move.multiplyScalar(.71)
 }
}

