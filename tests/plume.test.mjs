import test from 'node:test'
import assert from 'node:assert/strict'
import {land} from '../tools/radiance/stage.mjs'
import {platform} from '../tools/rehearse.mjs'
import {Journey} from '../src/play/journey.js'
import {closest} from '../tools/bark-distance.mjs'
import {V} from '../src/math.js'
import {blank} from '../src/play/motor.js'

// Use the rendered skin after the world contact solve. Moving the tip
// with the palms used to pull it through a 15 cm arc in a single frame.
test('The tail trails the hips over the ledge and curls up after a foot has landed',async()=>{
 const {cast}=await platform(land)
 const h=cast.hero,dt=1/60
 for(const root of [land.grips[0],land.grips[1],land.grips[4]]){
  const idx=land.route.find(w=>w.root===root).id
  const j=new Journey(land)
  j.init({idx,p:root.foot.toArray(),yaw:root.axis})
  let last,travel=0,passed=0,settled=0,minimum=Infinity,stretch=0
  const p=V()
  for(let i=0;i<960&&settled<34;i++){
   const input=blank()
   if(i>=28&&j.idx===idx){
    input.reach=i===28;input.grab=i<36;input.up=1
    input.jump=i>=34&&j.m.mode==='root'
    input.move.copy(root.dir)
   }
   j.tick(dt,input)
   cast.update(j,j.time,dt,false)
   const b=j.m.attach?.perching
   if(!b&&j.idx===idx)continue
   const rings=h.tail.centres,at=u=>h.root.localToWorld(rings.at(u).clone())
   const tip=at(-1),height=tip.y-at(0).y
   if(last)travel=Math.max(travel,tip.distanceTo(last))
   if(b&&b.u>.271&&b.u<.731){
    for(const node of h.tassel.nodes){
     p.copy(node.p).applyQuaternion(h.b.hips.net).add(h.b.hips.here)
      .multiplyScalar(h.scale).applyQuaternion(h.root.quaternion).add(h.root.position)
     minimum=Math.min(minimum,closest(root.stem,p))
     for(const q of [node.right,node.bottom]){
      if(q!==node)stretch=Math.max(stretch,node.p.distanceTo(q.p)/node.rest.distanceTo(q.rest))
     }
    }
   }
   if(b&&b.u>.61&&b.u<.71){
    assert.ok(height<-.25,'Trailing tuft rose before the first foot')
    passed++
   }
   if(!b&&++settled>=34)assert.ok(height>.08,'Curl did not recover')
   last=tip
  }
  assert.ok(passed>=5&&settled>=34,'Did not finish the pull-over')
  assert.ok(minimum>=0&&minimum<10,'Hem against raised bark '+minimum+' mm')
  assert.ok(stretch<1.38,'Tie distorted over the lip '+stretch)
  assert.ok(travel<.095,'Tuft swept '+travel+' m in one 60 Hz frame')
 }
})
