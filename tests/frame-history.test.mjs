import test from 'node:test'
import assert from 'node:assert/strict'
import {Matrix4,PerspectiveCamera,Vector2,Vector3,WebGLRenderTarget} from 'three'
import {FrameHistory} from '../src/film/frame-history.js'

const actor=(x,z)=>({
 root:{visible:true,position:new Vector3(x,0,z)},height:1.24,
 b:{head:{matrixWorld:new Matrix4().makeTranslation(x,1,z)}}
})
function scene(){
 const screen={post:{pixel:{value:new Vector2(1/1440,1/810)}}}
 const cast={hero:actor(0,0),ma:actor(1,.1),father:actor(1,1),troop:[actor(.5,-2)]}
 const history=new FrameHistory(screen,{},(_,uniforms)=>({material:{uniforms,dispose(){}}}))
 history.resize(1440,810);history.bind(cast)
 const camera=new PerspectiveCamera(45,16/9,.035,550)
 camera.position.set(0,1,3)
 const renders=[],gl={
  setRenderTarget(frame){this.target=frame},
  render(){renders.push(this.target)}
 }
 const step=(t,force=false)=>{
  camera.updateMatrixWorld()
  const p=camera.projectionMatrix.clone(),inv=camera.projectionMatrixInverse.clone()
  history.begin(camera,cast,t,force)
  const jitter=history.u.jitter.value.clone()
  assert.equal(!p.equals(camera.projectionMatrix),!!jitter.lengthSq())
  renders.length=0
  history.present(gl,{},null,t)
  history.restore(camera)
  assert.ok(p.equals(camera.projectionMatrix))
  assert.ok(inv.equals(camera.projectionMatrixInverse))
  assert.ok(renders[0] instanceof WebGLRenderTarget)
  assert.notEqual(renders[0],renders[1])
  assert.equal(renders[2],null)
  assert.equal(history.last,renders[1])
  assert.notEqual(history.u.priorFrame.value,history.last.texture)
  return [history.u.reset.value,jitter]
 }
 return {history,cast,camera,step}
}

test('Moving frames share history, while a cut, pose reset, time jump or resize starts clean',()=>{
 const {camera,history,step}=scene()
 assert.equal(step(0)[0],1)
 const phases=Array.from({length:8},(_,i)=>step((i+1)/60))
 assert.ok(phases.every(([clear,offset])=>!clear&&offset.lengthSq()>0))
 assert.ok(phases.reduce((v,[,q])=>v.add(q),new Vector2()).length()<1e-10)
 camera.position.x+=1
 assert.equal(step(.15)[0],1)
 camera.rotateY(.6)
 assert.equal(step(.16)[0],1)
 assert.equal(step(.17)[0],0)
 assert.equal(step(.18,true)[0],1)
 assert.equal(step(.18)[0],1)
 assert.equal(step(.37)[0],1)
 assert.equal(step(.14)[0],1)
 history.resize(800,450)
 assert.equal(step(.16)[0],1)
 assert.ok([history.source,history.dest,history.last].every(t=>t.width===800&&t.height===450))
 history.clear()
 assert.equal(step(.18)[0],1)
 history.dispose()
})

test('Tilak follows its own head transform and a different visitor never inherits another face',()=>{
 const {history,cast,step}=scene(),u=history.u
 step(0)
 const head=cast.hero.b.head.matrixWorld
 const local=new Vector3(0,.1,.16),before=local.clone().applyMatrix4(head)
 head.makeRotationY(.42).setPosition(.082,1.04,-.01)
 cast.hero.root.position.x=.082
 step(.016)
 const back=local.clone().applyMatrix4(head).applyMatrix4(u.oldHead.value[0])
 assert.ok(back.distanceTo(before)<1e-6)
 assert.equal(u.delta.value[0].x,-.082)
 cast.ma.root.visible=false
 step(.033)
 const guest=history.people.indexOf(cast.troop[0])
 assert.ok(guest>0)
 assert.ok(u.oldHead.value[guest].equals(new Matrix4()))
 assert.equal(u.delta.value[guest].lengthSq(),0)
 history.dispose()
})

