import {V,ramp,min} from '../math.js'
import {Conductor,lineAt} from './conductor.js'
import {breach,contact,finalBow} from './cues.js'
import {Playhouse} from './playhouse.js'
import {Burst} from './fragments.js'
import {Scrim} from './scrim.js'
import {Entrance,shot} from './entry.js'
import {greetingFeet} from './skyward.js'

export class Origin{
 constructor(game){
  this.game=game;this.active=false
  this.audio=new Conductor(game.sound)
 }
 async load(){
  const {film}=this.game
  this.audio.preload()
  this.house=await new Playhouse().load(film)
  this.veil=new Scrim(film,this.house)
  this.burst=new Burst(film,this.house)
 }
 warm(){
  const {film,cast}=this.game
  this.house.project(6,true)
  this.veil.draw(cast.hero,breach-.52,true,false)
  film.gl.setRenderTarget(film.sceneTarget)
  film.gl.render(this.veil.cloth,film.camera)
  this.burst.draw(breach+.14);film.gl.render(this.burst.group,film.camera);this.burst.hide()
  this.veil.hide()
  film.gl.setRenderTarget(null)
 }
 // Keep the decoded print for replay, but let the GPU reclaim the atlas
 // and both offscreen targets while the player is in the valley.
 releasePrint(){
  if(!this.house||this.released)return
  const {ink,texture}=this.house.stage
  ink.dispose()
  texture.dispose()
  this.veil.mask.dispose()
  this.released=true
 }
 begin(){
  const g=this.game
  if(this.released){
   const {ink}=this.house.stage
   ink.needsUpdate=true
   g.film.gl.initTexture(ink)
   this.released=false
  }
  this.active=true;this.time=0;this.cut=0;this.visibleUntil=3.76
  this.line=null
  g.sound.start('silence')
  this.audio.run(0,g.manual)
 }
 awake(){this.visibleUntil=this.time+2.318}
 pause(){if(this.active)this.audio.stop()}
 resume(){
  if(!this.active)return
  this.awake()
  if(!this.cut)this.audio.run(this.time,this.game.manual)
 }
 close(){
  if(!this.active)return
  this.audio.stop();this.active=false;this.line=null
  this.veil.hide();this.burst.hide()
  const g=this.game
  g.j.origin=null
  g.film.post.fade.value=1
  const w=this.house.loom
  w.cloth.removeFromParent()
  w.u.openScreen.value=1
  this.releasePrint()
 }
 skip(){
  if(!this.active||this.game.state!=='play'||this.time<.218||this.cut)return
  this.cut=.0001
  this.audio.stop()
 }
 finish(){
  const g=this.game
  this.close()
  g.pacing.reset()
  g.j.arrival=this.cut?null:greetingFeet
  g.camera.reset(true);g.camera.begin()
  g.input.release();g.ui.state('play');g.input.captureMouse()
  if(this.cut){
   // A skip may come in mid-flight. Re-establish the rest pose so no
   // spring, plant or finger is still trying to find the airborne body.
   g.resetCast()
   for(let i=0;i<8;i++)g.cast.update(g.j,g.elapsed,.053,true)
   g.returnFromStory=.218
   g.film.post.fade.value=0
  }
  g.sound.start(g.j.score)
 }
 step(dt,input){
  const g=this.game
  if(input.tap)this.skip()
  if(this.cut){
   this.cut+=dt;g.film.post.fade.value=ramp(.152,.007,this.cut)
   if(this.cut>=.152)this.finish()
   return
  }
  const last=this.time
  const t=this.time=this.audio.advance(dt)
  this.line=lineAt(t)
  if(last<breach&&t>=breach)g.input.vibrate(.34,99)
  if(last<contact&&t>=contact){
   const data={mat:'dirt',energy:1.04}
   g.input.vibrate(.51,139)
   g.valley.fx.leaves.touch('land',g.j.hero,data,g.j,g.elapsed)
   g.valley.fx.event('land',g.j.hero,data,g.elapsed)
  }
  if(t>=finalBow)this.finish()
 }
 draw(dt,render,force){
  const t=this.time
  const g=this.game,{film,j,cast,valley,camera}=g
  if(g.state==='play')g.ui.story()
  const {house,veil}=this,loom=house.loom
  const cover=ramp(2.376,3.185,t)
  const paper=cover>=1&&t<breach-2.42
  if(paper){
   veil.hide()
   loom.u.openScreen.value=1
   loom.cloth.material.transparent=false
   if(render)house.project(t,force)
   return
  }
  const a=shot(g,t)
  camera.lens(a.from,a.at,a.fov,a.iris,a.focus,a.roll)
  film.camera.updateMatrixWorld()
  j.origin=new Entrance(t,this.line)
  const opening=g.starting;g.starting=true
  cast.update(j,g.elapsed,min(.073,dt),true)
  g.starting=opening
  valley.fx.face=cast.hero.local('head',V(0,.15,.149))
  valley.fx.callPalm=null
  valley.update(j,dt,g.elapsed,true)
  const transit=cover>0&&cover<1
  const {post}=film,ao=post.occlusion.value,shafts=post.shafts.value
  if(transit&&render){
   const at=cast.butterfly.root.position.clone().project(film.camera)
   loom.u.centre.value.set(.5+.5*at.x,.5+.5*at.y)
   loom.u.openScreen.value=cover
   loom.cloth.material.transparent=true;loom.cloth.material.depthWrite=true
   post.iris.value*=ramp(.253,.031,cover)
   post.shafts.value=0;post.occlusion.value=0
   house.expose(t)
   film.scene.add(loom.cloth)
  }
  if(t>=breach-2.42&&t<breach+2.257){
   if(render)house.expose(min(breach,t))
   veil.draw(cast.hero,t,render,!g.options.motion)
  }else veil.hide()
  this.burst.draw(t,!g.options.motion)
  if(render)film.draw(g.elapsed,cast.hero.root.position,force)
  if(transit){
   loom.cloth.removeFromParent()
   post.occlusion.value=ao;post.shafts.value=shafts
   loom.cloth.material.transparent=false;loom.cloth.material.depthWrite=true
   loom.u.openScreen.value=1
  }
 }
}
