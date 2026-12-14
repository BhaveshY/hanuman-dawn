import * as T from 'three'
import {chapter} from '../src/play/story.js'
import {Journey} from '../src/play/journey.js'
import {ChaseCamera} from '../src/play/view.js'
import {Keys,keyboard} from './keys.mjs'
import {fields} from './travel.mjs'
import {makeStage,bodies} from './contact-stage.mjs'
await makeStage()
export function routeCamera({land=chapter(),delay=5,debug=-1,all=false,until=Infinity,settings={follow:true,motion:true,sensitivity:1},save=null,sample,wait=0,control=null,pilot=new Keys(),timeout=64}={}){
 const run=[]
 const j=new Journey(land,(kind,p,data)=>{
  if(kind==='mark')run.push({i:data.current.id,t:j.total,falls:j.m.falls})
 })
 if(save)j.init(save)
 const frame={camera:new T.PerspectiveCamera(51,16/9,.035,550),post:{iris:{},focus:{}}}
 const camera=new ChaseCamera(frame,j,settings)
 if(save)camera.reset();else camera.begin()
 let signal={held:[],down:[],up:[]},d=wait
 for(let i=0;i<60*15*60;i++){
  const t=j.traces
  if(i>=d){
   d+=Array.isArray(delay)?delay[run.length%delay.length]:delay
   signal=pilot.get({...t,heading:camera.heading},1/60)
   if(debug===j.idx&&t.age<14)console.log(t.i,t.age.toFixed(2),fields(t.p),fields(t.guide),t.motion,t.ground?'foot':'air',camera.heading.toFixed(2),signal.held.join(''))
  }else signal.down=[]
  const u=keyboard(camera.heading,signal)
  if(control)control(j,camera,i,u)
  j.tick(1/60,{...u,move:u.move.clone()})
  bodies(j,1/60)
  camera.update(1/60,u,j.time)
  if(sample)sample(j,camera,i)
  if(t.age>(t.kind==='tag'?49:timeout))return {done:false,state:j.traces,run}
  if(j.mode==='end'||j.idx>=until)return {done:true,state:j.traces,run}
 }
 return {done:false,state:j.traces,run}
}
if(process.argv[1]?.endsWith('route-camera.mjs')){
 const ret=routeCamera({delay:Number(process.env.DELAY)||6,debug:Number(process.env.DEBUG)})
 console.log(ret.done,ret.state.chapterTime.toFixed(2),ret.state.i,ret.state.name,ret.state.misses)
 if(process.env.ALL)for(const x of ret.run)console.log(x.i,x.t.toFixed(1),x.falls)
 if(!ret.done)console.log(ret.state)
}
