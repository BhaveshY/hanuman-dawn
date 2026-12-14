import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {V} from '../src/math.js'
import {radius} from '../src/prologue/fold.js'
import {handMark,pressure,actual} from '../src/prologue/seam.js'
import {makeCloth,tension,bendCloth} from '../src/prologue/weave.js'
import {Entrance,trajectory,recoveryTime,interpolate} from '../src/prologue/entry.js'
import {breach,letGo,contact,recovery} from '../src/prologue/cues.js'
import {gravity,jumpTime,momentum,lip,span} from '../src/prologue/spring.js'
import {centre} from '../src/prologue/seam.js'
import {Burst} from '../src/prologue/fragments.js'
import {lineAt,Conductor} from '../src/prologue/conductor.js'
import {voices} from '../src/cast/readings.js'

test('Both hands release the cloth after the two edges spread',()=>{
 for(const s of [-1,1]){
  const wait=pressure(-1.593,s),curl=pressure(-1.188,s),pull=pressure(.15,s),free=pressure(.74,s)
  assert.ok(wait.through>.69&&wait.rasp<.02)
  assert.ok(curl.rasp>.98&&curl.x<.074)
  assert.ok(pull.rasp>.97&&pull.x>.314)
  assert.ok(free.force===0&&free.rasp===0)
  const pin={at:V(),grip:V(),ideal:V()}
  const mock={local:()=>V(.171,2.117,1.909)}
  actual(pin,mock,-1.188,s)
  assert.ok(pin.at.distanceTo(pin.grip)<1e-6)
 }
})

test('Unbroken fibres and both crack tips are sewn together until the pull arrives',()=>{
 const cloth=makeCloth()
 for(const aspect of [16/9,.543,2.32]){
  tension(cloth,aspect*2.15,2.15)
  const {sides,rows,columns,points:p,uv,edge,index}=cloth
  const gap=3*rows.length*columns.length
  assert.ok(uv.every(Number.isFinite)&&index.every(v=>v*3<p.length))
  const at=t=>{
   for(const hand of sides){
    const d=pressure(t,hand.s)
    hand.at.set(d.x,d.y,d.z);hand.curl=d.rasp;hand.through=d.through
   }
   bendCloth(cloth,t)
   assert.ok(p.every(Number.isFinite)&&edge.every(Number.isFinite))
  }
  at(-2)
  assert.deepEqual(p,cloth.original)
  at(-1.289)
  for(const [i,row] of rows.entries()){
   const j=3*columns.length*i
   const d=Math.hypot(p[j]-p[j+gap],p[j+1]-p[j+gap+1],p[j+2]-p[j+gap+2])
   if(Math.abs(row.y)>.207)assert.ok(d<.0001)
   else if(Math.abs(row.y)<.029)assert.ok(d>.044)
  }
  for(const t of [-1,-.74,-.146,0,.24,.517,.837,1.526])at(t)
 }
})

test('Cloth, petals and dust have finite positions including both ends of a strip',()=>{
 const film={scene:new T.Scene(),light:{u:{veilLight:{value:V()}}},sceneTarget:{height:810}}
 const house={loom:{u:{hidePrint:{value:null}}}}
 const b=new Burst(film,house)
 b.draw(breach+.47)
 for(const o of b.group.children){
  for(const attr of Object.values(o.geometry.attributes))assert.ok(attr.array.every(Number.isFinite))
  o.geometry.computeBoundingSphere()
  assert.ok(o.geometry.boundingSphere.radius>0)
 }
 b.draw(contact+.12);assert.ok(film.light.u.veilLight.value.y>0)
 b.hide();assert.equal(film.light.u.veilLight.value.length(),0)
})

test('Hanging by the screen, he drops once and lands on the recorded beat',()=>{
 assert.ok(trajectory(contact-.015).p.y>.02)
 for(let t=contact;t<contact+4;t+=1/120)assert.ok(trajectory(t).p.length()<.0001)
 const f=trajectory(breach+.15)
 assert.ok(f.p.y>1.2&&f.p.z>centre.z,'Suspended by the paper, with both feet off the ground')
 assert.ok(trajectory(letGo).p.distanceTo(lip)<1e-6)
 let lastHeight=Infinity,previous=-1
 for(let t=letGo;t<contact;t+=1/240){
  const u=t-breach,flight=jumpTime(u),v=momentum(u),body=trajectory(t)
  assert.ok(flight>previous&&v.y<0&&body.p.y<lastHeight,'Continuously falling from the first free frame')
  assert.ok(Math.abs(body.p.z-(lip.z+flight*v.z))<1e-6,'No glide')
  assert.ok(Math.abs(body.p.y-(lip.y+flight*v.y+.5*gravity*flight*flight))<1e-6)
  assert.ok(body.p.y>0)
  lastHeight=body.p.y;previous=flight
 }
 assert.equal(jumpTime(contact-breach),span)
 const curve=[[0,0],[1,.54],[2,.54],[3,0]]
 for(let t=0;t<3;t+=.011){
  const [x]=interpolate(curve,t)
  assert.ok(x>=0&&x<=.54)
 }
})

test('The play clock and mouth track remain aligned with a missing audio device',()=>{
 const c=new Conductor({enabled:false,now:0})
 c.run(0,false)
 c.advance(contact+.087)
 assert.equal(lineAt(c.clock),undefined)
 c.advance(recovery.stand-.087)
 assert.equal(lineAt(c.clock),undefined)
 c.advance(recovery.call+.1-recovery.stand)
 assert.equal(lineAt(c.clock).what,voices.taleJai.what)
 c.stop();c.run(37,true)
 assert.equal(c.advance(1.25),38.25)
 assert.equal(lineAt(c.clock),undefined)
})


test('He takes his weight before the greeting, then bows with palms joined',()=>{
 const {gather,stand,raise,join,call,low,open,release}=recovery
 assert.ok(gather>.45&&stand>1.3&&raise>stand&&join-raise>1&&call>=join)
 let prev=0,last=0
 for(let i=0;i<release*120;i++){
  const age=i/120,t=contact+age,state={}
  const support=recoveryTime(t)-contact
  assert.ok(support>=prev&&support-prev<.011)
  if(age<gather)assert.ok(support<.2)
  prev=support
  new Entrance(t).perform(state)
  assert.ok(state.ground)
  if(age<raise)assert.equal(state.prayer,0)
  if(age>=join&&age<=open)assert.equal(state.prayer,1)
  if(age<call)assert.equal(state.nod,0)
  if(Math.abs(age-low)<.008)assert.ok(state.nod>.99)
  assert.ok(Math.abs(state.prayer-last)<.015)
  last=state.prayer
 }
})

test('The roll follows the knuckles when both hands turn under load',()=>{
 for(const a of [.46,16/9,2.4]){
  const sheet=makeCloth()
  const height=2.14*Math.max(1,1.4/a)
  tension(sheet,height*a,height)
  const {sides,columns,rows,points}=sheet
  for(const hand of sides){
   const {s}=hand
   const goal=pressure(-.3,s)
   hand.at.set(goal.x,goal.y,goal.z)
   hand.lock=hand.curl=hand.through=1
   const twist=new T.Quaternion().setFromEuler(new T.Euler(.367,.237*s,-.253*s))
   for(const v of [hand.front,hand.up,hand.out])v.applyQuaternion(twist)
  }
  bendCloth(sheet,-.3)
  for(const [p,hand] of sides.entries()){
   const {s,at,out,up,front}=hand
   const centre=V(s*at.x,at.y,at.z)
   let checked=0
   for(const [i,row] of rows.entries()){
    if(Math.abs(row.y-handMark(s))>.031)continue
    for(const [j,col] of columns.entries()){
     if(col.d>.017)break
     const k=(p*rows.length+i)*columns.length+j
     const d=V().fromArray(points,k*3).sub(centre)
     assert.equal(sheet.held[k],1)
     assert.ok(Math.abs(d.dot(out)-radius*col.ca)<1e-6)
     assert.ok(Math.abs(d.dot(front)-radius*col.sa)<1e-6)
     assert.ok(Math.abs(d.dot(up)-(row.y-handMark(s)))<1e-6)
     checked++
    }
   }
   assert.ok(checked>=24)
  }
 }
})
