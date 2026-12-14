import test from 'node:test'
import assert from 'node:assert/strict'
import {Scene,PerspectiveCamera,OrthographicCamera,Vector3} from 'three'
import {Light,CAST} from '../src/film/light.js'
import {skinBounds} from '../src/film/skin-bounds.js'
import {make} from '../tools/animal-stage.mjs'

test('Invisible wings catch up on the first visible pass, even when only the shadow sees them',async()=>{
 const scene=new Scene(),light=new Light()
 const bird=await make('peacock',{scene,light},.94)
 const feathers=bird.plumes,mesh=feathers.quills
 const attr=mesh.geometry.attributes.position
 const fit=skinBounds(scene)
 const away=new PerspectiveCamera(35,1,.1,80)
 away.position.set(0,0,-12)
 const sun=new OrthographicCamera(-3,3,3,-3,.1,40)
 sun.position.set(2,6,3)
 sun.lookAt(0,0,0)
 sun.layers.set(CAST)
 const lens=new PerspectiveCamera(55,1,.1,80)
 lens.position.set(0,.5,6)
 const draw=camera=>{
  camera.updateMatrixWorld()
  scene.onBeforeRender(null,scene,camera,null)
 }
 const path={begin:0,duration:1},point=new Vector3()
 const pose=u=>{
  bird.show(new Vector3(),u*2,'flutter-up',.016,{hero:new Vector3(),time:u})
  feathers.step(bird,{listen:0,path},u)
  scene.updateMatrixWorld(true)
  fit()
  assert.ok(mesh.frustumCulled)
 }
 const start=attr.version
 for(let i=0;i<15;i++){
  pose(i/80)
  draw(away)
 }
 assert.equal(attr.version,start)
 draw(sun)
 assert.equal(attr.version,start+1)
 draw(lens)
 assert.equal(attr.version,start+1)
 for(let i=15;i<=80;i++){
  pose(i/80)
  draw(i%2?lens:sun)
  for(let k=0;k<attr.count;k++){
   point.fromBufferAttribute(attr,k)
   assert.ok(mesh.deformation.box.containsPoint(point))
   mesh.getVertexPosition(k,point)
   assert.ok(mesh.boundingSphere.containsPoint(point))
  }
 }
 assert.deepEqual(attr.array,feathers.flight.folded)
})
