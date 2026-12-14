import * as T from 'three'
import {V,Q,TAU,bell,sin,cos,max,mix,ramp,clamp,spline} from '../math.js'

function basis(fingers,thumb){
 const z=fingers.clone().normalize(),y=thumb.clone().addScaledVector(z,-z.dot(thumb)).normalize()
 return Q().setFromRotationMatrix(new T.Matrix4().makeBasis(V().crossVectors(y,z),y,z))
}
function frame(actor,s,k){
 const b=actor.b,axis=b['middle1'+k].home.clone()
 const edge=b['index1'+k].home.clone().sub(b['pinky1'+k].home)
 return basis(axis,edge).invert()
}
const arm=(a,x)=>V(x,-cos(a),sin(a)).normalize()

// Clearance is planned *before* the wrist passes the belt. The outbound
// stroke skims the moving thigh, then the hand returns higher and closer
// to the body. The two outside samples keep the tangent across phase zero.
const orbit=[[-.104,.31],[0,.299],[.122,.317],[.22,.269],[.331,.192],[.422,.158],
 [.503,.177],[.588,.248],[.672,.343],[.753,.36],[.816,.343],[.896,.31],[1,.299],[1.122,.317]]
function driftAside(goal,x){
 const lateral=clamp(x,-.744,.744)
 const distance=Math.sqrt((1-lateral*lateral)/(1-goal.x*goal.x))
 return goal.set(lateral,goal.y*distance,goal.z*distance)
}
// An arm is a pendulum driven at the shoulder. The forearm follows later
// and bends on the return. Hands have a small independent follow-through.
// Angles here are measured from down in the sagittal plane, in radians.
export function arms(a,gait,s,k,shoulder,elbow,wrist,t,carry){
 const {run,jog,fast,phase,power,turn}=gait
 const size=elbow.home.length(),span=wrist.home.length()
 const young=a.role==='bal'||a.role==='troop'
 const free=young?run*jog:0
 const breath=sin(t*2.88+s*.193)
 const u=phase+(s<0?.5:0)
 const beat=TAU*(u+free*(.003*s+.004*cos(t*1.83+s)+.009*power-.009*turn*s))
 const angle=beat+(.081-.032*jog)*TAU
 const sweep=-cos(angle)+.035*sin(2*angle)
 const follow=-cos(angle-.56)
 const idle=.023*sin(t*1.72+s*1.31)
 const drag=carry&&s===1?carry:0
 const backswing=drag*ramp(.28,-.89,sweep)*run
 const swingIn=(1-jog)*run*ramp(-.81,.94,sweep)
 const gather=swingIn*(.056+.112*drag)
 const pump=mix(.279-.061*drag,.534+.125*fast-.083*drag,jog)
 const start=-.119+.025*idle+.082*drag
 const center=mix(-.128+.069*drag,-.41-.089*fast+.056*drag,jog)
 let upper=mix(start+idle,center+sweep*pump,run)-.088*power*run+(.127-.037*(1-jog))*backswing+gather+.052*fast*max(0,sweep)
 const elbowSwing=mix(.334+.033*idle,.344+.083*follow+.061*drag+.04*sin(angle-.21),run)
 let bend=mix(elbowSwing,1.52+.155*fast+.165*follow-.057*sin(angle)+.053*drag,run*jog)+.079*backswing+.151*fast*max(0,sweep)
 // The same foot meets the ground near beat zero. The elbow opens
 // while the hand descends past the hip, then the wrist follows it
 // back. On the way forward the elbow folds and the palm sweeps in.
 // Give the creel a shorter stroke on its side of the body.
 let uncurl=0
 if(free>0){
  const effort=clamp(fast+.241*power+.056*breath)
  const opening=cos(beat+.66-.115*turn*s)
  const returning=sin(beat*2-1.358)
  const lift=clamp(.5+.5*opening)
  const pump=(.528+.155*effort+.019*s-.019*breath)*sweep
  const shoulder=-.333-.128*effort+pump-.091*power+.028*s*turn
  const fold=1.109+.224*effort-(.483+.063*effort)*opening-.101*returning+.023*breath
  upper=mix(upper,shoulder,free)+(.273+.052*effort)*backswing*free
  bend=mix(bend,fold,free)+(.522+.119*effort)*backswing*free
  uncurl=free*(lift-.37)
 }
 const lower=upper+bend
 const away=.207+.024*idle+.067*run+.031*jog*run+.015*drag-.12*max(0,sweep)*run+.114*max(turn*s,0)
 let out=mix(.088+.031*drag,.036+.042*drag-.464*jog*(.5+.5*follow),run)
 if(free>0){
  const cross=ramp(-.72,.96,-cos(beat+.217))
  out=mix(out,.063-.504*cross-.066*sin(beat-.369)+.085*drag*backswing,free)
 }
 const broad=a.role==='rakshasa'?.239+.068*a.variant:0
 const high=arm(upper+(.21-.59*run)*broad,s*(away+broad)),low=arm(lower+broad*(1.71-.84*run),s*(out-.261*broad))
 if(a.role==='bal'){
  const sweep=beat/TAU
  const side=spline(orbit,sweep-Math.floor(sweep))
  const skirt=.014*(1-fast)+.013*max(turn*s,0)
  const extra=drag*(.002+.046*ramp(.68,-.91,-cos(beat+.424))-.021*ramp(.614,1,-cos(beat+1.62)))
  const center=a.b.hips.here
  const base=(shoulder.here.x+high.x*size+low.x*span-center.x)*s
  const x=mix(base,side+skirt+extra,free)
  // During a stop the forearm reaches the belt earlier than in a
  // steady stride. Give it space as a function of actual wrist height.
  const h=shoulder.here.y+high.y*size+low.y*span-center.y
  const z=shoulder.here.z+high.z*size+low.z*span-center.z
  const room=ramp(.344,.091,h)*ramp(.366,.097,z)
  const lowLimit=.167+.156*room+.076*drag*ramp(.212,-.018,z)
  const width=lowLimit-x
  const soft=.038
  const planned=x+.5*(width+Math.sqrt(soft*soft+width*width))*ramp(.016,.61,run)
  const correction=s*(planned-base)
  driftAside(high,high.x+.424*correction/size)
  driftAside(low,low.x+.576*correction/span)
 }
 const brace=gait.wade*(1.-drag)
 if(brace>.001){
  // Balance with the downstream wrist, the other slightly higher
  // as the lifted foot pushes through the current.
  const rock=turn*s*.097+s*(.063+.053*sin(t*2.39))-.073*follow
  high.lerp(plane(-.26+.28*sweep*run,s*(.763+rock)),brace).normalize()
  low.lerp(plane(.295+.24*follow*run,s*(.852+.1*sin(t*2.84+s*.98)+rock)),brace).normalize()
 }
 if(gait.edge>.002&&a.role==='bal'){
  const lead=sweep*.163+.06*s
  const stop=clamp(gait.edge)*(1.-brace)
  high.lerp(plane(-.136+lead,s*(.892+lead)),stop).normalize()
  low.lerp(plane(.309+.16*follow,s*(1.008+lead)),stop).normalize()
 }
 const elbowAt=shoulder.here.clone().addScaledVector(high,size)
 const handAt=elbowAt.clone().addScaledVector(low,span)
 const curl=.146+.082*run-.091*(gait.edge||0)-.083*brace+.032*cos(t*1.87+s)+.033*run*sin(angle+.49)+run*jog*(.27+.044*follow+.076*fast)-.224*uncurl-.058*free
 return {high,low,handAt,curl,upper,lower,follow,angle,free,beat}
}

export function easyWrist(actor,k,s,elbow,hand,pose,gait){
 const {run,jog}=gait
 actor.palm??={};actor.palm[k]??=frame(actor,s,k)
 const along=hand.here.clone().sub(elbow.here).normalize()
 const swing=sin(pose.angle-.46)
 // Thumb points in the direction of travel at rest. The palm turns
 // toward the ribcage on the upswing, following the actual forearm.
 const free=pose.free||0,beat=pose.beat||0
 const release=free*sin(beat-.742)
 const tilt=.041+.097*run*swing-.054*run*jog+.087*release-.033*free
 const fingers=along.clone().applyAxisAngle(V(1,0,0),tilt)
 fingers.x+=s*free*(.068*sin(beat+.664)-.039)
 const angle=Math.atan2(fingers.z,-fingers.y)
 const edge=V(-s*(.074+.15*run*jog+.052*swing+.154*release-.075*free),sin(angle),cos(angle))
 const aim=basis(fingers,edge).multiply(actor.palm[k])
 if(pose.breeze){
  const {show,roll,perch}=pose.breeze
  const toward=V(s*(.277-.354*perch*roll),.057+(.479-.313*perch)*roll,1.)
  const hand=basis(toward,V(s*(.29+.693*roll),.849-.645*roll,-.043)).multiply(actor.palm[k])
  aim.slerp(hand,show)
 }
 if(pose.sail){
  const wind=pose.sail
  const spread=fingers.clone()
  spread.y-=.14-.37*wind.flutter
  spread.x+=s*.122
  const swept=basis(spread,V(-s*(wind.raise?.672:.19),.124+wind.flutter,.871)).multiply(actor.palm[k])
  aim.slerp(swept,wind.level)
 }
 return Q().copy(elbow.net).invert().multiply(aim)
}


// Preserve lengths while sweeping between two complete poses. Interpolating
// the wrist in a straight line can pull it through the shoulder, changing
// which side of the arm the elbow bends to.
export function arc(a,b,f){
 if(f<=0)return a.clone()
 if(f>=1)return b.clone()
 const q=Q().setFromUnitVectors(a,b)
 return a.clone().applyQuaternion(Q().slerp(q,f)).normalize()
}
export function armAxes(b,k){
 const u=b['upperArm'+k].here,e=b['foreArm'+k].here,w=b['hand'+k].here
 return {high:e.clone().sub(u).normalize(),low:w.clone().sub(e).normalize()}
}
function pose(goal,shoulder,elbow,wrist,high,low){
 goal.high=high;goal.low=low
 goal.handAt.copy(shoulder.here).addScaledVector(high,elbow.home.length()).addScaledVector(low,wrist.home.length())
}
export const plane=(a,away)=>V(sin(away),-cos(a)*cos(away),sin(a)*cos(away))
// Preserve velocity on the last running frame, in the same frame as the
// two-bone pole. A change to a hanging, climbing or holding pose cancels it.
export function strokeVelocity(arm,elbow,hand,time,open){
 const old=arm.stroke
 if(!open){arm.stroke=null;return}
 const high=elbow.here.clone().sub(arm.here).normalize()
 const low=hand.here.clone().sub(elbow.here).normalize()
 const p=arm.stroke={time,high,low}
 if(!old||time<=old.time||time-old.time>.087)return
 const dt=time-old.time
 const change=(x,y,n)=>{
  const v=V().subVectors(x,y)
  return v.addScaledVector(x,-v.dot(x)).divideScalar(dt).clampLength(0,n)
 }
 p.rise=change(high,old.high,11.02)
 p.sweep=change(low,old.low,16.3)
}
function releaseStroke(from,rate,clock){
 if(!rate||clock>.196)return from
 const phase=clock/.067
 return from.clone().addScaledVector(rate,clock*Math.exp(-phase*phase)).normalize()
}
// The arm opposite the leading leg swings up. Both arms open through
// suspension and come forward to counter the deceleration on landing.
// Shoulder and forearm follow separate arcs with the latter a little late.
export function flightArms(goal,s,k,shoulder,elbow,wrist,air,recovery,coil,pack){
 let {high,low}=goal
 if(air){
  const before=air.arms[k],lead=s===air.lead,wide=air.wide
  const side=(lead?1:-1)*wide
  const load=pack&&s>0?pack:0
  const loft=air.lift,drift=air.spread,land=air.land
  const open=(1-land)*drift
  const extension=loft*(1-.59*drift)
  const take=mix(.54-.86*side,.61-.43*side,load)
  const lift=take*extension+(1-extension)*(.096-.496*side+.149*load)
  let upper=mix(lift,.17-.28*side+.154*load,land)
  const curve=air.stone?(air.cut||0)*air.open:0
  const soft=air.stone?air.skip*air.open:0
  const out=.317+.428*open+.17*land+.049*wide+.113*load-.179*soft+.238*curve*s
  const flex=.563+.292*(1-side)*extension+.173*open+.178*land
  const shoulderSwing=upper+.157*curve*s+.128*side*soft+.067*(air.advance||0)*open
  const wind=plane(shoulderSwing,s*out)
  const trail=plane(shoulderSwing+flex+.167*soft,s*(out*.75-.169+.11*load-.09*loft))
  const f=ramp(.004,.246,air.clock),g=ramp(.032,.267,air.clock)
  high=arc(releaseStroke(before.high,before.rise,air.clock),wind,f)
  low=arc(releaseStroke(before.low,before.sweep,air.clock),trail,g)
  goal.curl=mix(goal.curl,.156+.194*loft,f)
  if(air.step){
   const {t,arms}=air.step,from=arms[k],draw=bell((t-.033)/.637)
   const elev=lead?-.412-.08*draw:.808+.803*draw
   const reach=plane(elev,s*(lead?.782+.129*draw:.673-.176*draw))
   const slip=plane(elev+(lead?.427:.744),s*(lead?.716:.325))
   const release=ramp(.353,.744,t)
   high=arc(from.high,arc(reach,high,release),ramp(.0,.238,t))
   low=arc(from.low,arc(slip,low,release),ramp(.032,.269,t))
   goal.curl=mix(goal.curl,.073,draw)
  }
  if(air.sail){
   const {k:u,up,drift,drive,phase,hold}=air.sail
   // The leading knee belongs to the opposite reaching hand. Open
   // the back arm into the slipstream and let the wrist arrive last.
   const pull=1-ramp(.171,.497,u),carry=!lead
   const loft=up?.348:.0
   const side=s*drift
   const flutter=.083*sin(phase+s*.86)+.037*sin(phase*1.83+s*2.7)
   const fan=bell((u-.224)/.623),arcUp=bell((u-.054)/.56),brush=bell((u-.568)/.383)
   const top=carry?.395+.286*arcUp+loft+.112*hold+.088*drive-.517*brush:-.437+.113*hold+.237*loft+.226*fan+.191*brush
   const dip=.23*side+flutter
   const armLift=carry?V(s*(.339+.56*fan),top+dip-.207*fan,.91-.48*fan-.355*brush):V(s*(.793+.31*fan),top+dip-.177*pull,-.839+.531*brush-.12*drive)
   const lower=carry?V(s*(.093+.636*fan),top+.173+dip-.428*fan,1.164+.25*pull+.089*hold):V(s*(.812+.093*fan),top+dip-.178+.246*brush,-.391-.18*pull+.607*brush)
   const opening=ramp(.031,.258,u),fade=(1-ramp(.748,1.04,u))
   const amount=opening*fade
   high=arc(high,armLift.normalize(),amount)
   low=arc(low,lower.normalize(),ramp(.041,.276,u)*fade)
   goal.curl=mix(goal.curl,(carry?.109:.073)+.042*sin(phase+s),amount)
   goal.sail={level:amount,flutter,raise:carry}
  }
 }else if(recovery){
  const prev=recovery.arms[k]
  high=arc(prev.high,high,ramp(.006,.186,recovery.clock))
  low=arc(prev.low,low,ramp(.025,.206,recovery.clock))
 }else if(coil){
  const load=pack&&s>0?pack:0
  high=arc(high,plane(-.528+.258*load,s*(.314+.192*load)),.206*coil)
  low=arc(low,plane(.083+.234*load,s*(.085+.123*load)),.126*coil)
 }
 pose(goal,shoulder,elbow,wrist,high,low)
}
export function gatherFruit(goal,shoulder,elbow,wrist,hold,target,pole,want){
 const {strength}=hold
 const full=hold.pole
 const low=want.clone().sub(shoulder.here).addScaledVector(full,-elbow.home.length()).normalize()
 // Carry his elbow outside the ribs and the rolled wicker rim.
 const high=arc(goal.high,full,strength)
 const lower=arc(goal.low,low,strength)
 pole.copy(high)
 target.copy(shoulder.here).addScaledVector(high,elbow.home.length()).addScaledVector(lower,wrist.home.length())
}
