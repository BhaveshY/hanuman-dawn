import test from 'node:test'
import assert from 'node:assert/strict'
import {V,Q,UP} from '../src/math.js'
import {toss,flight,caught,lowered,seated,clear} from '../src/play/mango.js'
import {catchPath,tossedFruit,cupFruit} from '../src/cast/mango-toss.js'

const yaw=a=>Q().setFromAxisAngle(UP,a)
const release={p:V(.303,1.02,.148),q:Q()}
const seat={p:V(.043,.083,.012),q:yaw(.8)}
const hero={root:{position:V(13,2,7),quaternion:yaw(1.37)}}
const scale=.682
function pose(age){
 const root=hero.root
 const basket={
  position:V(.02,.452,-.27).applyQuaternion(root.quaternion).add(root.position),
  quaternion:root.quaternion.clone().multiply(yaw(Math.sin(age*12)*.17))
 }
 const mesh={position:V(),quaternion:Q()}
 const path=catchPath(hero,basket,seat,age)
 tossedFruit(hero,path,release,seat,basket,mesh)
 const relative=mesh.position.clone().sub(root.position).applyQuaternion(root.quaternion.clone().invert())
 return {path,mesh,basket,relative}
}

test('Fruit leaves the fingers, clears the head and descends into the curl',()=>{
 assert.ok(pose(toss).relative.distanceTo(release.p)<1e-6)
 const high=pose(toss+flight*.5).relative
 assert.ok(high.y>1.36&&high.x>.35)
 const end=pose(caught)
 assert.ok(end.relative.distanceTo(end.path.catchAt)<1e-6)
 assert.ok(pose(caught-.03).relative.y>end.relative.y)
})
test('The curl stays under the mango through the catch and gives way at the moving wicker rim',()=>{
 const points=Array.from({length:48},()=>V(0,.71,-.18))
 for(let i=0;i<30;i++){
  const {path,relative}=pose(caught+i*(lowered-caught)/30)
  cupFruit(points,path,scale)
  const cradle=points.slice(-11).map(p=>p.clone().multiplyScalar(scale).sub(relative))
  assert.ok(cradle.some(d=>d.y<-.05))
  assert.ok(cradle.every(d=>d.length()>.052&&d.length()<.068))
 }
 const {basket,mesh}=pose(seated)
 assert.ok(mesh.position.distanceTo(seat.p.clone().applyQuaternion(basket.quaternion).add(basket.position))<1e-6)
 assert.ok(mesh.quaternion.angleTo(basket.quaternion.clone().multiply(seat.q))<1e-6)
 const free=points.map(p=>p.clone())
 cupFruit(points,pose(clear).path,scale)
 assert.deepEqual(points,free)
})
