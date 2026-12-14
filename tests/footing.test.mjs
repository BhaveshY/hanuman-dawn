import test from 'node:test'
import assert from 'node:assert/strict'
import {Land} from '../src/play/land.js'
import {V} from '../src/math.js'
import {Motor,blank} from '../src/play/motor.js'
import {checkStep} from '../src/play/locomotion.js'

const dt=1/60
function highWalk(){
 const land=new Land()
 land.rock([0,5,0],2,2,{flat:true})
 const m=new Motor(land,()=>{})
 m.reset(V(0,5,1.3),0)
 m.secure=true
 return m
}
function go(m,n,move,other={}){
 for(let f=0;f<n;f++){
  const input={...blank(),move:move.clone(),...other}
  m.step(dt,input,{kind:'guide'})
 }
}
test('An exposed step shortens a jog and releases into a deliberate drop',()=>{
 const m=highWalk(),toward=V(0,0,1)
 go(m,23,toward)
 assert.ok(m.checkStep?.brace>.45)
 assert.ok(m.ground)
 const z=m.p.z
 go(m,35,toward)
 assert.ok(!m.ground)
 assert.ok(m.p.z>z+.3)
})
test('Turning away, jumping and sprinting never wait for the edge check',()=>{
 for(const option of ['turn','jump','sprint']){
  const m=highWalk()
  go(m,17,V(0,0,1))
  assert.ok(m.ground&&m.checkStep)
  if(option==='turn'){
   const at=m.p.z
   go(m,13,V(0,0,-1))
   assert.ok(m.p.z<at-.06)
  }else if(option==='jump'){
   go(m,1,V(0,0,1),{tap:true,jump:true})
   go(m,7,V(0,0,1),{jump:true})
   assert.ok(m.v.y>1.3)
  }else{
   go(m,13,V(0,0,1),{run:true})
   assert.ok(m.p.z>2.21)
  }
  assert.equal(m.checkStep,null)
 }
})
test('A joined bough is support even when the previous piece ends',()=>{
 const m=highWalk()
 m.p.z=1.86
 assert.ok(checkStep(m,0,3,dt))
 m.land.log([0,5,1.65],[0,4.78,4],.641)
 assert.equal(checkStep(m,0,3,dt),null)
})
test('A long leap to a higher bough has enough flight time on a released stick',()=>{
 const m=highWalk(),land=m.land
 const end=V(0,6.45,6.61)
 land.log(end,[0,6.58,9],1)
 const target={p:end,kind:'land'}
 const step=opts=>m.step(dt,{...blank(),...opts},target)
 m.v.z=2.92
 step({move:V(0,0,1),jump:true,tap:true})
 for(let f=1;f<=65;f++){
  step(f<6?{move:V(0,0,1),jump:true}:{})
  if(m.ground&&f>9)break
 }
 assert.equal(m.foot.room,land.rooms[1])
 assert.ok(m.ground&&m.jumps===1)
})

