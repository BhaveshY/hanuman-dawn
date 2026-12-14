import {catchPath,tossedFruit} from './mango-toss.js'
import {toss} from '../play/mango.js'
import * as T from 'three'
import {V,X,UP,Z,Q,PI,ramp,clamp,sin,cos,mix,max,rand} from '../math.js'
import {Form,group} from '../form.js'
import {grip} from './pannier.js'
import {spray} from '../world/leaf.js'

// A loose cradle. The index, middle and thumb are fitted against the actual
// skin in tools/fruit-fit.py. The fruit centre is offset from the palm.
const inHand=V(.05057,.0019,-.0129)
// Position the elbow using the palm + fruit as the end of the chain.
// Solving to a rotated wrist first can fold a child's hand back over the
// forearm when the hand comes over the rim. Here the two stay aligned.
function cradle(actor,grasp,p,rot,travel,arm,elbow,hand){
 const q=actor.root.quaternion
 const local=p.clone().sub(actor.root.position).applyQuaternion(q.clone().invert())
 const s=arm.here.clone().multiplyScalar(actor.scale)
 const upper=elbow.position.length()*actor.scale
 const lower=hand.position.length()*actor.scale
 const toFruit=V(-.050688,.00410,lower+.058876)
 const length=toFruit.length()
 const dir=local.sub(s)
 const distance=clamp(dir.length(),length-upper+.031,length+upper-.003)
 dir.normalize()
 const point=s.clone().addScaledVector(dir,distance)
 // Lead the toss with a low elbow and turn the palm up.
 const scoop=ramp(0,.64,travel)
 const pole=V(.74,-1.11,-.04-.12*scoop)
 pole.addScaledVector(dir,-pole.dot(dir)).normalize()
 const run=(upper*upper+distance*distance-length*length)/(2*distance)
 const joint=s.clone().addScaledVector(dir,run).addScaledVector(pole,Math.sqrt(max(.0000001,upper*upper-run*run)))
 const palm=point.clone().sub(joint).normalize()
 // Orient the thumb in the bend plane instead of spinning against
 // a fixed world axis that becomes parallel to the reaching forearm.
 const thumb=s.clone().sub(joint)
 thumb.addScaledVector(palm,-thumb.dot(palm)).normalize()
 thumb.applyAxisAngle(palm,mix(-.51,-1.17,scoop))
 const right=V().crossVectors(thumb,palm)
 const frame=Q().setFromRotationMatrix(new T.Matrix4().makeBasis(right,thumb,palm))
 rot.copy(q).multiply(frame).multiply(Q().setFromUnitVectors(toFruit.normalize(),Z))
 p.copy(point).applyQuaternion(q).add(actor.root.position)
 const final=grip({p,q:rot},'fruit','L',inHand,Z,UP,grasp.strength,grasp.curl)
 grasp.p.copy(final.p);grasp.rotation.copy(final.rotation)
 grasp.pole=joint.sub(s).normalize()
}
const fit=Q().setFromEuler(new T.Euler(.4149,.3744,.2152,'ZXY'))
const down=V(0,-1,0),turnOver=Q().setFromAxisAngle(X,PI)
const stemTip=V(-.0016,.0404,0)
const tilting=x=>Q().setFromAxisAngle(X,x)
const yaw=y=>Q().setFromAxisAngle(UP,y)
const place=(p,q,local)=>local.clone().applyQuaternion(q).add(p)
const hang=(f,t)=>f.p.clone().add(V(.014*sin(2.88*t+f.id),.003*cos(t*4.4+f.id),.011*sin(t*2.08+f.id*2)))
function stem(set,f){
 const r=rand(f.id*12+118),g=group(set.scene),twig=new Form(),blade=new Form()
 const top=f.twig||f.p.clone().add(V(.08,.375,.04))
 const length=top.distanceTo(f.p)-.034
 const tip=V(0,length,0)
 const bow=r(-.029,.029)
 twig.sweep([V(),V(.016,length*.32,bow),V(.007,length*.653,bow),tip],v=>.0062-.0036*v,0x82a238,{rows:8,sides:5})
 for(const s of [-1,1]){
  const o=V(.012,length*(s===1?.59:.41),bow)
  const ray=V(r(.44,1)*s,r(.08,.45),r(-1,1))
  spray(blade,o,ray,r(.097,.154),r(.018,.034),s===1?0x9eb62b:0x688f21,r(-.56,.72),r,.42,1,7)
 }
 // Close stems and their first two leaves are part of the interaction.
 // They must survive the cutaway used by the camera for distant foliage.
 const shoots=set.mat('sprigs',{double:true,surface:`
  float spine=1.-smoothstep(.011,.072,abs(uv.x-.5));
  base*=.82+.17*noise2(uv*vec2(26.,5.))+.4*spine;wrap=.27;gloss=.068;translucency=.51;
 `})
 twig.mesh(shoots,g);blade.mesh(shoots,g)
 g.name='Mango sprig'
 const bough=set.land.orchard[f.anchor]
 const relax=bough.p.clone().sub(top)
 relax.y=0;relax.normalize()
 // Once plucked the light stem returns to the stiff, outward sweep
 // of the parent shoot. Its length stays constant through that arc.
 const free=relax.multiplyScalar(.9191);free.y=-.394
 return {g,top,length,free}
}
// A released shoot can pass above a head or around a cheek. Deflect
// its arc about the fixing, keeping the spring's length unchanged.
// If the tip cannot reach the tangent, constrain the end of the segment.
function brush(sprig,direction,length,centre,radius){
 const q=centre.sub(sprig.top),distance=q.length()
 if(length<=distance-radius||distance<.0001)return
 q.divideScalar(distance)
 const d=direction.dot(q)
 if(d<0)return
 const h=Math.sqrt(max(0,distance**2-radius**2))
 const limit=length<h?(length*length+h*h)/(2*length*distance):h/distance
 if(d<=limit)return
 const normal=direction.clone().addScaledVector(q,-d)
 if(normal.lengthSq()<.0001)normal.copy(sprig.free).addScaledVector(q,-sprig.free.dot(q))
 direction.copy(q).multiplyScalar(limit).addScaledVector(normal.normalize(),Math.sqrt(max(0,1-limit*limit))).normalize()
}
export class Harvest{
 constructor(set,food,basket){
  this.set=set;this.food=food;this.basket=basket
  this.sprigs=set.land.mangoes.map(f=>stem(set,f))
  this.reset()
 }
 reset(){
  this.active=null;this.taken=null;this.release=null;this.handle=null;this.planBefore=null;this.plan=null
 }
 reach(j,t,hero,state){
  const a=j.animation,task=a?.item?.fruit
  const root=hero.root,q=root.quaternion
  this.handle=null;this.plan=null
  if(!task){
   this.active=null
   if(j.current.jump&&j.current.fruit&&(j.m.coil||!j.m.ground&&j.m.v.y>1.3)){
    const fruit=j.current.fruit.p,dy=fruit.y-j.hero.y
    const coil=j.m.coil
    const lift=coil?coil.total-coil.left:j.m.sinceLeap+.044
    const weight=ramp(2.43,1.268,dy)*ramp(2.652,1.588,fruit.distanceTo(j.hero))*ramp(0,.167,lift)
    if(weight>.01){
     const reach=place(j.hero,q,V(.234,1.012,.219))
     const rot=q.clone().multiply(tilting(-.873))
     const hold=grip({p:reach,q:rot},'fruit','L',inHand,Z,UP,weight,.083)
     hold.solve=(arm,elbow,hand)=>cradle(hero,hold,reach,rot,0,arm,elbow,hand)
     state.gripPoints={L:hold}
    }
   }
   return
  }
  if(a!==this.active){
   this.active=a;this.release=null;this.lastPalm=null;this.taken=null
  }
  const elapsed=j.time-a.when,detach=a.mark*a.duration
  const age=elapsed-detach,travel=clamp(age/toss)
  const focus=this.basket.model,room=this.basket.seats[task.id]
  const meet=a.high?mix(.951,1,ramp(-.01,detach-.015,elapsed)):ramp(.04,detach-.044,elapsed)
  const pull=ramp(.013,detach-.026,elapsed)
  const gathering=ramp(toss+.268,toss+.009,age)
  const splay=ramp(toss-.055,toss+.036,age)
  const engaged=gathering*meet
  const approach=hang(task,t)
  const touch=place(j.hero,q,V(.234,1.012,.219))
  const stretch=approach.clone().sub(touch)
  stretch.clampLength(0,a.high?.023:.048)
  const p=a.high?touch.addScaledVector(stretch,pull):approach.clone().lerp(touch.add(stretch),pull)
  const angle=tilting(-.814)
  const rot=q.clone().multiply(angle)
  if(elapsed>=detach){
   if(!this.taken){
    const actual=this.planBefore
    const start=actual?.id===task.id&&actual.weight>.997?actual.p:p
    this.taken=start.clone().sub(j.hero).applyQuaternion(q.clone().invert())
   }
   const wind=ramp(0,.64,travel),lift=ramp(.57,1.26,age/toss)
   const arc=this.taken.clone().lerp(V(.281,.873,.238),wind)
   arc.x+=.054*lift;arc.y+=.226*lift;arc.z-=.149*lift
   p.copy(place(j.hero,q,arc))
  }
  const path=catchPath(hero,focus,room,age)
  state.tailCatch=path
  const hold=grip({p,q:rot},'fruit','L',inHand,Z,UP,engaged,.065+(.152*ramp(.68,1,meet))*(1-splay))
  if(engaged>.0001){
   hold.solve=(arm,elbow,hand)=>cradle(hero,hold,p,rot,travel,arm,elbow,hand)
   state.gripPoints={...state.gripPoints,L:hold}
  }
  this.handle=hold
  this.plan={p,rot,hold,a,elapsed,detach,travel,room,path}
 }
 update(j,cast,t){
  const hero=cast.hero,plan=this.plan,focal=this.basket.model
  const a=j.animation,f=a?.item?.fruit
  this.basket.load(j,t,cast.emit)
  for(const [i,mesh] of this.food.entries()){
   const info=this.set.land.mangoes[i],taken=j.picked.has(i)
   const sprig=this.sprigs[i],g=sprig.g
   const near=j.hero.distanceToSquared(info.p)
   g.visible=near<42**2
   const free=!taken&&f===info&&plan?.a===a
   if(!taken)mesh.visible=near<64**2
   if(near>64**2)continue
   const at=hang(info,t)
   const wave=.13*sin(t*2.13+i*3)
   const rest=yaw(i*4.73).multiply(tilting(.047)).multiply(Q().setFromAxisAngle(Z,wave))
   if(!taken){mesh.position.copy(at);mesh.quaternion.copy(rest)}
   if(free){
    const {p,rot,hold,elapsed,detach,travel,room}=plan
    const w=hold.strength
    const tipAge=elapsed-detach
    // Close the chain after the arm solve. If the reach was a little short
    // the flexible twig yields that last distance, then springs back.
    const realPalm=hero.local('handL',hold.at.clone())
    const inFingers=realPalm.sub(inHand.clone().applyQuaternion(rot))
    const weight=ramp(.86,1,w)
    const closing=a.high?ramp(-.036,detach-.013,elapsed):ramp(.51,.976,w)
    mesh.position.copy(at).lerp(p,closing).lerp(inFingers,weight*closing)
    mesh.quaternion.slerp(rot.clone().multiply(fit),ramp(.17,.976,w)*(a.high?closing:1))
    if(tipAge<=0)this.planBefore={id:info.id,p:mesh.position.clone(),tip:place(mesh.position,mesh.quaternion,stemTip),weight:w}
    if(!this.release&&(w>.96||!this.lastPalm&&travel>=1)){
     const inv=hero.root.quaternion.clone().invert()
     this.lastPalm={p:mesh.position.clone().sub(hero.root.position).applyQuaternion(inv),q:inv.multiply(mesh.quaternion)}
    }
    if(travel>=1){
     this.release??=this.lastPalm
     tossedFruit(hero,plan.path,this.release,room,focal,mesh)
    }
   }
   if(!g.visible)continue
   g.position.copy(sprig.top)
   const q=g.quaternion
   if(free&&a.done||taken){
    // Solve the spring as a rotation, so a leaf can never stretch or
    // reverse its direction when the shoot swings back through vertical.
    const age=free?max(0,plan.elapsed-plan.detach):4
    const light=tilting(.037*sin(t*3.22+1.317*i))
    const lean=sprig.free.clone().applyQuaternion(light)
    q.setFromUnitVectors(down,lean)
    let factor=1
    if(age<1.2&&this.planBefore?.id===i){
     const u=this.planBefore.tip.clone().sub(g.position)
     const sweep=Math.exp(-13.2*age)*(cos(22.7*age)+.5815*sin(22.7*age))
     factor=mix(1,u.length()/sprig.length,sweep)
     const turn=Q().setFromUnitVectors(down,u.normalize())
     q.slerp(turn,sweep)
    }
    g.scale.y=factor
    if(near<3.51){
     const u=down.clone().applyQuaternion(q)
     const dir=u.clone(),length=sprig.length*factor
     brush(sprig,dir,length,hero.local('head',V(0,.155,-.016)),.182)
     brush(sprig,dir,length,hero.local('head',V(.019,.355,-.031)),.097)
     q.premultiply(Q().setFromUnitVectors(u,dir))
    }
   }else{
    const span=place(mesh.position,mesh.quaternion,stemTip).sub(g.position)
    g.scale.y=span.length()/sprig.length
    q.setFromUnitVectors(down,span.normalize())
   }
   q.multiply(turnOver)
  }
 }
}

