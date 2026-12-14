import test from 'node:test'
import assert from 'node:assert/strict'
import {PerspectiveCamera} from 'three'
import {land} from '../tools/radiance/stage.mjs'
import {approach} from '../tools/approaches.mjs'
import {keyboard} from '../tools/keys.mjs'
import {Journey} from '../src/play/journey.js'
import {ChaseCamera} from '../src/play/view.js'
import {PI,V,direction,flat,forward} from '../src/math.js'
import {blank} from '../src/play/motor.js'
import {trunkAt,foothold} from '../src/play/bark.js'
import {platform} from '../tools/rehearse.mjs'
import {inspectBark} from '../tools/bark-fit.mjs'
import {closest} from '../tools/bark-distance.mjs'
const tick=1/60

test('A diagonal thumb turn steps from the crown braid onto the bough',()=>{
 for(const [period,phase] of [[6,0],[8,0],[8,5],[11,8]]){
  const r=approach(137,844/390,0,period,phase)
  assert.equal(r.finish,139,JSON.stringify(r.track.at(-1)))
  assert.equal(r.falls,0)
 }
})

test('The camera leaves Kesari’s blessing facing the return run',()=>{
 for(const [aspect,bearing] of [[393/852,0],[16/9,1.2],[844/390,-.55],[16/9,-1.7]]){
  const r=approach(16,aspect,bearing,6,0)
  assert.ok(r.success)
  const walk=r.track.filter(s=>s.i>=17&&s.i<=21&&s.dist>1.3)
  // The two-shot may still point uphill as they take the first step.
  // Once through the first bend the trail must stay in front.
  assert.ok(walk.length>90)
  assert.ok(walk.filter(s=>Math.cos(s.y-s.d)<0).length<10)
  assert.ok(walk.every(s=>s.i===17||Math.cos(s.y-s.d)>=0))
  const bend=walk.filter(s=>s.i>17&&s.i<=20)
  assert.ok(bend.every(({framing:[child]})=>child>.25&&child<.801))
  assert.ok(bend.filter(({framing:[,shoulder,head]})=>Math.min(shoulder,head)<.05||head>.93).length<=2)
  for(const [k,s] of walk.entries()){
   if(!k)continue
   const prev=walk[k-1],swing=Math.acos(Math.cos(s.y-prev.y))
   assert.ok(swing<=3.1*(s.t-prev.t)+.002,'camera changed steering too quickly')
  }
 }
})

test('The route with the basket clears the buttress from both sides of the trail',()=>{
 for(const bearing of [-2.618,-1.0472,1.309,2.8798]){
  const r=approach(20,393/852,bearing,6,0)
  assert.equal(r.finish,22,JSON.stringify(r.track.at(-1)))
  assert.ok(r.time<15)
 }
})

// The ordinary orchard tree directly beside the first mango. Walk to
// it from the real opening, climb it, pause, traverse the bark, pull up,
// then jump off. An optional bough must never count as a story goal.
test('A natural fork carries weight without completing the mango objective',()=>{
 const j=new Journey(land),m=j.m
 const film={camera:new PerspectiveCamera(51,16/9,.035,550),post:{iris:{},focus:{}}}
 const camera=new ChaseCamera(film,j,{follow:true,motion:true,sensitivity:1})
 camera.begin()
 let held=[],position,anchors
 function until(stop,keys=''){
  const next=keys.split(' ').filter(Boolean)
  while(j.time<8.36+stop-1e-5){
   const u=keyboard(camera.heading,{held:next,down:next.filter(k=>!held.includes(k))})
   j.tick(tick,{...u,move:u.move.clone()})
   camera.update(tick,u,j.time);held=next
  }
 }
 until(0);until(1.7,'w');until(2.74,'w d');until(2.97,'w')
 assert.equal(j.prompt?.key,'grab')
 until(3.14,'w e');until(4.36,'w')
 assert.equal(m.mode,'tree')
 assert.equal(m.attach.o.id,land.trunks.find(o=>flat(o.p,land.orchard[0].p)<.06).id)
 until(4.64);position=m.p.clone();anchors=Object.values(m.attach.holds.contacts).map(h=>h.p.clone())
 until(4.7)
 assert.ok(m.p.distanceTo(position)<.001)
 Object.values(m.attach.holds.contacts).forEach(({p},i)=>assert.ok(p.distanceTo(anchors[i])<.001))
 until(5.41,'d');until(6.06,'w d');until(8.42,'w');until(8.79)
 assert.ok(m.attach.bough)
 until(8.93,'Space');until(10.86)
 assert.equal(m.mode,'free');assert.ok(m.ground&&m.foot.room?.fork)
 const o=m.foot.room
 assert.ok(Math.abs(foothold(o,m.p.x,m.p.z)-m.p.y)<.003)
 assert.equal(j.idx,0);assert.equal(j.picked.size,0)
 const snapshot=j.snapshot()
 const resumed=new Journey(land)
 resumed.init(JSON.parse(JSON.stringify(snapshot)))
 assert.equal(resumed.m.foot.room?.id,o.id)
 until(10.982,'d');until(11.165,'d Space');until(12.12,'d');until(12.718,'d w');until(13.42)
 assert.equal(m.mode,'free');assert.ok(m.ground&&m.p.y<.47);assert.equal(m.falls,0)
 assert.equal(j.idx,0);assert.equal(j.picked.size,0)
})
test('Trees use the drawn bark section including instanced rotation and scale',()=>{
 let touched=0
 for(const tree of land.trunks){
  if(tree.top-tree.minY<1.6)continue
  const y=tree.minY+(tree.top-tree.minY)*.38
  const angle=tree.id*2.39
  const hit=tree.anchor(angle,y)
  const p=hit.clone().add(forward(angle,.213));p.y-=.74
  const choice=trunkAt(land,p,forward(angle,-1),.29)
  if(choice?.tree===tree){
   assert.ok(choice.surface.distanceTo(hit)<.019)
   touched++
  }
 }
 assert.ok(touched>land.trunks.length*.911)
})
test('Releasing the grab does not initiate a second climb',()=>{
 const j=new Journey(land),tree=land.trunks.find(o=>flat(o.p,land.orchard[0].p)<.06)
 const p=tree.anchor(.031,tree.minY+.78).add(forward(.031,.28))
 p.y=land.ground(p.x,p.z,tree.minY+.71,.11)
 j.init({idx:0,p:p.toArray(),yaw:PI})
 const input=()=>({...blank(),up:1})
 j.tick(tick,{...input(),reach:true,grab:true})
 for(let i=0;i<115;i++)j.tick(tick,input())
 assert.equal(j.m.mode,'tree')
 const y=j.m.p.y
 const down=()=>({...blank(),up:-1})
 for(let i=0;i<36;i++)j.tick(tick,down())
 assert.ok(j.m.p.y<y-.279)
 j.tick(tick,{...blank(),reach:true,grab:true})
 for(let i=0;i<59;i++)j.tick(tick,{...blank(),grab:true})
 assert.equal(j.m.mode,'free');assert.ok(j.m.ground)
})
test('All eight hand-tied roots allow a stop, a reversal and a press onto solid wood',()=>{
 for(const root of land.grips){
  const j=new Journey(land),m=j.m
  const idx=land.route.find(w=>w.root===root).id
  j.init({idx,p:root.foot.toArray(),yaw:root.axis})
  let press=true
  function move(dir,turbo=false){
   const u=blank()
   u.reach=u.grab=press;press=false
   u.up=dir;u.move.copy(root.dir).multiplyScalar(dir);u.jump=turbo
   j.tick(tick,u)
  }
  for(let i=0;i<1000&&!(m.mode==='root'&&m.attach.u>.377);i++)move(1)
  assert.equal(m.mode,'root',String(idx))
  for(let i=0;i<25;i++)move(0)
  const hands=Object.values(m.attach.holds.contacts).map(k=>k.p.clone())
  const p=m.p.clone()
  for(let i=0;i<23;i++)move(0)
  assert.ok(p.distanceTo(m.p)<.001,idx+' hang')
  Object.values(m.attach.holds.contacts).forEach(({p},i)=>assert.ok(p.distanceTo(hands[i])<.001))
  for(let i=0;i<14;i++)move(-1)
  assert.ok(p.y-m.p.y>.06,idx+' descend')
  let pressed=false
  for(let i=0;i<1400&&j.idx===idx;i++){
   move(1,true)
   if(m.attach?.perching?.braid&&!pressed){
    const c=m.attach.holds.contacts
    for(const limb of Object.values(c))assert.ok(limb.loaded,idx+' enters the press on four contacts')
    for(const toe of [c.l,c.r])assert.ok(toe.p.y<m.attach.upper+.253,idx+' last step stays below the hip')
    pressed=true
   }
  }
  assert.ok(pressed,idx+' hands on upper lip')
  assert.equal(j.idx,idx+1)
  assert.ok(m.ground&&m.foot.room,idx+' supported')
  assert.ok(m.p.distanceTo(root.landAt)<.023,idx+' on lip')
  assert.equal(m.falls,0)
 }
})


test('The broken tree can be rejoined from below after missing the inclined branch',()=>{
 const j=new Journey(land),m=j.m
 j.init({idx:4,p:[-8.38,.904,-24.76],yaw:-1.115})
 const root=j.current.root
 const move=(count,dir,verb='')=>{
  for(let i=0;i<count;i++){
   const u=blank()
   u.move=dir===null?u.move:forward(dir)
   u.up=dir===null?0:1
   u.jump=verb==='jump'
   u.tap=u.jump&&i===0
   u.grab=verb==='climb'
   u.reach=u.grab&&i===0
   j.tick(tick,u)
  }
 }
 move(22,null)
 assert.equal(j.prompt?.key,'jump')
 assert.ok(root.foot.y-m.p.y> .51)
 move(13,-1.115,'jump');move(18,-1.115);move(23,null)
 assert.ok(m.ground&&m.foot.room?.mat==='bark')
 assert.equal(j.prompt?.key,'grab')
 move(12,null,'climb')
 for(let i=0;i<325&&j.idx===4;i++)move(1,root.axis)
 assert.equal(j.idx,5);assert.equal(m.falls,0)
 assert.ok(m.ground&&m.foot.room)
})

test('The hillside root faces are the same ones met by bare feet and climbing hands',()=>{
 const p=V(),c=V()
 let count=0,stood=0,braced=0
 const support=new Map(land.beds.filter(b=>b.xyz).map(b=>[b.xyz,b]))
 for(const tree of land.trunks){
  if(!tree.root)continue
  const {idx,xyz}=tree.root
  const patch=support.get(xyz)
  assert.ok(patch)
  assert.equal(patch.idx,idx)
  for(let i=0;i<idx.length;i+=3){
   const a=3*idx[i],b=3*idx[i+1],e=3*idx[i+2]
   const dx=xyz[b]-xyz[a],dz=xyz[b+2]-xyz[a+2]
   const area=dx*(xyz[e+2]-xyz[a+2])-dz*(xyz[e]-xyz[a])
   if(Math.abs(area)<1e-8)continue
   p.set((xyz[a]+xyz[b]+xyz[e])/3,(xyz[a+1]+xyz[b+1]+xyz[e+1])/3,(xyz[a+2]+xyz[b+2]+xyz[e+2])/3)
   const floor=patch.top(p.x,p.z,-Infinity)
   assert.ok(floor>=p.y-.00001,'Support fell through a root')
   count++
   if(p.y<tree.minY+.038||land.soil(p.x,p.z)>p.y-.008||Math.abs(floor-p.y)>.0001)continue
   stood++
   if(i%27)continue
   tree.center(p.y,c)
   const arm=tree.bark(direction(c,p),p.y)
   assert.ok(arm&&flat(arm,c)>=flat(c,p)-.001,'Paw passed through an outer face')
   braced++
  }
 }
 assert.ok(count>200000&&stood>100000&&braced>10000)
})

test('Bare toes, fingers and the intervening joints clear the actual bark through a catch and traverse',async()=>{
 const {cast}=await platform(land)
 const {hero}=cast,inspect=inspectBark(hero,closest)
 // The first two grove trees have integrated roots. On the repeated
 // trees a separate root flares beside the knee, and a sharp flute
 // lies between two holds encountered on the return traverse.
 const moves=[[0,'w'],[46,'w e'],[53,'w'],[116,''],[157,'d'],[184,'w d'],[212,'w'],[283,''],[313,'a'],[346,'s']]
 for(const [id,angle,idx,intervals] of [
  [28,1.02,0,[[46,60],[67,71]]],
  [36,-.9,0,[[46,60],[67,71]]],
  [219,.1571,26,[[46,60],[67,71]]],
  [525,-1.4137,2,[[231,234],[323,348]]]
 ]){
  const tree=land.trunks[id],p=tree.anchor(angle,tree.minY+.664).add(forward(angle,1.473))
  p.y=land.ground(p.x,p.z,tree.minY+.786,.14)
  const j=new Journey(land),camera=new ChaseCamera(
   {camera:new PerspectiveCamera(51,16/9,.035,550),post:{iris:{},focus:{}}},j,{follow:true,motion:true,sensitivity:1})
  j.init({idx,p:p.toArray(),yaw:angle+PI});camera.reset();camera.yaw=angle+PI
  let held=[],prior={},planted=0
  for(let i=0;i<=intervals.at(-1)[1];i++){
   const next=moves.findLast(([at])=>at<=i)[1].split(' ').filter(Boolean)
   const input=keyboard(camera.heading,{held:next,down:next.filter(k=>!held.includes(k))})
   held=next
   j.tick(tick,input);cast.update(j,j.time,tick,false);camera.update(tick,input,j.time)
   if(!intervals.some(([from,to])=>i>=from&&i<=to)){prior={};continue}
   const a=j.m.attach
   assert.equal(a?.o.id,id)
   const {result}=inspect(tree)
   for(const [part,gap] of Object.entries(result))assert.ok(gap>=0,id+' '+i+' '+part+' '+gap+' mm')
   const current={}
   if(a.strength===1)for(const side of ['L','R']){
    const s=side==='L'?1:-1
    for(const [key,name,bone,offset] of [
     [side,'palm','hand',V(.023*s,-.027,.058)],
     [side.toLowerCase(),'sole','foot',V(-.009*s,-.073,.179)]
    ]){
     if(!a.holds.contacts[key].loaded)continue
     assert.ok(result[name+side]<=5,id+' '+i+' '+key+' hover')
     const q=current[key]=hero.local(bone+side,offset)
     if(prior[key]){
      assert.ok(q.distanceTo(prior[key])<.001,id+' '+i+' '+key+' drift')
      planted++
     }
    }
   }
   prior=current
  }
  assert.ok(planted>8)
 }
})

test('The leading foot leaves the last tie before lifting onto the old tree',async()=>{
 const root=land.grips[1],idx=land.route.find(w=>w.root===root).id
 const j=new Journey(land),{cast}=await platform(land)
 j.init({idx,p:root.foot.toArray(),yaw:root.axis})
 const mesh=cast.hero.root.getObjectByName('bal body')
 const {skinIndex,skinWeight}=mesh.geometry.attributes
 const sole=[],q=V()
 for(let i=0;i<skinWeight.count;i++){
  let name,peak=0
  for(let k=0;k<4;k++){
   const w=skinWeight.getComponent(i,k)
   if(w>peak){
    peak=w
    name=mesh.skeleton.bones[skinIndex.getComponent(i,k)].name
   }
  }
  if(/^(toe|foot)R/.test(name))sole.push(i)
 }
 assert.ok(sole.length>100)
 let pause=0,frames=0
 for(let i=0;i<500&&j.idx===idx;i++){
  const u=blank()
  if(!pause&&j.m.attach?.u>.377)pause=i
  if(i>=28){
   u.reach=i===28;u.grab=i<36
   u.up=pause&&i-pause<=35?0:pause&&i-pause<=50?-1:1
   u.move.copy(root.dir).multiplyScalar(u.up)
  }
  j.tick(tick,u);cast.update(j,j.time,tick,false)
  const b=j.m.attach?.perching
  if(!b||b.u<.225||b.u>.35)continue
  assert.equal(b.lead,'R')
  cast.hero.root.updateMatrixWorld(true)
  for(const id of sole){
   mesh.getVertexPosition(id,q).applyMatrix4(mesh.matrixWorld)
   const gap=closest(root.stem,q)
   assert.ok(gap>=0,'foot vertex '+id+' at tick '+i+' intersects by '+(-gap)+' mm')
  }
  frames++
 }
 assert.ok(frames>=8)
 assert.equal(j.idx,idx+1)
 assert.ok(j.m.ground&&j.m.p.distanceTo(root.landAt)<.023)
})

test('A braid pull-over keeps support and sounds each step when its sole lands',async()=>{
 const {cast}=await platform(land)
 const {hero}=cast,inspect=inspectBark(hero,closest)
 for(const root of [land.grips[0],land.grips[3],land.grips[7]]){
  const idx=land.route.find(w=>w.root===root).id,steps=[]
  const j=new Journey(land,(kind,p,data)=>{
   if(kind==='step'&&j.m.attach?.perching)steps.push({side:data.side,at:j.m.attach.perching.u})
  })
  j.init({idx,p:root.foot.toArray(),yaw:root.axis})
  let palm,sole,supported=0
  for(let i=0;i<1000&&j.idx===idx;i++){
   const input=blank()
   input.reach=i===28;input.grab=i>=28&&i<36
   input.jump=i>=34&&j.m.mode==='root'
   if(i>=28){input.up=1;input.move.copy(root.dir)}
   j.tick(tick,input)
   if(!(j.m.attach?.u>.74))continue
   cast.update(j,j.time,tick,false)
   const u=j.m.attach.perching?.u
   if(!(u>.39&&u<.879))continue
   const mark=idx+' at '+u.toFixed(3)
   const {result:g}=inspect(root.stem)
   assert.ok(Math.min(g.palmL??Infinity,g.soleR??Infinity,g.soleL??Infinity)<=8,mark+' unsupported')
   if(!steps.length){
    const p=hero.local('handL')
    if(palm)assert.ok(palm.distanceTo(p)<.001,mark+' sliding palm')
    palm=p
    assert.ok(g.palmL<=4,mark+' palm off the wood')
   }
   if(steps.at(-1)?.at===u)assert.ok((steps.at(-1).side<0?g.soleR:g.soleL)<=5,mark+' early footstep')
   if(steps.length===1&&u<.79){
    const toe=hero.local('footR',V(.009,-.073,.179))
    if(sole)assert.ok(sole.distanceTo(toe)<.001,mark+' sliding support foot')
    else sole=toe
   }
   assert.ok((g.legR??Infinity)>=0,mark+' knee in the lip')
   assert.ok(hero.local('handL').distanceTo(hero.local('shinL'))>.105,mark+' wrist crosses knee')
   supported++
  }
  assert.ok(supported>=30,idx+' inspected through the transfer')
  assert.deepEqual(steps.map(s=>s.side),[-1,1])
  assert.equal(j.idx,idx+1)
  assert.ok(j.m.ground&&j.m.p.distanceTo(root.landAt)<.023)
 }
})


test('A pending encounter lets the child climb a tree when the prompt offers it',()=>{
 const j=new Journey(land),tree=land.trunks.find(o=>flat(o.p,land.orchard[0].p)<.06)
 const p=tree.anchor(.031,tree.minY+.78).add(forward(.031,.28))
 p.y=land.ground(p.x,p.z,tree.minY+.71,.11)
 // Walk back to a known climbable trunk before entering the clearing.
 for(const idx of [24,39,63]){
  j.init({idx,p:p.toArray(),yaw:PI})
  assert.equal(j.trial.live,false)
  assert.equal(j.prompt?.text,'Climb the tree')
  j.tick(tick,{...blank(),reach:true,grab:true})
  assert.equal(j.m.mode,'tree')
  assert.equal(j.trial.live,false)
  assert.equal(j.idx,idx)
 }
})

test('A held reach survives the last part of the jump to the tree beside the waterfall',()=>{
 const w=land.route.find(r=>r.name==='Through the spray')
 const j=new Journey(land),m=j.m
 for(const hold of [true,false]){
  j.init({idx:w.id,p:w.p.toArray(),version:1,yaw:1.221})
  m.ground=false;m.grace=0
  m.p.set(200.858,4.867,-2.636)
  m.v.set(5.3,-7,1.75)
  const move=V(.939,0,.343)
  let ticks=0
  for(;ticks<35&&m.mode==='free';ticks++){
   const u=blank()
   u.move.copy(move);u.run=true;u.grab=hold||ticks<2;u.reach=ticks===0
   j.tick(tick,u)
  }
  assert.ok(ticks>15,'The hand must travel longer than the ordinary input buffer')
  assert.equal(m.mode==='tree',hold)
  assert.equal(m.palmHeld,false)
  if(hold)assert.equal(m.falls,0)
 }
})


test('All completed braids can be climbed again without collecting the next objective',()=>{
 for(const root of land.grips){
  const idx=root.mark+1
  const j=new Journey(land),m=j.m
  j.init({idx,p:root.foot.toArray(),yaw:root.axis})
  const picked=[...j.picked]
  let climbed=false
  for(let i=0;i<640;i++){
   const u=blank()
   u.reach=u.grab=i===0;u.up=1;u.jump=true
   j.tick(tick,u)
   if(m.mode==='root')climbed=true
   if(climbed&&m.ground)break
  }
  assert.ok(climbed&&m.ground&&m.p.distanceTo(root.landAt)<.023,'repeat climb '+root.id)
  assert.equal(j.idx,idx)
  assert.deepEqual([...j.picked],picked)
 }
})

test('Jumping away from the stump leaves the braid alone. A deliberate tap catches it again',()=>{
 const o=land.grips[0]
 for(const away of [false,true]){
  const j=new Journey(land)
  j.init({idx:5,p:o.foot.toArray(),yaw:o.axis})
  assert.equal(j.prompt?.text,'Catch the root')
  for(let i=0;i<50;i++){
   const u=blank()
   if(away)u.move.copy(o.dir).negate()
   u.tap=!i;u.jump=true
   j.tick(tick,u)
  }
  assert.equal(j.m.mode,away?'free':'root')
  assert.equal(j.m.jumps,away?1:0)
 }
})

// The fifth mango jump now ends in an interactive tail catch. The browser
// route in tools/excursions.mjs plays both exits from the hold.
