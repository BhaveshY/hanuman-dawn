import test from 'node:test'
import assert from 'node:assert/strict'
import {PerspectiveCamera,Vector3} from 'three'
import {Journey} from '../src/play/journey.js'
import {chapter} from '../src/play/story.js'
import {blank} from '../src/play/motor.js'
import {ChaseCamera} from '../src/play/view.js'
import {forward} from '../src/math.js'

const land=chapter()
function handover(aspect,hz,depart){
 const dt=1/hz,j=new Journey(land),camera=new PerspectiveCamera(51,aspect,.035,550)
 const lens=new ChaseCamera({camera,post:{iris:{},focus:{}}},j,{motion:true,follow:true,sensitivity:1})
 lens.begin()
 const point=new Vector3(),ray=new Vector3()
 let prev,prior,delta=0,tilt=0,flip=0
 const limit=hz*(j.farewell+3)
 for(let frame=1;frame<limit;frame++){
  const u=blank()
  if(j.time>=depart){u.up=1;u.move=forward(lens.heading);u.run=true}
  j.tick(dt,{...u,move:u.move.clone()})
  lens.update(dt,u,j.time);camera.updateMatrixWorld()
  const y=point.copy(j.hero).add(new Vector3(0,.71,0)).project(camera).y*405
  const pitch=Math.asin(camera.getWorldDirection(ray).y)*180/Math.PI
  if(j.openingTurn>.968){
   delta=Math.max(delta,Math.abs(y-prev))
   tilt=Math.max(tilt,Math.abs(pitch-prior))
  }
  prev=y;prior=pitch
  if(j.openingTurn===1&&++flip>hz*.1)break
 }
 assert.ok(flip>0)
 return {aspect,hz,depart,delta,tilt}
}
test('the opening orbit releases into the follow lens without snapping up',()=>{
 const rows=[]
 for(const aspect of [16/9,390/838,2.164])for(const hz of [30,60]){
  for(const depart of [Infinity,0,7.15,9.8])rows.push(handover(aspect,hz,depart))
 }
 if(process.env.REPORT)for(const r of rows)console.log(r.aspect.toFixed(2),r.hz,r.depart,r.delta.toFixed(2),r.tilt.toFixed(3))
 for(const r of rows){
  const perFrame=60/r.hz
  assert.ok(r.tilt<.42*perFrame,JSON.stringify(r))
  assert.ok(r.delta<8.5*perFrame,JSON.stringify(r))
 }
})
