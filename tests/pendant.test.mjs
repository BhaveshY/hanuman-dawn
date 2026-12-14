import test from 'node:test'
import assert from 'node:assert/strict'
import {Group} from 'three'
import {V} from '../src/math.js'
import {pendants} from '../src/cast/suspension.js'

function swing(hz){
 const head=new Group(),pivot=new Group(),down=V(0,-1,0)
 head.add(pivot);pivot.position.set(.103,-.012,.05)
 const pin=pivot.position.clone()
 const sim=pendants([{pivot,side:1,length:.013,drag:.36,limit:.565,inward:.107,back:.167}])
 const series=[]
 for(let i=0;i<2*hz+1;i++){
  const t=i/hz
  head.position.z=.104*Math.min(1,t/.49)**2
  head.rotation.z=.38*Math.sin(t*7.9)*Math.max(0,1-t/.62)
  sim.update(t,1/hz)
  const p=down.clone().applyQuaternion(pivot.quaternion)
  assert.ok(p.x>=-.10701&&p.z>=-.16701)
  assert.ok(p.length()>.99999&&Math.hypot(p.x,p.z)<.56501)
  assert.equal(pin.distanceTo(pivot.position),0)
  series.push(p)
 }
 return {series,sim,head,pivot}
}
test('A swinging piece follows acceleration, then comes to rest with its pin fixed',()=>{
 const {series}=swing(60)
 assert.ok(Math.max(...series.map(q=>q.z))>.079)
 assert.ok(series.at(-1).distanceTo(V(0,-1,0))<.00001)
})
test('Earring clearance persists across refresh rates and checkpoint changes',()=>{
 for(const hz of [30,60,90,120]){
  const {head,sim,pivot}=swing(hz)
  head.position.y=28
  sim.update(2+1/hz,1/hz)
  assert.ok(pivot.quaternion.w>.999999)
  assert.ok(sim.items[0].rate.length()<.001)
  sim.reset()
  assert.equal(sim.items[0].ready,false)
 }
})

