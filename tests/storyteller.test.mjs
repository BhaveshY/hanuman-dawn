import test from 'node:test'
import assert from 'node:assert/strict'
import {narration,revelation,breach,contact,home,finalBow,recovery} from '../src/prologue/cues.js'
import {voices} from '../src/cast/readings.js'
import {performLine} from '../src/play/dialogue.js'
import {tales} from '../src/film/tales.js'

test('Narration allows the verse, the tear and each spoken phrase its own time',()=>{
 let until=-1
 for(const [t,id] of narration){
  const v=voices[id]
  assert.ok(v?.duration>0,id)
  assert.ok(t-until>.085,id)
  until=t+v.duration
  assert.ok(until<revelation||t>=52.89,id)
  assert.ok(until<breach||t>contact,id)
 }
 assert.ok(until<home&&home<finalBow)
 assert.equal(narration.at(-1)[1],'taleJai')
 assert.equal(narration.at(-1)[0],contact+recovery.call)
 assert.ok(recovery.call>=recovery.join&&recovery.call-recovery.join<.25)
 assert.ok(until<contact+recovery.open)
})

test('All dialogues keep guard bands and the lips can follow each sound',()=>{
 let end=-1
 for(const [id,v] of Object.entries(voices)){
  assert.ok(v.start-end>.158,id)
  end=v.start+v.duration
  const j={dialogue:{live:{id,who:v.who,when:8,duration:v.duration}}}
  let open=0
  for(let n=0;n<=Math.ceil(v.duration*60);n++){
   j.time=8+Math.min(v.duration-1e-5,n/60)
   const state={}
   performLine(j,v.who,state)
   assert.ok(state.speech,id)
   for(const x of Object.values(state.speech))assert.ok(x>=0&&x<=1,id)
   open=Math.max(open,state.speech.opening)
  }
  assert.ok(open>.04,id)
 }
})
test('Every illustrated story has a breath between the voices',()=>{
 assert.equal(tales.length,8)
 for(const story of tales){
  let release=-1
  for(const [who,text,at,duration] of story){
   assert.ok(at-release>.18&&duration>.26&&who&&text,text)
   release=at+duration
  }
 }
})
