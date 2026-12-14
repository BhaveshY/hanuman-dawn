import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {Form,updateNormals} from '../src/form.js'

test('Moving cloth keeps the same normals at folds, open seams and collapsed triangles',()=>{
 for(const size of [12,257]){
  const g=new T.PlaneGeometry(1,1,size,size)
  const p=g.attributes.position
  for(let i=0;i<p.count;i++){
   p.setZ(i,.049*Math.sin(i/23.1)+.09*Math.cos(i/17))
   if(i%11===1)p.copyAt(i,p,i-1)
  }
  const reference=g.clone()
  reference.computeVertexNormals()
  const expected=reference.attributes.normal.array
  g.deleteAttribute('normal')
  updateNormals(g)
  const n=g.attributes.normal
  assert.deepEqual(n.array,expected)
  const id=n.version
  n.array.fill(7)
  updateNormals(g)
  assert.equal(g.attributes.normal,n)
  assert.equal(n.version,id+1)
  assert.deepEqual(n.array,expected)
 }
})

test('Unindexed cloth and an explicit normal on a stitched edge preserve the authored directions',()=>{
 const f=new Form()
 const normal=new T.Vector3(.6,.8,0)
 f.grid(4,3,(u,v)=>({p:new T.Vector3(u,u*v,v),c:0xbe7e02,n:u===0?normal:null}),false,true)
 normal.set(0,0,1)
 const g=f.geometry()
 const n=g.attributes.normal
 for(let i=0;i<n.count;i+=5){
  assert.equal(n.getX(i),Math.fround(.6))
  assert.equal(n.getY(i),Math.fround(.8))
  assert.equal(n.getZ(i),0)
 }
 const flat=g.toNonIndexed(),reference=flat.clone()
 reference.computeVertexNormals()
 updateNormals(flat)
 assert.deepEqual(flat.attributes.normal.array,reference.attributes.normal.array)
})
