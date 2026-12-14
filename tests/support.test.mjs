import test from 'node:test'
import assert from 'node:assert/strict'
import {Sapwood} from '../src/play/sapwood.js'
import {Outcrop} from '../src/play/outcrop.js'

// Two sloping surfaces with opposite winding plus an exactly vertical
// edge. A foot can land on either level depending on its prior height.
const surface={
 p:[0,1,0, 2,3,0, 0,1.5,2, 0,2,0, 2,4,0, 0,2.5,2],
 f:[0,1,2, 1,4,3, 5,4,3]
}
test('a bough supports a sole on a capped plane and a hand on its underside',()=>{
 const limb=new Sapwood(surface,0,surface.f.length)
 assert.equal(limb.top(.5,.25),2.5625)
 assert.equal(limb.bottom(.5,.25),1.5625)
 assert.equal(limb.top(.5,.25,2.5625),2.5625)
 assert.equal(limb.top(.5,.25,2.5625-1e-10),1.5625)
 assert.equal(limb.top(.5,.25,1.5),-Infinity)
 assert.equal(limb.bottom(1.7,1.8),Infinity)
 assert.equal(limb.top(.5,1.5),2.875)
 assert.ok(Number.isFinite(limb.top(.5,1.500001)))
 assert.equal(limb.top(.5,1.501),-Infinity)
})
test('rock edges use their own exact limits and preserve higher supports',()=>{
 const stone=new Outcrop({wall(){}},surface,0)
 assert.equal(stone.top(.5,.25),2.5625)
 assert.equal(stone.top(.5,.25,2.75),2.75)
 assert.equal(stone.top(.5,1.5),2.875)
 assert.equal(stone.top(.5,1.500001,1.4),1.4)
 assert.equal(stone.top(4,4,0),0)
})

