import test from 'node:test'
import assert from 'node:assert/strict'
import {PerspectiveCamera} from 'three'
import {V} from '../src/math.js'
import {waypoint} from '../src/play/wayfinding.js'

function frame(w=1440,h=810){
 const camera=new PerspectiveCamera(55,w/h,.035,550)
 camera.position.set(0,1.35,3)
 camera.lookAt(0,1,0);camera.updateMatrixWorld()
 const j={mode:'play',idx:21,m:{mode:'free'},current:{kind:'give'},canopy:{},
  hero:V(-.64,0,0),guide:V(.05,0,-6),focus:V(.05,.91,-6),mother:{p:V(0,0,-7.2)}}
 return {j,camera,point:cast=>waypoint(j,camera,true,h,cast)}
}

test('The leaf clears the posed parent and keeps the bearing of the meeting point',()=>{
 for(const [w,h] of [[1440,810],[393,852],[852,393]]){
  const {j,camera,point}=frame(w,h)
  for(const kind of ['give','greet']){
   j.current.kind=kind
   j.companion={p:j.guide}
   if(kind==='greet')j.focus.y=.68
   const bearing=j.focus.clone().add(V(0,.32,0)).project(camera)
   let last
   for(let i=0;i<=30;i++){
    const head=(kind==='give'?j.mother.p:j.companion.p).clone()
    head.y=(kind==='give'?1.484:1.641)-i*.012
    const parent={root:{visible:true},local:()=>head.clone()}
    const mark=point({ma:parent,father:parent})
    const top=head.clone().add(V(0,kind==='give'?.282:.361,0)).project(camera)
    assert(!mark.edge&&mark.opacity>.6)
    assert.equal(mark.x,bearing.x)
    assert((mark.y-top.y)*h/2>8)
    if(last)assert(Math.abs(mark.y-last.y)*h/2<2)
    last=mark
   }
  }
 }
})

test('A jump across the marker keeps the landing bearing and a visible guide',()=>{
 const {j,point}=frame()
 j.current.kind='land';j.guide=V(0,-1,-1.5);j.focus=V(0,-.32,-1.5)
 let last
 for(let i=-100;i<=100;i++){
  j.hero.x=i*.01
  const m=point()
  assert(!m.edge&&m.opacity>.035)
  assert.equal(m.x,0)
  if(i===0){
   assert(m.opacity<.13)
   j.guiding=1
   assert(point().opacity>.4)
   j.guiding=0
  }
  if(last)assert(Math.abs(m.opacity-last.opacity)<.06)
  last=m
 }
 assert(last.opacity>.4)
})

test('Off-screen arrows retain the original direction and safe insets',()=>{
 for(const [w,h] of [[1440,810],[393,852],[852,393]]){
  const {j,camera,point}=frame(w,h)
  for(const [x,y,z] of [[30,0,-4],[-30,0,-4],[0,30,-4],[0,-30,-4],[3,0,8]]){
   j.focus.set(x,y,z)
   const p=j.focus.clone().add(V(0,.32,0)).project(camera)
   const mark=point()
   assert(mark.edge&&mark.opacity===1)
   assert(Math.abs(mark.x)<=.91&&mark.y>=-.63&&mark.y<=.74)
   assert.equal(mark.direct,Math.atan2(z>3?p.y:-p.y,(z>3?-p.x:p.x)*w/h))
  }
 }
})
