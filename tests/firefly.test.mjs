import test from 'node:test'
import assert from 'node:assert/strict'
import {PerspectiveCamera} from 'three'
import {chapter} from '../src/play/story.js'
import {Journey} from '../src/play/journey.js'
import {ChaseCamera} from '../src/play/view.js'
import {deltaAngle,direction} from '../src/math.js'
import {keyboard} from '../tools/keys.mjs'

const dt=1/60
function roost(settings={}){
 const events=[],save={idx:104,p:[331.84,23.94,-15.11],yaw:.088}
 const j=new Journey(chapter(),kind=>events.push(kind))
 j.init(save);j.time=10;j.timeIn=24
 const view=new PerspectiveCamera(51,16/9,.035,550)
 const cam=new ChaseCamera({camera:view,post:{iris:{},focus:{}}},j,{follow:true,motion:true,sensitivity:1,...settings})
 cam.reset();cam.yaw=save.yaw
 const past={held:[]}
 function step(n,keys=[],motion={}){
  for(let k=0;k<n;k++){
   const input=keyboard(cam.heading,{held:keys,down:keys.filter(key=>!past.held.includes(key))})
   past.held=keys
   Object.assign(input,motion)
   j.tick(dt,{...input,move:input.move.clone()})
   cam.update(dt,input,j.time)
  }
 }
 step(14)
 return {j,cam,step,events,save,view}
}

test('The wind still answers a tap without offering the hand or moving the lens',()=>{
 const {j,cam,step,events}=roost()
 step(9,['f']);step(125)
 assert.equal(j.firefly.active,false)
 assert.equal(j.firefly.seen,false)
 assert.equal(cam.lampArc,0)
 assert.equal(events.filter(x=>x==='wind').length,1)
 assert.equal(events.filter(x=>x==='glimmer').length,0)
})
test('A visitor perches once, takes off on release and can be called back',()=>{
 const {j,cam,step,events,save}=roost()
 step(219,['f'])
 assert.ok(j.firefly.landed&&j.firefly.seen)
 assert.equal(cam.lampArc,1)
 assert.equal(j.firefly.hand,1)
 assert.equal(events.filter(x=>x==='glimmer').length,1)
 assert.equal(j.animation,null)
 step(31)
 assert.equal(j.firefly.hand,0)
 assert.ok(j.firefly.active&&!j.firefly.waiting)
 step(110)
 assert.equal(j.firefly.active,false)
 assert.equal(cam.lampArc,0)
 assert.equal(events.filter(x=>x==='glimmer').length,2)
 step(86,['f'])
 assert.ok(j.firefly.landed)
 j.init(save);cam.reset()
 assert.equal(j.firefly.active,false)
 assert.equal(cam.lampArc,0)
})
test('A held call does not trap movement, interfere with a fig or consume a jump',()=>{
 for(const key of ['w','Space','e']){
  const {j,step}=roost()
  step(142,['f'])
  const start=j.hero.clone()
  step(6,['f',key])
  assert.equal(j.firefly.waiting,false)
  if(key==='w')assert.ok(start.distanceTo(j.hero)>.08)
  if(key==='Space')assert.ok(!j.m.ground&&j.hero.y>start.y)
  if(key==='e')assert.ok(j.honey.offering)
  step(130,['f'])
  assert.equal(j.firefly.active,false)
 }
})
test('Manual camera inherits the current azimuth even as a drag passes through pi',()=>{
 for(const orbit of [.043,-.043])for(const frames of [62,92,155]){
  const {j,cam,step,view}=roost()
  step(frames,['f'])
  assert.ok(cam.lampArc>.2)
  const start=direction(view.position,j.hero)
  for(let i=0;i<69;i++){
   const yaw=direction(view.position,j.hero),old=view.quaternion.clone()
   step(1,['f'],{orbit})
   const inc=deltaAngle(yaw,direction(view.position,j.hero))
   assert.ok(inc*orbit<0&&Math.abs(inc)<.06)
   assert.ok(old.angleTo(view.quaternion)<.064)
  }
  assert.ok(Math.abs(deltaAngle(start,direction(view.position,j.hero))+69*orbit)<.012)
  assert.equal(cam.lampArc,0)
  assert.ok(j.firefly.landed)
 }
})
test('The close camera requires both follow and motion, and yields to recentre',()=>{
 for(const settings of [{follow:false},{motion:false},{}]){
  const {j,cam,step}=roost(settings)
  step(185,['f'])
  assert.ok(j.firefly.landed)
  assert.equal(cam.lampArc,settings.follow===false||settings.motion===false?0:1)
  step(84,['f','c'])
  assert.equal(cam.lampArc,0)
 }
})
