import test from 'node:test'
import assert from 'node:assert/strict'
import {V} from '../src/math.js'
import {Form} from '../src/form.js'
import {Outcrop} from '../src/play/outcrop.js'
import {collide,wallGap} from '../src/play/footing.js'
import {Land} from '../src/play/land.js'

function pyramid(land){
 const f=new Form()
 for(const p of [V(-1,0,-1),V(1,0,-1),V(1,0,1),V(-1,0,1),V(.23,2,0)])f.point(p)
 f.f.push(0,4,1,1,4,2,2,4,3,3,4,0)
 const outcrop=new Outcrop(land,f,0)
 return outcrop
}
test('outcrop samples the upper triangles and narrows above the base',()=>{
 const l=new Land(),s=pyramid(l)
 assert.ok(Math.abs(s.top(.23,.25)-1.5)<.00001)
 assert.ok(Math.abs(s.top((.23-1)*.5,0)-1)<.00001)
 assert.equal(s.top(2,0,0),0)
 assert.equal(l.footing(.23,.25,-.2,1.2,0),-.2)
 assert.equal(l.footing(.23,.25,0,1.61,0),1.5)
 const w=l.blocks[0]
 assert.ok(wallGap(w,-.75,0,null,.17)<0)
 assert.ok(wallGap(w,-.75,0,null,1.85)>.8)
 for(let i=0;i<60;i++){
  const t=i/60,x=-1+1.23*t
  const gap=wallGap(w,x,0,null,2*t)
  assert.ok(gap<=.00001&&gap>=-.06)
 }
})
test('the outcrop rejects a low approach but allows an airborne landing',()=>{
 const land=new Land()
 pyramid(land)
 const cell=land.get(-.94,0)
 const foot=V(-.94,0,0),pace=V(3,0,.7)
 collide(cell,foot,pace,.18,true,1/60)
 assert.ok(foot.x<-1)
 assert.ok(pace.x<.0001)
 assert.ok(Math.abs(pace.z-.7)<.0001)
 const above=V(-.94,1.71,0)
 collide(cell,above,pace,.18,false,1/60)
 assert.equal(above.x,-.94)
})
