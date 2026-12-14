import test from 'node:test'
import assert from 'node:assert/strict'
import {statSync,readFileSync} from 'node:fs'
import {V} from '../src/math.js'
import {platform} from '../tools/rehearse.mjs'

test('all six assembled cast members have finite geometry, the correct bake and a grounded resting height', async()=>{
 const {cast}=await platform()
 const body=new Set()
 const heights=[]
 let blouseOffset
 for(const actor of [cast.hero,cast.ma,cast.father,...cast.troop]){
  const id=actor.role+(actor.variant||'')
  for(let i=0;i<38;i++)actor.pose(i/60,1/60,{})
  actor.root.updateMatrixWorld(true)
  let top=-10,bottom=10,count=0
  const p=V()
  actor.root.traverse(m=>{
   if(!m.isMesh)return
   const g=m.geometry
   for(const [key,attr] of Object.entries(g.attributes)){
    const index=attr.array.findIndex(n=>!Number.isFinite(n))
    if(index>=0)assert.fail([id,m.name,m.material.name,key,index].join(' '))
   }
   if(actor===cast.ma&&m.name==='anjana cloth')blouseOffset=count
   count+=g.attributes.position.count
   if(m.name==='troop body')body.add(g.attributes.accent)
   for(let i=0;i<g.attributes.position.count;i++){
    m.getVertexPosition(i,p)
    p.applyMatrix4(m.matrixWorld)
    top=Math.max(top,p.y);bottom=Math.min(bottom,p.y)
   }
  })
  if(actor!==cast.hero)assert.equal(statSync('art/cast/'+id+'.shade').size,count,id+' needs a new occlusion bake')
  assert.ok(Math.abs(bottom)<.003,id+' soles '+bottom)
  assert.ok(Math.abs(top-actor.height)<.009,id+' crown '+top)
  heights.push(top)
  const face=actor.face
  Object.assign(face,{open:.94,round:.53,ask:.82,joy:.68,blink:.415,wide:.185})
  face.pose(1,.7)
  face.root.traverse(m=>{
   if(m.isMesh)assert.ok(m.geometry.attributes.position.array.every(Number.isFinite),id+' expression')
  })
 }
 const blouse=cast.ma.root.getObjectByName('anjana cloth').geometry.attributes
 // The headless rehearsal omits the browser-only texture pass. Read the
 // matching region of the packaged file using the same mesh traversal.
 assert.ok(Number.isInteger(blouseOffset))
 const baked=readFileSync('art/cast/anjana.shade')
 const seams=new Map()
 for(let i=0;i<blouse.position.count;i++){
  const key=[...V().fromBufferAttribute(blouse.position,i).toArray(),...V().fromBufferAttribute(blouse.normal,i).toArray()].join(',')
  const shade=baked[blouseOffset+i]/255
  if(seams.has(key))assert.equal(shade,seams.get(key),'a UV corner must receive the same light on both sides')
  else seams.set(key,shade)
 }
 assert.ok(seams.size<blouse.position.count,'check the split corners of the actual blouse')
 assert.ok(Math.max(...seams.values())-Math.min(...seams.values())>.18,'keep depth in the folds')
 assert.equal(body.size,3,'each friend must keep their own baked shading')
 const [child,ma,baba,...friends]=heights
 assert.ok(baba>ma&&ma>child&&child>friends[0]&&friends[0]>friends[1]&&friends[1]>friends[2])
})

