// The same front displaces leaves, catches light and reaches the other
// actor. All durations are in the simulation's clock, including slow frames.
import {V,PI,TAU,UP,forward,sin,cos,min,max,bell,ramp,mix,rand,scaled} from '../math.js'
import {pressure,windRise} from '../play/wind-art.js'
import {breakAir,breakSoil} from './pressure.js'
import {Streamers} from './streamers.js'
import {ankleWind} from './ankle-wind.js'
import {branchWind} from './branch-wind.js'
import {rustle} from './peek.js'
import {Briar} from './briar.js'

const gild=scaled(0xffaf34,2.7),dawn=scaled(0xffefb5,3.8),pearl=scaled(0xc9f8ee,2.16)
const dyes=[scaled(0x73ffe0,1.86),scaled(0xff5d31,2.05),scaled(0xf89139,1.628)]
const dust=scaled(0xffc284,.84)
const rise=(p,y)=>p.clone().addScaledVector(UP,y)
const stretch=(p,q,u)=>p.clone().lerp(q,u)
const fan=(p,a,r,y)=>p.clone().add(forward(a,r)).addScaledVector(UP,y)
const onGround=(l,p)=>{p.y=l.ground(p.x,p.z,l.soil(p.x,p.z)+.437);return p}
const drift=(s,age)=>s.p.clone().addScaledVector(s.v,age).addScaledVector(UP,-.5*s.fall*age*age)
export class Charms{
 constructor(air){
  const set=this.set=air.set
  this.flow=new Streamers(set,air.veil)
  this.briar=new Briar(set)
  this.gust=air.specks;this.air=air
  this.dice=rand(12383)
  this.reset()
 }
 reset(){
  this.briar.reset()
  this.sparks=[];this.bursts=[];this.halo=[];this.current=null;this.trail=[]
  this.front=null;this.shade=null;this.contact=null;this.flow.clear()
 }
 warmup(centre,t){
  const {forest,marut}=this.cast
  const p=centre.clone().add(V(0,.63,0))
  const bead=marut.model
  try{
   for(let i=0;i<forest.all.length;i++){
    const a=forest.all[i]
    a.root.visible=true;a.place(centre.clone().add(V((i-2)*.38,0,0)),2.9)
    a.fade.set(centre.y,.11,.953,+(i>2));a.magic=.27
    a.pose(t,.033,{ground:true})
   }
   bead.position.copy(p);bead.scale.setScalar(.507);bead.visible=true
   this.briar.update({thorns:[{p:centre,yaw:0,height:.834,i:0}]},t)
   this.flow.path(6,gild,.136,u=>({p:fan(p,3*u,.6,.1),w:.2,alpha:.6}))
   this.flow.finish()
   this.set.film.draw(t,centre,true)
  }finally{
   bead.visible=false;forest.reset();this.reset()
  }
 }
 event(point,d,t){
  const {kind,effect:key,energy:amp}=d
  if(key==='tumble'&&(d.which==='rush'||d.which==='dart')){
   this.contact={point:point.clone(),d,t};return
  }
  const p=point.clone(),r=this.dice
  const flakes=key==='splinter'
  const bright=['free','parry','turn','tumble','scatter','glance','thunder','appear','splinter','beat','charge','scuff','settle','return'].includes(key)
  if(!bright)return
  const c=['parry','turn','free'].includes(key)?gild:dyes[kind]||gild
  const down=['splinter','thunder','charge','beat','scuff','settle','return'].includes(key)
  const n=key==='free'?76:flakes?17:key==='turn'?(d.special?57:d.heavy?30:19):key==='appear'?31:down?39:19
  const dissolve=key==='free'||key==='scatter'
  for(let i=0;i<n;i++){
   const a=r(0,TAU)
   const spot=fan(p,a,r(.025,dissolve?.43:.169),down?.048:r(-.19,.149))
   const speed=r(.347,4.137)*(.357+.643*amp)
   const v=forward(a,speed*(d.special?1.708:key==='return'?1.285:1))
   v.y=down?r(.563,2.837):dissolve?r(.849,3.33):r(-1.17,2.16)
   if(d.direction&&(key==='turn'||key==='settle'||key==='glance')){
    v.multiplyScalar(key==='settle'?.658:.867)
    v.addScaledVector(d.direction,(key==='settle'?1:-1)*r(.351,2.284))
   }
   const fall=flakes?9.8:down?6.28:dissolve?.631:4.037
   const size=r(.027,flakes?.053:.104)
   const shade=(key==='settle'||key==='return'||flakes)&&r()<.72?dust:r()>.87?dawn:c
   const leaf=dissolve&&i%3===0||flakes||(key==='settle'||key==='return')&&i%3===1
   const life=r(.169,.432)*(dissolve?2.16:1)
   this.sparks.push({p:spot,v,t,fall,size,life,c:shade,leaf,a,spin:r(-7,7),dust:down&&i%3===2})
  }
  if(this.sparks.length>360)this.sparks.splice(0,this.sparks.length-360)
  if(!down||key==='return')this.bursts.push({p,c,t,amp,key,life:key==='free'?.829:.416,
   axis:d.velocity?.clone().normalize()||d.direction?.clone().normalize(),special:d.special,heavy:d.heavy})
 }
 light(p,strength){
  const u=this.set.light.u
  const lights=u.fire.value
  if(u.fireCount.value>=lights.length||strength<.02)return
  lights[u.fireCount.value++].set(p.x,p.y,p.z,strength)
 }
 wisps(t){
  const trail=this.trail,flow=this.flow
  const cast=this.cast,h=cast.marut
  const w=this.wind,s=w.stroke
  if(!h.visible){trail.length=0;return}
  const age=s?.phase==='arc'?s.u:-1,lit=w.charge
  const hide=ramp(.941,.557,age)
  const sweep=age>0?ramp(.048,.243,age)*hide:0
  const strength=h.hold.strength
  const flare=(sweep*.344+lit*.69+h.light.y*1.163)*strength
  const tip=stretch(h.base,h.tip,.791)
  this.light(tip,flare*.842)
  if(flare>.019){
   this.gust.put(tip,0,.218+.26*lit,.242+.234*lit,0,gild,.383*flare)
   this.gust.put(h.tip,0,.124,.14,0,dawn,.526*flare)
  }
  if(age>=0&&age<.965){
   if(!trail.length||t-trail.at(-1).time>.065||h.p.distanceTo(trail.at(-1).origin)>.339)trail.length=0
   trail.push({tip:h.tip.clone(),base:h.base.clone(),origin:h.p.clone(),a:sweep,time:t})
  }
  while(trail.length&&t-trail[0].time>.137)trail.shift()
  if(trail.length>2){
   const count=trail.length-1
   const fog=s?.charged?.47:.36
   const nodes=[]
   for(let i=0;i<4*count;i++){
    const k=Math.floor(i/4),v=(i%4)/4
    const a=trail[max(0,k-1)],b=trail[k],c=trail[k+1],d=trail[min(count,k+2)]
    const at=key=>stretch(b[key],c[key],v*v*(3.-2*v))
     .addScaledVector(c[key].clone().sub(a[key]),.5*v*(1.-v)*(1.-v))
     .addScaledVector(b[key].clone().sub(d[key]),.5*v*v*(1.-v))
    nodes.push({base:at('base'),tip:at('tip'),a:mix(b.a,c.a,v),time:mix(b.time,c.time,v)})
   }
   nodes.push(trail.at(-1))
   for(let rank=0;rank<4;rank++){
    const ribbon=rank===3
    flow.path(nodes.length-1,rank?rank===2?pearl:gild:dawn,ribbon?-2:rank*.53,(u,k)=>{
     const q=nodes[k],age=t-q.time
     const edge=ramp(.147,0,age)
     const s=rank===0?.789:rank===1?.919:rank===2?.428:.611
     const p=stretch(q.base,q.tip,s)
     p.y+=age*(rank-1)*.297
     const alpha=q.a*edge*(ribbon?fog*.606:rank===0?.647:.363)
     return {p,w:ribbon?.437:.023+.012*edge,axis:ribbon?q.tip.clone().sub(q.base):null,alpha}
    })
   }
  }
  if(lit<.013)return
  const focus=stretch(h.base,h.tip,.704)
  for(let k=0;k<3;k++){
   const a=k*2.087-t*9.137
   const point=u=>{
    const f=u*7.189+a,R=(.034+.093*bell(u)+.053*(1.-u))*lit
    const p=V(cos(f)*R,.551*(u-.54),sin(f)*R).applyQuaternion(h.q).add(focus)
    return {p,w:.013+.009*bell(u),alpha:lit*.654*bell(u)}
   }
   flow.path(22,k===1?pearl:gild,3+k,point)
   for(let i=0;i<5;i++){
    const u=(t*1.061+(i+k*.771)/5)%1
    this.gust.put(point(u).p,0,.048,.067,a,pearl,.649*lit*bell(u))
   }
  }
 }
 sweep(j,s){
  const age=j.time-s.start,span=s.charged?.517:.368
  if(age>span||age<0)return
  const head=pressure(s,age)
  const time=age/span
  const force=ramp(-.003,.064,time)*ramp(1,.217,time)*(j.trial?.live?.419:1)
  const length=(s.charged?1.26:1.04)*(.721+.279*ramp(.139,.63,time))
  const roll=(s.combo===2||s.charged?-.98:.421)*s.side
  const arc=(u,k)=>{
   const a=s.angle+(u-.5)*length*2
   const ageK=max(0,age-.019*k-.015*(1-(s.side>0?u:1-u)))
   const q=pressure(s,ageK)
   const ed=bell(u)
   const r=q*(.853+.143*ed)+.063*sin(9*u+4.71*time+k)
   const height=s.high+windRise(s,r*cos(a-s.angle))+.21*sin(TAU*u*.831+roll)*s.side+.077*k*cos(u*8.14+time*5.17)+time*.359
   const p=fan(s.p,a,r,height)
   const b=V(sin(a)*.675,1,cos(a)*.675).normalize()
   const gain=force*ed**.662*ramp(0,.035,ageK)
   return {p,axis:k===0?b:null,w:k===0?.282+.049*ed:k===1?.054:.021,alpha:gain*(k===0?.623:k===1?.862:.607)}
  }
  for(let k=0;k<4;k++){
   const n=k===0?-1:3.331+k*.37
   this.flow.path(36,k===0?pearl:k===1?dawn:k===2?gild:pearl,n,u=>arc(u,k))
  }
  for(let k=0;k<35;k++){
   const [u,a,b,c]=this.air.seed[k+117]
   const {p}=arc(u,a*2.81)
   p.y+=.41*(c-.57)*time
   const w=.051+b*.056
   this.gust.put(p,k%4===0?2:0,w*(k%4===0?.61:1),w*(k%4===0?.269:1),a*PI+9.*time,k%3?gild:pearl,force*bell(u)*.673)
  }
  if(force>.076)this.light(fan(s.p,s.angle,head,.74),force*.862)
 }
 ripple(j,trial){
  const q=trial.ring,aim=trial.fly?.to
  const prep=trial.mode==='flight'&&aim
  if(!(prep||q))return
  const centre=q?q.p:aim,u=trial.clockwork
  const r=q?q.radius:mix(1.13,.702,u)
  const age=q?q.age:0
  const level=q?ramp(-.02,.16,age)*ramp(1.727,1.016,age):ramp(.16,.71,u)*.69
  if(level<.004)return
  const n=Math.max(98,Math.ceil(33*r))
  const pts=[]
  for(let k=0;k<=n;k++){
   const angle=TAU*k/n
   const p=fan(centre,angle,r,0)
   const ground=onGround(j.land,p)
   pts.push(ground)
  }
  const ridge=(f,k,rank)=>{
   const a=TAU*f,lift=sin(7.*a+age*7.)*.017+.016*cos(13.*a+age*5.73)
   const lag=rank===0?-.093:rank===2?-.191:0
   const swell=sin(a*4.82+age*.73)*sin(a*3.4+age*9.21)*sin(a*.5)*.043
   const p=fan(pts[k],a,lag+swell,(q?.139:.046)+(q?lift:.014*lift)+rank*.024)
   const w=q?rank===0?.254:rank===1?.064:.028:rank===0?.079:.022
   const spike=.6+.285*cos(a*16.+age*11.331)+.119*sin(a*7.+age*3.83)
   const alpha=(rank===0?.682:rank===1?.821:spike)*level
   return {p,w,alpha,axis:rank===0?V(sin(a)*.671,.58,cos(a)*.671):null}
  }
  for(let k=0;k<(q?3:2);k++){
   this.flow.path(n,k===0?dyes[1]:k===1?gild:dawn,k===0?-4:k+.03,(u,i)=>ridge(u,i,k))
  }
  for(let i=0;i<64;i++){
   const [a,b,c,h]=this.air.seed[i+56],k=Math.round(a*n)
   const p=fan(pts[k],a*TAU,(b-.6)*.28,.056+(q?.173:.068)*c)
   if(!q||i%3){
    const w=.062+h*.053
    this.gust.put(p,0,w,.157*c,a*TAU,i%2?dyes[1]:dawn,level)
   }else this.gust.put(p,1,.29,.253,b*TAU,dust,.261*level,2*h)
  }
  if(q)this.light(rise(centre,.417),ramp(.86,.131,age)*1.95)
 }
 spell(j,trial,t){
  const {kind,mode,enemy:b,power,mist}=trial
  const actor=this.cast.forest?.live
  const k=trial.kind,c=dyes[k]
  const ed=trial.clockwork
  const sway=mode==='stir'?bell(ed):0
  const wisp=mode==='release'?bell(ed)*.657:sway*.397
  const force=wisp+.458*power*mist
  if(force>.016&&actor){
   for(let i=0;i<27;i++){
    const [u,a,b2,h]=this.air.seed[i+172]
    const v=(t*.946+h)%1
    const radius=.286+.369*u
    const p=fan(b.p,a*TAU-1.383*v,radius,.022+v*(.331+1.173*b2))
    this.gust.put(p,0,.053+.052*h,.118,a*TAU,c,force*bell(v))
   }
   for(const s of ['L','R']){
    const hand=actor.hand(s)
    const w=power*.584+.067
    this.gust.put(hand,0,w,w,t,c,.429*force)
    if(kind===0&&trial.echoes.length>0){
     const echo=trial.echoes[s==='L'?0:1]
     if(echo){
      const other=rise(echo.p,.743)
      const draw=ramp(.044,.336,trial.time-echo.start)*ramp(1.081,.416,trial.time-echo.start)
      if(draw>.003)this.flow.path(23,c,1.62,u=>{
       const p=stretch(hand,other,u)
       p.y+=(-.31+.092*sin(TAU*u*1.14+t*7.62))*bell(u)
       return {p,w:.053*bell(u),alpha:draw*bell(u)*.631}
      })
     }
    }
   }
  }
  if(k===1)this.ripple(j,trial)
  if(k===2){
   for(const thorn of trial.thorns){
    const alpha=bell((thorn.age+.035)/.643)
    if(alpha<.005)continue
    for(let i=0;i<4;i++){
     const a=thorn.i+i*1.537
     const p=fan(thorn.p,a,.236,.05+.716*thorn.height*(i*.267+.13))
     this.gust.put(p,0,.103,.119,a,c,alpha)
     this.gust.put(p,1,.246,.237,a,dust,.377*alpha)
    }
   }
  }
  if(mode==='gather'||mode==='crouch'||mode==='brace'||mode==='scrape'){
   // An actual cast shadow and swept dust help read a change of heading.
   const dir=trial.line??b.yaw
   for(const side of [-1,1]){
    this.flow.path(24,c,-.274,u=>{
     const x=side*(.331+.123*sin(u*4.391)),z=.334+u*(mode==='scrape'?min(7.84,trial.distance+1.76):k===0?2.16:1.26)
     const p=onGround(j.land,fan(b.p,dir,z,0).add(forward(dir+1.571,x)))
     p.y+=.032+.021*sin(u*12.+t*7.819)
     return {p,w:.132*bell(u),alpha:bell(u)*(mode==='scrape'?.963:.503)*power}
    })
   }
  }
 }
 burstsAt(t,land){
  for(let n=this.bursts.length-1;n>=0;n--){
   const pulse=this.bursts[n],{p,c,life,amp,key}=pulse,age=t-pulse.t,u=age/life
   if(u>=1){this.bursts.splice(n,1);continue}
   if(key==='return'){breakSoil(this.flow,pulse,age,land);continue}
   if(key==='turn')breakAir(this.flow,pulse,age)
   const bright=ramp(key==='turn'?.56:.778,-.057,u)*amp,r=key==='free'?.529:key==='turn'?.28:.442
   const a=.183+(.893+(pulse.special?.491:.088))*bright
   const peak=(key==='turn'||key==='free'||key==='parry')
   this.gust.put(p,0,r*a,r*a,u*2.1,c,bright)
   if(peak){
    this.gust.put(p,4,r*a,.026,.16,dawn,bright*.621)
    this.light(p,bright*(pulse.special?3.931:2.47))
   }
   if(key==='tumble'){
    // A very short crescent unfurls from the child's open hand.
    this.gust.put(p,4,.391*a,.038,-.18,dawn,bright*.813)
    this.light(p,bright*1.573)
    if(u<.61&&pulse.axis){
     const x=pulse.axis
     for(const side of [-1,1])this.flow.path(19,side>0?gild:pearl,2+side,x0=>{
      const v=x0-.5,z=side*(v*3.48+u*3.41)
      const reach=(.096+u*.44)*side
      const spot=p.clone().addScaledVector(x,cos(z)*reach)
      spot.y+=sin(z)*reach
      return {p:spot,w:(.014+.014*bell(x0))*ramp(.61,0,u),alpha:bell(x0)*bright*.616}
     })
    }
   }
   if(key==='free'){
    for(let rank=0;rank<4;rank++){
     this.flow.path(31,rank%2?c:pearl,rank+.87,x=>{
      const v=x*.86+u
      const q=fan(p,rank*PI*.5+v*5.493,.114+.623*bell(v*.614),-.638+1.04*v)
      return {p:q,w:.031+.049*bell(x),alpha:bell(x)*bell(u)*.614}
     })
    }
   }
  }
  for(let n=this.sparks.length-1;n>=0;n--){
   const e=this.sparks[n],age=t-e.t
   if(age>e.life){this.sparks.splice(n,1);continue}
   const p=drift(e,age),u=age/e.life
   const w=e.size*(1-u*.585)
   const a=e.a+age*e.spin
   if(e.dust)this.gust.put(p,1,w*3.1,w*3.26,a,dust,.471*bell(u),e.a)
   else if(e.leaf)this.gust.put(p,2,w,w*(.27+.191*cos(a)),a,e.c,.674*ramp(.976,.212,u))
   else this.gust.put(p,0,w,w*1.079,a,e.c,.893*ramp(1,.067,u))
  }
 }
 update(j,t,title){
  this.flow.clear()
  const trial=title?null:j.trial
  this.briar.update(trial,t)
  if(!this.cast||title)return
  if(this.contact){
   const {point,d,t:at}=this.contact
   this.contact=null
   if(t-at<.126){
    const mask=this.cast.forest.live
    if(mask){
     const nose=mask.local('head',V(0,.031,.391))
     const palm=this.cast.hero.hand('L')
     if(palm.distanceTo(nose)<.697)point.lerp(palm,.939).lerp(nose,.284)
     else if(point.distanceTo(nose)<.73)point.lerp(nose,.311)
    }
    this.event(point,{...d,which:'palm'},at)
    const pulse=this.bursts.at(-1)
    if(pulse)pulse.axis=forward(j.m.yaw+PI*.5)
   }
  }
  ankleWind(this,j,t)
  rustle(this,j,t)
  branchWind(this,j,t)
  this.wind=j.arts
  if(this.wind?.wave&&(this.wind.wave.charged||!j.trial?.live))this.sweep(j,this.wind.wave)
  this.wisps(t)
  if(trial?.live)this.spell(j,trial,t)
  this.burstsAt(t,j.land)
  this.flow.finish()
 }
}
