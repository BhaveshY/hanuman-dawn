// Use only the on-screen prompt, marker, objective and a clock to choose
// keys. Logged coordinates and route IDs are never passed to the reader.
import * as T from 'three'
import {Journey} from '../src/play/journey.js'
import {chapter} from '../src/play/story.js'
import {waypoint} from '../src/play/wayfinding.js'
import {ChaseCamera} from '../src/play/view.js'
import {keyboard} from './keys.mjs'
import {fields} from './travel.mjs'
import {writeFileSync} from 'node:fs'

import {makeStage,bodies} from './contact-stage.mjs'
export class Reader {
 constructor(twice=false){
  this.twice=twice
  this.lastKeys=[]
  this.lastJump=this.sprint=this.wind=this.hands=this.halt=this.change=-10
  this.started=-1
  this.lastCue=''
  this.still=0;this.nextTry=0;this.clock=0;this.seen=0;this.last=null
 }
 read({cue,mark,title},time){
  const k=cue?.key,phrase=cue?.text||''
  const buttons=new Set()
  const push=(...keys)=>keys.forEach(v=>buttons.add(v))
  const jump=()=>{if(time-this.lastJump>.73){push('Space');this.lastJump=time}}
  if(this.lastCue!==phrase){this.lastCue=phrase;this.started=time}
  if(this.previous!==title){this.change=time;this.previous=title}
  if(mark&&this.last&&Math.abs(mark.x-this.last.x)+Math.abs(mark.y-this.last.y)<.019)this.still+=time-this.clock
  else this.still=0
  if(mark)this.seen=time
  this.clock=time;this.last=mark
  const race=title==='Catch the basket',dawn=title==='What is that golden fruit?'
  const towards=mark?.x||0
  const ask=()=>{if(time-this.wind>.94){this.wind=time;push('c')}}
  if(time<4.2)return this.finish([])
  if(title==='Help Pilu across'||phrase.startsWith('Lift Pilu')){
   if(k==='call'&&!this.lastKeys.includes('f'))push('f')
   else if(k==='grab')push('e')
   else if(k==='jump')jump()
   return this.finish([...buttons])
  }
  if(['The stolen wind','Thunder on the bank','A cry in the rain'].includes(title)){
   if(k==='jump'){
    jump()
   }else if(k==='move'){
    if(phrase==='Get closer'||phrase==='Back to the clearing')push('w')
    else if(phrase.includes('aside')||phrase.includes('out of'))push('a','Shift')
   }else if(k==='call'&&time-this.wind>.54){
    push('f');this.wind=time
   }else if(k==='strike'){
    if(phrase.startsWith('Hold'))push('j')
    else if(!phrase.startsWith('Release')&&!this.lastKeys.includes('j'))push('j')
   }else if(!k&&time-this.change<1.346)push('w')
   else if(!k&&this.still>1.16&&!this.lastKeys.includes('j'))push('j')
   if(mark?.edge&&Math.abs(towards)>.61)push('c')
   return this.finish([...buttons])
  }
  let walk=true
  if(k==='grab'){
   push('e')
   if(race||phrase.indexOf('swing')>=0||phrase.indexOf('root')>=0)walk=true
   else if(time-this.started<.24)walk=false
   this.hands=time
  }else if(k==='up'){
   push('w','e','Space');walk=false
  }else if(k==='both'){
   walk=false;push('e');jump()
  }else if(k==='jump'){
   if(this.twice&&phrase.startsWith('Jump again')&&time-this.lastJump>.174&&!this.lastKeys.includes('Space')){push('Space');this.lastJump=time}
   else if(phrase.startsWith('Spring')||phrase.startsWith('Ride'))walk=false
   else if(dawn){walk=false;if(time-this.started>3)jump()}
   else if(Math.abs(towards)<.225||!mark)jump()
  }else if(k==='run')push('Shift')
  else if(k==='call'&&time-this.wind>1.3){push('f');this.wind=time}
  if(!mark&&!dawn&&!k&&!race&&time-this.seen<1.17)walk=false
  if(walk){
   if(mark&&(Math.abs(towards)>.287||mark.edge&&mark.y<-.31)){
    ask()
    if(race)push('w')
   }else{
    push('w')
    if(mark&&Math.abs(towards)>.122&&time-this.lastJump>.63){
     push(towards>0?'d':'a');ask()
    }
   }
  }
  if(this.still>.78&&time>this.nextTry&&!(k==='grab'||dawn)){
   ask();jump();this.nextTry=time+1.23
  }
  return this.finish([...buttons])
 }
 finish(held){
  const down=held.filter(k=>!this.lastKeys.includes(k))
  const up=this.lastKeys.filter(k=>!held.includes(k));this.lastKeys=held
  // A tap and a decision interval are independent. A person who
  // looks at the cue every 380 ms can still tap for 100 ms.
  const tap=down.includes('j')&&!this.lastCue.startsWith('Hold')
  return {down,up,held,tap}
 }
}
export function readScreen(j,camera){
 const hud=j.intro>=2.71||j.idx>0
 return {cue:hud?j.prompt:null,mark:hud?waypoint(j,camera,true):null,title:hud?j.trial?.live&&!j.trial.done?j.trial.site.name:j.canopy.display||j.listening?.display||j.current.title:''}
}
export function observe({reaction=12,land=chapter(),controller=new Reader(),save=null,log=false,sample=null,until=null,seconds=990,stop=999,maxWait=28}={}){
 const j=new Journey(land),stops=[],events=[],failures=[]
 if(save)j.init(save)
 const frame={camera:new T.PerspectiveCamera(51,16/9,.035,550),post:{iris:{},focus:{}}}
 const camera=new ChaseCamera(frame,j,{motion:true,follow:true,sensitivity:1})
 if(save)camera.reset();else camera.begin()
 let signal={held:[],up:[],down:[]},prev=-1,fall=0
 let latest=null,input=readScreen(j,frame.camera),trialStart,activity,lowest
 for(let tick=0;tick<60*seconds;tick++){
  const t=tick/60
  if(prev!==j.idx){
   stops.push([j.idx,+t.toFixed(2),j.m.falls,j.current.name]);prev=j.idx
   if(log===true)console.log(stops.at(-1))
   if(j.idx>=stop)break
  }
  if(tick%reaction===0){
   signal=controller.read(input,t)
   latest=[j.idx,+t.toFixed(1),fields(j.hero.toArray()),fields(j.guide.toArray()),input.cue?.text||'-',input.mark?fields([input.mark.x,input.mark.y],2):'-',signal.held.join(' '),j.m.mode,+camera.heading.toFixed(2)]
   sample?.(j,camera,tick,latest)
   events.push(latest)
   if(log===j.idx)console.log(...latest)
  }else{
   signal.down=[]
   if(signal.tap&&tick%reaction===6){
    signal.held=signal.held.filter(k=>k!=='j')
    controller.lastKeys=signal.held
   }
  }
  const u=keyboard(camera.heading,signal)
  j.tick(1/60,{...u,move:u.move.clone()})
  if(until?.(j,camera,tick))break
  bodies(j,1/60)
  camera.update(1/60,u,j.time);frame.camera.updateMatrixWorld()
  if(j.m.falls!==fall){fall=j.m.falls;failures.push(latest)}
  if(tick%reaction===Math.floor(reaction*.31))input=readScreen(j,frame.camera)
  // A slow reader can take several attack cycles per opening. Count
  // progress from new lows in the creature's resolve. Trading hits
  // indefinitely is a stall, as is wandering off during a challenge.
  if(j.trial){
   if(trialStart!==j.trial||j.trial.bravery<lowest){
    activity=t;lowest=j.trial.bravery;trialStart=j.trial
   }
   if(t-activity>maxWait)break
  }else if(j.timeIn>(j.current.kind==='tag'?79:maxWait)||j.mode==='end')break
 }
 return {done:j.mode==='end',state:j.traces,stops,events,failures}
}
if(process.argv[1]?.endsWith('/observer.mjs')){
 await makeStage()
 const E=process.env
 const r=observe({reaction:+E.WAIT||12,log:E.ALL?true:+E.DEBUG,save:E.SAVE?JSON.parse(E.SAVE):null,stop:+E.STOP||999})
 if(E.OUT)writeFileSync(E.OUT+'.json',JSON.stringify(r))
 console.log([r.done?'complete':'stalled',r.state.i,r.state.name,+r.state.chapterTime.toFixed(2),r.state.misses].join(' · '))
 if(!r.done)console.log(r.events.slice(-4).map(q=>q.join(' ')).join('\n'))
}

