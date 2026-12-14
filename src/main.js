import {Pacing} from './play/pacing.js'
import {Origin} from './prologue/origin.js'
import {resetPerformance} from './cast/stand.js'
import {Film} from './film/lens.js'
import {skinBounds} from './film/skin-bounds.js'
import {Sound} from './film/sound.js'
import {V,PI,clamp,min,max,ramp} from './math.js'
import {Ensemble} from './cast/ensemble.js'
import {Valley} from './world/set-up.js'
import {PlayerInput} from './play/input.js'
import {ChaseCamera} from './play/view.js'
import {blank} from './play/motor.js'
import {dampness} from './play/moisture.js'
import {Journey} from './play/journey.js'
import {chapter} from './play/story.js'
import {record,load} from './play/saves.js'
import {Screen,loading,settings,fail} from './screen.js'

class Dawn {
 constructor(){
  this.options=settings()
  const canvas=document.querySelector('#world')
  const edgeTest=typeof STUDIO==='undefined'||STUDIO?Number(new URLSearchParams(location.search).get('samples')??2):2
  this.film=new Film(canvas,edgeTest)
  this.sound=new Sound(this.options)
  this.state='loading';this.elapsed=0;this.last=null;this.steps=0
  this.pacing=new Pacing(this.film.gl.getContext())
  this.film.sample=this.pacing.gpu
  this.land=chapter()
  this.starting=true
  this.send=(...v)=>this.event(...v)
  this.j=new Journey(this.land,this.send)
  this.j.voiceTime=id=>this.manual?null:this.sound.voiceTime(id)
  this.save=load(this.land)
  this.camera=new ChaseCamera(this.film,this.j,this.options)
  this.input=new PlayerInput(canvas)
  this.ui=new Screen(this)
  this.valley=new Valley(this.film,this.land)
  this.origin=new Origin(this)
  this.showOrigin=true
  if(typeof STUDIO==='undefined'||STUDIO){
   const q=new URLSearchParams(location.search)
   this.showOrigin=!q.has('studio')||q.get('origin')==='1'
  }
  this.manual=false
  this.changeSize=()=>{
   if(this.check)return
   const width=innerWidth,height=innerHeight
   this.input.setViewport(width,height)
   this.film.setSize(width,height,this.options.resolution)
   if(this.state==='play')this.pacing.reset()
   if(this.state==='pause'||this.state==='end')this.draw(0,blank(),true)
  }
  this.changeSize()
  addEventListener('resize',this.changeSize)
  document.addEventListener('visibilitychange',()=>{
   if(document.hidden){
    this.input.loseFocus()
    this.pacing.reset()
   }
   this.last=null
  })
  canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();this.pause();fail(Error('The graphics context was lost. Your last resting place is saved.'))})
 }
 async load(){
  const start=performance.now()
  this.sound.prepare()
  const tale=this.showOrigin?this.origin.load():null
  const [,models]=await Promise.all([this.valley.build(loading),Ensemble.prepare()])
  // Start linking the landscape programs before the cast is fitted.
  const gl=this.film.gl
  gl.setRenderTarget(this.film.sceneTarget)
  gl.compile(this.film.scene,this.film.camera)
  gl.setRenderTarget(null)
  this.ui.map.prepare(this.land)
  loading(.861)
  this.valley.strike=(p,volume,rate)=>this.sound.play('brass',p,volume,rate)
  this.cast=await new Ensemble(this.valley,this.send).load(models)
  this.film.bind(this.cast)
  this.valley.fx.charms.cast=this.cast
  if(this.sound.voiceReady&&!this.sound.english){
   await Promise.race([this.sound.voiceReady,new Promise(done=>setTimeout(done,1300))])
  }
  loading(.91)
  // Compile off-screen costumes, birds and distant terrain before the opening.
  // This is the same linear render target as the live colour pass.
  gl.setRenderTarget(this.film.sceneTarget)
  await gl.compileAsync(this.film.scene,this.film.camera)
  gl.setRenderTarget(null)
  loading(.964)
  // Metal can still make a pipeline on the first *draw* even after linking.
  // Show the actual exchange behind the loader, before real-time play starts.
  for(const a of [this.cast.life.doe,this.cast.life.fawn,...this.cast.life.cranes.slice(0,1),this.cast.life.fish[0],this.cast.life.turtles[0],this.cast.life.frogs[0],this.cast.life.bats[0]]){
   for(const mesh of a.mesh){
    const map=mesh.material.uniforms.fur?.value
    if(map)gl.initTexture(map)
   }
  }
  for(const image of Object.values(this.valley.textures))gl.initTexture(image)
  this.camera.begin()
  this.j.intro=2.98
  this.draw(.016,blank(),false)
  this.valley.fx.rain.visible=true
  // Compile the surface displacement and spray paths offscreen.
  this.valley.wading.splash(V(69,-2.36,-11),0,1.24)
  this.valley.wading.sheets.push(.111);this.valley.wading.drops.push(.111)
  this.film.draw(0,this.j.hero,true)
  this.valley.resetBells()
  this.valley.wading.reset()
  this.j.intro=1.81
  this.draw(.016,blank(),true)
  // The lens can turn early if the player moves during the first line.
  // Warm the other side of the court too, including the well and gate.
  this.j.intro=3.12;this.j.leaving=1.052
  this.draw(.016,blank(),true)
  this.j.intro=8.27;this.j.leaving=2.02
  this.draw(.016,blank(),true)
  this.j.leaving=0
  if(tale){await tale;this.origin.warm()}
  this.camera.reset(true)
  this.j.intro=0
  this.state='title'
  for(let i=0;i<9;i++)this.cast.update(this.j,this.elapsed,.06,true)
  this.starting=false
  this.draw(.016,blank(),true)
  // Force the screen-space river and opaque props through one actual draw.
  // Three's precompiler can leave sampler uploads until a mesh is first seen.
  this.valley.fx.charms.warmup(this.j.hero,this.elapsed)
  this.valley.warmSurfaces()
  this.valley.warmRiver()
  this.film.warmActor(this.cast.father.root)
  this.valley.cloudbank.draw(this.film.sceneTarget,true)
  this.film.fitCast=skinBounds(this.film.scene)
  gl.setRenderTarget(null)
  loading(1)
  await new Promise(resolve=>requestAnimationFrame(resolve))
  this.draw(.016,blank(),true)
  this.ui.state('title')
  this.start=performance.now()-start
  if(typeof STUDIO==='undefined'||STUDIO){
   if(new URLSearchParams(location.search).has('studio')){
    const {attach}=await import('./studio-tools.js')
    attach(this)
   }
  }
  document.body.dataset.ready='true'
  if(!this.manual)requestAnimationFrame(this.frame)
 }
 frame=now=>{
  if(this.manual)return
  const gap=this.last===null?16.67:now-this.last
  this.last=now
  if(!document.hidden){
   const dt=min(.0833,max(.001,gap*.001))
   const playing=this.state==='play'
   const before=playing||((typeof STUDIO==='undefined'||STUDIO)&&this.prove)?performance.now():0
   this.submitAt=null
   if(playing)this.pacing.gpu.begin(now,gap)
   if(this.check)this.check.frame(now)
   else this.step(dt,true)
   if(playing&&this.state==='play'){
    const end=performance.now()
    this.pacing.add(now,end-before,this.submitAt===null?null:this.submitAt-before,this.input.active==='touch'&&this.input.touch.size>0)
   }
   if((typeof STUDIO==='undefined'||STUDIO)&&this.prove){
    const info=this.film.gl.info.render
    this.history.push([+now.toFixed(2),+gap.toFixed(3),+(performance.now()-before).toFixed(3),this.j.idx,this.state,this.film.presentations,info.calls,info.triangles])
    if(this.history.length>125000)this.history.splice(0,12000)
   }
  }
  requestAnimationFrame(this.frame)
 }
 event(key,p,data={}){
  if(this.starting)return
  const s=this.sound
  if(key==='save'){this.ui.book.include(data.stars);this.save=data;record(data);return}
  if(key==='music'){s.switch(data.name);return}
  if(key==='invoke'){s.invoke(p);return}
  if(key==='speak'){
   if(this.manual)data.onEnd=null
   s.speak(data,p,data.offset||0);return
  }
  if(key==='finish'){
   s.coda();this.codaAge=0;this.codaLast=0;this.state='end';this.input.playing=false;this.input.release();this.ui.state('end')
   return
  }
  const film=(data.mat==='stone'&&p&&(key==='step'||key==='land'||key==='alight'))?
   dampness(this.land.surface(p.x,p.z,p.y+.225),this.land.weather):0
  if(key==='spirit'){
   s.clearing?.play(p,data)
   const {effect:k,energy:e}=data
   if(k==='thunder'||k==='tumble'||k==='parry'||k==='turn'){
    const near=clamp(1-p.distanceTo(this.j.hero)*.093,.16,1)
    const power=e*near*(k==='turn'?(data.special?.816:data.heavy?.59:.378):k==='parry'?.628:k==='tumble'?.893:1.04)
    this.camera.impulse(power);this.input.vibrate(.493*power,data.special?161:k==='thunder'?121:data.heavy?89:57)
   }
  }else if(key==='step'||key==='grip'){
   s.contact(data.mat||'bark',p,data.side,data.energy??.71,key==='grip',data.spirit?1+(this.j.trial?.kind??0):0,film)
   if(data.mat==='water')this.valley.river.splash(p,this.elapsed,data.energy)
  }else if(key==='land'||key==='alight'||key==='top'){
   s.contact(data.mat||'bark',p,-1,data.energy??.84,false,0,film)
   s.event('land',p,data.energy??1)
   this.camera.impulse(.68*(data.energy??1));this.input.vibrate(.173)
  }else if(key==='mark'){
   if(data.current.part==='dusk')s.warm('threshold')
   if(data.current.part==='skywalk'){s.warm('crown');s.warm('sky')}
   if(data.current.id===9)s.warm('thieves')
   if(data.current.id===this.land.parting.id)s.warm('grasp')
   if([22,37,61].includes(data.current.id))s.clearing?.warm([22,37,61].indexOf(data.current.id))
  }else if(key==='loose'||key==='returnVine'){
   s.event('unwind',p,.5+.48*data.power)
   if(data.spring){this.input.vibrate(.1+.19*data.power,82);this.camera.impulse(.17*data.power)}
  }else{
   if(key==='airStep'){this.camera.impulse(.17);this.input.vibrate(.24,96)}
   if(key==='plip'){
    this.valley.river.splash(p,this.elapsed,data.energy||.27)
    if(data.energy>.31)this.valley.wading.splash(p,this.elapsed,.296*data.energy)
   }
   if(key==='splash'){
    this.valley.river.splash(p,this.elapsed,data.energy)
    this.cast.life.pool.splashed(p,this.elapsed,data.energy||.55)
    this.valley.wading.splash(p,this.elapsed,data.reason?1.54:.632)
   }
   if(key==='jump'&&data.mat==='water'){
    this.valley.river.splash(p,this.elapsed,1.111)
    s.event('splash',p,.716)
   }else if(key==='jump'&&data.mat==='stone'){
    s.contact('stone',p,1,.514)
    s.event('jump',p,.51)
   }else s.event(key,p,data.energy??1)
   if(['pick','catch','leap','friends','basket','secret'].includes(key))this.input.vibrate(key==='leap'?.68:.27,key==='leap'?330:117)
  }
  const rustle=this.valley.fx?.leaves.touch(key,p,data,this.j,this.elapsed)
  if(rustle)s.event('leaf',p,rustle)
  this.valley.fx?.event?.(key,p,data,this.elapsed)
 }
 title(){
  this.origin.close()
  this.starting=true;this.state='title'
  this.j.init();this.resetCast();this.camera.reset(true);this.sound.switch('silence');this.sound.pause(true)
  this.input.release();this.input.playing=false
  this.ui.state('title')
  this.film.post.fade.value=1;this.starting=false;this.last=null
 }
 resetCast(){
  const {life,props}=this.cast
  resetPerformance(this.cast)
  life.doeTime=null;life.load=null;life.grips=null;life.fawn.stand=null;life.doe.stand=null
  life.pool.reset()
  life.croak.reset()
  life.roost.reset()
  for(const bird of life.cranes)bird.began=null
  for(const animal of [...life.peacocks,...life.graze])animal.visitor=null
  for(const rope of this.valley.hanging){
   rope.theta=rope.omega=0;rope.held=null
  }
  props.basket.reset();props.harvest.reset()
  this.valley.resetBells()
  this.valley.wading.reset()
  this.valley.fx.drift.awake=false
  this.valley.fx.leaves.reset()
  this.valley.fx.charms.reset()
  this.valley.fx.smalls.length=0
 }
 play(save=null){
  this.pacing.reset()
  this.origin.close()
  this.starting=true
  this.j.seed=crypto.getRandomValues(new Uint32Array(1))[0]
  this.j.init(save)
  this.resetCast()
  if(save?.idx>0){
   this.camera.reset(false)
   if(this.j.part==='sunrise')this.j.timePart=.01
  }else{
   this.camera.reset(true);this.camera.begin()
   this.save=null;record(null)
  }
  this.state='play';this.last=null
  if(this.showOrigin&&!save)this.origin.begin()
  else{
   this.origin.releasePrint()
   this.sound.start(this.j.score)
  }
  this.ui.state('play')
  this.input.release();this.input.playing=true
  this.input.captureMouse()
  this.starting=false;this.film.post.fade.value=1
 }
 replay(){
  const row=this.land.route.find(w=>w.part==='sunrise')
  this.play({idx:row.id,p:this.land.east[0].toArray(),yaw:PI*.5,total:this.j.total,stars:[...this.j.stars],version:1})
 }
 pause(){
  if(this.state!=='play')return
  this.pacing.gpu?.cancel()
  this.input.suspend(this.j.arts)
  this.origin.pause()
  this.state='pause';this.sound.pause(true);this.ui.state('pause')
 }
 resume(){
  if(this.state!=='pause')return
  this.input.resume();this.last=null;this.pacing.reset()
  if(this.j.m.mode==='swing'&&!this.j.m.attach.released)this.input.recoverGrip()
  this.state='play';this.sound.pause(false);this.origin.resume();this.j.dialogue.resume();this.ui.state('play')
  this.input.captureMouse()
 }
 step(dt,render=true){
  let u=this.input.poll(this.camera.heading,dt)
  if(this.state==='pause')return
  if(this.state==='end'){
   // The final chord continues to ring. Let the light and wind settle
   // over the last image, then put the GPU to rest.
   this.codaAge+=dt
   const gap=this.codaAge-this.codaLast
   if(this.codaAge<19&&gap>=.046&&this.options.motion){
    this.codaLast=this.codaAge
    const delta=gap*.63*ramp(18,9,this.codaAge)
    this.elapsed+=delta
    if(delta>0)this.draw(delta,blank(),render,false)
   }
   return
  }
  this.elapsed+=dt
  if(this.state==='play'){
   this.steps++
   if(this.origin.active){
    this.origin.step(dt,u)
    this.draw(dt,u,render,false)
    return
   }
   // Poll even during a shot so mouse deltas and taps cannot accumulate.
   // Keep the simulation and spoken exchange on their ordinary clocks.
   if(this.j.directing)u=blank()
   const n=Math.max(1,Math.ceil(dt*54))
   for(let i=0;i<n;i++){
    const input={...u,move:u.move.clone(),tap:i===0&&u.tap,reach:i===0&&u.reach,call:i===0&&u.call,strike:i===0&&u.strike}
    this.j.tick(dt/n,input)
   }
  }
  this.draw(dt,this.j.directing?blank():u,render||this.state==='end',false)
 }
 draw(dt,u=blank(),render=true,force=false){
  if(this.origin.active){this.origin.draw(dt,render,force);return}
  if(this.returnFromStory){
   this.returnFromStory=max(0,this.returnFromStory-dt)
   this.film.post.fade.value=ramp(.218,0,this.returnFromStory)
  }
  const {film,j,valley,cast,camera,sound}=this
  const title=this.state==='title'
  camera.update(dt,u,this.elapsed)
  film.camera.updateMatrixWorld()
  cast.update(j,this.elapsed,dt,title)
  valley.fx.face=cast.hero.local('head',V(0,.15,.149))
  valley.fx.callPalm=cast.hero.salute>.017?cast.hero.local('middle1R'):null
  valley.wading.step(j,cast.hero,this.elapsed,dt)
  valley.update(j,dt,this.elapsed,title)
  if(this.state==='play'){
   sound.update(j.hero,film.camera,j.ambiance())
   this.ui.update()
  }
  if(render){
   if(!this.manual&&this.state==='play')this.submitAt=performance.now()
   film.draw(this.elapsed,j.hero,force)
  }
 }
}
try{
 const game=new Dawn()
 game.load().catch(err=>{console.error(err);fail(err)})
}catch(err){console.error(err);fail(err)}
