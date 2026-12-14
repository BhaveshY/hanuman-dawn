import test from 'node:test'
import assert from 'node:assert/strict'
import {V} from '../src/math.js'
import {wash,dampness} from '../src/play/moisture.js'
import {WetPrints,printUniforms} from '../src/world/prints.js'

function setUp(){
 const u=printUniforms(),p=V(82,-1.8,0)
 const room={type:'rock',p:p.clone(),id:17,dy:0}
 const floor={room,y:p.y,depth:-.53}
 const land={ground:()=>floor.y,surface:()=>floor}
 const prints=new WetPrints({land,light:{u}}),gait={ground:true,p,foot:floor}
 const leg={L:0,R:.27}
 const hero={local(key){
  return p.clone().add(V(key.endsWith('L')?-.077:.077,leg[key.at(-1)],key.startsWith('toe')?.061:-.058))
 }}
 const step=(t,rain=0)=>prints.step(hero,gait,floor.depth,t,1/60,rain)
 return {step,u,prints,leg,gait,room,floor}
}

test('mist wets the lower ledges and fades out beyond reach of the river',()=>{
 const {floor,room}=setUp()
 assert.equal(wash(floor),1)
 floor.depth=-1.576
 assert.ok(Math.abs(wash(floor)-.5)<.00001)
 floor.depth=-2.7
 assert.equal(wash(floor),0)
 floor.depth=.14
 assert.equal(wash(floor),0)
 floor.depth=-.14;room.p.x=35
 assert.equal(wash(floor),0)
 assert.equal(dampness(floor,.85),.85)
 room.p.x=121;room.type='limb'
 assert.equal(wash(floor),0)
})

test('pressure follows a moving slab, one ripple per foot, one mark per load',()=>{
 const {step,u,room,gait,leg}=setUp()
 step(0)
 assert.equal(u.treadCount.value,1)
 assert.equal(u.tread.value[0].w,room.id+1)
 assert.equal(u.capCount.value,1)
 const y=u.tread.value[0].y
 leg.L=.06;step(.042);leg.L=0;room.dy=-.021;step(.113)
 assert.equal(u.treadCount.value,1)
 assert.equal(u.capWave.value[0].y,y+room.dy)
 assert.equal(u.tread.value[0].y,y+room.dy)
 leg.R=0;step(.241)
 assert.equal(u.capCount.value,2)
 assert.equal(Math.sign(u.treadShape.value[0].z),-1)
 assert.equal(Math.sign(u.treadShape.value[1].z),1)
 gait.ground=false
 step(.982)
 assert.equal(u.capCount.value,0)
 assert.equal(u.treadCount.value,2)
 step(7.5)
 assert.equal(u.treadCount.value,0)
})

test('a wet foot crosses onto dry soil, then rain erases the evidence',()=>{
 const {step,u,floor,leg,prints}=setUp()
 floor.room=null;floor.depth=.11
 step(0)
 assert.equal(u.treadCount.value,0)
 floor.depth=-9
 step(.1)
 assert.equal(u.treadCount.value,1)
 assert.equal(u.capCount.value,0)
 assert.equal(u.tread.value[0].w,0)
 const load=u.treadShape.value[0].z
 leg.L=.076;step(.2);leg.L=0;step(.52)
 assert.ok(u.treadShape.value[0].z<load)
 prints.clear()
 step(1,1)
 assert.equal(u.treadCount.value,1)
 leg.L=.076;step(2.6,1)
 assert.equal(u.treadCount.value,0)
 prints.clear()
 assert.equal(u.capCount.value,0)
})

