import test from 'node:test'
import assert from 'node:assert/strict'
import {expression,blendExpression} from '../src/cast/moods.js'

test('acting must preserve footing on the ground and on a branch',()=>{
 const j={m:{mode:'free',speed:6.3,ground:true,v:{y:.44}},time:9,idx:4,
  current:{kind:'step'},arts:{hurtAt:-9}}
 const watch={live:true,time:2.33,mode:'dazed',age:.31,distance:1.04}
 const stroke={phase:'arc',u:.47}
 for(const narrow of [false,true])for(const situation of ['free','race','swing','tree','fawn','basket','guard','leap']){
  j.m.mode=situation
  j.race=situation==='race'
  j.carry=['fawn','basket'].includes(situation)?situation:null
  j.trial=['guard','leap'].includes(situation)?watch:null
  j.arts.stroke=j.trial?{...stroke,special:situation==='leap'}:null
  const pose={narrow}
  expression(j,pose)
  assert.equal(pose.narrow,narrow,situation)
  assert.ok(pose.squint>0,situation)
  const face={}
  blendExpression(face,pose,.091)
  assert.ok(face.narrow>0&&face.narrow<=pose.squint,situation)
  for(const field of Object.values(face))assert.ok(Number.isFinite(field))
 }
})

