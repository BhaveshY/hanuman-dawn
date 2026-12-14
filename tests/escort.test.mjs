import test from 'node:test'
import assert from 'node:assert/strict'
import {routeCamera} from '../tools/route-camera.mjs'
import {flat,deltaAngle} from '../src/math.js'

const save={idx:15,p:[-1.516,4.139,-82.676],yaw:2.511}
function run(inserter){
 let before,hop,turn=0,minGap=20,prior=0
 const events=[]
 const result=routeCamera({save,delay:6,wait:42,until:22,control:inserter,sample(j,c,i){
  if(j.idx<17||j.idx>21)return
  const p=j.companion
  if(j.m.takeoff&&j.m.takeoff.id!==prior){prior=j.m.takeoff.id;events.push(['child',j.time,prior])}
  if(!hop&&p.air&&p.vy>1)events.push(['father',j.time,p.matched])
  hop=p.air
  const d=flat(p.p,j.hero)
  minGap=Math.min(minGap,d)
  if(before!=null)turn=Math.max(turn,Math.abs(deltaAngle(before,p.yaw)))
  before=p.yaw
 }})
 assert.equal(result.state.i,22)
 assert.ok(minGap>.513)
 assert.ok(turn<.17)
 return events
}
test('Kesari takes the path home without random jumps or a one-frame turn',()=>{
 assert.deepEqual(run(),[])
})
test('on a straight stretch Kesari answers Hanuman’s running jump once, slightly later',()=>{
 let tick=null
 const steps=run((j,cam,i,input)=>{
  if(tick==null&&j.idx===18&&j.timeIn>1.16&&j.m.speed>5)tick=i
  if(tick===i)input.tap=true
  if(tick!=null&&i-tick<11)input.jump=true
 })
 assert.deepEqual(steps.map(v=>v[0]),['child','father'])
 assert.equal(steps[0][2],steps[1][2])
 assert.ok(steps[1][1]-steps[0][1]>.10&&steps[1][1]-steps[0][1]<.28)
})
