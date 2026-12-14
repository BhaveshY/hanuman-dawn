import {FigView} from './fig-view.js'
import {defaultCameraDistance} from '../scale.js'
import {localCourt} from './court.js'
import {amongForks} from './bark.js'
import {wallGap} from './footing.js'
import {V,UP,PI,TAU,sin,cos,min,max,sqrt,hypot,abs,ramp,mix,ease,smooth,clamp,damp,turn,deltaAngle,atan2,forward,direction,flat,bell} from '../math.js'
import {offset,terrain,floorWater} from './land.js'

const base=(a,b,t)=>a.clone().lerp(b,t)
export class ChaseCamera {
 constructor(film,j,settings){
  this.film=film;this.view=film.camera;this.settings=settings;this.j=j;this.center=V()
  this.reset(true)
 }
 reset(opening=false){
  const m=this.j.m,p=m.p
  this.yaw=opening?-.49:direction(p,this.j.guide)
  if(flat(p,this.j.guide)<.67)this.yaw=m.yaw
  this.pitch=.159;this.length=2.145*(this.settings.distance||defaultCameraDistance);this.follow=0;this.side=.337;
  this.watch=.809;this.air=0;this.edge=0;this.high=0;this.root=null;this.flank=1;this.drift=0;this.orbit=0;this.nudge=0;this.move=0
  this.nearRise=0;this.nearPull=0;this.exitTalk=null
  this.waterView=0;this.swimLead=0;this.hangView=0;this.hook=null
  this.previousEye=null;this.previousFrame=null;this.finalEye=null;this.fitSide=0;this.fitLift=0;this.fitTravel=0;this.highLook=0;this.crossing=0;this.approachBearing=0;this.chargeRoom=0;this.pairPan=0;this.pairRoom=0;this.pairEase=0;this.pairBearing=null;this.duel=0;this.arcFrame=0;this.passage=0;this.apex=0;this.airFocus=0;this.foeTilt=0
  this.lastManual=-10;this.just=0;this.intro=opening?0:9;this.opening=opening;this.first=true
  this.figView=null;this.lampArc=0;this.lampStop=false;this.lampTurn=0;this.lampPan=false;this.discover=0;this.piluShot=0;this.piluSweep=0;this.turning=false;this.center.copy(p);this.floor=p.y;this.onGround=m.ground;this.stepOffset=0;this.pastHeight=p.y;this.bob=0;this.breath=0
  this.piluLead=0;this.carryYaw=0;this.vaultRoom=0;this.combatFov=0;this.highRate=0
  this.bank=0;this.descent=0;this.over=0;this.orbitRate=0;this.storyWeight=0;this.shot=null;this.cameraShake=0;this.clear=4;this.lookAside=0;this.post=null;this.departure=undefined;this.fruitArc=0;this.swingArc=0;this.flyArc=0;this.shrineArc=0;this.portico=0;this.procession=0;this.pursuit=0;this.relay=0;this.nursery=0;this.lead=V();this.toFruit=0;this.parentKnee=0;this.motherKnee=0;this.familyRoom=0;this.fatherLead=0;this.fatherTurn=0;this.escortArc=0;this.lensY=0;this.spin=0;this.isAiming=false;this.widen=0;this.wind=0;this.zoom=1
 }
 get heading(){
  if(this.opening||this.intro<1.38)return direction(this.j.hero,this.j.guide)
  if(this.shot?.arm!=null)return this.shot.arm+PI+(this.nursery-this.escortArc)*(1-this.storyWeight)
  return this.yaw+this.approachBearing
 }
 begin(){
  if(!this.opening)return
  this.opening=false;this.intro=0;this.yaw=PI-.267
  this.first=true
 }
 impulse(energy){this.cameraShake=max(this.cameraShake,energy)}
 look(input,dt){
  const settings=this.settings,angle=input.orbit||0,tilt=input.tilt||0
  if(angle||tilt){
   // Take the lens where it is. Giving its accumulated turn back to
   // the orbit also keeps a drag through +/-pi on the same side.
   if(this.lampArc&&!this.lampPan){
    this.yaw+=this.lampTurn;this.lampTurn=0
    this.lampPan=this.lampStop=true
   }
   this.yaw-=angle*settings.sensitivity
   this.pitch=clamp(this.pitch+(settings.invert?-1:1)*tilt*settings.sensitivity,-.51,1.08)
   this.lastManual=this.j.time;this.wind=0;this.orbit=1;this.orbitRate=0
  }
  if(input.zoom)this.zoom=clamp(this.zoom+input.zoom,.85,1.63)
  if(input.reset){this.lastManual=-9;this.wind=1.15;this.exitTalk=this.j.listening;if(this.j.firefly.active)this.lampStop=true}
  this.wind=max(0,this.wind-dt)
 }
 // On leaving a conversation the parent can come between the lens and
 // the boy. Dolly in when there is space. For a closer crossing, pass
 // above the parent's shoulder with the same pivot on the child.
 pastFamily(eye,point,dt){
  const j=this.j,p=j.hero
  let rise=0,pull=0
  const dx=eye.x-p.x,dz=eye.z-p.z,r=max(.09,hypot(dx,dz))
  const x=dx/r,z=dz/r
  if(j.part==='breeze'&&j.m.mode==='free'){
   for(const adult of [j.mother,j.companion]){
    const a=adult.p,u=a.x-p.x,v=a.z-p.z
    const through=u*x+v*z,apart=abs(u*z-v*x)
    if(through<=.08||through>r+1.41||apart>1.32)continue
    const margin=adult===j.mother?.658:.733
    const distance=hypot(u,v)
    const near=ramp(r+1.27,r+.26,through)*ramp(.01,.456,through)
    const side=ramp(1.09,.487,apart)
    const crown=a.y+(adult===j.mother?1.83:2.045)
    const push=min(r*(.353+.139*ramp(1.63,.93,distance)),max(0,r-distance+margin+.104))
    const y=p.y+.923
    const clear=(crown+.19-y)/max(.658,distance-.246)
    // At longer camera distances a fixed height ceiling flattens the
    // sightline back into the parent's head. Preserve the clearance angle.
    const reach=r-push
    const lift=max(0,y+min(max(1.619,reach*1.25),reach*clear)-eye.y)
    const high=ramp(.668,.239,distance-(r-push))
    pull=max(pull,push*near*side)
    rise=max(rise,near*side*mix(.18,lift,high))
   }
  }
  const closing=rise>this.nearRise
  this.nearRise=damp(this.nearRise,rise,closing?15.6:6.42,dt)
  this.nearPull=damp(this.nearPull,pull,pull>this.nearPull?14.4:5.86,dt)
  if(this.nearRise+this.nearPull<.0001){this.nearRise=this.nearPull=0;return}
  const move=min(r*.521,this.nearPull)
  eye.x-=x*move;eye.z-=z*move
  eye.y+=this.nearRise
  // Keep the shoulder offset from getting wider as the arm shortens.
  point.x+=(p.x-point.x)*move/r;point.z+=(p.z-point.z)*move/r
 }
 // For thin posts, look past the nearer side of the obstruction. Keep
 // that shoulder until the column is out of the way, even as the player
 // turns. A ceramic jar below the lens does not block the camera.
 passPost(probe,end,right,dt){
  const lane=end.clone().sub(probe)
  const size=lane.length();lane.normalize()
  const across=right,land=this.j.land
  let correction=0,weight=0
  const tested=new Set()
  for(let i=0;i<3;i++){
   const k=i===0?.12:i===1?.57:1
   const sample=probe.clone().lerp(end,k)
   for(const o of land.get(sample.x,sample.z).blocks){
    if(!(o.post||o.pot)||tested.has(o))continue
    tested.add(o)
    const dx=o.p.x-probe.x,dz=o.p.z-probe.z
    const l=lane.x*lane.x+lane.z*lane.z
    const at=(lane.x*dx+lane.z*dz)/max(.03,l)
    if(at<.06||at>size+.96)continue
    const y=probe.y+lane.y*min(size,at)
    if(y>o.top+.25||y<o.p.y-.06)continue
    const t=min(1.,at/size)
    const h=(dx-lane.x*at)*across.x+(dz-lane.z*at)*across.z
    const margin=(o.pot?o.r:.16)+.153
    if(abs(h)>margin+.27)continue
    const sign=this.post===o&&abs(h)<margin*.8?this.postSide:h<0?1:-1
    const near=ramp(size+.95,size-.06,at)*ramp(margin+.26,margin-.034,abs(h))
    if(near<=weight)continue
    const delta=sign*(margin+sign*h)/max(.21,t)
    correction=clamp(delta,-1.12,1.12)*near
    this.post=o;this.postSide=sign;weight=near
   }
  }
  if(!weight)this.post=null
  this.lookAside=damp(this.lookAside,correction,weight?13.5:6.9,dt)
  if(abs(this.lookAside)<.001)this.lookAside=0
  return this.lookAside
 }
 // A near rock or the inside of a turn around a tree can leave almost
 // no room behind the shoulder. Test the swing of the boom a little
 // ahead. Borrow some of the distance from above before it contracts.
 sightAbove(probe,dir,length,elevation,engage,dt){
  let risk=0
  if(engage){
   const move=this.j.m.v
   // Account for the final fit adjustment. A long boom can hit a tree
   // near its outer end with both the shoulder and centre line still free.
   const room=ramp(2.94,5.3,length)
   const extra=room*(.281+.596*this.fitTravel)
   const offset=this.center.clone().sub(probe)
   const step=V(),end=V()
   for(const time of [0,.119,.243,.362]){
    step.copy(probe).addScaledVector(move,time*.86)
    step.y=probe.y+clamp(move.y*time-.5*18*time*time,-.18,.41)
    const yaw=atan2(dir.x,dir.z)+time*this.orbitRate*.911
    end.copy(step).addScaledVector(offset,1-time*.731)
    const boom=length+extra
    end.addScaledVector(forward(yaw),-boom*cos(elevation)).y+=boom*sin(elevation)
    const free=this.obstruct(step,end,true,.178+.389*room)
    const near=ramp(2.77+2.86*room,.733+1.193*room,free*boom)
    risk=max(risk,ramp(1.,.817,free)*near*(1-.351*time))
    if(risk>.98)break
   }
  }
  const go=risk*engage
  const rise=go>this.highLook
  // On the long portrait arm a predicted trunk can enter the sweep
  // just as recoil reverses the turn. Ease the tilt velocity while
  // the lens is clear. A close obstruction still contracts it directly.
  const coast=engage*ease(this.vaultRoom)*ramp(.739,.438,this.view.aspect)*ramp(.64,.96,this.clear)
  const rate=dt?clamp((go-this.highLook)*smooth(rise?11.2:5.26,dt)/dt,-1.719,2.973-coast):0
  this.highRate=mix(rate,damp(this.highRate,rate,15.2,dt),coast)
  this.highLook=clamp(this.highLook+this.highRate*dt)
  if(this.highLook<.00014)this.highLook=0
  return mix(elevation,max(elevation,1.115-.211*this.airFocus-.181*this.passage),this.highLook)
 }
 // Sweep the lens itself, not just the line back to the shoulder.
 // The crown of a bending tree can overhang the clear line at eye height.
 outsideBark(from,dt){
  // When two trunks crowd the same frame the closest free positions
  // on either side can be metres apart. Advance from the last clear
  // position and slide along the outer surface instead of switching.
  const prev=this.previousEye
  if(prev&&dt){
   const step=from.clone().sub(prev)
   const shift=dt*(8.41+abs(this.orbitRate)*2.77+this.j.m.speed*.53)
   from.copy(prev).add(step.clampLength(0,shift))
  }
  const n=V()
  for(const o of this.j.land.get(from.x,from.z).blocks){
   if(!o.tree||from.y<o.p.y-.16||from.y>o.top+.18)continue
   const gap=wallGap(o,from.x,from.z,n,from.y)
   if(gap>.928)continue
   const near=mix(.312,.624,ramp(.04,.391,this.highLook))-gap
   from.addScaledVector(n,.5*(near+sqrt(near*near+.0181))*ramp(.928,.8,gap))
  }
 }
 // Cap the actual 3D turn. A limit on yaw alone cannot stop a violent
 // roll when a high eye comes around a trunk. Orbit around the two
 // faces to preserve their screen positions over that last adjustment.
 settlePair(dt,engage,trial){
  if(engage<.092){
   this.previousFrame=this.finalEye=null;this.fitSide=this.fitLift=this.fitTravel=0
   return
  }
  const camera=this.view,a=this.previousFrame,q=camera.quaternion
  if(a){
   const angle=a.angleTo(q)
   const soft=2.91*dt,span=.604*dt
   if(angle>soft){
    const limit=soft+span*Math.tanh((angle-soft)/span)
    const fraction=ramp(.077,.43,engage)*(angle-limit)/angle
    const next=q.clone().slerp(a,fraction)
    const shift=next.clone().multiply(q.clone().invert())
    const point=this.j.hero.clone().addScaledVector(UP,.917)
    const height=trial.form.shoulder
    point.lerp(trial.p.clone().addScaledVector(UP,height),.453*ramp(9.8,4.23,trial.distance))
    const offset=camera.position.clone().sub(point)
    camera.position.copy(offset).applyQuaternion(shift).add(point)
    q.copy(next)
   }
  }
  if(a)a.copy(q)
  else this.previousFrame=q.clone()
  const at=camera.position
  // With the turn bounded, solve the remaining side-to-side room in
  // camera coordinates. When a leap separates them too far for one
  // portrait frame, preserve control of the near character first.
  if(engage){
   const inv=q.clone().invert()
   const left=this.j.hero.clone().addScaledVector(UP,1.012).sub(at).applyQuaternion(inv)
   const enemy=trial.enemy
   const other=trial.p.clone().addScaledVector(UP,trial.form.eye-.12-.35*this.passage)
   const pass=trial.kind===1?0:this.passage
   other.addScaledVector(forward(enemy.yaw+trial.glance*.549),trial.neck*(.839+.262*pass))
   const tumbling=trial.done?ramp(.002,.106,trial.age):0
   const gaze=trial.fallView
   if(tumbling&&gaze){
    // Leave room ahead of the travelling shoulders. A pitched head
    // can now be an entire neck length behind the supporting foot.
    other.lerp(gaze.face.clone().lerp(gaze.chest,.27),tumbling)
    other.addScaledVector(enemy.v,.089*tumbling)
   }
   other.sub(at).applyQuaternion(inv)
   const size=Math.tan(camera.fov*PI/360)*camera.aspect
   const edge=size*(1-.184*tumbling)*mix(.742-.104*this.highLook*+(trial.kind===1),.782,ramp(.72,1.3,camera.aspect))
   const range=abs(left.x-other.x)
   const vertical=size*(1-.088*tumbling)*mix(.709,.87,ramp(.72,1.3,camera.aspect))/camera.aspect
   const gap=max(range/edge,abs(left.y-other.y)/vertical)
   // A tusk can travel almost a metre during the soft turn. Reserve
   // the depth that a lateral truck alone will fail to cover.
   const advance=pass>.01?enemy.v.clone().multiplyScalar(.114*pass).applyQuaternion(inv):V()
   const lead=other.clone().add(advance)
   const extra=(abs(lead.x)-.658)/(edge*1.042)+lead.z
   const dart=trial.kind===0?pass*ramp(.752,.468,camera.aspect):0
   const travel=clamp(max(.5*(gap+left.z+other.z),pass*extra),0,.837+.311*this.highLook+.272*pass+.409*dart+.416*tumbling)
   const w=max(.122,this.fitTravel-left.z),v=max(.122,this.fitTravel-other.z)
   const ahead=max(.122,this.fitTravel-lead.z)
   const lo=max(left.x-w*edge,other.x-v*edge,lead.x-ahead*edge)
   const hi=min(left.x+w*edge,other.x+v*edge,lead.x+ahead*edge)
   const rim=w*edge*mix(1.082,1.157,dart)
   const want=lo>hi?clamp((lo+hi)*.5,left.x-rim,left.x+rim):clamp(0,lo,hi)
   const base=max(left.y-w*vertical,other.y-v*vertical)
   const top=min(left.y+w*vertical,other.y+v*vertical)
   const lift=base>top?clamp((base+top)*.5,left.y-w*vertical*1.04,left.y+w*vertical*1.04):clamp(0,base,top)
   this.fitLift+=clamp((clamp(lift,-1.041,.85)-this.fitLift)*smooth(19.732,dt),-5.7*dt,6.6*dt)
   this.fitTravel+=clamp((travel-this.fitTravel)*smooth(travel>this.fitTravel?13.66:5.43,dt),-2.117*dt,(3.98+1.481*pass)*dt)
   const room=.81+.336*tumbling
   this.fitSide+=clamp((clamp(want,-room,room)-this.fitSide)*smooth(18.86,dt),-5.17*dt,5.17*dt)
   at.addScaledVector(V(this.fitSide,this.fitLift,this.fitTravel).applyQuaternion(q),engage)
  }
  if(this.finalEye){
   const advance=at.clone().sub(this.finalEye)
   const reach=dt*(14.34+abs(this.orbitRate)*2.783+1.01*this.crossing)
   at.copy(this.finalEye).add(advance.clampLength(0,reach))
  }
  this.outsideBark(at)
  at.y=max(at.y,terrain(at.x,at.z)+.226)
  if(this.finalEye)this.finalEye.copy(at)
  else this.finalEye=at.clone()
 }
 // When the child goes over a lip, sweep the line from his shoulder
 // back across his old footing. Anticipate the *supported* drop, so
 // the lens can arc above the ledge before it would have to retract.
 crest(probe,dir,length,dt){
  const m=this.j.m,v=m.v,p=m.p,l=this.j.land
  let rise=0
  if(m.mode==='free'&&(!m.ground&&v.y<-.5||m.ground&&m.foot.afloat||this.over>.003)){
   const dx=this.center.x-probe.x,dz=this.center.z-probe.z
   const xprobe=dir.x-dx/length,zprobe=dir.z-dz/length
   for(const time of [.274,.17,0]){
    const x=p.x+v.x*time,z=p.z+v.z*time
    const base=m.ground?p.y:max(p.y+(v.y-9.9*time)*time,l.ground(x,z,p.y+.04,.097))
    const y=base+.755
    let theta=0
    for(let d=.42;d<length+.158;d+=.143){
     const x1=x-xprobe*d,z1=z-zprobe*d
     for(const o of l.get(x1,z1).rooms){
      if(o.type!=='rock')continue
      const top=l.platform(o,x1,z1,.239)
      if(top<=y-.24||top>max(p.y,base)+3.18)continue
      const a=atan2(top+.221-y,d)
      theta=max(theta,a)
     }
    }
    rise=max(rise,theta-this.pitch-time*.245)
   }
  }
  rise=clamp(rise,0,max(0,.851-this.pitch))
  const up=rise>this.over,rate=up?1.543:.833
  this.over+=clamp((rise-this.over)*smooth(up?13:5.12,dt),-rate*dt,rate*dt)
  if(this.over<.00014)this.over=0
  return this.pitch+this.over
 }
 obstruct(origin,desired,through=false,canopy=.178){
  const l=this.j.land
  const difference=desired.clone().sub(origin)
  const length=difference.length()
  if(length<.7)return 1
  const n=Math.ceil(length/.16)
  const point=V()
  for(let i=2;i<=n;i++){
   const k=i/n
   point.copy(origin).addScaledVector(difference,k)
   const {x,y,z}=point
   if(terrain(x,z)>y-.14)return max(.24,k-.09)
   const {rooms,blocks}=l.get(x,z)
   for(const o of blocks){
    if(o.bamboo||y<o.p.y-.29||y>o.top+(o.pot?.095:o.house?.84:.19)||through&&o.post)continue
    if(wallGap(o,x,z,null,y)<(o.tree?canopy:.178))return max(.23,k-.042)
   }
   for(const o of rooms){
    const Y=l.platform(o,x,z,.22)
    if(!isFinite(Y))continue
    const bottom=o.type==='rock'?min(o.p.y-1.42,terrain(x,z)):Y-o.r*1.94
    if(y<Y+.21&&y>bottom-.18)return max(.33,k-.062)
   }
  }
  return 1
 }
 lens(from,at,fov,iris,focus,roll=0){
  const {view:camera,film}=this
  camera.position.copy(from);camera.up.set(0,1,0)
  camera.lookAt(at)
  if(roll)camera.rotateZ(roll)
  const ratio=camera.aspect
  fov=clamp(2*Math.atan(Math.tan(fov*PI/360)*max(1,1.4/ratio))*180/PI,26,82+this.pairRoom)
  if(abs(camera.fov-fov)>.008){camera.fov=fov;camera.updateProjectionMatrix()}
  film.post.iris.value=iris;film.post.focus.value=focus
 }
 title(t){
  const vertical=this.view.aspect<1.19
  const from=V(.51+.088*cos(t*.27),1.028+.016*sin(t*.71),-.937+.043*sin(t*.26))
  const at=V(vertical?.017:.286,vertical?.923:1.044,vertical?-.04:.034)
  // Eye line is slightly above centre so there is room for his hands and
  // the butterfly. Only the background falls out of the focal plane.
  return {from,at,fov:vertical?35.6:35.3,iris:this.settings.motion?6.7:4.7,focus:from.distanceTo(V(.04,1.06,-.124))}
 }
 // Horizontal fit for narrow displays. Measure the two sight lines
 // in camera space. Forecast only a few frames so a change of weight
 // can start the pan before either head reaches the rim of the image.
 fitPair(dt,from,aim,trial,engage){
  const narrow=ramp(.699,.43,this.view.aspect)
  if(!narrow||(!engage&&abs(this.pairPan)+abs(this.pairEase)+this.pairRoom<.0005)){
   this.pairPan=this.pairRoom=this.pairEase=0;this.pairBearing=null;return
  }
  const who=this.j.m,ax=aim.x-from.x,az=aim.z-from.z
  const depth=max(.01,hypot(ax,az)),x=ax/depth,z=az/depth
  let angle=0,space=0,lower=-1,higher=1
  if(engage){
   const tilt=atan2(aim.y-from.y,depth)
   const edge=(q,h,v,lead)=>{
    const a=q.x-from.x+v.x*lead,b=q.z-from.z+v.z*lead
    const front=(a*x+b*z)*cos(tilt)+(q.y+h-from.y)*sin(tilt)
    return atan2(b*x-a*z,max(.53,front))
   }
   const a=edge(who.p,1.012,who.v,.055)
   // The boar leans nearly a metre out from its feet. Measure
   // the outer edge of that reach even when the shoulders are turning.
   const horn=trial.kind===2?this.passage:0
   const eye=trial.form.eye-.134-.516*horn
   const centre=trial.p.clone().add(forward(trial.enemy.yaw,.931*horn))
   const b=edge(centre,eye,trial.enemy.v,.091)
   const wide=Math.atan(Math.tan(41*PI/180)*this.view.aspect)
   const weight=ramp(wide*.525,wide*.969,max(abs(a),abs(b)))
   angle=clamp((a+b)*.5,-.181,.181)*weight*engage
   space=ramp(.508,.922,abs(a-b)*.5/wide)*11.3*engage
   const player=edge(who.p,1.012,who.v,0),foe=edge(centre,eye,trial.enemy.v,0)
   const frame=Math.atan(Math.tan((82+this.pairRoom)*PI/360)*this.view.aspect*.698)
   lower=max(player,foe)-frame;higher=min(player,foe)+frame
  }
  const want=narrow*angle
  this.pairPan+=clamp((want-this.pairPan)*smooth(13.71,dt),-.429*dt,.429*dt)
  this.pairRoom=damp(this.pairRoom,space*narrow,space>this.pairRoom?11.2:4.71,dt)
  const target=lower>higher?(lower+higher)*.5:clamp(this.pairPan,lower,higher)
  const diff=clamp(target-this.pairPan,-.123,.123)
  const ease=diff*ramp(0,.028,abs(diff))*narrow*engage
  this.pairEase+=clamp((ease-this.pairEase)*smooth(27.5,dt),-.72*dt,.72*dt)
  const bearing=atan2(x,z)
  let pan=this.pairPan+.91*this.pairEase
  if(this.pairBearing!=null&&engage>.127){
   // The pursuit and the extra pan can coincide on the same frame.
   // Smooth the combined turn around a half revolution per second while
   // the player is letting the camera follow the crossing.
   const delta=deltaAngle(this.pairBearing,bearing-pan)
   pan+=clamp(delta-clamp(delta,-3.45*dt,3.45*dt),-.027,.027)
  }
  this.pairBearing=bearing-pan
  const shift=Math.tan(pan)*depth
  aim.x-=z*shift;aim.z+=x*shift
 }
 // A catch can happen anywhere along the last stretch of the run.
 // Score the sweep from the player's current side to each possible
 // two-shot. Check the hands and the other face as well as the centre.
 tossSide(p,friend,base,from,side){
  const centre=p.clone().lerp(friend,.47)
  centre.y=p.y+.657
  const start=direction(centre,from)
  const child=friend.clone().addScaledVector(UP,.594)
  const actor=p.clone().addScaledVector(UP,.814)
  const score=s=>{
   const yaw=deltaAngle(start,base+PI+s*1.33)
   let clear=1
   for(const u of [.243,.494,.753,1]){
    const q=centre.clone().add(forward(start+yaw*u,2.19))
    q.y+=.252+.298*(1-u)
    const gap=min(this.obstruct(centre,q),this.obstruct(child,q),this.obstruct(actor,q))
    clear=min(clear,mix(1,gap,.633+.367*u))
   }
   return clear
  }
  const prefer=score(side)
  return prefer>.936||score(-side)<prefer+.058?side:-side
 }
 storyLens(from,aim,dt,manual){
  const j=this.j,p=j.hero,m=j.m,a=j.animation
  const favoured=k=>k==='pickUp'||k==='release'||k==='give'||k==='greet'
  // Only swing alongside Tindu once the player has made the tag. Taking
  // control of the camera any earlier would change the last approach.
  const catchToss=a?.tag===2
  const action=m.mode==='free'&&(catchToss||favoured(a?.item?.kind))?a:null
  const listen=j.listening?.quiet&&j.lesson!==this.exitTalk?j.lesson:null
  const stage=action?.item||listen?.stage||j.current
  const kind=catchToss?'receive':stage.kind,ref=catchToss?j.troop[2].p:kind==='give'?j.mother.p:kind==='greet'?j.companion.p:stage.p
  const animal=kind==='pickUp'||kind==='release'
  const gap=flat(p,ref)
  let weight=0
  if(m.mode==='free'&&(catchToss||favoured(kind))&&gap<4.4&&(m.ground||action)&&manual>.01){
   const lead=ramp(4.4,kind==='greet'?1.866:1.19,gap)
   const tight=listen?ramp(1.86,1.08,gap)*ramp(1.76,.49,m.speed)*listen.framing:action?(1-ramp(1.43,2.77,gap))*(1-ramp(1.1,5.75,m.speed)):lead*(.38+.48*ramp(4.7,.15,m.speed))
   weight=(catchToss?ramp(2.4,1.58,gap):tight)*manual
   if(!this.shot||this.shot.id!==stage.id){
    const base=direction(p,ref)
    const turned=deltaAngle(this.yaw,base)
    let sign=animal?-1:kind==='greet'&&abs(turned)<1.17?1:catchToss?(deltaAngle(base,direction(p,j.companion.p))>0?1:-1):turned>.34?-1:1
    if(catchToss)sign=this.tossSide(p,ref,base,from,sign)
    const was=this.shot
    this.shot={id:stage.id,kind,dir:base,side:sign,at:ref.clone(),anim:null,arm:was?.arm,sweep:0,velocity:was?.velocity||0}
   }
   const snap=this.shot
   if(!action||!snap.anim&&gap>.16)snap.dir=turn(snap.dir,direction(p,ref),action?3.4:5.7,dt)
   if(catchToss)snap.at.copy(ref)
   snap.anim=action
   if(action){
    snap.last=j.time
    snap.spokenUntil=action.spokenUntil
   }
  }
  const snap=this.shot
  if(!snap)return {weight:0}
  // Once he has jumped away with the fawn, slowing to plant a foot
  // on the next stone must not bring the picking-up shot back.
  if(!action&&snap.kind==='pickUp'&&!m.ground)snap.last=null
  // Give the listener time to react to the last word. Movement and
  // manual camera input can always take over during this tail.
  if(!action&&!snap.followed&&snap.last){
   const since=j.time-max(snap.last,snap.spokenUntil||0)
   weight=max(weight,(1-ramp(.86,2.94,since))*ramp(2.66,.14,m.speed)*manual)
  }
  const active=this.settings.motion&&this.settings.follow
  const towards=active?weight:0
  const impulse=clamp((towards-this.storyWeight)*4.76,-1.73,1.96)
  const f=this.storyWeight=clamp(this.storyWeight+impulse*dt)
  if(f<.003&&!weight&&!snap.arm){this.shot=null;return {weight:0}}
  const rescue=snap.kind==='pickUp',reunion=snap.kind==='release',home=snap.kind==='give',receiving=snap.kind==='receive'
  const progress=snap.anim?clamp((j.time-snap.anim.when)/snap.anim.duration):snap.last?1:0
  const blessing=snap.kind==='greet',quiet=blessing?ramp(.017,.346,progress)*ramp(.846,.51,progress):0
  const stand=blessing?bell((progress-.451)/.479):0
  const held=rescue?ramp(.28,.99,progress):0
  const settle=reunion?ramp(.12,.86,progress):0
  const format=ramp(1.22,1.71,this.view.aspect)
  // Carry the current framing out with the shot weight. A step away can
  // end the conversation while the lens is still close to the butterfly.
  if(listen&&home){
   snap.response=ramp(.811,2.94,listen.age)*ramp(3.86,2.89,listen.answering)*listen.framing
   snap.arrival=ramp(.021,1.18,listen.u)*ramp(3.641,1.303,listen.answering)
  }
  const response=snap.response||0,arrival=(snap.arrival||0)*format
  const pull=rescue?.44-.13*held:reunion?.47:home?.48-.038*response+.005*arrival:.47
  const centre=p.clone().lerp(snap.at,min(pull,.718/max(.1,flat(p,snap.at))))
  centre.y=p.y+(rescue?.688-.12*bell(progress)+.056*held:reunion?.651-.096*settle:home?.874+.106*response+.031*arrival:receiving?.657:.982+.074*quiet+.178*stand)
  aim.lerp(centre,f)
  const angle0=direction(aim,from)
  const turnAngle=rescue?1.379+.835*ramp(.043,.534,progress):reunion?1.16+.31*settle:home?1.42+.171*response+.151*arrival:receiving?1.33:blessing?1.673+.048*quiet:1.14
  const angle1=snap.dir+PI+snap.side*turnAngle
  const delta=deltaAngle(angle0,angle1)
  if(snap.arm==null){snap.arm=angle0;snap.sweep=delta;snap.velocity=0}
  // Continue the established arc when the camera travels through ±π.
  // The new route may be behind us after a handoff. Restore the walking
  // view in world space with a bounded slew instead of snapping to it.
  // Kesari can be greeted from either side. While this close-up owns
  // the image, choose the shorter exit arc to the road behind him.
  if((blessing&&f>.994&&snap.anim)||(home&&snap.followed&&f>.74))snap.sweep=delta
  else snap.sweep+=deltaAngle(snap.sweep,delta)
  const wish=angle0+snap.sweep*f
  const err=deltaAngle(snap.arm,wish)
  const correction=clamp(err*12.7,-2.26,2.26)
  snap.velocity=damp(snap.velocity,correction,20,dt)
  snap.arm+=snap.velocity*dt
  const angle=snap.arm
  if(f<.004&&!weight&&Math.abs(deltaAngle(angle0,angle))<.010){
   this.shot=null;this.storyWeight=0
   return {weight:0}
  }
  const range=mix(flat(from,aim),rescue?2.288-.234*held:reunion?2.9:home?2.66-(.462+.196*format)*response-.436*arrival:receiving?2.19:blessing?2.617-.545*quiet+.213*stand:3.14,f)
  const y=mix(from.y,aim.y+(rescue?.219:reunion?.42:receiving?.252:blessing?.124-.077*quiet:.155),f)
  const goal=aim.clone().add(forward(angle,range)).setY(y)
  const visible=this.obstruct(aim,goal)
  snap.clear=damp(snap.clear??1,mix(1.,max(.64,visible),f),13,dt)
  const trim=mix(1,snap.clear,ramp(0,.35,f))
  from.copy(aim).lerp(goal,receiving?min(trim,visible+.052):trim)
  from.y=max(terrain(from.x,from.z)+.16,from.y)
  return {weight:f,focus:from.distanceTo(centre),fov:rescue?36.8:reunion?38:home?36.9-2.72*response*format-2.03*arrival:38.2}
 }
 final(j){
  const m=j.m,p=m.p,t=m.age
  const push=ramp(.0,.53,t),out=ramp(.27,2.77,t),back=ramp(3.13,6.51,t)
  const close=ramp(.98,2.68,t)*ramp(4.96,3.21,t)
  const across=out*(1-back),wide=ramp(3.61,7.77,t)
  const motion=+this.settings.motion
  const angle0=1.67+.224*bell((t-4.1)/3.41)-.11*wide
  const angle=mix(angle0,4.085+.048*sin(2.35*t),across*motion)
  const range=3.09+.429*push-2.29*close*motion+3.53*wide
  const from=p.clone().add(forward(angle,-range))
  const fov=mix(46.4,37.5,close*motion)-3.1*wide
  const at=p.clone()
  const portrait=1-ramp(1.17,1.3,this.view.aspect)
  const lead=mix(.092+.064*across,mix(-.127*this.view.aspect,-.023,portrait),wide)
  at.addScaledVector(forward(angle-PI*.5),range*lead)
  at.y+=.815-.042*close*motion+.084*across-1.42*wide*portrait
  from.y+=mix(1.096,.72,push)+.342*close*motion-.46*bell((t-.26)/1.74)*motion-(1.062+1.42*portrait)*wide
  const iris=.42+close*motion*4.31
  const focal=range-.098*motion*close
  const roll=.061*bell((t-.44)/2.816)-.084*bell((t-3.17)/3.24)
  return {from,at,fov,iris,focus:focal,roll}
 }
 update(dt,input,time){
  const j=this.j,m=j.m,p=m.p,w=j.current,target=j.guide,settings=this.settings
  const motion=+settings.motion,now=j.time
  if(this.opening){
   const {from,at,fov,iris,focus}=this.title(time)
   this.lens(from,at,fov,iris,focus)
   return
  }
  const moving=input.move.length()>.12
  const mode=m.mode
  const tree=mode==='tree',climb=mode==='root'||tree,swing=mode==='swing',fly=mode==='lift',dive=mode==='back'
  const high=p.y>5.28||!!m.foot.room
  this.intro=motion?j.intro:max(j.intro,4.24)
  if(j.directing)this.lastManual=-10
  else this.look(input,dt)
  if(mode==='sun'&&m.age>.034){
   const land=this.final(j)
   const u=ramp(.05,.46,m.age)
   if(u===1){this.lens(land.from,land.at,land.fov,land.iris,land.focus,land.roll*motion);return}
  }
  const front=flat(p,target)
  const trial=j.trial
  const swingBeat=j.arts.stroke?.special?j.arts.stroke.u:-1
  const restBeat=trial?.done&&trial.age<1.289
  const live=mode==='free'&&trial?.live&&!trial.shelter&&settings.follow&&(!trial.done||restBeat)&&front<11.38
  // Rotate around the shoulder rather than the next collectible. The player's
  // heading always wins while orbiting, strafing or doubling back.
  let preferred=direction(p,target)
  // Look through a crossing, not back at the last footprint. A short
  // lead lets the child sidestep without the camera chasing a full turn.
  const charging=live&&(trial.mode==='rush'||trial.mode==='dart')
  const braking=live&&trial.mode==='brake'
  const warning=live&&(trial.mode==='scrape'||trial.mode==='crouch')
  if((charging||braking)&&front<6.36){
   const times=charging?.162:.102
   const aim=target.clone().addScaledVector(trial.enemy.v,times)
   const shift=deltaAngle(preferred,direction(p,aim))
   preferred+=clamp(shift,-.714,.714)*ramp(.683,1.31,flat(p,aim))*ramp(.38,2.13,trial.enemy.speed)
  }
  // Lead the side-to-side motion of both actors. A late jump can
  // otherwise leave a tall frame looking between two departing figures.
  if(live&&front<6.531){
   const ratio=.661+.339*ramp(1.116,.45,this.view.aspect)
   const b=trial.enemy
   const x=target.x-p.x,z=target.z-p.z
   const dx=b.v.x-(m.ground?.61:.846)*m.v.x
   const dz=b.v.z-(m.ground?.61:.846)*m.v.z
   const turn=(z*dx-x*dz)/(x*x+z*z+.586)
   const lead=ratio*ramp(6.531,3.291,front)*ramp(.4,1.22,front)
   preferred+=.686*Math.tanh(turn*(charging?.173:.336))*lead
  }
  const returning=m.magnet?.branch&&m.fromTree&&m.mode==='free'&&!m.ground
  const looking=swing||climb||fly||!!(settings.follow&&motion&&(m.crest||returning))
  // Follow the runner into a bend only while actually pursuing them.
  // A diagonal input often means the trail is turning, and freezing the
  // shoulder there used to send the courier out of shot for entire bends.
  const chase=w.kind==='tag'
  const carrying=j.carry==='fawn'
  if(carrying&&w.stone&&j.next?.stone&&m.magnet&&m.v.y<2.86){
   // During descent the centre of the current stone passes under
   // his feet. Ease the look towards the outgoing current in time
   // for the next press, including the inside of a hairpin turn.
   const corner=deltaAngle(preferred,direction(w.p,j.next.p))
   const lead=ramp(2.92,.17,front)*ramp(3.2,-1.18,m.v.y)
   preferred+=clamp(corner,-1.14,1.14)*lead*.863
  }
  const race=chase&&mode==='free'&&!j.animation?j.race:null
  const forwardIntent=moving?input.move.dot(forward(preferred)):0
  const track=race?ramp(.15,.83,forwardIntent)*ramp(.91,2.1,front)*ramp(.28,1.53,m.speed):0
  if(track>0&&(!race.swipe||j.timeIn>2.42)){
   const ahead=race.path.run(race.progress+race.speed*.177)
   const next=direction(p,ahead)
   preferred+=track*.77*clamp(deltaAngle(preferred,next),-.32,.32)
  }
  if(tree){
   const a=m.attach
   if(this.root!==a.o){this.root=a.o;this.flank=deltaAngle(a.angle+PI,this.yaw)<0?-1:1}
   const facing=a.angle+PI
   let best=0,score=Infinity
   const point=V()
   for(const shift of [.644,-.644,.359,-.359,.92,-.92,.036]){
    const theta=facing+shift
    const arm=forward(theta,-1).addScaledVector(forward(theta-PI*.5),.136)
    let hazard=0
    for(const d of [.29,.56,.854,1.11,1.46,1.74,2.06,2.39]){
     point.copy(p).addScaledVector(arm,d)
     point.y+=.87+d*sin(this.pitch)+clamp(a.cling*.19,-.24,.28)
     hazard=max(hazard,.37-amongForks(a.o,point,.213))
    }
    const price=3.31*hazard+abs(shift-this.flank*.62)*.139+abs(deltaAngle(this.yaw,theta))*.081
    if(price<score){score=price;best=shift}
   }
   preferred=facing+best*motion
  }else if(climb){
   const o=m.attach.o
   if(o!==this.root){
    this.root=o
    this.flank=deltaAngle(direction(o.foot,o.end),this.yaw)<0?-1:1
   }
   preferred=direction(o.foot,o.end)+this.flank*.56*motion*(1.-ramp(.68,.98,m.attach.u))
  }
  if(returning&&settings.follow&&motion){
   const landing=m.magnet.target
   preferred=flat(p,landing)>.78?direction(p,landing):this.yaw
  }
  if(swing)preferred=direction(m.attach.o.take,m.attach.o.land)
  if(fly)preferred=direction(m.attach.o.p,m.attach.o.end)
  if(dive)preferred=flat(m.attach.to,target)>.26?direction(m.attach.to,target):this.yaw
  const reveal=settings.follow&&motion&&(tree&&m.attach.perching?.normal?m.attach.perching:m.crest?.b)
  if(reveal){
   const b=reveal,wood=b.o.tree
   const c=wood.center(p.y+.81)
   const gap=flat(c,p)
   const outer=direction(c,p),axis=m.crest?.axis??b.angle
   const radius=wood.radius(outer,c.y)
   const near=clamp((radius+.239)/max(.22,gap),.0,.993)
   const angle=Math.asin(near)+.164
   const offset=clamp(deltaAngle(outer,axis)*b.dir,-1.276,1.276)
   const push=m.crest?ramp(.009,.584,m.crest.straight)*ramp(1.345,2.05,gap):0
   const landing=m.crest?.o.shape.crossing
   const aim=landing&&flat(p,landing)>1.042?clamp(deltaAngle(outer,direction(p,landing))*b.dir,-1.67,1.67):offset
   const view=outer+b.dir*mix(min(offset,-angle),aim,push)
   const phase=m.crest?1:ramp(.046,.764,b.u)
   preferred+=deltaAngle(preferred,view)*phase
  }
  const escort=w.part==='return'&&w.kind==='guide'&&mode==='free'&&settings.follow&&!looking
  if(escort&&j.next?.kind==='guide'){
   // Look through the turn before passing the waypoint. At its rim
   // the path already bends towards the next section of the descent.
   const corner=deltaAngle(preferred,direction(p,j.next.p))
   // A deliberate recenter must see the actual marker. A stopped
   // runner has no reason to look around a turn they haven't made.
   const advance=ramp(.34,2.27,m.speed)*(1.-ramp(.02,.58,this.wind))
   preferred+=corner*.61*ramp(w.r+3.74,w.r,front)*advance
  }
  // The tracking arm still faces the path home when the basket reaches
  // Ma. A child stepping out of the side view should keep that heading.
  // Rebase the hidden arm once, while the two-shot still owns the frame.
  const leavingMa=j.lesson&&this.shot?.kind==='give'&&mode==='free'&&motion&&settings.follow
  if(leavingMa&&!this.shot.followed&&this.storyWeight>.79&&this.shot.arm!=null&&
   now-this.lastManual>3.05&&!this.wind&&input.up>.37&&abs(input.across)<.69){
   this.yaw+=deltaAngle(this.yaw,this.heading)
   this.orbitRate=0
   this.shot.followed=true
  }
  const gapAngle=deltaAngle(this.yaw,preferred)
  const behind=abs(gapAngle)
  const hand=now-this.lastManual
  const steering=abs(input.across||0)
  const power=input.up??0
  const manual=ramp(1.47,3.05,hand)
  const engage=live?manual*ramp(11.38,6.17,front)*(trial.done?ramp(1.289,.849,trial.age):1):0
  const vaultAngle=motion*engage*ramp(.032,.346,swingBeat)*ramp(.896,.546,swingBeat)
  // The stagger gives the shoulder time to open up before takeoff.
  // Hold that room through contact and the first recovery step.
  const rising=live&&(trial.mode==='stagger'||swingBeat>=0)
  this.vaultRoom=clamp(this.vaultRoom+dt*(rising?2.49:-1.76))
  const vault=engage*ease(this.vaultRoom)
  this.duel=damp(this.duel,engage,live?6.58:4.15,dt)
  if(this.duel<.00031&&!live)this.duel=0
  this.passage=damp(this.passage,engage*(warning?ramp(.029,.688,trial.clockwork):charging?1:braking?1.-ramp(.29,1,trial.clockwork):0),warning?4.97:7.73,dt)
  const lift=live&&trial.kind===1?trial.mode==='gather'?ramp(.184,.778,trial.clockwork):trial.mode==='flight'?1:0:0
  this.airFocus=damp(this.airFocus,lift*manual,9.34,dt)
  const aerial=live&&trial.kind===1
  const spread=aerial?(trial.mode==='gather'?.757*ramp(.231,.926,trial.clockwork):
   trial.mode==='flight'?(.757+.243*ramp(0,.215,trial.clockwork))*ramp(1.18,.733,trial.clockwork):
   trial.mode==='sink'?.193*ramp(.739,.0,trial.clockwork):0):0
  this.apex=damp(this.apex,spread*engage,12.631,dt)
  const opponent=live?clamp((target.y-p.y)*.354,-.59,1.171)+[.026,.117,.214][trial.kind]:0
  this.foeTilt=damp(this.foeTilt,opponent*engage,12.92,dt)
  // A wind call belongs to the world, not to the stick. Keep the
  // held travel direction and orbit intact during a deliberate call.
  const call=j.time-j.callTime<2.77
  const altar=j.land.court?.centre
  const visit=j.part==='dusk'&&altar&&flat(p,altar)<9.91?ramp(1.24,.583,abs(deltaAngle(this.yaw,2.89659)))*ramp(9.91,5,flat(p,altar)):0
  const guiding=this.wind>0||!j.firefly.active&&!call&&j.guiding>4.39&&hand>1.41
  // At dusk the road turns under a carved gateway. Hold the player's
  // direction independently from a glance under the vault, then follow
  // the bell sound toward the steps. Do not pan while looking by hand.
  let arch=0,turnTo=0
  if(j.part==='dusk'&&mode==='free'&&!guiding&&motion&&settings.follow){
   const {u,v}=localCourt(p.x,p.z)
   const facing=ramp(1.22,.47,abs(deltaAngle(this.yaw,1.35)))*ramp(4.01,2.1,abs(v-8.15))*manual
   arch=facing*ramp(-19.09,-14.5,u)*ramp(-4.42,-8.911,u)
   turnTo=facing*ramp(-7.197,-.723,u)*ramp(4.24,-.115,u)
  }
  this.portico+=clamp((arch-this.portico)*smooth(8.43,dt),-2.441*dt,2.14*dt)
  this.procession+=clamp((turnTo-this.procession)*smooth(turnTo<this.procession?5.29:7.46,dt),-1.048*dt,1.61*dt)
  const homecoming=j.idx===0&&j.openingTurn<1.
  const path=front>.63
  let rate=looking||dive?4.7:0
  if(path&&!looking&&!dive&&settings.follow){
   const assist=ramp(1.37,.54,behind)*ramp(.52,0,steering)*ramp(.09,.78,power)
   rate=assist*(chase?2.45:1.55)
   if(chase)rate=max(rate,track*(2.94+.77*ramp(.28,.92,behind)))
   if(w.part==='sunrise'&&power>=0)rate=max(rate,1.59)
   if(homecoming)rate=max(rate,2.14)
  }
  // While his hands are occupied, follow an intended stone-to-stone
  // crossing through turns. Reversing, looking around and stopping all
  // give that authority back. The next footfall stays in the same frame.
  const rescued=j.animation?.item?.kind==='pickUp'&&j.animation.done
  // Seat the walking camera behind the first bend during the blessing.
  // Once moving, follow the shared run only while pushing along the road.
  const sendoff=escort&&motion&&this.storyWeight>.96&&j.animation?.item?.kind==='greet'&&j.animation.done
  if(escort&&path){
   const consent=ramp(.29,.83,forwardIntent)*ramp(-.27,.53,power)
   rate=max(rate,sendoff?6.31:consent*2.85)
  }
  if(leavingMa&&path&&this.shot.followed){
   rate*=ramp(2.42,3.8,flat(j.mother.p,p))
  }
  if(path&&settings.follow&&carrying&&!looking){
   const consent=ramp(.024,.68,forwardIntent)*ramp(.15,.83,front)
   rate=max(rate,rescued?6.31:consent*4.34)
  }
  if(visit>.001&&!guiding)rate*=1.-visit
  if(guiding&&path)rate=6.75
  if(j.lesson?.quiet&&path&&settings.follow&&!looking&&hand>2.91&&!moving){
   const depart=ramp(2.23,3.83,j.lesson.answering)
   rate=max(rate,2.071*depart)
  }
  // Decelerate as the player comes to a stop. A stationary camera stays
  // where it was put, even if a landmark is on the other side of a fork.
  const engageRate=engage*(3.52+1.04*ramp(.252,1.328,behind))*ramp(.292,.769,front)
  const goalRate=max(rate*(guiding?1:manual),engageRate)
  const limit=live?2.476+.536*ramp(.831,1.733,behind):guiding?2.65:rescued||sendoff?6.36:motion&&(returning||m.crest)?2.522:carrying?1.89:looking?1.99:chase?1.62+.43*motion:1.18
  const velocity=clamp(gapAngle*goalRate,-limit,limit)
  this.orbitRate=damp(this.orbitRate,velocity,goalRate>0?10.3:19.2,dt)
  if(manual>.01||guiding)this.yaw+=this.orbitRate*dt
  // At close range the shoulder trails a crossing by a fraction of a
  // step. Lead the approach by part of that turn when the player presses
  // straight ahead. Drop the lead for a side step or a manual orbit.
  const approach=engage*ramp(.478,.927,input.up||0)*ramp(.642,.176,abs(input.across||0))
  const centreGap=deltaAngle(this.yaw,direction(p,target))
  const desired=clamp(centreGap*.69,-.489,.489)*approach*ramp(6.31,2.38,front)*ramp(2.06,1.176,abs(centreGap))
  this.approachBearing=damp(this.approachBearing,desired,approach>.23?13.38:31.44,dt)
  if(abs(this.approachBearing)<.00001)this.approachBearing=0
  if(tree){
   const center=m.attach.angle+PI
   const offset=deltaAngle(center,this.yaw)
   const permit=reveal?1.289+1.49*ramp(.092,.797,reveal.u):1.289
   this.yaw-=Math.sign(offset)*max(0,abs(offset)-permit)*ramp(.0,.32,m.age)
  }
  // Orbit to the open side before the tail takes the load. A boom
  // behind the lip would retract right into his face and hide the grip.
  if(mode==='branch'&&settings.follow&&!m.attach.spring&&manual>0){
   if(this.hook!==m.attach){
    this.hook=m.attach
    const n=m.attach.normal,front=atan2(-n.x,-n.z)
    const at=m.attach.side.clone().addScaledVector(UP,.46)
    let best=-Infinity
    for(const angle of [-1.22,1.22,-.92,.92,-.55,.55,0]){
     const yaw=front+angle
     const eye=at.clone().add(forward(yaw,-2.75)).addScaledVector(UP,.16)
     const room=this.obstruct(at,eye,true)
     const score=room-.32*abs(abs(angle)-.69)-.087*abs(deltaAngle(this.yaw,yaw))
     if(score>best){best=score;this.hookYaw=yaw}
    }
   }
   const correction=deltaAngle(this.yaw,this.hookYaw)
   this.yaw+=clamp(correction*smooth(9,dt),-3.9*dt,3.9*dt)*manual
  }else if(mode!=='branch'&&(this.hook?.exit!=='drop'||mode!=='free'||flat(this.hook.side,p)>1.45||!manual)){
   this.hook=null
  }
  const slope=w.kind==='land'||w.stone||w.kind==='lift'||high&&j.part!=='sunrise'
  const close=front<3.41&&['greet','give','release','pickUp'].includes(w.kind)||j.animation&&['greet','give','pickUp','release'].includes(j.animation.item?.kind)
  this.follow=damp(this.follow,close?1:0,4.91,dt)
  const valley=chase&&p.y>4.5&&p.y-target.y>2.91
  let targetPitch=climb?-.137:swing?.127:fly?(m.attach.o.chimney?-.108:.082):slope?.366:chase?.207:.159
  if(j.part==='return'&&w.kind==='greet')targetPitch=.087
  if(j.part==='return'&&w.kind!=='greet')targetPitch=.127+clamp(.511*atan2(p.y-target.y,front),-.071,.103)
  if(w.kind==='fruit'&&w.jump&&front<3.47)targetPitch=.029
  if(w.kind==='climb'&&front<2.77)targetPitch=-.037
  if(j.part==='sunrise')targetPitch=mix(.167,.024,ramp(0,8.6,j.timePart))
  if(valley)targetPitch=.644
  else if(track>.001){
   const tilt=atan2(p.y-target.y+.185,front)
   const pitch=clamp(.17+.759*tilt,-.211,.638)
   targetPitch=mix(targetPitch,pitch,track*ramp(1.34,2.66,front))
  }
  if(this.portico>0)targetPitch=mix(targetPitch,-.267,this.portico)
  if(this.procession>0)targetPitch=mix(targetPitch,-.213,this.procession)
  if(visit>0)targetPitch=mix(targetPitch,-.107-.129*ramp(4,.63,flat(p,altar)),visit)
  if(j.part==='gorge'&&w.kind==='swing')targetPitch=.204
  if(mode==='free'&&m.ground&&m.foot.depth>-.126){
   targetPitch=mix(targetPitch,w.kind==='land'?.123:.047,ramp(-.126,.21,m.foot.depth))
   // Keep the recovering hand in frame and the eye above a low stone
   // when swimming back towards the camera.
   targetPitch=mix(targetPitch,.293,m.foot.afloat||0)
  }
  if(mode==='branch')targetPitch=.079
  if(tree)targetPitch=m.attach.perching?.282:m.attach.bough?.087:m.attach.cling<-.2?.164:-.117
  if(m.crest||returning)targetPitch=returning?.479:.342
  if(!m.ground&&!looking)targetPitch+=clamp(-m.v.y*.014,-.079,.113)
  targetPitch=mix(targetPitch,.185-.123*this.airFocus-.06*motion*ramp(3.424,1.403,front),this.duel)
  if((settings.follow&&(moving||this.lastManual<0||live)||looking||guiding)&&manual>0){
   // The updraft starts with a short crouch. Let the tilt gather speed
   // with it before looking up the hollow instead of snapping off the ledge.
   const liftIn=fly?ramp(-.013,.129,m.age):1
   this.pitch=damp(this.pitch,targetPitch,(guiding?5.4:looking?4.82:2.87)*manual*liftIn,dt)
  }
  // A low trailing camera, with a little more room for long leaps. When
  // crossing the ford the extra angle reveals what's immediately underfoot.
  this.widen=damp(this.widen,ramp(3.08,6.21,m.speed),3.7,dt)
  this.edge=damp(this.edge,+!!slope,4.28,dt)
  this.air=damp(this.air,+(!m.ground&&!climb),5.2,dt)
  this.high=damp(this.high,+(swing||fly||valley),4.6,dt)
  const step=this.edge,stretch=this.air,far=this.high
  const portrait=1-ramp(.66,1.51,this.view.aspect)
  const passageWidth=ramp(.68,.419,this.view.aspect)*(1+.56*ramp(.496,.413,this.view.aspect))
  this.chargeRoom=damp(this.chargeRoom,trial?.kind===2?this.passage*passageWidth:0,6.41,dt)
  const range=2.145+this.duel*(.317-.169*ramp(3.616,1.54,front)*motion)+this.passage*(.386+.468*portrait)+.808*this.chargeRoom+this.airFocus*(.686+.783*this.highLook)+1.608*this.apex+this.portico*.271+this.procession*.467+this.shrineArc*.51+.11*step+.19*portrait+(.184*this.widen+.28*stretch+.229*far)*motion
  const distance=(this.settings.distance||defaultCameraDistance)*this.zoom
  // When the actors pass on opposite sides, the distance to the nearer
  // face can collapse before the camera has turned. Measure the next
  // fraction of a second in the turning frame. The portrait camera can
  // dolly outward for the crossing, then let the trailing shot close in.
  let clearance=0
  if(engage&&front<9.47){
   const ratio=max(.366,this.view.aspect)
   for(const ahead of [0,.151,.302]){
    const x=target.x-p.x+(trial.enemy.v.x-m.v.x)*ahead
    const z=target.z-p.z+(trial.enemy.v.z-m.v.z)*ahead
    const bearing=this.yaw+this.arcFrame+this.orbitRate*ahead*.81
    const span=abs(x*cos(bearing)-z*sin(bearing))
    const depth=x*sin(bearing)+z*cos(bearing)
    const width=span*.549/min(.776,ratio*.844)
    const margin=width-.647*depth+.223
    clearance=max(clearance,margin-range*distance)
   }
   clearance=engage*min(1.219+1.068*portrait,clearance)*ramp(9.47,6.866,front)
  }
  this.crossing+=clamp((clearance-this.crossing)*smooth(clearance>this.crossing?9.13:4.26,dt),-2.894*dt,6.381*dt)
  if(this.crossing<.00012)this.crossing=0
  // Leave the spread of the wings and the trailing tail in shot
  // when the vertical field reaches its limit on a tall display.
  const pullBack=vault*((aerial?1.193:.531)+1.08*ramp(.739,.438,this.view.aspect))
  const length=(this.length=damp(this.length,range*distance+.287*vaultAngle+pullBack+.317*portrait*this.fatherTurn,8.75,dt))+this.crossing
  const dash=clamp(this.cameraShake)*motion
  this.cameraShake=max(0,this.cameraShake-4.1*dt)
  // As he reaches, open the line of sight from the player's shoulder
  // to the picking hand. Keep the control axis independent of the framing
  // shift, and yield immediately to anyone working the camera.
  const pluck=j.animation?.item?.fruit?j.animation:null
  const fruit=pluck?.item.fruit||w.fruit
  let offsetAngle=0,reach=0
  if(fruit&&mode==='free'&&motion&&settings.follow){
   const near=flat(p,fruit.p),bias=deltaAngle(this.yaw,direction(p,fruit.p))
   if(near<4.2){
    const toward=pluck?deltaAngle(this.yaw,pluck.axis):bias
    const age=pluck?j.time-pluck.when-pluck.mark*pluck.duration:-1
    reach=ramp(4.21,.69,near)*ramp(1.82,.586,abs(toward))*(1.-ramp(.071,.529,age))*manual
    // A deliberate recenter on a narrow fork must point the player
    // down the remaining step. Save the wider reveal for the reach.
    const centering=pluck?0:ramp(.0,.37,this.wind)*ramp(2.42,.59,m.speed)
    offsetAngle=clamp(toward-.82,-.263,0)*reach*(1.-.78*centering)
   }
  }
  this.toFruit=damp(this.toFruit,reach,6.44,dt)
  const speed=manual>.5?.716:1.324
  this.fruitArc+=clamp((offsetAngle-this.fruitArc)*(1.-Math.exp(-dt*5.87)),-speed*dt,speed*dt)
  // Drift to the free side so the knot, tail and landing are all
  // visible during the release. Preserve the stick's movement axis.
  const leaving=m.magnet?.rope&&m.mode==='free'
  const away=swing?ramp(.075,.51,m.age):leaving?1-ramp(.071,.649,m.sinceLeap):0
  const flank=swing?m.attach.wrap:leaving?m.magnet.wrap:1
  const arc=motion&&settings.follow?-manual*.395*away*flank:0
  this.swingArc+=clamp((arc-this.swingArc)*smooth(8.82,dt),-1.11*dt,1.11*dt)
  // Keep the receiver alongside the hair silhouette. Begin the pan
  // with the throw, so a change of runner never swivels the controls.
  const throwing=j.animation?.tag!=null&&j.animation.tag<2
  const relay=throwing?j.troop[j.animation.tag+1].p:null
  const look=relay||target
  const shoulder=chase&&settings.follow&&!guiding&&motion?manual*(throwing?1:ramp(.71,1.9,front))*ramp(.44,1.18,j.timePart):0
  const error=deltaAngle(this.yaw,direction(p,look))
  const room=clamp(.171+error*.83,-.287,.466)
  const align=throwing?ramp(.048,.524,j.time-j.animation.when):track
  const framing=shoulder*mix(.17,room,align)*ramp(1.86,1.04,abs(error))
  this.pursuit+=clamp((framing-this.pursuit)*smooth(8.13,dt),-dt*1.23,dt*1.23)
  this.relay=damp(this.relay,shoulder,6.53,dt)
  // Across each cataract let the river sweep into view at the crest.
  // Never rotate movement inputs, or reframe during a manual look.
  let sweep=0
  if(fly&&motion&&manual&&settings.follow){
   const {u,o}=m.attach
   if(!o.chimney)sweep=(o.id===1?-.581:.617)*bell((u+.014)/.874)**2*manual
  }
  this.flyArc+=clamp((sweep-this.flyArc)*smooth(8.76,dt),-1.071*dt,1.071*dt)
  const arrival=w.kind==='pickUp'||w.part==='storm'&&j.next?.kind==='pickUp'
  const tending=(carrying||arrival)&&motion&&settings.follow&&!guiding
  const shoulderFavour=tending?manual*(arrival?.396:clamp(.377-.373*gapAngle,.131,.553)):0
  this.nursery+=clamp((shoulderFavour-this.nursery)*smooth(6.31,dt),-1.11*dt,1.22*dt)
  // The target stone can pass behind the foot for one tick before
  // the next stone takes over. Filter the shoulder turn separately
  // so the controls retain their bearing through a landing.
  this.carryYaw=damp(this.carryYaw,this.nursery,18.7,dt)
  const devotion=visit&&settings.follow&&motion?visit*manual*ramp(5.34,1.32,flat(p,altar))*(.615+.385*ramp(2.94,.27,m.speed)):0
  this.shrineArc+=clamp((devotion*.438-this.shrineArc)*smooth(4.034,dt),-.789*dt,.708*dt)
  // Establish one shoulder on approach, before the first warning.
  // Leave the steering frame alone so forward still closes the gap.
  // Before the creature wakes, let a deliberate recenter point along
  // the walking line. Introduce the wider shoulder only on approach.
  const approachArc=live?1:(.31+.416*ramp(.24,2.46,m.speed))*(1-ramp(.017,.548,this.wind))
  const ready=trial&&mode==='free'&&!trial.done&&!trial.shelter&&settings.follow?manual*approachArc*ramp(15.3,8.74,front):0
  const arcSide=motion*max(engage,ready)*(.511+.489*ramp(6.31,1.47,front))*ramp(1.438,.28,behind)
  // In the pocket, see the two torsos in profile. The camera makes
  // room for the point of contact without rotating the input basis.
  const profile=ramp(4.17,1.56,front)*ramp(.638,.934,this.view.aspect)*(.986-.614*this.highLook)
  const frameBias=arcSide*(.513+.821*profile+.214*vaultAngle)
  this.arcFrame+=clamp((-frameBias-this.arcFrame)*smooth(4.11,dt),-1.417*dt,.934*dt)
  // Kesari runs on the left. Favour that shoulder while the two
  // runners share the road. Follow the child's controls through a stop,
  // a wrong turn or a manual pan. Never change the steering basis.
  let shareRoad=0,wrapBend=0
  if(escort&&motion&&manual&&j.companion){
   const dx=j.companion.p.x-p.x,dz=j.companion.p.z-p.z
   const lateral=dx*cos(this.yaw)-dz*sin(this.yaw)
   const depth=dx*sin(this.yaw)+dz*cos(this.yaw)
   shareRoad=manual*(1.-ramp(.02,.63,this.wind))*ramp(-1.43,.322,depth)*ramp(5.41,3.719,depth)*ramp(.18,1.214,lateral)*ramp(1.63,.697,behind)
   wrapBend=shareRoad*ramp(1.48,2.16,lateral)
  }
  this.fatherLead=damp(this.fatherLead,shareRoad,manual<.4?15.7:5.919,dt)
  this.fatherTurn=damp(this.fatherTurn,wrapBend,8.29,dt)
  this.escortArc=(.033+.204*portrait)*this.fatherLead+(.251+.079*portrait)*this.fatherTurn
  const lensYaw=this.yaw+this.escortArc+this.arcFrame+this.procession*1.163+this.shrineArc*.625+this.fruitArc+this.swingArc+this.pursuit+this.flyArc-this.carryYaw
  const dir=forward(lensYaw),right=forward(lensYaw-PI/2)
  const advance=motion*(.035+.13*ramp(.36,5.63,m.speed)+.24*far)
  const side=this.side=damp(this.side,(.337-.168*step-.485*this.nursery+.241*this.shrineArc+.01*this.follow-.099*far-this.procession*.564+this.relay*(.091+.155*step+.081*far))*(1.-.56*portrait)-this.fatherLead*(.146+.245*portrait),5.12,dt)
  const hanging=mode==='branch'&&!m.attach.spring
  const inverted=hanging?m.attach.invert:0
  // Keep the drop in the same shot until he moves clear of the root.
  const fallRoom=mode==='free'&&this.hook?ramp(1.45,.36,flat(this.hook.side,p)):0
  const hookView=this.hangView=damp(this.hangView,hanging?1:fallRoom,hanging?14:7,dt)
  const height=dive?.96:climb?1.014:fly?.921:swing?.977:mode==='branch'?.732-.27*inverted:.809+.072*this.follow+.011*step
  this.watch=damp(this.watch,height,7.77,dt)
  // Track the centre of mass through a leap. Low ledges are absorbed by
  // the legs. A fall should crest, then settle without a camera bounce.
  const tracked=m.mode==='free'?(m.riser?.height??m.rootHeight??p.y):p.y
  const delta=tracked-this.pastHeight
  this.pastHeight=tracked
  if(m.ground&&this.onGround&&abs(delta)>.065)this.stepOffset=clamp(this.stepOffset-delta,-.254,.258)
  this.onGround=m.ground
  this.stepOffset=damp(this.stepOffset,0,14.4,dt)
  const baseHeight=tracked+this.stepOffset
  const tension=looking?14:m.ground?(abs(baseHeight-this.floor)<.19?9.53:13.12):9.61
  this.floor=damp(this.floor,baseHeight,tension,dt)
  this.floor=clamp(this.floor,baseHeight-.235,baseHeight+.172+this.over*.265)
  const falling=mode==='free'&&!m.ground?ramp(1.13,10.36,-m.v.y):0
  this.descent=damp(this.descent,falling,falling>this.descent?12:6.1,dt)
  const pivot=V(p.x,this.floor+this.watch-.297*this.descent,p.z)
  // Frame the arc around its resting point instead of panning with
  // every swing. Leave some room on both sides for the roll.
  if(hanging)pivot.addScaledVector(m.attach.tangent,-.86*m.attach.sway)
  // The head moves ahead of the waist during the pull, particularly
  // noticeable with a foreshortened view from the next stone.
  const wet=mode==='free'&&m.ground?m.foot.afloat||0:0
  // Carry the raised boom through the first part of the kick. Otherwise
  // leaving the surface cuts straight from overhead to a face close-up.
  const swim=this.waterView=damp(this.waterView,wet,wet?12:3.72,dt)
  this.swimLead=damp(this.swimLead,.221*swim*clamp(m.speed*.53),9,dt)
  if(this.swimLead>.001)pivot.addScaledVector(forward(m.yaw),this.swimLead)
  pivot.y+=this.toFruit*.096
  const at=pivot.clone().addScaledVector(dir,advance)
  // Store the framing offset relative to the moving shoulder. Releasing
  // an interaction may change the next target by several metres.
  const bias=V()
  if(this.follow>.007&&front<4.64){
   const q=j.animation?.p||j.focus
   const focus=base(pivot,q,.33)
   focus.y=clamp(focus.y,p.y+.68,p.y+1.23)
   bias.copy(focus).sub(at).multiplyScalar(this.follow*.65*ramp(4.64,2.77,front))
  }
  bias.y+=this.foeTilt+.163*this.duel+.142*vaultAngle+.386*this.apex
  if(live){
   const projected=(target.x-p.x)*right.x+(target.z-p.z)*right.z
   const speed=trial.enemy.v.dot(right)
   const wrap=ramp(.77,1.973,abs(projected))*ramp(6.11,3.54,front)
   const fill=max(this.passage,wrap)
   const shoulder=projected+.129*speed*fill
   const through=ramp(.079,1.633,this.crossing)
   const margin=mix(.639,1.416,fill)*(1.-.432*portrait)+1.642*through
   const share=clamp(shoulder*mix(mix(.336,.514,fill),.488,through),-margin,margin)-side*.673
   bias.addScaledVector(right,engage*share)
  }
  this.lead.lerp(bias,smooth(11.9,dt))
  at.add(this.lead)
  at.addScaledVector(right,side*(1-.89*hookView))
  if(this.first){this.center.copy(at);this.first=false}
  this.center.lerp(at,smooth(26,dt))
  const probe=V(p.x,mix(baseHeight,this.floor,.46)+.78,p.z)
  if(hanging)probe.lerp(pivot,hookView)
  // From the water only the head must clear the stone. A waist-level
  // probe would shorten the boom even after the eye has risen above it.
  if(swim>.001){
   probe.y+=.202*swim
   probe.addScaledVector(forward(m.yaw),this.swimLead)
  }
  const elevation=this.sightAbove(probe,dir,length,this.crest(probe,dir,length,dt),engage,dt)
  const end=this.center.clone().addScaledVector(dir,-length*cos(elevation)).addScaledVector(UP,length*sin(elevation))
  const post=this.passPost(probe,end,right,dt)
  if(post)end.addScaledVector(right,post)
  // A thick limb's camera collider can cover both the hook and
  // the child. Keep enough viewing distance for the whole inverted
  // body, using the existing foreground timber cutaway in tight forks.
  const allowed=max(this.obstruct(probe,end,true),min(1,2.38/length)*hookView)
  const retract=max(allowed,this.clear-5.3*dt)
  this.clear=this.clear>1?allowed:min(retract,damp(this.clear,allowed,allowed<this.clear?22:5.63,dt))
  // Contract the arm toward the composition, keeping the optical axis
  // stable as the wall passes. Close obstructions naturally crop the legs.
  const tight=ramp(.853,.252,this.clear)
  const frame=this.center.clone().lerp(probe,tight*.35)
  if(engage&&this.highLook>0){
   const k=engage*this.highLook*ramp(6.414,2.033,front)
   const mid=p.clone().lerp(target,.479-.205*this.airFocus)
   mid.y=mix(frame.y,(p.y+target.y)*.5+.916,.61)
   frame.lerp(mid,k*.886)
  }
  frame.y+=tight*.17
  const from=frame.clone().addScaledVector(dir,-this.clear*length*cos(elevation))
  // Keep the eye out over the shelf during the bird's ascent.
  // A low ray from the feet can touch the lip even after the lens
  // is above it. Continue to verify the compressed horizontal arm.
  const ledge=this.highLook*this.airFocus*ramp(1.02,.37,this.clear)
  if(ledge>.001)from.addScaledVector(dir,-length*cos(elevation)*(.894-this.clear)*ledge)
  const overWater=swim*ramp(.28,.681,elevation)
  from.y+=length*sin(elevation)*mix(this.clear,1,max(this.highLook,overWater))+.068*tight
  if(engage||this.highLook>.04)this.outsideBark(from,dt)
  from.y=max(terrain(from.x,from.z)+.22,floorWater(from.x,from.z,j.land.rise)+.14,from.y)
  this.previousEye=engage||this.highLook>.04?from.clone():null
  const aim=frame
  if(overWater>0)aim.lerp(pivot,overWater*tight)
  if(this.shrineArc>0)aim.y+=this.shrineArc*.247
  if(this.post?.post&&post){
   const beam=this.post.p.y+2.041
   from.y-=ramp(beam-.57,beam+.63,from.y)*.71*ramp(0,.348,abs(post))
  }
  if(post){
   from.addScaledVector(right,post*this.clear)
   aim.addScaledVector(right,post*.116*this.clear)
  }
  const touch=j.arts.moment
  const impulseAge=touch?now-touch.now:9
  if(motion&&impulseAge>=0&&impulseAge<.287&&touch.jolt>0){
   // A short displacement in the projected direction of contact,
   // followed by a smaller reversal. No clock-phase-dependent noise.
   const t=impulseAge/(touch.special?1:.773)
   const kick=ramp(-.005,.033,t)*ramp(.146,.051,t)-.268*bell((t-.108)/.179)
   const change=touch.change.clone().normalize()
   const energy=kick*touch.jolt*(touch.special?1:.846)
   const dx=clamp(change.dot(right),-1,1)*energy
   const dy=change.y*energy
   aim.addScaledVector(right,.041*dx)
   aim.y+=.043*dy
   from.addScaledVector(right,-.017*dx)
   from.y-=.013*dy
  }else if(dash>0){
   from.y+=.021*dash*sin(now*27)
   from.x+=.009*dash*cos(now*22)
  }
  let fov=43.71+this.duel*5.623+this.passage*4.251+this.airFocus*5.19+this.apex*15.476+this.shrineArc*16.54+this.portico*7.26+this.procession*6.9+1.23*step+motion*(2.76*this.widen+2.32*far+.96*stretch)-this.follow*.76
  let iris=motion*(.66+.16*this.widen)+this.follow*1.44
  let focus=from.distanceTo(pivot)
  const opening=!!motion&&j.openingTurn<1
  if(!opening&&(mode==='free'||this.shot&&mode!=='sun')){
   const priority=j.animation||j.listening?.quiet&&j.lesson!==this.exitTalk?1:1-ramp(.0,.24,this.wind)
   const vignette=this.storyLens(from,aim,dt,manual*priority)
   if(vignette.weight>.001){
    const n=vignette.weight
    fov=mix(fov,vignette.fov,n);iris=mix(iris,3.8,n)
    focus=mix(focus,vignette.focus,n)
   }
  }
  if(opening){
   const portrait=this.title(time),u=this.intro
   const settle=ramp(.31,1.76,u),turnBack=j.openingTurn
   const glance=ramp(2.64,4.32,min(u,j.farewell))*(1-ramp(5.41,7.23,u)*.86)
   const mother=j.mother.p
   // The follow arm leaves Ma with the child. Even an immediate sprint
   // must not take him through a stationary lens during the orbit.
   const focusAt=base(mother,V(),.46).addScaledVector(p,.46+.54*ramp(1.34,2.36,u))
   focusAt.y+=.876-.092*bell((u-1.42)/1.31)
   const stage=offset(focusAt,.146,.204,-1.972)
   // Drift to his mother's side as he asks about the high mango.
   // Keep the pivot on the child when movement takes over halfway.
   const last=ramp(5.54,7.23,u)
   stage.lerp(offset(p,-1.203,1.114,-.59),glance)
   focusAt.lerp(offset(p,-.128,1.035,-.036),glance)
   if(u>2.16){
    // Pass on the open side of the rangoli, keeping both faces visible
    // as the child turns. Ease around the child before settling behind him.
    stage.addScaledVector(V(.991,.074,-.31),last)
    focusAt.addScaledVector(V(-.056,.063,.071),last)
   }
   const rising=ramp(6.96,8.48,u)*(1-ramp(8.61,10.36,u))*ramp(5.12,6.21,j.farewell)
   focusAt.y+=.19*rising
   stage.y+=.114*rising
   const entrance=base(portrait.from,stage,settle)
   const depart=direction(entrance,p)
   const endAngle=direction(from,p)
   const desired=deltaAngle(depart,endAngle)
   if(this.departure==null&&turnBack>0){
    // A tall viewport pulls the shoulder inward. When both routes
    // are almost equal keep the camera on Anjana's open side.
    this.departure=desired>2.771&&j.farewell>5.93?desired-TAU:desired
   }
   if(this.departure!=null)this.departure+=deltaAngle(this.departure,desired)
   const angle=depart+(this.departure||0)*turnBack
   const length=mix(flat(entrance,p),flat(from,p),turnBack)+.21*bell(turnBack)
   const q=p.clone().add(forward(angle,-length))
   q.y=mix(entrance.y,from.y,turnBack)+.244*bell(turnBack)
   from.copy(q)
   const watch=base(portrait.at,focusAt,settle)
   aim.lerp(watch,1-turnBack)
   const depth=from.distanceTo(focusAt)-.061*glance
   focus=mix(mix(portrait.focus,depth,settle),focus,turnBack)
   iris=mix(mix(portrait.iris,3.8+.91*glance,settle),iris,turnBack)
   fov=mix(mix(portrait.fov,34.4-4.77*glance,settle),fov,turnBack)
  }
  if(mode==='sun'){
   const a=this.final(j),k=ramp(0,.46,m.age)
   from.lerp(a.from,k);aim.lerp(a.at,k);fov=mix(fov,a.fov,k);iris=mix(iris,a.iris,k)
  }
  // Bring the follow lens's framing constraint into the last part of
  // the orbit. Switching the correction on at the end used to tilt the
  // entire image in a single frame, even when both feet were still.
  if(!opening&&(j.part==='breeze'||this.nearRise||this.nearPull)){
   this.pastFamily(from,aim,dt)
   focus=max(.51,focus-this.nearPull)
  }
  const orbitFit=opening?ramp(.57,.991,j.openingTurn):1
  if(orbitFit>0&&mode!=='sun'){
   const orbitFov=fov
   // Preserve feet and crown on uneven terrain and at fully compressed
   // spring length. Keep slack above him to see the next handhold.
   if(engage>.1){
    const high=clamp(this.highLook*1.738)*engage
    const front=(aim.x-from.x)*dir.x+(aim.z-from.z)*dir.z
    if(front<.942)aim.addScaledVector(dir,(.942-front)*high)
   }
   const radial=max(.096,flat(p,from))
   const horizontal=max(.092,flat(aim,from))
   const theta=atan2(from.y-aim.y,horizontal)
   const floor=baseHeight
   let top=atan2(from.y-floor-1.267,radial)
   const pat=j.animation?.item?.kind==='greet'?j.animation:null
   const age=pat?clamp((now-pat.when)/pat.duration):0
   const greeting=pat?ramp(.074,.262,age)*ramp(.931,.701,age):0
   // Once he offers his hand, make room for a closer two-shot.
   // Preserve the basket and both faces, then give running clearance
   // back to the feet before returning the camera to the player.
   const conversation=this.shot?.kind==='give'&&this.storyWeight>0?j.lesson:null
   const handShot=conversation?ramp(.781,2.966,conversation.age)*ramp(3.79,2.86,conversation.answering)*conversation.framing*ramp(1.54,.18,m.speed):0
   const palm=conversation?ramp(.086,.861,conversation.u)*ramp(3.56,1.58,conversation.answering):0
   const crop=(.336+.205*palm)*handShot*ramp(1.22,1.666,this.view.aspect)*this.storyWeight
   const feetCut=crop+mix(0,.833,ramp(1.61,.49,radial))*ramp(.82,.14,this.descent)+.326*greeting*this.storyWeight+1.239*this.shrineArc*ramp(2.93,.61,m.speed)
   // Account for an adult approaching the lens beside the child.
   // Use forward depth rather than radial distance at the frame edge.
   // A small head start on the rise keeps the tilt ahead of the hair.
   const family=j.part==='return'||j.part==='breeze'
   const father=j.companion.p,mother=j.mother.p
   const kneel=pat?.81*ramp(.739,.492,age):w.kind==='greet'&&flat(father,p)<3.55?.81:0
   this.parentKnee=damp(this.parentKnee,kneel,7.4,dt)
   this.motherKnee=damp(this.motherKnee,ramp(3.43,1.22,flat(mother,p)),7.4,dt)
   let spare=0
   if(family&&settings.follow&&manual>0&&mode==='free'){
    const dx=(aim.x-from.x)/horizontal,dz=(aim.z-from.z)/horizontal
    for(const adult of [father,mother]){
     const x=adult.x-from.x,z=adult.z-from.z,depth=x*dx+z*dz
     if(depth<.93||depth>12.7)continue
     const side=abs(x*dz-z*dx)/depth
     const frameRoom=ramp(radial-.53,radial+.26,depth)*ramp(.71,.09,this.nearRise)
     const keep=(adult===father?1.-handShot*.971*this.storyWeight:1)*ramp(1.1,.56,side)*ramp(.93,1.68,depth)*ramp(12.7,7.38,depth)*frameRoom
     const height=adult===father?2.046-.657*this.parentKnee:1.812-.454*this.motherKnee
     const crown=atan2(from.y-adult.y-height,depth)
     spare=max(spare,(top-crown)*keep*manual)
    }
   }
   this.familyRoom=damp(this.familyRoom,clamp(spare,0,.47),spare>this.familyRoom?21.4:7.2,dt)
   top-=this.familyRoom
   let bottom=atan2(from.y-floor+.052+.25*inverted-feetCut,radial)
   if(live){
    const toward=V(aim.x-from.x,0,aim.z-from.z).normalize()
    const depth=(target.x-from.x)*toward.x+(target.z-from.z)*toward.z
    if(depth>.832){
     const peak=atan2(from.y-target.y-(trial.form.crown+.059+.719*this.apex),depth)
     const dip=atan2(from.y-target.y+.07,depth)
     top=mix(top,min(top,peak),engage)
     const feet=max(bottom,dip)
     // Keep the standing opponent in the lower half of the same
     // composition as the rising child, including on the way down.
     bottom=mix(bottom,feet,vault)
     const gap=max(0,feet-top)
     const fit=min(68+6*this.apex,gap*180/PI*1.161)
     fov=mix(fov,max(fov,fit),engage)
     fov=mix(fov,max(fov,58.8),vault)
    }
   }
   const portraitF=max(1,1.4/this.view.aspect)
   const room=.821+.142*ramp(.22,.96,this.storyWeight)
   const halfFov=Math.atan(Math.tan(fov*PI/360)*portraitF)
   const wanted=min(.527,(bottom-top)*(.544+.027*ramp(.034,.197,this.familyRoom)))
   if(wanted>halfFov)fov=min(79,360/PI*Math.atan(Math.tan(wanted)/portraitF))
   // The separation of the two actors' feet collapses as the knee
   // lifts. Allow extra room immediately but give it back gradually.
   if(vault&&this.combatFov>fov){
    const release=max(this.combatFov-26*dt,damp(this.combatFov,fov,7.6,dt))
    fov=mix(fov,release,ramp(.031,.436,vault))
   }
   this.combatFov=live?fov:0
   // The lens limits the final vertical field on portrait devices.
   // Use that same limit when fitting a leaping crown under the HUD.
   const ideal=Math.tan(fov*PI/360)*portraitF
   const tangent=mix(ideal,min(ideal,Math.tan((82+this.pairRoom)*PI/360)),engage)
   const hi=top+Math.atan(tangent*(.906-.076*this.airFocus))
   const lo=bottom-Math.atan(tangent*room)
   const easeClamp=x=>.5*(x+sqrt(x*x+.00056))
   const corrected=lo>hi?(lo+hi)*.5:theta+easeClamp(lo-theta)-easeClamp(theta-hi)
   aim.y=from.y-horizontal*Math.tan(mix(theta,clamp(corrected,-1.46,1.47),orbitFit))
   fov=mix(orbitFov,fov,orbitFit)
  }
  // Stay beside the basket until Jambu has both hands on it. Carry
  // the existing orbit into the close-up, yielding to a manual look.
  if(j.race?.swipe&&j.timeIn<1.24&&motion&&settings.follow){
   const t=j.timeIn,axis=j.race.axis
   const middle=offset(p,0,.68,0).addScaledVector(axis,.23)
   const side=V(axis.z,0,-axis.x)
   if(j.race.side==null)j.race.side=side.dot(from.clone().sub(p))<0?-1:1
   const shoulder=middle.clone().addScaledVector(side,j.race.side*1.94).addScaledVector(axis,.43)
   shoulder.y+=.36
   const take=manual*ramp(.018,.415,t)*ramp(1.235,.798,t)*ramp(.55,.95,this.obstruct(middle,shoulder))
   const angle=direction(middle,from)
   const radius=mix(flat(middle,from),flat(middle,shoulder),take)
   const sweep=deltaAngle(angle,direction(middle,shoulder))
   const eye=middle.clone().add(forward(angle+sweep*take,radius))
   eye.y=mix(from.y,shoulder.y,take)
   from.copy(eye);aim.lerp(middle,take)
   focus=mix(focus,from.distanceTo(middle),take)
   iris=mix(iris,3.37,take);fov=mix(fov,42.4,take)
  }
  this.fitPair(dt,from,aim,trial,engage)
  const bank=swing?-.024*clamp(m.attach.rate,-1,1)-.034*m.attach.drift:fly?.025*sin(m.age*2.17):-.006*m.lean
  const roll=this.bank=damp(this.bank||0,bank*motion,8.52,dt)
  // Frame the space the two children have to cross. Let the camera
  // follow the jump in, then close up gently while the player pulls.
  const link=j.canopy
  const visitor=link.hiding.scene
  if(visitor){
   const relative=abs(deltaAngle(this.yaw,direction(p,visitor.p)))
   const pause=mode==='free'&&motion&&settings.follow?manual*ramp(1.09,.53,relative)*
    ramp(1.122,.214,m.speed)*ramp(5.413,3.988,visitor.distance)*ramp(.82,1.807,visitor.distance):0
   this.discover=damp(this.discover,pause,manual<.4?13.52:6.42,dt)
   const part=this.discover*ramp(0,.94,visitor.time)*ramp(visitor.visitEnd,visitor.visitEnd-1.19,visitor.time)
   if(part>.001){
    const face=offset(visitor.p,0,.549,0)
    const close=offset(p,0,.974,0)
    // Centre the pair's line, including on the left fork. Pick a side
    // before the move, so the hero cannot cover a smaller friend mid-cheer.
    const facing=direction(p,visitor.p),out=forward(facing),across=forward(facing-PI/2)
    if(visitor.shotSide===undefined){
     const visible=from.clone().lerp(face,flat(p,from)/max(.01,flat(face,from))).sub(p)
     visitor.shotSide=visible.dot(across)<-.051?-1:1
    }
    const shoulder=visitor.shotSide
    const camera=close.clone().addScaledVector(out,-1.336).addScaledVector(across,.989*shoulder)
    camera.y+=.163
    const centre=close.lerp(face,.697).addScaledVector(across,-.118*shoulder)
    centre.y+=.035
    const open=ramp(.57,.98,this.obstruct(centre,camera))
    const take=part*open
    from.lerp(camera,take);aim.lerp(centre,take)
    fov=mix(fov,36.73,take)
    focus=mix(focus,from.distanceTo(face),take)
    iris=mix(iris,2.88,take)
   }
  }else this.discover=0
  const sideShot=link.close||link.active&&link.mode==='wind'&&link.near
  const wanted=settings.follow&&motion?manual*(sideShot?1:link.answer):0
  // The gust can start in a single frame, even while Hanuman is still
  // braking. Ease into the long move across the gap. A drag takes over
  // without waiting for the normal release of the two-shot.
  this.piluLead=damp(this.piluLead,wanted,manual<.24?19:7.6,dt)
  this.piluShot=damp(this.piluShot,this.piluLead,wanted?6.86:manual<.24?11.2:5.97,dt)
  if(this.piluShot>.001){
   const h=this.piluShot,tip=link.friend.p
   const gap=flat(p,tip),inAir=link.mode==='spring',tug=link.pulled
   const coming=inAir?ramp(-.077,.814,link.elapsed):link.met>=0?1:0
   this.piluSweep=damp(this.piluSweep,coming,7.61,dt)
   const tight=this.piluSweep
   // As they step back, follow the hands around Pilu to catch his
   // answer. Finish on the side that already faces the next branch.
   // A half-finished pull holds the shot and manual orbit takes priority.
   const release=link.mode==='safe'?1:link.mode==='recover'?clamp(link.elapsed/.814):0
   const progress=tug*.692+release*.308
   const arc=ramp(-.049,1.074,progress)
   const exchange=link.saved?link.answer*ramp(0,.884,link.elapsed):0
   const centre=p.clone().lerp(tip,.46-.116*arc)
   centre.y+=.557+.014*tight+.169*(inAir?bell(link.elapsed/link.leap.flight):0)+.044*arc
   const boom=V(2.62-.706*tight,.432-.263*tight,-1.147+.886*tight)
   boom.applyAxisAngle(UP,-2.995*arc)
   boom.y+=.517*bell(arc)+.106*arc
   boom.multiplyScalar(1.-.134*exchange)
   centre.y+=.088*exchange
   const shot=centre.clone().add(boom)
   if(tug>.01&&h>.957&&wanted>.98){
    this.yaw+=deltaAngle(this.yaw,direction(shot,centre))
    this.orbitRate=0
   }
   from.lerp(shot,h);aim.lerp(centre,h)
   fov=mix(fov,50.7-9.16*tight+4.32*ramp(2.95,4.14,gap),h)
   focus=mix(focus,from.distanceTo(centre),h)
   iris=mix(iris,1.26+2.118*tight,h)
  }
  const fig=j.honey.last
  if(this.figView&&this.figView.fig!==fig)this.figView=null
  if(fig?.share&&!this.figView)this.figView=new FigView(fig,j.honey.visits.find(v=>v.share===fig))
  if(this.figView&&!this.figView.done){
   const shot={from,aim,focus,fov,iris}
   this.figView.update(this,dt,input,manual,shot)
   fov=shot.fov;iris=shot.iris;focus=shot.focus
  }
  // Only a sustained invitation moves the camera. Travel still uses
  // the original bearing. Orbiting by hand takes over that same arc.
  const guest=j.firefly
  if(!guest.active&&!this.lampArc)this.lampStop=false
  if(this.lampArc>.0001&&hand<.14){
   this.lampStop=true
  }
  const offer=guest.waiting&&guest.age>.418&&manual>.971&&settings.follow&&motion&&!this.lampStop
  if(offer&&!this.lampArc){
   this.lampHead=guest.yaw;this.lampPan=false
   const gap=abs(deltaAngle(this.yaw,this.lampHead))
   // Survey the arc once. With an obstructed lens keep the ordinary
   // shoulder view, even when the last point would be unobstructed.
   this.lampStop=gap>1.14
   for(let i=1;i<=9&&!this.lampStop;i++){
    const u=i/9,az=guest.yaw-PI+u*(PI-.931)
    const close=p.clone().add(forward(az,1.128+.731*(1.-u)));close.y+=1.17
    if(this.obstruct(offset(p,0,.948,0),close)<.982)this.lampStop=true
   }
  }
  const viewing=offer&&!this.lampStop
  const lampBreak=m.speed>.324||!m.ground||this.lampStop
  this.lampArc=clamp(this.lampArc+dt*(viewing?.491:lampBreak?-1.178:-.619))
  if(this.lampArc>0){
   const u=ease(this.lampArc),detail=ramp(.23,.937,u)
   const off=direction(p,from),goal=this.lampHead-.931
   if(!this.lampPan)this.lampSide=off-this.yaw
   this.lampTurn=deltaAngle(off,this.lampPan?this.yaw+this.lampSide:goal)*u
   const bearing=off+this.lampTurn
   const length=mix(flat(p,from),1.096,ramp(0,.84,u))
   const rise=mix(from.y-p.y,1.197,u)+.061*bell(u)
   from.copy(p).add(forward(bearing,length));from.y+=rise
   const near=p.clone().add(forward(this.lampHead,.198)).add(forward(this.lampHead-PI/2,.112))
   near.y+=.949
   aim.lerp(near,ramp(.0,.797,u))
   fov=mix(fov,38.77,detail)
   focus=mix(focus,from.distanceTo(near),u)
   iris=mix(iris,1.517,detail)
  }
  this.lens(from,aim,fov,iris,focus,roll*(1.-ease(this.lampArc)))
  this.settlePair(dt,engage,trial)
 }
}
