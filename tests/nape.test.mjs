import test from 'node:test'
import assert from 'node:assert/strict'
import {Q,V,UP} from '../src/math.js'
import {nape} from '../src/cast/nape.js'

function swing(hz,rain=0){
 const head={here:V(0,1.34,.04),net:Q()}
 const root={quaternion:Q(),position:V()}
 const light={u:{breeze:{value:0},wetCloth:{value:{w:rain}}}}
 const b={head}
 for(const side of ['L','R']){
  const x=side==='L'?1:-1
  b['upperArm'+side]={here:V(.192*x,.986,0)}
  b['foreArm'+side]={here:V(.201*x,.738,.022)}
 }
 const sim=nape({root,b,scale:.682},light)
 const series=[]
 for(let i=0;i<2*hz+1;i++){
  const t=i/hz
  const p=Math.min(1,t/.35)
  head.net.setFromAxisAngle(UP,1.1*p*p*(3-2*p))
  sim.step(t,1/hz)
  series.push([sim.left.clone(),sim.right.clone()])
 }
 return {sim,head,root,series}
}
test('Loose ends lag a head turn and recover without rotating as a single piece',()=>{
 const {series}=swing(60)
 const peak=Math.max(...series.map(([a,b])=>a.distanceTo(b)))
 assert.ok(peak>.0018&&peak<.031)
 assert.ok(series.at(-1).every(p=>p.length()<.00001))
 const wet=swing(60,.85).series
 assert.ok(Math.max(...wet.map(([a,b])=>a.distanceTo(b)))<peak)
 assert.ok(wet.at(-1).every(v=>v.y<-.001))
})
test('Motion stays bounded across refresh rates, a new take and a checkpoint jump',()=>{
 const {series,sim,root}=swing(120)
 for(const hz of [30,60]){
  const other=swing(hz).series
  const gap=Math.max(...other.flatMap((pair,i)=>pair.map((v,j)=>v.distanceTo(series[i*120/hz][j]))))
  assert.ok(gap<.0017,'position difference in metres '+gap)
 }
 root.position.set(196,74,-59)
 sim.step(2.017,1/60)
 assert.ok(sim.left.length()<.000005&&sim.right.length()<.000005)
 root.position.x+=.22
 sim.step(2.033,1/60)
 assert.ok(sim.left.length()>.0001)
 sim.reset()
 assert.equal(sim.left.length()+sim.right.length(),0)
})

test('lifting a shoulder displaces the nearby ends without moving the other side',()=>{
 const head={here:V(),net:Q()},root={position:V(),quaternion:Q()}
 const b={head,upperArmL:{here:V(.114,-.142,-.068)},foreArmL:{here:V(.271,-.213,-.048)},
  upperArmR:{here:V(-.22,-.418,0)},foreArmR:{here:V(-.29,-.62,0)}}
 const hair=nape({root,b,scale:.687},{u:{breeze:{value:0},wetCloth:{value:{w:0}}}})
 for(let i=0;i<6;i++)hair.step(i/60,1/60)
 const high=Math.max(hair.left.y,hair.right.y)
 assert.ok(high>.026)
 assert.ok(Math.min(hair.left.y,hair.right.y)<.003)
})

