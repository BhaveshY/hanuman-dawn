import {palmOnBark,toeOnBark,beginReach,approachHold,mountRotation,bearWeight,chinRoom} from './climber.js'
import {blendExpression} from './moods.js'
import {giveKneeRoom} from './stand.js'
import {riseLeg} from './monsoon.js'
import {joinPalms,bringFingers} from './prayer.js'
import {arms,easyWrist,flightArms,gatherFruit,strokeVelocity} from './arms.js'
import {airborne,tuckLeg,reachInFlight} from './aerial.js'
import {vaultPose} from './leap.js'
import {fitRakshasa} from './rakshasa.js'
import {skirtClear} from './hem.js'
import {flutter} from './knot.js'
import {soleProfiles,hasSupport,belowLip} from './sole.js'
import {fitSculpt} from './sculpt.js'
import {reachRunner,prepareTag} from './tag.js'
import {lowerBody,kneelingStep} from './blessing.js'
import {stepUp} from './stone-step.js'
import {stride,settle,towStep} from './stride.js'
import {castScale} from '../scale.js'
import * as T from 'three'
import {V,Q,sin,cos,min,max,abs,PI,TAU,ramp,mix,clamp,smooth,damp,bell} from '../math.js'
import {Form,group} from '../form.js'
import {clothe} from './body.js'
import {head} from './head.js'
import {Tail} from './tail.js'
import {sari} from './sari.js'

import {fk,rotate,half,swivel,reach,shoulderReach,worldSpace} from './kinematics.js'
const euler=new T.Euler()
const natural=(side)=>side===1?'L':'R'
// Bound the tempo of an unoccupied arm as it changes action. Carry
// shoulder and elbow directions, so an abrupt new pole cannot flip a
// forearm. A hand on a support or prop has its own exact constraint.
function accompany(arm,elbow,hand,time,dt,contact){
 const before=arm.previous
 const moving=before&&time>before.when&&time-before.when<.127&&dt>0&&contact<.997
 const high=elbow.here.clone().sub(arm.here).normalize()
 const low=hand.here.clone().sub(elbow.here).normalize()
 const palm=hand.net.clone()
 if(moving){
  const maxArc=(14.8+3.26*contact)*dt
  const limit=(v,from,cap)=>{
   const a=from.angleTo(v)
   if(a<=cap)return false
   v.copy(from.clone().applyQuaternion(Q().slerp(Q().setFromUnitVectors(from,v),cap/a)))
   return true
  }
  const upper=limit(high,before.high,maxArc)
  const lower=limit(low,before.low,maxArc*1.16)
  if(upper)swivel(arm,elbow.position,high)
  if(upper||lower){fk(elbow);swivel(elbow,hand.position,low)}
  const angle=palm.angleTo(before.palm)
  if(angle>maxArc*1.27)palm.slerp(before.palm,1.-maxArc*1.27/angle)
  if(upper||lower||angle>maxArc*1.27){
   hand.quaternion.copy(elbow.net).invert().multiply(palm);fk(hand)
  }
 }
 arm.previous={when:time,high,low,palm}
}
// A character can cross a conversation threshold on any footfall.
// Blend the intent before solving hands, keeping actual contact poses
// independent of whether someone is also speaking or smiling.
function socialPose(actor,t,dt,gesture,amount){
 const state=actor.social??={when:-100}
 const fresh=t<state.when||t-state.when>.226
 state.when=t
 for(const name of ['ask','cheer','wave','curious']){
  const target=gesture===name?amount:0
  if(fresh){state[name]=target;continue}
  const k=state[name]||0,delta=target-k
  const speed=name==='cheer'?3.26:name==='curious'?4.5:3.41
  const step=Math.min(Math.abs(delta)*smooth(14.41,dt),speed*dt)
  state[name]=Math.abs(delta)<.0008?target:k+Math.sign(delta)*step
 }
 return state
}
const shadowData=new Map()
async function paintCavities(actor){
 const id=actor.role+(actor.variant||'')
 if(!shadowData.has(id))shadowData.set(id,fetch('art/cast/'+id+'.shade').then(x=>x.arrayBuffer()).then(b=>new Uint8Array(b)))
 const baked=await shadowData.get(id)
 let i=0
 actor.root.traverse(m=>{
  if(!m.isMesh)return
  const attr=m.geometry.attributes.accent
  // The baker reserves these indices without casting the subpixel hairs.
  // Keep the artist's physical strand diameters in their third channel.
  if(m.material.name==='flyaways'){i+=attr.count;return}
  for(let k=0;k<attr.count;k++)attr.setZ(k,baked[i++]/255||0)
  attr.needsUpdate=true
 })
 if(i!==baked.length)console.warn('Rebake '+id+': '+baked.length+' vs '+i)
}
function mala(b,light){
 const chest=group(b.chest,[-b.chest.here.x,-b.chest.here.y,-b.chest.here.z])
 const f=new Form()
 const line=new T.CatmullRomCurve3([[-.06,1.278,-.041],[-.103,1.245,.071],[-.112,1.178,.128],[-.087,1.114,.154],[-.045,1.064,.16],[0,1.045,.16],[.045,1.064,.16],[.087,1.114,.154],[.112,1.178,.128],[.103,1.245,.071],[.06,1.278,-.041]].map(a=>V(...a)))
 f.sweep(line,.0041,0x231317,{sides:5,rows:42})
 for(let i=0;i<37;i++){
  const p=line.getPointAt(i/36)
  const r=i===18?.014:.0094
  f.oval(p,[r,r*1.04,r],i===18?0x642d14:0x341612,{cols:8,rows:6,warp:(p,d,u,v)=>{p.x*=1+.09*sin(u*TAU*5);p.z*=1+.09*sin(u*TAU*5)}})
 }
 f.oval([0,1.022,.177],[.0107,.015,.0105],0x984319)
 f.mesh(light.mat('seeds',{surface:'actor=1.;gloss=.18;shine=52.;base*=.74+.34*noise2(uv*vec2(12.,2.));'}),chest)
 return chest
}
export class Actor {
 static async make(role,light,parent,variant=0,classic=false){
  const a=new Actor()
  a.role=role;a.variant=variant
  a.root=group();a.root.name=role
  const newSkin=role==='bal'&&!classic
  if(newSkin){
   a.tail=new Tail(a.root,light,role,variant)
   await fitSculpt(a,light)
   soleProfiles(a)
  }else if(role==='rakshasa'){
   await fitRakshasa(a,light,variant)
  }else{
   a.b=await clothe(role,a.root,light,variant)
   if(role==='anjana')a.skirt=sari(a.root,light)
   a.face=head(a.b.head,role,light,role==='troop',variant)
   a.pendants=a.face.pendants
   a.tail=new Tail(a.root,light,role,variant)
  }
  for(const t of Object.values(a.b)){t.net=Q();t.here=V()}
  const {rig:scale,height,eye}=castScale[role]
  a.scale=scale*(role==='troop'?1-variant*.056:castScale[role].build?.[variant]??1)
  a.height=castScale[role].stature?.[variant]??height*a.scale/scale;a.eye=eye*a.scale/scale
  a.root.scale.setScalar(a.scale)
  if(a.tail){a.tail.unit=a.scale;a.tail.actor=a}
  a.seed=(Object.keys(castScale).indexOf(role)+variant*.37)*2.87
  a.offset=0;a.phase=0;a.running=0;a.squat=0;a.air=0;a.hang=0;a.kneel=0;a.rate=0;a.lean=0;a.grip=0;a.load=0;a.stride=0;a.pitch=0;a.bend=0
  a.balance=0;a.lookX=0;a.lookY=0;a.wave=0;a.soft=0
  a.plants={L:false,R:false}
  if(parent)parent.add(a.root)
  a.pose(0,1/60,{})
  if(role==='bal'&&!newSkin){
   const seed=mala(a.b,light)
   seed.position.set(0,-a.b.chest.home.y-a.b.spine.home.y-a.b.hips.home.y,-a.b.chest.home.z-a.b.spine.home.z-a.b.hips.home.z)
   a.seedStrand=seed
  }
  if(!newSkin&&role!=='rakshasa'&&typeof window!=='undefined')await paintCavities(a)
  return a
 }
 place(p,yaw=0){this.root.position.copy(p);this.root.rotation.y=yaw;return this}
 local(name,offset=V()){return this.b[name].localToWorld(offset)}
 tag(other,u){
  const reachTo=reachRunner(this,other,u)
  if(!reachTo)return
  const {wrist,palm,strength}=reachTo,b=this.b,arm=b.upperArmR,elbow=b.foreArmR,hand=b.handR
  const to=hand.here.clone().lerp(wrist,strength)
  const q=hand.net.clone().slerp(palm,strength)
  const bend=elbow.here.clone().sub(arm.here).normalize().lerp(V(-.714,-.836,-.271),strength)
  shoulderReach(b.shoulderR,arm,elbow,hand,to,strength)
  reach(arm,elbow,hand,to,bend)
  hand.quaternion.copy(elbow.net).invert().multiply(q);fk(hand)
  half(b.shoulderHalfR,arm);half(b.elbowR,elbow)
  half(b.foreArmTwistAR,hand,.34);half(b.foreArmTwistBR,hand,.69)
 }
 hand(side='R'){return this.local('hand'+side,V(side==='R'?-.037:.037,-.046,.054))}
 modelPoint(world){return this.root.worldToLocal(world.clone())}
 pose(time,dt,state={}){
  const {root,b,face,role,scale}=this
  if(this.stance)state=this.stance(time,dt,state)
  const {speed=0,vy=0,turn:bank=0,crouch=0,ground=true,gesture='',amount=1,climb=0,atVine=null,action='',carry='',point=null}=state
  const small=role==='troop'
  if(role==='bal')beginReach(this,state)
  const t=time+this.seed
  const take=airborne(this,state)
  const jump=vaultPose(this,state,dt)
  if(jump)this.recover=null
  if(this.recover&&(this.recover.clock+=dt)>.204)this.recover=null
  const returning=this.recover
  const soften=(bone,duration)=>{
   // A jump can interrupt the compression from the previous landing.
   // Preserve the actual stance under the arms, including the shoulders.
   const pose=jump||returning
   const span=duration*(jump?.893:1)
   if(!pose||pose.clock>=span)return
   bone.quaternion.slerp(pose.last[bone.name],ramp(span,0,pose.clock));fk(bone)
  }
  const gait=stride(this,dt,state)
  if(state.riser)stepUp(this,gait,state)
  else this.highStep=null
  if(state.flank)belowLip(this,state,gait)
  const atEdge=state.edgeBalance&&!carry&&!state.gripPoints&&!state.bracing?state.edgeBalance:0
  gait.edge=this.balance=damp(this.balance||0,atEdge,atEdge?13.5:9.33,dt)
  const {run,fast,jog,phase}=gait
  const leap=this.air=returning?0:damp(this.air,ground||climb?0:1,19,dt)
  const climbing=!!climb||action==='climb'
  const balancing=this.balancing=damp(this.balancing||0,state.narrow?1:state.mantle?.narrow?ramp(.57,.932,state.mantle.u):0,11,dt)
  const grip=this.grip=damp(this.grip,state.gripStrength??+climbing,18,dt)
  const work=(state.lead||0)*(state.gripStrength||0)
  const hang=this.hang=damp(this.hang,+(action==='swing'),16,dt)
  const sit=this.kneel=damp(this.kneel,state.kneel||0,7.4,dt)
  const load=this.load=damp(this.load,carry?1:0,10,dt)
  const squat=this.squat=damp(this.squat,crouch,25,dt)
  const lean=(this.lean=damp(this.lean,clamp(bank,-1,1),10,dt))+.63*(state.tiltAway||0)
  const foot=gait.swing,breath=sin(t*2.88)
  const vault=state.vault||0,flight=state.flight||0,extend=state.extend||0
  const highWind=state.windBeat||0
  const offered=state.call??9
  const liftHand=ramp(0,.393,offered)*ramp(1.373,.62,offered)
  const openHand=ramp(.129,.536,offered)*ramp(1.187,.591,offered)
  const unburdened=ground&&!state.hands&&!state.gripPoints&&!carry&&grip<.05&&leap<.15
  this.salute=damp(this.salute||0,unburdened?liftHand:0,18,dt)
  this.unfurl=damp(this.unfurl||0,unburdened?openHand:0,20,dt)
  this.prayer=damp(this.prayer||0,unburdened?state.prayer??0:0,unburdened?22:31,dt)
  if(this.prayer<.0005)this.prayer=0
  this.quietTail=damp(this.quietTail||0,unburdened?state.quietTail??0:0,6.51,dt)
  const social=role!=='bal'?socialPose(this,time,dt,gesture,amount):null
  const twist=sin(phase*TAU+.65)*run
  const pull=state.paddle?.155*state.paddle*state.pace*cos(state.stroke):0
  const curious=social?.curious??(gesture==='curious'?amount:0)
  const ask=social?.ask??(gesture==='ask'?amount:0)
  const greet=social?.wave??(gesture==='wave'?amount:0)
  const joy=social?.cheer??(gesture==='cheer'?amount:0)
  // His shoulders follow the imagined fruit as the right hand opens.
  // Stop reaching if he turns to look back down the branch.
  const offer=gesture==='sun'&&!state.sunrise?amount*(1.-.75*run):0
  const reachHand=(gesture==='pick'||gesture==='touch')?amount:0
  const release=gesture==='release'?amount:0,proud=gesture==='proud'?amount:0
  const cradle=gesture==='cradle'?amount:0,perch=state.perch||0,pointUp=state.pointUp||0
  const rise=state.sail?0:state.rise||0
  const hip0=b.hips.home.y
  const bob=gait.bob+.006*breath+.43*gait.up*run*(1-gait.stepsNear)-.054*abs(gait.power)*run
  const folded=role==='anjana'
  const waist=hip0+bob-squat*.194-leap*.06-grip*.028-sit*hip0*(folded?.551:.51)
  const lateral=(gait.sway||0)+gait.weight*(.039-.021*jog+.026*gait.wade)*run+.009*sin(t*1.41)*(1-run)
  const weightShift=state.weightShift||0
  b.hips.position.set(lateral+.042*work+sit*(folded?0:.054)+.751*weightShift+(state.crossStep||0),waist,b.hips.home.z-squat*.08-sit*(folded?.082:.13)+weightShift+(state.drive||0))
  // A capsule snaps onto the next step all at once. Let the knee take
  // that rise, then extend over the planted foot. Keep the pelvis rate
  // bounded in world coordinates, even as the leading sole changes level.
  const bodyY=gait.waist??root.position.y
  const walking=ground&&!state.paddle&&!climbing&&sit<.02&&!flight&&hang<.02
  const onGround=this.onGround&&walking&&dt>0&&dt<.091
  const heightChange=bodyY-(this.baseY??bodyY)
  const band=onGround&&(abs(heightChange)>.03||abs(this.stairEase||0)>.0001)
  let residual=band?damp(this.stairEase||0,0,21,dt):0
  if(band&&abs(heightChange)<.54){
   // A ramp can rise faster than an isolated stair. Follow its mean
   // grade and leave the stride's own vertical travel untouched.
   const rate=clamp(heightChange/dt,-4,4)
   const grade=this.grade=damp(this.grade||0,rate,14.93,dt)
   const slope=clamp(grade,-speed*.744,speed*.744)
   const cap=dt*(1.46+.33*fast)
   const offset=this.beltY-bodyY+slope*dt
   residual=clamp(residual,offset-cap,offset+cap)
  }
  // A seam where two pieces overlap can drop the contact height for
  // a tick. Carry the body through it while the feet follow the bark.
  if(state.bough&&onGround&&abs(heightChange)<.138&&!gait.stepsNear){
   const target=clamp(heightChange/dt,-3.3,3.3)
   const prev=this.woodRate??target
   this.woodRate=damp(prev,target,13.47,dt)
   const gap=this.beltY+prev*dt-bodyY
   const cushion=clamp(gap-Math.sign(gap)*min(abs(gap),.0092),-.064,.046)
   residual=mix(residual,cushion,ramp(.003,.012,abs(gap)))
  }else this.woodRate=null
  if(!band)this.grade=0
  if(gait.stepsNear)residual=mix(residual,gait.grade*scale,gait.stepsNear)
  this.stairEase=clamp(residual,-min(.13,scale*hip0*.177),min(.061,scale*hip0*.113))
  b.hips.position.y+=(this.stairEase+bodyY-root.position.y)/scale
  this.beltY=bodyY+this.stairEase;this.baseY=bodyY;this.onGround=walking
  if(role==='kesari')lowerBody(this,state,sit)
  const arc=state.arcTwist||0
  const pivot=(state.hipTurn||0)*arc,roll=state.roll||0
  rotate(b.hips,.043*run-.05*squat+(state.flightBend||0)-(state.yield||0)+flight*(.102+.328*extend),-(.108+.046*fast)*foot*run-.056*ask-(jump?.twist||0)*.62+.294*arc+.191*pivot,.032*twist-lean*.036+.243*roll+(jump?.roll||0)+.078*work)
  if(returning){
   // A sprint downhill needs an earlier compression. Otherwise the front
   // leg straightens completely and immediately folds as the hips pass it.
   const load=small?ramp(3,5.83,speed)*ramp(-.039,-.272,this.hill):0
   b.hips.position.lerp(returning.pelvis,ramp(.094,-.014,returning.clock)*(1-.574*load))
  }
  soften(b.hips,.112)
  if(state.contacts){bearWeight(this,state,dt);fk(b.hips)}
  if(state.tug){
   gait.tug=true
   for(const s of [-1,1])towStep(this,state,s,gait.legs[natural(s)])
  }
  if(role==='bal'&&giveKneeRoom(this,state,gait,dt))fk(b.hips)
  settle(this,gait,dt)
  if(jump&&jump.clock<.146){
   b.hips.position.lerp(jump.pelvis,ramp(.146,-.015,jump.clock))
   fk(b.hips)
  }
  const running=role==='bal'&&!state.flight&&!state.sunrise?run*jog*(1-grip)*(1-load)*(1-gait.wade)*(1-gait.edge):0
  const drive=running*(.609+.391*fast)
  const tilt=(state.leanIn||0)+.025*drive+(gait.tilt||0)+flight*(.097+.041*extend)+(.023+.056*jog+.071*fast+.118*gait.power)*run+squat*.31+.1*sit+curious*.12+ask*.11+.16*clamp(vy*.15,-.44,1)*leap+.11*grip+.083*gait.wade-.11*gait.edge+(take?.bow??-.13*hang)+.09*reachHand+.09*release-.052*load+vault*.48
  rotate(b.spine,.012+tilt+.005*breath,.159*foot*run+.098*gait.turn-.109*work+(take?.twist||0)+(jump?.twist||0)-ask*.11-reachHand*.21+.398*arc+.093*offer-.115*pivot-(state.harvest||0)*.119,-lean*.12+.023*twist+.423*roll+(take?.lateral||0))
  soften(b.spine,.136)
  rotate(b.chest,.018+tilt*.46+.009*breath+.012*drive*sin(2*phase*TAU-.69),(.093+.109*fast)*foot*run+.112*gait.turn+.036*sin(t*1.26)*(1-run)+.059*offer-reachHand*.08+.308*arc-.076*pivot-pull,.334*roll-lean*.091+.076*work-.067*offer-.028*sin(t*1.87)*(1-run))
  soften(b.chest,.151)
  half(b.spineMid,b.chest)
  this.lookX=damp(this.lookX,clamp(state.lookX||0,-1.27,1.27),8.6,dt)
  this.lookY=damp(this.lookY,clamp((state.lookY||0)+.268*gait.edge,-.8,.72),10.6,dt)
  const tuck=state.tuck||0
  const lookX=this.lookX+pull,lookY=this.lookY
  if(role==='bal'){
   b.neck.position.copy(b.neck.home)
   b.neck.position.y+=tuck*.021
   b.neck.position.z+=tuck*.024
  }
  rotate(b.neck,-tilt*(.77-.307*tuck)+.015-.061*grip-(state.flightBend||0)*.645-flight*(.076+.229*extend)+.012*sin(t*2.3)+lookY*.32,lookX*.27-.287*arc-.042*foot*run+.108*gait.turn,.026*cos(t*2)+.066*curious-.353*(state.shoulderRoom||0))
  soften(b.neck,.161)
  rotate(b.head,-.027-tilt*(.57-.086*tuck)+.02*breath+lookY*.51-.18*rise+.012*sin(t*1.81)+.054*sin(t*14)*ask,
   lookX*.52+(state.flinch||0)-.522*arc-.068*foot*run+.191*gait.turn+.034*sin(t*1.41)+.13*reachHand,.042*cos(t*1.37)+.119*curious+.079*greet+lean*.10+.051*(state.shoulderRoom||0))
  soften(b.head,.161)
  const check=state.trunk&&chinRoom(this,state,dt)
  if(check>.0001){
   b.spine.rotateX(-check*.77);fk(b.spine)
   b.chest.rotateX(-check*.32);fk(b.chest);half(b.spineMid,b.chest)
   b.neck.rotateX(-check*.211);fk(b.neck)
   b.head.rotateX(check*1.13);fk(b.head)
  }
  state.attachment?.()
  for(const s of [-1,1]){
   const k=natural(s),step=gait.legs[k],u=step.u
   const leg=b['thigh'+k],shin=b['shin'+k],footBone=b['foot'+k],toe=b['toe'+k]
   let {angle}=step,{x,y,z}=step.goal
   if(state.retreat){
    const {age,distance}=state.retreat
    const step=s>0?ramp(0,.68,age):ramp(.355,1,age)
    const lift=sin(step*PI)
    z+=(distance-step)*.247/scale*state.retreat.weight
    y+=lift*(s>0?.068:.046)
    angle+=lift*.29
   }
   if(jump){
    const part=jump.parts[k]
    x=part.leg.x;y=part.leg.y;z=part.leg.z;angle=part.angle
    if(part.slope!=null)step.slope=part.slope
   }else if(returning){
    if(s!==returning.lead){
     const f=ramp(.15,0,returning.clock)
     const prev=returning.legs[k]
     angle=mix(angle,returning.pitch[k]||0,f)
     x=mix(x,prev.x,f)
     y=mix(y,prev.y,f)
     z=mix(z,prev.z,f)
    }
   }else if(leap>.001){
    const kick=ramp(-6,4,vy)
    const forward=s>0?1:0
    z=mix(z,mix(-.29,.35,forward)*(.72+.28*kick)-.12*hang,leap)
    y=mix(y,.19+forward*.097+.061*kick+.14*hang,leap)
    angle=mix(angle,.24+(1-forward)*.85+.22*hang,leap)
    x+=s*leap*.035
   }
   if(flight>0){
    const lead=s===1
    const stretch=.5+.5*sin(highWind*3.23)
    y=mix(y,lead?.366-.141*extend:.284+.091*stretch,flight)
    z=mix(z,lead?.267-.72*extend:-.482-.159*extend,flight)
    x+=s*.026*flight
    angle=mix(angle,lead?.52+.27*extend:.94+.32*stretch,flight)
   }
   if(state.branch){
    const {weight,swing,tuck,age,invert,sway,rate}=state.branch
    const lead=s>0?1:0
    const lag=swing+.103*sin(3.43*age+s)
    x=mix(x,s*(.151+.031*lag),weight)
    y=mix(y,.149+.109*lead+.087*lag+.139*tuck,weight)
    z=mix(z,-.139+.254*lead-.193*lag+.098*tuck,weight)
    angle=mix(angle,.782-.363*lead+.147*lag-.28*tuck,weight)
    const curl=clamp(.5+.32*s*rate+.48*sway+.12*sin(age*2.8+s))
    x=mix(x,s*(.204+.051*curl)+.32*sway,invert)
    y=mix(y,.178+.159*lead+.052*curl+.096*tuck,invert)
    z=mix(z,.039+.114*lead+.082*curl+.109*tuck,invert)
    angle=mix(angle,.62+.29*curl-.26*lead,invert)
   }
   if(state.paddle){
    const f=state.paddle,pace=state.pace
    const beat=state.stroke+(s<0?PI:0),kick=beat+state.stroke-.51
    x=mix(x,s*(.16+.066*(1-pace)*cos(beat)),f)
    z=mix(z,mix(-.11+.17*cos(beat),-.568+.064*sin(kick),pace),f)
    y=mix(y,mix(.18+.093*sin(beat),.466+.121*cos(kick),pace),f)
    angle=mix(angle,.74+.58*pace+.141*sin(kick-.52),f)
   }
   if(sit>.001&&folded){
    const tuck=ramp(.03,.96,sit)
    angle=mix(angle,2.218,tuck)
    z=mix(z,-.178,tuck)
    y=mix(y,.016+.185*sin(angle)+.061*cos(angle),ramp(.0,.314,sit))
    x=mix(x,s*.124,sit)
   }else if(sit>.001&&role!=='kesari'){
    const lead=s===1
    z=mix(z,lead?.389:-.471,sit)
    angle=mix(angle,lead?0:1.49,sit)
    y=mix(y,lead?.08:.027+.209*sin(angle)+.053*cos(angle),ramp(.0,.297,sit))
    x=mix(x,s*(lead?.218:.146),sit)
   }
   const climbingBeat=TAU*(climb+(s<0?.5:0))
   z=mix(z,.185-.075*cos(climbingBeat),grip)
   y=mix(y,.24+.19*sin(climbingBeat),grip)
   x+=s*.068*grip
   angle=mix(angle,.46+.43*cos(climbingBeat),grip)
   const ankleGoal=V(x,y,z)
   if(sit>.001&&role==='kesari')angle=kneelingStep(this,state,sit,s,ankleGoal,step,angle)
   if(take)angle=tuckLeg(take,s,k,ankleGoal,angle,state)
   if(state.monsoon>=0)angle=riseLeg(state,s,ankleGoal,angle)
   this.stepPitch??={};this.stepPitch[k]=angle
   const knee=V(s*(folded?.035:.154+(s<0?-.086:.165)*sit+(gait.open||0)*(s<0?.397:.137)),.16,1)
   if(sit<.194&&!this.mounting&&grip<.003){
    // The leg folds in the plane of travel. When a recovering foot
    // passes just under its hip, a fixed pole can lie *on* the leg
    // axis and flip the knee. A perpendicular in the sagittal plane
    // remains well defined all the way through that recovery.
    const start=leg.home.clone().applyQuaternion(b.hips.net).add(b.hips.here)
    const y=ankleGoal.y-start.y,z=ankleGoal.z-start.z
    const radius=Math.max(.069,Math.hypot(y,z))
    const turn=ramp(-.098,.246,-z)*ramp(.82,.124,-y)
    knee.lerp(V(s*.109,z/radius,-y/radius),turn*ramp(.194,.079,sit))
   }
   if(state.skyward)angle=state.skyward.leg(this,s,k,ankleGoal,knee,angle,step)
   if(this.mounting)approachHold(this,state,k,true,ankleGoal,knee)
   const placement=toeOnBark(this,state,k,ankleGoal,angle,step.yaw,knee,dt)
   const bend=grip>.014||state.mantle?dt:0
   reach(leg,shin,footBone,ankleGoal,knee,bend,this,state)
   worldSpace(footBone,placement.tilt,placement.yaw,placement.slope??step.slope)
   if(this.mounting){mountRotation(this,'foot'+k,footBone,state.gripStrength);fk(footBone)}
   // The ball was planted at its own angle, sometimes well across the
   // turn. Unwind it in flight, once the toes have left the surface.
   const unwind=jump?ramp(.128,0,jump.clock):0
   if(unwind>0){
    const from=shin.net.clone().invert().multiply(jump.legs[k].sole)
    footBone.quaternion.slerp(from,unwind);fk(footBone)
   }
   rotate(toe,step.flex??(-.927*step.roll*(1-leap)*(1-grip)+.114*grip),0,0)
   if(unwind>0){toe.quaternion.slerp(jump.legs[k].toes,unwind);fk(toe)}
   half(b['hipHalf'+k],leg);half(b['knee'+k],shin)
   const loaded=step.plant&&ground&&grip<.2&&sit<.1&&leap<.15
   const planted=loaded&&hasSupport(this,state,k,footBone,toe)
   this.plants[k]=planted?step.fixed.p:false
   if(planted&&!this.contact?.[k])state.step?.(s,this.plants[k])
   this.contact??={}
   this.contact[k]=planted
   const sh=b['shoulder'+k],arm=b['upperArm'+k],elbow=b['foreArm'+k],hand=b['hand'+k]
   const phaseArm=-cos((u+.033-.041*fast)*TAU)
   const push=drive*(1.-leap)*-cos((u+.105)*TAU)
   rotate(sh,-.031*phaseArm*run,-s*(.074*phaseArm*run+.039*push+.12*load+.22*grip+.18*reachHand),s*(.019*breath+.051*push+.044*grip+.12*joy+.06*greet))
   if(state.monsoon>=0){
    // Roll the shoulder blade forward before the hands come
    // together, leaving room for bent elbows around the cheeks.
    const u=state.monsoon,take=ramp(.051,.216,u)*ramp(.882,.741,u)
    sh.rotateY(-s*take*(s>0?.459:.298));fk(sh)
   }
   soften(sh,.139)
   fk(arm)
   const length=elbow.position.length()+hand.position.length()
   const dy=arm.here.y
   const freeArm=arms(this,gait,s,k,arm,elbow,hand,t,state.atHip||0)
   if(jump||returning||state.loadJump)flightArms(freeArm,s,k,arm,elbow,hand,jump,returning,state.loadJump,state.atHip)
   const target=freeArm.handAt
   const relaxing=clamp(1-max(hang,flight,grip,vault,perch,pointUp,load,sit,reachHand,ask,release,greet,proud,joy,rise,state.hands?.strength||0,state.paddle||0))
   let elbowPole=V(s*(.69-.39*run),-.86,-.73).lerp(freeArm.high,relaxing)
   let curl=freeArm.curl
   const to=(x,y,z,weight)=>{if(weight>0)target.lerp(V(x,y,z),weight)}
   if(!jump&&!returning)to(s*(.43+.14*hang),dy+.12*s-.07+.17*hang,.07-.16*s,leap)
   to(s*.15,dy+.19-.225*sin(climbingBeat),.347+.023*sin(climbingBeat),grip)
   if(state.mantle){
    const {u,lead}=state.mantle
    const balance=k===lead?1-ramp(.716,1,u):1-ramp(.62,1,u)
    const trace=bell((u-.254)/.746)
    if(state.mantle.braid){
     const reach=bell((u-.38)/.62)
     // Sweep the hands outside the lifting knee and the handle of
     // the basket before settling back to a walk.
     const pushAway=k===lead?bell((u-.342)/.327):0
     to(s*(.303+.123*reach-.102*pushAway),dy-.351+.095*reach+.107*pushAway,
      (k===lead?.186:.021)+.137*reach+.191*pushAway,balance)
    }else{
     const opened=k===lead?.224+.127*trace:.295+.217*trace
     to(s*opened,dy-.273+.158*trace,k===lead?.334-.251*trace:.195-.341*trace,balance)
     if(state.mantle.normal&&k!==lead){
      const sweep=bell((u-.223)/.63)
      const dir=state.mantle.out.clone().applyQuaternion(root.quaternion.clone().invert())
      target.addScaledVector(dir,.159*sweep)
     }
    }
    elbowPole.lerp(V(s*.98,-.341,-1.23),balance)
   }
   if(balancing>.001){
    const sway=.1*sin(t*2.7+.3)+.135*lean
    const weight=balancing*(1-.672*fast)*(1.-max(vault,flight,leap,load,sit,hang,reachHand,greet,release))
    to(s*(.55-.06*s*sway),dy-.211+s*sway,.064+sin(t*1.72+s)*.063,weight)
    elbowPole.lerp(V(s*.77,-.634,-.953),weight)
   }
   to(s*.415,dy+.117,.24,rise)
   to(s*.52,dy+.03+.12*sin(t*7),-.142,vault)
   to(s*.205,dy+.34+.051*sin(t*6.6),.26,joy)
   to(s*.18,dy+.06,.291,proud)
   to(s*(s<0?.41:.25),dy+(s<0?.19+.028*sin(t*12):-.32),.15+.09*sin(t*1.4),greet)
   to(s*.142,dy-.153+.053*sin(t*4+s),.365,ask)
   to(s*.155,dy-.114+release*.01,.425,release)
   if(sit>0)to(s*.233,dy-.358,.303,sit*(1-release)*(1-ramp(0,.52,ask)))
   if(carry==='fawn'||cradle>0){
    to(s*.194,dy-.21+.024*s,.368,max(load,cradle))
    elbowPole.set(s*.81,-1,-.15)
    curl=.41
   }else if(load>0){
    to(s*.146,dy-.123,.351,load)
    elbowPole.lerp(V(s*.73,-1,-.26),load);curl=mix(curl,.73,load)
   }
   if(reachHand>0&&s<0&&carry!=='fawn'){
    if(state.tag!=null)prepareTag(state.tag,arm,elbow,hand,freeArm,target,elbowPole)
    else if(point)target.lerp(this.modelPoint(point),reachHand)
    else to(-.18,dy+.13,.45,reachHand)
    curl=.28
   }
   if(this.salute>.001&&s<0&&!take&&!state.mantle){
    const show=this.salute*(1.-max(vault,flight,grip,hang,perch,pointUp,.53*fast))
    const roll=this.unfurl
    const landing=state.alighting||0
    to(-.284-(.109-.114*landing)*roll,dy-.09+(.171-.153*landing)*roll,.308+(.085+.045*landing)*roll,show)
    elbowPole.lerp(V(-.471,-1.,-.51),show)
    curl=mix(curl,.266-.231*roll,show)
    freeArm.breeze={show,roll,perch:landing}
   }
   if(gesture==='sun'&&s<0){
    // Let the elbow drop under the palm as he reaches. The running
    // elbow pole sweeps through the arm if the hand stays up.
    const extend=state.sunrise?amount*(1.-.44*run):offer
    if(state.sunrise)to(-.219,dy+.255,.391,extend)
    else{
     // Open the thumb and forefinger to cradle the disc from below.
     // The elbow leads out, then unwinds as the wrist rises.
     const catchUp=ramp(.43,.934,extend)
     to(-.473+.074*catchUp,dy+.283+.159*catchUp+.029*sin(t*2.7),.346,extend)
     shoulderReach(sh,arm,elbow,hand,target,.77*extend)
    }
    elbowPole.lerp(V(-.673,-1.23,-.242),ramp(.014,.434,extend))
    curl=mix(curl,.192+.046*sin(t*3.71)-.094*offer,extend)
   }
   if(flight>0){
    const breeze=sin(highWind*4.31)
    if(s<0)to(-.387+.252*extend,dy-.053+.347*extend+.088*breeze,.361+.37*extend,flight)
    else to(.593-.084*extend,dy+.089-.26*extend+.061*breeze,-.225-.15*extend,flight)
    curl=mix(curl,.112+.134*breeze,flight)
   }
   if(perch>0&&s<0){
    to(-.395+.012*sin(t*1.6),1.175+.013*sin(t*2.7),.291+.011*sin(t*.71),perch)
    elbowPole.set(-.38,-1,-.07)
    curl=mix(curl,.67,perch)
   }
   if(pointUp>0&&s<0){
    to(-.45,dy+.294,.315,pointUp)
    elbowPole.lerp(V(-.92,-.38,-.095),pointUp)
    curl=mix(curl,.82,pointUp)
   }
   if(this.gesture){
    const pose=this.gesture(s,k,arm,step,gait,time,state)
    target.lerp(pose.end,pose.weight);elbowPole.lerp(pose.pole,pose.weight);curl=mix(curl,pose.curl,pose.weight)
   }
   if(state.branch){
    const {weight:f,swing,tuck,age,invert,sway,rate}=state.branch
    const follow=.046*sin(age*3.1+s)+.122*swing
    // Let the elbows open around the head as gravity takes the wrists.
    const trail=.087*rate-.18*sway+.019*sin(age*2.74+s)
    to(s*(.344+.049*swing+.25*bell(invert)+.059*invert)+trail*invert,
     dy+mix(-.41+.063*s+.119*tuck+follow*.44,.435+.048*s+.32*trail,invert),
     mix(.153+.057*s+follow-.212*tuck,.178+.039*s+follow,invert)+.27*bell(invert),f)
    elbowPole.lerp(V(.52*s,-.6+.77*invert,-.61),f)
    curl=mix(curl,.36-.147*invert,f)
   }
   if(state.paddle&&!carry){
    const beat=state.stroke+(s<0?PI:0)
    const power=state.pace,f=state.paddle
    const reach=cos(beat),press=sin(beat),recover=max(0,-press)
    // Scull just below the surface at rest. Reach forward with a soft
    // elbow, sweep back under the chest and return with the elbow high.
    const span=.42-.108*reach+.102*recover-.068*power*press
    to(s*span,dy-.129-(.058+.203*power)*press,.214+.121*power+(.155+.363*power)*reach,f)
    elbowPole.lerp(V(.78*s,-.28+.93*recover*power,-.414),f)
    curl=mix(curl,.19+.088*press,f)
   }
   if(state.hands?.[k]){
    target.lerp(this.modelPoint(state.hands[k]),state.hands[s>0?'left':'right']??state.hands.strength??1)
    if(state.hands.grasp){curl=.64;elbowPole.set(s*.48,-1,-.28)}
   }
   // A grip is given at the palm, not the wrist. Subtract the rotated
   // palm offset before solving the elbow, then set the wrist in world space.
   const hold=palmOnBark(this,state,k)||state.gripPoints?.[k]||
    (this.prayer>.001&&unburdened?joinPalms(this,k,state.nod||0,this.prayer,breath):null)
   let resting
   if(state.atHip&&s===1&&grip<.99&&!state.hands?.[k]&&!jump&&!returning&&hold?.side!=='fruit'){
    const f=state.atHip*(1.-(hold?.strength||0))*(1-relaxing)*(1-grip)
    const low=ramp(b.hips.here.y+.317,b.hips.here.y+.093,target.y)
    target.x+=f*(.064+.065*ramp(.191,-.08,target.z))
    target.z=mix(target.z,max(target.z,.17),f*low)
    elbowPole.x+=.84*f
    elbowPole.z+=.51*f
   }
   if(role==='kesari'){
    // The hem is wider than his hips. Ease the idle hand and the wrist
    // opposite a wave outside the moving folds before the brace engages.
    const beside=ramp(.275,.091,abs(target.z))*ramp(1.34,1.08,target.y)
    const lateral=max(0,.437-s*target.x)*beside
    target.x+=s*lateral
    const drape=ramp(.128,.366,target.z)*ramp(1.394,1.135,target.y)
    elbowPole.x+=s*(.227*beside+.632*drape)
    target.x+=s*.103*drape
   }
   if(state.skyward)curl=state.skyward.arm(s,arm.here,length,target,elbowPole,curl)
   if(take)curl=reachInFlight(take,state,s,k,arm,elbow,hand,target,elbowPole)
   if(this.mounting)approachHold(this,state,k,false,target,elbowPole)
   if(hold){
    hold.solve?.(arm,elbow,hand)
    resting=root.quaternion.clone().invert().multiply(hold.rotation)
    const wrist=this.modelPoint(hold.p).sub(hold.at.clone().applyQuaternion(resting))
    if(hold.side==='fruit'){
     gatherFruit(freeArm,arm,elbow,hand,hold,target,elbowPole,wrist)
    }
    else{
     target.lerp(wrist,hold.strength)
     if(hold.curve)target.add(hold.curve)
     elbowPole.lerp(hold.pole||V(.83*s,-.94,-.39),hold.strength)
    }
    curl=mix(curl,hold.curl,hold.strength)
   }
   if(state.raiseElbow&&s>0&&!hold?.pole)elbowPole.lerp(V(.83,.514,-.85),state.raiseElbow)
   if(hold?.side==='screen'||hold?.side==='climb'||hold?.side==='fawn'||hold?.side==='blessing'||hold?.side==='wind'||hold?.side==='relay'||hold?.side==='quill'||hold?.side==='honey'||hold?.side?.startsWith('runner'))shoulderReach(sh,arm,elbow,hand,target,hold.strength)
   if(s<0&&state.skyward?.palmLoad)shoulderReach(sh,arm,elbow,hand,target,state.skyward.palmLoad)
   if(hold?.extension<1&&hold.strength>.88){
    const limit=(elbow.home.length()+hand.home.length())*mix(1,hold.extension,ramp(.88,1,hold.strength))
    fk(arm);target.sub(arm.here).clampLength(0,limit).add(arm.here)
   }
   const holding=role!=='bal'&&hold?.strength>.71
   reach(arm,elbow,hand,target,elbowPole,holding?dt*1.18:bend,this,state,true)
   // Bend the fingers toward the palm, let the wrists follow the forearms.
   const scoop=carry==='fawn'||cradle>.45||state.hands?.scoop
   rotate(hand,scoop?-.51:.16-.24*run-.28*grip+.22*load,-s*(scoop?.54:.09+.13*load),s*(scoop?-.42:-.06+.07*run+greet*.37*sin(t*10)))
   if(relaxing>.001){
    hand.quaternion.slerp(easyWrist(this,k,s,elbow,hand,freeArm,gait),relaxing)
    fk(hand)
   }
   if(perch>0&&s<0){
    const target=Q().copy(hand.parent.net).invert().multiply(Q().setFromEuler(euler.set(-.971,.681,-.39,'YXZ')))
    hand.quaternion.slerp(target,perch);fk(hand)
   }
   if(pointUp>0&&s<0){
    const target=Q().copy(hand.parent.net).invert().multiply(Q().setFromEuler(euler.set(-2.163,.28,-.48,'YXZ')))
    hand.quaternion.slerp(target,pointUp);fk(hand)
   }
   if(take||jump&&jump.clock<.174){
    const from=take?take[k].wrist:jump.wrists[k]
    const w=take?take.go:ramp(0,.172,jump.clock)
    const aim=take?elbow.net.clone().multiply(easyWrist(this,k,s,elbow,hand,freeArm,gait)):hand.net
    const prior=take&&!state.swing?take[k].low:!take&&jump?.arms[k].sweep?jump.arms[k].low:null
    const base=prior?Q().setFromUnitVectors(prior,hand.here.clone().sub(elbow.here).normalize()).multiply(from):from.clone()
    const to=base.slerp(aim,w)
    hand.quaternion.copy(elbow.net).invert().multiply(to);fk(hand)
   }
   if(state.skyward){state.skyward.hand(k,hand);fk(hand)}
   if(hold){
    const q=Q().copy(hand.parent.net).invert().multiply(resting)
    hand.quaternion.slerp(q,hold.strength);fk(hand)
   }
   if(hold?.relax?.(hand,elbow,hold))fk(hand)
   if(this.mounting){mountRotation(this,'hand'+k,hand,hold?.strength??state.gripStrength,hold?.rotation);fk(hand)}
   if(role!=='bal')accompany(arm,elbow,hand,time,dt,hold?.strength||state.hands?.strength||0)
   else{
    // At a glancing pass the body can turn away faster than the wrist
    // can unroll. Carry the last two arm directions through the release.
    // Once he actually grabs a hold its exact constraint takes priority.
    const brace=state.bracing&&hold?.side==='climb'&&!state.contacts
    if(brace)arm.parting=time
    const release=!hold&&!grip&&!state.hands&&time>arm.parting&&time-arm.parting<.211
    const follow=brace||release
    accompany(arm,elbow,hand,time,dt,follow?(hold?.strength||0):1)
   }
   for(const digit of ['index','middle','ring','pinky','thumb']){
    const reach=clamp(curl+(digit==='pinky'?.25:digit==='ring'?.16:0)*(hold?.side==='fawn'?1.-.86*hold.strength:hold?.side==='prayer'?1.-hold.strength:1))*(digit==='index'&&s<0?1-max(pointUp,perch):1)
    for(let i=1;i<=3;i++){
     const ph=b[digit+i+k]
     if(!ph)continue
     if(digit==='thumb'){
      const cup=hold?.side==='fawn'?hold.strength:0
      const inward=cup*(hold?.thumbIn||0)*(i===3?.083:1)
      // Let the thumb ease out of its web under the perched butterfly.
      const bend=s<0?mix(reach,.314,max(pointUp,perch)):reach
      ph.rotation.set(.26*bend+.076*cup+.076*inward,s*(.39*bend+.038*cup+.163*inward),s*(-.2-.034*cup+.115*inward))
     }
     else ph.rotation.set(.3*reach,-s*reach*(i===1?.59:1.07),-s*reach*.54)
     state.skyward?.fingers(k,digit,i,ph)
     if(hold?.fingers)ph.quaternion.slerp(hold.fingers[digit][i-1],hold.fingerWeight??hold.strength)
     if(i===1&&hold?.side==='prayer')bringFingers(ph,digit,resting,s,hold.strength,state.nod||0)
    }
   }
   if(role==='bal')skirtClear(this,arm,elbow,hand,k,s,time,dt,hold?.strength??(state.hands?.[k]?state.hands.strength??1:0),hold?.side)
   if(role==='bal')strokeVelocity(arm,elbow,hand,time,!hold&&ground&&running>.147&&relaxing>.928&&!state.hands&&!state.action)
   half(b['shoulderHalf'+k],arm);half(b['elbow'+k],elbow)
   half(b['foreArmTwistA'+k],hand,.34);half(b['foreArmTwistB'+k],hand,.69)
  }
  for(const dir of ['F','B'])for(let i=0;i<3;i++){
   const j=b['sash'+dir+i]
   if(!j)continue
   const swing=run*(.24*sin(TAU*phase-.6*i)+.092)+.041*sin(t*3.1-i)
   j.rotation.x=(dir==='F'?-1:1)*(.08+swing+leap*.36+.25*squat)
   j.rotation.z=(.07+.10*run)*cos(t*3+i*.94)+.16*lean
  }
  if(role==='bal'&&b.fan0&&b.fan1)flutter(this,time,dt,run,squat,leap,state.mantle,state.contacts?.profile)
  else if(b.fan0)b.fan0.rotation.x=-.14*run-.15*squat
  const swing=state.swing
  const v=atVine&&swing?{
   p:this.modelPoint(atVine),
   up:swing.dir.clone().negate().applyQuaternion(root.quaternion.clone().invert()),
   wrap:swing.wrap,grip:swing.clasp,reach:swing.flight,duration:swing.duration,age:swing.age,slip:swing.exit?.age||0
  }:state.pastVine?{
   p:this.modelPoint(state.pastVine.p),
   up:state.pastVine.up.clone().applyQuaternion(root.quaternion.clone().invert()),
   released:true
  }:null
  if(this.seedStrand)this.seedStrand.rotation.x=.021*(run*sin(time*12)+leap)
  if(this.skirt)this.skirt(sit,b,t)
  this.squall=state.savedByFriend
  this.balanceTail=damp(this.balanceTail||0,state.balanceTail||0,11.31,dt)
  this.counterTurn=damp(this.counterTurn||0,state.counterTurn||0,9.12,dt)
  this.tail?.pose(t,dt,b.hips.here,b.hips.net,run,lean,leap,sit,load,v,twist,max(flight,state.sail?.free||0),state.tailEase||0,grip,work,state)
  const eyeTime=(t+.22+sin(t*.71)*.4+sin(t*.28)*.29)%3.86
  const rush=drive*(1.-leap)*(.67+.33*sin(t*4.631))
  face.blink=max(.104*rush,state.blink||0,ramp(0,.072,eyeTime)*(1-ramp(.109,.201,eyeTime))*(1.-(state.attending||0)))
  face.gx=damp(face.gx,clamp((state.gazeX??lookX*.16)+.022*sin(t*2.31),-.28,.28),24,dt)
  face.gy=damp(face.gy,clamp((state.gazeY??-lookY*.19)+.015*sin(t*1.8),-.23,.22),24,dt)
  face.joy=damp(face.joy,state.joy??(.28+.26*run+.104*drive*breath+.34*joy+.25*leap+.12*greet),7.6,dt)
  face.ask=damp(face.ask,state.browBeat??state.ask??(ask+.43*curious+.15*sin(t*2.1)),9,dt)
  face.wide=damp(face.wide,state.wide??(rise*.8+.39*leap),8,dt)
  const speaking=state.speech
  face.open=damp(face.open,speaking?clamp(speaking.opening*1.14):(state.open??.12*run+.203*rush+.14*leap+.17*joy),speaking?53:21,dt)
  face.round=damp(face.round||0,speaking?.round??state.purse??0,47,dt)
  if(role==='bal')blendExpression(face,state,dt)
  this.pendants?.update(time,dt)
  this.tresses?.step(time,dt,state.flight)
  face.pose(t,run+leap)
  this.special?.(t,dt,state)
  this.plumage?.(t,dt,state)
  if(root.trim)root.trim.changed=true
  return this
 }
}
