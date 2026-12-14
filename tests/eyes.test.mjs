import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {readSculpt} from '../src/cast/hero-data.js'
import {V} from '../src/math.js'

const {surfaces}=readSculpt(gunzipSync(readFileSync('art/cast/hanuman.silk')))
function posed(part,attribute){
 const {geometry:g,blend}=surfaces.find(v=>v.kind===part)
 const rest=g.attributes[attribute],shift=g.morphAttributes[attribute]
 const point=V(),delta=V()
 return {g,count:rest.count,at(i,values){
  point.fromBufferAttribute(rest,i)
  for(let k=0;k<blend.length;k++){
   const w=values[blend[k]]
   if(w)point.addScaledVector(delta.fromBufferAttribute(shift[k],i),w)
  }
  return point
 }}
}
function mood(blink,joy,wide=0){
 return {Blink:blink,Smile:joy,Wide:wide*(1-blink),MidBlink:4*blink*(1-blink),SmileBlink:blink*joy}
}
test('Both eyes stay convex through a blink, grin and wide-eyed surprise',()=>{
 const frame=posed('Iris','normal')
 let low=1
 for(const joy of [0,.5,1])for(const wide of [0,1])for(let n=0;n<=40;n++){
  const weights=mood(n/40,joy,wide)
  for(let i=0;i<frame.count;i++)low=Math.min(low,frame.at(i,weights).normalize().z)
 }
 assert.ok(low>.41,'minimum forward normal '+low)
})
test('Closed eyes leave no projecting strip through either lid',()=>{
 const iris=posed('Iris','position')
 let span=0
 for(const joy of [0,.25,.5,.75,1]){
  const columns=new Map(),weights=mood(1,joy)
  for(let i=0;i<iris.count;i++){
   const p=iris.at(i,weights),last=columns.get(p.x)
   if(!last)columns.set(p.x,p.clone())
   else span=Math.max(span,p.distanceTo(last))
  }
  assert.equal(columns.size,74)
 }
 assert.ok(span<.000063,'maximum error at closure '+span)
})
test('Lashes sweep down with both lids and keep their roots intact',()=>{
 const lash=posed('Lash','position')
 assert.equal(lash.count,76*12)
 for(let i=0;i<lash.count;i+=12){
  for(const closed of [0,1]){
   const w=mood(closed,.63)
   const start=lash.at(i,w).clone()
   assert.ok(start.distanceTo(lash.at(i+1,w))<.00001)
   const dy=lash.at(i+10,w).y-start.y
   assert.ok(closed?dy<0:dy>0)
  }
 }
})

