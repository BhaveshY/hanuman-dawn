import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {grassView} from '../src/world/grass-view.js'
import {GroundPlants} from '../src/world/parting.js'
import {gardenView} from '../src/world/garden-view.js'
import {plantSample} from '../src/world/understory.js'

function turf(sample){
 const data=new Uint16Array(8*8*4)
 for(let i=0;i<64;i++){
  const [height,lane,water]=sample(i%8,Math.floor(i/8))
  data.set([height,lane,1,water].map(T.DataUtils.toHalfFloat),4*i)
 }
 const view=grassView({image:{width:8,height:8,data}})
 const geometry=new T.InstancedBufferGeometry()
 view.add(geometry,[0,0,0,.115])
 const camera=new T.PerspectiveCamera(54,16/9,.035,550)
 return (x,y,z)=>{
  camera.position.set(x,y,z)
  camera.lookAt(x,0,z-.01)
  camera.updateMatrixWorld()
  view.prepare(camera)
  return geometry.instanceCount
 }
}
test('Blade culling keeps mixed samples from adjacent soil texels and handles height on a stationary column',()=>{
 const count=turf(x=>x<4?[1,2.4,0]:[1,.12,1])
 for(const y of [2,22,22.996,23.5,23,2])assert.equal(count(-70.25,y,-114.25),y>23?0:1)
})
test('Near the ground, preserve the original instance slots even on dry or bare soil',()=>{
 for(const tuple of [[0,0,1],[0,2,0],[0,.68,.8],[0,3,.03]])
  assert.equal(turf(()=>tuple)(-71,2,-114),1)
})
test('Keep the whole field if even one ground sample is in reach, then restore on descent',()=>{
 const count=turf((x,z)=>[x===0&&z===0?2:0,2,1])
 assert.equal(count(-72,23,-116),1)
 assert.equal(count(-69,23,-113),0)
 assert.equal(count(-72,23,-116),1)
 assert.equal(count(-72,32,-116),0)
 assert.equal(count(-72,2,-116),1)
 assert.equal(count(-72,-24,-116),0)
 assert.equal(count(-72,2,-116),1)
})
test('Close plant storage spans neighbouring cells without losing any of the far field',()=>{
 const scene=new T.Scene(),ink=new T.MeshBasicMaterial(),kind=2
 const make=(x,z)=>{
  const mats=Array.from({length:7},(_,i)=>new T.Matrix4().makeTranslation(x+i*.09,0,z))
  const mesh=new T.InstancedMesh(plantSample(kind),ink,mats.length)
  mats.forEach((v,i)=>mesh.setMatrixAt(i,v))
  mesh.computeBoundingSphere()
  const tile={mesh,p:mesh.boundingSphere.center,r:mesh.boundingSphere.radius}
  return {kind,tile,mats,entries:[],near:[]}
 }
 const groups=[make(-1,-1),make(-1,1),make(.5,1),make(.5,-1),make(-54,-4),make(61,1)]
 const beds=new GroundPlants(scene,ink,groups)
 const first=scene.children.length
 const prepare=gardenView(scene,groups,beds.buffers)
 const outputs=scene.children.slice(first)
 const cam=new T.PerspectiveCamera(75,2,.035,550)
 const total=groups.reduce((n,g)=>n+g.mats.length,0)
 const close=beds.buffers[kind]
 assert.ok(close.instanceMatrix.count<total)
 for(const x of [0,-54,61,-.3,1,4,0,-1]){
  cam.position.set(x,1,0)
  beds.step(cam,null,1/60)
  assert.ok(close.count<=close.instanceMatrix.count)
  assert.equal(close.count+groups.reduce((n,g)=>n+g.tile.mesh.count,0),total)
  if(x===0)assert.equal(close.count,28)
 }
 cam.position.set(0,20,91)
 cam.lookAt(0,0,0)
 cam.updateMatrixWorld()
 beds.step(cam,null,1/60)
 prepare(cam,1)
 assert.equal(outputs.reduce((n,m)=>n+m.count,0),total)
 for(const m of outputs)assert.ok(m.count<=m.instanceMatrix.count)
 const versions=()=>outputs.map(m=>m.instanceMatrix.version)
 const before=versions()
 prepare(cam,1)
 assert.deepEqual(versions(),before)
 // Even with a fixed eye and instance count, a displaced stem must
 // invalidate its batch. Restoring it should cause one last upload.
 const stem=groups[0].tile.mesh.instanceMatrix
 stem.array[12]+=.25
 prepare(cam,1)
 const moved=versions()
 assert.notDeepEqual(moved,before)
 stem.array[12]-=.25
 prepare(cam,1)
 assert.notDeepEqual(versions(),moved)
})
