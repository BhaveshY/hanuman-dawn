import test from 'node:test'
import assert from 'node:assert/strict'
import {chapter} from '../src/play/story.js'
import {Journey} from '../src/play/journey.js'
import {blank} from '../src/play/motor.js'
import {flightLine,fitPerches} from '../src/play/honey.js'
import {direction,flat,forward,deltaAngle} from '../src/math.js'
import {Scene} from 'three'
import {SetBuilder} from '../src/world/set.js'
import {limbs} from '../src/world/wood.js'
import {Light} from '../src/film/light.js'

const dt=1/60
function arrive(i,offset=1.179){
 const l=chapter(),j=new Journey(l)
 const f=l.figs[i],p=f.anchor.clone().addScaledVector(f.tangent,-offset)
 p.y=l.ground(p.x,p.z,p.y+.49)
 j.init({idx:f.at,p:p.toArray(),yaw:direction(p,f.anchor)})
 j.time=10
 for(let k=0;k<8;k++)j.tick(dt,blank())
 return {j,f}
}
test('Every fig shoot has a supported origin and stays out of the walking line',()=>{
 const l=chapter()
 for(const f of l.figs){
  assert.ok(Math.abs(f.root.y-f.anchor.y)<.31)
  assert.ok(Math.abs(l.ground(f.root.x,f.root.z,f.anchor.y+.49)-f.root.y)<1e-4)
  assert.ok(flat(f.root,f.anchor)>.61)
  assert.ok(flat(f.p,f.anchor)>.391)
 }
})
test('Each glide descends to an earlier bough and brakes before the feet settle',()=>{
 for(const site of chapter().gliders){
  const first=flightLine(site,0),last=flightLine(site,site.flight)
  assert.ok(first.p.distanceTo(site.start)<1e-4&&last.p.distanceTo(site.end)<1e-4)
  assert.ok(site.start.y>site.end.y&&site.run>9)
  assert.ok(first.open===0&&last.open===0)
  assert.equal(flightLine(site,site.flight*.5).open,1)
  let prior=first.p,speed=0
  for(let n=1;n<=180;n++){
   const now=flightLine(site,n*site.flight/180)
   assert.ok(now.p.distanceTo(site.end)<=prior.distanceTo(site.end)+.0001)
   speed=now.p.distanceTo(prior)*180/site.flight
   assert.ok(speed<10.5)
   prior=now.p
  }
  assert.ok(speed<1.6)
 }
})
test('A fresh reach offers one fig, leaves movement live and never takes a root away',()=>{
 for(const i of [3,12]){
  const {j,f}=arrive(i)
  assert.ok(j.gathered.has(i))
  assert.equal(j.prompt?.text,'Share a honey fig')
  j.tick(dt,{...blank(),reach:true,grab:true})
  const a=j.honey.last
  assert.ok(a.share&&a.arc>.29)
  assert.equal(j.animation,null)
  for(let k=0;k<14;k++)j.tick(dt,{...blank(),reach:true,grab:true})
  assert.equal(j.honey.last,a)
  const before=j.hero.clone()
  for(let k=0;k<39;k++)j.tick(dt,{...blank(),move:f.tangent.clone()})
  assert.ok(flat(j.hero,before)>.94)
  assert.equal(j.honey.offering,null)
  const visit=j.honey.visits.find(a=>a.site===f.nest)
  assert.ok(Number.isFinite(visit.off))
  const end=visit.off+f.nest.flight+1.91
  while(j.time<end)j.tick(dt,blank())
  assert.equal(visit.away,true)
  assert.equal(j.current.kind,'climb')
 }
})
test('Jump has priority when the player passes a squirrel',()=>{
 const {j}=arrive(3)
 j.tick(dt,{...blank(),grab:true,reach:true,tap:true,jump:true})
 assert.equal(j.honey.last,null)
 assert.ok(j.m.coil||!j.m.ground)
})


test('The launch and landing paws still find bark after the detailed mesh replaces the coarse bough',()=>{
 const land=chapter()
 limbs(new SetBuilder({scene:new Scene(),light:new Light()},land))
 fitPerches(land)
 for(const o of land.gliders){
  assert.ok(Math.abs(o.start.y-land.figs[o.n].anchor.y)<.22)
  for(const p of [o.start,o.end]){
   for(let k=0;k<32;k++){
    const q=p.clone().add(forward(k*Math.PI/16,.153))
    assert.ok(Math.abs(land.ground(q.x,q.z,p.y+.25)-p.y)<.082,'missing foothold by fig '+o.n)
   }
  }
 }
})

test('The glider leaves before a running child reaches it, without a sudden turn or another feeding prompt',()=>{
 for(const id of [3,12]){
  const {j,f}=arrive(id),v=j.honey.nearby
  assert.ok(v)
  const move=f.nest.start.clone().sub(j.hero).setY(0).normalize()
  const sounds=[]
  j.send=kind=>sounds.push(kind)
  let face=v.face
  for(let k=0;k<58;k++){
   j.tick(dt,{...blank(),move:move.clone(),run:true})
   assert.ok(Math.abs(deltaAngle(face,v.face))<.61)
   face=v.face
   if(k===11)assert.equal(j.honey.nearby,undefined)
  }
  assert.equal(sounds.filter(s=>s==='sail').length,1)
  assert.ok(j.time>v.off)
  assert.equal(j.honey.nearby,undefined)
 }
})

test('The squirrel can finish a quiet meal. Running into its path interrupts the toss and its sounds.',()=>{
 for(const id of [3,12])for(const rush of [false,true]){
  const {j,f}=arrive(id),sounds=[]
  const move=f.nest.start.clone().sub(j.hero).setY(0).normalize()
  j.send=kind=>sounds.push(kind)
  j.tick(dt,{...blank(),grab:true,reach:true})
  for(let n=0;n<182;n++){
   const u=blank()
   if(rush&&n>=42&&n<69){u.move.copy(move);u.run=true}
   j.tick(dt,u)
  }
  assert.equal(sounds.filter(s=>s==='bite').length,rush?0:5)
  assert.equal(sounds.filter(s=>s==='sail').length,Number(rush))
  assert.equal(!!j.honey.last.cut,rush)
 }
})

