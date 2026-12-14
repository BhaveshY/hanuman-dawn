import {V,Q,UP,PI,forward,clamp,sin,cos,abs,max,ramp,mix,flat,deltaAngle,direction,atan2,bell} from '../math.js'
import {grip} from './pannier.js'
import {clasp} from './clasp.js'
import {fk,reach,half} from './kinematics.js'

const angle=(a,target,y)=>{
 const p=a.root.position,dx=flat(p,target)
 return {lookY:atan2(p.y+a.eye-target.y-y,max(.165,dx)),lookX:deltaAngle(a.root.rotation.y,direction(p,target))}
}
function moment(o){
 const mode=o.mode
 const flight=mode==='spring'?clamp(o.elapsed/o.leap.flight):0
 const open=mode==='call'?ramp(.013,.529,o.elapsed):mode==='spring'||o.met>=0?1:0
 const close=mode==='spring'?ramp(.758,.998,flight):o.met>=0?1:0
 const heave=o.pulled,forward=bell((heave-.053)/.923)
 const impact=o.met>=0?Math.exp(-5.4*(o.now-o.met))*sin((o.now-o.met)*16.58):0
 const ease=mode==='recover'?ramp(.123,.598,o.elapsed):mode==='safe'?1:0
 return {mode,flight,open,close,heave,forward,impact,ease}
}
export function steady(j,state,hero){
 const o=j.canopy
 if(!o.involved||!o.active&&!o.saved)return
 const eye=o.friend.p,h=j.hero,d=eye.distanceTo(h)
 if(d>10.9||j.m.riding)return
 const bend=o.brace,look=angle(hero,eye,.617)
 const watch=o.active?max(bend,ramp(7.5,2.1,d)*ramp(1.7,.1,j.m.speed)):max(o.answer,ramp(3.35,.93,d)*ramp(1.132,.312,o.elapsed))
 if(o.answer>0){
  const k=o.answer,reply=bell((o.elapsed-.532)/1.754)*k
  state.crouch+=.316*reply
  state.ask=.217+.391*reply
  state.joy=mix(.472,.873,reply)
  state.leanIn=(state.leanIn||0)+.089*reply
  state.gesture='ask';state.amount=reply*.493
  look.lookY-=.123*reply
 }
 state.lookX=mix(state.lookX||0,clamp(look.lookX,-1.16,1.16),watch)
 state.lookY=mix(state.lookY||0,clamp(look.lookY,-.73,.63),watch)
 if(bend<.001&&!o.close)return
 const {forward:s,impact,heave:k,ease,open,close}=moment(o)
 const lift=ramp(.21,.76,k),t=bell((k-.199)/.726),ready=ramp(.482,1,bend)
 const crouch=.688+.12*open+.31*impact+.27*close-.654*lift+.23*t
 state.crouch=mix(state.crouch,crouch,bend)
 state.leanIn=mix(state.leanIn||0,.221-.165*lift-.13*t+.072*impact,bend)
 state.arcTwist=-.256*bend*(1.-open)-.053*t
 state.ask=mix(state.ask||0,.54-.226*close+.39*ease,bend)
 state.joy=mix(.25,.919,ramp(.684,.99,k))
 state.wide=.293+.429*open-.22*t
 state.open=.113+.19*s+.083*impact
 state.quietTail=ready*.251
 state.lookY-=.314*bend*(1-.458*lift)
 state.atHip=0
 if(o.caught>.36){
  // Four alternating steps backwards. The stance foot stays in world
  // space if the player pauses the pull halfway through.
  const span=o.site.edge.z-h.z
  state.tug={u:clamp(span/1.041),edge:o.site.edge}
  state.crouch+=.327*bell((state.tug.u-.538)/.395)
  state.speed=0
 }
 state.bearing=bend
}
function pair(j,o,s){
 const {mode,flight,open,impact,close,heave:k,ease}=moment(o),h=j.hero,p=o.friend.p
 const end=ramp(.246,.811,k),strain=bell((k-.042)/.824)
 const met=o.met>=0?1:0,high=mode==='spring'?bell((flight-.08)/.891):0
 const key=s>0?'L':'R',child=s>0?'R':'L'
 const {large,small,offset,rotation}=clasp[key]
 // A frame shared by both wrists. Rotate the whole clasp as the smaller
 // shoulder rises. Never change the interlocking finger angles to gain reach.
 const line=V(-.075*s-.026-.096*end,mix(-.198,-.583,close)+.407*strain-.132*impact+.061*end,1).normalize()
 const tilt=Q().setFromUnitVectors(V(0,0,1),line)
 const wrist=V(-.016+.114*s-.043*end,.568+.051*end+.034*strain-.083*impact-.061*ramp(.0,.146,o.now-o.met)*met,.333-.069*end-.031*impact)
 if(s>0)wrist.z-=.006
 wrist.z+=.034*close*(met?Math.exp(-6.07*(o.now-o.met)):1)
 wrist.add(h)
 const factor=s<0?1:ramp(.045,.677,open)
 const weight=o.brace*factor*(1-ease)
 const pull=grip({p:wrist,q:tilt},'catch',key,V(),V(0,0,1),V(s,0,0),weight,.153)
 pull.at.setScalar(0)
 pull.pole=V(.74*s,-.894,-.308)
 pull.fingers=large;pull.fingerWeight=weight*close
 const locked=offset.clone().applyQuaternion(tilt).add(wrist)
 const reachFrom=p.clone().add(V(.074*s,.531-.054*high,-.048))
 const towards=locked.clone().sub(reachFrom).clampLength(0,.186).add(reachFrom)
 const aim=p.clone().add(V(.102*s,.493-.057*high,-.21)).lerp(towards,ramp(.47,.917,flight+met))
 aim.lerp(locked,ramp(.93,1,flight+met))
 const stretch=mode==='spring'?ramp(-.044,.427,flight):mode==='call'?ramp(o.jumpAfter-.201,o.jumpAfter,o.elapsed)*.27:met
 const strength=stretch*(1-ease)*(s>0?.971+.029*close:1)
 const paw=grip({p:aim,q:tilt.clone().multiply(rotation)},'catch',child,V(),V(0,0,-1),V(-s,0,0),strength,.129)
 paw.at.setScalar(0)
 paw.extension=mix(s>0?.953:.884,1,ramp(.962,1,flight+met))
 paw.pole=V(-s*.89,-.862,-.296)
 paw.fingers=small;paw.fingerWeight=strength*close
 return {pull,paw,delta:locked.sub(wrist)}
}
// The second wrist's centre is translated by the fitted offset. This
// makes their shared constraint the intersection of two spheres. Use
// the nearest of the two caps, or the circle where both arms extend.
function shared(at,a,r,b,s){
 const A=at.clone().sub(a).clampLength(0,r).add(a)
 if(A.distanceToSquared(b)<=s*s)return A
 const B=at.clone().sub(b).clampLength(0,s).add(b)
 if(B.distanceToSquared(a)<=r*r)return B
 const axis=b.clone().sub(a),d=axis.length()
 if(d<1e-7)return r<s?A:B
 axis.divideScalar(d)
 if(d>=r+s)return a.clone().addScaledVector(axis,r)
 const x=(r*r-s*s+d*d)/(2*d)
 const centre=a.clone().addScaledVector(axis,x)
 const dir=at.clone().sub(centre)
 return centre.addScaledVector(dir.addScaledVector(axis,-dir.dot(axis)).normalize(),Math.sqrt(max(0,r*r-x*x)))
}
function span(actor,k){
 const b=actor.b
 return (b['foreArm'+k].home.length()+b['hand'+k].home.length()-.003)*actor.scale
}
function place(actor,hold,point,w){
 const b=actor.b,k=hold.key,arm=b['upperArm'+k],low=b['foreArm'+k],hand=b['hand'+k]
 const wrist=hand.here.clone().lerp(actor.modelPoint(point),w)
 const q=hand.net.clone().slerp(actor.root.quaternion.clone().invert().multiply(hold.rotation),w)
 const pole=low.here.clone().sub(arm.here).normalize().lerp(hold.pole,w)
 reach(arm,low,hand,wrist,pole)
 hand.quaternion.copy(low.net).invert().multiply(q);fk(hand)
 half(b['shoulderHalf'+k],arm);half(b['elbow'+k],low)
 half(b['foreArmTwistA'+k],hand,.34);half(b['foreArmTwistB'+k],hand,.69)
}
export function joinHands(j,hero,pilu){
 const o=j.canopy,{close,ease}=moment(o)
 const w=ramp(.942,1,close)*ramp(.99,.068,ease)
 if(w<.001)return
 for(const sign of [-1,1]){
  const {pull,paw,delta}=pair(j,o,sign)
  const a=hero.local('upperArm'+pull.key),b=pilu.local('upperArm'+paw.key).sub(delta)
  const point=shared(pull.p,a,span(hero,pull.key),b,span(pilu,paw.key))
  place(hero,pull,point,w)
  place(pilu,paw,point.add(delta),w)
 }
}
export function offeredHand(j,state,small=false){
 const o=j.canopy
 if(!o.close)return
 for(const s of [-1,1]){
  const pairPose=pair(j,o,s)
  const hand=small?pairPose.paw:pairPose.pull
  if(hand.strength<.001)continue
  const holds=state.gripPoints??={}
  holds[hand.key]=hand
 }
}
export function endangered(j,a,state){
 const o=j.canopy,n=o.friend,b=o.branch,d=j.hero.distanceTo(n.p),age=o.elapsed
 const {mode,flight,impact,heave}=moment(o)
 const stable=['away','wind','offer','wait','call'].includes(mode)
 const strain=.062*sin(3.82*j.time)+.172*b.angular
 const launch=mode==='call'?bell((age-o.jumpAfter+.429)/.428):0
 const agree=mode==='call'?bell((age-.043)/.471):0
 const alert=ramp(11,2.328,d)
 const look=angle(a,j.hero,.958-.263*o.brace)
 const near=ramp(2.77,.57,d)
 const effort=bell((heave-.07)/.8)
 const soft=ramp(.758,.947,heave)
 const relief=bell((j.time-o.loose-.235)/1.769)
 const spring=bell((j.time-o.loose+.036)/.432)
 state.crouch=stable?.368+strain+.184*alert-.37*o.breath+.615*launch:.264*effort+.494*spring
 state.leanIn=stable?.207-.131*o.breath+.098*strain+.113*launch:mode==='spring'?.031:.06*effort+.061*relief
 state.gesture=mode==='safe'?'wave':''
 state.amount=mode==='safe'?bell((age-1.752)/1.498):0
 state.joy=.086+.137*o.breath+.648*soft+.193*relief
 state.ask=.611-.153*o.breath+.198*launch+.275*relief
 state.open=.109+.079*alert+.147*impact+.196*flight+.06*soft
 state.wide=.493+.281*alert+.213*launch-.386*soft
 state.lookX=clamp(look.lookX,-1.032,1.032)
 state.lookY=clamp(look.lookY-.24*state.leanIn,-.686,.472)-.12*near+.311*agree
 state.gazeY=-.047*near
 const flinch=bell((j.time-o.met+.073)/.215)
 state.blink=max(.934*flinch,.827*bell((j.time-o.loose-.18)/.198))
 state.ground=stable||mode==='recover'||mode==='safe'
 state.vy=n.vy;state.landing=0
 if(!state.ground){
  const approach=mode==='spring'?flight:1
  const age=o.met<0?0:max(0,j.time-o.met)
  state.savedByFriend={approach,age,heave,impact,edge:o.site.edge,level:q=>j.land.ground(q.x,q.z,j.hero.y+.58,.012)}
  state.landing=ramp(.493,.926,heave)
  if(mode==='spring')state.vy*=ramp(1.025,.746,flight)
 }
 state.speed=mode==='spring'?n.speed:0
 state.turn=stable?.21*sin(j.time*2.514)-.831*b.swing:.33*impact
 if(stable){
  state.groundAt=p=>b.ground(p.x,p.z)
  const centre=n.p
  const hand=(s,k)=>{
   const q=V(.305*s,.49+.061*sin(j.time*4.86+s*3)-.19*launch,.03+.057*s)
   if(s>0){
    const gesture=bell(((j.time*1.41)%4.66-.1)/1.75)*alert
    q.x-=gesture*.135;q.y+=.316*gesture
    q.z+=.063*gesture
   }else q.z-=.117*alert
   return q.add(centre)
  }
  state.hands={strength:.861,L:hand(-1),R:hand(1)}
 }
 offeredHand(j,state,true)
}


// In the first hiding place Jambu cups a hand to his mouth, almost
// whispering through the leaves. Tindu springs up with both arms aloft.
export function hiding(j,a,pose,h){
 const t=j.time,ta=h.time,rise=h.reveal,peep=h.peep
 const excitement=bell((ta-.179)/1.07)
 const watch=angle(a,j.hero,.81)
 const crouch=(1.-rise)*(1.067+.084*sin(4.33*t)-.46*peep)
 pose.crouch=crouch+.132*bell((ta-.013)/.417)
 pose.leanIn=.092*(1-rise)-.09*excitement
 pose.turn=.08*cos(4.83*t)-.14*peep
 pose.lookX=clamp(watch.lookX,-.94,.94)
 pose.lookY=clamp(watch.lookY-.297*pose.crouch,-.824,.516)
 pose.open=.072+.084*peep+.195*excitement
 pose.ask=.653+.286*peep-.481*rise
 pose.wide=.357+.574*peep+.37*excitement
 pose.joy=.269+.574*rise+.16*peep
 pose.blink=bell((ta-.04)/.142)
 pose.bough=true
 pose.groundAt=p=>j.land.ground(p.x,p.z,h.p.y+.185,.01)
 pose.gesture='wave'
 pose.amount=h.i===2?0:.734*bell((ta-1.534)/1.597)
 const f=forward(h.heading),side=forward(h.heading+PI/2)
 const calling=h.i===0?bell((ta-.012)/1.497):0
 const part=h.found?1.-ramp(.097,.577,ta):1
 const amount=max(part,calling)
 if(amount>.001){
  const left=h.p.clone().addScaledVector(side,.206).addScaledVector(f,.151)
  const right=h.p.clone().addScaledVector(side,-.19).addScaledVector(f,.167)
  left.y+=.383-.046*crouch+.027*sin(t*4.6)
  right.y+=.324-.031*crouch+.016*sin(t*5.2)
  if(calling>.001){
   const cheek=h.p.clone().addScaledVector(side,-.073).addScaledVector(f,.128)
   cheek.y+=.581-.083*crouch
   right.lerp(cheek,ramp(.07,.717,calling))
  }
  pose.hands={L:left,R:right,left:part,right:amount,strength:amount}
 }
 if(h.i===2&&h.found&&ta<2.433){
  const at={p:h.p,q:Q().setFromAxisAngle(UP,h.heading)}
  pose.gripPoints={}
  for(const s of [-1,1]){
   const age=ta+.069*s
   const reach=ramp(.251,.783,age)*ramp(2.261,1.377,age)
   if(reach<=0)continue
   const k=s===1?'L':'R'
   const clap=cos(age*9.382-.361)
   const tip=V((.207+.032*clap)*s,.692-.038*clap,.092+.023*sin(age*12.022))
   const tangent=V(s*(.161+.377*clap),1,.122)
   const raise=grip(at,'cheer',k,tip,tangent,V(-s,.19,.107),reach,.088)
   raise.pole=V(.816*s,-.578,-.775)
   pose.gripPoints[k]=raise
  }
 }
}

export function hearFriend(j,hero,state){
 const h=j.canopy.hiding.scene
 if(!h||j.m.riding||h.distance>6.36)return
 const look=angle(hero,h.p,.591)
 const attention=ramp(.12,.449,h.time)*ramp(2.263,1.371,h.time)*ramp(1.919,.773,abs(look.lookX))
 state.lookX=mix(state.lookX||0,clamp(look.lookX,-1.13,1.13),attention)
 state.lookY=mix(state.lookY||0,clamp(look.lookY,-.58,.636),attention)
 state.joy=mix(state.joy||0,.963,attention)
}

// Lifting through the pass. The throw starts on the actual basket ears.
// Continue in the runner's chest frame, so switching sides on a bend
// never swaps the wrists. Fingers open as the load leaves the hands.
export function relay(j,a,pose,i,old,lastPitch){
 const n=j.troop[i],move=j.animation
 if(move?.tag===i&&j.lane===i&&j.part==='tag'){
  const u=clamp((j.time-move.when)/(move.duration*move.mark))
  pose.crouch+=.142*bell(u)
  pose.leanIn=.065*bell(u)
  pose.lookY=mix(pose.lookY,-.106,u)
  return
 }
 const returning=i===2&&lastPitch!=null
 const t=returning?j.time-lastPitch:j.timeIn+(j.dt||0)
 if(!returning&&(!j.race?.from||i!==j.lane-1)||t<0||t>=.756)return
 const reach=1-Math.exp(-max(0,t)*17.2)
 const drop=ramp(.258,.716,t),release=1.-ramp(.42,.751,t)
 const face=angle(a,returning?j.hero:j.troop[i+1].p,returning?.733:.482)
 pose.leanIn=.146*bell(t/.653)
 pose.lookX=mix(pose.lookX,clamp(face.lookX,-.94,.94),release)
 pose.lookY=mix(pose.lookY,clamp(face.lookY-.216*bell(t/.575),-.632,.327),release)
 pose.gesture='';pose.amount=0;pose.gripPoints={}
 if(returning){
  pose.open=.277+.192*bell(t/.51)
  pose.joy=.939
 }
 const at={p:n.p,q:a.root.quaternion}
 for(const s of [-1,1]){
  const k=s===1?'L':'R'
  const side=s*(.162-.028*reach+.052*drop)
  const high=a.scale*(1.015+.236*reach-.292*drop)+.073
  const forward=a.scale*(.456+.108*reach-.147*drop)-.0299
  const tangent=V(s*(.264-.348*reach),.214+.615*reach-.751*drop,.94)
  const thumb=V(s*(.191-.613*reach),.944-.18*reach,-.268-.379*reach)
  const arm=grip(at,'relay',k,V(side,high,forward),tangent,thumb,release,mix(.478,.094,reach))
  arm.pole=V(.846*s,-.921,-.467)
  if(old?.[k]){
   const was=old[k]
   const launch=was.p.clone().addScaledVector(UP,reach*(returning?.079:.068))
   arm.p.lerp(launch,was.strength)
   arm.rotation.slerp(was.rotation,was.strength)
   arm.pole.lerp(was.pole,was.strength)
   arm.fingers=was.fingers;arm.fingerWeight=was.fingerWeight
  }
  pose.gripPoints[k]=arm
 }
}
