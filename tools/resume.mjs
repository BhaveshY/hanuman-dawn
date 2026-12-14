import {routeCamera} from './route-camera.mjs'
import {chapter} from '../src/play/story.js'
import {Journey} from '../src/play/journey.js'
import {blank} from '../src/play/motor.js'
import {V} from '../src/math.js'
import {writeFileSync} from 'node:fs'

export function anchors({delay=6,land=chapter()}={}){
 // A victory and the rescued child may change progress without
 // changing the objective number. Retain each distinct saved state.
 const saves=[],seen=new Set()
 let prior=''
 const route=routeCamera({land,delay,wait:235,sample(j){
  const save=j.lastCheckpoint
  const key=JSON.stringify(save)
  if(prior===key)return
  prior=key;seen.add(save.idx);saves.push(structuredClone(save))
 }})
 return {route,saves,missing:land.checkpoints.filter(i=>!seen.has(i))}
}
export function checkSaves({delay=6,report=false,land=chapter()}={}){
 const {route,saves,missing}=anchors({delay,land})
 const failures=[]
 const records=[]
 for(const raw of saves){
  const save=JSON.parse(JSON.stringify(raw))
  const i=save.idx
  const j=new Journey(land)
  j.init(save)
  const from=j.hero.toArray()
  const origin=j.hero.clone(),spot=j.m.foot.room?.id
  for(let n=0;n<275;n++)j.tick(1/60,blank())
  const start=j.traces
  const gap=origin.distanceTo(V(...save.p))
  const status=[]
  if(j.m.falls>0)status.push('fell while idle')
  if(!j.m.ground||start.p.some(q=>!Number.isFinite(q)))status.push('no support')
  if(gap>1.17)status.push('shifted '+gap.toFixed(2))
  const test=routeCamera({land,delay,wait:78,save})
  if(!test.done)status.push('stalled at '+test.state.i+' '+test.state.name)
  const row={...save,from,spot,seconds:test.state.chapterTime-save.total,falls:test.state.misses,status}
  records.push(row)
  if(status.length)failures.push(row)
  if(report||status.length)console.log(i,land.route[i].name,save.room,spot,save.total,status.join(' + '),test.state.misses)
 }
 return {done:route.done,failures,missing,records}
}
if(process.argv[1]?.endsWith('/resume.mjs')){
 const pass=checkSaves({report:!!process.env.ALL,delay:Number(process.env.DELAY)||6})
 console.log('Resumes',pass.records.length,'failed',pass.failures.length,'skipped',pass.missing.join('/'))
 if(process.env.OUT)writeFileSync(process.env.OUT+'.json',JSON.stringify(pass,null,2))
 process.exitCode=Number(!pass.done||!!pass.failures.length)
}

