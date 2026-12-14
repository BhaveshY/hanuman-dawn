import {Stage} from './screenprint.js'
import {makeLoom} from './loom.js'
import {amongStars,earth} from './sky.js'
import {onTheWind} from './fruit.js'

export class Playhouse{
 async load(film){
  this.film=film
  this.stage=await new Stage().load()
  this.loom=makeLoom(this.stage)
  return this
 }
 shine(which,x,y,strength){
  this.loom.u[which].value.set(.5+(x-900)/this.stage.width,1-y/1012.5,strength)
 }
 light(night,rise,brightness=1,tremor=0){
  const u=this.loom.u
  u.nightfall.value=night
  u.sunrise.value=rise
  u.brilliance.value=brightness
  u.disturb.value=tremor
 }
 expose(t){
  const {stage:s,film,loom:{u}}=this
  const aspect=film.camera.aspect
  s.reset(aspect)
  u.storyTime.value=t;u.aspect.value=aspect
  u.star.value.set(0,0,0);u.other.value.set(0,0,0)
  u.lamp.value.set(.5,.611,.44)
  this.light(.756,0)
  s.box(s.edge-20,-20,s.width+40,1052,0xffffef)
  if(t<11.517)amongStars(this,s,t)
  else if(t<25.677)earth(this,s,t)
  else onTheWind(this,s,t)
  s.render(film)
 }
 project(t,force=false){
  this.expose(t)
  this.film.print(this.loom.cloth,t,force)
 }
 release(){
  this.stage?.release()
  this.loom?.drop()
 }
}
