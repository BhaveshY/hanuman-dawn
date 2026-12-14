import test from 'node:test'
import assert from 'node:assert/strict'
import {PerspectiveCamera, Vector4} from 'three'
import {V,UP,forward} from '../src/math.js'
import {riverView} from '../src/world/river.js'
import {reflectCamera} from '../src/world/mirror.js'

test('waterline stays registered from both banks and through lens roll',()=>{
 const view=new PerspectiveCamera(43,1.77,.035,550)
 const mirror=new PerspectiveCamera(),worldUp=UP.clone()
 for(let n=0;n<125;n++){
  const h=-2.33+1.37*n/124
  const p=V(n+59,h,-2)
  view.position.copy(p).add(forward(n*.45,2+n%7))
  view.position.y+=.21+(n%13)*.537
  view.lookAt(p);view.rotateZ(.09*Math.sin(n*.3));view.updateMatrixWorld()
  assert.equal(reflectCamera(view,mirror,h),true)
  assert.ok(Math.abs(mirror.matrixWorld.determinant()-1)<1e-8)
  for(const height of [-.031,.003,.81]){
   const q=p.clone().add(V(.31,height,-.27))
   const reflected=q.clone().project(mirror)
   const image=q.clone()
   image.y=2*h-q.y
   const primary=image.project(view)
   assert.ok(Math.abs(primary.x*.897-reflected.x)<1e-8)
   assert.ok(Math.abs(primary.y*.897+reflected.y)<1e-8)
   assert.equal(reflected.z< -1,height<0)
   const eye=new Vector4(reflected.x,reflected.y,reflected.z,1).applyMatrix4(mirror.projectionMatrixInverse)
   const src=q.applyMatrix4(mirror.matrixWorldInverse)
   assert.ok(Math.abs(eye.z/eye.w-src.z)<1e-7)
  }
  assert.ok(UP.equals(worldUp))
 }
})

import {bodies,edges} from '../tools/sill.mjs'

test('all supported river surfaces match the actual triangles, including chipped edges',()=>{
 const s=bodies()
 assert.ok(s.surfaces>=53)
 assert.ok(s.samples>48000)
 assert.ok(s.peak<1e-6,'foot surface separated from mesh by '+s.peak+'m')
 assert.equal(s.hole+s.fold+s.bad,0)
 assert.equal(s.under,0,'exposed base of rock')
})
test('gravel shore and distant LODs share a water-tight height at every tile boundary',()=>{
 const s=edges()
 assert.ok(s.samples>2000)
 assert.ok(s.worst<1e-7)
})


import {stream} from '../tools/stream.mjs'
import {Drift} from '../src/world/drift.js'

test('the river slows at the margin and accelerates down from the cataract',()=>{
 const water=stream({}),bounds={}
 const calm=water.at(110,0,0,undefined,bounds)
 assert.ok(bounds.gap>1.55)
 const flood=water.at(110,0,1)
 const middle=water.at(110,0,.5)
 assert.ok(calm.x<-.27&&flood.x<calm.x)
 assert.ok(middle.distanceTo(calm.clone().lerp(flood,.5))<1e-8)
 const stranded=water.at(85,0,0,undefined,bounds)
 assert.equal(bounds.gap,0)
 assert.ok(stranded.length()<.04)
 const pouring=water.at(189,10,0)
 assert.ok(pouring.z< -1.78&&pouring.y>.71)
})

test('drifting leaves follow the actual flow, deflect from a shin and pick up the outgoing ring',()=>{
 const land={}
 stream(land)
 const quiet={shin:{value:[]},ripple:{value:[]}}
 const craft=Object.assign(Object.create(Drift.prototype),{land,u:quiet,flow:V(),tip:V(),shore:{}})
 const j={hero:V(110,-2.337,.131),water:0,windCall:0}
 const carry=(x,t)=>{
  const e={x,z:0,age:0,a:.1,seed:1.55,vx:0,vz:0,spin:0}
  for(let k=0;k<t;k++)assert.ok(craft.advect(e,j,k/60,1/60,false))
  return e
 }
 const free=carry(110,180)
 assert.ok(free.x<109.11&&free.x>107.05)
 const rest=carry(110,24)
 quiet.shin.value.push(new Vector4(110,.131,0,.65))
 const e=carry(110,24)
 assert.ok(e.z<rest.z-.139)
 quiet.shin.value=[]
 quiet.ripple.value.push(new Vector4(110,1.3,.296,0))
 const rolling=carry(110,24)
 assert.ok(rolling.z<rest.z-.033)
})


test('The reflection camera covers the whole channel, the pond and damp ledges above the tide',()=>{
 const view=new PerspectiveCamera(43,1.77,.035,550)
 const visible=riverView()
 const sees=(eye,point,tide=-2.33)=>{
  view.position.copy(eye)
  view.lookAt(point);view.updateMatrixWorld()
  const y=Math.tan(view.fov*Math.PI/360)
  return visible(view,{x:y*view.aspect,y},tide)
 }
 for(const aspect of [393/852,16/9,844/390]){
  view.aspect=aspect
  for(let i=0;i<80;i++){
   const h=-2.33+1.38*(i/79)
   const edge=V(i%2?61:302,h,i%3?-27:27)
   const eye=edge.clone().add(forward(i*.211,15+i)).addScaledVector(UP,1.87+.34*i)
   eye.x=Math.max(26,Math.min(356,eye.x))
   assert.ok(sees(eye,edge,h))
  }
  assert.ok(sees(V(-4,1,-29),V(-40.8,-1.45,-58)))
  assert.ok(sees(V(230,8,35),V(230,6.99,44)))
  assert.ok(!sees(V(-4,1,-29),V(-4,1,0)))
  assert.ok(!sees(V(343,57,4),V(363,51,4)))
 }
})

test('A sliver of reflected bank or pond in a corner survives camera roll and projection jitter',()=>{
 const view=new PerspectiveCamera(43,1,.035,550),visible=riverView()
 const tide=-2.33
 const shots=[
  [V(-9,2,-33),V(-19,-1.45,-74.38)],
  [V(84,4,-33),V(61,tide,-27)],
  [V(281,2,34),V(302,tide,27)],
  [V(200,9,47),V(200,6.99,72.8)],
  [V(34.32,1,39),V(60.01,tide,39)]
 ]
 for(const aspect of [393/852,16/9,844/390])for(const fov of [28,48,79]){
  view.aspect=aspect;view.fov=fov;view.updateProjectionMatrix()
  const y=Math.tan(fov*Math.PI/360),proj={x:y*aspect,y}
  for(const u of [-.9999,.9999])for(const v of [-.9999,.9999])for(const [eye,target] of shots){
   view.position.copy(eye)
   const local=V(u*proj.x,v*proj.y,-1).normalize()
   const ray=target.clone().sub(eye).normalize()
   view.quaternion.setFromUnitVectors(local,ray)
   view.updateMatrixWorld()
   // Water uses the centred projection even when the colour pass is jittered.
   view.projectionMatrix.elements[8]=u/810
   view.projectionMatrix.elements[9]=v/810
   assert.equal(visible(view,proj,tide),true,'Lost the edge of the mirror at '+target.toArray())
  }
 }
})

