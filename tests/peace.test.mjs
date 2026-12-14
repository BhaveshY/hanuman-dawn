import test from 'node:test'
import assert from 'node:assert/strict'
import {V} from '../src/math.js'
import {chapter} from '../src/play/story.js'
import {Journey} from '../src/play/journey.js'
import {blank} from '../src/play/motor.js'
import {rustle} from '../src/play/wind-art.js'
import {clearings,clearing} from '../src/play/glade.js'

test('Family, deer and shrine stay quiet from both sides of their story cues',()=>{
 const l=chapter(),j=new Journey(l)
 for(const i of [22,24,38,61,63,69,84,86,89]){
  j.init({version:1,idx:i,p:l.route[i].p.toArray(),stars:[],windSeed:6713,peace:7})
  for(const p of [j.mother.p,j.companion.p,l.doe,j.baby.p,V(246,.2,-35),V(247,2,-40)]){
   j.hero.copy(p)
   assert(!j.arts.available)
   for(let f=0;f<85;f++){
    j.time+=1/60;j.arts.tick(1/60,{...blank(),wield:f<51,strike:f===0})
   }
   assert(!j.arts.wave&&!j.arts.stroke&&!j.arts.presence)
  }
 }
 for(const site of clearings){
  j.init({version:1,idx:site.at,p:l.route[site.at].p.toArray(),stars:[],windSeed:61,peace:0})
  for(let n=0;n<36;n++){
   const where=clearing(l,site,n*871+9)
   j.hero.copy(where.place)
   assert(j.arts.available,'Closed arena around '+site.at)
  }
 }
})

test('Entering the courtyard releases stored wind without firing or queuing',()=>{
 const l=chapter(),j=new Journey(l)
 j.init({version:1,idx:23,p:[16,.5,-6],stars:[],windSeed:6713})
 const advance=(x,held,tap=false)=>{
  j.hero.set(x,0,0);j.time+=1/60
  j.arts.tick(1/60,{...blank(),wield:held,strike:tap})
 }
 for(let n=0;n<63;n++)advance(16,true,!n)
 assert(j.arts.charge>.95&&j.arts.presence>.95)
 const weight=[]
 for(let n=0;n<92;n++){
  advance(10.31-.105*n,true);weight.push(j.arts.presence)
 }
 assert(weight[0]>.4&&weight[0]<.95&&weight[42]===0)
 assert(weight.every((v,n)=>n===0||v<=weight[n-1]))
 for(let n=0;n<158;n++)advance(1+.124*n,n<112)
 assert(j.arts.available&&!j.arts.wave&&!j.arts.stroke)
 for(let n=0;n<19;n++)advance(20,false,!n)
 assert(j.arts.wave)
})

test('Only animals in the moving arc react to the gust',()=>{
 const wave={p:V(4,3,7),angle:Math.PI*.5,start:1,reach:5.82,travel:.167,charged:true}
 const j={arts:{wave},time:1.101}
 const first=V(8,3,7)
 assert(rustle(j,first)>.7)
 assert.equal(rustle(j,V(0,3,7)),0)
 assert.equal(rustle(j,V(8,4.2,7)),0)
 j.time=.992;assert.equal(rustle(j,first),0)
 j.time=1.419;assert.equal(rustle(j,first),0)
})
