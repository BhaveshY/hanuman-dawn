import test from 'node:test'
import assert from 'node:assert/strict'
import {V,PI,flat,forward,direction} from '../src/math.js'
import {Journey} from '../src/play/journey.js'
import {bearing} from '../src/play/bearings.js'
import {chapter} from '../src/play/story.js'
import {blank} from '../src/play/motor.js'
import {routeCamera} from '../tools/route-camera.mjs'

test('friends clear the path after a tag from either shoulder or head-on',()=>{
 const l=chapter(),j=new Journey(l)
 for(let lane=0;lane<3;lane++){
  for(let turn=0;turn<24;turn++){
   const yaw=turn*PI/12
   const dir=forward(yaw)
   const start=j.course.run(j.bounds[lane]+3.7)
   const q=start.clone().addScaledVector(dir,-1.23)
   q.y=l.ground(q.x,q.z,start.y+.65,.12)
   const idx=13+lane
   j.init({p:q.toArray(),idx,yaw,total:32,stars:[]})
   const runner=j.troop[lane]
   Object.assign(j,{time:2.5,timeIn:2.5,timePart:2.5})
   j.race.wait=3
   j.m.v.copy(dir).multiplyScalar(5.96)
   const tag=lane+' from '+turn
   const last=j.hero.clone()
   let closest=Infinity,step=0
   for(let f=0;f<83;f++){
    const run=j.idx===idx?yaw:direction(j.hero,j.goal)
    j.tick(1/60,{...blank(),move:forward(run),reach:f===0,grab:f<6,run:true})
    if(Math.abs(runner.p.y-j.hero.y)<.69)closest=Math.min(closest,flat(j.hero,runner.p))
    step=Math.max(step,flat(j.hero,last))
    last.copy(j.hero)
   }
   assert.ok(j.idx>idx,tag+' did not complete')
   assert.ok(closest>.3425,tag+' intersection '+closest)
   assert.ok(step<.139,tag+' abrupt correction '+step)
  }
 }
})
test('runs on sloping bark have no single-frame launches or mid-air changes of direction',()=>{
 let hops=0
 const prev=new Map()
 const route=routeCamera({delay:6,wait:516,sample(j,c,i){
  if(j.part!=='tag')return
  for(const [k,h] of j.troop.entries()){
   const q=prev.get(h)||{at:null}
   if(h.air&&!h.stepDown&&q.at===null)q.at=i
   if((!h.air||h.stepDown)&&q.at!==null){
    assert.ok(i-q.at>=7,'runner '+k+' hop '+(i-q.at)+' frames at '+j.time)
    q.at=null
    hops++
   }
   if(q.p){
    const v=h.p.clone().sub(q.p).multiplyScalar(60);v.y=0
    if(q.v&&h.air&&q.air&&j.timeIn>1.91)assert.ok(v.distanceTo(q.v)<1.17,'runner '+k+' direction change at '+j.time)
    q.v=v
   }
   q.air=h.air;q.p=h.p.clone()
   prev.set(h,q)
  }
 }})
 assert.ok(route.done)
 assert.ok(hops>16)
})


test('the pursuit follows the runner through the log bend without hiding them behind the child',()=>{
 for(const delay of [4,7,10]){
  let tracking=0,lost=0,behind=0
  routeCamera({delay,wait:516,sample(j,c,i){
   if(j.current.kind!=='tag'||j.timeIn<.13||j.m.speed<1.3||flat(j.hero,j.goal)<1.25)return
   c.view.updateMatrixWorld(true)
   const head=j.hero.clone().add(V(0,.996,0)).project(c.view)
   const target=j.goal.clone().add(V(0,.616,0)).project(c.view)
   tracking++
   if(Math.max(Math.abs(target.x),Math.abs(target.y),Math.abs(target.z))>1)lost++
   if(Math.abs(target.x-head.x)<.09&&target.y-head.y<.203)behind++
  }})
  assert.ok(tracking>850)
  assert.ok(lost<.012*tracking,'lost runner at '+delay+' for '+lost+' ticks')
  assert.ok(behind<.045*tracking,'blocked at '+delay+' for '+behind+' ticks')
 }
})


test('taking the lily pool cut draws the runner round the bank and his guide stays on the log',()=>{
 const l=chapter(),j=new Journey(l)
 const island=l.memories[1].p.clone();island.y=.45
 j.init({p:island.toArray(),idx:13,yaw:-2,total:44,stars:[]})
 // Jambu is on the other side of the water. Waiting here stranded both.
 const r=j.race
 r.progress=j.lanes[0].closest(V(-27,0,-45)).s
 r.speed=1;r.wait=-1
 j.troop[0].p.copy(j.course.run(r.progress))
 j.raceStep(1/60)
 assert.ok(j.via&&j.via.x<island.x-1.6&&j.via.z<island.z)
 const near=j.shortcuts[0].route.closest(j.guide)
 assert.ok(near.d2<.15)
 const {legs}=bearing(j)
 const heading=p=>p.clone().sub(j.hero).setY(0).normalize()
 assert.ok(heading(legs[1]).dot(heading(j.guide))>.93,'the survey takes the outgoing log too')
 assert.ok(legs.some(p=>flat(p,l.chaseCuts[0].at(-1))<.02))
 assert.ok(legs.slice(1).every((p,i)=>flat(p,legs[i])<3.19),'no line through the pool')
 const exit=l.chase[0].at(-1)
 j.hero.copy(exit)
 for(let t=0;t<45;t++)j.raceStep(1/60)
 assert.ok(r.speed>4)
 assert.ok(j.guide.x<exit.x-2,'approach along the bank')
 for(let t=0;t<510;t++)j.raceStep(1/60)
 assert.ok(flat(j.troop[0].p,exit)<.4)
 assert.equal(j.via,null)
})

