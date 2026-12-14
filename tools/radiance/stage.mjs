// Build the actual static scene offline. The colour and coverage of the
// foliage atlas come from a separate WebGL material sampling run.
import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {stream} from '../stream.mjs'
import * as T from 'three'
import {chapter} from '../../src/play/story.js'
import {Light} from '../../src/film/light.js'
import {Valley} from '../../src/world/set-up.js'
const gradient={addColorStop(){}}
const stub=new Proxy({createLinearGradient:()=>gradient,createRadialGradient:()=>gradient},{get:(target,name)=>name in target?target[name]:()=>{}})
globalThis.document={createElement:()=>({getContext:()=>stub})}
const film={light:new Light(),scene:new T.Scene()}
export const land=chapter(),world=new Valley(film,land)
if(!process.env.BUILD_STREAM)stream(land)
world.load=async()=>{}
world.relicBytes=Uint8Array.from(gunzipSync(readFileSync('art/props/sanctuary.silk'))).buffer
world.marble=Object.fromEntries(['surya','temple'].map(name=>[name,Uint8Array.from(gunzipSync(readFileSync('art/props/'+name+'.silk'))).buffer]))
await world.build()
world.scene.updateMatrixWorld(true)
if(process.env.STATS){
 const stats={}
 for(const {mesh:m} of world.sectors){
  const k=m.material.name
  const g=m.geometry,n=(g.index?.count||g.attributes.position.count)/3
  const o=stats[k]??={batches:0,f:0,v:0,triangles:0}
  o.batches++;o.f+=n;o.v+=g.attributes.position.count;o.triangles+=n*(m.count||1)
 }
 console.table(stats)
 console.log(Object.keys(land))
}
