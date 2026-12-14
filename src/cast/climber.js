import {V,PI,Q,UP,X,clamp,mix,ramp,spline,bell,forward,deltaAngle} from '../math.js'
import {Triangle} from 'three'
import {grounding} from './stride.js'
import {catchPalm,branchGap} from '../play/bark.js'
import {setPalm,braidStep} from '../play/climb.js'
import {grip} from './pannier.js'

// Capture the pose just before a grab. A running foot can still be
// planted a stride behind the pelvis. Interpolating from a default
// "climbing" pose used to pop it forward in the first tick.
export function beginReach(actor,state){
 const {root,b,scale}=actor
 const old=actor.previousStance??={q:Q(),p:V()}
 if(!state.contacts||state.mantle||state.gripStrength>=1)actor.mounting=null
 else if(!actor.mounting||actor.mounting.planner!==state.contacts){
  const capture=key=>{
   const bone=b[key]
   return {
    at:bone.here.clone().multiplyScalar(scale).applyQuaternion(old.q).add(old.p),
    q:old.q.clone().multiply(bone.net)
   }
  }
  const load={planner:state.contacts}
  for(const name of ['foot','hand','foreArm','upperArm','thigh','shin']){
   for(const k of ['L','R'])load[name+k]=capture(name+k)
  }
  actor.mounting=load
 }
 old.q.copy(root.quaternion);old.p.copy(root.position)
}
export function approachHold(actor,state,k,foot,goal,pole){
 const a=actor.mounting
 if(!a)return
 const alpha=state.gripStrength
 const saved=a[(foot?'foot':'hand')+k]
 const tip=actor.modelPoint(saved.at)
 const bend=actor.modelPoint(a[(foot?'shin':'foreArm')+k].at)
 const base=actor.modelPoint(a[(foot?'thigh':'upperArm')+k].at)
 const axis=tip.clone().sub(base).normalize()
 bend.sub(base).addScaledVector(axis,-bend.dot(axis))
 if(bend.lengthSq()>.0001)pole.lerp(bend.normalize(),1-ramp(0,.69,alpha))
 goal.copy(tip)
 if(!foot){
  const to=state.contacts.contacts[k],n=to.n||forward(to.angle)
  const close=ramp(.253,.041,saved.at.clone().sub(to.p).dot(n))
  const arc=bell(alpha)
  goal.x+=(k==='L'?1:-1)*(.14-.11*close)*arc
  goal.y+=(.074-.046*close)*arc
  // When the palm has already cushioned a collision, peel it away
  // over the bark. The second stage of IK eases it into the new grip.
  goal.addScaledVector(n.clone().applyQuaternion(actor.root.quaternion.clone().invert()),.046*close*arc/actor.scale)
 }else goal.y+=.121*bell(alpha)
}
export function mountRotation(actor,key,bone,weight,final){
 const initial=actor.mounting[key].q
 const inv=Q().copy(actor.root.quaternion).invert()
 const q=inv.clone().multiply(initial)
 // Interpolate to the true grip in world space. A solved intermediate
 // wrist can cross the antipode and change the sign of a shortest slerp.
 const aim=final?inv.multiply(final):bone.net
 bone.quaternion.copy(bone.parent.net).invert().multiply(q.slerp(aim,weight))
}

// All contact points are world coordinates until the last FK solve. A
// resting palm keeps the same patch of bark as the shoulder rolls beneath it.
function braceOnBark(actor,state,key){
 if(!state.bracing||state.gripPoints?.[key])return
 const s=key==='L'?1:-1
 const at=catchPalm(state.bracing,actor.root.position.y,actor.root.rotation.y,state.ground,s)
 if(!at)return
 const {p:point,arrival}=setPalm(state.bracing.tree,at,s)
 const n=at.n
 const left=V().crossVectors(n,UP).normalize()
 const fingers=V().crossVectors(left,n).normalize().addScaledVector(left,s*.174)
 const edge=left.clone().multiplyScalar(-s).addScaledVector(n,.058)
 // Aim at the patch before it comes within reach. The palm opens
 // first. The last few centimetres close with the forward step.
 const advance=Math.max(0,state.bracing.gap-.461)
 const center=point.clone().addScaledVector(n,.0395+.027*(1.-arrival)+.914*advance)
 const hold=grip({p:center,q:Q()},'climb',key,V(),fingers,edge,arrival,.021)
 // Let go outwards before swinging the fingers past the bark.
 const turn=ramp(.65,.117,state.bracing.alignment)
 hold.curve=n.clone().applyQuaternion(actor.root.quaternion.clone().invert()).multiplyScalar(.082*turn*bell(arrival))
 hold.pole=V(s*.878,-1.056,-.837)
 return hold
}
export function palmOnBark(actor,state,key){
 const anchors=state.contacts
 if(!anchors&&state.bracing)return braceOnBark(actor,state,key)
 if(!anchors||!state.mantle&&state.gripStrength<.0001&&state.firstPalm!==key)return null
 const s=key==='L'?1:-1
 const b=state.mantle
 let weight=state.firstPalm===key?state.load:state.gripStrength
 let anchor=anchors.contacts[key],top
 if(b){
  const u=b.u
  weight=1-ramp(.283,.476,u)
  if(key===b.lead||b.braid){
   const second=key!==b.lead
   const k=second?ramp(.106,.308,u):b.normal?ramp(.019,.292,u):ramp(.008,.22,u),lift=bell(k)
   const p=anchor.p.clone().lerp(b.braid?b.braid[key]:b.lip,k)
   p.y+=(b.braid?.128:.087)*lift
   if(b.normal)p.addScaledVector(anchor.n,.068*lift)
   if(b.braid){
    // Break contact outwards first. Lifting straight up would scrape
    // the fingertips along the projecting outer roll of the root.
    const clear=ramp(second?.103:.004,second?.148:.052,u)*(1-ramp(.13,.637,k))
    p.addScaledVector(b.forward,-.047*clear)
    const pad=b.guide.press?.[key]||0
    p.y+=k*(pad+(second?.028:.032)+(second?.023:.050)*bell((u-(second?braidStep.first:.317))/.208))
   }
   anchor={p,angle:anchor.angle,n:anchor.n.clone().lerp(b.normal||UP,k).normalize(),reach:lift}
   top=b.forward
   weight=b.braid?(second?1-ramp(braidStep.first,.775,u):1-ramp(.33,.54,u)):b.normal?1-ramp(.415,.56,u):1-ramp(.455,.631,u)
  }
  if(weight<.001)return null
 }
 const {p,angle,reach=0}=anchor
 const normal=anchor.n||forward(angle)
 const lift=top?UP.clone().addScaledVector(top,ramp(0,.239,b.u)):UP
 const left=V().crossVectors(normal,lift).normalize(),up=V().crossVectors(left,normal).normalize()
 const fingers=up.addScaledVector(left,s*(.113+.124*reach)).addScaledVector(normal,-.016)
 const edge=left.clone().multiplyScalar(-s).addScaledVector(normal,.071)
 const center=p.clone().addScaledVector(normal,.036)
 if(b?.normal){
  if(key!==b.lead)center.addScaledVector(normal,.068*ramp(.266,.377,b.u))
  else center.addScaledVector(normal,.054*ramp(.41,.498,b.u))
 }
 const hold=grip({p:center,q:Q()},'climb',key,V(),fingers,edge,weight,.009+.163*reach)
 if(b?.braid){
  // The right elbow clears the rising thigh. The other hand stays
  // pinned until the footfall and then passes above the trailing knee.
  if(key!==b.lead&&b.u>braidStep.first){
   const sweep=ramp(braidStep.first,.678,b.u)*(1-ramp(.678,.761,b.u))
   hold.curve=V(s*.107,.093,.092).multiplyScalar(sweep/actor.scale)
  }else if(key===b.lead&&b.u>.34){
   const sweep=ramp(.34,.463,b.u)*(1-ramp(.463,.532,b.u))
   hold.curve=V(.018,.056,.042).multiplyScalar(sweep/actor.scale)
  }
 }
 const lifting=clamp(anchor.p.y-actor.root.position.y-.744,0,.32)
 hold.pole=V(s*(.971+.44*reach),-.98+lifting*1.514,-.48)
 if(b)hold.pole.lerp(V(s*1.21,.102,-1.04),ramp(.098,.418,b.u))
 return hold
}
function restingFoot(actor,b,k){
 const s=k==='L'?1:-1
 const {scale}=actor,face=b.face
 const foot=b.p.clone().addScaledVector(forward(face+PI*.5),(b.narrow?.057:.112)*s*scale).addScaledVector(forward(face),.018*scale)
 const yaw=face+s*.095*(b.narrow?.174:1)
 const under={groundAt:b.under,narrow:b.narrow}
 const {bank,offset,slope}=grounding(under,foot,b.p.y,yaw,scale,actor.b['toe'+k].home.z)
 foot.y+=(.0758/Math.cos(bank)+offset)*scale
 return {foot,yaw,bank,slope}
}
// The braid flares into a sill. Keep both heels out behind the
// shins during the press, then give the first foot a support step
// while the other one clears the wood. Each plant is fixed to the
// sill until the weight has crossed it.
function stepOnLip(actor,k,b,goal,pole,start,tilt,yaw){
 const first=k===b.lead,t=b.u,s=first?-1:1
 // Advance the swing into each plant without changing the approach
 // or the final stance. Delay the first heel's lift until the second
 // foot has enough room to come down beside it.
 const land=first?.628:.846,contact=first?braidStep.first:braidStep.second
 const advance=ramp(first?.436:.701,contact,t)*(1-ramp(contact,first?.735:1,t))
 const wait=first?.031*ramp(.739,.8,t)*(1-ramp(.8,.98,t)):0
 const u=t+(land-contact)*advance-wait
 const take=first?.249:.38
 if(u<=take)return {tilt,yaw}
 const {root,dir,cross,seat}=b.guide
 b.soles??={}
 const aim=b.soles[k]??=restingFoot(actor,b,k)
 const front=aim.foot.clone().sub(root)
 const x=front.dot(cross),z=front.dot(dir),y=aim.foot.y-b.lip.y
 const ankle=actor.root.localToWorld(start.clone()).sub(root)
 const x0=ankle.dot(cross),z0=ankle.dot(dir),y0=ankle.y+root.y-b.lip.y
 // Plant on the near half, alongside the departing palm.
 const step=seat(-.055,-.132)
 const h=step.y-b.lip.y+.0775+(b.guide.press?.step||0)
 const fixed=first&&t>=contact&&u<=.769
 const planted=!first&&t>=contact||first&&u>=.98
 const inner=fixed?-.132:planted?x:spline(first?[[take,x0],[.317,x0-.074],[.445,-.287],[.527,-.259],[land,-.132],[.712,-.132],[.805,-.132],[.924,x-.018],[.98,x]]:
  [[take,x0],[.46,x0+.062],[.566,.269],[.67,.262],[.766,.142],[.844,x],[1,x]],u)
 const high=fixed?h:planted?y:spline(first?[[take,y0],[.317,y0+.05],[.455,-.123],[.56,.117],[land,h],[.694,h],[.769,h],[.802,h+.018],[.884,.194],[.979,y],[1,y]]:
  [[take,y0],[.436,y0+.045],[.581,-.194],[.68,.11],[.76,.204],[.845,y],[.902,y],[1,y]],u)
 const along=fixed?-.055:planted?z:spline(first?[[take,z0],[.324,z0-.019],[.437,-.365],[.549,-.206],[land,-.055],[.705,-.055],[.771,-.055],[.812,-.035],[.92,z-.082],[.979,z],[1,z]]:
  [[take,z0],[.444,z0-.055],[.569,-.386],[.65,-.264],[.734,-.051],[.807,z-.035],[.855,z],[.9,z],[1,z]],u)
 const point=root.clone().addScaledVector(dir,along).addScaledVector(cross,inner).setY(b.lip.y+high)
 if(first){
  const curl=ramp(.435,.535,t)*(1-ramp(.535,braidStep.first,t))
  point.addScaledVector(dir,-.032*curl)
  point.y-=.011*curl
 }
 const endYaw=deltaAngle(actor.root.rotation.y,aim.yaw)
 const pitch=fixed?.015:planted?aim.bank:first?spline([[take,tilt],[.424,.382],[.503,.427],[.567,.071],[land,.015],[.765,.015],[.869,.44],[.937,.154],[.979,aim.bank],[1,aim.bank]],u):
  spline([[take,tilt],[.552,.371],[.62,.952],[.724,.438],[.818,-.092],[.845,aim.bank],[1,aim.bank]],u)
 const twist=ramp(take,first?land:.793,u)
 const around=bell((u-take)/(first?.37:.43))
 goal.copy(actor.modelPoint(point))
 const outside=first?ramp(.327,.665,u):ramp(.455,.813,u)
 const turn=ramp(take,take+.158,u)
 pole.lerp(V(s*mix(1.37,.244,outside),.103+.273*around,mix(.52,1,outside)),turn)
 if(first){
  const lift=ramp(.441,.55,u)*(1-ramp(.585,.715,u))
  pole.x-=.372*lift;pole.y-=.109*lift
 }
 return {tilt:pitch,yaw:mix(yaw,endYaw,twist)+s*.216*around,slope:(aim.slope||0)*ramp(first?.837:.726,first?.974:.839,u)}
}
// As the torso rolls onto a bough, the toes leave the trunk to the
// outside of the fork. Rise beside the edge and cross it *above* the
// wood, already oriented to the terrain under the new standing pose.
// Step round the outside of a fork. Keep the pushing foot on the stem
// until the opposite knee is clear, and cross the limb only after the
// instep has risen above it. Both final positions sample the actual bark.
function acrossFork(actor,k,b,goal,pole,start,tilt,yaw){
 const first=k===b.lead,u=b.u,s=k==='L'?1:-1
 const begin=first?.198:.308,land=first?.682:.844
 if(u<=begin)return {tilt,yaw}
 b.soles??={}
 const aim=b.soles[k]??=restingFoot(actor,b,k)
 const origin=actor.root.localToWorld(start.clone())
 const low=origin.y-b.p.y,high=aim.foot.y-b.p.y
 const t=clamp((u-begin)/(land-begin)),air=bell(t)
 const pass=first?ramp(.265,.665,u):ramp(.366,.839,u)
 const point=origin.clone().lerp(aim.foot,pass)
 point.addScaledVector(b.near,(first?.026:.025)*bell((u-begin)/.39))
 point.addScaledVector(b.out,(first?.108:.176)*air*(1-ramp(.424,.798,u)))
 point.y=b.p.y+spline(first?
  [[begin,low],[.29,low+.126],[.386,-.318],[.479,.064],[.57,.172],[.64,high+.037],[land,high],[1,high]]:
  [[begin,low],[.369,low+.091],[.47,-.25],[.575,.045],[.69,.195],[.795,high+.06],[land,high],[1,high]],u)
 if(u>=land)point.y=aim.foot.y
 const twist=ramp(begin,first?.609:.793,u)
 const pitch=mix(tilt,aim.bank,twist)+(first?.426:.576)*air*(1-ramp(first?.412:.539,land,u))
 const target=deltaAngle(actor.root.rotation.y,aim.yaw)
 const step=mix(yaw,yaw+deltaAngle(yaw,target),twist)
 const rise=ramp(.0,.32,t)
 goal.copy(actor.modelPoint(point))
 // Draw the free heel under the hip during the spring. A straight
 // leg dragged around a corner makes the ankles cross at the apex.
 const hip=actor.b['thigh'+k].home.clone().applyQuaternion(actor.b.hips.net).add(actor.b.hips.here)
 const lift=ramp(begin,begin+.128,u)*ramp(land,land-.146,u)
 const bend=first?.391:.383
 const toward=goal.clone().sub(hip)
 const cap=mix(.537,bend,lift)/actor.scale
 if(toward.lengthSq()>cap*cap)goal.copy(hip).add(toward.setLength(cap))
 const hinge=V(s*(.46+.47*air),.134+.257*air,.971)
 pole.lerp(hinge,rise)
 return {tilt:pitch,yaw:step,slope:(aim.slope||0)*twist}
}
function mantleStep(actor,k,b,goal,pole,start,tilt,yaw){
 if(b.normal)return acrossFork(actor,k,b,goal,pole,start,tilt,yaw)
 if(b.braid){
  const placement=stepOnLip(actor,k,b,goal,pole,start,tilt,yaw)
  // Peel each foot backwards as the palms take the weight. Lifting
  // straight up would drag the toes through the last tie. Finish the
  // arc before the first step takes weight on the sill.
  const u=b.u
  const peel=k===b.lead?.041*ramp(.183,.273,u)*(1-ramp(.304,.44,u)):
   .029*ramp(.318,.39,u)*(1-ramp(.413,.548,u))
  goal.z-=peel/actor.scale
  return placement
 }
 const u=b.u,first=k===b.lead,s=k==='L'?1:-1
 const take=first?.201:.352,land=first?.642:.858
 if(u<=take)return {tilt,yaw}
 const t=clamp((u-take)/(land-take))
 b.soles??={}
 const aim=b.soles[k]??=restingFoot(actor,b,k)
 const old=actor.root.localToWorld(start.clone())
 const side=b.near
 const travel=ramp(.047,1,t)
 const point=old.clone().lerp(aim.foot,travel)
 const lift=bell(t)
 point.addScaledVector(side,(first?.086:.073)*lift)
 point.addScaledVector(forward(b.face),(first?.143:-.088)*lift)
 point.y=mix(old.y,aim.foot.y,ramp(.028,first?.873:.846,t))+(first?.079:.112)*lift+(!first?.045*bell((t-.571)/.429):0)
 const curl=ramp(0,.79,t)
 const dir=deltaAngle(actor.root.rotation.y,aim.yaw)
 const startPitch=tilt
 const pitch=mix(startPitch,aim.bank,curl)+lift*(first?.088:.482)
 const step=mix(yaw,yaw+deltaAngle(yaw,dir),curl)
 goal.copy(actor.modelPoint(point))
 const rise=ramp(.012,.361,t)
 // On the trailing leg keep the knee on the same side of the hips as
 // its socket until the heel has cleared the belt.
 const hip=actor.b['thigh'+k].here
 const air=bell(t)
 const sideMin=(first?.011:.064)*ramp(0,.35,t)*(1.-ramp(.61,1,t))
 const away=s*(goal.x-hip.x)
 if(away<sideMin)goal.x+=s*(sideMin-away)*air
 if(!first)goal.y-=.187*bell((t-.01)/.619)
 else{
  // On a steep fork bring the heel away from the back of the thigh
  // before making the high step, so the folded leg has space to turn.
  goal.y-=.146*bell(t/.639)
  goal.x+=s*.073*bell(t/.527)
 }
 pole.lerp(V(s*(.55+.47*lift),first?.24+.67*lift:-.231*lift,.96),rise)
 return {tilt:pitch,yaw:step,slope:(aim.slope||0)*curl}
}
// Follow the forehead, nose and short muzzle through the same horizontal
// slices as the hands. Round the back slightly when a tapered stem, knot
// or binding approaches the cheek. The eyes keep their line of sight.
// The arc from the jaw to the hairline, measured on the game skin
// in the head joint's frame. Sweep the temples as well as the centre.
const profile=[[-.034,.152],[.002,.168],[.026,.167],[.054,.146],[.116,.13],[.169,.139],[.197,.135],[.232,.111],[.26,.089]]
for(const s of [-1,1])profile.push([.009,.152,s*.057],[.098,.114,s*.074],[.172,.132,s*.059],[.211,.114,s*.066])
export function chinRoom(actor,state,dt){
 const tree=state.trunk
 if(!tree||state.mantle?.u>.34||state.climbTime<.034)return 0
 const {root,b,scale}=actor
 const angle=root.rotation.y+PI,dx=Math.sin(angle),dz=Math.cos(angle)
 const head=b.head,ctr=V(),hit=V(),p=V()
 let closest=.1
 for(const [y,z,across=0] of profile){
  p.set(across/scale,y/scale,z/scale).applyQuaternion(head.net).add(head.here).multiplyScalar(scale).applyQuaternion(root.quaternion).add(root.position)
  tree.center(p.y,ctr)
  const x=p.x-ctr.x,t=p.z-ctr.z
  const side=t*dx-x*dz,dist=x*dx+t*dz
  if(!tree.bark(angle,p.y,side,dist+.081,hit))continue
  const gap=(p.x-hit.x)*dx+(p.z-hit.z)*dz
  closest=Math.min(closest,gap)
 }
 if(actor.pressOn!==state.contacts||state.climbTime<.071)actor.chin=0
 const need=clamp(.024-closest,0,.053)
 const prior=actor.chin||0
 actor.chin=Math.max(need-.011,prior+(need-prior)*(1.-Math.exp(-(need>prior?63:14)*dt)))
 return actor.chin*2.36*(1-ramp(.06,.327,state.mantle?.u||0))
}
// The toes push against the trunk. As the lower leg approaches extension
// the pelvis stays behind for a moment, then rises when the upper foot
// takes over. Reserve some bend so the loaded knee never snaps straight.
export function bearWeight(actor,state,dt){
 const {contacts,gripStrength}=state
 if(state.mantle?.braid){
  // Keep the shoulder over the supporting palm while the first knee
  // comes through. Stand up from that foot only after it has landed.
  const u=state.mantle.u
  const press=ramp(.518,braidStep.first,u)*(1-ramp(braidStep.first,.758,u))/actor.scale
  actor.b.hips.position.y-=.024*press
  // Leave room for the pleated cloth where the upright braid starts
  // curving over the lip. The palms and toes retain their wood anchors.
  const roll=ramp(.281,.421,u)*(1-ramp(.421,.551,u))
  actor.b.hips.position.z-=.013*roll/actor.scale
 }
 if(!contacts||!gripStrength)return
 const factor=gripStrength*(1-ramp(.025,.236,state.mantle?.u||0))
 if(factor<=0)return
 const {b}=actor,hips=b.hips
 const leg=b.footL.home.length()+b.shinL.home.length()
 let load=0
 for(const k of ['L','R']){
  const s=k==='L'?1:-1
  const touch=contacts.contacts[k.toLowerCase()]
  const {pitch,heading}=onTrunk(actor,touch,s)
  const socket=b['thigh'+k].home.clone().applyQuaternion(hips.net).add(hips.here)
  const target=actor.modelPoint(touch.p)
  const foot=V(-.009*s,-.073,.179).applyAxisAngle(X,pitch).applyAxisAngle(UP,heading)
  const extension=target.sub(foot).distanceTo(socket)
  load=Math.max(load,extension-leg+.079)
 }
 const want=Math.min(.132,load*ramp(0,.064,load))
 if(actor.pressOn!==contacts){
  actor.pressOn=contacts;actor.tension=0
 }
 const rate=want>actor.tension?43:16
 const safe=Math.max(0,load-.061)
 actor.tension=Math.max(safe,actor.tension+(want-actor.tension)*(1-Math.exp(-rate*dt)))
 const weight=actor.tension*factor
 hips.position.y-=.736*weight
 hips.position.z+=.375*weight
}
function onTrunk(actor,anchor,s){
 const face=anchor.n?Math.atan2(anchor.n.x,anchor.n.z):anchor.angle
 // A change of climbing direction turns the pelvis first. Leave a loaded
 // foot on the piece of bark it was fitted to until it is lifted again.
 const heading=anchor.toeAngle==null
  ?clamp(deltaAngle(actor.root.rotation.y,face+PI),-.474,.474)+s*.036
  :clamp(deltaAngle(actor.root.rotation.y,anchor.toeAngle),-.822,.822)
 const level=anchor.p.y-actor.root.position.y
 return {pitch:mix(.428,-.09,ramp(.008,.296,level))+.346*(anchor.reach||0),heading}
}
// The narrow faces of a root can lie almost parallel to the trunk ray.
// Measure perpendicular distance there. The bark's height bands limit
// the search to the faces within reach of this joint.
const ribFace=new Triangle(),nearest=V(),normal=V()
// In the grove the roots belong to the hand-built world-space trunk.
// Forest instances have a separate, world-space skirt at their feet.
function ribsOf(tree){
 if(tree?.root)return tree.root
 if(tree?.kind==='tree'&&tree.width===1&&tree.height===1&&tree.yaw===0&&!tree.offset.lengthSq())return tree.shape
}
function ribGap(wood,p,radius,out){
 if(!wood||p.y>wood.top+radius||p.y<wood.bottom-radius)return Infinity
 const {xyz,idx,bands,bottom,layer}=wood
 const first=Math.max(0,Math.floor((p.y-bottom-radius)/layer))
 const last=Math.min(bands.length-1,Math.floor((p.y-bottom+radius)/layer))
 let low=radius*radius,gap=Infinity
 for(let j=first;j<=last;j++){
  const faces=bands[j]
  for(let k=0;k<faces.length;k++){
   const i=faces[k],a=3*idx[i],b=3*idx[i+1],c=3*idx[i+2]
   if(p.x+radius<Math.min(xyz[a],xyz[b],xyz[c])||p.x-radius>Math.max(xyz[a],xyz[b],xyz[c])||
    p.z+radius<Math.min(xyz[a+2],xyz[b+2],xyz[c+2])||p.z-radius>Math.max(xyz[a+2],xyz[b+2],xyz[c+2]))continue
   ribFace.a.fromArray(xyz,a);ribFace.b.fromArray(xyz,b);ribFace.c.fromArray(xyz,c)
   ribFace.closestPointToPoint(p,nearest)
   const d2=nearest.distanceToSquared(p)
   if(d2>=low)continue
   low=d2
   ribFace.getNormal(normal)
   gap=Math.sqrt(d2)*(nearest.sub(p).dot(normal)>0?-1:1)
   if(out)out.copy(normal)
  }
 }
 return gap
}
// The preferred bend plane may pass through a knot as the body turns.
// Test the actual hinge after transporting the plane from the prior
// frame. Rotating it around the shoulder/wrist or hip/ankle line leaves
// both end effectors fixed. Probe only while a limb runs near the bark.
export function clearHinge(actor,state,bone,axis,along,rise,pole,arm){
 const tree=state.trunk||state.bracing?.tree
 const b=state.mantle?.normal&&state.mantle.u<=.81?state.mantle.o:null
 const ribs=!state.mantle&&ribsOf(tree)
 if(!tree||(!b&&!ribs&&state.gripStrength<.34)||rise<.016)return
 const {scale,root}=actor
 const centre=bone.here.clone().addScaledVector(axis,along).multiplyScalar(scale).applyQuaternion(root.quaternion).add(root.position)
 const radial=pole.clone().applyQuaternion(root.quaternion).multiplyScalar(scale*rise)
 const cross=V().crossVectors(axis,pole).applyQuaternion(root.quaternion).multiplyScalar(scale*rise)
 const point=V(),core=V(),hit=V()
 // The fleshy part of the forearm, or the shin beside a root, can
 // meet the next ridge before the elbow or knee. Both bones rotate
 // about the line to the planted wrist or ankle.
 const outer=arm?!state.mantle&&tree.kind!=='braid':ribs&&centre.y<ribs.top+.32
 const end=outer&&centre.clone().addScaledVector(axis.clone().applyQuaternion(root.quaternion),
  scale*Math.sqrt(Math.max(0,(arm?actor.b.handL:actor.b.footL).home.lengthSq()-rise*rise)))
 function space(){
  tree.center(point.y,core)
  const x=point.x-core.x,z=point.z-core.z,d=Math.hypot(x,z)
  const flank=b?branchGap(b,point.x,point.y,point.z)-.038:ribs?ribGap(ribs,point,.081):Infinity
  if(d>tree.r*2.7+.61||!tree.bark(Math.atan2(x,z),point.y,0,d+.242,hit))return Math.min(.26,flank)
  return Math.min(flank,d-Math.hypot(hit.x-core.x,hit.z-core.z))
 }
 function gap(t){
  point.copy(centre).addScaledVector(radial,Math.cos(t)).addScaledVector(cross,Math.sin(t))
  const joint=space()
  if(!end)return joint
  point.lerp(end,arm?.337:.641)
  return Math.min(joint,space()+(arm?.004:.016))
 }
 const desired=b?(arm?.081:.083):arm?.052:.066
 let best=gap(0),arc=0
 if(best>=desired)return
 const initial=best
 for(let n=1;n<=13;n++){
  const t=.129*n
  for(const delta of [-t,t]){
   const g=gap(delta)
   if(g>best){best=g;arc=delta}
  }
  if(best>=desired)break
 }
 if(Math.abs(arc)<1e-4)return
 if(best>desired){
  let low=arc-Math.sign(arc)*.129
  for(let n=0;n<4;n++){
   const k=(arc+low)*.5
   if(gap(k)<desired)low=k
   else arc=k
  }
 }
 const factor=(b||state.bracing||ribs?1:ramp(.34,.81,state.gripStrength))*ramp(0,.01,desired-initial)
 // Transport has already limited the free motion. Allow the hand to
 // redirect an elbow a little faster when it is taking a load.
 const limit=bone.lastPlane?.418:1.04
 pole.applyAxisAngle(axis,clamp(arc*factor,-limit,limit))
}
// The ankle and hip are fixed. The admissible knees lie on a circle
// perpendicular to that axis. Find the smallest rotation on this circle
// that lets the kneecap pass the local knot or buttress. A correction
// unwinds gradually, leaving the planted pad and ankle pitch untouched.
function aroundBark(actor,state,k,pole,hip,ankle,dt){
 const tree=state.trunk
 if(!tree||state.gripStrength<.46||state.mantle?.u>.28)return
 const {root,b,scale}=actor,thigh=b['thigh'+k]
 const a=b['shin'+k].home.length(),c=b['foot'+k].home.length()
 const normal=ankle.clone().sub(hip)
 const span=clamp(normal.length(),Math.abs(a-c)+.002,a+c-.0004)
 normal.normalize()
 const along=(a*a+span*span-c*c)/(2*span)
 const reach=Math.sqrt(Math.max(0,a*a-along*along))
 const centre=hip.clone().addScaledVector(normal,along)
 const initial=pole.clone().addScaledVector(normal,-normal.dot(pole)).normalize()
 const side=V().crossVectors(normal,initial)
 if((k==='L')!==(side.x>0))side.negate()
 const scratch=V(),core=V(),hit=V()
 const spin=t=>scratch.copy(initial).multiplyScalar(Math.cos(t)).addScaledVector(side,Math.sin(t))
 function space(t){
  const pt=spin(t).multiplyScalar(reach).add(centre).multiplyScalar(scale).applyQuaternion(root.quaternion).add(root.position)
  tree.center(pt.y,core)
  const x=pt.x-core.x,z=pt.z-core.z,d=Math.hypot(x,z)
  const angle=Math.atan2(x,z)
  if(!tree.bark(angle,pt.y,0,d+.137,hit))return .22
  return d-Math.hypot(hit.x-core.x,hit.z-core.z)
 }
 const desired=.057+.017*ramp(.21,.32,state.slope||0)
 let gap=space(0),arc=0
 if(gap<desired+.002&&reach>.012){
  let best=gap,lo=0
  for(let n=1;n<=6;n++){
   const h=.143*n,value=space(h)
   if(value>best){arc=h;best=value}
   if(value>=desired){
    let hi=h
    for(let i=0;i<4;i++){
     const mid=(lo+hi)*.5
     if(space(mid)<desired)lo=mid
     else hi=mid
    }
    arc=hi
    break
   }
   lo=h
  }
  arc*=ramp(desired+.002,desired-.01,gap)
 }
 if(thigh.barkHolds!==state.contacts){
  thigh.barkHolds=state.contacts;thigh.barkTurn=0
 }
 const old=thigh.barkTurn,rate=arc>old?55:15
 thigh.barkTurn=old+(arc-old)*(1-Math.exp(-dt*rate))
 const mix=ramp(.46,.93,state.gripStrength)*(1-ramp(.074,.28,state.mantle?.u||0))
 pole.copy(spin(thigh.barkTurn*mix))
}
// A long stride can place the toes outside the body collider. Sample
// both sides of the actual ball and the leading toe at their own heights.
// Withdraw the ankle along the outward radius before solving the knee.
function spareToes(actor,near,k,goal,tilt,yaw){
 if(near.gap>.669)return
 const {tree}=near,{root,scale}=actor
 const angle=root.rotation.y+yaw,cosine=Math.cos(tilt),sine=Math.sin(tilt)
 const right=V(Math.cos(angle),0,-Math.sin(angle)),ahead=forward(angle)
 const ankle=root.localToWorld(goal.clone())
 const axis=V(),skin=V(),s=k==='L'?1:-1
 let reach=0,dx=0,dz=0
 const test=(x,y,z,margin)=>{
  const p=ankle.clone().addScaledVector(right,x*scale).addScaledVector(ahead,(z*cosine-y*sine)*scale)
  p.y+=scale*(z*-sine+y*cosine)
  p.y=Math.max(p.y,tree.minY??-1e4)
  tree.center(p.y,axis)
  const nx=p.x-axis.x,nz=p.z-axis.z,L=Math.hypot(nx,nz)
  if(L<.006||!tree.bark(Math.atan2(nx,nz),p.y,0,1e3,skin))return
  const gap=L-Math.hypot(skin.x-axis.x,skin.z-axis.z)
  const back=margin-gap
  if(back>reach){reach=back;dx=nx/L;dz=nz/L}
 }
 test(-s*.024,-.062,.224,.011)
 test( s*.034,-.047,.189,.014)
 test(-s*.049,-.059,.172,.012)
 if(reach>0){
  const shift=Math.min(.096,reach)
  ankle.x+=shift*dx;ankle.z+=shift*dz
  goal.copy(root.worldToLocal(ankle))
 }
}
// As the foot rolls up from the ground, its outer knuckle can hook the
// side of a root even when the foremost toe has room. Match the world
// rotation used by mountRotation, including the carried running pose.
const footPads=[[-.014,.016,-.016,.018],[.018,.016,-.024,.02],[.044,.015,-.034,.022]]
function clearRib(actor,tree,k,goal,tilt,yaw,weight){
 const wood=ribsOf(tree)
 if(!wood||actor.root.position.y>wood.top+.162)return
 const {root,scale}=actor,s=k==='L'?1:-1
 const q=root.quaternion.clone().multiply(Q().setFromAxisAngle(UP,yaw)).multiply(Q().setFromAxisAngle(X,tilt))
 if(actor.mounting)q.slerp(actor.mounting['foot'+k].q,1-weight)
 const ankle=root.localToWorld(goal.clone())
 const toe=V(-.009*s,-.073,.179).multiplyScalar(scale).applyQuaternion(q).add(ankle)
 const point=V(),n=V(),push=V()
 let correction=Math.max(0,.044-ribGap(wood,point.copy(ankle).addScaledVector(UP,.046),.079,push))
 for(const [x,y,z,r] of footPads){
  point.set(s*x,y,z).applyQuaternion(q).add(toe)
  const gap=ribGap(wood,point,.072,n)
  if(gap<r&&r-gap>correction){
   correction=r-gap
   push.copy(n)
  }
 }
 if(correction>0){
  ankle.addScaledVector(push,Math.min(.066,correction))
  goal.copy(root.worldToLocal(ankle))
 }
}
export function toeOnBark(actor,state,k,goal,tilt,yaw,pole,dt){
 if(state.bracing&&!state.contacts)spareToes(actor,state.bracing,k,goal,tilt,yaw)
 const anchor=state.contacts?.contacts[k.toLowerCase()]
 let weight=state.gripStrength||0
 const s=k==='L'?1:-1
 if(state.mantle)weight=1
 if(!anchor||!weight){
  clearRib(actor,state.trunk||state.bracing?.tree,k,goal,tilt,yaw,weight)
  return {tilt,yaw}
 }
 const local=onTrunk(actor,anchor,s)
 let pitch=mix(tilt,local.pitch,weight)
 const heading=mix(yaw,local.heading,weight)
 const toe=()=>V(-.009*s,-.073,.179).applyAxisAngle(X,pitch).applyAxisAngle(UP,heading)
 const target=anchor.p.clone().addScaledVector(anchor.n||forward(anchor.angle),.0005)
 const base=actor.modelPoint(target)
 const b=actor.b,start=b['thigh'+k].home.clone().applyQuaternion(b.hips.net).add(b.hips.here)
 const length=b['shin'+k].home.length()+b['foot'+k].home.length()-.0018
 let at=base.clone().sub(toe())
 // The heel lifts first when the supporting leg reaches extension.
 // Move around the ball of the foot without sliding the toes.
 for(let i=0;i<3;i++){
  const over=start.distanceTo(at)-length
  if(over<.0004||pitch>.71)break
  pitch=clamp(pitch+over*8.46,-.54,.79)
  at.copy(base).sub(toe())
 }
 goal.lerp(at,weight)
 if(!state.mantle&&(!anchor.loaded||weight<1))clearRib(actor,state.trunk,k,goal,pitch,heading,weight)
 const bend=.365+1.21*clamp(state.slope||0,0,.4)
 // A high foothold can put the ankle directly on the old pole. Turn
 // the hip out before that happens. The knee clears the belly while
 // the ball of the foot keeps its original purchase on the bark.
 const turn=ramp(-.304,-.032,goal.y-start.y)*ramp(.035,.167,goal.z-start.z)
 const hinge=V(s*.957,.672,.816).applyQuaternion(b.hips.net)
 pole.lerp(V(s*bend,.122,1).lerp(hinge,turn),weight)
 aroundBark(actor,state,k,pole,start,goal,dt)
 if(state.mantle)return mantleStep(actor,k,state.mantle,goal,pole,at,pitch,heading)
 return {tilt:pitch,yaw:heading,slope:weight>.94?0:undefined}
}

