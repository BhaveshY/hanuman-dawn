// Sparse regular probe cells follow the orchards, watercourse, climbable
// woodland and the full height of the great tree. A second receiver atlas
// has much higher resolution just over the undulating terrain.
import {mkdirSync,writeFileSync} from 'node:fs'
import {chapter} from '../../src/play/story.js'
import {terrain,floorWater} from '../../src/play/land.js'
const root='.cache/radiance/'
mkdirSync(root,{recursive:true})
const land=chapter(),step=Number(process.env.STEP||1.5),block=4,edge=step*block
const width=1024,depth=352,texel=7/16,left=-64,near=-110
const index=new Map(),vertices=new Map(),positions=[],floor=[],lookup=[]
const ref=(x,y,z)=>((y+64)*1024+z+256)*1024+x+256
function point(x,y,z){
 const k=ref(x,y,z)
 if(vertices.has(k))return vertices.get(k)
 const i=vertices.size
 vertices.set(k,i)
 const a=x*step,b=y*step,c=z*step,base=terrain(a,c)
 // Sites buried under earth are resolved from nearby valid ones at
 // packing time. Surface receivers have their own directed samples.
 const h=Math.max(base,floorWater(a,c))
 positions.push(a,Math.max(b,h+.11),c,b<h-step*.91?-1:0)
 return i
}
function cell(x,y,z){
 const id=ref(x,y,z)
 if(index.has(id))return
 index.set(id,[x,y,z])
 for(let w=0;w<=block;w++)for(let v=0;v<=block;v++)for(let u=0;u<=block;u++){
  lookup.push(point(x*block+u,y*block+v,z*block+w))
 }
}
function arc(o,r,h=r){
 for(let z=Math.floor((o.z-r)/edge);z<=Math.floor((o.z+r)/edge);z++){
  for(let x=Math.floor((o.x-r)/edge);x<=Math.floor((o.x+r)/edge);x++){
   if(Math.hypot((x+.5)*edge-o.x,(z+.5)*edge-o.z)>r+edge*.62)continue
   for(let y=Math.floor((o.y-h)/edge);y<=Math.floor((o.y+h+3.1)/edge);y++)cell(x,y,z)
  }
 }
}
for(let z=Math.floor(-110/edge);z<=Math.floor(42/edge);z++)for(let x=Math.floor(-63/edge);x<=Math.floor(386/edge);x++){
 const u=(x+.5)*edge,v=(z+.5)*edge
 if(v< -45&&u>66||u>60&&v>45)continue
 let low=Infinity,high=-Infinity
 for(const a of [-.5,0,.5])for(const b of [-.5,0,.5]){
  const X=u+edge*a,Z=v+edge*b,h=Math.max(terrain(X,Z),floorWater(X,Z))
  low=Math.min(low,h);high=Math.max(high,h)
 }
 for(let y=Math.floor((low-.61)/edge);y<=Math.floor((high+8.5)/edge);y++)cell(x,y,z)
}
for(const {p} of land.route)arc(p,12.1,7.2)
for(const {path} of land.pieces)for(const p of path)arc(p,10.8,7.5)
for(const o of land.swings)arc(o.pivot,8.2,9.1)
for(const o of land.grips)arc(o.foot.clone().lerp(o.end,.5),9.2,8.01)
for(const o of land.streams){
 const n=Math.ceil(o.p.distanceTo(o.end)/4)
 for(let i=0;i<=n;i++)arc(o.p.clone().lerp(o.end,i/n),11.2,11.3)
}
for(const o of land.memories)arc(o.p,8.1)
const cells=Array.from(index.values())
const min=[0,1,2].map(j=>Math.min(...cells.map(q=>q[j])))
const size=[0,1,2].map(j=>1+Math.max(...cells.map(q=>q[j]))-min[j])
if(vertices.size>2e6)throw Error('Volume too large')
for(let z=0;z<depth;z++)for(let x=0;x<width;x++){
 const a=left+(x+.5)*texel,c=near+(z+.5)*texel,b=terrain(a,c)
 const valid=(c> -45||a<69)&&b>floorWater(a,c)-.16
 floor.push(a,b+.078,c,valid?1:-2)
}
const put=(key,A,x)=>writeFileSync(root+key+'.bin',Buffer.from(new A(x).buffer))
put('space',Float32Array,positions)
put('floor',Float32Array,floor)
put('corners',Uint32Array,lookup)
const book={step,block,min,size,width,depth,texel,left,near,sites:vertices.size,packed:lookup.length}
console.log(book,{bricks:cells.length,active:positions.filter((x,i)=>i%4===3&&x>=0).length,floor:floor.filter((x,i)=>i%4===3&&x>=0).length})
writeFileSync(root+'domain.json',JSON.stringify({...book,cells}))

