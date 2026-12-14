import test from 'node:test'
import assert from 'node:assert/strict'
import {V} from '../src/math.js'
import {platform} from '../tools/rehearse.mjs'

test('the turned edges are welded and the tied silk has no split at the two UV borders',async()=>{
 const {cast}=await platform(),a=cast.hero
 const fold=a.fidelity.list.find(m=>m.userData.skin==='Kumkum').geometry
 const silk=a.fidelity.list.find(m=>m.userData.skin==='Saffron').geometry
 const loose=a.tassel.nodes
 assert.equal(loose.length,210)
 const weld=loose.filter(v=>v.pins.length===2)
 assert.equal(weld.length,21)
 const stitch=(g,lo,hi)=>{
  const {position:p,normal:n,skinIndex:s,skinWeight:w}=g.attributes
  for(const attr of [p,n,s,w]){
   for(let j=0;j<attr.itemSize;j++)assert.equal(attr.getComponent(lo,j),attr.getComponent(hi,j))
  }
 }
 for(const [g,start,nx,ny] of [[silk,0,57,50],[silk,57*50,57,50],
  [silk,57*100,157,34],[fold,1092,157,34],[fold,1092+157*34,157,34]]){
  for(let i=0;i<ny;i++)stitch(g,start+i*nx,start+i*nx+nx-1)
 }
 for(const rate of [30,60,120]){
  a.strip=null;a.cuffs=null
  for(let i=0;i<rate*1.5;i++){
   const now=i/rate,speed=now<.39?1.32:now<1.217?6.24:0
   const air=now>.586&&now<1.057
   const vy=air?10*(.812-now):0
   a.place(V(.043*Math.sin(now*6),air?.215*Math.sin((now-.586)*6.67):0,now*1.7),.36*Math.sin(now*3.1))
   a.pose(now,1/rate,{ground:!air,vy,speed})
   for(const node of weld)stitch(fold,...node.pins)
   for(const node of loose){
    assert.ok(Number.isFinite(node.p.lengthSq()))
    if(!node.free)assert.ok(node.p.distanceTo(node.goal)<.00001)
   }
   assert.ok(Math.abs(a.strip.rise.p)<1.02)
  }
 }
})
