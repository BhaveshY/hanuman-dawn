import test from 'node:test'
import assert from 'node:assert/strict'
import {flat,V} from '../src/math.js'
import {clearings} from '../src/play/glade.js'
import {cast,land,exercise} from '../tools/trials.mjs'
import {Journey} from '../src/play/journey.js'

test('A step out of a recoil keeps its support through the shoulder recovery',()=>{
 let samples=0,load=0,peak=0
 for(const [kind,seed] of [[2,23479790],[1,6173],[0,9134061]]){
  let previous
  const result=exercise(clearings[kind],seed,6,false,(j,l,b)=>{
   const a=cast.forest.live
   if(!a)return
   const q=a.braceStep,c=b.reaction
   const toes={L:a.local('toeL'),R:a.local('toeR')}
   if(q&&q.hit===c&&previous&&q.t>=0&&q.out>.995){
    if(q.t<.022){
     const step=Math.max(...['L','R'].map(k=>flat(toes[k],previous[k])))
     assert.ok(step<.115,'jump at the start of recoil '+step+' m')
    }
    for(const k of ['L','R']){
     const stable=k===q.first?q.t>q.time+.023:q.t>.026&&q.t<q.free-.006||q.t>q.span+.023
     if(stable){
      samples++
      peak=Math.max(peak,flat(toes[k],previous[k]))
     }
    }
    if(kind===2&&q.t<.33){
     const dir=a.local('chest',V(0,0,.4)).sub(a.local('chest')).normalize()
     load=Math.max(load,Math.asin(dir.y))
    }
   }
   previous=toes
  })
  assert.ok(result.done)
 }
 assert.ok(samples>126,'Missing support samples '+samples)
 assert.ok(peak<.01,'support moved '+peak+' m in a tick')
 assert.ok(load>.062&&load<.49,'upper body swing '+load+' radians')
})


test('The follow-up after the two-handed leap remembers both soles at the actual facing',()=>{
 const j=new Journey(land),site=clearings[2],dt=1/60
 j.init({idx:site.at,p:[site.x,land.soil(site.x,site.z),site.z],windSeed:23479790})
 const trial=j.trial
 trial.live=true;trial.mist=1
 trial.change('reel',.951)
 trial.enemy.yaw=-1.674
 trial.time=j.time=.873
 trial.reaction={special:true,side:.46,now:0,hold:.055,jolt:1.55,high:.88,push:V(1,0,0)}
 cast.forest.reset()
 cast.forest.update(j,j.time,dt)
 const a=cast.forest.live
 assert.ok(a.falling)
 const footprints=['footL','footR'].map(name=>a.local(name))
 trial.reaction={special:false,blocked:false,combo:0,side:-.56,high:.381,jolt:.825,now:j.time,hold:.029}
 trial.enemy.v.set(2.61,0,.2)
 cast.forest.update(j,j.time,dt)
 for(const [i,k] of ['L','R'].entries()){
  const drift=flat(a.braceStep[k].p,footprints[i])
  assert.ok(drift<.001,'Foot '+k+' moved '+drift+' m across the change of pose')
 }
})

