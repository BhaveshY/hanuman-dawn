import {V} from '../math.js'
import {feedStream} from '../play/current.js'
import {relight} from '../film/radiance.js'
import {growBoughs} from '../play/bark.js'
import {SetBuilder,breakFrame} from './set.js'
import {offerings,localLights} from './offerings.js'
import {smoke} from './puja.js'
import {stoneRoom} from './masonry.js'
import {temple,toll,clearChimes} from './temple.js'
import {Air} from './air.js'
import {Weather} from './weather.js'
import {Cloudbank} from './cloudbank.js'
import {stoneCoats,groundMesh,platforms,bluffs,riverBanks,range} from './earth.js'
import {leaves} from './leaf.js'
import {braids} from './creepers.js'
import {pliant} from './pliant.js'
import {hidingLeaves} from './peek.js'
import {amra} from './amra.js'
import {woodCoats,limbs,mangoBoughs,orchardElbows,swings,growArms,swingPose} from './wood.js'
import {banyan} from './banyan.js'
import {spreadRoots} from './buttress.js'
import {forest} from './forest.js'
import {crownTips} from './leaf-tips.js'
import {meadow} from './field.js'
import {makePaint,village} from './house.js'
import {Wading} from './wading.js'
import {Water,falls} from './river.js'
import {pondGarden} from './lotus.js'
export class Valley extends SetBuilder {
 async build(progress=()=>{}){
  this.air=new Weather(this.film)
  const lightField=this.film.gl?relight(this.film):null
  const stream=this.film.gl?feedStream(this.land):null
  const start=performance.now()
  const at=(what,k)=>{this.metrics[what]=Math.round(performance.now()-start);progress(k,what)}
  at('pigments',.01)
  await Promise.all([stoneCoats(this),woodCoats(this),this.load('leaf-grove leaf-grove-n'),makePaint(this),offerings(this),stoneRoom(this)])
  leaves(this)
  at('stones',.16)
  range(this);bluffs(this);platforms(this);this.flush()
  riverBanks(this);this.flush()
  await breakFrame();at('boughs',.25)
  limbs(this);braids(this);swings(this);this.flush();await breakFrame()
  at('forest',.38)
  await banyan(this)
  village(this);temple(this)
  falls(this);pondGarden(this)
  if(this.film.gl){
   await stream
   this.river=new Water(this)
   this.cloudbank=new Cloudbank(this.film)
   this.fx=new Air(this)
   this.wading=new Wading(this)
  }
  await forest(this);mangoBoughs(this);orchardElbows(this);amra(this);at('earth',.64)
  await groundMesh(this)
  await spreadRoots(this)
  this.flush();at('flowers',.77)
  await meadow(this)
  this.fx?.cataracts()
  if(this.film.gl){
   this.pliant=pliant(this,this.land.parting.flex)
  }
  crownTips(this)
  growArms(this)
  growBoughs(this.land)
  if(this.film.gl)this.peeking=hidingLeaves(this)
  this.shareSurfaces()
  await lightField
  at('valley',.83)
  return this
 }
 // The reflected camera and the late spray render to different Metal
 // targets. Issue both draws once behind the loader. No story clock,
 // checkpoint, actor or audio event is advanced.
 resetBells(){clearChimes(this)}
 warmRiver(){
  const {film,fx}=this,{camera}=film
  const p=camera.position.clone(),q=camera.quaternion.clone()
  try{
   const hand=V(176.5,4.48,-14.5)
   camera.position.copy(hand).add(V(-1.63,1.53,-1.69))
   camera.lookAt(188,8,11)
   this.cull(camera)
   fx.drift.step({hero:hand,water:0,windCall:0},0,0)
   film.draw(0,hand,true)
  }finally{
   fx.drift.awake=false;fx.drift.drawing.show(0)
   camera.position.copy(p);camera.quaternion.copy(q);camera.updateMatrixWorld()
   this.cull(camera)
  }
 }
 update(j,dt,t=j.time,title=false){
  this.air.update(j,dt)
  localLights(this,j,t)
  toll(this,j,dt,t)
  smoke(this,j,t)
  this.fx?.update(j,dt,t,title)
  swingPose(this,j)
  this.pliant?.(j)
  this.softGround?.(j)
  this.meadowStep?.(j)
  this.peeking?.(j)
  for(const x of this.moving){x.mesh.visible=x.o.p.distanceTo(j.hero)<107;x.mesh.position.y=x.o.p.y+x.o.dy}
  this.flowers?.step(this.film.camera,j,dt)
  this.cull(this.film.camera)
 }
}
