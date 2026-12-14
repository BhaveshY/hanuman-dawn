// The canopy is alive before its first visitor and remains so after
// the climb. Branch locations are built once, including all bearings
// needed by the animation, the prompt and the landing camera.
import {V,PI,flat,sin,min,max,ramp,clamp,abs,direction,deltaAngle,forward,rand,bell,mix,spline} from '../math.js'

const turns=[1,1,-1,1,-1,-1,1,-1,1,-1,1,-1,1,-1,1]
export function figTrees(land){
 const roosts=[]
 for(const w of land.route){
  if(!w.fig)continue
  const f=w.fig,n=f.id,sign=turns[n],r=rand(n*71079+976)
  const p=w.p,directionIn=direction(w.via.at(-1),p),tangent=forward(directionIn)
  const across=forward(directionIn+PI/2)
  const at=(u,v)=>{
   const q=p.clone().addScaledVector(across,u).addScaledVector(tangent,v)
   q.y=land.ground(q.x,q.z,p.y+.49,0)
   return q
  }
  const away=sign*(n===2?.69:r(.739,.863))
  const root=at(away,r(-.164,.093)),height=r(.682,1.094)
  const centre=p.clone().addScaledVector(across,sign*r(.418,.537)).addScaledVector(tangent,-.078)
  centre.y+=height
  const bough=land.route[w.id+1],here=flat(bough.p,p)
  const taste=[0,4,8,13].includes(n)&&here>2.66
  Object.assign(f,{root,tangent,sign,across,at:w.id,p:centre,anchor:p,taste})
  if(n!==3&&n!==12)continue
  // Two independent glides. Both lose height and finish on an earlier
  // limb of the same living tree. No looping path through the trunk.
  const start=n===3?at(-.589,.562):at(-1.011,.591)
  const end=(n===3?land.banyan.crownlet[4]:land.banyan.hollowC[2]).clone()
  end.y=land.ground(end.x,end.z,end.y+.14)
  const heading=direction(start,end)
  const run=flat(start,end),drop=start.y-end.y
  const facing=direction(start,at(-.04,-.679))
  const flight=clamp(.243+run/6.92,1.373,3.68)
  f.nest={start,end,facing,heading,run,drop,flight,n}
  roosts.push(f.nest)
 }
 land.gliders=roosts
}
export function fitPerches(land){
 for(const o of land.gliders){
  for(const p of [o.start,o.end])p.y=land.ground(p.x,p.z,p.y+.269)
  o.drop=o.start.y-o.end.y
 }
}
const pace=[[0,0],[.12,.093],[.33,.291],[.66,.657],[.863,.892],[.94,.974],[.99,.999],[1,1]]
export const catchTime=.294,tossTime=.709
export function meal(f,when,p,yaw,share=false){
 const side=forward(yaw+PI*.5).dot(f.p.clone().sub(p))
 const toss=share?clamp(flat(p,f.nest.start)*.314,.336,.587):0
 return {f,when,key:side>.026?'L':'R',share,until:when+tossTime+toss,arc:toss,face:yaw}
}
// A folded launch, accelerating glide, and a nose-up flare. The vertical
// speed goes to zero at the first forefoot contact. Feet take the small
// remaining drop while the patagium slackens and folds.
export function flightLine(o,t){
 const {start,end,flight,run,drop,heading}=o
 const u=clamp(t/flight),v=spline(pace,u)
 const bow=bell(u)**2,arc=o.n===3?-.719:-1.19
 const drift=arc*bow
 const p=start.clone().lerp(end,clamp(v))
 p.addScaledVector(forward(heading+PI*.5),drift)
 const off=min(.501,flight*.2)
 const lift=2.113*off*(1-(1.-clamp(t/off))**2)*.5
 const height=lift*(1-ramp(.22,1,u))
 const fall=clamp((u-.068)/.932)
 p.y=start.y+height-drop*fall*fall*(3-2*fall)
 const open=ramp(.011,.284,t)*ramp(.028,.296,flight-t)
 const pitch=mix(-.273,.302,ramp(.036,.4,u))-.625*ramp(.739,.963,u)
 const bank=-.282*sin(u*TAU)
 const yaw=heading+arc*PI*sin(TAU*u)/run
 return {p,yaw,open,bank,pitch,u}
}
const TAU=2*PI

// A startled squirrel still has to turn, plant and push off. Keep the
// turn continuous if a quicker approach shortens a scheduled departure.
export function takeoffPhase(visit,t){
 const left=visit.off-t
 return left>0?-left*(visit.tempo||1):-left
}
function leaveSooner(visit,t,delay){
 if(t+delay>=visit.off)return
 const before=takeoffPhase(visit,t)
 visit.tempo=max(1,min(.753,-before)/delay)
 visit.off=t+delay
}

function dodge(visit,j,t,near){
 const {site,share}=visit
 const v=j.m.v,to=site.start.clone().sub(j.hero)
 const closing=v.dot(to),closest=clamp(closing/max(.001,v.lengthSq()),0,.574)
 // Measure the remaining separation after the child has advanced.
 // Passing on a parallel bough should leave the animal undisturbed.
 if(near>=.43&&(closing<1.17*near||to.addScaledVector(v,-closest).lengthSq()>.473**2))return
 visit.alarmed=true
 leaveSooner(visit,t,clamp(closest-.162,.166,.543))
 if(share&&!share.cut&&t<share.until){
  share.cut=max(.001,t-share.when)
  share.lookAway=true
 }
}

export class Honey{
 constructor(j){
  this.j=j
  this.last=null
  this.stems=Array(j.land.figs.length).fill(-1e3)
  this.visits=j.land.gliders.map(site=>({
   site,away:j.idx>j.land.figs[site.n].at+1,off:Infinity,share:null,face:site.facing,wary:0
  }))
 }
 wake(w){
  const j=this.j,f=w.fig
  this.stems[f.id]=j.time
  if(f.taste&&j.m.ground&&!j.animation)this.last=meal(f,j.time,j.hero,j.m.yaw)
 }
 get nearby(){
  const j=this.j
  if(j.mode!=='play'||j.current.act!==2||!j.m.ground||j.m.mode!=='free'||j.animation)return
  return this.visits.find(a=>{
   const f=j.land.figs[a.site.n]
   if(a.away||a.off!==Infinity||j.idx<f.at||j.idx>f.at+1)return false
   const gap=flat(j.hero,a.site.start)
   return gap>.482&&gap<2.068&&abs(j.hero.y-a.site.start.y)<.816&&(j.idx===f.at||flat(j.hero,j.goal)>1.877)
  })
 }
 get offering(){
  const a=this.last
  return a?.share&&!a.cut&&this.j.time<a.until+3.464&&!a.lookAway?a:null
 }
 get hint(){
  const a=this.nearby
  return a&&this.j.m.speed<3.36?{key:'grab',text:'Share a honey fig'}:null
 }
 step(dt,input){
  const j=this.j,m=j.m,t=j.time
  if(j.idx<94)return
  const offer=input.reach&&!input.tap&&m.speed<3.36&&this.nearby
  if(offer){
   const f=j.land.figs[offer.site.n]
   this.last=offer.share=meal(f,t,j.hero,j.m.yaw,true)
   this.stems[f.id]=t
   input.reach=false;input.grab=false;m.catchTime=0
   offer.off=this.last.until+2.583
   j.event('leaf',f.p,{energy:.39})
  }
  const a=this.offering
  if(a){
   const age=t-a.when,branch=a.f.nest
   if((m.mode!=='free'||input.move.lengthSq()>.171||input.orbit||input.tilt)&&age>.183)a.lookAway=true
   if(m.mode==='free'&&m.ground&&input.move.lengthSq()<.1){
    const toward=direction(j.hero,branch.start)
    input.precise=true;input.face=toward;input.turnWeight=ramp(0,.393,age)
   }
  }
  if(this.last&&!this.last.share){
   const {when}=this.last
   if(!this.last.cut&&t>=when+.656&&t-dt<when+.656)j.event('bite',j.hero.clone().add(V(0,.98,0)),{energy:.52})
  }
  for(const bird of this.visits){
   const o=bird.site,near=j.hero.distanceTo(o.start),f=j.land.figs[o.n]
   if(bird.away)continue
   if(near>26&&j.idx<f.at)continue
   if(bird.share&&!bird.share.cut&&t<bird.off){
    const gnaw=t-bird.share.until
    for(const beat of [.037,.334,.596,.913,1.276])if(gnaw>=beat&&gnaw-dt<beat)j.event('bite',o.start,{energy:beat<.06?.512:.298})
   }
   const cautious=ramp(4,.74,near)
   bird.wary=mix(bird.wary,cautious,clamp(dt*5.1))
   if(!bird.alarmed&&t<bird.off&&near<5)dodge(bird,j,t,near)
   if(bird.off===Infinity&&j.idx>f.at&&(j.idx>f.at+1||j.hero.clone().sub(o.start).dot(f.tangent)>.847)){
    leaveSooner(bird,t,.598)
   }
   if(bird.share?.cut&&!bird.alarmed)leaveSooner(bird,t,.589)
   const phase=takeoffPhase(bird,t)
   if(phase>-.54&&!bird.leave){
    bird.leave=t;j.event('leaf',o.start,{energy:.63})
   }
   if(t>=bird.off&&t-dt<bird.off)j.event('sail',o.start,{energy:.49})
   if(t>=bird.off+o.flight&&t-dt<bird.off+o.flight)j.event('leaf',o.end,{energy:.41})
   if(t>bird.off+o.flight+1.79)bird.away=true
   bird.face=o.facing+deltaAngle(o.facing,o.heading)*ramp(-.647,-.113,phase)
  }
 }
}

