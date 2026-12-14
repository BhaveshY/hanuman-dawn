// The same physical character poses are needed whether or not a frame is
// sent to a GPU. Do not infer a hit from positions in CPU-only route tests.
import {resetPerformance} from '../src/cast/stand.js'
import {readFileSync as file} from 'node:fs'
import {gunzipSync as unpack} from 'node:zlib'
const props=new WeakMap()
let stage,current
export async function makeStage(){
 if(stage)return stage.cast
 const {platform}=await import('./rehearse.mjs')
 const {ForestCast}=await import('../src/cast/forest.js')
 const previous=globalThis.fetch
 try{
  stage=await platform()
  const {cast,set}=stage
  cast.forest=await new ForestCast(set,()=>{}).load()
  set.marble={marut:unpack(file('art/props/marut.silk')).buffer}
  await cast.marut.load()
  return cast
 }finally{globalThis.fetch=previous}
}
export function bodies(j,dt,whole=false){
 if(!whole&&!j.trial?.live)return
 if(!stage)throw Error('Prepare the trial poses with await makeStage() first')
 const {cast,set}=stage
 if(j!==current){
  current=j
  resetPerformance(cast)
  if(cast.l!==j.land){
   set.land=cast.l=j.land
   if(!props.has(j.land))props.set(j.land,new cast.props.constructor(set))
   cast.props=props.get(j.land)
  }
  cast.props.basket.reset()
  cast.props.harvest.reset()
 }
 stage.log.length=0
 cast.update(j,j.time,dt)
}

