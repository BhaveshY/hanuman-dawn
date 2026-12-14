import test from 'node:test'
import assert from 'node:assert/strict'
import {Scene} from 'three'
import {Journey} from '../src/play/journey.js'
import {chapter} from '../src/play/story.js'
import {blank} from '../src/play/motor.js'
import {V,flat,forward,deltaAngle} from '../src/math.js'
import {SetBuilder} from '../src/world/set.js'
import {Light} from '../src/film/light.js'
import {limbs} from '../src/world/wood.js'

const l=chapter(),dt=1/60
limbs(new SetBuilder({scene:new Scene(),light:new Light()},l))
function chase(point,yaw){
 const j=new Journey(l)
 j.init({idx:l.route.findIndex(w=>w.kind==='tag'),p:point,yaw,version:1,total:49,stars:[0]})
 return j
}

test('A held thumb can follow the bend across the lily pond',()=>{
 // The bearing changed as the camera followed the bend. The touch input
 // first changed from right to diagonal, then from diagonal to forward.
 const bearings=[4.642,4.47,4.28,4.14,4.07,4.06,4.09,4.14,4.18,4.19,4.16,4.09,4.01,3.95,3.85,3.72]
 const j=chase([-12.082,.144,-45.518],3.149)
 j.m.v.set(1.313,0,-6.522)
 for(let tick=0;tick<90;tick++){
  const n=Math.floor(tick/6),yaw=bearings[n]+deltaAngle(bearings[n],bearings[n+1])*(tick%6)/6
  const side=n<4?2:n<6||n>=10&&n<13?1:0
  j.tick(dt,{...blank(),move:forward(yaw-side*Math.PI/4),run:true})
  assert.ok(j.m.ground&&j.hero.y>.09,'left the log on tick '+tick)
 }
 assert.ok(flat(j.hero,V(-14.5,.75,-54.7))<.8)
 assert.equal(j.m.falls,0)
})

test('A deliberate step off still falls, then the wind returns him to walkable bark',()=>{
 const j=chase([-13.63,.606,-51.4],-2.786)
 for(let k=0;k<8;k++)j.tick(dt,blank())
 const start=j.hero.clone()
 for(let k=0;k<55&&!j.m.falls;k++)j.tick(dt,{...blank(),move:forward(-1.216),run:true})
 assert.equal(j.m.falls,1)
 for(let k=0;k<84;k++)j.tick(dt,blank())
 assert.ok(j.m.ground&&j.hero.y>.45)
 assert.ok(flat(j.hero,start)<.61)
 for(let k=0;k<30;k++)j.tick(dt,{...blank(),move:forward(-2.798),run:true})
 assert.ok(j.hero.z<start.z-1.9)
 assert.equal(j.m.falls,1)
})

