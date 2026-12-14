// The wind trials. The timeline that moves each creature also drives
// the pose, the sound, the warning and the precise moment of contact.
// None of the events depends on a render or on the camera being close.
import {V,PI,sin,cos,min,max,sqrt,abs,ramp,mix,clamp,flat,forward,direction,deltaAngle,damp,bell} from '../math.js'
import {reachOf,windGrade,withinGust,fullGust,ringSpeed,breathingRoom} from './wind-art.js'
import {forestBodies} from '../scale.js'
import {Tricks} from './trickery.js'
import {stepsToRise,canRise} from './skyfall.js'
import {clearings,clearing,nearby,gait,safeSoil,giveWay} from './glade.js'

const pace=[5.88,2.77,3.54]
const rushSpeed=8.52,rushDrive=24.614,wardSpan=.371,turnRadius=3.12
const strength=[12.236,13.596,15.641],name=['jackal','vulture','boar']
// A landing only starts the wave. Give the same amount of warning
// wherever the player stands, taking account of partial approach speed.
const ringStart=.231,ringOrigin=.127,ringEdge=.314
function waveTime(trial){
 const m=trial.j.m,air=trial.mode==='flight',ring=trial.ring
 const centre=air?trial.fly.to:ring.p
 const delay=air?trial.fly.duration-trial.age:-ring.age
 const d=flat(centre,m.p)
 const approach=clamp(((centre.x-m.p.x)*m.v.x+(centre.z-m.p.z)*m.v.z)/max(.01,d),0,5.6)
 const gap=max(0,d-.244*approach-ringOrigin-ringEdge)
 return delay+ringStart+gap/ringSpeed
}
const waterline=(l,p)=>l.ground(p.x,p.z,l.soil(p.x,p.z)+.48)
const here=(p,h)=>p.clone().add(V(0,h,0))
const fresh=(kind,p,yaw)=>({kind,p:p.clone(),yaw,v:V(),speed:0,turn:0,air:false,vy:0,blocked:0,radius:forestBodies[kind].hip})

export function meetingAt(id){return clearings.find(s=>s.at===id)}
export function sealedBetween(id,next,seen){
 return clearings.find(s=>id<s.at&&s.at<next&&!(seen&(1<<s.kind)))?.at??next
}
export class Trial {
 constructor(j,site,seed){
  const field=this.field=clearing(j.land,site,seed)
  const {kind}=site
  this.j=j;this.site=site;this.kind=kind;this.label=name[kind];this.dice=field.dice
  this.enemy=fresh(kind,field.place,direction(field.place,j.hero))
  this.p=this.enemy.p;this.time=0;this.side=field.sign
  this.live=false;this.done=false;this.mist=1;this.hitAt=-9;this.spellAt=-9;this.shieldAt=-9
  this.power=0;this.counter=0;this.warn=0;this.scare=0;this.clock=0
  this.bravery=strength[kind];this.max=this.bravery;this.wins=0;this.swings=0;this.hits=0;this.hurt=0
  this.echoes=[];this.thorns=[];this.ring=null
  this.form=forestBodies[kind]
  this.neck=this.form.neck
  this.chain=0;this.rises=0;this.cleanAt=-10;this.resolve=3;this.tricks=new Tricks(this)
  this.bump=-9;this.glance=0
  this.broken=false;this.paw=0;this.nextEcho=0;this.winded=0;this.beatCount=0;this.exposed=0
  this.change('quiet')
 }
 get age(){return this.time-this.since}
 get clockwork(){return clamp(this.age/this.span)}
 get distance(){return flat(this.p,this.j.hero)}
 get light(){return ramp(.414,0,this.time-this.hitAt)}
 get hurtTime(){return this.j.time-this.j.arts.hurtAt}
 get facing(){return direction(this.p,this.j.hero)}
 get shelter(){return this.live&&!this.done&&this.j.arts.hushed}
 get clearOfPath(){
  const committed=this.mode==='rush'||this.mode==='dart'||this.mode==='scrape'&&this.clockwork>.454||this.mode==='crouch'&&this.fired
  if(!committed||this.line==null)return false
  const p=this.j.hero,dx=p.x-this.p.x,dz=p.z-this.p.z
  const line=forward(this.line)
  const along=line.x*dx+line.z*dz,across=abs(line.z*dx-line.x*dz)
  return along<-.69||across>(this.kind===2?1.98:1.75)
 }
 get traces(){
  const {p,v,air,vy,turn,yaw,speed}=this.enemy
  return {name:this.label,at:this.site.at,kind:this.kind,mode:this.mode,age:this.age,span:this.span,time:this.time,
   v:v.toArray(),p:p.toArray(),yaw,air,vy,speed,turn,move:this.motion,stage:this.clockwork,
   power:this.power,ward:this.thorns.length,decoys:this.echoes.length,
   ring:this.ring&&{p:this.ring.p.toArray(),radius:this.ring.radius,spent:this.ring.spent},
   link:this.chain,dodges:this.tricks.times,laughs:this.tricks.voices,resolve:this.resolve,finishers:this.rises,ready:canRise(this),target:this.fly?.to.toArray(),stride:this.stance,guard:this.shielded,hp:this.bravery,max:this.max,range:this.distance,wind:this.j.time>=this.j.nextCall,
   counter:this.counter,turns:this.wins,broken:this.broken,scuffs:this.paw,hits:this.hits,hurt:this.hurt,swings:this.swings,won:this.done,live:this.live}
 }
 change(mode,span=1){
  this.mode=mode;this.span=span;this.since=this.time;this.fired=false
 }
 event(effect,point=this.p,energy=1,other={}){
  this.j.event('spirit',point,{effect,kind:this.kind,energy,...other})
 }
 start(){
  this.live=true;this.change('stir',.853)
  this.mist=0;this.hintAt=this.time;this.j.nextCall=min(this.j.time+.13,this.j.nextCall)
  this.event('appear',here(this.p,.62))
 }
 // A mirage is also placed on real ground. Only the original displaces
 // leaves, casts a shadow or makes its feet heard on the path.
 images(){
  if(this.time<this.nextEcho)return
  this.nextEcho=this.time+4.781
  this.echoes=[]
  for(const s of [-1,1]){
   const q=this.p.clone().addScaledVector(this.field.across,s*2.15).addScaledVector(this.field.along,s*.82)
   const start=nearby(this.field,q,this.p)
   if(flat(this.p,start)<.95)continue
   const other=fresh(0,start,direction(start,this.j.hero))
   other.sign=s;other.start=this.time
   this.echoes.push(other)
  }
  this.event('echo',here(this.p,.88))
 }
 clearImages(){
  for(const other of this.echoes)this.event('scatter',here(other.p,.642),.59)
  this.echoes.length=0
 }
 bramble(){
  this.broken=false;this.counter=0
  const {land}=this.field
  const to=this.facing
  this.thorns=[]
  for(let i=-4;i<=4;i++){
   const yaw=to+i*.242
   const p=this.p.clone().add(forward(yaw,1.43+.139*cos(i*2.41)))
   const q=safeSoil(land,p.x,p.z,.191)
   if(!q||flat(q,this.j.hero)<.621)continue
   this.thorns.push({p:q,yaw,age:-.043*abs(i),i,height:0})
  }
  if(this.thorns.length)this.event('roots',this.p,.82)
 }
 scatter(){
  if(!this.thorns.length)return
  for(const q of this.thorns)if(q.i%2===0)this.event('splinter',q.p,.26)
  this.thorns.length=0
 }
 arc(){
  const b=this.enemy,field=this.field,p=b.p,m=this.j.m
  const towards=direction(p,m.p)
  const lead=m.v.clone().setY(0).clampLength(0,3.54).multiplyScalar(.226)
  const ahead=m.p.clone().add(lead)
  const spread=this.side*this.dice(.614,.891)
  this.side*=-1
  // Aim for the bank beside Hanuman. The ripple travels to him.
  // Leave the child room to see the apex, the landing and the wave.
  let score=-Infinity,to
  for(const off of [spread,-spread,.23,-.24,1.173,-1.173,0]){
   const wish=ahead.clone().add(forward(towards+off,-2.61))
   const q=nearby(field,wish,p,.64)
   const range=flat(m.p,q),span=flat(q,p)
   const rank=-abs(range-2.54)-2.36*max(0,1.65-span)-max(0,span-5.8)-.18*abs(off-spread)
   if(rank>score){to=q;score=rank}
  }
  if(flat(to,p)>6.29)to.lerp(p,1.-6.29/flat(to,p))
  to.y=waterline(field.land,to)
  const g=19.8
  const height=max(p.y,to.y)+this.dice(2.42,3.17)
  const up=sqrt(2*(height-p.y)/g),duration=up+sqrt(2*(height-to.y)/g)
  this.fly={from:p.clone(),to,duration,up,g}
  b.air=true;b.v.copy(to).sub(p).setY(0).multiplyScalar(1/duration);b.vy=g*up
  this.change('flight',duration)
  this.event('beat',p,.917)
 }
 land(){
  const b=this.enemy
  b.air=false;b.vy=0;b.speed=0;b.v.set(0,0,0);b.p.copy(this.fly.to)
  this.fly=null
  this.ring={p:b.p.clone(),radius:.125,age:0,spent:false}
  this.event('thunder',b.p)
  this.change('sink',.494)
 }
 prepareRush(broken){
  // When the wall parts the boar has to collect his weight again.
  // Leave the player a readable lane. Neither party tracks after the tell.
  this.broken=broken;this.paw=0
  this.line=this.facing
  this.back=this.p.clone().add(forward(this.line,-(broken?1.426:.627)))
  this.change('scrape',broken?1.077:.815)
 }
 commit(){
  this.event('charge',this.p,.986)
  this.enemy.blocked=0
  const reach=min(9.071,this.distance+2.617)
  this.goal=this.p.clone().add(forward(this.line,reach))
  this.change('rush',clamp((reach+1.062)/8.084,.716,1.341))
 }
 brake(span=.667){
  // One committed pass can carry the charging creature far beyond
  // a successful sidestep. Capture the runout now. Moving farther
  // away after the fact must never prolong an opening.
  this.winded=this.kind===2&&!this.fired?ramp(3.46,7.17,this.distance)*ramp(2.36,5.34,this.enemy.v.length()):0
  this.wins++;this.enemy.blocked=0
  this.counter=this.broken?2.871:1.923
  this.change('brake',span)
 }
 harm(origin,force,which){
  const a=this.j.arts
  if(this.done||this.shelter||this.j.m.mode!=='free'||this.hurtTime<1.097||breathingRoom(this.j)<=0)return false
  if(this.time-this.shieldAt<wardSpan){
   this.composure()
   if(this.mode==='rush'){this.enemy.v.multiplyScalar(.36);this.brake(.673)}
   else if(this.mode==='dart'){this.clearImages();this.wins++;this.change('dazed',1.042)}
   this.event('parry',this.j.hero,.868)
   this.counter=max(this.counter,1.37)
   return false
  }
  this.hurt++;a.hurtAt=this.j.time;this.chain=0
  const rattled=--this.resolve===0
  if(rattled){
   // A run of unanswered attacks gives the intruder back a little
   // courage. Hanuman catches his breath without a restart or a cut.
   this.bravery=min(this.max,this.bravery+1.768)
   this.resolve=3
   a.windedAt=this.j.time
  }
  this.tricks.laughIfClear(.174)
  a.interrupt()
  const m=this.j.m,d=flat(origin,m.p)>.07?direction(origin,m.p):this.enemy.yaw
  const outward=forward(d)
  const opposing=min(0,m.v.dot(outward))
  m.v.addScaledVector(outward,force-opposing)
  a.stun=rattled?.461:.248
  a.recoil=outward
  if(which==='rush'&&m.ground){
   // A small recovery bound follows the same ballistic arc, terrain
   // collision and landing response as a foot leaving a step.
   m.grace=0;m.buffer=0;m.ground=false;m.coil=null;m.prep=0
   m.justLanded=0;m.sinceLeap=0;m.homeY=m.p.y;m.magnet=null
   m.v.y=2.042
   a.recoil.multiplyScalar(.368)
  }
  // The point heard by the player is at the near shoulder. The wind
  // flash can be positioned more precisely once both actors are posed.
  const at=which==='ring'?m.p:m.p.clone().addScaledVector(forward(d),-.359).add(V(0,.851,0))
  this.event('tumble',at,.786,{which})
  return true
 }
 composure(){this.resolve=min(3,this.resolve+1)}
 get turnInReach(){
  if(this.mode!=='rush'||this.clearOfPath||this.fired)return false
  // Only invite a counter when the incoming shoulder will meet the
  // remaining wind. Starting from rest needs a shorter cue distance
  // than the same charge already at speed.
  const b=this.enemy,line=forward(b.yaw)
  const speed=clamp(b.v.dot(line),0,rushSpeed)
  const span=wardSpan-.051
  const run=min(span,(rushSpeed-speed)/rushDrive)
  const advance=speed*run+.5*rushDrive*run*run+rushSpeed*(span-run)
  const gap=this.j.hero.clone().sub(b.p).addScaledVector(line,-advance)
  return gap.x*gap.x+gap.z*gap.z<turnRadius*turnRadius
 }
 turnRush(){
  if(this.mode!=='rush'||this.age<.132||this.distance>=turnRadius)return false
  this.scatter();this.enemy.v.multiplyScalar(.213);this.brake(.537)
  this.composure();this.counter=3.429;this.event('parry',this.j.hero)
  return true
 }
 ward(){
  this.shieldAt=this.time
  if(this.done||!this.live)return
  if(this.echoes.length){
   this.clearImages()
   this.counter=2.16;this.enemy.v.multiplyScalar(.36)
   this.change('dazed',1.198)
   this.composure();this.event('parry',here(this.p,.881))
  }else if(this.ring&&abs(flat(this.j.hero,this.ring.p)-this.ring.radius)<1.76){
   this.composure();this.ring=null;this.counter=1.81
   this.event('parry',this.j.hero)
  }else if(this.mode==='rush'){
   this.turnRush()
  }else if(this.mode==='dart'&&this.distance<3.41){
   this.composure();this.wins++;this.counter=1.669;this.change('dazed',.924)
   this.event('parry',this.j.hero)
  }
 }
 get stance(){
  // Project the leading shoulder along the current line of approach.
  const projected=max(0,cos(deltaAngle(this.enemy.yaw,this.facing)))
  return this.form.step+this.form.lead*projected
 }
 get checkStride(){
  return max(1.121,this.stance+(this.mode==='stagger'?1.213:.076))
 }
 get opening(){
  return this.counter>0||['rest','dazed','brake','sink','reel','stagger'].includes(this.mode)
 }
 get shielded(){
  if(this.enemy.air||this.echoes.length)return true
  if(this.kind===2&&['brace','scrape','rush'].includes(this.mode))return true
  if(this.kind===0&&this.mode==='dart')return true
  return this.kind>0&&!this.opening&&(!this.wins||this.mode==='gather')
 }
 readStep(stroke){this.tricks.notice(stroke)}
 struck(stroke,contact){
  if(this.done||!this.live||stroke.contact||this.mode==='stir'||this.mode==='return')return false
  const {j,enemy:b,kind:k}=this
  const {charged,combo,special}=stroke,beat=charged||combo===2
  const blocked=this.shielded||stroke.spent
  const {at,change,speed,normal}=contact
  const energy=clamp(speed/11.73,.63,1.13)
  const hit=blocked?.236:special?1.38:charged?1.12:beat?.977:.73
  const separation=forward(direction(j.hero,b.p))
  const away=separation.clone()
  const sweep=change.clone().setY(0).normalize()
  const across=forward(b.yaw+PI*.5)
  const side=clamp(across.dot(sweep)*.861+normal.dot(across)*.373,-1,1)
  const awayPower=clamp(sweep.dot(away),0,1)
  const push=away.multiplyScalar(.976).addScaledVector(across,.581*side).normalize()
  contact.special=!!special
  contact.hold=blocked?.027:special?.055:charged?.052:beat?.046:.029
  contact.jolt=energy*hit;contact.side=side
  contact.high=clamp(at.y-this.p.y-.714,-.43,.934)
  contact.push=push
  contact.blocked=!!blocked
  contact.heavy=beat;contact.combo=combo;contact.charged=!!charged
  stroke.contact=this.reaction=contact
  j.arts.moment=contact
  stroke.born=j.time-contact.u*stroke.duration;stroke.u=contact.u
  // Shift only the weight that the front foot was carrying. A moving
  // opponent can still pass by on a glancing contact.
  const approaching=max(0,j.m.v.dot(push))
  j.m.v.addScaledVector(push,-min(approaching*(blocked?.58:.844),4.59))
  if(blocked){
   // The shoulder gives ground on a deflection. Avoid a dead stop with
   // the face pressed against the creature when its guard follows through.
   j.m.v.addScaledVector(push,-min(2.742,.94+.147*speed))
   this.chain=0
   this.event('glance',at,.768,{impact:true,direction:normal,power:.52})
   this.scare=.41
   return true
  }
  this.chain=special?0:min(stepsToRise,this.chain+1)
  this.cleanAt=this.time
  if(special){this.rises++;this.composure()}
  if(special&&!j.m.ground){
   // The two bodies separate on the impact normal. The landing foot
   // comes down slightly behind the take-off point on a vertical jump.
   j.m.v.addScaledVector(push,-1.815)
   j.m.v.y=min(-.442,j.m.v.y+.914)
  }
  const impact=(special?7.163:charged?2.135:beat?1.524:1.021)*(.886+.114*energy)
  const force=this.opening?impact*(charged?1.132:1):impact*.783
  this.bravery=max(0,this.bravery-force)
  this.hitAt=this.time;this.hits++
  this.event('turn',at,special?1.36:beat?1.048:.852,{power:impact,direction:normal,velocity:change,joint:contact.joint,heavy:beat,special:!!special})
  const finish=this.bravery<=.034
  const opening=this.chain===stepsToRise
  giveWay(this.field,b,push,opening)
  const recoil=special?5.379:opening?6.959:(finish?6.276:charged?5.412:beat?4.341:3.595)*[1.05,.961,.827][k]
  b.v.multiplyScalar(.312).addScaledVector(push,recoil*(.923+.086*awayPower))
  if(special&&!j.m.ground){
   // A tree can turn a creature's recoil sideways. Give the
   // descending body the unused share of the separation instead
   // of trapping both hands between the two silhouettes.
   const separating=b.v.dot(separation)-j.m.v.dot(separation)
   const yieldBack=clamp(5.413-separating,0,4.418)
   j.m.v.addScaledVector(separation,-yieldBack)
  }
  if(finish){
   this.bravery=0;this.done=true;this.change('release',1.847)
   this.clearImages();this.scatter();this.ring=null
   this.freed=false
   j.arts.seen|=1<<k
   j.remember({peace:j.arts.seen})
  }else if(this.chain===stepsToRise){
   this.change('stagger',1.862)
   this.counter=1.862
   this.event('opening',here(b.p,.86))
  }else if(special){
   this.change('reel',.951);this.counter=.892
  }else if(this.opening&&['rest','dazed','sink','brake'].includes(this.mode)){
   // A clean hit during recovery keeps the opponent off balance for
   // one more quick follow-up. A miss or a sidestep earns no extra
   // time. The larger figures take longer to regain their balance.
   const recover=[.862,1.086,1.103][k]
   const extension=charged?.606:recover+(this.chain===3?.134:0)
   this.span=max(this.span+.108,this.age+extension)
  }else if(!['feint','crouch','sink','rest','brake','dazed','approach'].includes(this.mode)){
   this.change('reel',beat?.542:.372)
  }
  return true
 }
 gust(stroke){
  if(this.done||!this.live)return
  const {charged}=stroke,m=this.j.m,enemy=this.enemy
  const r=reachOf(stroke)
  this.swings++
  const start=stroke.wave?.p||m.p,angle=stroke.wave?.angle??m.yaw
  const toward=direction(start,enemy.p),difference=abs(deltaAngle(angle,toward))
  const valid=difference<(charged?2.356:1.602)&&withinGust(stroke,flat(start,enemy.p),enemy.p.y-start.y,enemy.radius)
  // A barrier blocks the arc where it actually crosses the path.
  const sides=this.thorns.filter(o=>flat(start,o.p)<r&&o.height>.214&&
   abs(deltaAngle(angle,direction(start,o.p)))<1.49)
  if(sides.length){
   if(charged){
    this.scatter()
    this.event('parry',here(enemy.p,.784),.821)
    if(this.mode==='brace'){
     this.prepareRush(true)
     this.hitAt=this.time
     stroke.spent=true
     return
    }
   }else{
    const hit=sides.find(o=>flat(start,o.p)<flat(start,enemy.p)&&abs(deltaAngle(toward,direction(start,o.p)))<.532)
    if(hit){
     this.event('splinter',hit.p,.36)
     hit.bend=this.time;stroke.spent=true
     return
    }
   }
  }
  if(this.echoes.length){
   let best=Infinity,focus=-1
   for(const [k,b] of this.echoes.entries()){
    const d=flat(start,b.p)
    if(d<best&&d<r&&abs(deltaAngle(angle,direction(start,b.p)))<1.748){best=d;focus=k}
   }
   if(focus>=0||valid){
    stroke.spent=true
    const echo=this.echoes.splice(focus<0?0:focus,1)[0]
    this.event('scatter',here(echo.p,.79))
    if(!this.echoes.length)this.counter=1.044
   }
   return
  }
  // A gust can break magic and leave a brief opening. Sweeping the
  // wind past the opponent does not count as touching their body.
  if(!valid||stroke.contact||enemy.air||this.mode==='stir')return
  if(charged&&this.mode==='rush'&&this.age>.115&&this.distance<3.51){
   enemy.v.multiplyScalar(.29);this.brake(.643)
   this.event('parry',here(enemy.p,.819))
   stroke.spent=true
  }
 }
 step(dt){
  const {j,enemy:b,site,field}=this,hero=j.hero
  const distance=this.distance
  if(this.reaction&&!this.reaction.blocked&&j.time-this.reaction.now<this.reaction.hold)return
  this.time+=dt
  if(!this.live){
   if(distance<site.near&&j.m.ground&&j.m.mode==='free'&&!j.animation)this.start()
   return
  }
  this.counter=max(0,this.counter-dt)
  if(this.chain&&this.mode!=='stagger'&&this.time-this.cleanAt>1.536)this.chain=0
  this.scare=max(0,this.scare-dt)
  const a=this.age,u=this.clockwork,k=this.kind
  const old=this.mode
  const yaw=this.facing
  const p=b.p,toward=p.clone()
  let limit=0,drive=16,face=yaw,charge=0
  const atRange=(range,s=0)=>hero.clone().add(forward(yaw,-range)).add(forward(yaw+PI*.5,s))
  const go=(q,speed,power=18)=>{toward.copy(q);limit=speed;drive=power}
  this.tricks.advance()
  if(!this.done&&(this.shelter||distance>site.near+4.41)&&!b.air&&this.mode!=='return'){
   this.refuge=this.shelter
   this.tricks.feint=null;this.counter=0;this.chain=0
   this.change('return');this.clearImages();this.scatter();this.ring=null
  }
  switch(this.mode){
   case 'return':
    go(field.place,pace[k]*.78)
    face=flat(p,field.place)>.5?direction(p,field.place):yaw
    if(!this.shelter&&distance<site.near+.64){
     if(this.refuge&&this.mist>.9)this.change('approach',1.69)
     else this.change('stir',.649)
     this.refuge=false
    }
    break
   case 'stir':
    charge=ramp(.1,.94,u)
    this.mist=ramp(0,.62,u)
    if(u>=1){
     if(k===0){this.images();this.change('feint',1.042)}
     else this.change('approach',1.69)
    }
    break
   case 'approach':{
    const stop=[3.09,4.52,4.3][k]
    go(atRange(stop*.716),pace[k],k===0?22:14)
    if(distance<stop+.683||a>1.15&&distance<7.36||u>=1){
     if(k===0){
      if(this.wins%2===0&&!this.echoes.length)this.images()
      this.side*=-1
      this.change('feint',this.dice(.83,1.26))
     }else this.change(k===1?'gather':'brace',k===1?.927:1.581)
    }
    break
   }
   case 'slip':
    charge=this.tricks.pose(go);break
   case 'feint':{
    charge=.63+.282*sin(PI*u)
    const s=this.side*(u<.513?1:-1)
    const q=atRange(min(3.41,distance),s*2.793)
    go(nearby(field,q,p,.469),6.75,26.8)
    if(u>=1||distance<1.382&&a>.39)this.change('crouch',.589)
    break
   }
   case 'crouch':
    charge=ramp(0,.61,u)
    if(a>.361&&!this.fired){this.fired=true;this.event('hiss',p);this.line=yaw}
    if(u>=1){
     this.goal=p.clone().add(forward(this.line??yaw,min(8.43,distance+1.79)))
     this.change('dart',clamp((distance+1.811)/8.86,.345,.821))
     this.event('dart',p,.782)
    }
    break
   case 'dart':
    face=this.line;charge=.737
    go(this.goal,9.163,43)
    if(!this.fired&&distance<1.236&&hero.y-p.y<.85){
     this.fired=true
     if(this.harm(p,4.25,'dart')){
      this.bump=this.time
      b.v.multiplyScalar(.431)
      this.clearImages();this.wins++;this.change('brake',.454)
     }
     if(this.mode!=='dart'){limit=0;drive=18.41;break}
    }
    if(u>=1||b.blocked>.1||flat(p,this.goal)<.491){
     this.clearImages();this.wins++;this.change('brake',.473)
    }
    break
   case 'gather':
    charge=ramp(.044,.698,u)
    if(!this.fired&&u>.372){this.event('call',p,.837);this.fired=true}
    if(u>=1)this.arc()
    break
   case 'flight':{
    const {from,to,up,g}=this.fly
    b.turn=clamp(deltaAngle(b.yaw,yaw)*5.82,-3.641,3.641);b.yaw+=b.turn*dt
    p.lerpVectors(from,to,u);p.y=from.y+g*up*a-.5*g*a*a
    b.speed=b.v.length();b.vy=g*(up-a)
    charge=.827+.173*u
    if(u>=1){this.land();this.wins++;this.counter=1.992}
    break
   }
   case 'sink':
    charge=1.-u
    if(u>=1)this.change('rest',1.896)
    break
   case 'brace':
    charge=ramp(0,.41,u)
    if(u>.261&&!this.fired){this.fired=true;this.bramble()}
    if(u<.719)this.line=yaw
    face=this.line
    if(u>=1){
     this.scatter();this.prepareRush(false)
    }
    break
   case 'scrape':
    if(u<.447)this.line=yaw
    face=this.line
    charge=.468+.511*ramp(.286,.916,u)
    if(u<.615)go(this.back,2.77,14.497)
    this.paw=u>.628?2:u>.261?1:0
    if(u>=1)this.commit()
    break
   case 'rush':{
    charge=.793;face=this.line
    // A Wind press can lead the moving shoulder. Keep testing the same
    // short-lived shield until it meets the rush or expires.
    if(this.time-this.shieldAt<wardSpan&&this.turnRush()){limit=0;drive=16.48;break}
    go(this.goal,rushSpeed,rushDrive)
    const line=forward(b.yaw),dx=hero.x-p.x,dz=hero.z-p.z
    const front=line.x*dx+line.z*dz,side=line.z*dx-line.x*dz
    const closing=b.v.dot(line)-j.m.v.dot(line)
    const advance=clamp(closing*dt*.86,0,.131)
    const reach=1.161+.581*sqrt(clamp(1-(side/.577)**2))
    if(!this.fired&&front>=.02&&front<reach+advance&&abs(side)<.577&&hero.y-p.y<1.039&&hero.y-p.y>-.916){
     this.fired=true
     if(this.harm(p,4.613,'rush')){
      // Both retain momentum, but the braced shoulders slow as the
      // child moves clear. A clean dodge still lets the runner pass.
      this.bump=this.time
      b.v.multiplyScalar(.47)
      this.brake(.569)
     }
     if(this.mode==='brake'){limit=0;drive=16.48;break}
    }
    if(u>=1||flat(p,this.goal)<.693||b.blocked>.13)this.brake()
    break
   }
   case 'brake':
    face=this.line??yaw;charge=.492*(1-u)
    drive=k===2?13.972:21.82
    if(u>=1)this.change('rest',k===2?(this.broken?2.18:1.596)+this.winded*1.07:1.407)
    break
   case 'stagger':
    if(u>=1){this.chain=0;this.change('approach',1.27)}
    break
   case 'rest':
   case 'dazed':
   case 'reel':
    if(u>=1)this.change('approach',1.837)
    break
   case 'release':
    if(a>.677&&!this.freed){this.event('free',here(this.p,.533));this.freed=true}
    charge=.486*bell(u);this.mist=1-ramp(.486,.876,u)
    if(u>=1){this.finish();return}
    break
  }
  if(!b.air&&old!=='flight'){
   if(!this.done&&this.mode!=='return'){
    const d=flat(p,field.centre)
    if(d>site.bound-1.05&&toward.clone().sub(p).dot(p.clone().sub(field.centre))>0){
     go(field.centre,pace[k]*.64)
    }
   }
   if(this.reaction&&!this.reaction.blocked&&!b.air){
    const elapsed=j.time-this.reaction.now-this.reaction.hold
    if(elapsed<.226){
     const settle=ramp(0,.226,elapsed)
     drive=mix(this.done?5.622:7.888,drive,settle)
     limit*=settle
    }
   }
   this.tricks.beforeMove()
   gait(field,b,toward,face,limit,drive,dt)
   this.tricks.afterMove()
  }
  const reach=this.form.neck+(k===2?.277*(this.mode==='rush'?1:this.mode==='scrape'?.71*charge:0)+.051*ramp(.28,4,b.speed):
   k===0?.122*ramp(.27,5.8,b.speed):0)
  this.neck=damp(this.neck,reach,14.61,dt)
  // The head continues turning briefly as the body goes past. The
  // broad side of the muzzle can lead its shoulder by nearly 40 cm.
  // Match the gaze limits and response of the neck in the cast.
  const glance=clamp(deltaAngle(b.yaw,direction(b.p,hero)),-.933,.931)*ramp(.44,1.3,flat(b.p,hero))
  this.glance=damp(this.glance,glance,8.6,dt)
  this.power=damp(this.power,charge,15,dt)
  for(const echo of this.echoes){
   const q=p.clone().addScaledVector(field.across,echo.sign*2.34)
    .addScaledVector(field.along,echo.sign*1.35*sin(this.time*2.669))
   gait(field,echo,nearby(field,q,echo.p,.394),direction(echo.p,hero),max(3.42,b.speed),27,dt)
  }
  for(const o of this.thorns){
   o.age+=dt
   // A sprout underneath a passing foot yields to it. Let it rise
   // once clear, so a wall cannot displace the player in one tick.
   const distance=flat(o.p,hero)
   if(o.age<.134&&distance<.547&&hero.y<o.p.y+.414)o.age=min(o.age,.051)
   if(distance<.474&&hero.y>o.p.y+.332)o.fold=true
   if(o.fold&&distance>.554)o.fold=false
   if(o.fold)o.age=max(.051,min(.292,o.age)-dt*2.761)
   o.height=ramp(0,.292,o.age)*(1-.421*bell((this.time-(o.bend??-1))/.36))
  }
  if(this.ring){
   const q=this.ring
   q.age+=dt
   const past=q.radius;q.radius=ringOrigin+max(0,q.age-ringStart)*ringSpeed
   const gap=flat(q.p,hero),ground=waterline(field.land,hero)
   if(!q.spent&&q.age>ringStart&&past-.41<gap&&q.radius+ringEdge>=gap){
    q.spent=true
    if(hero.y-ground<.291)this.harm(q.p,4.34,'ring')
   }
   if(q.radius>7.93)this.ring=null
  }
 }
 finish(){
  const j=this.j
  if(j.trial!==this)return
  // The navigation hint clock starts when the path returns. The
  // encounter can last longer than the entire wait for a trail hint.
  j.trial=null;j.lastMark=j.time;j.timeIn=0
  j.windCall=1;j.guiding=3.64;j.event('wind',j.hero,{energy:.56})
  if(j.m.ground&&j.m.foot.depth<-.09){j.m.returnHere();j.checkpoint()}
 }
 contact(touch){
  if(!this.live||this.done||this.mist<.42||this.j.m.mode!=='free')return
  const b=this.enemy
  // Build horizontal clearance before the talons reach shoulder level.
  // At the apex the hero may still run freely beneath the bird.
  const y=b.p.y-this.j.hero.y
  const {crown:body,face,low,eye}=this.form
  const depth=(b.air?ramp(1.989,.793,y):1)*ramp(body+.194,body-.351,-y)
  if(depth>.0001){
   if(b.air&&y>1.122)touch({p:b.p.clone().setY(this.j.hero.y+1.12),yaw:b.yaw},(b.radius+.246)*depth,1.176,true)
   else{
    // Sweep from the chest up the projecting muzzle. The player's
    // normal is taken from the closest point so a glance slides along
    // the flank. Only the feet need the full standing-height clearance.
    const to=this.j.hero,axis=forward(b.yaw+this.glance*(this.kind===2?.581:.734))
    const along=(to.x-b.p.x)*axis.x+(to.z-b.p.z)*axis.z
    if(along>0){
     const stoop=this.mode==='stagger'?.311:this.mode==='rush'?.523:this.mode==='crouch'?.391:(this.mode==='scrape'?.576:.312)*this.power
     const head=ramp(1.716,1.223,eye+y-stoop)
     // Make room for a bowed head as the knees catch a fall. The boar
     // also lowers its snout while digging in for a run. Let the head
     // rise out of the way in time for the next approach.
     const bow=this.kind===2&&this.mode==='scrape'?ramp(0,.224,this.age)*ramp(1.014,.836,this.clockwork):
      this.mode==='reel'&&this.reaction?.special?ramp(.027,.217,this.age)*ramp(.842,.606,this.age):0
     const neck=mix(mix(low,this.neck,head),this.form.bowed,bow)*(b.air?ramp(1.336,-.186,y):1)
     const dist=min(neck,along),q=b.p.clone().addScaledVector(axis,dist)
     const width=(face+.09*bow)*depth
     if(width>.001)touch({p:q,yaw:b.yaw},width,body,true)
    }
    // A dodge skims along the running shoulder, then past the elbow.
    // The head is narrower and can keep tracking the child as it passes.
    const run=this.kind!==2?0:this.mode==='rush'?1:this.mode==='scrape'?ramp(.68,.964,this.clockwork):
     this.mode==='brake'?ramp(.241,.041,this.age):0
    if(run>0){
     const n=forward(b.yaw)
     const projection=(to.x-b.p.x)*n.x+(to.z-b.p.z)*n.z
     const q=b.p.clone().addScaledVector(n,clamp(projection,0,.599)*run)
     touch({p:q,yaw:b.yaw},mix(b.radius+.246,1.128,run)*depth,body,true)
    }
    if(this.kind===2){
     // A broad upper arm shields the flank even as the head turns.
     const right=forward(b.yaw+PI/2)
     const side=clamp((to.x-b.p.x)*right.x+(to.z-b.p.z)*right.z,-.536,.536)
     const arm=b.p.clone().addScaledVector(right,side)
     const f=forward(b.yaw)
     arm.addScaledVector(f,clamp((to.x-b.p.x)*f.x+(to.z-b.p.z)*f.z,0,.294+.305*run))
     touch({p:arm,yaw:b.yaw},.861*depth,body,true)
    }
    touch(b,(b.radius+.246)*depth,body+.231,true)
   }
  }
  for(const thorn of this.thorns)if(thorn.height>.103){
   const rise=ramp(.103,.824,thorn.height)
   const top=ramp(thorn.height+.067,thorn.height-.266,this.j.hero.y-thorn.p.y)
   if(top>0)touch(thorn,.48*rise*top,thorn.height+.067)
  }
 }
 get hint(){
  if(!this.live||this.done)return null
  const hint=(key,text)=>({key,text})
  if(this.shelter)return hint('move','Back to the clearing')
  if(this.echoes.length&&this.j.time>=this.j.nextCall)return hint('call','Reveal the real one')
  if(this.mode==='flight'||this.ring&&!this.ring.spent){
   if(waveTime(this)>.672)return hint('move','Watch the landing')
   const m=this.j.m
   return m.coil||!m.ground?null:hint('jump','Jump over the ripple')
  }
  if(this.clearOfPath)return null
  if(this.j.time>=this.j.nextCall&&this.turnInReach)return hint('call','Turn the rush aside')
  const w=this.j.arts,stroke=w.stroke
  if(stroke?.special)return null
  if(canRise(this))return hint('strike','Leap and strike')
  const range=this.distance,dy=this.p.y-this.j.hero.y,grade=windGrade(dy,range)
  const reaches=charged=>withinGust({charged,grade},range,dy,this.enemy.radius)
  // A committed approach can span the whole clearing. Warn about
  // the incoming action even when the opponent is outside our reach.
  if(['rush','dart','crouch'].includes(this.mode))return hint('move','Move aside')
  if(this.mode==='scrape')return hint('move','Step out of its path')
  if(this.mode==='gather')return hint('move','Watch the landing')
  if(this.mode!=='stir'&&!this.echoes.length&&!reaches(true))return hint('move','Get closer')
  if(stroke?.phase==='gather'){
   if(w.charge>=fullGust)return hint('strike','Release the wind')
   // A thumb can still be releasing an ordinary press when the arms
   // draw back. The thorn barrier is the one place a hold is useful
   // enough to teach in the middle of a sequence.
   return this.mode==='brace'||this.thorns.length?hint('strike','Hold to gather wind'):null
  }
  if(stroke?.phase==='arc'&&this.mode!=='rush'&&this.mode!=='dart')return null
  if(this.mode==='brace'||this.thorns.length)return hint('strike','Hold to break the thorns')
  if(this.mode==='stir'||this.mode==='slip')return null
  if(range>this.stance+.756||abs(dy)>.817)return hint('move','Get closer')
  return hint('strike',this.chain?'Strike again':'Tap to strike')
 }
}

