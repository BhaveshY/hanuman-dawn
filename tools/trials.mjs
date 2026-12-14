// Drive the gameplay keys, step the same motor as live play and watch
// contact, chamber clearance, reaction windows and changes of state.
import * as T from 'three'
import {pathToFileURL} from 'node:url'
import {chapter} from '../src/play/story.js'
import {Journey} from '../src/play/journey.js'
import {ChaseCamera} from '../src/play/view.js'
import {clearings} from '../src/play/glade.js'
import {V,PI,forward,flat} from '../src/math.js'
import {Keys,keyboard} from './keys.mjs'
import {stream} from './stream.mjs'
import {writeFileSync as write} from 'node:fs'

import {makeStage,bodies} from './contact-stage.mjs'
export const cast=await makeStage()
export const land=process.env.MESH?(await import('./radiance/stage.mjs')).land:chapter()
if(!land.stream)stream(land)
const nr=x=>+Number(x).toFixed(3),arr=p=>p.toArray().map(nr)
export function exercise(site,seed,delay,record=false,inspect=null,disrupt=null){
 const frame={camera:new T.PerspectiveCamera(51,16/9,.035,550),post:{iris:{},focus:{}}}
 const pilot=new Keys(),events=[],phases=[],movement=[],plan=[]
 const j=new Journey(land,(kind,p,data)=>{
  if(kind==='spirit')events.push([nr(j.time),data.effect])
 })
 const arrival=land.route[site.at-1].p.clone()
 if(site.at===63)arrival.add(forward(site.heading,-3.971))
 arrival.y=land.ground(arrival.x,arrival.z,arrival.y+.64)
 j.init({idx:site.at,windSeed:seed,p:arrival.toArray(),yaw:site.heading})
 const lens=new ChaseCamera(frame,j,{follow:true,motion:true,sensitivity:1,distance:1})
 lens.reset()
 const trial=j.trial
 let frames=[],edge=0,slipRate=0,close=0,covered=0,driftRate=0,prior=null,priorL,overlap=0
 let prev='',signal=undefined,at=0,gap=99,outside=0,floor=0,jump=0
 const start={i:site.at,p:arrival.toArray(),dir:site.heading,windSeed:seed}
 for(let i=0;i<60*67;i++){
  const t=j.traces
  if(i>=at){
   at+=delay
   signal=pilot.get({...t,heading:lens.heading},delay/60)
  }else signal.down=[]
  if(process.env.PASS&&site.kind===2){
   if(['scrape','rush'].includes(trial.mode)){
    // Late sideways dodge. Let it run past the player at speed.
    const dodge=process.env.PASS==='T'?false:trial.mode==='scrape'?trial.clockwork>.918:trial.clockwork<.219
    signal={down:[],up:[],held:dodge?['Shift',process.env.PASS==='L'?'a':'d']:[]}
   }else if(trial.mode==='brake'&&trial.age<.447)signal={down:[],up:[],held:[]}
  }
  if(disrupt)signal=disrupt(j,lens,trial,i,signal)
  if(plan.at(-1)?.[1]!==signal.held.join(' '))plan.push([nr(i/60),signal.held.join(' ')])
  const u=keyboard(lens.heading,signal)
  j.tick(1/60,{...u,move:u.move.clone()})
  bodies(j,1/60,true)
  lens.update(1/60,u,j.time)
  inspect?.(j,lens,trial,i,signal)
  if(!Number.isFinite(j.hero.x+j.m.v.z+trial.p.x+trial.enemy.v.z+trial.enemy.yaw+lens.heading)){
   console.log('Invalid transform',i,j.hero,j.m.v,trial.p,trial.enemy.v,trial.mode,lens.heading,j.arts.state,trial.reaction)
   throw Error('Trial produced non-finite motion')
  }
  const b=trial.enemy,m=trial.mode
  if(m!==prev){
   phases.push([nr(j.time),m,nr(trial.bravery),nr(trial.distance)])
   prev=m
  }
  if(trial.live&&!trial.done){
   gap=Math.min(gap,trial.distance)
   const h=land.ground(b.p.x,b.p.z,land.soil(b.p.x,b.p.z)+.49)
   if(!b.air)floor=Math.max(floor,Math.abs(b.p.y-h))
   else jump=Math.max(jump,b.p.y-h)
   frame.camera.updateMatrixWorld(true)
   const body=b.p.clone().add(V(0,.813,0)).project(frame.camera)
   const q=frame.camera.quaternion
   const vel=prior?q.angleTo(prior)*180/PI*60:0
   const root=j.hero.clone().add(V(0,.61,0)).project(frame.camera)
   const head=j.hero.clone().add(V(0,1.14,0)).project(frame.camera)
   const mask=Math.abs(body.x-root.x)<.096&&Math.abs(body.y-root.y)<Math.abs(root.y-head.y)*1.092
   if(mask)covered++
   const out=Math.abs(body.x)>.84||Math.abs(body.y)>.9||body.z>=1
   if(out)edge++
   const dist=flat(frame.camera.position,b.p)
   if(dist<1.334)close++
   if(b.p.y-j.hero.y<1.027&&j.hero.y-b.p.y<1.16&&trial.distance<b.radius+.18)overlap++
   const rate=prior?Math.abs(frame.camera.fov-priorL)*60:0
   slipRate=Math.max(vel,slipRate)
   driftRate=Math.max(rate,driftRate)
   prior=q.clone();priorL=frame.camera.fov
   if((out||vel>199||dist<1.334||Math.abs(rate)>87||process.env.TRAJECTORY)&&record)frames.push([i,m,nr(body.x),nr(body.y),nr(dist),Math.round(vel),nr(trial.distance),nr(frame.camera.fov),nr(lens.heading),nr(lens.arcFrame),nr(root.x),nr(j.m.yaw),Math.round(rate)])
   if(Math.abs(body.x)>1||Math.abs(body.y)>1||body.z>=1)outside++
   if(record)movement.push([nr(j.time),m,arr(j.hero),arr(b.p),nr(j.m.yaw),nr(b.yaw),nr(b.speed),nr(trial.bravery),nr(trial.power),nr(body.x),nr(body.y),signal.held.join(' ')])
  }
  if(!j.trial&&j.arts.seen)break
 }
 return {id:site.at,seed,delay,start,plan,events,phases,movement,frames,edge,slipRate:nr(slipRate),driftRate:nr(driftRate),close,covered,overlap,done:trial.done,idx:j.idx,elapsed:nr(j.time),range:nr(trial.distance),outside:nr(outside/60),gap:nr(gap),floor:nr(floor),jump:nr(jump),swings:trial.swings,hit:trial.hits,hurt:trial.hurt}
}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url){
const rows=[]
for(let i=0;i<+(process.env.COUNT||1);i++){
 for(const site of clearings){
  const seed=(+(process.env.SEED||6173)+23473617*i)>>>0
  const o=exercise(site,seed,Number(process.env.DELAY)||6+(i%7),i<3||!!process.env.RECORD)
  rows.push(o)
  if(!o.done||i===0)console.log(o.id,seed,o.done,o.elapsed,o.outside,o.gap,o.floor,o.jump,o.swings,o.hit,o.hurt)
  if(i===0&&process.env.PHASES)console.log(o.phases.map(p=>p.join('/')).join(' '))
 }
}
console.log(rows.length,rows.filter(o=>!o.done).length,'failures, max duration',Math.max(...rows.map(o=>o.elapsed)))
write('.cache/'+(process.argv[2]||'trial')+'.json',JSON.stringify(rows))
}
