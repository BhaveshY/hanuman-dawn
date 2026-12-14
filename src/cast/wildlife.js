import * as T from 'three'
import {poolSkin} from './pool-skin.js'
import {Frogs} from './frogs.js'
import {Pool,pools} from './pool.js'
import {Roost} from './nocturne.js'
import {approachCrane} from './crane.js'
import {lowerHead} from './nuzzle.js'
import {chital,attendEyes} from './chital.js'
import {footholds} from './hooves.js'
import {Plumes} from './mayura.js'
import {attend,passers} from './glade.js'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {DRACOLoader} from 'three/addons/loaders/DRACOLoader.js'
import {clone} from 'three/addons/utils/SkeletonUtils.js'
import {V,sin,cos,min,abs,rand,ramp,mix,clamp,turn,atan2,direction,flat,Q} from '../math.js'
import {group} from '../form.js'
import {casts,CAST} from '../film/light.js'

export class Animal{
 constructor(set,source,kind,size=1,seed=0){
  const scene=clone(source.scene),root=group(set.scene);root.name=kind
  root.add(scene);root.scale.setScalar(size)
  this.root=root;this.kind=kind;this.skeleton=scene;this.seed=seed;this.size=size
  const mesh=this.mesh=[],rig=this.rig={}
  scene.traverse(m=>{
   if(m.isBone)rig[m.name]=m
   if(m.isMesh){
    const map=m.material.map
    if(map)map.anisotropy=4
    if(kind==='fawn'||kind==='doe')chital(this,m,set.light,map,!mesh.length)
    else if(kind==='frog'||kind==='goldfish'||kind==='flapshell'){
     m.material=set.light.mat(kind+' skin',poolSkin(kind,map,seed))
    }
    else m.material=set.light.mat(kind+' coat',{values:{fur:map},declarations:'uniform sampler2D fur;',double:true,surface:`
     vec3 hair=texture2D(fur,uv).rgb;
     base=hair*1.16;actor=.53;castBias=.14;wrap=.27;
     gloss=.046;shine=31.;velvet=.24;translucency=.12;
    `})
    m.frustumCulled=false;casts(m,CAST)
    mesh.push(m)
   }
  })
  if(kind==='peacock')this.plumes=new Plumes(this,set.light)
  const mixer=this.mixer=new T.AnimationMixer(scene)
  this.actions=Object.fromEntries(source.animations.map(clip=>[clip.name,mixer.clipAction(clip)]))
  this.active=null;this.play('stand',0)
  this.blend=0
  this.mixer.setTime(seed*.97)
  this.root.visible=false
 }
 play(name,seconds=.29){
  if(name===this.active)return
  const next=this.actions[name],old=this.actions[this.active]
  if(!next)return
  old?.fadeOut(seconds)
  if(name.startsWith('flutter-')||name==='alert'||name==='withdraw'||name==='drop'||name==='hop'){
   next.setLoop(T.LoopOnce,1)
   next.clampWhenFinished=true
  }
  next.reset().setEffectiveTimeScale(1).setEffectiveWeight(1).fadeIn(seconds).play()
  this.active=name
 }
 show(pos,yaw,clip,dt,j,rate=1,roll=0,tilt=0){
  const range=pos.distanceTo(j.hero),root=this.root
  root.visible=range<73
  if(!root.visible)return false
  root.position.copy(pos);root.rotation.set(tilt,yaw,roll,'YXZ')
  const small=['frog','goldfish','flapshell'].includes(this.kind)
  const k=min(this.mesh.length-1,small?(range>(this.kind==='flapshell'?6.1:4.71)?range>11?2:1:0):range>29?2:range>13?1:0)
  for(const [i,m] of this.mesh.entries())m.visible=i===k
  // AnimationMixer only rewrites a property if its input changed.
  // Restore additive adjustments so a still key never accumulates a turn.
  if(this.basePose)for(const [bone,rotation,location] of this.basePose){
   bone.quaternion.copy(rotation)
   if(location)bone.position.copy(location)
  }
  const flutter=clip.startsWith('flutter-')||this.active?.startsWith('flutter-')
  this.play(clip,flutter?.098:clip==='run'||this.active==='run'?.127:.29)
  this.mixer.update(dt*rate)
  if(this.eyes)attendEyes(this,j.time)
  if(this.kind==='fawn'||this.kind==='doe'||this.kind==='peacock'){
   this.basePose??=Object.values(this.rig).map(q=>[q,Q(),this.plumes?V():null])
   for(const [bone,rotation,location] of this.basePose){
    rotation.copy(bone.quaternion)
    if(location)location.copy(bone.position)
   }
  }
  return true
 }
 standOn(land,weight=1){
  if(weight<=0||!this.root.visible)return
  const root=this.root,p=root.position,yaw=root.rotation.y
  const young=this.kind==='fawn',size=root.scale.x
  const back=(young?-.1063:-.185)*size,front=(young?.1491:.26)*size
  const w=(young?.054:.097)*size,s=sin(yaw),c=cos(yaw)
  const floor=(x,z)=>land.ground(p.x+z*s+x*c,p.z+z*c-x*s,p.y+.25,.04)
  const fl=floor(w,front),fr=floor(-w,front),bl=floor(w,back),br=floor(-w,back)
  const a=(fl+fr)*.5,b=(bl+br)*.5
  const tilt=atan2(b-a,front-back),roll=atan2(fl+bl-fr-br,4*w)
  root.rotation.x+=clamp(tilt,-.43,.43)*weight
  root.rotation.z+=clamp(roll,-.4,.4)*weight
  p.y+=weight*(mix(b,a,-back/(front-back))-p.y-(young?.0008:.0031))
 }
 nuzzle(amount,time,child){
  const b=this.rig
  b.Ear_L.rotateZ(.171*sin(time*3.1))
  b.Ear_R.rotateZ(.103*cos(time*2.7))
  if(amount<=0||!child?.root.visible)return
  const settle=amount*amount
  const soft=ramp(.74,.97,settle)
  attendEyes(this,time,.963*soft*ramp(.41,.69,sin(time*3.1)),.63*amount,.39*amount)
  lowerHead(this,child,amount,time)
 }
 listen(j,t,weight=1){
  const b=this.rig,a=j.animation
  const down=a?.item?.kind==='release',pickup=a?.item?.kind==='pickUp'
  const k=a?clamp((j.time-a.when)/a.duration):0
  const home=down||j.rejoined
  const age=j.rejoined?j.time-j.toDoe:down?(k-.69)*a.duration:-3
  const shy=home?ramp(-.307,.09,age)*ramp(1.43,.57,age):0
  const child=home?0:ramp(5.43,.47,flat(j.hero,this.root.position))
  const waiting=home?0:child*(pickup?1-ramp(.111,.361,k):1)
  const snuggle=home?ramp(-.16,1.21,age):0
  const tilt=home?-.2-.28*snuggle:.27+.136*waiting
  b.Neck.rotateY(weight*tilt)
  b.Head.rotateZ(weight*(home?.111+.061*shy:-.067-.053*waiting))
  b.Head.rotateX(-weight*(home?.086+.09*snuggle:.216*waiting))
  b.Head.rotateY(weight*(home?-.199*snuggle:.352*child))
  b.Ear_L.rotateZ((.224*sin(t*3)-.22*shy)*weight)
  b.Ear_R.rotateX(.148*cos(t*4.77)*weight)
  if(home)b.Ear_R.rotateZ(-.401*ramp(-.307,-.041,age))
  const closing=pickup?ramp(.249,.312,k)*ramp(.42,.364,k):ramp(-.028,.116,age)*ramp(.842,.337,age)
  attendEyes(this,t,closing,home?-.886:.668*child,home?-.448:-waiting)
 }
 cuddle(amount,time,inertia=0,air=0){
  const b=this.rig
  for(const s of ['L','R']){
   const side=s==='L'?1:-1
   const rotate=(name,x,y,z)=>{const a=b[name];if(a)a.quaternion.multiply(Q().setFromEuler(new T.Euler(x*amount,y*amount,z*amount)))}
   // Keep the forelegs forward of the chest and the hind hocks
   // behind it, leaving the span between them for the child's hands.
   // Hooves follow the hocks. They do not fold through each other.
   const breath=sin(time*2.7+side*.6)
   const sway=.069*sin(time*3.57+side*1.738)+.17*inertia
   rotate('Frontleg_'+s,-.734+.07*side+sway,side*.039,side*.034)
   rotate('Frontleg_'+s+'_Shin',1.607-.086*side-.834*sway+.166*air,0,side*.042-.092*air)
   rotate('Frontleg_'+s+'_Hoof',.155-.073*breath,0,0)
   rotate('Backleg_'+s,.203+.041*side+.61*sway,side*.016,side*.034)
   rotate('Backleg_'+s+'_Shin',-1.312-.053*breath-.112*side-.716*sway,0,-side*.049)
   rotate('Backleg_'+s+'_Hoof',.517+.048*breath,0,0)
   rotate('Ear_'+s,.12*sin(time*2.97+side),0,-side*.26)
  }
  b.Neck?.rotateX(amount*(.087+.049*sin(time*2.7)))
  b.Head?.rotateZ(.218*amount+.072*amount*sin(time*3.1))
  b.Head?.rotateY(.323*amount+.072*amount*sin(time*1.25))
 }
}
export class Wildlife{
 constructor(set){this.set=set;this.l=set.land;this.animals=[];this.carry=0;this.released=false;this.p=V();this.last=V()}
 static async prepare(){
  const draco=new DRACOLoader().setDecoderPath('art/draco/').setWorkerLimit(1)
  const loader=new GLTFLoader().setDRACOLoader(draco)
  const models=new Map()
  try{
   for(const name of ['fawn','doe','crane','drongo','peacock','goldfish','flapshell','frog','bat']){
    models.set(name,await loader.loadAsync('art/cast/'+name+'.glb'))
   }
   return models
  }finally{draco.dispose()}
 }
 populate(models){
  const r=rand(7531)
  for(const [name,source] of models){
   const make=(scale=1,seed=0)=>new Animal(this.set,source,name,scale,seed)
   if(name==='bat'){this.roost=new Roost(this.set,make);this.bats=this.roost.all}
   if(name==='frog'){this.croak=new Frogs(this.set,make);this.frogs=this.croak.all}
   if(name==='goldfish')this.fish=Array.from({length:pools.reduce((n,a)=>n+a[2],0)},(_,i)=>make(r(.581,1.055),r(0,4)))
   if(name==='flapshell')this.turtles=[make(1.13),make(.862,.369)]
   if(name==='fawn')this.fawn=make(.869)
   if(name==='doe'){this.doe=make();this.graze=[make(.94,.73),make(1,1.81)]}
   if(name==='crane')this.cranes=Array.from({length:10},(_,i)=>make(.76+r(.01,.17),r()*3))
   if(name==='drongo')this.flock=Array.from({length:22},(_,i)=>make(r(.81,1.29),i*.76))
   if(name==='peacock')this.peacocks=[make(.91),make(.94,.46)]
  }
  this.pool=new Pool(this.l,this.fish,this.turtles)
  this.groundAnimals=[...this.graze,...this.peacocks,...this.cranes.slice(0,2),...this.turtles]
  this.contact=body=>{
   for(const a of this.groundAnimals){
    const {root,kind,size}=a
    if(!root.visible)continue
    const p=root.position,yaw=root.rotation.y
    if(kind==='doe')body(p,yaw,.29*size,.44*size,.43,1.12*size)
    else if(kind==='peacock'){
     body(p,yaw,.21*size,.28*size,.365,.81*size)
     // The long feather train trails behind the legs, below knee height.
     body(p,yaw,1.02*size,0,.24,.31*size)
    }else if(kind==='crane')body(p,yaw,.19*size,.27*size,.34,1.21*size)
    else body(p,yaw,.12*size,.16*size,.28,.19*size)
   }
  }
  return this
 }
 deer(j,cast,t,dt){
  const {l,doe,fawn}=this
  const p=j.hero
  const down=j.animation?.item?.kind==='release'
  const a=j.animation,k=a?clamp((j.time-a.when)/a.duration):0
  const carried=j.carry==='fawn'
  const near=flat(l.doe,p),nearFawn=flat(l.fawn,p)
  const baby=j.baby,live=j.rejoined||['dusk','roots','lanterns','hollow','skywalk','sunrise'].includes(j.part)
  const directionToFawn=live?baby.home:direction(l.doe,carried?p:l.fawn)
  const heading=directionToFawn-(live?.248:down?.248*ramp(.28,.65,k):0)
  if(dt>.2||this.doeTime==null||j.time<=this.doeTime||abs(j.time-this.doeTime)>.5)
   this.doeAngle=heading
  this.doeTime=j.time
  this.doeAngle=turn(this.doeAngle,heading,4.27,dt)
  const elapsed=j.time-j.toDoe
  const reunion=down?ramp(.324,.656,k):live?1-.29*ramp(2.64,4,elapsed)*(.5+.5*cos(elapsed*2.01)):0
  const stance=live||near<9?'stand':carried?'alert':'stand'
  if(doe.show(l.doe,this.doeAngle,stance,dt,j,live?.77:1)){
   doe.standOn(l);footholds(doe,j,dt)
  }
  if(!this.prepared){
   if(nearFawn<64&&!live||live&&near<63){
    const start=live?baby.p:l.fawn
    fawn.show(start,baby.yaw,'stand',dt,j)
    fawn.standOn(l);footholds(fawn,j,dt)
    fawn.listen(j,t)
    this.carry=0;fawn.held=0
   }else fawn.root.visible=false
  }
  this.prepared=false
  if(doe.root.visible)doe.nuzzle(reunion,t,fawn)
 }
 update(j,cast,t,dt){
  j.wildlife=this.contact
  const {peacocks,graze,cranes,flock}=this
  this.deer(j,cast,t,dt)
  this.pool.update(j,t,dt,cast.emit)
  this.croak.step(j,t,dt,cast.emit)
  this.roost.step(j,t,dt,cast.emit)
  const people=passers(j)
  for(let i=0;i<2;i++){
   attend(peacocks[i],i,people,j,t,dt,cast.emit)
   attend(graze[i],2+i,people,j,t,dt,cast.emit)
  }
  for(const [i,bird] of cranes.entries()){
   if(i<2){approachCrane(bird,i,j,t,dt,cast.emit);continue}
   const pack=i<6,slot=pack?i-2:i-6
   const time=pack?t*.113:t*.089
   const phase=time+slot*(pack?.076:.157)
   const trailing=pack?0:[0,1.43,-1.92,.17][slot]
   const x=(pack?279:367)+sin(phase)*46+trailing
   const z=(pack?-3:-8)+cos(phase)*29+slot*(pack?2.21:4.29)+trailing*2
   const height=(pack?9.27:123.69)+2.21*sin(phase*2)+slot*.64+trailing*.46
   bird.show(V(x,height,z),atan2(cos(phase)*46,-sin(phase)*29),sin(phase*2+slot*.42)>.21?'flight':'glide',dt,j,.89+.18*sin(phase),.22*sin(phase))
  }
  for(const [i,bird] of flock.entries()){
   const k=i%6
   const b=i<6?[5,6.2,-15]:i<12?[-18,4.2,-55]:i<17?[135,4,0]:[335,48.6,4]
   const a=t*(.31+k*.018)+k*.26
   const radius=11.2+1.91*k
   const x=b[0]+radius*sin(a),z=b[2]+radius*.77*cos(a)+.11*i
   const y=b[1]+1.46*sin(a*2.1)+.57*k
   bird.show(V(x,y,z),atan2(cos(a),-sin(a)*.77),sin(a*4.6+k)>.38?'glide':'flight',dt,j,1.16,.22*cos(a))
  }
 }
}
