import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {V} from '../src/math.js'
import {Light} from '../src/film/light.js'
import {Actor} from '../src/cast/actor.js'
import {Motor,blank} from '../src/play/motor.js'
import {pace} from '../src/play/locomotion.js'
import {Land,bed} from '../src/play/land.js'
import {foundations} from '../src/play/footing.js'
import {namesOf} from '../tools/posed.mjs'

const dt=1/60
function yard(){
 const land=new Land()
 foundations(land,bed)
 return new Motor(land,()=>{})
}

test('A high porch step transfers weight over the lip in either direction',async t=>{
 t.mock.method(globalThis,'fetch',async p=>new Response(readFileSync(p)))
 const hero=await Actor.make('bal',new Light())
 const body=hero.fidelity.list.find(part=>part.userData.skin==='Body')
 const soles=namesOf(body).flatMap((name,i)=>/^(foot|toe)/.test(name)?[i]:[])
 const point=V()
 for(const [z,xSpeed,zSpeed,mode] of [[1.7094,2.516,-1.945,'jog'],[2.45,1,0,'walk'],[2.45,-1,0,'walk'],[2.45,-.75,-.66,'jog']]){
  const m=yard(),move=V(xSpeed,0,zSpeed).normalize(),walk=mode==='walk'
  const lead=Math.round((xSpeed>0?1.62:.843)/(dt*pace[mode]))
  m.reset(V(4.02473,0,z).addScaledVector(move,-lead*dt*pace[mode]),Math.atan2(xSpeed,zSpeed))
  hero.place(m.p,m.yaw)
  for(let k=0;k<18;k++)hero.pose(0,dt,m.pose())
  m.v.copy(move).multiplyScalar(pace[mode])
  let prev=null,peak=0,gap=Infinity,unsupported=0,frames=0
  for(let k=1;k<=lead+16;k++){
   m.step(dt,{...blank(),move:move.clone(),walk},{kind:'guide'})
   const state=m.pose()
   hero.place(m.p,m.yaw)
   hero.pose(k*dt,dt,state)
   if(k<lead-20)continue
   assert.ok(m.ground)
   hero.root.updateMatrixWorld(true)
   const now=[hero.local('hips').y,hero.local('head').y,m.riser?.height??m.p.y]
   if(prev)peak=Math.max(peak,...now.map((y,i)=>Math.abs(y-prev[i])))
   prev=now
   let lowest=Infinity
   for(const i of soles){
    body.getVertexPosition(i,point).applyMatrix4(body.matrixWorld)
    lowest=Math.min(lowest,point.y-m.land.ground(point.x,point.z))
   }
   gap=Math.min(gap,lowest)
   if(m.riser?.t>=-.09&&m.riser.t<=.075){
    frames++
    unsupported=Math.max(unsupported,lowest)
   }
  }
  const info=JSON.stringify({xSpeed,zSpeed,mode,peak,gap,frames,unsupported})
  assert.ok(frames>6&&peak<(walk?.045:.064)&&gap>-.003,info)
  if(walk)assert.ok(unsupported<.008,info)
 }
})

test('The three central treads still use the ordinary stair pose',()=>{
 for(const sign of [-1,1]){
  const m=yard(),levels=new Set()
  m.reset(V(4-sign*.87,0,4.51),sign*Math.PI/2)
  for(let i=0;i<50;i++){
   m.step(dt,{...blank(),move:V(sign,0,0)},{kind:'guide'})
   const state=m.pose()
   levels.add(Math.round(1000*m.p.y))
   assert.ok(m.ground&&!state.riser&&!state.flank)
  }
  assert.deepEqual([...levels].sort((a,b)=>a-b),[0,113,226,339])
 }
})

test('Turning parallel to the porch cancels the lift before the stairs',()=>{
 const m=yard(),aim=V(1,0,.45).normalize()
 m.reset(V(3,0,1.95),Math.atan2(aim.x,aim.z))
 m.v.copy(aim).multiplyScalar(pace.jog)
 let approaching=false
 for(let i=0;i<53;i++){
  const move=m.p.x<3.625?aim.clone():V(0,0,1)
  m.step(dt,{...blank(),move},{kind:'guide'})
  if(m.riser)approaching=true
  assert.ok(Math.abs((m.riser?.height??m.p.y)-m.p.y)<.012)
 }
 assert.ok(approaching&&!m.riser&&m.p.y===.226)
})

test('A stone the same height keeps its usual rock ascent and airborne drop',()=>{
 const m=yard(),rock=m.land.rock([0,.339,0],.9,.9,{flat:true})
 m.reset(V(0,0,-2),0)
 let climbed=false,air=false
 for(let i=0;i<110;i++){
  m.step(dt,{...blank(),move:V(0,0,1)},{kind:'guide'})
  if(m.riser?.on&&m.riser.surface===rock)climbed=true
  if(climbed&&!m.ground)air=true
 }
 assert.ok(climbed&&air&&m.ground)
})
