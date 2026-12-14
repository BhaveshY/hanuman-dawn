import test from 'node:test'
import assert from 'node:assert/strict'
import {Sound} from '../src/film/sound.js'
import {audioContext,resumePlayback} from '../src/film/playback.js'

function install(t,target,key,value){
 const original=Object.getOwnPropertyDescriptor(target,key)
 Object.defineProperty(target,key,{value,configurable:true})
 t.after(()=>{
  if(original)Object.defineProperty(target,key,original)
  else delete target[key]
 })
}

test('Request media playback inside the initiating gesture, before resuming the context',async t=>{
 const session={type:'auto'},requests=[]
 install(t,navigator,'audioSession',session)
 const context={resume(){requests.push(session.type);return Promise.resolve()}}
 await resumePlayback(context,false)
 const pending=resumePlayback(context)
 assert.deepEqual(requests,['auto','playback'])
 await pending
})

test('No audio session or a read-only one still permits Web Audio startup',async t=>{
 let starts=0
 const context={resume:async()=>{starts++}}
 for(const session of [undefined,Object.freeze({type:'auto'})]){
  install(t,navigator,'audioSession',session)
  await resumePlayback(context)
 }
 assert.equal(starts,2)
})

test('Use the native audio rate on a device which rejects the mix sample rate',t=>{
 const seen=[]
 install(t,globalThis,'AudioContext',class {
  constructor(options){
   seen.push(options)
   if(options.sampleRate)throw new DOMException('Rate unavailable','NotSupportedError')
  }
 })
 audioContext('playback')
 assert.deepEqual(seen,[{latencyHint:'playback',sampleRate:32000},{latencyHint:'playback'}])
})

test('A pending unlock offers recovery while mute and pause prevent stray input from restarting sound',t=>{
 t.mock.timers.enable({apis:['setTimeout']})
 const sound=new Sound({muted:false,volume:.83})
 let starts=0
 sound.ctx={state:'interrupted',currentTime:0,resume(){
  starts++
  return new Promise(()=>{})
 }}
 sound.retry()
 assert.equal(starts,0)
 sound.paused=false
 sound.wake()
 assert.equal(starts,1)
 t.mock.timers.tick(1000)
 assert.equal(sound.blocked,true)
 sound.settings.muted=true
 sound.retry()
 assert.equal(starts,1)
 sound.settings.muted=false
 sound.retry()
 assert.equal(starts,2)
 sound.ctx.state='running'
 sound.ctx.currentTime=.7
 t.mock.timers.tick(1000)
 assert.equal(sound.blocked,false)
 sound.retry()
 assert.equal(starts,2)
})

test('A frozen output clock recovers without replacing the existing audio graph',async t=>{
 t.mock.timers.enable({apis:['setTimeout']})
 const sound=new Sound({muted:false,volume:.83})
 const events=[]
 const ctx=sound.ctx={
  state:'running',currentTime:1,
  suspend:async()=>{events.push('suspend')},
  resume:async()=>{events.push('resume')}
 }
 sound.paused=false
 sound.checkOutput()
 t.mock.timers.tick(1000)
 assert.equal(sound.blocked,true)
 sound.retry()
 await Promise.resolve()
 assert.deepEqual(events,['suspend','resume'])
 assert.equal(sound.ctx,ctx)
})
