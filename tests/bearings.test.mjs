import test from 'node:test'
import assert from 'node:assert/strict'
import {PI,TAU,V,forward,sin,cos} from '../src/math.js'
import {projection,rim,bearing,chartScale,mapWidth as W,mapHeight as H,mapX as X,mapY as Y,northAngle,floorWeight} from '../src/play/bearings.js'
import {chapter} from '../src/play/story.js'
import {Journey} from '../src/play/journey.js'

const near=(x,y)=>assert.ok(Math.abs(x-y)<1.e-6,x+' vs '+y)
test('The compass and player arrow retain the world bearing as the camera orbits',()=>{
 const p=V(126,40,11)
 for(let theta=0;theta<TAU;theta+=.052){
  const view=projection(p,theta,5)
  const front=view.project(p.clone().add(forward(theta,3)))
  const right=view.project(p.clone().add(forward(theta-PI*.5,4)))
  near(front.x,X);near(front.y,Y-15)
  near(right.x,X+20);near(right.y,Y)
  const north=view.project(p.clone().add(V(0,-4,-1)))
  near(north.x-X,5*sin(northAngle(theta)));near(north.y-Y,-5*cos(northAngle(theta)))
  for(const d of [4,31,86]){
   const actor=view.project(p.clone().add(forward(.147,d)))
   near(actor.x-X,5*d*sin(view.tilt(.147)));near(actor.y-Y,-5*d*cos(view.tilt(.147)))
   const q=rim(actor)
   assert.ok(q.x>=10.99&&q.y>=10.99&&q.x<W-10.99&&q.y<H-10.99)
   near((q.x-X)*(actor.y-Y),(q.y-Y)*(actor.x-X))
  }
 }
})
test('Every objective has a finite map route on its own floor',()=>{
 const l=chapter(),j=new Journey(l)
 for(const w of l.route){
  const p=l.route[Math.max(w.id-1,0)].p
  j.init({idx:w.id,p:p.toArray(),windSeed:6173})
  const run=bearing(j)
  assert.ok(run.to&&run.legs.length>1)
  assert.ok(run.legs.every(p=>Number.isFinite(p.x+p.y+p.z)))
  assert.equal(run.legs.at(-1),run.to)
  assert.ok(chartScale(j)>0)
  assert.equal(floorWeight(w.p.y,w.p.y),1)
  assert.equal(floorWeight(w.p.y+11,w.p.y),0)
 }
})
test('A handhold changes the target to the actual landing, with no free hint about the real jackal',()=>{
 const l=chapter(),j=new Journey(l)
 const vine=l.swings[1]
 j.init({idx:l.route.find(w=>w.vine===vine).id,p:vine.take.toArray()})
 j.m.mode='swing';j.m.attach={o:vine}
 assert.equal(bearing(j).to,vine.land)
 j.init({idx:24,p:l.route[23].p.toArray(),windSeed:6173})
 assert.ok(!bearing(j).danger)
 const a=j.trial
 a.live=true
 a.echoes=[{p:V(32,0,-13)},{p:V(40,0,-17)}]
 const q=bearing(j)
 assert.equal(q.danger.length,3);assert.equal(q.legs.length,1);assert.equal(q.to,undefined)
})

test('The rim waits for the last echo to fade before showing a new route',()=>{
 const l=chapter(),j=new Journey(l)
 for(const idx of [24,39,63]){
  j.init({idx,p:l.route[idx-1].p.toArray(),windSeed:6173})
  const e=j.trial
  e.live=true;e.done=true
  const resting=bearing(j)
  assert.deepEqual(resting.legs,[j.hero])
  assert.equal(resting.to,undefined)
  assert.equal(resting.danger,undefined)
  j.trial=null
  assert.equal(bearing(j).to,j.current.p)
 }
})
test('Approaching a braid, swing or rising gust reveals the landing without losing the point of departure',()=>{
 const l=chapter(),j=new Journey(l)
 let n=0
 for(const w of l.route){
  const at=w.vine?.land||w.wind?.end||w.root?.end
  if(!at)continue
  j.init({idx:w.id,p:w.p.toArray(),windSeed:6173})
  assert.equal(bearing(j).to,w.p,w.name)
  assert.equal(bearing(j).landing,at,w.name)
  j.hero.x+=5
  assert.ok(!bearing(j).landing,w.name)
  n++
 }
 assert.ok(n>12)
})


test('An early handoff on the approach stays behind the turn, beside the moving child',()=>{
 const l=chapter(),j=new Journey(l)
 for(const lane of [1,2]){
  const at=j.bounds[lane]-14.5,p=j.course.run(at)
  j.init({idx:13+lane,p:p.toArray(),windSeed:6173})
  j.race.progress=at+4.62
  j.troop[lane].p.copy(j.course.run(j.race.progress))
  const {legs,to}=bearing(j)
  assert.ok(legs.length>=3)
  for(const p of legs.slice(1))assert.ok(p.distanceTo(to)<4.5)
 }
})
test('Returning to Pilu takes the bends in reverse and delays the jump cue until the split',()=>{
 const l=chapter(),j=new Journey(l),b=l.banyan.haunt
 j.init({idx:l.parting.id,p:b.at(-1).toArray(),windSeed:6173})
 assert.ok(j.canopy.active)
 for(let i=b.length-1;i>=0;i--){
  j.hero.copy(b[i])
  const {legs}=bearing(j)
  assert.equal(legs[1],j.guide)
  if(i){
   assert.equal(j.guide,b[i-1])
   assert.ok(!j.canopy.hint)
  }else{
   assert.equal(j.guide,l.parting.from)
   assert.equal(j.canopy.hint.key,'jump')
  }
 }
})

