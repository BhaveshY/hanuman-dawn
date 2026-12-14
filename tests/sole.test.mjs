import test from 'node:test'
import assert from 'node:assert/strict'
import {Vector4} from 'three'
import {V} from '../src/math.js'
import {hasSupport} from '../src/cast/sole.js'
import {platform} from '../tools/rehearse.mjs'
import {traverse} from '../tools/traverse.mjs'
import {mount} from '../tools/curb.mjs'
import {pressureMemory} from '../src/world/velvet.js'

test('The actual weighted heel, arch and toes meet the bark without a sharp hitch',async()=>{
 const {cast:{hero}}=await platform()
 for(const k of ['L','R']){
  const samples=hero.soles[k]
  assert.ok(samples.length>=12&&samples.length<90)
  assert.ok(samples.some(p=>p.a!==0)&&samples.some(p=>p.a===0))
 }
 for(const [pitch,speed,camber] of [[-.38,1.15,.038],[-.31,3.14,-.132],[0,2.4,.15],[.31,1.9,-.08],[.47,3.14,.043],[.2,5.6,-.14]]){
  const d=traverse(hero,pitch,speed,{camber,skinCheck:true,seconds:.88})
  const at=()=>JSON.stringify(d)
  assert.ok(d.weight>.213,at())
  assert.ok(d.light<2&&d.buried> -1.6,at())
  assert.ok(d.skim> -2.4,at())
  assert.ok(d.hip<13&&d.head<14,at())
 }
 hero.place(V())
 assert.equal(hasSupport(hero,{bough:true,groundAt:()=>-.5},'L',hero.b.footL,hero.b.toeL),false)
})

test('Bent fronds relax after the foot leaves, including when a checkpoint is loaded',()=>{
 const pads=Array.from({length:6},(_,i)=>new Vector4(i,.007,i+1,1))
 const memory=pressureMemory(pads)
 const j={time:1,m:{ground:true,foot:{room:{sapwood:{}}}}}
 memory.update(j)
 assert.deepEqual(memory.wake.filter(p=>p.w>0).map(p=>p.x),[1,2,4,5])
 j.m.ground=false
 j.time+=.09;memory.update(j)
 assert.ok(memory.wake[0].w>0&&memory.wake[0].w<.8)
 j.time+=.26;memory.update(j)
 assert.ok(memory.wake.every(p=>p.w===0))
 j.m.ground=true;j.time+=.09;memory.update(j)
 assert.ok(memory.wake.some(p=>p.w>0))
 j.m={ground:false};memory.update(j)
 assert.ok(memory.wake.every(p=>p.w===0))
})


test('Step onto a glancing corner from both sides with a low push and a high plant',async()=>{
 const {cast:{hero}}=await platform()
 for(const across of [-.86,0,.79])for(const mode of ['walk','jog','sprint']){
  const shot=mount(hero,.38,across,mode,{phase:.25})
  const at=()=>JSON.stringify([across,mode,shot.d,shot.jerk,shot.min,shot.shin])
  assert.ok(shot.first,at())
  assert.ok(shot.min>=-3&&shot.d<73&&shot.shin<43&&shot.jerk<40,at())
  assert.ok(shot.trace.some(f=>f.riser< -70&&f.riser> -166&&f.contact),at())
  assert.ok(shot.trace.some(f=>f.riser>23&&f.riser<139&&f.contact),at())
 }
 for(const reverse of [false,true])for(const across of [-.86,.79]){
  const shot=mount(hero,.38,across,'walk',{stop:-.31,reverse})
  assert.equal(shot.first,null)
  assert.ok(shot.min>=-3,String(shot.min))
 }
})

