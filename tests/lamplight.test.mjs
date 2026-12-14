import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Stage} from '../src/prologue/screenprint.js'
import {Playhouse} from '../src/prologue/playhouse.js'

// Drive the same animated transforms as WebGL. Check the hands, the faces
// and the objects being watched, independent of the canvas resolution.
function performance(aspect){
 const stage=new Stage(),theatre=new Playhouse()
 const lamp={set(...values){assert.ok(values.every(Number.isFinite))}}
 const u={storyTime:{},aspect:{},lamp:{value:lamp},star:{value:lamp},other:{value:lamp},nightfall:{},sunrise:{},brilliance:{},disturb:{}}
 theatre.loom={u}
 theatre.stage=stage;theatre.film={camera:{aspect}}
 stage.render=()=>{}
 const points={}
 stage.put=function(name,x=0,y=0,...rest){
  const [a,b]=this.point(x,y)
  points[name]=[(a-this.edge)/this.width,b/this.height]
  Stage.prototype.put.call(this,name,x,y,...rest)
 }
 return function take(t,keys){
  for(const name of Object.keys(points))delete points[name]
  theatre.expose(t)
  assert.equal(stage.depth,0)
  assert.ok(stage.count>0&&stage.count*40<stage.data.length)
  assert.ok(stage.data.subarray(0,stage.count*40).every(Number.isFinite))
  for(const k of keys){
   const [x,y]=points[k]||[]
   assert.ok(x>.041&&x<.959&&y>.046&&y<.926,
     `${k} offscreen in the ${aspect.toFixed(2)} shot at ${t} s (${x}, ${y})`)
  }
 }
}
test('Anjana, Kesari, gifts and infant stay in the picture through changes in aspect',()=>{
 for(const a of [390/838,360/800,9/16,.75,1,1.3,1.5,16/9,2.214]){
  const expose=performance(a)
  for(const t of [2.83,3.4,4.23,5.17,6.6,8.29,12.77,17.73,19.09,21.3,23.1])expose(t,['kajal'])
  expose(15.469,['kajal','kajalKing'])
  for(const t of [28.8,31.12,55.24,56.82,57.84,58.192])expose(t,['kajal','piluFruit'])
  expose(58.33,['kajal','tasted'])
  for(const t of [62.42,64.56,66.1,68.86,70.196])expose(t,['kajal','newbornEye'])
 }
})


test('the lamp and all visible marks meet when the spark passes from Shiva to Anjana',()=>{
 for(const aspect of [390/838,1,16/9,2.214]){
  const stage=new Stage(),theatre=new Playhouse()
  const u={storyTime:{},aspect:{},nightfall:{},sunrise:{},brilliance:{},disturb:{}}
  for(const name of ['lamp','star','other']){
   u[name]={value:{set(...v){this.coords=v}}}
  }
  theatre.loom={u}
  theatre.stage=stage;theatre.film={camera:{aspect}}
  stage.render=()=>{}
  const visible=t=>{
   theatre.expose(t)
   const {count,data:d}=stage
   // The final opaque full-frame layer hides the previous characters.
   let start=(count-1)*40
   for(;start>0;start-=40){
    if(d[start+8]===4&&d[start+7]===1&&d[start]<=stage.edge&&d[start+1]<=0
     &&d[start+20]>=stage.edge+stage.width&&d[start+21]>=stage.height)break
   }
   assert.ok(start>0,'Missing the cloud between the two figures')
   assert.ok(count-start/40>45,'Missing the illuminated clouds')
   return [...d.subarray(start,40*count),u.nightfall.value,u.sunrise.value,
    u.brilliance.value,u.disturb.value,...['lamp','star','other'].flatMap(k=>u[k].value.coords)]
  }
  const a=visible(53.79-1e-8),b=visible(53.79+1e-8)
  assert.equal(a.length,b.length)
  assert.ok(a.every((q,i)=>Math.abs(q-b[i])<.001))
 }
})
