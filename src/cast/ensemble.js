import {V,PI,sin,cos,max,abs,ramp,mix,clamp,deltaAngle,atan2,direction,flat,bell} from '../math.js'
import {offset} from '../play/land.js'
import {endangered,steady,offeredHand,joinHands,hiding,hearFriend,relay} from './friends.js'
import {watch,goodbye} from './watch.js'
import {expression} from './moods.js'
import {Marut} from './marut.js'
import {meetStroke} from './contact-skin.js'
import {ForestCast} from './forest.js'
import {Actor} from './actor.js'
import {loadCostume} from './body.js'
import {supply} from './hero-data.js'
import {Possessions} from './items.js'
import {Sunwing} from './sunwing.js'
import {offerPalm,watchPlume} from './plume.js'
import {Wildlife} from './wildlife.js'
import {cradle} from './cradle.js'
import {blessing,brace} from './blessing.js'
import {performLine} from '../play/dialogue.js'

function gaze(actor,other){
 const p=actor.root.position,a=actor.root.rotation.y
 const x=deltaAngle(a,direction(p,other))
 const y=atan2(p.y+actor.eye-other.y,max(.18,flat(p,other)))
 return {lookX:clamp(x,-1.22,1.22),lookY:clamp(y,-.77,.67)}
}
// The eyes pick up the incoming load a little before the head. Next
// frame's reach is predicted from the vertical speed along the same arc.
function followPass(actor,state,basket,u,amount,lead=.074){
 if(amount<=.001)return
 const q=basket.model.position.clone()
 q.y+=.057+lead*(u>=0&&u<1?2.315*(1.-2*u):0.)
 const a=gaze(actor,q)
 const level=clamp(a.lookY-.106*(state.crouch||0),-.641,.674)
 const horizontal=clamp(a.lookX,-.611,.611)
 state.lookX=mix(state.lookX||0,horizontal,amount)
 state.lookY=mix(state.lookY||0,level,amount)
 const dy=level-(actor.lookY||0)
 state.gazeX=mix(state.gazeX??state.lookX*.16,horizontal*.209,amount)
 state.gazeY=mix(state.gazeY??-state.lookY*.19,clamp(-.18*level-.61*dy,-.224,.204),amount)
 state.wide=max(state.wide||0,amount*.714)
}
export class Ensemble{
 // Start asset transfers and the single wildlife decoder alongside the valley.
 // Add actors to the scene and bind their materials in the original order.
 static async prepare(){
  const family=['anjana','kesari','troop','knots','rakshasa']
  const [models]=await Promise.all([Wildlife.prepare(),supply(),...family.map(loadCostume)])
  return models
 }
 constructor(set,emit){
  this.set=set;this.film=set.film;this.emit=emit;this.troop=[]
  this.l=set.land;this.props=new Possessions(set)
  this.marut=new Marut(set)
 }
 async load(models){
  const make=(role,i)=>Actor.make(role,this.film.light,this.film.scene,i)
  this.hero=await make('bal')
  this.ma=await make('anjana')
  this.father=await make('kesari')
  for(let i=0;i<3;i++)this.troop.push(await make('troop',i))
  await this.marut.load()
  this.forest=await new ForestCast(this.set,this.emit).load()
  this.butterfly=new Sunwing(this.set)
  this.life=new Wildlife(this.set).populate(models)
  return this
 }
 update(j,t,dt,opening=false){
  const {hero,ma,father,troop,l}=this,m=j.m,p=m.p,w=j.current,a=j.animation
  const intro=opening||j.openingTurn<.82&&w.id===0
  const needMa=p.distanceTo(l.ma)<31,needBaba=flat(p,j.companion.p)<37||w.part==='return'&&w.kind!=='greet'
  const meet=flat(p,j.companion.p),near=flat(p,j.mother.p)
  ma.root.visible=needMa&&!opening;father.root.visible=needBaba
  // Establish all collision origins before posing anyone. On a
  // checkpoint load the unposed neighbours would still be at (0,0,0).
  ma.root.position.copy(j.mother.p);father.root.position.copy(j.companion.p)
  for(const [i,child] of troop.entries()){
   child.root.position.copy(j.troop[i].p)
   child.root.visible=child.root.position.distanceTo(p)<28&&(w.kind==='tag'||w.part==='home'&&w.id>6||w.part==='return'||j.canopy.show(i))
  }
  const list=this.castList??=[hero,ma,father,...troop]
  for(const person of list){person.tail.land=l;person.tail.cast=list}
  const foot=(side,q)=>{const ground=l.surface(q.x,q.z,p.y+.24,.16);q=q.clone();q.y=ground.y;this.emit('step',q,{mat:ground.mat,side,energy:clamp(.24+m.speed*.131)})}
  const angle=opening?PI-.43:m.yaw
  const parent=direction(V(),j.mother.p)
  const openingTurn=w.id===0&&!opening?ramp(.426,1.588,j.intro)*ramp(.782,.142,j.openingTurn):0
  let heroYaw=angle
  if(opening||j.time<=dt*1.1||j.idx!==0)this.firstTurn=null
  if(openingTurn>0){
   const stage=this.firstTurn??={yaw:angle,axis:deltaAngle(angle,parent)}
   stage.axis+=deltaAngle(stage.axis,parent-angle)
   const want=angle+stage.axis*openingTurn
   stage.yaw+=clamp(deltaAngle(stage.yaw,want),-dt*8.15,dt*8.15)
   heroYaw=stage.yaw
  }else if(this.firstTurn){
   const stage=this.firstTurn,remaining=deltaAngle(stage.yaw,angle)
   stage.yaw+=clamp(remaining,-dt*11.42,dt*11.42)
   heroYaw=stage.yaw
   if(abs(remaining)<.084)this.firstTurn=null
  }
  const basket=this.props.basket
  hero.place(p,heroYaw)
  if(m.rootHeight!=null&&m.mode==='free')hero.root.position.y=m.rootHeight
  const heroState=j.heroPose()
  // The motor keeps its upright reference for collisions. Turn the
  // performer about the belt, before solving the tail in world space.
  const roll=heroState.branch?.roll||0
  hero.root.rotation.z=roll
  if(roll){
   const pivot=hero.b.hips.home.y*hero.scale
   const shift=pivot*sin(roll)
   hero.root.position.add(V(shift*cos(heroYaw),pivot*(1-cos(roll)),-shift*sin(heroYaw)))
  }
  if(j.arrival&&!opening&&w.id===0&&j.intro<1.592)heroState.arrival=j.arrival
  if(this.firstTurn&&m.ground&&m.speed<.14&&openingTurn>.0001){
   const take=j.intro<1.592
   const span=this.firstTurn.axis*(take?1:-1)
   const arc=clamp(deltaAngle(take?angle:parent,heroYaw)/span)
   if(Math.abs(span)>.31)heroState.footTurn={arc,span}
  }
  heroState.perch=opening?1:w.id===0?ramp(1.05,.17,j.intro)*ramp(1.2,.11,m.speed):0
  if(intro&&!opening){
   const u=j.intro
   const attention=ramp(.34,1.22,u)*ramp(.84,.094,j.openingTurn)
   const watch=gaze(hero,offset(j.mother.p,0,1.076,0))
   heroState.lookX=mix(-.275+.336*bell(u/.94),clamp(watch.lookX,-.61,.71),attention)
   heroState.lookY=mix(.151-.46*bell(u/.99),watch.lookY+.34*bell((u-1.66)/.91),attention)
   heroState.ask=.24+.39*bell((u-.35)/1.53)
   heroState.joy=.52+.31*ramp(1.32,2.27,u)
   if(u>2.6){
    const high=bell((u-3.68)/1.62)*attention
    heroState.lookY-=.473*high
    heroState.lookX-=.585*high
    heroState.gazeY=.022+.113*high;heroState.gazeX=-.087*high
    heroState.pointUp=ramp(3.64,4.35,u)*ramp(5.58,4.83,u)*attention
    heroState.leanIn=-.081*high
    heroState.blink=.89*bell((u-3.21)/.176)
   }
   if(u>.84&&m.speed<.74){
    heroState.gesture='ask';heroState.amount=ramp(1.16,1.81,u)*ramp(2.97,2.37,u)
   }
  }
  if(!opening&&w.id===0)heroState.tailEase=ramp(.45,1.33,j.intro)*ramp(.82,.19,j.openingTurn)
  steady(j,heroState,hero)
  hearFriend(j,hero,heroState)
  if(basket.pitchAt!=null){
   const touch=j.time-basket.pitchAt-.472
   if(touch>0&&touch<.37){
    const load=bell(touch/.37)*(1.-touch/.37)
    heroState.crouch=(heroState.crouch||0)+.338*load
    heroState.leanIn=(heroState.leanIn||0)+.087*load
    heroState.lookY=mix(heroState.lookY||0,.451,load)
   }
  }
  if(a?.tag===2){
   const age=j.time-a.when
   const catchTime=age-a.mark*a.duration
   const amount=ramp(.073,.333,age)*ramp(.683,.473,catchTime)
   followPass(hero,heroState,basket,catchTime/.472,amount)
   heroState.joy=max(heroState.joy||0,.963*ramp(.347,.517,catchTime))
  }
  if(!opening){
   this.props.garden.prepare(j,hero,heroState)
   watchPlume(j,hero,heroState,this.props.tokens)
  }
  this.marut.prepare(heroState,j,hero,t,dt)
  heroState.attachment=()=>{
   basket.step(j,this,t,dt,opening)
   heroState.gripPoints=basket.grips.hero
   if(!opening)this.props.harvest.reach(j,t,hero,heroState)
   this.life.prepared=!opening&&cradle(this.life,j,hero,heroState,t,dt)
   heroState.atHip=basket.belt;heroState.raiseElbow=basket.elbow
   this.marut.attach(heroState,hero)
   offeredHand(j,heroState)
   if(!opening){
    offerPalm(j,hero,heroState,this.props.tokens)
    this.props.garden.reach(j,hero,heroState)
   }
  }
  heroState.step=foot
  if(opening){
   Object.assign(heroState,{gesture:'curious',joy:.54+.19*sin(t*1.02),ask:.35+.21*sin(t*.71),
    amount:.29,wide:.29,lookX:-.331+.126*sin(t*.75),lookY:.144+.061*sin(t*.92),gazeX:-.136-.03*sin(t*.69),gazeY:-.078+.024*cos(t*.81),open:.104+.058*sin(t*2.89)})
  }
  if(!opening){expression(j,heroState);performLine(j,'Hanuman',heroState)}
  if(j.origin){
   const o=j.origin
   if(o.p)hero.place(o.p,o.yaw)
   o.perform(heroState,hero)
  }
  hero.pose(t,dt,heroState)
  this.marut.finish(hero,j,t)
  const offer=this.exchange=basket.offering,receive=this.receipt=basket.receipt
  this.butterfly.update(j,hero,t,opening)
  if(j.origin)j.origin.wings?.(this.butterfly)
  if(needMa){
   const home=w.id===0
   const wants=near<3.29&&w.kind==='give'
   const returning=w.kind==='give'&&near<4.88
   const response=watch(ma,j.mother,j,t,dt,!!offer||intro||returning,!!receive)
   ma.place(j.mother.p,response.yaw)
   const reach=home&&intro||wants||w.part==='breeze'&&j.timePart<2.1
   // Rise as he sets off so their eyelines remain distinct through
   // the orbit. Shifting forward first brings her hips over her feet.
   const rise=home?ramp(5.831,7.208,j.intro):0
   const kneel=home?ramp(6.6,2.14,near)*(1-rise):(w.kind==='give'||receive)?ramp(3.43,1.22,near):0
   const eye=offset(p,0,1.08,0)
   const state={...gaze(ma,eye),kneel,leanIn:offer?.032*bell((j.intro-1.42)/1.146):0,joy:.66,ask:reach?.61:.3,
    gesture:reach?'ask':'wave',amount:reach?1:max(goodbye(j),response.wave*.718)}
   if(!intro&&!reach&&!receive){
    state.footTurn=response.footTurn
    state.joy=.363+.416*response.smile+.069*sin(2.16*t)
    state.ask=.129+.281*response.smile
    state.leanIn=.056*response.nod
    state.blink=.79*bell(((t+1.757)%7.61-.36)/.219)
    if(state.footTurn)state.step=(side,q)=>this.emit('step',q,{mat:'dirt',side,energy:.205})
   }
   state.lookY=clamp(atan2(1.47-.43*kneel-eye.y,max(.35,near)),-.71,.56)+(intro||reach?0:.146*response.nod)
   if(offer){
    state.lookY+=.115+.21*bell((j.intro-1.22)/1.07)
   }
   if(home&&intro&&j.intro>3.1){
    const k=j.intro
    state.lookY-=.182*bell((k-4.1)/1.55)
    state.lookY+=.148*bell((k-5.32)/.885)
    state.gesture=rise>0?'wave':'';state.amount=.64*ramp(.42,.963,rise)
    state.lookX-=.272*bell((k-4.31)/1.431)
    state.blink=.79*bell((k-5.302)/.17)
    state.leanIn=.097*bell((k-5.1)/1.983)+.116*bell((k-5.706)/1.099)
    state.joy=.749+.174*bell((k-4.37)/1.46)
   }
   if(receive){
    state.lookY=mix(state.lookY,.58,bell((receive.k-.07)/.88))
    state.gesture='ask';state.amount=.15+.63*(1-receive.k)
    state.joy=.9;state.ask=.47
   }
   if(j.listening)j.lesson.motherPose(state)
   state.gripPoints=basket.grips.ma
   if(ma.lastPose==null||t-ma.lastPose>.3||t<=ma.lastPose)ma.kneel=kneel
   ma.lastPose=t
   if(!opening)performLine(j,'Anjana',state)
   ma.pose(t,dt,state)
  }
  if(needBaba){
   const c=j.companion
   const pat=a?.item?.kind==='greet',greet=meet<3.55&&w.kind==='greet'||pat,fast=c.speed>1.3
   const still=c.speed<.085&&!c.air&&!(meet<5.37&&w.kind==='greet')&&w.part!=='return'
   const response=watch(father,c,j,t,dt,false,!still)
   father.place(c.p,response.yaw)
   const lookAt=offset(p,0,1,0)
   const state={...gaze(father,lookAt),speed:c.speed,kneel:w.kind==='greet'?.81*ramp(5.68,3.54,meet):0,joy:.64,open:greet?.41:.11,gesture:greet?'ask':fast?'':'wave',amount:.72}
   state.ground=!c.air;state.vy=c.vy;state.landing=c.landing
   state.crouch=c.load||0;state.turn=fast?c.bank:0
   if(!greet&&!fast){
    state.footTurn=response.footTurn
    state.amount=max(.766*response.wave,w.kind==='greet'?.683*bell((j.timeIn-.118)/2.057):0)
    state.joy=.427+.216*response.smile;state.lookY+=.103*response.nod
   }
   if(pat){
    const u=clamp((j.time-a.when)/a.duration)
    state.blessing=u
    blessing(hero,u,state)
   }else if(fast){
    state.lookX=clamp(state.lookX,-.84,.84)*max(ramp(.03,.8,sin(j.time*2.17)),ramp(.84,.21,j.time-(c.glance??-5)))
    state.lookY=-.05;state.joy=.92;state.open=.154+.154*(.5+.5*sin(c.skip))
   }
   if(greet||w.kind==='greet')brace(father,state,pat?clamp((j.time-a.when)/a.duration):0,pat?0:ramp(6.26,4.412,meet))
   state.groundAt=q=>l.ground(q.x,q.z,c.p.y+.19,.12)
   if(!opening)state.step=(side,q)=>this.emit('step',q,{mat:l.surface(q.x,q.z,c.p.y+.32,.049).mat,side,energy:.426+.21*ramp(1.81,6.52,c.speed)})
   if(!opening)performLine(j,'Kesari',state)
   father.pose(t,dt,state)
  }
  for(let i=0;i<3;i++){
   const h=troop[i],n=j.troop[i],range=n.p.distanceTo(p)
   if(!h.root.visible)continue
   const winner=j.lane===i&&w.part==='tag'
   h.place(n.p,n.yaw)
   const speed=n.speed
   const waiting=w.kind==='tag'&&i===j.lane+1
   const watching=!(winner||waiting||n.air)
   const pose={speed,joy:.91,open:.43+.21*sin(t*6+i),ground:!n.air||!!n.stepDown,vy:n.vy,landing:n.landing,crouch:.78*n.impact+(n.crouch||0),
    turn:.12*sin(t*5+i),lookX:n.look||0,lookY:range<3.61?-.26:0,ask:!winner&&speed<.85?.52:.14,
    carry:winner?'basket':'',gesture:watching&&speed<.83?'cheer':winner&&speed<.6?'curious':'',amount:.61}
   if(watching&&speed<.83){
    const greeting=bell((j.timeIn-.327*i-.137)/1.425)
    const cheer=bell((((t+2.53*i)%6.85)-.274)/1.33)
    const excitement=max(greeting,cheer)
    pose.amount=.646*excitement
    pose.joy=.581+.352*excitement
    pose.open=.073+.394*excitement
   }
   if(j.race?.swipe&&i===0&&j.timeIn<.87){
    const snatch=ramp(.29,.464,j.timeIn)*ramp(.773,.517,j.timeIn)
    pose.crouch=.087*snatch+.42*n.impact;pose.leanIn=.177*snatch;pose.ask=.64
   }
   if(w.part==='tag'||i===2&&basket.pitchAt!=null&&w.kind==='greet')relay(j,h,pose,i,basket.grips['runner'+i],basket.pitchAt)
   if(i===2&&a?.tag===i){
    const time=j.time-a.when-a.duration*a.mark
    const weight=ramp(-.381,-.154,time)*ramp(.613,.393,time)
    followPass(h,pose,basket,time/.472,weight,.042)
   }
   pose.groundAt=q=>l.ground(q.x,q.z,n.p.y+.16,.078)
   if(range<14)pose.step=(side,q)=>this.emit('step',q,{mat:'leaves',side,energy:.31})
   if(i===1&&j.canopy.show(1))endangered(j,h,pose)
   if(i!==1&&j.canopy.show(i))hiding(j,h,pose,j.canopy.hiding.spots[i/2])
   performLine(j,['Jambu','Pilu','Tindu'][i],pose)
   pose.gripPoints??=basket.grips['runner'+i]
   h.pose(t,dt,pose)
  }
  if(j.canopy.close){
   joinHands(j,hero,troop[1]);troop[1].root.trim.changed=true
  }
  if(a?.tag===0||a?.tag===1)hero.tag(troop[a.tag],clamp((j.time-a.when)/a.duration))
  this.props.update(j,this,t,dt,opening)
  this.life.update(j,this,t,dt)
  this.forest?.update(j,t,dt,opening,hero)
  if(!opening&&j.trial?.live)meetStroke(j,this,dt)
  const subjects=this.forest?.live?[...list,this.forest.live]:list
  this.film.light.contacts(subjects,[this.life.fawn,this.life.doe,...this.life.graze,...this.life.peacocks])
 }
}
