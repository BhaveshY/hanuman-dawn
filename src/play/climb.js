import {V,PI,UP,forward,direction,flat,clamp,sin,min,max,sqrt,abs,hypot,atan2,damp,spline,deltaAngle,bell,ramp,mix,projectXZ} from '../math.js'
import {foothold,amongForks,catchPalm} from './bark.js'
import {besideFork,overFork,sideVault,leaveFork} from './perch.js'
import {floorWater} from './land.js'

const normal=angle=>forward(angle)
const gaitNames=['L','R','l','r']
const sign=key=>key==='L'||key==='l'?1:-1
const hand=k=>k==='L'||k==='R'
const pair=k=>sign(k)*(hand(k)?1:-1)
const outward=(theta,p)=>forward(theta,p)
const gripSide=k=>(hand(k)?.139:.104)*sign(k)
const gripLevel=k=>hand(k)?.884:.178
const span=.222

// On a trunk, a step is measured along the path the child chose.
// The contacting foot and opposite hand own world-space anchors until
// the other pair lands. Reversing, hanging and changing direction do not
// scroll an animation underneath a planted palm.
export class Holds {
 constructor(profile){
  this.profile=profile
  this.contacts={}
  this.pace=0;this.next=1;this.cycle=0;this.travel=0;this.shift=0
  this.events=0
 }
 reset(){
  this.active=null;this.pace=0;this.neutral=0
  for(const key of gaitNames){
   const f=pair(key)
   this.contacts[key]=this.profile.point(key,-.064*f,0)
   this.contacts[key].loaded=true
  }
 }
 step(dt,rise,along,power,emit){
  const ds=hypot(rise,along),profile=this.profile
  const dr=ds>.00001?rise/ds:0,dx=ds>.00001?along/ds:0
  this.travel+=ds
  this.pace=damp(this.pace,ds/dt,15,dt)
  if(!this.active&&ds>.0002&&power>.049){
   // Whichever hand trails the intended direction now goes first.
   let trailing=0
   for(const k of gaitNames){
    const ideal=profile.point(k,0,0),hold=this.contacts[k]
    const axis=forward(ideal.angle+PI*.5)
    const gap=ideal.p.clone().sub(hold.p)
    trailing+=pair(k)*(gap.y*dr+axis.dot(gap)*dx)
   }
   const side=abs(trailing)>.064?Math.sign(trailing):this.next
   let step=profile.span*(1-.363*abs(dx))
   if(profile.finish&&dr>.869){
    // End the last diagonal transfer on the braid before pressing up.
    // Avoid starting another pair for just a few millimetres of travel.
    const left=profile.finish()+ds
    if(left<.081){
     this.shift=damp(this.shift,0,14,dt)
     return
    }
    step=min(step,left)
   }
   this.active={side,d:0,step,from:{},to:{},dr,dx}
   this.next=-side
   for(const k of gaitNames){
    if(pair(k)!==side)continue
    this.active.from[k]=this.contacts[k]
    const forecast=step*(profile.span===span?1.279+.145*ramp(.11,.54,this.pace):1.105+.319*ramp(.13,.64,this.pace))
    this.active.to[k]=profile.point(k,forecast*dr,forecast*dx)
   }
  }
  const a=this.active
  if(a){
   // If the player hangs halfway through a reach the previous target
   // assumed a further half step of body travel. Find a reachable rest
   // hold and finish the motion from the current hand and heel.
   if(!a.rest&&power<.046&&a.d/a.step<.848){
    a.rest=true
    for(const k of gaitNames){
     if(pair(k)!==a.side)continue
     a.from[k]=this.contacts[k]
     a.to[k]=profile.point(k,.060*a.dr,.043*a.dx)
    }
    a.step=.121;a.d=0
   }
   // A diagonal pair finishes its move when the child changes course,
   // even while the other pair momentarily checks the body.
   a.d+=max(ds,dt*(power<.05?.94:.18+.45*power))
   const u=clamp(a.d/a.step)
   this.cycle+=ds/(profile.span*2)
   this.shift=damp(this.shift,a.rest?0:a.side*sin(PI*(u+clamp(.238*this.pace,.013,.26))),21,dt)
   for(const k of gaitNames){
    if(pair(k)!==a.side)continue
    const old=a.from[k]
    // Aim the reach up to the last part of the arc, then commit.
    if(!a.rest&&u<.395&&dx*a.dx+dr*a.dr<.91){
     const left=a.step*(1.424-u)*ramp(.006,.69,this.pace)
     const w=profile.point(k,left*(ds>.0001?dr:0),left*(ds>.0001?dx:0))
     a.to[k]=w
    }
    const finish=a.to[k]
    const s=hand(k)?ramp(0,.976,u):ramp(.036,1,u)
    const angle=old.angle+deltaAngle(old.angle,finish.angle)*s
    const lift=bell(s)*(a.rest?.279:1)
    const p=old.p.clone().lerp(finish.p,s)
    // Roll off the cord before travelling up it. Avoid adding more
    // height at mid-stride, where the knee already has room.
    const peel=profile.strands?lift*(1.+(hand(k)?.738:1.524)*(1.-lift)**2):lift
    p.addScaledVector(outward(angle),peel*(hand(k)?.069:profile.strands?.073:.05))
    p.y+=lift*(hand(k)?.024:.053)
    const loaded=s>=.9999
    if(loaded&&!this.contacts[k].loaded&&a.d/a.step<=1.56){
     this.events++
     emit(hand(k)?'grip':'step',p,{mat:'bark',side:sign(k),energy:clamp(.19+.222*this.pace,.24,.68),climbing:true})
    }
    const n=(old.n?.clone()||outward(old.angle)).lerp(finish.n||outward(finish.angle),s).normalize()
    const toeAngle=finish.toeAngle==null?undefined:old.toeAngle+deltaAngle(old.toeAngle,finish.toeAngle)*s
    if(!loaded&&toeAngle!=null&&lift>.001){
     const trunk=profile.wood
     if(profile.strands&&lift<.81){
      const space=toeClearance(profile.strands,p,toeAngle-PI,sign(k),toeAngle)
      p.addScaledVector(normal(toeAngle-PI),clamp(space+.002,0,.026)*ramp(0,.063,lift))
     }else if(!profile.strands&&trunk){
      // The chord between footholds can run through a flute even
      // above the roots. Keep both ends of the step on their marks.
      const space=toeClearance(trunk,p,angle,sign(k),toeAngle)
      p.addScaledVector(normal(angle),clamp(space+.003,0,.056)*ramp(0,.114,lift))
     }
    }
    this.contacts[k]={p,angle,n,loaded,reach:lift,toeAngle}
   }
   if(u===1)this.active=null
  }else this.shift=damp(this.shift,0,9,dt)
 }
}

// The big toe is 27 mm inboard of the foot pivot. Check it and
// the outer pads on the same piece of wood before accepting the
// contact. A ray through the centre alone misses deep grooves.
const toePads=[
 [-.038,.002,-.012],[-.031,.004,-.004],[-.026,.004,-.001],[-.015,.005,-.001],
 [-.002,.003,-.002],[.004,.005,-.001],[.007,.005,-.002],
 // The upper surfaces of the curled big toe and instep clear a
 // raised binding even when the sole itself is below the knot.
 [-.026,.018,-.019],[-.016,.016,-.016],[-.034,.027,-.051],[-.026,.03,-.032],
 [.018,.007,-.007],[.023,.006,-.006],[.035,.006,-.015],[.042,.006,-.016],[.053,.005,-.023],[.059,.006,-.025],
 [.063,.006,-.032]
]
// A binding can hook the upper outside edge of the foot before the
// pads reach the core. Fit this part of the instep on the braid too.
const braidPads=toePads.concat([[-.015,-.003,-.006],[.038,.011,-.019],[.034,.022,-.048],[.026,.009,-.038]])
function setFoot(tree,contact,angle,s){
 const {p,n}=contact
 const yaw=contact.toeAngle=angle+PI+clamp(deltaAngle(angle,atan2(n.x,n.z)),-.474,.474)+s*.036
 const edge=toeClearance(tree,p,angle,s,yaw)
 const binding=tree.kind==='braid'
 const roll=binding?.0025*ramp(.016,.043,edge):0
 p.addScaledVector(normal(angle),clamp(edge+.0015+roll,-.009,binding?.081:.042))
 return contact
}
function toeClearance(tree,p,angle,s,yaw){
 const out=normal(angle),cross=forward(angle-PI*.5)
 const tip=V(),surface=V(),center=V()
 let edge=-.012
 for(const [x,y,z] of tree.kind==='braid'?braidPads:toePads){
  // The ankle rocks on the pads as the leg extends. Fit the midpoint
  // of that roll, including the second and third toes over narrow ridges.
  tip.set(s*x,y*.981-z*.193,z*.981+y*.193).applyAxisAngle(UP,yaw).add(p)
  tree.center(tip.y,center)
  const dx=tip.x-center.x,dz=tip.z-center.z
  const side=dx*cross.x+dz*cross.z
  if(!tree.bark(angle,tip.y,side,dx*out.x+dz*out.z+.079,surface))continue
  edge=max(edge,(surface.x-tip.x)*out.x+(surface.z-tip.z)*out.z)
 }
 return edge
}
// Fit the open hand after finding the local tangent. The ridge that
// set the tangent may fall between the fingers. These are the thumb,
// finger pads and heel of the deformed grip in that plane, in metres.
const palmPads=[
 [-.051,.006,.031],[-.047,.008,.033],[-.043,.004,.032],[-.04,.002,.031],
 [-.04,.008,.031],[-.037,-.001,.027],[-.013,.061,.022],
 [-.011,.054,.024],[.016,.063,.026],[.027,.044,.034],[.032,.046,.036],[.034,.049,.033],
 [.038,.021,.033],[.041,.018,.033],[.043,.018,.032],[-.001,-.048,.016],[.014,-.05,.014]
]
export function setPalm(tree,contact,s){
 const {p,n,angle}=contact,side=V().crossVectors(n,UP).normalize()
 const up=V().crossVectors(side,n),out=normal(angle)
 const tip=V(),surface=V(),center=V()
 let edge=-Infinity
 for(const [x,y,z] of palmPads){
  tip.copy(p).addScaledVector(side,s*x).addScaledVector(up,y).addScaledVector(n,.036-z)
  tree.center(tip.y,center)
  const dx=tip.x-center.x,dz=tip.z-center.z
  const across=dz*out.x-dx*out.z
  if(!tree.bark(angle,tip.y,across,dx*out.x+dz*out.z+.079,surface))continue
  edge=max(edge,surface.sub(tip).dot(out))
 }
 if(Number.isFinite(edge))p.addScaledVector(out,clamp(edge+.0015,-.018,.027))
 return contact
}
function treeProfile(a){
 return {wood:a.o,strands:a.stem,span:a.stem?span:.168,finish:a.stem?()=>max(0,a.upper-a.y):null,point(key,rise,around){
  const tree=a.stem||a.o
  const arm=hand(key),s=sign(key)
  const phi=a.angle+around/max(.371,a.distance)
  const steep=ramp(.146,.329,a.lean||0)
  // The final step ends under the hips. Its old prediction assumed
  // another stride past the lip, bringing the heel to the waistband.
  if(a.stem&&!arm)rise=min(rise,a.upper-a.y+.028)
  const height=a.y+gripLevel(key)+rise-(arm?.126:0)*steep
  const fwd=forward(phi),left=forward(phi-PI*.5)
  const ctr=tree.center(a.y+.6).addScaledVector(fwd,a.distance)
  const h=arm?.816:.466,d=arm?.067+.352*(a.lean||0):0
  const socket=ctr.clone().setY(a.y+h+rise*.58).addScaledVector(left,s*(arm?.116:.069)).addScaledVector(fwd,-d)
  const side=gripSide(key)*(a.stem?(arm?.812:1.074):1)
  let score=Infinity,best
  function trial(dv,ds){
   const y=clamp(height+dv,tree.minY+.011,a.stem?a.o.root.y-.128:tree.top+.203)
   const across=arm?s*clamp(abs(side)+ds,.101-.045*steep,.157):side+s*ds
   const p=tree.bark(phi,y,across)||tree.anchor(phi,y,across)
   const dx=p.x-socket.x,dz=p.z-socket.z,dy=(p.y-socket.y)-(arm?.048:-.045)
   const angle=direction(tree.center(y),p)
   const x=dx*left.x+dz*left.z
   const z=-dx*fwd.x-dz*fwd.z
   const span=hypot(x,max(0,z-(arm?.017:.104)),dy)
   const gap=max(0,span-(arm?.246:.382))
   const obstacle=a.stem?0:4*max(0,(arm?.128:.096)-amongForks(tree,p,.087))
   const preference=obstacle+3.63*gap+.514*abs(x-.012*s)+.21*abs(z-(arm?.178:.261))+.35*abs(dv)+.174*abs(ds)+max(0,.098-z)*2
   if(preference<score){score=preference;best={p,angle}}
  }
  trial(0,0)
  if(score>.039){
   for(const across of [-.058,.061])trial(0,across)
   if(score>.056){
    const shift=arm?-.042:.027
    for(const across of [0,-.071,.086])trial(shift,across)
    if(score>.091)for(const across of [0,-.092,.096])trial(-shift,across)
   }
  }
  const ready=tree.fit(best,arm)
  if(arm)return a.stem?ready:setPalm(tree,ready,s)
  return setFoot(tree,ready,phi,s)
 }}
}

// Find a high point on a real bough near the climber. A guide branch
// from the story and a naturally grown fork share the same exit.
export function perch(m,a=m.attach){
 const tree=a.o,l=m.land
 let best=null,score=Infinity
 function consider(o,p){
  if(o===a.source&&m.age<1.17)return
  const x=p.x,z=p.z,y=l.platform(o,x,z,.02)
  const dy=y-m.p.y
  if(!isFinite(y)||dy<.178||dy>1.438)return
  p.y=y
  const center=tree.center(y),angle=direction(center,p)
  const side=abs(deltaAngle(a.angle,angle))
  if(side>(o.fork?1.237:1.078))return
  const d=flat(m.p,p)
  const space=flat(p,center)-tree.radius(angle,y+.61)
  if(d>(o.fork?1.571:1.221)||space<.34)return
  const others=l.get(x,z).boughs
  for(const q of others)if(o!==q&&foothold(q,x,z,y+1.191,.094,y+.081)>y)return
  const trial=tree.center(y+.6).lerp(p,.83);trial.y=y+.136
  if(amongForks(tree,trial,.957)<.051)return
  const rating=.36*d+.54*abs(dy-.721)+side*.249+.87*abs(space-.658)
  if(rating<score){score=rating;best={o,p,angle,dy}}
 }
 for(const o of tree.boughs){
  if(o.hi<a.y+.12||o.low>a.y+1.438)continue
  for(const q of o.rails){
   const p=q.p.clone().lerp(q.q,.56)
   consider(o,p)
  }
 }
 for(const o of l.get(m.p.x,m.p.z).rooms){
  if(o.type!=='limb')continue
  const p=m.p.clone().addScaledVector(forward(a.angle),.264)
  const k=clamp(projectXZ(p,o.a,o.b))
  const near=o.a.clone().lerp(o.b,k)
  if(flat(near,p)<o.r+.67){
   consider(o,near.clone())
   const v=p.clone().sub(near);v.y=0
   consider(o,near.add(v.clampLength(0,max(0,o.r-.199))))
  }
 }
 return best
}

// Look half a reach ahead, so a crown forks around the shoulders. The
// climber favours the side already chosen by the player's stick.
function throughForks(a,dy,dt){
 const tree=a.o
 const d=a.distance
 if(!tree.overhang.length||dy===0)return 0
 const base=a.y+(dy>0?.288:-.307)
 const ahead=tree.center(base+.682)
 const test=(shift)=>{
  const phi=a.angle+shift
  const point=forward(phi,d).add(ahead)
  point.y=base+.073
  const gap=amongForks(tree,point,1.112)
  if(gap>.59)return gap
  point.addScaledVector(forward(phi),-.262)
  return min(gap,amongForks(tree,point,1.028)+.033)
 }
 const nearest=test(0)
 if(nearest>.326){a.bend=0;return 0}
 let best=0,score=min(nearest,.326)
 for(const i of [1,-1,2,-2,3,-3,4,-4]){
  const phi=.121*i/d
  if(abs(phi)>1.21)continue
  const clearance=test(phi)
  const target=min(.326,clearance)-.01*abs(i)
   +Math.sign(i)*(.029*(a.bend||0)+.044*clamp(a.side,-1,1))
  if(target>score){best=phi;score=target}
 }
 if(best)a.bend=Math.sign(best)
 const shift=clamp(best,-1.33*dt/d,1.33*dt/d)
 return shift*ramp(.318,.186,nearest)*ramp(.077,.61,abs(a.cling))
}

function treeStand(m,a,dt){
 const tree=a.stem||a.o,y=a.y,angle=a.angle,ctr=tree.center(y+.6)
 const dir=normal(angle)
 let range=0,weight=0,lower,upper
 // Maintain spacing for the hips, shoulders and nose. Buttresses widen
 // the lower section, palms get narrower as they climb.
 for(const [delta,w] of [[.23,.09],[.56,.19],[.82,.46],[1.02,.26]]){
  const p=tree.bark(angle,y+delta)
  if(!p)continue
  const d=(p.x-ctr.x)*dir.x+(p.z-ctr.z)*dir.z
  if(delta===.23)lower=d
  if(delta===.82)upper=d
  range+=w*d;weight+=w
 }
 const raw=weight?range/weight:tree.r
 // If the trunk leans away, the feet reach a nearer surface than
 // the hands. Keep the pelvis clear of it and lean in at the waist.
 const tilt=clamp(((lower??raw)-(upper??raw))*.89,-.177,.318)
 a.lean=a.lean===undefined?tilt:damp(a.lean,tilt,13,dt)
 const r=max(raw+.315+.472*tilt-.024*ramp(.139,.32,tilt),(upper??raw)+.214)
 a.distance=a.distance===undefined?r:damp(a.distance,r,19,dt)
 const k=ramp(0,a.mounted,m.age)
 const out=ctr.addScaledVector(dir,a.distance)
 out.y=y
 m.p.copy(a.start).lerp(out,k)
 // Let the body travel through the catch. The lead wrist was captured
 // in world space, so the shoulders take the weight as the legs settle.
 if(a.fall){
  const u=clamp(m.age/a.brake)
  m.p.y+=a.fall*(k-(1-(1-u)**3))-.017*bell(m.age/.186)*ramp(0,.204,a.fall)
 }
 m.yaw=a.heading+deltaAngle(a.heading,angle+PI)*k
 m.climb=.001+a.holds.cycle
 a.strength=ramp(.015,a.mounted*.86,m.age)
 if(!a.stem&&!a.perching){
  const best=perch(m,a)
  if(best)a.offerUntil=m.age+.163
  if(best||!a.bough||m.age>a.offerUntil||a.bough.p.y-m.p.y<.021||flat(m.p,a.bough.p)>1.674)a.bough=best
 }
}
export function catchTree(m,choice){
 if(!choice||m.mode!=='free'||m.treeDelay>0)return false
 const {tree,angle}=choice
 const old=m.ground
 if(old)m.returnHere()
 m.begin('tree',tree)
 const a=m.attach
 a.source=(old&&m.foot.room?.fork)?m.foot.room:null
 a.angle=angle
 const bottom=old?m.p.y:max(tree.minY,floorWater(m.p.x,m.p.z,m.land.rise)-.091,
  m.land.ground(m.p.x,m.p.z,m.p.y+.016,.114))
 a.fall=old?0:min(clamp(-a.vel.y*.029,0,.257),max(0,m.p.y-bottom))
 a.brake=clamp(3*a.fall/max(.15,-a.vel.y),.071,.153)
 a.y=clamp(m.p.y+.016-a.fall,tree.minY,tree.top-.87)
 a.mounted=clamp(.213+abs(deltaAngle(m.yaw,angle+PI))*.075+abs(choice.gap-.291)*.13,.221,.442)
 a.cling=0;a.side=0;a.strength=0;a.floor=m.p.y;a.lockout=old
 a.holds=new Holds(treeProfile(a))
 treeStand(m,a,0)
 a.holds.reset()
 if(m.bracing?.tree===tree&&m.bracing.alignment>.186&&m.bracing.gap<.607){
  const first=sin(angle+PI-a.heading)>.108?'L':'R'
  const grip=catchPalm(m.bracing,a.start.y,a.heading,old,sign(first))
  if(grip?.arrival>.577&&grip.p.y-a.y<1.097&&amongForks(tree,grip.p,.071)>.061){
   grip.loaded=true;a.holds.contacts[first]=setPalm(tree,grip,sign(first))
   a.first=first;a.firstWeight=grip.arrival
  }
 }
 m.lean=0;m.spin=0;m.takeoff=null;m.reaching=null;m.vault=0;m.soar=0;m.landBeat=0
 m.grabs++;m.emit('catch',choice.surface)
 return true
}
function release(m,a,input,kick){
 const outward=forward(a.angle),side=forward(a.angle+PI/2)
 const across=clamp(input.across||0,-1,1)
 const up=clamp(input.up||0,-1,1)
 const down=up<-.5
 const speed=kick?(down?2.54:input.run?5.94:4.378):1.24
 const dir=outward.multiplyScalar(1-.572*abs(across)).addScaledVector(side,across*.94).normalize()
 m.v.copy(dir).multiplyScalar(speed)
 m.v.y=kick?(down?1.57:7.34+.63*max(0,up)+.17*max(0,a.cling)):min(0,a.cling*.63)
 m.mode='free';m.grace=0;m.ground=false;m.sinceLeap=0;m.age=0;m.attach=null
 m.climb=0;m.vault=0;m.treeDelay=.216;m.blockJump=.14;m.buffer=0;m.magnet=null
 m.facing=atan2(dir.x,dir.z);m.turnTime=.25;m.spin=(across<0?1:-1)*3.37
 m.fromTree={base:a.o.minY,tree:a.o,depart:m.p.clone(),high:m.p.y}
 m.homeY=m.p.y;m.wind=false
 if(kick){m.jumps++;m.emit('jump',m.p,{mat:'bark'})}
 m.takeoff={speed,at:m.age,vy:m.v.y,id:m.jumps,dismount:true}
}
function mounting(m,a){
 const {o,p,angle}=a.bough,tree=a.o,l=m.land
 const around=deltaAngle(a.angle,angle)
 const dir=around<0?1:-1
 const lip=p.clone()
 const near=m.p.clone().addScaledVector(forward(a.angle),-.058)
 let price=1e3
 if(o.fork)for(const r of o.rails){
  const q=r.p.clone().lerp(r.q,.52)
  const h=foothold(o,q.x,q.z)
  if(!Number.isFinite(h)||p.y-h>.42||h>p.y+.11)continue
  q.y=h
  if(flat(tree.center(h),q)<tree.radius(direction(tree.center(h),q),h)+.143)continue
  const cost=flat(near,q)+.19*abs(p.y-h)
  if(cost<price){lip.copy(q);price=cost}
 }
 else{
  const point=near.clone().lerp(p,.37)
  const h=l.platform(o,point.x,point.z,.022)
  if(Number.isFinite(h))lip.copy(point).setY(h)
 }
 const az=direction(tree.center(lip.y),lip)
 const roll=clamp(.366/max(.201,flat(lip,tree.center(lip.y))),.078,.891)
 let phi=a.angle+deltaAngle(a.angle,az+dir*roll)
 // Plant on the near quarter of the upper skin. A crest centre is
 // often just beyond a child's reach when arriving around the trunk.
 const nearEdge=lip.clone().lerp(near,min(.232,.063/max(.187,flat(lip,near))))
 const top=l.platform(o,nearEdge.x,nearEdge.z,.002)
 if(Number.isFinite(top)&&abs(top-lip.y)<.091)lip.copy(nearEdge).setY(top)
 let y=clamp(lip.y-.723,tree.minY,tree.top-.898)
 if(o.fork)({y,phi}=besideFork(a,o,lip,p,angle,dir))
 const duration=max(.132,hypot((a.angle-phi)*a.distance,y-a.y)*1.109)
 return {o,p,from:null,dir,lip,phi,y,angle,begin:a.angle,base:a.y,t:0,align:duration,length:.889+flat(p,m.p)*.135,u:0,narrow:!!o.fork,under:x=>o.fork?l.platform(o,x.x,x.z):l.ground(x.x,x.z,p.y+.219,.07)}
}
// The sound and the rig share the two instants the soles take weight.
export const braidStep={first:.592,second:.827}
// The last step up a braid is a press on a narrow lip. Offload
// the right hand first to let the right knee pass on the outside.
// Work in a local frame at the crest, including the actual approach
// slope and the height difference to the walkable upper branch.
function pullOver(m,b,u){
 const {root,dir,cross}=b.guide
 const approach=b.from.clone().sub(root)
 const z=approach.dot(dir),x=approach.dot(cross)
 const dz=b.p.clone().sub(root).dot(dir)
 const travel=spline([[0,z],[.16,z],[.295,mix(z,-.352,.24)],[.462,-.293],[.568,-.112],[.712,.063],[.87,dz-.023],[1,dz]],u)
 const lift=spline([[0,b.from.y-b.lip.y],[.146,-.763],[.29,-.65],[.424,-.421],[.545,-.178],[.628,-.064],[.759,.038],[.867,.05],[1,b.p.y-b.lip.y]],u)
 const shift=x*(1-ramp(.145,.535,u))+.033*bell((u-.246)/.323)-.052*bell((u-.55)/.295)+.018*bell((u-.81)/.19)
 m.p.copy(root).addScaledVector(dir,travel).addScaledVector(cross,shift)
 m.p.y=b.lip.y+lift
}
function vault(m,a,dt){
 const b=a.perching,at=b.p
 b.t+=dt
 if(!b.from){
  const k=ramp(0,b.align,b.t)
  const angle=mix(b.begin,b.phi,k),y=mix(b.base,b.y,k)
  a.holds.step(dt,y-a.y,(angle-a.angle)*a.distance,.94,m.emit)
  a.y=y;a.angle=angle;treeStand(m,a,dt)
  if(k<1)return
  b.start=m.yaw;b.from=m.p.clone();b.initial=a.holds.contacts
  b.lead=b.dir>0?'L':'R'
  b.contact=b.initial[b.lead]
  b.forward=b.braid?a.dir.clone():forward(direction(b.from,b.lip))
  b.near=b.forward.clone().negate()
  b.face=b.start+deltaAngle(b.start,b.angle)
  if(b.narrow&&!b.braid)overFork(b)
 }
 const u=b.u=clamp((b.t-b.align)/b.length)
 if(b.braid)pullOver(m,b,u)
 else{
  const brace=bell((u-.031)/.363)
  m.p.copy(b.from).lerp(at,ramp(.309,.894,u))
  m.p.y=mix(b.from.y,at.y,ramp(.225,.775,u))-.023*brace+.041*bell((u-.373)/.51)
 }
 const yaw=mix(b.start,b.face,ramp(.242,.89,u))
 // Bring the near shoulder around the lip while the outside limbs still
 // support the child. Ease into the stance without a planted 180° pivot.
 m.yaw=yaw
 if(b.narrow&&!b.braid)sideVault(m,b,u)
 a.strength=1-ramp(.369,b.braid?.723:.638,u)
 m.vault=0
 if(u>(b.normal?.288:.221)&&!b.caught){b.caught=true;m.emit('grip',b.lip,{mat:'bark',side:b.dir,energy:.5,climbing:true})}
 if(b.braid&&u>.31&&!b.second){b.second=true;m.emit('grip',b.braid.L,{mat:'bark',side:1,energy:.43,climbing:true})}
 if(u>(b.normal?.676:b.braid?braidStep.first:.642)&&!b.foot){b.foot=true;m.emit('step',at,{mat:'bark',side:b.dir,energy:.62,climbing:true})}
 if((b.braid||b.normal)&&u>(b.normal?.843:braidStep.second)&&!b.otherFoot){b.otherFoot=true;m.emit('step',at,{mat:'bark',side:b.normal?-b.dir:1,energy:.47,climbing:true})}
 if(u>=1){
  m.snap(at,m.yaw);m.foot=m.land.surface(at.x,at.z,at.y+.076,.027)
  m.homeY=m.p.y=m.foot.y;m.returnHere()
  m.landBeat=0;m.treeDelay=.135;m.blockJump=.046
  leaveFork(m,b)
  m.emit('top',m.p,{tree:a.o,o:b.braid?a.o:null,energy:.34,mat:'bark'})
 }
}
export function climbTree(m,dt,input){
 const a=m.attach,tree=a.o
 if(a.perching){vault(m,a,dt);return}
 const enter=ramp(a.mounted*.518,a.mounted,m.age)
 const up=clamp(input.up||0,-1,1),across=clamp(input.across||0,-1,1)
 const speed=input.run?1.264:input.walk?.467:.856
 a.cling=damp(a.cling,up*speed*enter,up?18:33,dt)
 a.side=damp(a.side,across*(input.run?1.33:.872)*enter,across?19:33,dt)
 const old=a.y,prev=a.angle
 let allow=rateLimit(a)
 const radial=clamp(a.side/max(.271,a.distance),-2.27,2.27)
 a.angle+=clamp(radial*dt+throughForks(a,a.cling,dt),-2.27*dt,2.27*dt)
 a.y=clamp(a.y+a.cling*dt*allow,tree.minY,tree.top-.878)
 if(abs(a.cling)<.003)a.cling=0
 if(abs(a.side)<.003)a.side=0
 const ds=(a.angle-prev)*a.distance
 a.holds.step(dt,a.y-old,ds,hypot(up,across),m.emit)
 treeStand(m,a,dt)
 const ground=m.land.surface(m.p.x,m.p.z,a.y+.143,.047)
 const water=floorWater(m.p.x,m.p.z,m.land.rise)
 const floor=max(tree.minY,ground.y,water-.097)
 if(up<-.25&&a.y<=floor+.041&&m.age>a.mounted+.04){
  if(ground.y<floor-.166){release(m,a,input,false);return}
  const q=m.p.clone().setY(floor)
  m.snap(q,m.yaw);m.treeDelay=.327;m.blockJump=.084
  m.emit('land',m.p,{mat:'bark',energy:.38});return
 }
 if(m.age>.095&&input.reach){release(m,a,input,false);return}
 if(input.tap&&m.age>.062)a.jump=.157
 if(a.jump){
  a.jump=max(0,a.jump-dt)
  if(m.age<a.mounted*.689)return
  if(a.bough&&up>=-.087&&abs(across)<.42){
   a.perching=mounting(m,a)
  }else release(m,a,input,true)
 }
}
function rateLimit(a){
 const planted=a.holds.contacts
 let allow=1
 for(const key of gaitNames){
  const k=planted[key]
  if(!k.loaded)continue
  const high=k.p.y-a.y,arm=hand(key)
  const steep=ramp(.146,.329,a.lean||0)
  // A high, wide hand near a knot has less vertical reach than one
  // directly over the shoulder. Transfer to the lower arm before descending.
  let extra=0
  if(arm&&a.cling<0){
   const q=(a.stem||a.o).center(a.y+.6).addScaledVector(normal(a.angle),a.distance)
   const side=forward(a.angle-PI*.5)
   const contact=k.p.clone().sub(q)
   const across=contact.dot(side)-.111*sign(key)
   const depth=-contact.dot(normal(a.angle))-.295-.265*(a.lean||0)
   extra=clamp(.596*depth+.421*abs(across),0,.129)
  }
  const upper=arm?(a.stem?1.057:1.021)-.114*steep-extra:.391,lower=arm?.639-.126*steep:.011
  const span=a.cling<0?upper-high:high-lower
  allow=min(allow,mix(.091,1,ramp(.004,.069,span)))
 }
 return allow
}
export function treePose(m,state){
 const a=m.attach
 state.speed=0;state.climb=m.climb;state.action='climb';state.contacts=a.holds
 state.gripStrength=a.strength
 if(a.first&&a.strength<1&&!a.perching){
  state.firstPalm=a.first
  state.load=mix(a.firstWeight,1,ramp(0,.068,m.age))
 }
 state.lookY=mix(-.29,.49,ramp(-.04,-.84,a.cling))
 state.lookX=clamp(-a.side*.528,-.46,.46)
 state.joy=.32;state.lead=a.holds.shift
 state.perching=a.perching
 state.climbPower=a.cling
 state.climbTime=m.age
 state.leanIn=(.077+a.lean*1.194+.058*ramp(.139,.32,a.lean)-.034*ramp(-.26,-1.16,a.cling)+.075*ramp(.1,.77,abs(a.side)))*ramp(.01,.157,m.age)
 state.slope=a.lean;state.trunk=a.stem||a.o
 if(a.perching?.from){
  const {u,dir}=a.perching,k=bell((u-.157)/.843)
  state.mantle=a.perching;state.lead=dir*bell(u)
  state.crouch=1.42*k
  state.leanIn=a.lean*(1.-ramp(.127,.387,u))+.161*k-.046*(1-k)
  state.lookX=dir*bell(u)*.437;state.lookY=mix(-.246,.561,bell(u))
  state.ground=u>.664;state.speed=0
  if(a.perching.braid){
   // Lower the left shoulder towards its grip and swing the right
   // hip through. The planted hand stays within reach as the knee rises.
   const press=ramp(.411,braidStep.first,u)*(1-ramp(braidStep.first,.746,u))
   state.roll=-.309*press
   state.arcTwist=.308*press
   state.crossStep=-.033*press
   state.crouch=spline([[0,0],[.211,.076],[.352,.47],[.48,1.08],[.609,1.3],[.778,.871],[.873,.434],[1,0]],u)
   state.leanIn=(.077+a.lean*1.194)*(1-ramp(.173,.434,u))+.115*bell((u-.146)/.765)
   state.lookX=dir*bell(u)*.18
   state.lookY=mix(-.246,.454,bell((u-.093)/.902))
  }
 }
}


// The eight braids attach to known edges of the course. They share the
// hand planner with free trunks, but the last move uses both palms.
export function beginBraid(m,o){
 const was=m.ground
 m.approach=null
 m.begin('root',o)
 const a=m.attach
 a.dir=o.dir;a.stem=o.stem;a.angle=o.axis+PI;a.u=0
 a.floor=o.foot.y;a.upper=o.brace.R.y-.755
 a.y=clamp(was?a.floor:m.p.y,a.floor,a.upper)
 a.mounted=clamp(.242+abs(deltaAngle(m.yaw,o.axis))*.069+flat(m.p,o.entry)*.166,.239,.416)
 a.cling=0;a.side=0;a.strength=0
 a.holds=new Holds(treeProfile(a))
 treeStand(m,a,0)
 a.holds.reset()
 m.lean=0;m.spin=0;m.takeoff=null;m.reaching=null;m.vault=0;m.soar=0;m.landBeat=0
 m.emit('catch',a.holds.contacts.R.p,{mat:'bark',energy:.68})
}

// A grab pressed a stride early closes the last distance on foot.
// Keep friction and footfalls active, allow steering away to cancel.
export function approaching(m,dt,input){
 const a=m.approach,o=a.o
 const delta=o.entry.clone().sub(m.p).setY(0)
 const gap=delta.length()
 const dir=delta.normalize()
 a.t+=dt
 if(gap<.146||a.t>.48&&gap<.346||(!m.ground&&gap<.487)){
  beginBraid(m,o);return input
 }
 if(a.t>.82||gap>2.42||a.t>.07&&input.move.dot(dir)<-.658&&!input.grab){
  m.approach=null
  return input
 }
 const face=direction(m.p,o.entry),k=ramp(.563,.097,gap)
 return {...input,move:dir.multiplyScalar(clamp(gap*2.35,.221,.622)),tap:false,
  precise:true,face:face+deltaAngle(face,o.axis)*k,turnWeight:ramp(.71,.186,gap)}
}
export function climbRoot(m,dt,input){
 const a=m.attach,o=a.o
 if(a.perching){
  const b=a.perching
  vault(m,a,dt)
  a.u=.814+.186*b.u
  return
 }
 const force=clamp(input.up??0,-1,1)
 const raw=abs(force)>.167?force:clamp(input.move.dot(a.dir),-1,1)
 const up=input.jump&&raw>=-.2?1:raw
 const speed=input.jump||input.run?1.253:input.walk?.462:.832
 const enter=ramp(a.mounted*.599,a.mounted,m.age)
 a.cling=damp(a.cling,up*speed*enter,up?17:34,dt)
 if(abs(a.cling)<.003)a.cling=0
 const prev=a.y
 const dy=dt*a.cling*rateLimit(a)
 const tilt=flat(o.root,o.low)/max(.37,o.height)
 a.y=clamp(prev+dy/sqrt(1+tilt*tilt),a.floor,a.upper)
 a.holds.step(dt,a.y-prev,0,abs(up),m.emit)
 treeStand(m,a,dt)
 a.u=.814*clamp((a.y-a.floor)/(a.upper-a.floor))
 if(m.age>a.mounted+.054&&up<-.23&&a.y<=a.floor+.034){
  m.snap(o.entry,o.axis)
  m.rootDelay=.338;m.blockJump=.187
  m.emit('land',m.p,{mat:'bark',energy:.38});return
 }
 if(a.y>=a.upper-.00001&&up>.014){
  const p=o.landAt.clone()
  a.perching={o:o.branch,braid:o.brace,guide:o,p,dir:-1,lip:o.brace.R,angle:o.axis,begin:a.angle,phi:a.angle,
   base:a.y,y:a.y,t:0,align:.069,length:1.04+flat(p,m.p)*.145,u:0,
   under:x=>m.land.ground(x.x,x.z,p.y+.219,.07)}
 }
}
