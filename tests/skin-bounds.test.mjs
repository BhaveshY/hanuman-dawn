import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {skinBounds} from '../src/film/skin-bounds.js'
import {reflectCamera} from '../src/world/mirror.js'

function rig(relative){
 const scene=new T.Scene(),group=new T.Group(),root=new T.Bone(),child=new T.Bone()
 const g=new T.BufferGeometry()
 const positions=[-.186,.249,.36, 0,.22,-.7, .372,.51,.02, -.412,1.98,-.161]
 function model(x){return new T.Float32BufferAttribute(x,3)}
 const move=positions.map((x,i)=>(relative?0:x)+.036*Math.sin(i+3))
 g.setAttribute('position',model(positions))
 g.setAttribute('skinWeight',new T.Float32BufferAttribute([1,0,0,0,.7,.3,0,0,.22,.78,0,0,0,1,0,0],4))
 g.setAttribute('skinIndex',new T.Uint16BufferAttribute(Array(4).fill([0,1,0,0]).flat(),4))
 g.morphTargetsRelative=relative
 g.morphAttributes.position=[model(move)]
 const skin=new T.SkinnedMesh(g)
 scene.add(group);group.add(root,skin)
 root.position.set(-.128,-.52,.083)
 root.add(child);child.position.set(.56,.73,-.248)
 skin.position.y=.36;skin.scale.set(.91,1.13,.888)
 scene.updateMatrixWorld(true)
 const skeleton=new T.Skeleton([root,child])
 skin.bind(skeleton)
 skin.frustumCulled=false
 const update=skinBounds(scene)
 return {scene,group,root,child,skin,g,fit(){scene.updateMatrixWorld(true);update()}}
}

for(const relative of [false,true])test('Moving skin contains every blended vertex with '+(relative?'relative':'absolute')+' expressions',()=>{
 const {group,child,skin,g,fit}=rig(relative)
 const point=new T.Vector3()
 for(let i=0;i<120;i++){
  const t=i*.347
  group.position.set(Math.sin(t)*42,3.54,Math.cos(t)*7)
  group.scale.set(1+.15*Math.sin(t),.67,.831)
  group.rotation.set(t,.05,1.34*t)
  child.rotation.set(-1.85+1.91*Math.sin(t),t,1.911)
  skin.morphTargetInfluences[0]=Math.cos(t)
  fit()
  assert.ok(skin.frustumCulled)
  for(let j=0;j<g.attributes.position.count;j++){
   skin.getVertexPosition(j,point)
   assert.ok(skin.boundingSphere.containsPoint(point))
  }
 }
})

test('Out of range expressions and a cloth rewrite disable rejection',()=>{
 const {skin,g,fit}=rig(true)
 fit()
 assert.ok(skin.frustumCulled)
 skin.morphTargetInfluences[0]=-1.04
 fit()
 assert.ok(!skin.frustumCulled)
 skin.morphTargetInfluences[0]=.976
 fit()
 assert.ok(skin.frustumCulled)
 g.attributes.position.setZ(0,37);g.attributes.position.needsUpdate=true
 fit()
 assert.ok(!skin.frustumCulled)
})

test('An actor can leave the reflected view, return and cast a shadow again',()=>{
 const {group,skin,fit}=rig(true)
 const lens=new T.PerspectiveCamera(54,16/9,.06,330),mirror=new T.PerspectiveCamera()
 lens.position.set(0,2.4,6);lens.lookAt(0,0,0);lens.updateMatrixWorld()
 assert.ok(reflectCamera(lens,mirror,0))
 const reflected=new T.Frustum().setFromProjectionMatrix(new T.Matrix4().multiplyMatrices(mirror.projectionMatrix,mirror.matrixWorldInverse))
 const sun=new T.OrthographicCamera(-3,3,3,-3,.01,100)
 sun.position.set(4,9,3);sun.lookAt(0,0,0);sun.updateMatrixWorld()
 const shadow=new T.Frustum().setFromProjectionMatrix(new T.Matrix4().multiplyMatrices(sun.projectionMatrix,sun.matrixWorldInverse))
 for(const x of [0,36,0]){
  group.position.x=x
  fit()
  assert.equal(reflected.intersectsObject(skin),x===0)
  assert.equal(shadow.intersectsObject(skin),x===0)
 }
})
