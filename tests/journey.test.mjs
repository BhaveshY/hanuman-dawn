import test from 'node:test'
import assert from 'node:assert/strict'
import {V,PI,flat} from '../src/math.js'
import {Journey} from '../src/play/journey.js'
import {chapter} from '../src/play/story.js'
import {blank} from '../src/play/motor.js'
import {routeCamera} from '../tools/route-camera.mjs'
import {observe} from '../tools/observer.mjs'
import {unpack} from '../src/play/saves.js'
import {anchors} from '../tools/resume.mjs'

const dt=1/60
function passage(j,n,input=blank){
 for(let f=0;f<n;f++)j.tick(dt,input(f))
}
function arrival(j,idx,p,extra={}){
 j.init({p:p.toArray(),idx,version:1,total:19,yaw:0,stars:[],...extra})
}
test('A complete run visits each act and returns the basket and fawn',()=>{
 const seen=new Set(),gestures=new Set(),carried=new Set()
 let prior
 const result=routeCamera({delay:6,wait:235,sample(j,c,i){
  seen.add(j.current.act)
  if(j.animation?.item)gestures.add(j.animation.item.kind)
  if(j.carry)carried.add(j.carry)
  if(i%30===0)assert.ok(j.hero.toArray().every(Number.isFinite))
  if(j.mode==='leap'&&!prior)prior=j.current.kind
 }})
 assert.equal(result.done,true)
 assert.equal(result.state.misses,0)
 assert.deepEqual([...seen],[0,1,2])
 for(const name of ['fruit','tag','greet','give','pickUp','release'])assert.ok(gestures.has(name),name)
 assert.deepEqual([...carried],['basket','fawn'])
 assert.equal(result.state.picked,chapter().mangoes.length)
 assert.equal(result.state.gathered,chapter().figs.length)
 assert.equal(result.state.grabs,chapter().swings.length)
 assert.equal(prior,'leap')
})
test('Marker and prompt controls can complete all acts without map coordinates',()=>{
 for(const reaction of [10,14,18,23]){
  const r=observe({reaction})
  assert.ok(r.done,'At tick interval '+reaction+' the reader stalled at '+r.state.name)
 }
})
test('Continuing after an early tag keeps the next runner in reach and the chase on the bank',()=>{
 const land=chapter(),handovers=[]
 const race=routeCamera({land,wait:235,delay:6,until:16,sample(j){
  if(j.current.kind!=='tag'||j.lane!==handovers.length+1)return
  handovers.push({save:JSON.parse(JSON.stringify(j.lastCheckpoint)),runner:j.goal.clone()})
 }})
 assert.ok(race.done&&handovers.length===2)
 const j=new Journey(land)
 for(const {save,runner} of handovers){
  j.init(unpack(save,land))
  assert.ok(j.goal.distanceTo(runner)<.06,'The runner moved away from the handoff')
  const legacy={...save}
  delete legacy.relay
  j.init(unpack(legacy,land))
  assert.ok(j.goal.distanceTo(runner)<.57,'The old save put the runner past the bend')
  for(const entry of [save,legacy])for(const wait of [0,78,360]){
   const chase=routeCamera({land,wait,delay:15,save:unpack(entry,land),until:save.idx+1})
   assert.ok(chase.done,land.route[save.idx].name+' after '+wait+' ticks')
   assert.equal(chase.state.misses,0,'The route cut across the pond')
  }
 }
})
test('Every actual saved location has physical support on a fresh load',()=>{
 const l=chapter(),{route,saves,missing}=anchors({land:l})
 assert.equal(route.done,true)
 assert.deepEqual(missing,[])
 // The moving wind lesson and rescue update progress without
 // changing the objective. Distinct states must both reload.
 assert.deepEqual([...new Set(saves.map(s=>s.idx))].filter(i=>l.checkpoints.includes(i)),l.checkpoints)
 assert.deepEqual([...new Set(saves.map(s=>s.peace))],[0,1,3,7])
 assert.deepEqual([...new Set(saves.filter(s=>s.idx===22).map(s=>s.listen))],[true,false])
 assert.deepEqual([...new Set(saves.filter(s=>s.idx===111).map(s=>s.pilu))],[false,true])
 for(const raw of saves){
  const save=unpack(JSON.parse(JSON.stringify(raw)),l),j=new Journey(l)
  assert.ok(save)
  j.init(save)
  const w=j.current
  assert.equal(j.idx,save.idx)
  assert.equal(j.arts.seen,save.peace)
  assert.equal(!!j.listening,save.listen)
  assert.equal(j.canopy.saved,save.pilu)
  j.init(j.lastCheckpoint)
  assert.equal(!!j.listening,save.listen,'Restoring twice changed the wind lesson')
  assert.equal(j.canopy.saved,save.pilu,'Restoring twice changed Pilu’s rescue')
  assert.equal(j.arts.seen,save.peace,'Restoring twice changed the cleared encounters')
  assert.ok(flat(j.hero,V(...save.p))<.001,w.name)
  if(save.room!=null)assert.equal(j.m.foot.room?.id,save.room,w.name)
  if(w.part==='safe')assert.equal(j.carry,'fawn')
  if(w.part==='return')assert.equal(j.carry,'basket')
  if(l.route[save.idx-1]?.fruit?.golden)assert.ok(j.m.airStep,'Missing wind on the orchard fork')
  passage(j,278)
  assert.equal(j.m.falls,0,w.name)
  assert.ok(j.m.ground,w.name)
 }
})
test('A moving stone can rise more than an ankle height between save and landing',()=>{
 const l=chapter(),j=new Journey(l)
 const rock=l.moving.find(o=>o.amp>=.5)
 const stage=l.route.find(w=>w.p===rock.p)
 assert.ok(stage)
 arrival(j,stage.id,rock.p)
 const lowTime=(PI*1.5-rock.phase+PI*10)*rock.period/(2*PI)
 for(const shift of [0,.28,.52,.78]){
  j.time=lowTime+rock.period*shift;l.advance(j.time,0)
  const place=rock.p.clone().add(V(rock.rx*.89,rock.dy,0))
  j.m.reset(place,0,rock)
  j.m.returnHere()
  assert.equal(j.m.safety,rock)
  assert.ok(l.edge(rock,j.m.safe.x,j.m.safe.z)<-.24)
  j.m.p.add(V(1.6,-1.69,1.39));j.m.tether('water')
  const count=j.m.falls
  for(let n=0;n<234;n++){
   l.advance(j.time+=dt,dt)
   j.m.step(dt,blank(),stage)
  }
  assert.equal(j.m.falls,count)
  assert.ok(j.m.ground)
  assert.equal(j.m.foot.room,rock)
  assert.ok(Math.abs(j.hero.y-l.platform(rock,j.hero.x,j.hero.z))<.0005)
 }
})
test('A high swing gives an approach jump before the catch prompt',()=>{
 const l=chapter(),j=new Journey(l),w=l.route.find(w=>w.kind==='swing')
 arrival(j,w.id,V(171.58,3.21,-15.4))
 assert.equal(j.prompt?.key,'jump')
 arrival(j,w.id,w.p)
 assert.equal(j.prompt?.key,'grab')
 j.tick(dt,{...blank(),reach:true,grab:true})
 assert.equal(j.m.mode,'swing')
})
test('The pickup cue is actionable and the fawn stays with the child until release',()=>{
 const land=chapter(),j=new Journey(land),w=land.route.find(w=>w.kind==='pickUp')
 arrival(j,w.id,land.fawn.clone().add(V(0,0,-1.75)))
 assert.notEqual(j.prompt?.text,'Lift the fawn')
 arrival(j,w.id,land.fawn.clone().add(V(0,0,-.96)))
 assert.equal(j.prompt?.text,'Lift the fawn')
 j.tick(dt,{...blank(),reach:true,grab:true})
 passage(j,138)
 assert.equal(j.carry,'fawn')
 assert.equal(j.current.part,'safe')
 const saved=JSON.parse(JSON.stringify(j.lastCheckpoint))
 j.init(saved)
 assert.equal(j.carry,'fawn')
})
test('Returning to the first sunrise ledge brings back the voices before the leap',()=>{
 const l=chapter(),j=new Journey(l)
 const head=l.route.find(w=>w.part==='sunrise')
 arrival(j,head.id,l.east[0])
 assert.deepEqual(j.dialogue.queue.map(q=>q.id),['gold','echo'])
 // The final tip alone is not the entrance and must never replay it.
 arrival(j,l.route.at(-1).id,l.tip)
 assert.deepEqual(j.dialogue.queue,[])
})

test('Dawn does not reverse and the final leap is always the player’s choice',()=>{
 const l=chapter(),j=new Journey(l),final=l.route.at(-1)
 arrival(j,final.id,l.tip)
 const dawn=j.dawn
 j.m.p.copy(l.east.at(-3));j.world(.1)
 assert.ok(j.dawn>=dawn)
 arrival(j,final.id,l.tip)
 passage(j,1200)
 assert.equal(j.mode,'play')
 assert.equal(j.prompt?.text,'Leap for the golden fruit')
 j.tick(dt,{...blank(),jump:true,tap:true})
 assert.equal(j.mode,'leap')
 passage(j,465)
 assert.equal(j.mode,'end')
 assert.ok(j.hero.x>l.tip.x+90)
})


test('resume validates rest coordinates, item IDs, numbers and optional previous fields',()=>{
 const l=chapter()
 const rest={version:1,idx:8,p:l.route[8].p.toArray()}
 const item=unpack({...rest,stars:[2,2,null,'1',44,5],friends:31,windSeed:712,yaw:null,keepsake:7,peace:3},l)
 assert.deepEqual(item.stars,[2,5]);assert.equal(item.keepsake,null)
 assert.equal(item.friends,3);assert.equal(item.peace,3)
 assert(Number.isFinite(item.yaw))
 assert.equal(unpack({...rest,p:['0',1,2]},l),null)
 assert.equal(unpack({...rest,p:[0,null,0]},l),null)
 assert.equal(unpack({...rest,p:[1e5,9,10]},l),null)
 assert.equal(unpack({...rest,idx:4500},l),null)
 assert.deepEqual(unpack({...rest,stars:{}},l).stars,[])
 const j=new Journey(l)
 j.init(unpack(rest,l))
 for(let i=0;i<80;i++)j.tick(1/60,blank())
 assert(j.hero.toArray().every(Number.isFinite))
})


test('The hiding place still answers after collecting the fig',()=>{
 const l=chapter()
 for(const [n,at] of [99,109].entries()){
  const j=new Journey(l)
  const spot=l.hideouts[n],p=spot.p.clone()
  p.lerp(l.route[at-1].p,.11)
  arrival(j,at,p)
  passage(j,24)
  assert.ok(j.canopy.hiding.close,'Child is waiting inside the leaves')
  assert.equal(j.prompt?.text,'Rustle the leaves')
  const foot=j.lastCheckpoint.p
  j.tick(dt,{...blank(),call:true})
  const save=j.lastCheckpoint
  assert.ok(save.friends&spot.mask)
  assert.deepEqual(save.p,foot)
  j.init(save)
  assert.equal(j.canopy.hiding.spots[n].found,true)
  assert.notEqual(j.prompt?.text,'Rustle the leaves')
 }
})

test('The guide holds on the far bank until both the last stone and its rim are behind him',()=>{
 const l=chapter(),j=new Journey(l)
 const bank=l.route.find(w=>w.name==='The far bank'),stone=l.route[bank.id-1]
 const from=stone.p.clone().add(V(.081,0,.104))
 // Both approaching fresh and returning from a checkpoint could turn
 // him upstream early. A second check ran immediately after a jump.
 for(const idx of [stone.id,bank.id]){
  arrival(j,idx,from,{yaw:.413})
  passage(j,24)
  assert.equal(j.idx,bank.id)
  assert.equal(j.trial,null)
  assert.ok(j.m.foot.room)
  assert.ok(j.guide.distanceTo(bank.p)<.001)
  for(let f=0;f<80&&j.idx===bank.id;f++)j.tick(dt,{...blank(),move:V(.36,0,.933)})
  assert.equal(j.idx,bank.id+1)
  assert.equal(j.m.foot.room,null)
  assert.ok(j.m.ground&&j.m.falls===0)
 }
})
test('Stepping down to a walkable bank is safe. Water and inaccessible ledges still return the child',()=>{
 const l=chapter(),j=new Journey(l)
 const bank=l.route.find(w=>w.name==='The far bank'),rock=l.route[bank.id-1]
 // Camera and foot positions from the failing river take. The winged
 // creature is uphill but there is a continuous walkable line to it.
 const aim=V(105.45861,.331146,19.8327),target=l.route[bank.id+1]
 function descend(x,z,destination){
  arrival(j,target.id,rock.p)
  const m=j.m
  m.secure=true
  m.p.set(x,l.ground(x,z)+.023,z);m.ground=false;m.v.y=-1.98
  for(let i=0;i<8;i++)m.step(dt,blank(),target,'',destination)
  return m
 }
 const free=descend(98.32,13.43,aim)
 assert.ok(free.ground&&free.mode==='free')
 assert.equal(free.falls,0)
 assert.ok(flat(free.safe,free.p)<.001)
 const ledge=descend(98.32,13.43,aim.clone().add(V(0,4,0)))
 assert.equal(ledge.mode,'back')
 assert.equal(ledge.attach.reason,'branch')
 const deep=descend(98,6,aim)
 assert.equal(deep.mode,'back')
 assert.equal(deep.attach.reason,'water')
})


test('The following camera can guide a slow turn onto the bank before the encounter wakes',()=>{
 const land=chapter(),idx=land.route.find(r=>r.name==='The far bank').id
 // Last stone, two headings. The earlier battle framing held the leaf
 // off centre and made a player following it circle below the alarm.
 for(const [reaction,x,z,yaw,windSeed] of [
  [21,95.84468492762186,13.627163549205289,.020000000000000018,240978209],
  [23,95.82167572517415,13.83081883903593,-.19199999999999995,399375629]
 ]){
  const save={idx,version:1,total:121,p:[x,-.31,z],yaw,windSeed,peace:1,stars:[]}
  const {state}=observe({reaction,land,save,seconds:22,until:j=>j.trial?.live})
  assert.equal(state.misses,0)
  assert.equal(state.trial?.live,true)
 }
})
