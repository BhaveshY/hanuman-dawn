import test from 'node:test'
import assert from 'node:assert/strict'
import {PerspectiveCamera} from 'three'
import {chapter} from '../src/play/story.js'
import {Journey} from '../src/play/journey.js'
import {ChaseCamera} from '../src/play/view.js'
import {deltaAngle,direction,forward,V} from '../src/math.js'
import {blank} from '../src/play/motor.js'
import {cameraDistances} from '../src/scale.js'

const land=chapter()
// The last running stride across the courtyard, before the reach input.
// In the original recording the child set off while Ma was still talking.
function play(aspect,strides,delay,distance){
 const j=new Journey(land),camera=new PerspectiveCamera(51,aspect,.035,550)
 const p=V(4.289459,0,-4.40057),v=V(-2.463,0,2.01)
 const yaw=direction(V(),v)
 const index=land.route.findIndex(q=>q.kind==='give')
 j.init({idx:index,p:p.toArray(),yaw,windSeed:6173,stars:[],version:1,total:103,peace:0})
 j.m.v.copy(v)
 const lens=new ChaseCamera({camera,post:{iris:{},focus:{}}},j,{motion:true,follow:true,sensitivity:1,distance})
 lens.reset();lens.yaw=yaw
 const leave=150+delay,call=leave+strides,centre=call+60
 let nearest=Infinity,forwardDrift=0,seen=0
 const dt=1/60
 for(let k=0;k<centre+90;k++){
  const u=blank()
  if(k<75||k>=leave&&k<call){
   u.move=forward(lens.heading);u.up=1
  }
  u.grab=k>=75&&k<90;u.reach=k===75
  u.call=k===call;u.callHeld=k>=call&&k<call+15
  u.reset=k===centre||k===centre+60
  const prior=lens.heading
  j.tick(dt,{...u,move:u.move.clone()});lens.update(dt,u,j.time);camera.updateMatrixWorld()
  if(k===leave)forwardDrift=Math.abs(deltaAngle(prior,lens.heading))
  if(k<150)continue
  const head=j.hero.clone().add(V(0,.986,0))
  const xy=head.clone().project(camera)
  assert.ok(Math.max(Math.abs(xy.x),Math.abs(xy.y))<.87)
  // Trace the eye to head segment against a conservative column down
  // Ma's centre. The rendered check also follows her actual hair pose.
  const eye=camera.position,axis=head.clone().sub(eye)
  const length=axis.length();axis.normalize()
  for(const height of [.89,1.14,1.35,1.53,1.65]){
   const point=j.mother.p.clone().add(V(0,height,0))
   const t=Math.min(length,Math.max(0,point.clone().sub(eye).dot(axis)))
   nearest=Math.min(nearest,eye.clone().addScaledVector(axis,t).distanceTo(point))
  }
  if(j.lesson?.at!=null)seen++
 }
 assert.ok(seen>60&&j.idx===index+1)
 assert.ok(nearest>.27,'Crowded lens at '+[distance,aspect,strides,delay,nearest])
 assert.ok(forwardDrift<.055,'Abrupt handover')
 assert.ok(Math.abs(deltaAngle(lens.heading,direction(j.hero,j.guide)))<.081,'Recentring should release the shot')
}

test('Ma stays clear of the butterfly when the child walks out of the handoff',()=>{
 for(const distance of cameraDistances)for(const aspect of [16/9,844/390,393/852]){
  for(const steps of [9,20,32,45])for(const delay of [0,42])play(aspect,steps,delay,distance)
 }
})
