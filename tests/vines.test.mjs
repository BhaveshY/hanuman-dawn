import test from 'node:test'
import assert from 'node:assert/strict'
import {Motor,blank} from '../src/play/motor.js'
import {chapter} from '../src/play/story.js'
import {looseVine,coilAt} from '../src/play/swing.js'
import {direction,flat,V} from '../src/math.js'

const land=chapter()
function vault(o,{dt=1/60,release=0,drive=0,side=0,spring=false,before=false}={}){
 const log=[]
 const m=new Motor(land,(kind,p,d)=>log.push({kind,t:m.clock,...d}))
 const w=land.route.find(w=>w.fromVine===o)
 m.reset(o.take,direction(o.take,o.land))
 o.after=null
 if(before){
  m.ground=false;m.v.copy(o.dir).multiplyScalar(5.3);m.p.y+=.49
 }
 const start=looseVine(o,0)
 assert.equal(m.tryRope(o),true)
 assert.ok(start.distanceTo(m.attach.dir)<.00001)
 let left=Infinity,called=false,previous=null,loaded=0
 const across=V(o.dir.z,0,-o.dir.x)
 for(let tick=0;tick<(release+5)/dt;tick++){
  const u=blank(),a=m.attach
  if(m.ground||m.mode==='back')break
  if(m.mode==='swing'){
   u.grab=m.age+1e-6<release
   u.tap=!u.grab&&spring&&!called
   called||=u.tap
   u.move.copy(o.dir).multiplyScalar(drive).addScaledVector(across,side).clampLength(0,1)
  }
  m.step(dt,u,w)
  if(m.mode==='swing'){
   assert.ok(Math.abs(a.dir.length()-1)<1e-6)
   assert.ok(Math.abs(m.atVine.distanceTo(o.pivot)-o.cord-.188)<1e-5)
   if(a.met){
    assert.equal(a.clasp,1)
    if(previous)assert.ok(m.atVine.distanceTo(previous)<22*dt)
    previous=coilAt(o,a.dir);loaded++
   }
  }else if(!Number.isFinite(left)){
   left=m.clock
   assert.equal(m.atVine,null)
   assert.ok(looseVine(o,left).distanceTo(a.dir)<.00001)
   assert.equal(m.magnet?.rope,true)
  }
 }
 assert.ok(loaded>0)
 assert.equal(log.filter(v=>v.kind==='catch').length,1)
 const exits=log.filter(v=>v.kind==='loose'||v.kind==='returnVine')
 assert.equal(exits.length,1,`failed to leave vine ${o.id} after ${release} s`)
 assert.ok(left<release+3.1)
 return {m,log,exit:exits[0],distance:flat(m.p,o.land),w,across}
}

test('The reach, grip and recoil share a single attachment in every crossing',()=>{
 for(const o of land.swings)for(const dt of [1/30,1/60,1/120]){
  for(const release of [0,.83,1.43]){
   const {m,w,distance}=vault(o,{dt,release,drive:.7,spring:release>=1})
   assert.equal(m.ground,true,`vine ${o.id} at ${dt} s`)
   assert.ok(distance<w.r)
   assert.equal(m.falls,0)
  }
 }
})
test('Spring, sideways weight and timing affect the arc and the landing',()=>{
 for(const o of land.swings){
  const easy=vault(o,{release:.18})
  const left=vault(o,{release:1.28,side:.67,spring:true,drive:.65})
  const right=vault(o,{release:1.28,side:-.67,spring:true,drive:.65})
  assert.ok(left.exit.power>easy.exit.power+.12)
  assert.ok(left.m.p.clone().sub(right.m.p).dot(left.across)>.6)
  assert.ok(left.distance<left.w.r&&right.distance<right.w.r)
 }
})
test('Long holds, opposing input and airborne catches cannot lock a released grip',()=>{
 for(const o of land.swings)for(const drive of [-1,0,1])for(const release of [4.67,18.05,64.12]){
  const {m,exit}=vault(o,{release,drive,before:release<6})
  assert.ok(m.p.toArray().every(Number.isFinite))
  assert.equal(m.ground,true,`vine ${o.id}, drive ${drive}, held ${release}`)
  assert.ok(flat(m.p,exit.kind==='returnVine'?o.take:o.land)<2.78)
 }
})

test('the first arc clears the cord from the side of each ledge',()=>{
 const sample=V()
 for(const o of land.swings){
  const m=new Motor(land,()=>{}),w=land.route.find(w=>w.fromVine===o)
  const left=V(o.dir.z,0,-o.dir.x),heading=direction(o.take,o.land)
  for(const [d,turn,speed] of [[1.53,30,0],[1.04,27,0],[2.31,18,5.91],[1.93,29,5.91],[.49,25,5.91]]){
   const angle=turn*Math.PI/16
   const start=o.take.clone().addScaledVector(left,d*Math.sin(angle)).addScaledVector(o.dir,d*Math.cos(angle))
   o.after=null;m.reset(start,heading)
   if(Math.abs(m.p.y-o.take.y)>.62)continue
   m.v.copy(o.dir).multiplyScalar(speed)
   m.clock=d*5.36+angle*2.7
   assert.equal(m.tryRope(o),true)
   const a=m.attach,u=blank();u.grab=true
   for(let f=0;!a.met&&f<67;f++){
    const prev=m.p.clone()
    m.step(1/60,u,w)
    assert.ok(prev.distanceTo(m.p)<.234)
    for(const [x,y,z,reach] of [[0,1.045,.074,.236],[0,.564,0,.199],[-.231,.736,.311,.133]]){
     sample.copy(m.p).sub(o.pivot).addScaledVector(left,x).addScaledVector(o.dir,z);sample.y+=y
     const depth=Math.max(0,Math.min(o.cord+.31,sample.dot(a.dir)))
     assert.ok(sample.addScaledVector(a.dir,-depth).length()>reach,'rope '+o.id+' at '+a.flight)
    }
   }
   assert.equal(a.met,true)
  }
 }
})

