import {V,PI,UP,direction,flat,min,max,mix,sin,ramp,bell,clamp,damp,turn,abs,deltaAngle} from '../math.js'
import {Flex} from './flex.js'
import {Hideaways} from './hideaways.js'

const tip=(key,text)=>({key,text})
const braced=new Set(['offer','wait','call','spring','catch','pull','recover'])
const help=new Set(['spring','catch','pull','recover'])
const station=(m,input,mark,yaw,slow)=>{
 // Approach on the ground through the normal acceleration and braking
 // code. Never replace the player's position to hit a pose mark.
 const toward=mark.clone().sub(m.p).setY(0),d=toward.length()
 toward.normalize()
 const along=m.v.dot(toward)
 const speed=clamp(d*9.68-along*.069,0,slow?1.13:2.029)
 input.move.copy(toward).multiplyScalar(speed/6.24)
 input.face=yaw;input.turnWeight=slow?1:ramp(1.47,.182,d)
 input.precise=true;input.run=false;input.tap=false;input.jump=false
 m.buffer=0;m.coil=null
}

export class Friendship {
 constructor(j,save){
  this.j=j
  const site=this.site=j.land.parting
  this.saved=!!save?.pilu||j.idx>site.id
  this.discovered=(save?.friends||0)&3
  this.hiding=new Hideaways(this)
  this.branch=new Flex(site.flex)
  this.now=0;this.started=false;this.mode=this.saved?'safe':'away'
  this.queue=0;this.elapsed=0;this.gust=-99;this.claim=-99;this.pulled=0;this.push=0
  this.yielded=0;this.goal=site.edge.clone()
  this.shelter=this.saved?site.edge.clone().add(V(-.103,0,-.377)):null
  this.exit=this.saved&&j.idx===site.id
  this.voice=false;this.released=false;this.wait=0;this.met=-99;this.loose=-99
  this.effort=0;this.until=-99;this.walked=false
  this.yaw=0;this.readyAt=0;this.jumpAfter=1.376
  this.breath=0;this.brace=0;this.caught=0
 }
 get involved(){
  if(this.j.current.act!==2||this.j.hero.y>=78)return false
  return this.j.idx===this.site.id||this.j.hero.distanceToSquared(this.site.edge)<26*26
 }
 get active(){return this.j.idx===this.site.id&&!this.saved}
 get display(){return this.active?(this.mode==='away'?'Follow Pilu’s voice':'Help Pilu across'):null}
 get near(){return this.j.m.ground&&this.j.m.mode==='free'&&flat(this.j.hero,this.site.edge)<1.803&&abs(this.j.hero.y-this.site.edge.y)<.69}
 get close(){return this.active&&braced.has(this.mode)}
 get friend(){return this.j.troop[1]}
 // A curious player may have jumped the split and explored the
 // curving owl bough already. Follow its bends back to the launch lip
 // before pointing across the gap. The jump cue uses that same lip.
 routeBack(){
  const p=this.j.hero,o=this.site,way=[]
  if(p.x>356.218&&p.z>=6.713){
   const log=this.j.land.banyan.haunt
   for(let i=log.length-2;i>=0;i--){
    if(p.z>log[i].z+1.23)way.push(log[i])
   }
   way.push(o.from,o.via)
  }else if(p.x>354.094&&flat(p,o.via)>1.133)way.push(o.via)
  return way
 }
 get via(){
  const p=this.j.hero,o=this.site
  if(this.active)return this.routeBack()[0]||null
  if(this.exit&&this.j.idx===o.id&&p.x<352.711&&!this.j.m.magnet?.windKick)return o.via
  return null
 }
 get answer(){
  if(!this.saved||this.walked||this.j.idx!==this.site.id||this.until<this.j.time)return 0
  return ramp(0,1.03,this.until-this.j.time)*ramp(1.539,.581,this.j.m.speed)*ramp(1.147,.718,this.friend.p.distanceTo(this.j.hero))
 }
 get aim(){
  if(!this.active)return
  return this.via?null:this.near||this.close?this.friend.p.clone().addScaledVector(UP,.474):null
 }
 get motion(){
  const {site}=this
  return {p:this.via||site.edge,kind:'reach',r:1}
 }
 get hint(){
  if(!this.active)return null
  switch(this.mode){
   case 'away':return this.near?tip('call','Lift Pilu’s branch'):this.via===this.site.from?tip('jump','Jump back to Pilu'):null
   case 'wind':return this.near?tip('grab','Offer Pilu your hand'):null
   case 'wait':return tip('jump','Call Pilu across')
   case 'catch':case 'pull':return tip('grab','Hold to pull her up')
   default:return null
  }
 }
 get traces(){
  if(!this.involved)return
  return {active:this.active,phase:this.mode,age:this.elapsed,gap:flat(this.j.hero,this.friend.p),
   ready:this.near,grip:this.brace,raised:this.breath,help:this.pulled,tip:this.branch.tip.toArray(),at:this.friend.p.toArray(),
   found:this.discovered,safe:this.saved}
 }
 show(i){
  if(i===1)return this.involved
  return !!this.hiding.spots[i/2]?.awake
 }
 enter(prev,resume){
  this.hiding.update(0)
  if(!this.involved)return
  if(this.active&&!resume&&prev&&this.j.m.ground){
   this.j.m.returnHere()
   this.j.checkpoint()
  }
  this.update(0)
 }
 phase(mode){
  this.mode=mode;this.elapsed=0
 }
 offer(){
  const j=this.j
  if(!this.near)return
  this.phase('offer')
  this.claim=j.time
  j.dialogue.cue('hand',.119)
  this.readyAt=max(j.time+.629,j.dialogue.until-.067)
  this.backing=0;this.queue=0
 }
 summon(){
  const j=this.j
  this.gust=j.time
  this.phase('wind')
  this.queue=0
  j.callTime=j.time;j.nextCall=j.time+1.512;j.windCall=1
  j.event('wind',j.hero)
  j.event('flex',this.branch.tip,{energy:.684})
 }
 takeoff(){
  const j=this.j,b=this.branch,n=this.friend
  this.phase('spring')
  const target=j.hero.clone().add(V(-.059,.028,.65))
  const origin=n.p.clone()
  // Keep the original impulse through the ascent. A slight air assist
  // helps her across the last hand span. Gravity matches the player's.
  const length=flat(origin,target)
  const flight=clamp(.467+length*.061,.46,.722)
  const velocity=target.clone().sub(origin).divideScalar(flight)
  velocity.y+=.5*j.m.gravity*flight
  this.leap={origin,velocity,target,flight,yaw:n.yaw}
  j.event('jump',origin,{mat:'bark',energy:.5})
  j.event('flex',origin,{energy:.83})
  b.recoil(.673)
 }
 catch(){
  const j=this.j
  this.met=j.time;this.phase('catch')
  j.event('catchHand',this.friend.p,{energy:.63})
  j.send('music',null,{name:'reunited'})
 }
 settle(){
  const j=this.j,n=this.friend
  this.phase('recover')
  this.shelter=n.p.clone()
  this.shelter.y=j.land.ground(n.p.x,n.p.z,j.hero.y+.48,.027)
  this.loose=j.time
  j.event('land',n.p,{mat:'bark',energy:.397})
  j.dialogue.cue('afraid',.74)
  j.dialogue.cue('own',0,{after:.64})
  this.until=j.dialogue.until+1.63
 }
 finish(){
  const j=this.j
  this.saved=true;this.exit=true
  this.phase('safe')
  j.guiding=3.12;j.windCall=.43
  j.m.returnHere();j.checkpoint()
  j.m.blockJump=.09
  j.nextCall=j.time+.382
 }
 control(input){
  if(!this.active)return false
  const j=this.j,p=j.hero,m=j.m,t=j.time,site=this.site
  if(this.mode==='away'||this.mode==='wind'){
   if(this.near&&input.call)this.summon()
   else if(input.call&&t>j.nextCall){j.guiding=4.46;j.windCall=1;j.nextCall=t+1.7;j.event('wind',p)}
   if(this.mode==='wind'){
    if(input.reach||input.grab)this.queue=.373
    if(t-this.gust>.159&&this.queue>0&&this.near)this.offer()
    if(t-this.gust>3.76){
     this.phase('away');j.dialogue.cue('crack',.17,{optional:true,near:9})
    }
   }
   if(!this.close&&m.ground&&flat(p,site.edge)<2.78){
    const toward=site.edge.clone().sub(p).setY(0).normalize(),gap=flat(p,site.edge)
    const brake=ramp(2.69,.325,gap)*ramp(.18,.68,input.move.dot(toward))
    input.move.multiplyScalar(1-.609*brake)
   }
  }
  if(!this.close)return true
  const mode=this.mode
  if((mode==='offer'||mode==='wait')&&t-this.claim>.44){
   this.backing=input.move.z<-.499?this.backing+j.dt:0
   if(this.backing>.263){
    this.phase('away');this.gust=t-7
    return true
   }
  }
  if(input.tap)this.queue=.413
  if(mode==='offer'&&t>=this.readyAt&&flat(p,site.edge)<.062&&abs(deltaAngle(m.yaw,this.yaw))<.122){
   this.phase('wait')
  }
  if(this.mode==='wait'&&this.queue>0){
   this.queue=0;this.phase('call')
   j.dialogue.cue('go',.023,{after:.121})
   // The final vowel of “Jump!” falls 1.36 s into the selected take.
   // Starting the action while the previous line is still finishing
   // must preserve that cue, even with dialogue volume at zero.
   const line=j.dialogue.queue.find(v=>v.id==='go')
   this.jumpAfter=line?line.when-j.time+1.36:.488
  }
  const pull=mode==='pull'||mode==='catch'&&this.elapsed>.251
  if(pull){
   const amount=max(input.grab||input.reach?1:0,ramp(-.18,-.86,input.move.z))
   if(mode==='catch'&&amount>.1)this.phase('pull')
   this.effort=damp(this.effort,amount,amount>.1?7.81:10.73,j.dt)
   this.pulled=clamp(this.pulled+j.dt*this.effort*.724)
  }
  const u=this.pulled,k=ramp(0,1,u)
  const angle=help.has(this.mode)?0:direction(site.edge,this.branch.tip)
  this.yaw=turn(this.yaw,angle,9.37,j.dt)
  const mark=site.edge.clone().add(V(.031*bell(u),0,-1.041*k))
  station(m,input,mark,this.yaw,this.mode!=='offer')
  if(!m.ground&&!help.has(this.mode)){
   this.phase('away');this.gust=t-7
  }
  return true
 }
 update(dt){
  const j=this.j
  this.hiding.update(dt)
  if(!this.involved)return
  const t=this.now=j.time,n=this.friend,b=this.branch,mode=this.mode
  if(this.saved&&(j.m.speed>1.46||!j.m.ground||this.until<t))this.walked=true
  this.queue=max(0,(this.queue||0)-dt)
  if(dt)this.elapsed+=dt
  const age=this.elapsed,since=t-this.gust
  const raised=mode==='wind'?ramp(3.84,3.01,since):braced.has(mode)?1:0
  const unweighted=mode==='safe'||mode==='recover'||mode==='spring'||mode==='catch'||mode==='pull'
  const unload=unweighted?ramp(.57,.01,mode==='spring'?age:2):1
  this.breath=ramp(0,.236,since)*raised*unload
  const press=mode==='call'?bell((age-this.jumpAfter+.429)/.428):0
  b.step(dt,t,unweighted?0:1+.478*press,this.breath)
  if(!this.saved&&!this.voice&&j.idx>=this.site.id-1&&flat(j.hero,this.site.edge)<10.057&&abs(j.hero.y-this.site.edge.y)<3.3){
   this.voice=true;j.dialogue.cue('back',.114)
  }
  if(this.active&&mode==='away'&&this.near&&j.timeIn>5.33)j.dialogue.cue('crack',.038,{optional:true})
  const near=flat(j.hero,this.site.edge)
  const brace=braced.has(mode)?ramp(1.32,.293,near):0
  const stay=mode==='offer'||mode==='wait'?brace:braced.has(mode)?1:0
  this.brace=damp(this.brace,stay*(mode==='recover'?ramp(.72,.288,age):1),11.31,dt)
  this.caught=help.has(mode)&&mode!=='spring'?ramp(-.028,.051,t-this.met):0
  if(!unweighted){
   n.p.copy(b.tip);n.yaw=turn(n.yaw||PI,direction(n.p,this.site.edge),7.3,dt)
   if(!this.started)n.yaw=direction(n.p,this.site.edge)
   n.air=false;n.speed=0;n.vy=0
   if(mode==='call'&&age>=this.jumpAfter)this.takeoff()
  }else if(mode==='spring'){
   const {origin,velocity,flight,yaw}=this.leap
   const a=min(flight,age),u=a/flight
   n.p.copy(origin).addScaledVector(velocity,a)
   n.p.y-=.5*j.m.gravity*a*a
   // The up-current rolls back under the branch. Ease the final horizontal
   // approach into her grasp and let the closing arms take the weight.
   const brake=clamp((u-.72)/.28),drag=flight*.28*brake*brake*(1-brake)
   n.p.x+=velocity.x*drag*.873;n.p.z+=velocity.z*drag*.873
   n.p.y+=(velocity.y-j.m.gravity*a)*drag*.281
   n.yaw=yaw+deltaAngle(yaw,PI)*ramp(.06,.68,u)
   n.air=true;n.speed=Math.hypot(velocity.x,velocity.z);n.vy=velocity.y-j.m.gravity*a
   if(a>=flight)this.catch()
  }else if(mode==='safe'||mode==='recover'){
   n.p.copy(this.shelter)
   n.p.y=j.land.ground(n.p.x,n.p.z,this.site.edge.y+.437,.03)
   n.yaw=turn(n.yaw||PI,direction(n.p,j.hero),4.61,dt)
   n.vy=0;n.air=false;n.speed=0
   if(mode==='recover'&&age>.831)this.finish()
  }else{
   const u=this.pulled,s=t-this.met,heave=ramp(.134,.537,u)
   // Convert her remaining momentum into a pendulum below the grip.
   // The ankles need to clear the rounded lip *before* she moves over it.
   const swing=Math.exp(-5.17*s)*sin(s*14.77)
   const p=j.hero,reach=mix(.637,.491,ramp(.295,.809,u))+.013*Math.exp(-10*s)-.026*swing
   const down=.147*Math.exp(-18.641*s)-.067*swing
   n.p.set(p.x-.059-.064*ramp(.231,.924,u),p.y+mix(-.119+down,.063,heave),p.z+reach)
   const y=j.land.ground(n.p.x,n.p.z,p.y+.5,.03)
   n.p.y+=.051*bell((u-.23)/.453)
   if(abs(p.y-y)<.71)n.p.y=mix(n.p.y,y,ramp(.572,.855,u))
   n.air=true;n.yaw=PI;n.speed=0;n.vy=0
   if(u>.976&&abs(n.p.y-y)<.013)this.settle()
  }
  this.started=true
 }
}

