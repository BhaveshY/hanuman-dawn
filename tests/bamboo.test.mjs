import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {V} from '../src/math.js'
import {chapter} from '../src/play/story.js'
import {bamboo} from '../src/world/bamboo.js'
import {SetBuilder} from '../src/world/set.js'

test('Bamboo preserves roots, tips and wind data at the detail boundary',()=>{
 const set=new SetBuilder({scene:new T.Scene()},chapter())
 set.material.bamboo=new T.MeshBasicMaterial()
 set.material.canopy=new T.MeshBasicMaterial()
 bamboo(set,V(105,.22,24),8.09,221)
 bamboo(set,V(106,.22,22),6.12,349)
 set.flush()
 const canes=set.sectors.filter(e=>e.detail)
 assert.equal(canes.length,1)
 const {mesh,detail,p,r}=canes[0]
 const g=mesh.geometry,{accent,uv,position}=g.attributes
 const {fine,coarse,reach}=detail
 assert.equal(g.index,fine)
 assert(coarse.count>0&&coarse.count<fine.count*.55)
 const end=new Set(coarse.array)
 for(const i of end)assert(i<position.count)
 for(let i=0;i<position.count;i++){
  // The seam shared by the sheath and the stem, and every blade tip.
  const v=uv.getY(i)
  if(uv.getX(i)===0&&(v===-5||v===-2||v===0))assert(end.has(i))
  assert(Number.isFinite(position.getY(i)))
 }
 for(let i=0;i<coarse.count;i+=3){
  for(const k of [1,2]){
   const a=coarse.getX(i),b=coarse.getX(i+k)
   assert.equal(accent.getX(a),accent.getX(b))
   assert.equal(accent.getY(a),accent.getY(b))
   assert.equal(Math.floor(-Math.min(0,uv.getY(a))*.5),Math.floor(-Math.min(0,uv.getY(b))*.5))
  }
 }
 const view=d=>set.cull({position:p.clone().add(V(d+r,0,0))})
 view(reach+3)
 assert.equal(g.index,coarse)
 view(reach-.2)
 assert.equal(g.index,coarse)
 view(reach-3)
 assert.equal(g.index,fine)
 view(reach+.2)
 assert.equal(g.index,fine)
 assert.equal(g.attributes.accent,accent)
})

