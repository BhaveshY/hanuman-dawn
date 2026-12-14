// The render cast reads the action clock after physics, including the
// unrendered ticks of a replayable input test. No hit is keyed to a draw.
import * as T from 'three'
import {V,PI,TAU,sin,cos,max,sqrt,ramp,mix,clamp,flat,direction,deltaAngle,damp,bell} from '../math.js'
import {Actor} from './actor.js'
import {grins} from './mockery.js'
import {resetStance} from './stand.js'
import {catchStep,pressStep,takeBlow} from './backstep.js'
import {fold,settle} from './falter.js'
import {samplesOf} from './contact-skin.js'
import {CAST} from '../film/light.js'

const dyes=[0x52e6bf,0xff9638,0xffce61]
const uniforms=`
 uniform vec4 presence;
 uniform vec3 markColor;
`
const dissolve=`
 float relative=vP.y-presence.x;
 float meshNoise=noise2(vP.xz*12.+relative*3.);
 if(presence.z<.999){
  float dust=relative*.51-.148*meshNoise-.097*noise2(vP.xz*4.1-relative*2.);
  if(dust>presence.z)discard;
  rgb+=markColor*.56*exp(-abs(dust-presence.z)*41.);
 }
 float aura=pow(max(0.,1.-NV),2.);
 rgb+=presence.y*markColor*(.119+aura*.55);
 if(presence.w>0.){
  float ripple=smoothstep(.57,.98,.46+.46*sin(relative*23.-seconds*6.79+meshNoise*3.1));
  float mist=ripple*.092+.23*aura;
  rgb=mix(rgb,markColor*(.75+.071*meshNoise),.118+mist);
  if(relative<.41*meshNoise)discard;
 }
`

// The real and decoy rigs can use the same shaders with independent
// uniforms. Leave the light and shadow maps attached to the film.
function apparition(a,echo){
 const tint=new T.Color(dyes[a.variant]),presence=a.fade=new T.Vector4(0,0,1,+echo)
 const local=new Map()
 a.root.traverse(o=>{
  if(!o.isMesh)return
  const m=o.material
  if(echo)o.layers.disable(CAST)
  if(!local.has(m)){
   const src=m.fragmentShader.replace('void main(){',uniforms+'\n void main(){').replace('gl_FragColor=vec4(air(rgb,p),1.);',dissolve+'\n gl_FragColor=vec4(air(rgb,p),1.);')
   const shader=new T.ShaderMaterial({
    name:echo?'Mirage':'Rakshasa',vertexShader:m.vertexShader,fragmentShader:src,
    uniforms:{...m.uniforms,presence:{value:presence},markColor:{value:tint}},defines:m.defines,vertexColors:m.vertexColors,
    side:m.side
   })
   shader.defaultAttributeValues=m.defaultAttributeValues
   local.set(m,shader)
  }
  o.material=local.get(m)
 })
 a.root.visible=false
 return a
}
function intention(a,b,trial,j,t,dt,echo){
 const {mode,clockwork:u,kind}=trial
 const v=b.air?b.vy:b.hopSpeed||0,run=b.speed,aim=direction(b.p,j.hero)
 const speed=flat(j.hero,b.p)
 const lean=clamp(b.turn*.178,-1,1)*ramp(.6,4.4,b.speed)
 const antic=mode==='crouch'||mode==='gather'
 const bank=mode==='brace'||mode==='scrape',flap=mode==='flight'
 const gone=trial.done
 const high=b.air?ramp(.04,.31,u)*ramp(.987,.783,u):0
 const answer=mode==='dazed'||mode==='reel'||mode==='stagger'
 const lunge=mode==='dart'||mode==='rush'
 const set=mode==='scrape'?ramp(.02,.613,u)*ramp(1.16,.869,u):0
 const land=mode==='sink'
 const recovery=mode==='brake'
 const spell=trial.power
 const gripped=mode==='stir'?ramp(.1,.75,u):1
 const crouch=(antic?.874*ramp(.079,.776,u)*ramp(1.02,.91,u):bank?.381*ramp(.032,.72,u):
  land?.938*ramp(.971,.12,u):recovery?.476*sin(PI*u):answer?.194*ramp(1,.17,u):
  mode==='stir'?.638*ramp(.638,.036,u):gone?.971*ramp(.021,.491,u):.023)+.11*spell+.308*set
 const shock=max(trial.light,.781*bell((trial.time-trial.bump)/.303))
 const reach=mode==='crouch'?.951*ramp(.124,.799,u):lunge?.82:mode==='feint'?.397:
  recovery?.62*(1.-u):land?.897*ramp(1,.31,u):bank?.658*bell(u):0
 const roar=antic||bank?bell(u):lunge?.627:answer?.437:gone?bell(u):flap?.78:0
 const s=a.response??={grasp:0,tilt:0,roar:0}
 s.grasp=damp(s.grasp,reach,14.61,dt)
 s.swerve=damp(s.swerve||0,mode==='slip'?1:0,21,dt)
 s.tilt=damp(s.tilt,lean,8.231,dt)
 s.roar=damp(s.roar,roar,12.39,dt)
 const h=(b.p.y+trial.form.eye-j.hero.y-.947)
 const pose={speed:run,vy:v,velocity:b.v,ground:!b.air&&!(b.hop>.023),crouch,turn:s.tilt,
  scrape:set,swerve:s.swerve,intent:mode,lookX:clamp(deltaAngle(b.yaw,aim),-.933,.931)*ramp(.44,1.3,speed),
  lookY:clamp(Math.atan2(h,max(.5,speed)),-.41,.63),
  blink:shock>.61?.93:0,blow:shock,reach:s.grasp,roar:s.roar,
  weave:kind===0?max(spell,.329):0,spellBeat:t*3.134+(b.sign||0)*2.437,
  spines:bank?spell:lunge?.883:spell*.41+.064,
  spread:flap?1.:antic?.33+.39*spell:land?.961-.73*u:gripped*.172,
  wingBeat:flap?cos(TAU*u*1.52+.71)*ramp(.97,.776,u):0,
  groundAt:q=>j.land.ground(q.x,q.z,b.p.y+.226,.046)}
 // A response starts with compression, passes up the spine and
 // dissipates at the shoulders. The planted feet and the running
 // stride remain under the terrain solver, including on an incline.
 const hit=trial.reaction
 if(!echo){
  const exposed=trial.opening&&mode!=='brake'
  pose.openGuard=s.guard=damp(s.guard||0,exposed?1:0,12.41,dt)
 }
 if(hit&&!echo)takeBlow(pose,hit,kind,j.time)
 if(!echo){
  const tricks=trial.tricks,slip=mode==='slip'
  const fake=tricks.feint
  const tell=fake?ramp(0,1,(j.time-fake.seen)/(fake.at-fake.seen)):0
  if(slip||tell>0){
   const side=slip?tricks.slip.side:fake.side
   pose.crouch+=(slip?.261*ramp(.421,.026,u):.356*tell)
   pose.tiltAway=(slip?.461*bell(u):-.274*tell)*side
   pose.arcTwist=(slip?.368*sin(TAU*u):-.227*tell)*side
   pose.lookX+=side*.148*(slip?bell(u):tell)
   if(kind===1&&slip){
    pose.airStep=ramp(0,.388,b.hop||0);pose.wingBeat=cos(u*TAU)
    pose.spread=max(pose.spread,.956*bell(u))
   }
  }
  if(mode==='stagger'){
   pose.crouch+=.447*ramp(0,.157,u)
   pose.lookY-=.271;pose.stagger=max(pose.stagger||0,.25)
   pose.roar=.376+.193*sin(t*7.26)
  }
  const tape=grins[tricks.laugh],sample=(j.time-tricks.laughAt)*30
  if(!gone&&tape&&sample>=0&&sample<tape.length-1){
   const at=Math.floor(sample),mirth=mix(tape[at],tape[at+1],sample-at)*.01
   const laugh=bell(sample/(tape.length-1))*(1-trial.light)
   pose.scoff=mirth*sqrt(laugh)
   pose.roar=max(pose.roar,mirth)
   pose.open=.092+.811*pose.scoff
   pose.lookY-=laugh*.18+pose.scoff*.131
   pose.lookX+=.103*(kind===1?-1:1)*laugh
   pose.crouch+=.097*pose.scoff
   pose.tiltAway=(pose.tiltAway||0)+.191*(kind===1?-1:1)*laugh
  }
 }
 if(flap)pose.airStep=high
 if(!echo&&hit&&(gone||hit.special&&mode==='reel'))fold(pose,trial)
 return pose
}
export class ForestCast{
 constructor(set,emit){this.set=set;this.emit=emit;this.actors=[];this.decoys=[]}
 async load(){
  const {scene,light}=this.set.film
  const make=async(i,e)=>apparition(await Actor.make('rakshasa',light,scene,i),e)
  for(let i=0;i<3;i++)this.actors.push(await make(i,false))
  for(let k=0;k<2;k++)this.decoys.push(await make(0,true))
  for(const a of this.actors)a.skin=samplesOf(a)
  this.all=[...this.actors,...this.decoys]
  return this
 }
 reset(){
  for(const a of this.all){
   resetStance(a)
   if(a.skin)a.skin.previous=null
   a.root.rotation.set(0,0,0);a.falling=false;a.plunge=null
   a.root.visible=false;a.response=null;a.braceStep=null;a.placed=null;a.floor=null;a.dip=0;a.running=0
   a.prevYaw=a.baseY=undefined;a.squat=a.air=a.grip=0;a.onGround=false
  }
 }
 update(j,t,dt,opening,hero){
  const trial=opening?null:j.trial
  for(const a of this.all)a.root.visible=false
  this.live=null
  if(!trial?.live||trial.mist<.001||trial.distance>29)return
  const pose=(a,b,echo=false)=>{
   const p=b.p,fresh=a.placed!==b
   a.root.visible=true
   if(!echo)catchStep(a,b,trial,j)
   if(a.falling){a.root.rotation.set(0,0,0);a.falling=false}
   a.place(p,b.yaw)
   a.magic=trial.power
   a.fade.set(p.y,echo?0:.576*ramp(.19,-.023,trial.time-trial.hitAt),echo?ramp(0,.307,trial.time-b.start):trial.mist,+echo)
   const hit=trial.reaction
   if(!fresh&&!echo&&hit&&!hit.blocked&&j.time-hit.now<hit.hold)return
   const action=intention(a,b,trial,j,t,dt,echo)
   if(!echo){
    pressStep(a,action)
    if(hero&&trial.distance<2.39&&!trial.done){
     action.nearFace=a.modelPoint(hero.local('head',V(0,.122,.061)))
    }
   }
   if(fresh){
    a.placed=b;a.floor={};a.onGround=false;a.prevYaw=undefined;a.response=null
    for(let i=0;i<5;i++)a.pose(t,.049,action)
   }
   if(!echo&&trial.distance<15.311&&!trial.done){
    action.step=(s,q)=>{
     const foot=j.land.surface(q.x,q.z,p.y+.36,.073)
     this.emit('step',V(q.x,foot.y,q.z),{mat:foot.mat,side:s,energy:(.21+.047*b.speed)*(1+trial.kind*.33),spirit:true})
    }
   }
   a.pose(t,dt,action)
   if(!echo&&hit&&(trial.done||hit.special&&trial.mode==='reel')){
    settle(a,trial,j,this.emit)
    // The camera renders before the next pose. The last visible face
    // and ribcage describe the tumble much better than the standing rig.
    if(trial.done){
     const gaze=trial.fallView??={face:V(),chest:V()}
     gaze.face.copy(a.local('head',V(0,.085,.081)))
     gaze.chest.copy(a.local('chest'))
    }
    a.falling=true
   }
   if(!echo&&trial.mode==='scrape'){
    // Dust and the dry rasp come from the toes of the loaded foot,
    // after the skinned actor has solved its reach to the ground.
    const stamp=trial.since
    if(a.scuffAt!==stamp){a.scuffAt=stamp;a.paw=0}
    if(trial.paw>a.paw){
     const key=trial.paw===1?'R':'L'
     const q=a.local('toe'+key)
     const floor=j.land.ground(q.x,q.z,b.p.y+.387,.066)
     if(q.y-floor<.088){
      a.paw=trial.paw
      this.emit('spirit',q.setY(floor+.024),{effect:'scuff',kind:trial.kind,energy:.637,side:key==='L'?1:-1})
     }
    }
   }
  }
  this.live=this.actors[trial.kind]
  pose(this.live,trial.enemy)
  for(let i=0;i<trial.echoes.length;i++)pose(this.decoys[i],trial.echoes[i],true)
 }
}

