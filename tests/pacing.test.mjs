import test from 'node:test'
import assert from 'node:assert/strict'
import {Pacing} from '../src/play/pacing.js'

test('First three seconds stay separate from the latest five, even after the ring wraps',()=>{
 const clock=new Pacing()
 for(let n=0;n<=180;n++)clock.add(n*1000/60,4)
 assert.equal(clock.report().fps,60)
 for(let n=1;n<=1200;n++)clock.add(3000+n*40,7)
 assert.deepEqual(clock.report(),{seconds:51,first:60,fps:25,span:5,work:7,gap:40})
 clock.reset()
 assert.equal(clock.report(),null)
 for(let n=0;n<=100;n++)clock.add(62000+n*20,5)
 assert.deepEqual(clock.report(),{seconds:2,first:0,fps:50,span:2,work:5,gap:20})
})
test('Keep slow gameplay frames and their associated work in the percentiles',()=>{
 const clock=new Pacing()
 let time=0
 for(let n=0;n<=100;n++){
  clock.add(time,n%10===0?16:6)
  time+=n%10===0?40:20
 }
 assert.equal(clock.report().gap,40)
 assert.equal(clock.report().work,16)
 assert.equal(clock.report().fps,45)
 clock.add(3800,3)
 assert.equal(clock.report().span,clock.report().seconds)
})

test('Animation and submission percentiles follow the same recent frames independently',()=>{
 const clock=new Pacing()
 clock.add(0,1)
 for(let i=1;i<=360;i++){
  const update=i%10===1?10:2,submit=i%10===2?16:3
  clock.add(i*20,update+submit,update)
 }
 const r=clock.report()
 assert.equal(r.update,10)
 assert.equal(r.submit,16)
 assert.equal(r.work,18)
 clock.add(7220,3)
 clock.add(7240,4)
 assert.equal(clock.report().submit,undefined)
})

test('Compare held and released input only over uninterrupted runs in the current window',()=>{
 const clock=new Pacing()
 for(let n=0;n<100;n++)clock.add(n*50,8,4,true)
 for(let n=0;n<150;n++)clock.add(5000+n*20,7,3,false)
 assert.match(clock.details(),/Touch held · 20 fps · released · 50 fps/)
 for(let n=0;n<700;n++)clock.add(8000+n*20,7,3,false)
 assert.equal(clock.details(),'')
})

test('A slow-frame sample never waits on the GPU and reset releases the outstanding fence',async()=>{
 const removed=[],reads=[]
 const gl={SYNC_GPU_COMMANDS_COMPLETE:1,TIMEOUT_EXPIRED:2,WAIT_FAILED:3,
  fenceSync(){return {}},deleteSync(f){removed.push(f)},clientWaitSync(f,...args){reads.push(args);return 2}}
 const clock=new Pacing(gl)
 for(let i=0;i<181;i++)clock.add(i*16,6,3)
 assert.equal(clock.gpu.sync,undefined)
 for(let i=1;i<=5;i++)clock.add(2880+i*65,8,4)
 await new Promise(resolve=>setTimeout(resolve,35))
 assert.deepEqual(reads,[[0,0]])
 assert.match(clock.details(),/GPU pending · 1\/1/)
 clock.add(3900,9,4)
 clock.reset()
 assert.equal(removed.length,2)
 assert.equal(clock.details(),'')
})

test('Pending work is assigned to the earliest unfinished boundary and fences are released',async()=>{
 for(const [done,label] of [[0,'Earlier frames 1'],[1,'scene 1'],[2,'finish 1'],[3,'GPU pending · 0/1']]){
  let count=0
  const freed=new Set()
  const gl={SYNC_GPU_COMMANDS_COMPLETE:1,TIMEOUT_EXPIRED:2,WAIT_FAILED:3,
   fenceSync(){return {id:++count}},deleteSync(f){freed.add(f.id)},
   clientWaitSync(f,flags,timeout){
    assert.equal(flags,0);assert.equal(timeout,0)
    return f.id<=done?1:2
   }}
  const clock=new Pacing(gl)
  for(let n=0;n<4;n++){
   clock.gpu.begin(n*55,55)
   clock.gpu.scene(true)
   clock.add(n*55,8,4)
  }
  await new Promise(resolve=>setTimeout(resolve,35))
  assert.equal(count,3)
  assert.equal(freed.size,count)
  assert.ok(clock.details().includes(label))
  assert.match(clock.details(),/Water pass · 1\/1/)
  clock.reset()
  assert.equal(clock.details(),'')
 }
})
