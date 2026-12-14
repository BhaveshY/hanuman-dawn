// Replay thumb directions at the real camera heading on the actual terrain.
// The same surface, obstacles, motor and follow logic run without drawing.
import {writeFileSync} from 'node:fs'
import {PerspectiveCamera} from 'three'
import {land} from './radiance/stage.mjs'
import {Journey} from '../src/play/journey.js'
import {ChaseCamera} from '../src/play/view.js'
import {V,PI,forward,ramp,flat,direction} from '../src/math.js'
import {deflect} from '../src/play/pad.js'
import {Keys,keyboard} from './keys.mjs'
const env=process.env,output='.cache/'+(process.argv[2]||'approaches')+'.json'
const num=n=>Math.round(n*1000)/1000
const aspects=(env.SIZES||'2.1641,.46127,1.77778').split(',').map(Number)
const turns=(env.OFFSETS||'0,-.18,.18').split(',').map(Number)
const interval=(env.HZ||'6').split(',').map(Number)
const dt=1/60
export function approach(i,aspect,offset,period,lag){
 const p=i===16?V(27.8,7.402,-70.44):i===15?V(-1.516,4.139,-82.676):i===137?land.grips.at(-1).foot.clone():i===21?V(14.81,.85,-15.52):V(28.16,2.56,-29.92)
 const j=new Journey(land),m=j.m
 const yaw=i===16?2.37038:i===15?2.511:i===137?land.grips.at(-1).axis:direction(p,land.route[i].p)
 const film={camera:new PerspectiveCamera(51,aspect,.035,550),post:{iris:{},focus:{}}}
 j.init({idx:i,p:p.toArray(),yaw,windSeed:6173,version:1})
 const c=new ChaseCamera(film,j,{follow:true,motion:true,sensitivity:1,distance:1})
 c.reset();c.yaw=yaw+offset
 const end=i===137?139:22
 const controls=new Keys({slow:3.71}),track=[]
 let keys=[],n=0,previous=-1
 const positions=()=>{
  const v=film.camera
  v.updateMatrixWorld()
  const at=(p,h)=>num(p.clone().add(V(0,h,0)).project(v).x*.5+.5)
  return [at(m.p,.69),at(j.companion.p,1.35),at(j.companion.p,1.847)]
 }
 const stamp=()=>({...(i===16?{framing:positions()}:{}),t:num(j.total),i:j.idx,mode:m.mode,keys:keys.join(' '),p:m.p.toArray().map(num),v:m.v.toArray().map(num),
  y:num(c.heading),base:num(c.yaw),shot:c.shot?.kind,f:num(c.storyWeight||0),d:num(direction(m.p,j.guide)),dist:num(flat(m.p,j.guide)),room:m.foot.room?.id,
  on:m.ground,ledge:m.foot.room?.sill,edge:m.foot.room?num(land.edge(m.foot.room,m.p.x,m.p.z)):null})
 for(;n<60*(i===15?52:i===16?34:20)&&j.idx<end&&!m.falls;n++){
  let down=[]
  if(n===0||(n+lag)%period===0){
   const out=controls.get({...j.traces,scene:'play',heading:c.heading},dt*period)
   keys=out.held.filter(k=>k!=='c')
   down=out.down.filter(k=>k!=='c')
   if(j.idx===138||i!==137)track.push(stamp())
  }
  if(j.idx!==previous){if(j.idx===138)track.push(stamp());previous=j.idx}
  const input=keyboard(c.heading,{held:keys,down})
  const reach=keys.includes('Shift')?1.13:.719
  const f=deflect(input.across*reach,input.up*reach,.078,.993,.079)
  input.move=forward(c.heading,f.y).add(forward(c.heading-PI/2,f.x))
  input.up=f.y;input.across=f.x;input.sprint=ramp(.637,.994,f.push)
  j.tick(dt,{...input,move:input.move.clone()})
  c.update(dt,input,j.time)
 }
 track.push(stamp())
 return {i,aspect,offset,period,lag,finish:j.idx,time:num(n*dt),falls:m.falls,success:j.idx>=end&&!m.falls,track}
}
if(process.argv[1]?.endsWith('/approaches.mjs')){
const log=[]
for(const i of (env.AT||'137,20,21').split(',').map(Number))for(const aspect of aspects)for(const yaw of turns)
 for(const period of interval)for(const lag of Array.from({length:env.PHASES?period:1},(_,k)=>k)){
  const r=approach(i,aspect,yaw,period,lag)
  if(!r.success)console.log(i,aspect,yaw,lag,'at',r.finish,'falls',r.falls,JSON.stringify(r.track.at(-1).p))
  log.push(r)
 }
writeFileSync(output,JSON.stringify(log))
console.log('Approaches',log.filter(r=>r.success).length,'/',log.length)
}

