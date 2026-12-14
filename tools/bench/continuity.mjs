// Install only in a deterministic keyboard run. Sample the live game
// after every tick, including ticks between screenshots. Keep sound events
// in game time. Browser audio hardware has a separate wall clock.
export function beginContinuity(seed){
 const g=window.game??window.sampler,c=g.cast,j=g.j
 const take=window.continuity={seed,ticks:[],events:[]}
 // A new game intentionally varies the three encounter locations.
 // Hold that one input constant on both sides. No save or warp.
 const init=j.init
 j.init=function(){
  this.seed=seed
  return init.apply(this,arguments)
 }
 // The mix uses a real audio clock. Keep sound requests separate from
 // what the duplicate-sound gate accepts during faster-than-live runs.
 const play=g.sound.play
 take.audio=[]
 g.sound.play=function(key,pos,level=1,rate=1,after=0,pan=0){
  const before=this.shots,lost=this.lost,time=this.now
  const result=play.apply(this,arguments)
  const played=this.shots>before,repeat=this.lost>lost
  const live=!!this.effects&&this.enabled&&!this.paused
  take.audio.push([take.ticks.length,key,played?'play':repeat?'repeat':'quiet',
   time,live,level,rate,after,pan,pos?[pos.x,pos.y,pos.z]:null,this.centre.toArray(),this.right.toArray()])
  return result
 }
 const step=g.step,event=g.event
 const scalar=new Float64Array(1),bits=new Uint32Array(scalar.buffer)
 let h
 function add(n){
  if(!Number.isFinite(n))throw Error('Non-finite movement sample')
  scalar[0]=n
  h=Math.imul(Math.imul(h^bits[0],16777619)^bits[1],16777619)
 }
 function vector(p){add(p.x);add(p.y);add(p.z)}
 function pose(o){
  vector(o.position);vector(o.quaternion);add(o.quaternion.w);vector(o.scale)
 }
 const subjects={
  Hanuman:c.hero.root,Anjana:c.ma.root,Kesari:c.father.root,
  ...Object.fromEntries(c.troop.map((p,i)=>['friend '+(i+1),p.root])),
  ...Object.fromEntries(c.forest.all.map((p,i)=>['forest '+(i+1),p.root])),
  fawn:c.life.fawn.root,doe:c.life.doe.root,basket:c.props.basket.model,gada:c.marut.model
 }
 const poses=Object.values(subjects).map(root=>{
  const list=[root]
  root.traverse(o=>{if(o.isBone)list.push(o)})
  return list
 })
 take.channels=['motor','lens',...Object.keys(subjects),'expression']
 take.transforms=poses.map(s=>s.length)
 if(take.transforms[0]<50)throw Error('Hero bones missing')
 g.event=function(key,p,data={}){
  take.events.push([take.ticks.length,key,data.name,data.effect,data.mat,data.side,data.id,data.rate,data.energy,p?.x,p?.y,p?.z])
  return event.apply(this,arguments)
 }
 g.step=function(){
  const moving=g.state==='play'
  const value=step.apply(this,arguments)
  if(!moving)return value
  if(j.windSeed!==seed)throw Error('Different encounter seed')
  const row=[]
  h=2166136261
  add(j.idx);add(j.time);vector(j.m.p);vector(j.m.v);add(j.m.yaw);add(j.m.falls)
  row.push(h>>>0)
  h=2166136261
  pose(g.film.camera);add(g.film.camera.fov)
  row.push(h>>>0)
  for(const list of poses){
   h=2166136261
   add(Number(list[0].visible))
   if(list[0].visible)for(const obj of list)pose(obj)
   row.push(h>>>0)
  }
  h=2166136261
  for(const m of c.hero.fidelity.list)if(m.morphTargetInfluences)for(const w of m.morphTargetInfluences)add(w)
  row.push(h>>>0)
  take.ticks.push(row)
  return value
 }
}
