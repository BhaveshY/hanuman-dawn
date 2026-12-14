import {makeStage,bodies} from './contact-stage.mjs'
// Pure control experiment. This never writes position, flags, checkpoints or time.
import {V,PI,flat,abs,rand,forward,direction} from '../src/math.js'
import {Journey} from '../src/play/journey.js'
import {blank} from '../src/play/motor.js'
import {chapter} from '../src/play/story.js'

export const fields=(v,d=1)=>v.map(n=>+n.toFixed(d)).join('/')
export class Walker {
 constructor({jitter=0,slow=0}={}){this.jitter=jitter;this.slow=slow;this.random=rand(201);this.lastLeap=-1;this.previous=blank();this.t=0}
 intent(s,dt=1/60){
  const u=blank(),p=V(...s.p),goal=V(...s.target),to=V(...s.guide)
  const {kind:k,motion:q,ground:land,i,chapterTime:time}=s
  if(this.idx!==i){this.idx=i;this.start=time;this.across=false;this.pause=0}
  const elapsed=time-this.start
  this.t+=dt
  const gap=flat(p,goal),d=flat(p,to),h=goal.y-p.y,heading=direction(p,to)
  const run=k==='tag'||k==='guide'||d>7
  const near=gap<.86
  const via=to.distanceToSquared(goal)>.001
  let directionInput=heading
  let power=1
  const tap=()=>{if(time-this.lastLeap>.42&&land){u.tap=true;u.jump=true;this.lastLeap=time}}
  u.run=run
  if(q!=='branch')this.caughtAt=null
  switch(q){
   case 'branch':
    this.caughtAt??=time
    if(time-this.caughtAt>1.1&&s.tip?.key==='branch'){
     if(h<-.94)u.grab=u.reach=true
     else u.jump=u.tap=true
    }
    return u
   case 'back':return u
   case 'root':u.up=1;u.grab=true;u.jump=true;return u
   case 'swing':u.grab=s.sw<.16;u.tap=!u.grab&&this.previous.grab;return u
   case 'lift':u.jump=true;return u
   case 'sun':return u
  }
  if(s.state!=='play')return u
  if(s.listen){
   u.run=false
   u.call=s.listen.ready&&!s.listen.call
   return u
  }
  if(s.canopy?.active){
   const b=s.canopy
   u.run=false
   if(b.phase==='away'){
    if(b.ready)u.call=true
    else{u.move.copy(forward(heading));u.up=1;if(s.tip?.key==='jump')tap()}
   }else if(b.phase==='wind'||b.phase==='pull'||b.phase==='catch')u.grab=true
   else if(b.phase==='wait')tap()
   return u
  }
  if(s.trial?.live){
   const b=s.trial,f=s.arts,echo=b.decoys&&b.wind
   const near=b.range<b.stride+.107,closing=b.range>2.612
   if(b.won){u.run=false;return u}
   if(echo)u.call=true
   if(b.ring&&!b.ring.spent&&b.ring.radius+.48>flat(p,V(...b.ring.p))-.83||b.mode==='flight'&&b.stage>.879)tap()
   const charging=b.ward||b.mode==='brace'||b.mode==='rush'||b.mode==='gather'
   const dodge=b.mode==='dart'&&b.range<3.41||b.mode==='rush'&&b.range<4.53
   if(dodge&&b.wind)u.call=true
   u.run=closing
   const gather=charging||f.pose==='gather'||b.range>2.265&&b.kind!==0
   const turn=f.pose==='gather'&&f.power>.871
   u.wield=f.pose==='draw'||f.pose==='gather'?!!this.heavy&&!turn:false
   if(!f.pose&&!echo&&!b.air&&(b.ready||b.range<(b.ward?4.92:gather?2.894:2.012))&&!this.previous.wield){
    u.strike=true;u.wield=true;this.heavy=!!gather
   }
   if(dodge&&!b.wind)u.move=forward(heading-PI*.5)
   else if(!near&&!b.air&&(!b.ward||closing))u.move=forward(heading)
   u.up=u.move.length()
   return u
  }
  if(k==='fruit'){
   if(near){power=0;u.grab=true;if(i===1||i===9)tap()}
   if(i===2&&gap<4.19&&gap>1.27&&h>.46){directionInput=direction(p,goal);tap()}
  }else if(k==='tag'){
   u.grab=gap<1.43
   if(h>.81&&gap<4&&gap>1.15)tap()
   if(gap<.46)power=0
  }else if(k==='climb'){
   if(gap<1.19){u.grab=true;power=0}
  }else if(k==='greet'||k==='give'||k==='pickUp'||k==='release'){
   if(gap<1.28&&abs(h)<1.02){u.grab=true;power=0}
   if(k==='pickUp'&&gap<4.26&&gap>2.66)tap()
  }else if(k==='swing'){
   if(gap<1.25&&abs(h)<1){u.grab=true;power=0}
   if(gap<4.23&&gap>1.39&&h>.62)tap()
  }else if(k==='lift'){
   if(gap<1.58&&abs(h)<1){tap();power=0}
   if(gap<4.23&&gap>1.61&&h>.61)tap()
  }else if(k==='land'){
   const skip=[56,58,60,82,89,91,93,95,102,107,114,117,119,122,125,128,130,135].includes(i)
   const range=i===99?3.77:i===111?3.69:i===64?3.74:4.56
   if(!skip&&!via&&land&&gap<range&&gap>1.24&&time-this.lastLeap>.47)tap()
   if(land&&gap<1.11)power=0
  }else if(k==='reach'){
   if(i===38&&gap<4.09&&gap>2.26)tap()
   if(i===54&&gap<4.29&&gap>2.48)tap()
  }else if(k==='leap'){
   if(gap<1.19){
    power=0;if(elapsed>this.slow)tap()
   }
  }
  if(!land&&gap<1.21)power=0
  if(this.jitter>0)directionInput+=this.random(-this.jitter,this.jitter)
  u.move=forward(directionInput,power)
  u.up=power
  u.reach=u.grab&&!this.previous.grab
  return u
 }
 drive(s,dt){return this.previous=this.intent(s,dt)}
}
export function runRoute(opts={}){
 const l=opts.land||chapter(),events=[],trace=[]
 const j=new Journey(l,(key,p,data)=>{
  if(key==='mark')trace.push({time:j.total,idx:j.idx,fall:j.m.falls,p:j.hero.toArray(),mark:j.current.name})
  if(['music','save','grip'].includes(key))return
  events.push({t:j?.total||0,key,p:p?.toArray(),reason:data.reason})
 })
 const pilot=new Walker(opts)
 const dt=opts.dt||1/60,latency=opts.delay||1
 let last
 for(let i=0;i<60*20/dt;i++){
  const s=j.traces
  if(i%latency===0)last=pilot.drive(s,dt*latency)
  j.tick(dt,{...last,move:last.move.clone()})
  bodies(j,dt)
  last.tap=false;last.reach=false;last.call=false;last.strike=false
  if(opts.debug===j.idx&&i%9===0)console.log(+j.timeIn.toFixed(2),s.motion,s.ground?'foot':'air',fields(s.p),fields(s.guide),s.bend,fields(s.v),last.grab,s.on)
  if(j.mode==='end')return {done:true,trace,events,state:s}
  if(j.timeIn>(j.current.kind==='tag'?49:j.trial?68:28)||s.p.some(n=>!Number.isFinite(n)))break
 }
 return {done:false,trace,events,state:j.traces}
}
if(process.argv[1]?.endsWith('travel.mjs')){
 await makeStage()
 const {done,trace,events,state}=runRoute({debug:Number(process.env.DEBUG),jitter:Number(process.env.JITTER)||0,delay:Number(process.env.DELAY)||1})
 console.log(done?'COMPLETE':'STALLED',+state.chapterTime.toFixed(2),state.i,state.name)
 if(process.env.ALL)for(const e of trace)console.log(e.idx,e.mark,e.time.toFixed(2),fields(e.p),e.fall)
 if(!done){
  for(const e of events.slice(-7))console.log(e.t.toFixed(2),e.key,fields(e.p||[]),e.reason||'')
  console.log(state)
 }else console.log('Fell',state.misses,'jumped',state.jumps,'swung',state.grabs)
}
