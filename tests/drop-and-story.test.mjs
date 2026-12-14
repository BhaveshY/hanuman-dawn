import test from 'node:test'
import assert from 'node:assert/strict'
import {forward,flat} from '../src/math.js'
import {Motor,blank} from '../src/play/motor.js'
import {Journey} from '../src/play/journey.js'
import {chapter} from '../src/play/story.js'

const land=chapter()
test('A jump or a walk off a high limb reaches the lower surface without automatic recall',()=>{
 for(const i of [6,11,12,100,111,125]){
  const stage=land.route[i]
  for(const jump of [false,true]){
   const m=new Motor(land,()=>{})
   const heading=i>=111?1.048:0; m.reset(stage.p,heading);m.secure=true
   for(let frame=0;frame<360;frame++){
    m.step(1/60,{...blank(),move:forward(heading),run:true,tap:jump&&frame===0},stage)
    assert.equal(m.mode,'free','automatic recall from '+i)
    if(m.ground&&m.p.y<stage.p.y-3.5)break
   }
   assert.ok(m.ground&&m.p.y<stage.p.y-3.5,'no landing at '+i)
   assert.ok(flat(m.safe,m.p)<.38)
   assert.equal(m.falls,0)
   m.tether('call')
   assert.ok(m.attach.to.y>m.p.y+3.5,'lost high route at '+i)
  }
 }
})
test('The opening exchange has room to settle but a player may walk away',()=>{
 const j=new Journey(land),last=j.dialogue.queue.at(-1)
 assert.equal(last.id,'dare')
 const end=last.when+last.duration
 for(let i=0;i<60*(end+.85);i++)j.tick(1/60,blank())
 assert.equal(j.openingTurn,0)
 for(let i=0;i<190;i++)j.tick(1/60,blank())
 assert.equal(j.openingTurn,1)
 j.init()
 for(let i=0;i<180;i++)j.tick(1/60,{...blank(),move:forward(0)})
 assert.ok(j.openingTurn>.7)
})
test('The theft has one audible handoff before the chase, even at low frame rates',()=>{
 for(const rate of [30,60,90]){
  const cues=[]
  const j=new Journey(land,key=>{if(key==='basket')cues.push(j.time)})
  j.init({idx:12,p:land.route[12].p.toArray(),yaw:4.816,stars:[],total:44})
  j.nextMark()
  const at=j.time
  for(let i=0;i<rate*3;i++){
   j.tick(1/rate,blank())
   if(i<rate*2)assert.equal(j.race.progress,0)
  }
  assert.equal(cues.length,1)
  assert.ok(cues[0]-at>1.41&&cues[0]-at<1.49)
  assert.ok(j.race.progress>1)
 }
})
