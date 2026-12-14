import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {SetBuilder} from '../src/world/set.js'

function sectors(n){
 const set=new SetBuilder({scene:new T.Scene()})
 const planes=Array.from({length:n},()=>{
  const geometry=new T.PlaneGeometry(1,1,16,16)
  geometry.setAttribute('accent',new T.Float32BufferAttribute(new Float32Array(17*17*4),4))
  set.add(new T.Mesh(geometry),20)
  return geometry
 })
 return {set,planes}
}

test('repeated static grids share the same index and UV buffers, with independent vertex deformation',()=>{
 const {set,planes:[a,b,c]}=sectors(3)
 set.sectors[2].detail={fine:c.index}
 set.shareSurfaces()
 assert.equal(a.index,b.index)
 assert.equal(a.attributes.uv,b.attributes.uv)
 assert.notEqual(a.index,c.index)
 assert.equal(c.index,set.sectors[2].detail.fine)
 b.attributes.position.setZ(0,4)
 b.attributes.normal.setX(0,1)
 assert.equal(a.attributes.position.getZ(0),0)
 assert.equal(a.attributes.normal.getX(0),0)
})

test('coincident samples preserve different values, formats and mutable streams',()=>{
 const {set,planes:[a,b,c,d,e]}=sectors(5)
 const attrs=[a,b,c,d,e].map(g=>g.attributes.accent)
 attrs[1].setW(25,1)
 attrs[2].setX(73,-0)
 attrs[3].normalized=true
 attrs[4].setUsage(T.DynamicDrawUsage)
 set.shareSurfaces()
 assert.equal(new Set([a,b,c,d,e].map(g=>g.attributes.accent)).size,5)
 assert.equal(b.attributes.accent.getW(25),1)
 assert.equal(c.attributes.accent.getX(73),-0)
 assert.equal(d.attributes.accent.normalized,true)
 assert.equal(e.attributes.accent.usage,T.DynamicDrawUsage)
})


test('matching static runs share storage without extending a shorter draw',()=>{
 const {set,planes:[short,long,other]}=sectors(3)
 const indices=long.index.array
 long.setIndex(new T.BufferAttribute(indices,1))
 const data=new Uint16Array(262)
 data.set(indices.subarray(0,261),1)
 short.setIndex(new T.BufferAttribute(data.subarray(1),1))
 other.setIndex(short.index.clone())
 const accent=long.attributes.accent
 short.setAttribute('accent',new T.Float32BufferAttribute(accent.array.slice(0,512),4))
 other.setAttribute('accent',short.attributes.accent.clone())
 other.attributes.accent.setX(106,-0)
 set.shareSurfaces()
 assert.equal(short.index.count,261)
 assert.equal(short.index,other.index)
 assert.notEqual(short.index,long.index)
 assert.equal(short.index.array.buffer,long.index.array.buffer)
 assert.deepEqual(short.index.array,data.subarray(1))
 assert.equal(short.attributes.accent.count,128)
 assert.equal(short.attributes.accent.array.buffer,accent.array.buffer)
 assert.notEqual(other.attributes.accent.array.buffer,accent.array.buffer)
 assert.ok(Object.is(other.attributes.accent.getX(106),-0))
})
