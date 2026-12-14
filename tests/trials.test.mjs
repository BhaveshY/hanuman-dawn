import test from 'node:test'
import assert from 'node:assert/strict'
import {V,PI,forward,flat,direction} from '../src/math.js'
import {intersectCloud,radial,axial} from '../src/cast/contact-skin.js'
import {canRise,startRise} from '../src/play/skyfall.js'
import {Journey} from '../src/play/journey.js'
import {blank} from '../src/play/motor.js'
import {chapter} from '../src/play/story.js'
import {clearings} from '../src/play/glade.js'
import {fullGust,windRise,windGrade,withinGust,reachOf} from '../src/play/wind-art.js'

const dt=1/60
function glade(k,seed=6173){
 const land=chapter(),events=[]
 const j=new Journey(land,(kind,p,d)=>{if(kind==='spirit')events.push({p:p.clone(),...d})})
 const {at,x,z,heading}=clearings[k]
 j.init({idx:at,windSeed:seed,p:[x,land.soil(x,z),z],yaw:heading})
 const a=j.trial,b=a.enemy
 a.live=true
 b.p.copy(a.field.place)
 j.m.ground=true
 j.hero.copy(b.p).add(forward(heading,1.116))
 b.yaw=a.line=direction(b.p,j.hero)
 return {j,a,b,events}
}
test('A missed dodge transfers momentum and the same rush cannot hit twice',()=>{
 for(const kind of [0,2]){
  const {j,a,b,events}=glade(kind)
  if(kind===2)a.commit()
  else{a.goal=b.p.clone().add(forward(a.line,3));a.change('dart',.585)}
  const line=forward(a.line)
  b.v.copy(line).multiplyScalar(8)
  const base=j.hero.y
  a.step(dt)
  assert.equal(a.hurt,1)
  assert.equal(a.mode,'brake')
  assert(b.v.dot(line)<4.4)
  assert(j.m.v.dot(line)>4)
  assert(!a.harm(b.p,4,'dart'))
  assert.equal(a.hurt,1)
  if(kind===2){
   assert(!j.m.ground)
   assert(j.m.v.y>1.8)
   assert(!j.m.coil)
  }
  const impact=events.find(o=>o.effect==='tumble')
  assert(impact&&impact.p.y>base+.73)
  assert(flat(impact.p,j.hero)<.44)
 }
})
test('Stepping clear preserves the full-speed rush',()=>{
 const {j,a,b}=glade(2)
 a.commit()
 j.hero.add(forward(a.line+PI/2,.83))
 b.v.copy(forward(a.line,8))
 a.step(dt)
 assert.equal(a.hurt,0)
 assert.equal(a.mode,'rush')
 assert(b.v.length()>6.5)
 assert(j.m.ground)
})
test('A sprout waits for a foot to lift instead of ejecting the child',()=>{
 const {j,a}=glade(2)
 a.change('brace',8);a.fired=true
 const p=j.hero.clone(),root={p:p.clone(),height:0,age:0,yaw:0,i:0}
 a.thorns.push(root)
 for(let i=0;i<60;i++){
  a.step(dt)
  a.contact(o=>assert.notEqual(o,root))
  assert(root.height<.105)
 }
 j.hero.add(forward(a.line,1.23))
 for(let i=0;i<26;i++)a.step(dt)
 assert(root.height>.96)
 j.hero.copy(p).add(V(0,1.271,0))
 for(let i=0;i<11;i++)a.step(dt)
 assert(root.height<.105)
})
test('An approach checks the last stride without taking speed from a dodge or jump',()=>{
 for(const kind of [0,1,2]){
  const {j,a}=glade(kind)
  const heading=direction(j.hero,a.p)
  const approach={...blank(),move:forward(heading),up:1,run:true}
  j.arts.tick(dt,approach)
  assert(approach.move.length()<.05)
  for(const [angle,jump] of [[PI,false],[PI/2,false],[-PI/2,false],[0,true]]){
   const u={...blank(),move:forward(heading+angle),up:Math.cos(angle),across:-Math.sin(angle),jump,run:true}
   j.arts.tick(dt,u)
   assert(u.move.length()>.99)
  }
 }
})

test('The charge cue agrees with the release result at multiple tick rates',()=>{
 for(const hz of [48,60,90,120]){
  for(const offset of [-1,0,1,25]){
   const {j,events}=glade(0)
   let ready=false
   const gap=1/hz
   for(let f=0;f<3*hz;f++){
    j.time+=gap
    const a=j.arts,s=a.stroke
    const ease=t=>t<=0?0:t>=1?1:t*t*(3-2*t)
    const release=s?.phase==='gather'&&ease(((j.time-offset*gap-s.born)/s.duration-.048)/.903)>=fullGust
    a.tick(gap,{...blank(),wield:!release,strike:f===0})
    ready=events.some(e=>e.effect==='ready')
    assert.equal(ready,a.charge>=fullGust)
    if(release){
     assert.equal(a.stroke.charged,offset>=0)
     assert.equal(a.stroke.charged,ready)
     break
    }
   }
   assert.equal(j.arts.stroke?.phase,'arc')
   assert.equal(events.filter(e=>e.effect==='ready').length,Number(ready))
  }
 }
})

test('A gust travels over the bank but air alone cannot win the encounter',()=>{
 // A wave still catches decoys and loose foliage at this distance.
 for(const rise of [1.32,-1.32]){
  const {j,a,b}=glade(1)
  a.wins=1;a.change('rest',1.81)
  j.hero.copy(b.p).add(V(0,-rise,-2.61));j.m.yaw=0
  assert.equal(a.hint?.text,'Get closer')
  for(let f=0;f<31;f++){
   j.time+=dt;j.arts.tick(dt,{...blank(),strike:f===0,wield:f===0})
  }
  assert.equal(a.hits,0)
  assert.equal(a.max,a.bravery)
  const wave=j.arts.wave
  assert(Math.abs(windRise(wave,2.61)-rise)<.001)
  assert(Math.abs(Math.hypot(wave.reach,windRise(wave,wave.reach))-2.966)<.001)
  const y=wave.p.y
  j.hero.y+=1
  assert.equal(wave.p.y,y)
  assert(!withinGust(wave,2.61,-rise,b.radius))
 }
})
test('Steep ground consumes reach and the hint asks for a step closer',()=>{
 const {j,a,b}=glade(1)
 a.change('rest',1.81)
 j.hero.copy(b.p).add(V(0,-1.66,-3.14))
 const grade=windGrade(1.66,3.14)
 assert(3.14<reachOf({})+b.radius)
 assert(!withinGust({grade},3.14,1.66,b.radius))
 assert.equal(a.hint.text,'Get closer')
 j.hero.copy(b.p).add(V(0,-2.495,-5.911))
 assert.equal(a.hint.text,'Get closer')
})


test('The first moving surface wins, even when both pass beyond one another in one tick',()=>{
 const line=V(0,1,0)
 const from=V(-.5,0,0),to=V(.51,0,0)
 const prior=[.18,0,0,.06,0,0,.11,.14,0],now=[.18,0,0,-.17,0,0,-.31,.14,0]
 const meet=intersectCloud(from,to,line,prior,now)
 assert.equal(meet.index,1)
 assert(Math.abs(meet.first-(.56-radial)/1.24)<.00001)
 assert(Math.abs(meet.centre.distanceTo(meet.at)-radial)<.00001)
 assert.equal(meet.at.x,-.17)
 assert.equal(intersectCloud(from,to,line,[0,axial+.0001,0],[0,axial+.0001,0]),null)
 const lifted=intersectCloud(V(),V(),line,[0,.86,0],[0,-.86,0])
 assert(Math.abs(lifted.first-(.86-axial)/1.72)<.00001)
})
const sweep=(j,a)=>({
 u:.395,now:j.time,at:a.p.clone().add(V(0,.88,0)),speed:11.77,
 change:a.p.clone().sub(j.hero).normalize().multiplyScalar(.16),normal:V(0,0,-1)
})
test('No double credit for one sweep, and only four clean contacts open a leap',()=>{
 for(let k=0;k<3;k++){
  const {j,a,events}=glade(k)
  j.m.yaw=direction(j.hero,a.p)
  a.wins=1;a.change('rest',1.8)
  for(let n=0;n<4;n++){
   const strike={duration:.431,combo:n%3}
   a.time+=.52;j.time+=.52
   const c=sweep(j,a)
   assert(a.struck(strike,c))
   assert.equal(strike.contact,c)
   assert.equal(a.struck(strike,c),false)
   assert.equal(a.chain,n+1)
   assert.equal(canRise(a),n===3)
  }
  assert.equal(a.hits,4)
  assert.equal(events.filter(x=>x.effect==='opening').length,1)
  startRise(j.arts,a)
  const rise=j.arts.stroke
  assert(rise.special)
  assert.equal(rise.u,0)
  assert(rise.duration>1.249)
  assert(a.struck(rise,sweep(j,a)))
  assert.equal(a.rises,1)
  assert.equal(a.chain,0)
  assert.equal(canRise(a),false)
 }
})
test('A defended contact has recoil and drops the chain without granting damage',()=>{
 const {j,a,events}=glade(2)
 a.chain=3;a.change('scrape',.848)
 const strike={duration:.412,combo:2}
 const v=j.m.v.clone()
 assert(a.struck(strike,sweep(j,a)))
 assert.equal(a.hits,0)
 assert.equal(a.bravery,a.max)
 assert.equal(a.chain,0)
 assert.equal(strike.contact.blocked,true)
 assert(v.distanceTo(j.m.v)>.8)
 assert.equal(events.filter(x=>x.effect==='glance').length,1)
})


test('Cleared encounters stay cleared when the child is in the air as the path reopens',()=>{
 for(let k=0;k<3;k++){
  const {j,a}=glade(k)
  const footing=structuredClone(j.lastCheckpoint)
  j.m.yaw=direction(j.hero,a.p)
  a.change('rest',1.8)
  a.bravery=.21
  j.m.ground=false
  assert.ok(a.struck({duration:.431,combo:0},sweep(j,a)))
  assert.equal(a.done,true)
  a.finish()
  const resume=j.lastCheckpoint
  assert.deepEqual(resume.p,footing.p)
  assert.equal(resume.room,footing.room)
  assert.ok(resume.peace&(1<<k))
  j.init(resume)
  assert.equal(j.trial,null)
  assert.ok(j.m.ground)
 }
})

test('the vulture gives a single jump cue near the arriving wave, not at takeoff',()=>{
 const {j,a}=glade(1)
 a.arc()
 assert.equal(a.hint.text,'Watch the landing')
 const landing=a.fly.to.clone()
 // At 2.64 m the wave is already 0.64 s away on touchdown.
 // Farther out there is still time to watch it start travelling.
 j.hero.copy(landing).add(V(0,0,2.64))
 a.land()
 assert.equal(a.hint.text,'Jump over the ripple')
 j.hero.copy(landing).add(V(0,0,3.47))
 assert.equal(a.hint.text,'Watch the landing')
 for(let tick=0;tick<60&&a.hint?.key!=='jump';tick++)a.step(dt)
 assert.equal(a.hint?.key,'jump')
 assert.ok(a.ring.age>.04&&a.ring.age<.33)
 j.m.coil={left:.048,total:.048}
 assert.notEqual(a.hint?.key,'jump')
 j.m.coil=null
 j.m.ground=false;j.m.sinceLeap=.19
 assert.notEqual(a.hint?.key,'jump')
})
test('holding briefly during a clear opening does not turn every quick strike into a charge tutorial',()=>{
 const {j,a}=glade(2)
 a.change('rest',1.8)
 j.arts.stroke={phase:'gather'}
 j.arts.charge=.17
 assert.notEqual(a.hint?.text,'Hold to gather wind')
 j.arts.charge=1
 assert.equal(a.hint?.text,'Release the wind')
 a.change('brace',1.16)
 j.arts.charge=.27
 assert.equal(a.hint?.text,'Hold to gather wind')
})

test('The guide anticipates incoming danger even beyond striking distance',()=>{
 for(const [kind,mode,label] of [[0,'crouch','Move aside'],[0,'dart','Move aside'],[1,'gather','Watch the landing'],[2,'scrape','Step out of its path'],[2,'rush','Move aside']]){
  const {j,a}=glade(kind)
  j.hero.addScaledVector(forward(a.enemy.yaw),5.2)
  a.change(mode,.9)
  assert.equal(a.hint?.text,label,mode)
 }
})


test('The sanctuary stills both sides and the guide leads out to the clearing',()=>{
 const {j,a}=glade(2)
 a.mist=1
 a.bramble()
 a.commit()
 j.hero.set(236.31,j.land.soil(236.31,-32.12),-32.12)
 const bravery=a.bravery
 j.arts.tick(dt,blank())
 assert.ok(a.shelter)
 assert.equal(a.hint.text,'Back to the clearing')
 assert.equal(a.harm(a.p,3,'rush'),false)
 a.step(dt)
 assert.equal(a.mode,'return')
 assert.equal(a.thorns.length,0)
 assert.equal(j.guide,a.field.centre)
 assert.equal(a.bravery,bravery)
 j.hero.copy(j.guide)
 j.arts.tick(dt,blank())
 a.step(dt)
 assert.ok(!a.shelter)
 assert.equal(a.mode,'approach')
 assert.equal(a.mist,1)
 assert.equal(j.guide,a.p)
})

test('A successful dodge ends the sidestep cue while the creature runs past',()=>{
 for(const kind of [0,2]){
  const {j,a}=glade(kind)
  if(kind)a.commit()
  else a.change('dart')
  j.nextCall=4
  assert.equal(a.hint?.text,'Move aside')
  j.hero.addScaledVector(forward(a.line+PI*.5),2.28)
  assert.equal(a.hint,null)
  j.hero.copy(a.p).addScaledVector(forward(a.line),-1.6)
  assert.equal(a.hint,null)
 }
})


test('Starting a new chain on the backswing still advances the next gesture',()=>{
 const {j,a}=glade(2)
 a.change('rest',1.8)
 const art=j.arts
 for(const lead of [1,2,0]){
  art.volley=lead;art.lastPulse=j.time-.61;a.chain=1
  art.begin()
  assert.equal(art.stroke.combo,(lead+1)%3)
  a.chain=2;art.lastPulse=j.time-1.11
  art.begin()
  assert.equal(art.stroke.combo,(lead+2)%3)
 }
})


test('The lowered muzzle makes room before the child steps into a bow, then gives it back',()=>{
 for(const kind of [0,1,2]){
  const {j,a,b}=glade(kind),line=forward(a.line)
  j.time=1
  const probe=(t,start)=>{
   a.time=a.since+t
   j.hero.copy(b.p).addScaledVector(line,start)
   j.personalSpace(j.hero.clone())
   return flat(j.hero,b.p)
  }
  a.reaction={special:true}
  a.change('reel',.951)
  const base=probe(0,.943)
  let previous=base
  // Keep approaching at a four metre per second run, as in play.
  for(let f=1;f<57;f++){
   const next=probe(f*dt,previous-4*dt)
   assert.ok(Math.abs(next-previous)<.109,'Discontinuous reach '+kind)
   if(f===30)assert.ok(next>=base+.219,'No room at the bottom of the bow '+kind)
   previous=next
  }
  assert.ok(Math.abs(previous-base)<1e-5)
  if(kind===2){
   a.prepareRush(false)
   assert.ok(probe(.502,1.386)>1.71)
   a.commit()
   j.hero.copy(b.p).addScaledVector(line,.509).add(forward(a.line+PI/2,.804))
   j.personalSpace(j.hero.clone())
   assert.ok(j.hero.clone().sub(b.p).dot(forward(a.line+PI/2))>1.09)
   assert.ok(Math.abs(j.hero.clone().sub(b.p).dot(line)-.509)<.001)
  }
 }
})

test('The first Wind prompt meets the boar on both an accelerating and a full-speed rush',()=>{
 for(const frames of [30,60,120])for(const speed of [0,5.6,8.52]){
  const {j,a,b,events}=glade(2)
  const line=forward(a.line)
  j.hero.copy(b.p).addScaledVector(line,4.8)
  b.v.copy(line).multiplyScalar(speed)
  a.commit();j.time=1;j.nextCall=0
  if(!speed)assert.notEqual(a.hint?.key,'call')
  let pressed=false
  for(let n=0;n<frames&&a.mode==='rush';n++){
   if(!pressed&&a.hint?.key==='call'){
    j.check({call:true,move:V()})
    pressed=true
   }
   j.time+=1/frames
   a.step(1/frames)
  }
  assert.ok(pressed)
  assert.equal(a.hurt,0)
  assert.equal(a.mode,'brake')
  assert.equal(events.filter(o=>o.effect==='parry').length,1)
  assert.ok(j.nextCall>j.time)
 }
})
test('An early call expires and leaves the next oncoming rush dangerous',()=>{
 const {j,a,b}=glade(2)
 j.hero.copy(b.p).addScaledVector(forward(a.line),5.24)
 a.commit();a.ward()
 assert.equal(a.turnInReach,false)
 for(let n=0;n<60&&a.mode==='rush';n++)a.step(dt)
 assert.equal(a.hurt,1)
})

