import {runHome} from './escort.js'
import {toss,caught,seated,clear} from './mango.js'
import {Honey} from './honey.js'
import {Friendship} from './friendship.js'
import {liftable} from './second-step.js'
import {V,PI,UP,forward,direction,flat,clamp,sin,min,max,sqrt,abs,hypot,atan2,turn,smooth,damp,deltaAngle,bell,ramp,mix,ease,projectXZ} from '../math.js'
import {soundscape} from './soundscape.js'
import {terrain,bed,offset} from './land.js'
import {Motor} from './motor.js'
import {acts,names} from './story.js'
import {trunkAt} from './bark.js'
import {catchTree} from './climb.js'
import {pannierAngle} from '../scale.js'
import {pluckingStep} from './locomotion.js'
import {Trial,meetingAt,sealedBetween} from './trials.js'
import {WindArt} from './wind-art.js'
import {Dialogue} from './dialogue.js'
import {Listen} from './listen.js'
import {FireflyVisit} from './firefly.js'

const lateReach=2.032

// The hands, basket and surprise use one clock. Ease back to full speed
// before Jambu leaves the branch so the chase retains its original gravity.
function theftBeat(seconds){
 const reach=2.05,easeOut=.41,rate=.38
 const t=clamp(seconds-reach,0,easeOut)
 return rate*(min(seconds,reach)+t)+(1-rate)*t*t/(2*easeOut)+max(0,seconds-reach-easeOut)
}

export const music={
 home:'welcome',tag:'race',return:'hearth',breeze:'wind',ford:'river',gates:'river',rapids:'stones',
 gorge:'ravine',storm:'flood',safe:'carry',dusk:'moon',roots:'roots',lanterns:'canopy',
 hollow:'throat',skywalk:'high',sunrise:'morning'
}
// On a short hop the downward speed alone does not say how close
// the foot is to the floor. Estimate time to contact on a sloping path.
function setDownIn(actor,h,g,dt){
 const rise=actor.floorY==null?0:clamp((h-actor.floorY)/dt,-3.3,3.8)
 actor.floorY=h
 const speed=actor.vy-rise
 const time=(speed+sqrt(speed*speed+2*g*max(0,actor.p.y-h)))/g
 actor.landing=actor.air?ramp(.206,.012,time):0
}
const liftText='Hold jump in the rising leaves'
const fruitText='Pick the mango'
const relayGap=5.28
function runnerGround(land,p){
 return land.ground(p.x,p.z,max(terrain(p.x,p.z)+.55,p.y+.59),.041)
}
function samplePath(list){
 const end=[0]
 for(let i=1;i<list.length;i++)end.push(end[i-1]+list[i-1].distanceTo(list[i]))
 const total=end.at(-1)
 function point(s){
  let i=1
  while(i<end.length-1&&end[i]<s)i++
  const r=clamp((s-end[i-1])/(end[i]-end[i-1]||1))
  const a=list[i-1],b=list[i]
  return a.clone().lerp(b,r)
 }
 // Fillet the marked bends without moving either end of the run. The
 // first derivative at both joins is identical to the incoming stride.
 const corners=[]
 for(let i=1;i<end.length-1;i++){
  const arc=min(1.896,.443*(end[i]-end[i-1]),.443*(end[i+1]-end[i]))
  if(arc<.022)continue
  const s=end[i]
  corners.push({lo:s-arc,hi:s+arc,a:point(s-arc),b:list[i],c:point(s+arc)})
 }
 function run(s){
  for(const {lo,hi,a,b,c} of corners){
   if(s<lo)break
   if(s>hi)continue
   const u=(s-lo)/(hi-lo),t=1-u
   return a.clone().multiplyScalar(t*t).addScaledVector(b,2*t*u).addScaledVector(c,u*u)
  }
  return point(s)
 }
 function closest(p){
  let s=0,d2=Infinity
  for(let i=1;i<list.length;i++){
   const a=list[i-1],b=list[i],t=projectXZ(p,a,b)
   const dx=mix(a.x,b.x,t)-p.x,dz=mix(a.z,b.z,t)-p.z
   const gap=dx*dx+dz*dz
   if(gap<d2){s=mix(end[i-1],end[i],t);d2=gap}
  }
  return {s,d2}
 }
 return {total,point,run,closest}
}
function actionPoint(w){
 return w.fruit?.p||w.fig?.p||offset(w.p,0,.68,0)
}
export class Journey {
 constructor(land,send=()=>{}){
  this.land=land
  this.send=send
  this.m=new Motor(land,(kind,p,data)=>this.event(kind,p,data))
  this.m.people=old=>this.personalSpace(old)
  this.lanes=land.chase.map(samplePath)
  this.shortcuts=land.chaseCuts?.map((list,i)=>{
   const lane=this.lanes[i]
   return {route:samplePath(list),a:lane.closest(list[0]).s,b:lane.closest(list.at(-1)).s}
  })||[]
  this.course=samplePath(land.chase.flatMap((lane,i)=>lane.slice(i?1:0)))
  this.bounds=[0]
  for(const path of this.lanes)this.bounds.push(this.bounds.at(-1)+path.total)
  this.ready=false
  this.init()
 }
 init(save=null){
  const l=this.land
  this.m.clock=0;for(const o of this.land.swings)o.after=null
  this.time=0;this.total=save?.total||0;this.idx=save?.idx||0
  this.mode='play';this.stars=new Set(save?.stars||[])
  this.keepsake=this.stars.has(save?.keepsake)?save.keepsake:null
  this.dialogue=new Dialogue(this)
  this.lesson=null;this.unheard=!!save?.listen
  this.windSeed=save?.windSeed??this.seed??6173
  this.arts=new WindArt(this,save?.peace??0);this.trial=null
  this.lastMark=0;this.timeIn=0;this.timePart=0;this.animation=null;this.news=null;this.marker=null
  this.lock=0;this.offer=null;this.look=null;this.tail=0;this.guiding=0;this.nextCall=-1;this.callTime=-10;this.ray=-100;this.prayerAt=-100;this.hitAt=-9;this.firstName=true
  this.arrival=null;this.leaving=save?9:0;this.farewell=save?2.16:0;this.intro=save?9:0;this.memories=null;this.windCall=0;this.note=null;this.warmth=0;this.race=null
  this.basketReturn=0;this.baby={p:l.fawn.clone(),yaw:1.75,home:1.57};this.toDoe=-10;this.rejoined=false
  this.companion={p:l.kesari.clone(),yaw:2.55,speed:0,run:null,vy:0,air:false,skip:0}
  this.mother={p:l.ma.clone(),yaw:1.75,speed:0}
  this.troop=l.perches.map(q=>({p:q.clone(),yaw:0,speed:0,tag:0,air:false,look:0,vy:0,impact:0,skip:0}))
  this.canopy=new Friendship(this,save);this.honey=new Honey(this);this.firefly=new FireflyVisit(this)
  this.picked=new Set(l.route.slice(0,this.idx).filter(w=>w.fruit).map(w=>w.fruit.id))
  this.gathered=new Set(l.route.slice(0,this.idx).filter(w=>w.fig).map(w=>w.fig.id))
  this.lane=this.current?.lane??0
  this.carry=this.current.part==='safe'?'fawn':this.current.part==='return'?'basket':''
  this.audible=null;this.rain=0;this.storm=0;this.water=0;this.night=0;this.dawn=0;this.crest=0;this.sunup=0;this.twilight=0
  this.clouds=0;this.flash=0;this.delay=0;this.chimes=0
  this.m.jumps=0;this.m.falls=0;this.m.grabs=0
  l.rise=0;l.advance(0,0,0)
  const arrival=save?.p?V(...save.p):V(),heading=save?.yaw??(PI-.43)
  const support=save?.room<0?l.boughs[-save.room-1]:l.rooms[save?.room]
  this.m.reset(arrival,heading,support)
  if(save&&this.current.part==='return'&&this.current.kind!=='greet'){
   this.companion.p.copy(this.m.p).add(V(1,0,1));this.companion.p.y=terrain(this.companion.p.x,this.companion.p.z)
  }else if(save&&this.current.part==='breeze'){
   this.companion.p.copy(l.courtyard)
  }
  this.world(0,true)
  this.land.advance(0,0,this.rain)
  if(save)this.m.reset(arrival,heading,support||this.m.foot.room)
  this.enter(null,save)
  // The listening lesson is reconstructed by enter(). Capture that state
  // so a second return to the same resting place still includes it.
  this.lastCheckpoint=save?{...save,...this.snapshot()}:this.snapshot()
  this.ready=true
 }
 get openingTurn(){return ramp(0,2.57,this.leaving)}
 get directing(){
  return this.openingTurn<1||this.mode==='leap'||this.animation?.stay||
   this.quietReunion||this.race?.swipe&&this.timeIn<1.17||
   this.listening?.at!=null||this.dialogue.directing||!!this.honey.offering||!!this.canopy.hiding.scene
 }
 get quietReunion(){
  return this.part==='dusk'&&this.time-this.toDoe<3.86&&flat(this.hero,this.land.doe)<2.78&&this.m.speed<1.55
 }
 get listening(){return this.lesson&&!this.lesson.done?this.lesson:null}
 get current(){return this.land.route[this.idx]}
 get next(){return this.land.route[this.idx+1]}
 get part(){return this.current.part}
 get hero(){return this.m.p}
 get goal(){return this.canopy.active?this.canopy.goal:this.trial?.p||(this.current.kind==='tag'&&this.race?this.troop[this.lane].p:this.current.p)}
 get via(){return this.canopy.via||this.race?.bend||(this.m.magnet?.windKick||this.m.airStep&&this.m.takeoff&&!this.m.ground?null:this.current.via?.[this.bend]||null)}
 get guide(){return this.trial?.shelter?this.trial.field.centre:this.via||this.goal}
 get focus(){
  const m=this.m,w=this.current
  if(this.canopy.active)return this.canopy.aim||offset(this.guide,0,.643,0)
  if(this.trial?.shelter)return offset(this.guide,0,.51,0)
  if(this.trial&&m.mode==='free')return offset(this.goal,0,1.037,0)
  if(m.mode==='tree')return m.attach.bough?.p||offset(m.p,0,1.31,0)
  if(m.mode==='root')return offset(m.attach.o.end,0,.86,0)
  if(m.mode==='swing')return offset(m.attach.o.land,0,.8,0)
  if(m.mode==='lift')return offset(m.attach.o.end,0,.86,0)
  if(this.via)return offset(this.via,0,.68,0)
  if(w.kind==='tag'||w.kind==='give'||w.kind==='release')return offset(this.goal,0,.91,0)
  if(w.kind==='climb')return offset(w.p,0,1.02,0)
  return actionPoint(w)
 }
 get score(){
  if(this.mode==='end')return 'silence'
  if(this.mode==='leap')return 'leap'
  if(this.part==='home'&&this.idx>2)return 'orchard'
  if(this.part==='lanterns'&&this.idx>=this.land.parting.id){
   return this.canopy.saved||this.canopy.met>=0?'reunited':'stranded'
  }
  if(this.part==='sunrise'&&this.timePart<1.12)return 'silence'
  return music[this.part]
 }
 get traces(){
  const w=this.current
  return {i:w.id,part:w.part,act:w.act,name:w.name,kind:w.kind,age:this.timeIn,chapterTime:this.total,
   p:this.hero.toArray(),v:this.m.v.toArray(),yaw:this.m.yaw,safe:this.m.safe.toArray(),state:this.mode,motion:this.m.mode,ground:this.m.ground,
   target:this.goal.toArray(),guide:this.guide.toArray(),aim:this.focus.toArray(),bend:this.bend,mat:this.m.foot.mat,on:this.m.foot.room?.id,
   jumps:this.m.jumps,grabs:this.m.grabs,misses:this.m.falls,stars:[...this.stars],picked:this.picked.size,gathered:this.gathered.size,carry:this.carry,
   tree:this.m.mode==='tree'?this.m.attach.o.id:null,fork:this.m.attach?.bough?.o?.id,
   sw:this.m.attach?.angle,root:this.m.attach?.u,race:this.race?.progress,tip:this.prompt,score:this.score,wind:this.windCall,
   canopy:this.canopy.traces,listen:this.listening?.trace,trial:this.trial?.traces,arts:this.arts.state,day:[this.rain,this.storm,this.water,this.night,this.twilight,this.dawn]}
 }
 snapshot(){
  const relay=this.current.kind==='tag'&&this.lane>0?this.race?.progress:undefined
  return {version:1,relay,keepsake:this.keepsake,pilu:this.canopy.saved,friends:this.canopy.discovered,listen:!!this.listening,windSeed:this.windSeed,peace:this.arts.seen,total:Math.round(this.total),idx:this.idx,stars:[...this.stars],p:this.m.safe.toArray(),room:this.m.safety?.id,yaw:this.m.yaw}
 }
 checkpoint(){
  this.lastCheckpoint=this.snapshot()
  this.send('save',null,this.lastCheckpoint)
 }
 remember(progress){
  // A discovery can happen in the air or over deep water. Carry only
  // its progress back to the last safe place, including the saved room.
  if(!this.lastCheckpoint)return
  this.lastCheckpoint={...this.lastCheckpoint,...progress}
  this.send('save',null,this.lastCheckpoint)
 }
 event(kind,p=this.hero,data={}){
  if(kind==='airStep')this.dialogue.cue('flight',.19,{part:'home'})
  if(kind==='grip'){this.send(kind,p.clone(),data);return}
  if(kind==='land'&&data.fromTail&&this.current.root){
   const end=this.current.root.end
   if(flat(p,end)<1.86&&abs(p.y-end.y)<.46)this.nextMark()
  }
  if(kind==='top'||kind==='alight'||kind==='loose'){
   // A free-climb fork is independent of the story. Only a specific
   // course obstacle can satisfy its corresponding objective.
   const expected=kind==='top'?this.current.root:kind==='alight'?this.current.wind:this.current.vine
   if(expected&&data.o===expected)this.nextMark()
  }
  if((kind==='splash'||kind==='wind')&&data.reason){
   this.guiding=3.5;this.windCall=1
   const gap=this.current.fromVine
   if(data.reason&&gap&&this.idx>0&&flat(this.m.safe,gap.take)<flat(this.m.safe,gap.land)){
    this.nextMark(this.idx-1)
   }
  }
  if(kind==='land'&&this.m.mode==='free'&&this.current.kind==='land'&&this.current.fromVine)this.windCall=1
  this.send(kind,p?.clone(),data)
 }
 nextMark(to=this.idx+1){
  const prev=this.current
  if(to>=this.land.route.length)return
  to=sealedBetween(this.idx,to,this.arts.seen)
  this.idx=to
  this.m.highReturn=null
  this.lastMark=this.time;this.timeIn=0;this.lock=max(.072,this.lock)
  this.enter(prev)
  this.send('mark',this.hero.clone(),{prev,current:this.current})
 }
 resumeRelay(saved){
  const lane=this.lane,normal=this.bounds[lane]+3.7
  if(!lane)return normal
  const last=this.lanes[lane-1],start=this.bounds[lane-1]
  if(Number.isFinite(saved)&&saved>=start&&saved<=this.bounds[lane+1]&&flat(this.course.run(saved),this.hero)<17)return saved
  // Older saves only identify the runner. An early tag can be well
  // before the bend, so reconstruct the throw from the child's footing.
  return min(normal,start+last.closest(this.hero).s+relayGap)
 }
 enter(prev,save){
  const resume=!!save
  const l=this.land,w=this.current,changed=prev?.part!==w.part
  this.bend=0
  // The resting place just beyond the luminous fruit precedes the
  // optional second leap. Returning there restores its one fresh charge.
  const before=resume&&w.save?l.route[w.id-1]:prev
  this.m.airStep=before?.fruit?.golden?{from:before.p,to:w.p,since:this.m.clock,fruit:before.fruit}:null
  const place=meetingAt(w.id)
  this.trial=place&&!(this.arts.seen&(1<<place.kind))?new Trial(this,place,this.windSeed):null
  if(changed){
   this.timePart=0
   // A saved sunrise begins on the first ledge, before the call to Ma.
   if(!resume||w.part==='sunrise'&&w.save)this.dialogue.start(w.part)
   if(!prev&&!resume&&w.part==='home')this.farewell=this.dialogue.until-this.time+1.12
   if(w.part==='breeze'&&(prev?.kind==='give'||this.unheard)){
    if(resume)this.dialogue.start(w.part)
    this.lesson=new Listen(this)
    this.unheard=false
   }else this.lesson=null
   if(!resume&&w.part==='storm')this.event('rain',offset(l.doe,0,2,2))
   if(!resume&&w.part==='sunrise')this.event('dawn')
   if(!resume&&w.part==='dusk'){this.event('friends');this.guiding=4.2}
   this.marker={name:acts[w.act],act:w.act,when:this.time+(!prev&&!resume?this.farewell+1.37:.28),show:!prev||prev.act!==w.act}
  }
  if(w.kind==='tag'){
   this.lane=w.lane
   const where=this.troop[this.lane]
   const progress=resume?this.resumeRelay(save.relay):this.race?min(this.course.total,this.race.progress+relayGap):this.bounds[this.lane]
   this.race={path:this.course,progress,speed:this.lane||resume?0:5.7,wait:!this.lane&&!resume?1.175:.477,at:this.time,taunt:0}
   const p=resume&&w.lane?this.course.run(progress):this.course.point(progress)
   if(this.lane===0&&!resume){
    const from=this.hero
    const base=this.m.yaw
    const aim=clamp(deltaAngle(-1.75,base),-.93,.56)-1.75
    const swipe=from.clone().add(forward(aim+pannierAngle,.415))
    swipe.y=l.ground(swipe.x,swipe.z,from.y+.62,.14)
    if(abs(swipe.y-from.y)>.36)swipe.y=from.y+.041
    this.race.axis=forward(aim+pannierAngle)
    this.race.still=aim
    this.race.swipe=swipe
    this.race.depart=this.troop.map(h=>h.p.clone())
   }else if(!prev||resume){
    // The path interpolates between hills. Restore the receiver on the
    // same physical bank as the live handoff, before the first stride.
    where.p.copy(p)
    where.p.y=where.floorY=runnerGround(l,p)
   }
   else this.race.from=where.p.clone()
   this.event('friends',where.p)
  }
  if(prev&&prev.kind==='greet'){
   this.carry='basket';this.dialogue.cue('race',.79,{after:.81})
  }
  if((w.part==='dusk'||w.act>1)&&!this.rejoined){
   this.rejoined=true
   this.baby.p.copy(bed(l.doe.x+.698,l.doe.z+.219))
   this.baby.yaw=-.54;this.baby.home=1.27
  }
  if(w.kind==='greet'){
   this.carry='basket'
   this.lane=2
   this.race=null
   if(resume){
    // A ridge checkpoint starts after Tindu has returned the basket.
    this.troop.forEach((v,i)=>{v.p.copy(this.course.point(this.course.total-5-i*3));v.yaw=direction(v.p,this.hero)})
   }
  }
  this.canopy.enter(prev,resume)
  if(!resume&&prev&&w.save&&this.m.ground){
   if(this.m.foot.depth<.03)this.m.returnHere()
   this.checkpoint()
  }
  this.send('music',null,{name:this.score})
 }
 world(dt,instant=false){
  const w=this.current,l=this.land,m=this.m
  const by=(v,to,rate=1)=>instant?to:damp(v,to,rate,dt)
  const turning=w.part==='storm',carry=w.part==='safe',dusk=w.part==='dusk'
  const duskGoal=w.act===2?1:dusk?ramp(218,291,m.p.x):0
  const red=turning||carry,rain=turning?.94:carry?mix(1,.27,ramp(73,83,w.id)):0
  this.twilight=by(this.twilight,w.act===2?1:dusk?.33+.67*duskGoal:carry?.15:0,.51)
  this.night=by(this.night,w.act===2?.99:dusk?duskGoal*.87:0,.63)
  this.rain=by(this.rain,rain,.67)
  this.storm=by(this.storm,red?.94:w.part==='gorge'?.22+.34*ramp(55,61,w.id):dusk?.13:0,.53)
  this.water=by(this.water,red?ramp(60,70,w.id)*.71+ramp(71,76,w.id)*.29:w.part==='dusk'?.67:.04,.21)
  this.clouds=ramp(57,106,m.p.y)
  const crown=w.part==='sunrise'
  const firstLight=w.part==='skywalk'?ramp(117,125.9,m.p.y):0
  // Both the child's pace and the sky can advance first light. Only a
  // chapter restart should turn the sunrise back.
  const crest=this.crest=crown?max(this.crest,ramp(335.3,359.4,m.p.x),ramp(.17,7.43,this.timePart)):0
  this.dawn=crown?.181+.819*crest:firstLight*.181
  this.sunup=crown?.153+.847*ramp(.08,.98,crest):firstLight*.153
  if(this.mode==='leap'){
   const flight=ramp(0,1.91,this.time-this.endAt)
   this.dawn=mix(this.dawn,1,flight);this.sunup=mix(this.sunup,1,flight)
  }
  this.flash=ramp(0,.098,this.delay)*ramp(.58,.12,this.delay)*.48
  this.delay+=dt
  if(this.storm>.63&&this.rain>.7&&this.delay>16.5){this.delay=0;this.event('rain',offset(m.p,4,0,7))}
  l.rise=this.water;l.pulse=this.windCall
  this.warmth=by(this.warmth,(w.part==='return'||w.part==='breeze')?.47:0,.56)
  m.wind=w.act>0||w.part==='breeze'
 }
 ambiance(){return soundscape(this)}
 animate(gesture,secs,where,extra={}){
  this.animation={gesture,when:this.time,duration:secs,p:where.clone(),...extra}
 }
 perform(input){
  const a=this.animation;if(!a)return
  const k=clamp((this.time-a.when)/a.duration),p=this.hero
  const m=this.m
  const together=a.item?.kind==='release'
  const shelter=a.item?.kind==='pickUp'||together||a.item?.kind==='greet'
  if(a.item?.fruit){
   const f=a.item.fruit,elapsed=this.time-a.when
   const grab=a.mark*a.duration
   const high=a.high
   const assist=f.last?1:ramp(grab+(high?.136:.213),grab+.044,elapsed)
   const gap=flat(p,a.p)
   if(assist>.001){
    const toward=gap>.078?direction(p,a.p):a.axis
    if(!high){
     const reach=a.stance.at.clone().sub(p)
     reach.y=0
     reach.multiplyScalar(11.42).addScaledVector(m.v,-.18)
     reach.y=0
     input.move.lerp(reach.clampLength(0,4.64).multiplyScalar(1/6.24),assist);input.run=true
    }else{
     input.move.multiplyScalar(1-assist)
    }
    const aim=high?m.reaching?.aim??(toward-.664):a.stance.facing
    if(gap>.14)a.axis=toward
    input.precise=true;input.face=aim;input.turnWeight=assist
    if(assist>.44){input.tap=false;input.jump=false;m.buffer=0}
   }
   if(!a.done&&k>=a.mark){
    a.done=true
    this.event('pick',a.p,{item:a.item})
   }
   // The next branch can be aimed at once the stem has parted. Keep the
   // theft at the end of the orchard until the fruit is secure.
   if(a.done&&!a.departed&&!f.last&&elapsed>grab+.04){
    a.departed=true;this.nextMark()
   }
   if(!a.caught&&elapsed>=grab+caught){
    a.caught=true
    this.event('tailCatch',p.clone().add(forward(m.yaw+2.17,.54)).addScaledVector(UP,1.02))
   }
   if(!a.seated&&elapsed>=a.drop){
    this.picked.add(f.id)
    if(this.picked.size===1)this.dialogue.cue('first',.079,{optional:true,part:'home'})
    if(this.picked.size===3)this.dialogue.cue('smell',.097,{optional:true,part:'home'})
    a.seated=true
    if(f.last)this.nextMark()
   }
   if(k>=1)this.animation=null
   return
  }
  if(a.tag!=null){
   // The last two strides actually close the distance. The children's
   // arms cannot reach across the interaction radius by themselves.
   const who=this.troop[a.tag],touch=a.tag===2
   const age=this.time-a.when
   const track=ramp(touch?1.12:.532,touch?.926:.345,age)
   if(track>.001){
    const toward=direction(p,who.p)
    const gap=flat(p,who.p),stop=touch?.834:.429
    const along=m.v.dot(forward(toward))
    const speed=clamp(11.5*(gap-stop)-.123*along,0,6.17)
    input.precise=true;input.face=toward;input.turnWeight=track
    a.p.copy(who.p).addScaledVector(UP,touch?.63:.54)
    a.p.addScaledVector(forward(toward),-.105)
    input.move.lerp(forward(toward,speed/6.24),track)
    input.run=true
    if(track>.25){input.tap=false;input.jump=false;m.buffer=0}
   }
  }
  if(a.stay&&k<(together?.96:shelter?.91:.75)&&!m.riding){
   const relevance=together?ramp(.95,.845,k):shelter?ramp(.88,.7,k):ramp(.72,.32,k)
   const reach=(a.distance??.47)+(together?.247*ramp(.661,.847,k):0)
   // Feed the target to traction just like a stick. Nudging the root in
   // addition to the player's incoming speed made both planted feet slide.
   const gap=flat(p,a.p)
   const target=gap>.018?direction(p,a.p):m.yaw
   if(together&&k<.198){
    // Use the child's planted stance. The last stride can still take
    // him sideways if he arrives across the slope at a run.
    const facing=target+PI
    const here=this.land.doe.clone().add(forward(facing,.731))
    a.setDown.copy(bed(here.x,here.z));a.facing=facing-PI*.5-.052
   }
   const along=m.v.dot(forward(target))
   const remaining=gap-reach
   const limit=sqrt(59*abs(remaining))
   const wanted=a.align===false?0:clamp(12.54*remaining-.277*along,-min(2.89,limit),min(5.71,limit))
   input.precise=true;input.face=target+(a.offset||0);input.turnWeight=relevance
   input.move.lerp(forward(target,wanted/6.24),relevance)
   input.run=true
   if(shelter&&k<(together?.861:.75)){input.tap=false;input.jump=false;m.buffer=0}
  }
  if(a.mark&&!a.done&&k>=a.mark){
   a.done=true
   if(a.sound)this.event(a.sound,a.p,{item:a.item})
   if(a.give!==undefined)this.carry=a.give
   if(a.item?.kind==='release'){
    this.toDoe=this.time;this.rejoined=true
    const v=this.baby,q=a.setDown
    v.p.copy(q);v.yaw=a.facing;v.home=direction(this.land.doe,v.p)
   }
   if(a.tag!=null&&a.tag<2){
    const h=this.troop[a.tag],from=h.p.clone(),goal=this.troop[a.tag+1].p
    const az=direction(from,goal)
    const flank=deltaAngle(az,direction(from,p))>0?-1:1
    h.retire={from,to:from.clone().addScaledVector(forward(az+flank*PI*.5),.79)}
   }
   if(a.advance){
    this.nextMark()
    if(a.stay||a.tag===2)a.spokenUntil=this.dialogue.until
   }
  }
  if(k>=1)this.animation=null
 }
 // Resolve the cast before sampling the player's next support. Keep the
 // tangential part of the stride when brushing a shoulder. The small
 // redirection on a straight approach lets the child slip past a runner
 // who has just slowed down to give up the basket.
 personalSpace(old){
  const m=this.m,p=m.p
  if(this.time<.01)return
  const touch=(other,r,high,pass=false)=>{
   const q=other.p
   if(p.y>q.y+high||p.y+1.123<q.y)return
   const x=p.x-q.x,z=p.z-q.z,d2=x*x+z*z
   if(d2>=r*r)return
   let d=sqrt(d2),nx=x,nz=z
   if(d<1e-5){
    nx=old.x-q.x;nz=old.z-q.z;d=hypot(nx,nz)
    if(d<1e-5){nx=1;nz=0;d=1}
   }
   nx/=d;nz/=d
   const v=m.v,into=min(0,nx*v.x+nz*v.z),tangent=nz*v.x-nx*v.z
   if(pass&&into<-.123&&abs(tangent)<1.02){
    const toward=forward(other.yaw)
    const side=abs(tangent)>.1?Math.sign(tangent):Math.sign(toward.z*nx-toward.x*nz)||1
    const steer=side*min(-into*.51,2.4)*ramp(1.02,.08,abs(tangent))
    v.x+=nz*steer;v.z-=nx*steer
   }
   v.x-=nx*into;v.z-=nz*into
   p.x=q.x+nx*r;p.z=q.z+nz*r
   if(into<-.79&&other===this.companion)other.glance=this.time
  }
  this.trial?.contact(touch)
  if(this.canopy.saved&&this.canopy.involved)touch(this.troop[1],.438,.715,true)
  if(this.canopy.hiding.around)for(const h of this.canopy.hiding.spots)if(h.awake)touch(this.troop[h.i],.409,.698,true)
  const body=(loc,yaw,rear,nose,r,h,pass=true)=>{
   if(flat(loc,p)>r+max(rear,nose)+.056)return
   const v=forward(yaw)
   const s=(p.x-loc.x)*v.x+(p.z-loc.z)*v.z
   const q=loc.clone().addScaledVector(v,clamp(s,-rear,nose))
   touch({p:q,yaw},r,h,pass)
  }
  // Project the child onto each moving animal's spine. The caller
  // supplies the same position, yaw and lift as the visible body.
  this.wildlife?.(body)
  // A deer occupies the length of her body as well as her shoulders.
  // Leave the child room to cup the fawn from the side. Widen the gap as
  // he rises so the first running step cannot go through her or the doe.
  if(p.x>211&&p.x<250){
   const {baby,land:l}=this
   const down=this.animation?.item?.kind==='release'
   const seated=this.rejoined||this.current.act>1
   const front=seated?baby.home:direction(l.doe,this.carry==='fawn'?p:l.fawn)
   const soft=down?ramp(.656,.868,(this.time-this.animation.when)/this.animation.duration):1
   if(flat(l.doe,p)<2){
    const giving=(this.current.kind==='release'&&this.carry==='fawn')||down&&!seated
    const heading=front-(seated?.248:0)
    body(l.doe,heading,.237,.417,giving?.643:.413,1.08,!down)
   }
   if(seated){
    body(baby.p,baby.yaw,.148,.213,.312+.132*soft,.591)
   }else if(!this.carry){
    body(l.fawn,baby.yaw,.128,.202,.303,.604,this.current.kind!=='pickUp')
   }
  }
  // Ma keeps the basket with her when he runs ahead. Allow for the
  // woven rim before his shoulder reaches her even on the way back.
  if(this.current.act!==0&&flat(p,this.land.ma)>36)return
  touch(this.mother,.502,1.58,true)
  if(this.idx>=22&&flat(p,this.mother.p)<1.07){
   const q=this.mother.p.clone().addScaledVector(forward(this.mother.yaw),.331)
   touch({p:q,yaw:this.mother.yaw},.453,1.18,true)
  }
  const waiting=this.current.kind==='greet'||this.animation?.item?.kind==='greet'
  touch(this.companion,waiting?.718:.531,1.825,!waiting)
  if(this.current.id<7||this.part==='breeze')return
  for(let i=0;i<3;i++){
   const h=this.troop[i],tag=this.animation?.tag===i
   const departing=!i&&this.race?.swipe&&this.timeIn<1.637
   if(departing)continue
   const gap=tag?(i===2?.754:.399):.343
   touch(h,gap,.714-.04*i,!tag)
  }
 }
 // The moving runner, wind leaf and minimap all use the same choice
 // of log or bank. The way across the lily pool has a distinct exit.
 relayLine(){
  const road=this.lanes[this.lane],near=road.closest(this.hero),shortcut=this.shortcuts[this.lane]
  const cut=shortcut?.route.closest(this.hero)
  const crossing=cut&&cut.d2<9&&cut.d2<near.d2&&cut.s>1.41
  return {road,near,shortcut,cut,crossing}
 }
 raceStep(dt){
  const r=this.race,m=this.m,l=this.land,who=this.lane,leader=this.troop[who]
  const lead=flat(leader.p,m.p),dist=leader.p.distanceTo(m.p),path=r.path
  const tag=this.animation?.tag===who&&!this.animation.done
  if(tag){
   r.speed=damp(r.speed,0,18,dt)
   r.progress=min(this.bounds[who+1],r.progress+r.speed*dt)
  }else if(r.wait>0)r.wait=r.swipe?max(0,1.175-this.timeIn):r.wait-dt
  else{
   const start=this.bounds[who],finish=this.bounds[who+1]
   const chase=1-ramp(mix(start,finish,.62),mix(start,finish,.79),r.progress)
   // A friend across the lake can be many metres away yet ahead of
   // the runner. Compare their progress on both paths to the same bend.
   let gap=lead
   const shortcut=this.shortcuts[who]
   r.bend=null
   if(shortcut){
    const {road,near,cut,crossing}=this.relayLine()
    const {route,a,b}=shortcut
    const along=crossing?mix(a,b,cut.s/route.total):near.s
    const advantage=start+along-r.progress
    if(crossing||near.d2<36&&along>a){
     gap=mix(lead,min(lead,max(0,-advantage)),ramp(-11,1,advantage))
     if(crossing&&cut.s<route.total-1.42)r.bend=route.run(cut.s+2.53)
     else if(lead>5.85&&advantage>5.84)r.bend=road.run(along-3.85)
    }
   }
   // If the next runner has rounded the pond, guide the camera and
   // wind leaf along its bank until there is a clear line to the runner.
   if(this.shortcuts[who-1]&&lead>relayGap+1){
    const bank=this.lanes[who-1],near=bank.closest(m.p)
    if(near.d2<16&&near.s<bank.total-1.6)r.bend=bank.run(near.s+3.7)
   }
   const pace=mix(mix(4.34,6.35,chase),1.25,ramp(7.7,14.4,gap))
   const speed=gap>17||r.swipe&&this.directing&&gap>5.6?0:pace*(1+.128*sin(this.time*1.83+who))
   r.speed=damp(r.speed,speed,r.speed<2.77?5.82:9.12,dt)
   r.progress=min(this.bounds[who+1],r.progress+r.speed*dt)
  }
  const elapsed=r.swipe?this.timeIn:this.time-r.at
  for(let i=0;i<3;i++){
   const h=this.troop[i],delta=i-who
   h.impact=max(0,h.impact-4.1*dt)
   if(delta<0){
    // Step out of the path after throwing so the player can run through.
    const u=h.tag
    h.tag+=dt
    const prev=h.p.clone()
    if(h.retire&&u<.81){
     h.p.lerpVectors(h.retire.from,h.retire.to,ramp(.014,.471,h.tag))
     h.yaw=turn(h.yaw,direction(h.p,this.troop[i+1].p),7,dt)
    }
    h.speed=damp(h.speed,flat(h.p,prev)/dt,13,dt)
    this.runnerFloor(h,prev,h.p,dt,0)
    continue
   }
   const start=h.p.clone(),air=h.air
   let d=r.progress+delta*relayGap
   const next=path.run(d)
   const take=i===0?1.078:i===1?.912:.791
   const span=i===0?1.481:i===1?1.523:1.571
   const landAt=take+span
   h.crouch=0
   let anticipate=null
   if(r.swipe&&elapsed<landAt){
    // Three different departure beats. Jambu reaches over Hanuman's
    // shoulder as the last mango goes in. The other two scatter first.
    const start=r.depart[i]
    const contact=clamp((elapsed-.032)/.394)
    const k=clamp((elapsed-take)/span)
    const launch=i===0?r.swipe.clone().addScaledVector(r.axis,.299*ramp(.577,.994,elapsed)):start
    h.crouch=(i===0?.391:.564)*bell((elapsed-take+.237)/.246)
    if(i===0&&elapsed<take){
     next.copy(start).lerp(launch,ease(contact))
     next.y+=.295*bell(contact)+.047*bell((elapsed-.617)/.315)
     next.z+=.51*bell(contact);next.x-=.19*bell(contact)
     h.air=contact>.02&&contact<.96
     h.landing=h.air?ramp(.51,.91,contact):0
    }else{
     // Aim at where the pack will be on touchdown. Blend in the
     // measured route velocity as the feet come down. No mid-air
     // change of course when the leader starts moving along the path.
     const predicted=i*relayGap+6.11*(landAt-1.18)
     const settle=ramp(.563,.938,k)
     const at=mix(predicted,d+max(0,landAt-elapsed)*r.speed,settle)
     const finish=path.run(at)
     finish.y=l.ground(finish.x,finish.z,max(terrain(finish.x,finish.z)+.49,finish.y+.53),.046)
     const exit=path.run(at+.26).sub(path.run(at-.26))
     exit.y=0;exit.normalize().multiplyScalar(span*mix(6.11,r.speed,settle))
     const run=finish.clone().sub(launch);run.y=0
     const push=run.clone().normalize().multiplyScalar(.934*run.length())
     push.z+=2.21;push.x+=.66
     const half=k*k,basis=half*(3-2*k)
     next.copy(launch).lerp(finish,basis)
     next.addScaledVector(push,k*(1-k)*(1-k)).addScaledVector(exit,-half*(1-k))
     next.y=mix(launch.y,finish.y,k)+.5*17.3*span*span*k*(1.-k)
     if(i!==0&&k<.52)anticipate=next.clone().add(push)
     h.air=k>.003&&k<1
     h.landing=h.air?ramp(.234,.025,(1-k)*span):0
    }
    h.vy=h.air?(next.y-h.p.y)/dt:0
    if(air&&!h.air)this.runnerLanding(h,next,contact>.99&&k>.96?1:.34)
   }else{
    if(r.from&&!delta)next.lerp(r.from,1-ramp(0,.57,elapsed))
    const stride=tag||r.wait>0||lead<3.12?0:r.speed
    if(r.swipe&&elapsed-span-take<dt*1.012&&h.air){
     h.air=false;h.vy=0;h.stepDown=h.dropping=false
     start.y=next.y=l.ground(next.x,next.z,max(terrain(next.x,next.z)+.49,next.y+.53),.046)
     h.floorY=next.y
     this.runnerLanding(h,next,.917)
    }
    const ahead=path.run(d+max(.18,stride*.129))
    if(stride>.71&&elapsed>.21)anticipate=ahead
    this.runnerFloor(h,start,next,dt,stride,ahead)
   }
   h.p.copy(next)
   const gap=flat(start,next),rate=min(7.78,gap/dt)
   h.speed=damp(h.speed,rate,12,dt)
   const catchPass=who>0&&i===who&&elapsed<.736
   const grab=r.swipe&&i===0&&elapsed<1.058
   const collecting=tag&&!delta
   const pass=tag&&delta===1||catchPass
   const face=collecting?direction(next,this.troop[i+1]?.p||m.p)
    :pass?direction(next,this.troop[i-1].p)
    :grab&&elapsed>.285?r.still+pannierAngle+PI:anticipate&&flat(next,anticipate)>.058?
     direction(next,anticipate):h.speed<.56||grab?direction(next,m.p):gap>.002?direction(start,next):h.yaw
   const rateLimit=collecting||pass||grab?10.53:8.51
   const turnTo=deltaAngle(h.yaw,face)*smooth(collecting||pass||grab?17:11,dt)
   h.yaw+=clamp(turnTo,-rateLimit*dt,rateLimit*dt)
   h.look=h.speed<.56?0:dist<4?.73*sin(this.time*5):0
  }
  r.canTag=elapsed>(r.swipe?2.753:.911)&&dist<1.46&&abs(leader.p.y-m.p.y)<.64&&m.ground
 }
 runnerLanding(h,point,impact){
  h.impact=max(impact,h.impact)
  // Always allow at least one full follow-through before the next hop.
  h.skip=max(.691,h.skip);h.landing=0
  if(impact>.18&&point.distanceToSquared(this.hero)<15*15){
   const mat=this.land.surface(point.x,point.z,point.y+.21,.08).mat
   this.event('step',point,{energy:.23+.49*impact,mat,side:1})
  }
 }
 runnerFloor(h,prev,next,dt,pace,ahead=null){
  const l=this.land,floor=runnerGround(l,next)
  h.skip-=dt
  if(!h.air&&pace>4.25&&h.skip<0&&abs(prev.y-floor)<.055&&ahead){
   // A jump on a steep upslope used to last just a few milliseconds.
   // Commit only when the future ground and direction allow a whole step.
   const ax=ahead.x-next.x,az=ahead.z-next.z
   const soon=runnerGround(l,ahead)
   const far=l.ground(next.x+ax*2,next.z+az*2,max(floor+.75,2*ahead.y-next.y+.39),.041)
   const incline=clamp((soon-floor)/.129,-1.15,1.15)
   const launch=3.14+.213*sin(this.time*3.1)+incline
   const clear=soon-floor<launch*.129-.239&&far-floor<launch*.258-.61&&
    abs(deltaAngle(h.yaw,direction(next,ahead)))<.49
   if(clear){
   h.vy=launch
   h.air=true;h.dropping=false;h.skip=1.05+.31*sin(this.time*.63)
   }else h.skip=.112
  }
  if(!h.air&&prev.y-floor>max(.071,dt*4.76)){h.air=true;h.dropping=true;h.vy=0}
  if(h.air){
   h.vy-=17.3*dt
   next.y=prev.y+h.vy*dt
   if(next.y>floor+.001){
    h.stepDown=h.dropping&&h.vy> -2.96&&next.y-floor<.248
    setDownIn(h,floor,17.3,dt)
    return
   }
   if(h.vy<-1.2)this.runnerLanding(h,next,clamp(-h.vy*.127))
   h.air=false
  }
  h.vy=0;h.stepDown=h.dropping=false
  h.landing=0;h.floorY=floor
  next.y=min(floor,prev.y+dt*5.61)
 }
 stepPeople(dt){
  const l=this.land,m=this.m,c=this.companion,a=this.mother
  if(this.current.kind==='tag')this.raceStep(dt)
  else if(this.part==='home'){
   this.troop.forEach((v,i)=>{
    v.p.copy(l.perches[i]);v.yaw=direction(v.p,m.p)
   })
  }else if(this.part==='return'){
   for(const v of this.troop){
    v.speed=damp(v.speed,0,13,dt);v.impact=max(0,v.impact-4.1*dt)
    v.yaw=turn(v.yaw,direction(v.p,m.p),6,dt)
    this.runnerFloor(v,v.p.clone(),v.p,dt,0)
   }
  }
  if(this.part==='return'&&this.current.kind!=='greet'){
   const greet=this.animation?.item?.kind==='greet'
   const u=greet?(this.time-this.animation.when)/this.animation.duration:1
   const charge=greet?ramp(.665,.872,u):1
   if(greet&&u>.504&&u<.836){
    // Shift over the trailing toes before pivoting. The knee, the
    // folded dhoti and the basket otherwise sweep the same space.
    const a=this.animation
    a.heel??=forward(direction(m.p,c.p),.316)
    const rise=ramp(.527,.72,u)-ramp(.527,.72,u-dt/a.duration)
    c.p.addScaledVector(a.heel,rise)
   }
   runHome(this,dt,charge,greet,u)
  }else if(this.part==='breeze'){
   c.p.lerp(l.courtyard,smooth(2,dt));c.yaw=turn(c.yaw,direction(c.p,m.p),4.3,dt)
   c.speed=damp(c.speed,0,9,dt)
  }else if(flat(c.p,m.p)<17)c.yaw=turn(c.yaw,direction(c.p,m.p),4.55,dt)
  if(flat(a.p,m.p)<12)a.yaw=turn(a.yaw,direction(a.p,m.p),this.animation?.item?.kind==='give'?3.74:6,dt)
  if(!this.rejoined&&this.part==='storm'&&flat(l.fawn,m.p)<7.3){
   // She offers the side of her body as the child approaches.
   const dir=direction(m.p,l.fawn)+PI*.5
   this.baby.yaw=turn(this.baby.yaw,dir,4.1,dt)
  }
 }
 // Advancing the story changes the guide, not the physical grip.
 // Only the active objective can advance in event('top'). A second
 // ascent starts from dry footing, never by snapping back mid-jump.
 nearbyRoot(){
  const m=this.m,p=m.p
  if(m.rootDelay>0||m.mode!=='free')return null
  for(const root of this.land.get(p.x,p.z).grips){
   if(root.mark>this.idx||root.mark<this.idx&&(!m.ground||this.carry))continue
   if(abs(p.y-root.foot.y)<.98&&flat(p,root.foot)<1.42)return root
  }
  return null
 }
 check(input){
  const w=this.current,l=this.land,m=this.m,p=m.p
  const d=flat(this.goal,p),height=p.y-w.p.y,near=d<=w.r
  if(w.via&&this.via&&m.ground){
   for(let i=this.bend;i<w.via.length;i++){
    const q=w.via[i]
    if(flat(q,p)<1.02&&abs(p.y-q.y)<.98||flat(p,w.p)+.14<flat(q,w.p)&&abs(p.y-q.y)<1.22)this.bend=i+1
   }
  }
  const grab=input.grab||input.reach||m.catchTime>0
  if(this.listening){
   this.lesson.tick(input)
   return
  }
  if(this.canopy.control(input))return
  if(this.time>=this.nextCall&&input.call){
   if(this.facingSurya){
    if(this.prayerAt<0)this.event('invoke',this.land.court.eyes)
    this.prayerAt=this.time
    if(this.byTheSun)this.ray=this.time
    this.dialogue.cue('bell',.093,{optional:true})
   }
   this.callTime=this.time;this.nextCall=this.time+2.35;this.guiding=this.prayerAt===this.time?0:5.72;this.windCall=1
   this.event('wind',p)
   this.trial?.ward()
   this.canopy.hiding.reveal()
  }
  if(this.trial?.live)return
  if(m.mode!=='free'||this.lock>0||this.animation?.item?.fruit||this.animation?.advance&&!this.animation.done)return
  // A quiet clearing is still part of the forest. The encounter waits
  // for footing at its edge, so exploratory climbs can start outside it.
  if(this.trial){
   this.tryTree(input)
   return
  }
  const root=this.nearbyRoot()
  if(root){
   const toward=input.move.lengthSq()<.12||input.move.dot(root.dir)>.15||
    flat(p,root.entry)>.49&&input.move.dot(forward(direction(p,root.entry)))>.42
   const leap=toward&&(input.tap||root===w.root&&input.jump&&input.up>.27)
   if((grab||leap)&&m.tryRoot(root))return
  }
  if(w.kind==='swing'&&grab&&d<=w.r+.27&&abs(height)<2.13){
   m.tryRope(w.vine)
   return
  }
  // A standing jump calls the gust. Running across or back off a
  // launch stone is an ordinary jump, with full control of the landing.
  if(w.kind==='lift'&&d<=w.r&&abs(height)<1.76&&(input.tap||input.jump)&&
     (w.wind.chimney||input.move.lengthSq()<.133||input.move.dot(forward(direction(w.wind.p,w.wind.end)))>.195)){
   m.tryGust(w.wind);return
  }
  // Keep the offer valid across the final stride. It is common to
  // press after passing the low fruit by a few centimetres. The body
  // must still turn and walk back before the fingers touch the stem.
  if(w.kind==='fruit'&&m.ground){
   const q=w.fruit.p,dy=q.y-p.y
   if(flat(p,q)<1.28&&dy>.33&&dy<=(w.jump?2.36:1.47))this.offer={w,end:this.time+.408,floor:m.foot.room}
  }
  if(this.tryTree(input))return
  if(w.kind==='fruit'){
   const q=w.fruit.p,dy=q.y-p.y,gap=flat(p,q)
   const leap=w.jump&&m.reaching?.fruit===q&&!m.ground&&m.sinceLeap<.483
   if((grab||leap)&&(w.jump||m.ground)&&gap<(w.jump?leap?.515:.572:this.recentOffer?lateReach:1.28)&&dy>.33&&dy<=(w.jump?leap?1.203:1.282:1.47)){
    const high=!!w.jump
    const drift=max(0,-m.v.dot(forward(direction(p,q))))
    const brake=ramp(.97,1.314,gap)*clamp(drift*.041,0,.18)
    const release=high?clamp((dy-1.007)/max(.12,m.v.y),.061,.132):.303+clamp(gap-.39,0,1.37)*.163+brake+max(0,gap-1.42)*.314
    const drop=release+seated,duration=release+clear
    this.animate('pick',duration,q,{high,axis:direction(p,q),stance:pluckingStep(m,q),mark:release/duration,item:w,drop})
    this.lock=.28;this.tail=0
    return
   }
  }else if(w.kind==='fig'&&d<w.r&&abs(height)<1.15){
   this.gathered.add(w.fig.id);this.honey.wake(w);this.event('fig',w.fig.p,{item:w});this.nextMark()
  }else if(w.kind==='tag'){
   if(this.race?.canTag&&(grab||d<.66)){
    const last=this.lane===2,who=this.troop[this.lane]
    who.tag=0
    this.animate('touch',last?1.167:.634,offset(who.p,0,.59,0),{tag:this.lane,mark:last?.41:.534,item:w,sound:'basket',advance:true})
    this.lock=last?1.062:.437;this.hitAt=this.time
    this.dialogue.action(w)
   }
  }else if(['greet','give','pickUp','release'].includes(w.kind)&&near&&abs(height)<1.07&&grab&&m.ground){
   const cfg={
    greet:['proud',2.52,1.47,.719,'basket','friends'],
    give:['release',1.86,.88,.945,'','basket'],
    pickUp:['cradle',2.51,.398,.353,'fawn','carry'],
    release:['cradle',2.85,.56,1.087,'','carry']
   }[w.kind]
   this.dialogue.action(w)
   const [key,duration,dy,distance,give,sound]=cfg
   const point=w.kind==='give'?l.ma:w.p
   this.animate(key,duration,offset(point,0,dy,0),{stay:true,mark:w.kind==='give'?.68:w.kind==='release'?.69:.59,item:w,sound,advance:true,give,distance})
   if(w.kind==='release'){
    const home=direction(l.doe,p),drop=l.doe.clone().add(forward(home,.731))
    this.animation.setDown=bed(drop.x,drop.z)
    this.animation.facing=home-PI*.5-.052
   }
   this.lock=.55
  }else if(w.kind==='guide'){
   const later=this.land.route.slice(w.id+1,w.id+6)
   let skip=near?w.id+1:-1
   for(const next of later){
    if(flat(p,next.p)<next.r+.2&&abs(next.p.y-p.y)<2.2)skip=max(skip,next.id+(next.kind==='guide'?1:0))
    if(next.kind!=='guide')break
   }
   if(skip>w.id)this.nextMark(skip)
  }else if(w.kind==='land'||w.kind==='reach'){
   if(m.foot.afloat)return
   const allow=abs(height)<(w.kind==='land'?.91:1.84)
   if(m.ground&&near&&allow){
    this.nextMark()
   }else if(w.canSkip&&m.ground){
    for(const to of l.route.slice(w.id+1,w.id+4)){
     if(to.kind!=='land'&&to.kind!=='reach')break
     if(flat(to.p,p)<to.r&&abs(p.y-to.p.y)<.93){this.nextMark(to.id+1);break}
     if(!to.canSkip)break
    }
   }
  }else if(w.kind==='leap'&&near&&abs(height)<.86&&input.tap&&m.ground){
   this.mode='leap';this.endAt=this.time
   this.event('music',null,{name:'leap'});m.sunrise()
  }
 }
 get recentOffer(){
  const o=this.offer
  return o&&o.w===this.current&&!o.w.jump&&o.end>=this.time&&o.floor===this.m.foot.room&&flat(o.w.fruit.p,this.hero)<lateReach
 }
 tryTree(input){
  // On a moving approach the prompt may only last a few frames.
  // Honour an early reach, including the stride along a fork.
  const m=this.m
  const offered=input.reach||m.catchTime>.056&&(!m.ground||m.foot.room?.fork)&&m.speed>1
  const held=input.grab&&m.palmHeld&&!m.ground
  if(!(offered||held)||input.tap||!this.canTakeTree)return false
  const choice=trunkAt(this.land,m.p,input.move,m.ground?.544:.623)
  // Holding a hand out in flight can meet a later trunk. A jump away
  // from that trunk should never pull the child backwards onto it.
  return (offered||choice?.alignment>=-.15)&&catchTree(m,choice)
 }
 get canTakeTree(){
  const w=this.current,m=this.m,p=m.p
  if(this.trial?.live)return false
  if(m.mode!=='free'||this.carry||m.treeDelay>0||this.lock>0||this.animation||this.intro<3.96)return false
  const dist=flat(this.goal,p),dy=abs(this.goal.y-p.y)
  if(this.recentOffer||w.kind==='fruit'&&flat(w.fruit.p,p)<1.405&&w.fruit.p.y>p.y+.177&&w.fruit.p.y<p.y+2.146)return false
  if(w.kind==='tag'&&this.race&&(this.race.canTag||this.timeIn<1.17))return false
  if(w.kind==='climb'&&dist<w.r+.283&&dy<1.06||w.kind==='swing'&&dist<=w.r+.318&&dy<2.22)return false
  if(['greet','give','pickUp','release'].includes(w.kind)&&dist<w.r+.24&&dy<1.21)return false
  return true
 }
 get byTheSun(){
  return this.facingSurya&&!this.stars.has(this.land.court.sun.id)
 }
 get facingSurya(){
  if(this.part!=='dusk'||!this.land.court)return false
  const {centre}=this.land.court
  return this.m.ground&&this.m.mode==='free'&&flat(this.hero,centre)<2.13&&
   abs(this.hero.y-centre.y)<.513&&abs(deltaAngle(this.m.yaw,2.89659))<1.38
 }
 get prompt(){
  if(this.mode!=='play')return null
  const w=this.current,m=this.m,p=this.hero,dist=flat(p,this.goal),dy=abs(this.goal.y-p.y)
  const tip=(key,text)=>({key,text})
  if(m.mode==='branch')return m.attach.exit?null:tip('branch','Climb up / Jump down')
  if(m.ground&&m.foot.afloat&&m.justLanded<=0)return tip('jump','Swim toward a ledge and jump')
  if(m.mode==='back')return null
  if(this.listening&&m.mode==='free')return this.lesson.ready?tip('call','Hold out your hand'):null
  if(this.trial?.live&&m.mode==='free')return this.trial.hint
  if(this.canopy.active)return this.canopy.hint
  if(this.honey.hint)return this.honey.hint
  if(this.byTheSun&&this.time-this.ray>2)return this.nextCall>this.time?null:tip('call','Stir the bells')
  if(m.mode==='tree'){
   const a=m.attach
   if(a.perching)return null
   if(a.bough)return tip('jump','Pull up onto the branch')
   if(m.age<2.62)return tip('move','Climb or move around the trunk')
   if(a.y>max(a.floor,a.o.minY)+1.08)return tip('branch','Jump off / Let go')
   return tip('grab','Let go')
  }
  if(m.mode==='root')return tip('up','Climb · hold jump to hurry')
  if(m.mode==='lift')return tip('jump','Ride the wind')
  if(m.mode==='swing')return m.attach.met?tip('jump','Pump forward · jump to spring'):null
  if(m.approach||this.animation?.item===w||this.animation?.tag!=null||this.animation?.advance&&!this.animation.done)return null
  const reaching=dist<=w.r&&dy<1.07
  const front=flat(p,this.guide)
  const approach=m.ground&&front>(w.kind==='fruit'&&!w.jump?.702:1.31)&&front<5.39
  const lip=approach&&this.guide.y-p.y>.51&&this.guide.y-p.y<1.73&&!this.land.canWalk(p,this.guide)
  if(this.nearbyRoot())return tip('grab','Catch the root')
  if(liftable(m))return tip('jump','Jump again on the wind')
  if(m.airStep&&m.ground&&m.mode==='free'&&dist<11.06&&m.clock-m.airStep.since>.367)return tip('jump','Jump twice to ride the wind')
  if(this.canTakeTree&&trunkAt(this.land,p,null,.532))return tip('grab','Climb the tree')
  if(w.kind==='fruit'){
   const within=flat(w.fruit.p,p)<1.28||this.recentOffer
   if(within&&w.jump&&m.ground&&dy<.91)return tip('both','Jump and pick')
   if(within&&(w.jump||m.ground)&&w.fruit.p.y-p.y>.27&&w.fruit.p.y-p.y<(w.jump?1.32:1.47))return tip('grab',fruitText)
   if(lip)return tip('jump','Jump onto the ledge')
   if(w.id===0&&this.time<13)return tip('move','Move toward the golden leaves')
  }
  if(this.race?.swipe&&this.timeIn<1.09)return null
  if(w.kind==='tag')return this.race?.canTag?tip('grab','Tag '+names[this.lane]):tip('run','Chase '+names[this.lane])
  if(w.kind==='greet'&&reaching)return tip('grab','Greet Baba')
  if(w.kind==='give'&&reaching)return tip('grab','Give Ma the basket')
  if(w.kind==='swing'&&dist<min(w.r+.27,max(2.35,w.vine.distance*.23))&&dy<2.13)return tip('grab','Hold to swing by the tail')
  if(w.kind==='pickUp'&&approach&&m.foot.room&&!Number.isFinite(this.land.platform(m.foot.room,w.p.x,w.p.z)))return tip('jump','Jump to the island')
  if(lip&&['swing','lift','climb','pickUp','reach'].includes(w.kind))return tip('jump','Jump onto the ledge')
  if(w.kind==='lift'&&dist<=w.r&&dy<1.76)return tip('jump',liftText)
  if(w.kind==='pickUp'&&reaching)return tip('grab','Lift the fawn')
  if(w.kind==='release'&&reaching)return tip('grab','Let her down gently')
  if(this.canopy.hiding.hint)return this.canopy.hiding.hint
  if(w.kind==='leap')return dist<=w.r&&dy<.86&&m.ground?tip('jump','Leap for the golden fruit'):null
  if(w.kind==='land'&&m.ground&&!this.via&&dist<5.52&&dist>1.4&&(w.stone||dy<2))return tip('jump','Jump')
  if(this.firefly.hint)return this.firefly.hint
  if(!this.firefly.active&&this.timeIn>9&&this.guiding<.2&&this.time>=this.nextCall&&!this.canopy.hiding.scene)return tip('call','Ask the wind')
  return null
 }
 heroPose(){
  const w=this.current,m=this.m,p=m.p,state=m.pose(),a=this.animation
  if(a||this.carry)state.bracing=null
  state.carry=this.carry
  const speed=m.speed,high=m.riding||m.mode==='sun'
  let target=this.focus
  if(w.kind==='leap'||this.part==='sunrise')target=offset(this.land.tip,13,4.13,-1)
  if(this.intro<3.12&&this.idx===0&&speed<.4){target=offset(this.mother.p,0,1.28,.05);state.gesture='curious';state.amount=.74;state.joy=.56}
  if(a){
   const k=clamp((this.time-a.when)/a.duration)
   state.gesture=a.gesture;state.point=a.p;state.amount=ramp(0,a.mark||.33,k)*ramp(1,.69,k)
   state.joy=.76;state.open=state.amount*.23
   if(a.item?.fruit){
    const elapsed=this.time-a.when,grasp=a.mark*a.duration
    const reach=ramp(0,grasp,elapsed)*ramp(grasp+toss+.21,grasp+.032,elapsed)
    state.gesture='';state.leanIn=.051*reach
    state.harvest=reach;state.joy=.52+.36*ramp(grasp,a.drop,elapsed)
    state.ask=.36*reach;state.open=.16+.18*reach
   }
   if(a.tag===2){
    state.gesture='ask';state.amount=ramp(.12,.48,k)*ramp(.93,.73,k)
    state.crouch=max(state.crouch,.35*bell(k))
   }
   if(a.tag===0||a.tag===1){
    state.amount=ramp(.09,.441,k)*ramp(.87,.56,k)
    state.leanIn=.162*state.amount
    state.crouch=max(state.crouch,.346*state.amount)
    state.tag=k
   }
   if(['release','pickUp'].includes(a.item?.kind)){
    const take=a.item.kind==='pickUp'
    const q=take?this.land.fawn:a.setDown
    const bend=take?ramp(.021,.312,k)*ramp(.82,.416,k):ramp(.132,.524,k)*ramp(.965,.698,k)
    state.crouch=max(state.crouch,1.817*bend)
    state.amount=take?ramp(.064,.334,k):ramp(.868,.693,k)
    state.leanIn=.127*bend
    if(!take&&k>.65)state.retreat={age:ramp(.658,.903,k),distance:mix(clamp((flat(p,a.p)-a.distance)/.247),1,ramp(.84,.966,k)),weight:ramp(.974,.896,k)}
    target=offset(q,0,.5,0)
   }
   if(!state.hands&&a.item?.kind!=='release'&&a.item?.kind!=='pickUp')target=a.p
  }
  if(this.part==='dusk'&&this.land.court&&m.mode==='free'){
   const point=this.land.court.centre
   const gap=flat(p,point)
   const ka=ramp(8.43,4.522,gap)*ramp(1.45,.529,abs(deltaAngle(m.yaw,2.89659)))
   if(ka>.001)target=target.clone().lerp(this.land.court.eyes,ka)
   if(!a&&!high&&m.ground){
    const attend=ka*ramp(4.41,1.62,gap)*ramp(3.21,.19,speed)
    state.quietTail=attend
    const u=this.time-this.prayerAt
    if(u<2.71&&u>=.89&&attend>.005){
     const pray=ramp(.914,1.405,u)*ramp(2.694,2.156,u)*attend
     const nod=ramp(1.43,1.835,u)*ramp(2.426,1.971,u)*pray
     state.prayer=pray;state.nod=nod;state.leanIn=.174*nod
     state.blink=ramp(1.417,1.603,u)*ramp(2.275,2.153,u)*pray
    }
   }
  }
  if(!a&&!high&&m.mode==='free'&&!this.carry){
   const age=this.time-this.callTime
   if(age>=0&&age<1.69){
    state.call=age
    if(age<1.67&&this.time-this.ray<1.67)state.call=age-min(.446,max(0,age-.493))
    const wake=ramp(0,.27,age)*ramp(1.63,.88,age)
    state.ask=max(state.ask||0,wake*.51);state.joy=max(state.joy||0,wake*.52)
    let eye=offset(target,0,1.43,0)
    if(this.part==='dusk'&&this.land.court){
     const c=this.land.court.centre
     const shrine=flat(p,c)<6.43&&abs(deltaAngle(m.yaw,direction(p,this.land.court.eyes)))<1.31
     if(shrine)eye=this.land.court.eyes
    }
    target=target.clone().lerp(eye,wake)
   }
  }
  if(this.part==='sunrise'&&!high){
   state.gesture='sun'
   const ahead=ramp(1.39,.51,abs(deltaAngle(m.yaw,direction(p,target))))
   state.amount=.973*ramp(.907,2.786,this.timePart)*ahead
   state.open=.29;state.ask=.58;state.wide=.85;state.joy=.53
  }
  if(!high){
   const angle=deltaAngle(m.yaw,direction(p,target))
   const d=flat(p,target)
   const look=atan2(p.y+1.069-target.y,max(.34,d))
   const weight=1-ramp(1.52,2.54,abs(angle))
   state.lookX=clamp(angle,-1.34,1.34)*weight*(1-.55*ramp(1.5,4.76,speed))
   state.lookY=look*weight*.86
   if(state.quietTail>.14){
    state.lookY=mix(state.lookY,max(-.407,state.lookY),state.quietTail)
    state.gazeY=-.328*state.lookY
   }
   if(state.nod){state.lookY=mix(state.lookY,.448,state.nod);state.lookX*=1.-state.nod}
   if(w.kind==='climb'&&d<1.82)state.lookY=-.65
   if(w.kind==='fruit'&&w.jump&&d<2)state.ask=.38
   if(a?.item?.fruit){
    const age=this.time-a.when,at=a.duration*a.mark
    const beat=age-at
    const watch=ramp(.047,at+.076,age)*ramp(seated+.072,caught+.08,beat)
    const up=bell((beat-toss+.036)/(caught-toss+.065))
    const turn=ramp(toss,caught,beat)
    state.lookX=mix(state.lookX,.62+.35*turn,watch)
    state.lookY=mix(state.lookY,.07-.5*up+.237*turn,watch)
    state.gazeX=.19*watch;state.gazeY=watch*(.187*up-.103*turn)
   }
   if(this.carry==='fawn'){
    // A glance to his left forearm when the fawn settles, then back to the path.
    const watch=1-ramp(1.02,2.1,this.timePart)
    const check=max(watch,(.21+.53*ramp(.68,.97,sin(this.time*1.91)))*ramp(4,.25,speed))
    state.lookX=mix(state.lookX*.47,.65,check)
    const cuddle=a?.item?.kind==='pickUp'?ramp(.42,.766,(this.time-a.when)/a.duration):a?.item?.kind==='release'?ramp(.61,.22,(this.time-a.when)/a.duration):1
    state.leanIn=(state.leanIn||0)-.107*cuddle
    state.lookY=mix(.16,.324,check);state.joy=.35+.26*check;state.ask=.58
    state.gazeX=.06*check;state.gazeY=-.16*check
    if(a?.item?.kind==='release'){state.lookX=0;state.lookY=.61;state.joy=.64}
   }
   if(this.rejoined&&this.time-this.toDoe<3.86){
    const t=this.time-this.toDoe
    const stay=ramp(3.84,2.1,t)*ramp(2.4,.15,speed)
    const point=offset(this.baby.p,0,.58,.028)
    const turn=clamp(deltaAngle(m.yaw,direction(p,point)),-.59,.59)
    state.lookX=mix(state.lookX??0,turn,stay)
    state.lookY=mix(state.lookY??0,.656+.057*bell(t/1.26),stay)
    state.gazeY=-.214*stay;state.gazeX=turn*.18*stay
    state.joy=.52+.37*bell((t-.36)/1.44);state.ask=.47*stay
    state.open=stay*(.14+.24*bell((t-.24)/.78))
   }
   if(a?.item?.kind==='greet'){
    const u=clamp((this.time-a.when)/a.duration)
    const dip=bell((u-.29)/.27)
    state.lookY=mix(-.376,-.119,dip)
    state.lookX=.076*bell((u-.17)/.54)
    state.gazeY=.133-.091*dip
    state.blink=ramp(.333,.411,u)*ramp(.536,.466,u)
    state.joy=.687+.309*bell((u-.184)/.638)
    state.ask=.18+.45*bell((u-.04)/.28)
    state.open=.09+.259*bell((u-.472)/.288)
    state.leanIn=.042*dip;state.crouch=max(state.crouch,.085*dip)
   }
   if(this.part==='tag'){
    state.joy=.81;state.open=.41+.28*sin(this.time*3.1)
    if(this.race?.swipe&&this.timeIn<1.38){
     const surprise=ramp(.24,.57,this.timeIn)*ramp(1.38,.8,this.timeIn)
     state.lookX=mix(state.lookX,.96,surprise);state.ask=.94*surprise
     state.joy=.27+.51*(1-surprise);state.open=.48*surprise
     state.wide=surprise
    }
   }
  }
  this.listening?.heroPose(state)
  this.firefly.pose(state)
  return state
 }
 tick(dt,input){
  if(this.mode==='end')return
  this.dt=dt;this.time+=dt;this.timeIn+=dt;this.timePart+=dt;this.total+=dt
  if(this.race?.swipe){
   const before=this.timeIn-dt
   this.timeIn=theftBeat(this.time-this.race.at)
   if(before<.544&&this.timeIn>=.544){
    this.event('basket',this.hero)
    this.dialogue.stolen()
   }
  }
  this.intro+=dt
  if(this.intro>=this.farewell)this.leaving+=dt
  this.lock=max(0,this.lock-dt);this.guiding=max(0,this.guiding-dt);this.windCall=max(0,this.windCall-dt*.42)
  this.world(dt);this.land.advance(this.time,dt,this.rain)
  this.dialogue.tick()
  if(this.mode==='leap'){
   this.m.step(dt,input,this.current)
   if(this.time-this.endAt>7.72){this.mode='end';this.send('finish',null,this.traces)}
   return
  }
  this.perform(input);this.stepPeople(dt)
  const p=this.hero,m=this.m
  if(this.race?.swipe&&this.timeIn<1.171){
   const watch=ramp(1.126,.767,this.timeIn)
   input.move.multiplyScalar(1-watch)
   if(this.timeIn<.766){input.tap=false;input.jump=false}
   if(watch>.1){
    const toward=direction(p,this.race.swipe)
    const follow=ramp(.673,1.052,this.timeIn)
    input.precise=true;input.face=this.race.still+deltaAngle(this.race.still,toward)*follow;input.turnWeight=watch
   }
  }
  // A full sprint has a turning circle wider than an arm's reach.
  // Approaching a friend who has stopped, shorten the last two steps.
  // Keep the stick direction untouched so the player can still pass by.
  if(this.race&&m.ground&&!this.animation&&input.run&&this.timeIn>1.3){
   const friend=this.troop[this.lane]
   const reach=flat(friend.p,p)
   if(reach<4.4&&abs(p.y-friend.p.y)<1.65){
    const waiting=ramp(3.1,.5,friend.speed)
    const close=ramp(4.4,1.58,reach)
    const toward=input.move.dot(forward(direction(p,friend.p)))
    const turn=ramp(-.72,-.25,toward)
    input.move.multiplyScalar(1-.68*waiting*close*turn)
   }
  }
  const approach=this.current.kind
  if(m.ground&&!this.animation&&['greet','give','pickUp','release'].includes(approach)){
   const toward=approach==='give'?this.land.ma:this.current.p
   const gap=flat(toward,p),facing=input.move.dot(forward(direction(p,toward)))
   const r=approach==='greet'?.719:approach==='give'?.945:approach==='pickUp'?.353:1.087
   const slow=ramp(2.79,.41,gap-r)*ramp(.38,.86,facing)
   input.move.multiplyScalar(1-slow*(input.run?.71:.418))
  }
  this.trial?.step(dt)
  this.arts.tick(dt,input)
  this.honey.step(dt,input)
  this.check(input)
  const w=this.current
  m.secure=w.part!=='tag'&&w.part!=='return'&&w.part!=='breeze'
  if(!m.secure&&m.ground&&m.foot.depth<-.25){
   // A log and the island are safe even high above the lake floor.
   // Keep the last foothold until he leaves the bank. The dry strip of
   // mud under the log has no room to stand up after a fall.
   const on=m.foot.room
   if(on?.crossing){
    if(this.land.edge(on,p.x,p.z)<-.14)m.returnHere()
   }else if(w.part!=='tag'||p.y<terrain(p.x,p.z)+.68&&(!m.safety?.crossing||!this.relayLine().crossing))m.returnHere()
  }
  m.step(dt*(input.compression??1),input,this.canopy.active?this.canopy.motion:w,this.carry,this.guide)
  this.canopy.update(dt)
  this.firefly.tick(dt,input)
  if(this.race?.swipe&&this.timeIn>.709&&this.timeIn<1.637){
   const q=this.troop[0].p,dist=flat(p,q)
   const separation=.415+.247*ramp(.693,1.005,this.timeIn)
   if(dist>1.e-4&&dist<separation&&abs(q.y-p.y)<.98){
    const toward=forward(direction(p,q))
    const speed=max(0,m.v.dot(toward))
    p.addScaledVector(toward,dist-separation)
    m.v.addScaledVector(toward,-speed)
   }
  }
  if(m.mode==='free'&&this.mode==='play')for(const s of this.land.memories){
   if(this.stars.has(s.id))continue
   if(s.call?this.time-this.ray>1.119&&this.time-this.ray<2.71:flat(s.p,p)<1.17&&abs(s.p.y-p.y-.74)<1.04){
    const basket=this.part==='return'&&this.carry==='basket'
    const side=forward(m.yaw+PI*.5).dot(s.p.clone().sub(p))
    const key=this.part!=='home'&&side>.047?'L':'R'
    this.stars.add(s.id);this.memories={...s,when:this.time,key,basket}
    if(basket)this.keepsake=s.id
    this.event('secret',s.p,{s})
    this.remember({stars:[...this.stars],keepsake:this.keepsake})
   }
  }
  if(this.part==='sunrise'&&this.timePart-dt<1.12&&this.timePart>=1.12)this.send('music',null,{name:'morning'})
 }
}
