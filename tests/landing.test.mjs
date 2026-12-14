import test from 'node:test'
import assert from 'node:assert/strict'
import {Object3D,Vector3} from 'three'
import {platform} from '../tools/rehearse.mjs'
import {Journey} from '../src/play/journey.js'
import {blank} from '../src/play/motor.js'
import {Entrance} from '../src/prologue/entry.js'
import {greetingFeet} from '../src/prologue/skyward.js'
import {lineAt} from '../src/prologue/conductor.js'
import {contact,finalBow,recovery} from '../src/prologue/cues.js'

// Settlement of the rear heel is a rotation about the toe joint. Neither
// toe may translate along the paving, including the switch to normal play.
test('Hanuman lands directly in the namaste stance and the footprints persist until his turn to Ma',async()=>{
 const {cast,land}=await platform(),actor=cast.hero,j=new Journey(land),dt=1/60
 // The offscreen scene has no decorative butterfly meshes. The shot
 // still updates their stage transforms as the child looks towards Ma.
 Object.assign(cast.butterfly,{root:new Object3D(),lamp:new Vector3(),wings:[new Object3D(),new Object3D()]})
 const at=k=>actor.local(k)
 const feet=['toeL','toeR']
 let pose,palm,height,drift=0,slide=0,plant=0,highest=0
 function measure(t){
  const atFeet=feet.map(k=>at(k))
  if(t>contact+.052){
   pose??=atFeet
   for(const [i,p] of atFeet.entries()){
    const origin=pose[i]
    slide=Math.max(slide,Math.hypot(p.x-origin.x,p.z-origin.z))
    highest=Math.max(highest,p.y)
   }
  }
  if(t>contact+.125&&t<contact+recovery.gather){
   palm??=at('handR')
   drift=Math.max(drift,palm.distanceTo(at('handR')))
   height??=at('hips').y
   plant++
  }
 }
 for(let frame=-66;contact+frame*dt<finalBow;frame++){
  const t=contact+frame*dt
  j.origin=new Entrance(t,lineAt(t))
  cast.update(j,t,dt,true)
  measure(t)
 }
 assert.ok(plant>=24&&drift<.001,'Support hand slipped '+drift+' m')
 assert.ok(at('hips').y>height+.157)
 j.origin=null
 j.arrival=greetingFeet
 for(let i=0;i<24;i++){
  j.tick(dt,blank())
  cast.update(j,finalBow+j.time,dt,false)
  measure(finalBow+j.time)
 }
 assert.ok(slide<.0002,'The toes shuffled by '+slide+' m')
 assert.ok(highest<.011,'Ball lifted before the turn to Ma at '+highest+' m')
 // Neither foot moves until the child turns to face his mother.
 assert.ok(j.intro<.426)
 const lifted=[false,false]
 for(let i=0;i<82;i++){
  j.tick(dt,blank())
  cast.update(j,finalBow+j.time,dt,false)
  const soles=feet.map(k=>at(k).y)
  assert.ok(Math.min(...soles)<.014,'No support during turn at '+j.intro+' s')
  for(let k=0;k<2;k++)if(soles[k]>.03)lifted[k]=true
 }
 assert.deepEqual(lifted,[true,true])
})

