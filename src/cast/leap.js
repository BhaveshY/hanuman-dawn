import {armAxes} from './arms.js'
import {grounding} from './stride.js'
import {V,PI,sin,cos,min,max,abs,mix,clamp,damp,ramp,bell} from '../math.js'

const torso=['hips','spine','chest','neck','head','shoulderL','shoulderR']
function posture(b){
 const last={}
 for(const name of torso)last[name]=b[name].quaternion.clone()
 return last
}

// The pose at take-off belongs to the last stride. Save it before stepping
// the gait, then swing from that foot, open for balance and find the floor.
export function vaultPose(a,state,dt){
 const b=a.b,speed=state.speed||0,falling=(state.vy||0)<0
 const ordinary=!state.action&&!state.climb&&!state.flight&&!state.sunrise
 const air=state.ground===false&&ordinary
 if(!air&&!a.vaulting)return null
 if(air&&!a.vaulting){
  const flight=a.vaulting={clock:0,last:posture(b),legs:{},arms:{},landing:0,wrists:{},pelvis:b.hips.position.clone()}
  const aL=b.footL.here,aR=b.footR.here
  let forward=aL.z-aR.z
  if(abs(forward)<.145)forward=b.shinL.here.z-b.shinR.here.z
  flight.lead=abs(forward)>.068?(forward>0?1:-1):(a.lastLead===1?-1:1)
  flight.stone=state.stonePush
  if(flight.stone&&a.recover&&a.recover.clock<.182)flight.lead=-a.recover.lead
  a.lastLead=flight.lead
  flight.push=max(state.push||0,speed)
  flight.wide=ramp(.247,4.3,flight.push)
  flight.passive=falling
  for(const k of ['L','R']){
   const foot=b['foot'+k]
   flight.legs[k]={p:foot.here.clone(),a:a.stepPitch?.[k]||.02,sole:foot.net.clone(),toes:b['toe'+k].quaternion.clone()}
   const arm=flight.arms[k]=armAxes(b,k)
   const stroke=b['upperArm'+k].stroke
   if(!falling&&stroke?.sweep&&speed>1.82){
    arm.rise=stroke.rise
    arm.sweep=stroke.sweep
   }
   flight.wrists[k]=b['hand'+k].net.clone()
  }
 }
 const f=a.vaulting
 f.clock+=dt
 if(!air){
  if(ordinary){
   a.phase=f.lead>0?0:.5
   a.running=clamp(speed/2.21)
   const L=b.shinL.home.length()+b.footL.home.length()
   a.stride=min(L*1.04,speed/(max(1.47,a.rate)*a.scale)*.338)
   a.recentSpeed=speed
   // Preserve the twist through impact. The feet accept the load on
   // contact while the upper body continues its own shorter arc.
   const last=posture(b)
   const arms={L:armAxes(b,'L'),R:armAxes(b,'R')}
   a.recover={clock:0,last,arms,stone:f.stone,pitch:{...a.stepPitch},pelvis:b.hips.position.clone(),lead:f.lead,legs:{L:b.footL.here.clone(),R:b.footR.here.clone()}}
  }
  a.vaulting=null
  return null
 }
 // Plant against the gust with the first leading foot. Hand the lead
 // to the trailing knee. Start the new arcs on the last evaluated pose
 // even on a very late second press, after he had prepared to land.
 if(state.kickAge!=null&&!f.step){
  const step=f.step={legs:{},arms:{},roll:f.roll||0,twist:f.twist||0}
  for(const k of ['L','R']){
   step.legs[k]={p:b['foot'+k].here.clone(),a:a.stepPitch?.[k]||.12}
   step.arms[k]=armAxes(b,k)
  }
  f.lead=-f.lead;a.lastLead=f.lead
  f.landing=0;f.wide=max(f.wide,ramp(.15,4.7,speed))
 }
 if(f.step)f.step.t=state.kickAge??1.8
 const wide=f.wide,stone=f.stone
 const fraction=stone?clamp(f.clock/stone.flight):0
 const skip=stone?1.-stone.effort:0
 const cut=stone?clamp(stone.arc,-.91,.91):0
 const boost=stone?ramp(-.36,.71,stone.rise):0
 const approach=state.landing??ramp(-3.31,-7.41,state.vy||0)
 f.landing=max(f.landing,approach)
 const land=f.landing
 const k=ramp(.0,.215-.031*skip,f.clock)
 const float=ramp(.063,.41,f.clock)*(1-land)
 const lift=(f.passive?.23:1)*ramp(-4.3,3.8,state.vy||0)
 const reach=ramp(.001,.237,f.clock)
 const sweep=ramp(.11,.391,f.clock)
 const knee=stone?bell((fraction-.028)/.891):bell((f.clock-.016)/.701)
 const parts={}
 for(const s of [-1,1]){
  const key=s>0?'L':'R',lead=f.lead===s
  const p=f.legs[key].p
  // Front leg tucks on ascent, then extends to meet the landing. The
  // second foot trails, in preparation for the first step out of it.
  const tuck=lead?.207+.165*knee+.032*lift:.198+.098*lift+.034*float
  const draft=mix(lead?.086:-.157,lead?.25-.088*knee:-.41-.089*lift,wide)
  // A toe-down trailing foot needs more heel clearance than the
  // leading foot, especially when it folds on a short uphill hop.
  const rest=lead?.081:.15+.057*wide
  const foot=V(s*(.139+.053*(1-wide)),mix(tuck,rest,land),mix(draft,lead?.05+.191*wide:-.05-.114*wide,land))
  const tilt=mix(lead?.459-.27*float:.75+.386*wide+.201*lift,lead?.026:.204+.32*wide,land)
  let angle=mix(f.legs[key].a,tilt,k)
  // Draw the forefoot under the hip as it descends. Anticipate the
  // speed after grip takes effect. Braking on a narrow rock needs a
  // shorter, flatter step than running on through a landing.
  if(lead&&a.role==='bal'&&!state.savedByFriend&&state.touchSpeed!=null){
   const carry=f.pass=damp(f.pass??state.touchSpeed,state.touchSpeed,27,dt)
   const transit=ramp(.51,2.77,carry),sprint=ramp(3.43,5.61,carry)
   const weight=ramp(.392,.986,land)
   foot.x=mix(foot.x,s*(.106-.031*transit),weight)
   foot.y=mix(foot.y,.082+.041*sprint,weight)
   foot.z=mix(foot.z,.071+.161*transit-.068*sprint,weight)
   angle=mix(angle,-.076+.112*transit+.28*sprint,weight)
  }
  if(lead&&a.role==='troop'){
   const settle=ramp(2.6,5.77,speed)*ramp(.203,.992,land)
   foot.x=mix(foot.x,s*.074,settle)
   foot.y=mix(foot.y,.116,settle)
   foot.z=mix(foot.z,.267,settle)
   angle=mix(angle,.386,settle)
  }
  if(stone){
   const push=1.-ramp(.164,.843,fraction)
   const hold=bell((fraction-.123)/.92)
   const open=bell((fraction-.03)/.831)
   // The knee drives up the step. The opposite heel folds in as the
   // body passes over the gap, then trails through the landing.
   foot.x+=s*.039*abs(cut)*hold
   foot.z+=lead?(.077*boost-.114*push+.033*skip)*open:(.123*skip+.105*hold)*open
   foot.y+=lead?(.067*boost-.074*skip)*knee:(.128+.056*skip)*hold
   angle+=k*open*(lead?.11*push-.131*hold:.21*hold+.046*push)
  }
  if(state.sail){
   const {k:u,free,up,drift,drive,phase,hold}=state.sail
   const current=free*(up?.21:.161)
   const trailing=sin(phase-.54+1.24*s)
   const roll=bell((u-.031)/.892)
   const wish=lead?.207+.172*bell((u-.039)/.536)+.076*roll:.261+.104*hold+.078*current
   const forward=lead?.255-.154*free-.102*drive:-.443-.037*hold
   const target=V(s*(.134+.048*roll)-.082*drift*free,wish+.051*trailing,forward-.143*free+.103*trailing)
   foot.lerp(target,ramp(.021,.284,u)*(1-ramp(.587,.952,u)))
   const point=lead?.413+.568*free-.093*trailing:1.04+.186*roll+.092*trailing
   angle=mix(angle,point,ramp(.07,.31,u)*(1-ramp(.641,.973,u)))
  }
  const leg=p.clone().lerp(foot,k)
  if(f.step){
   const t=f.step.t,start=f.step.legs[key],fade=ramp(.389,.762,t)
   // The instep presses down, heel follows the toes up into the
   // slipstream. The other foot folds back before passing the knee.
   const cross=ramp(.0,.276,t),tuck=bell((t-.027)/.46),release=ramp(.132,.454,t)
   const z=lead?mix(-.322,.237,cross)-.064*tuck:mix(.037,-.475,release)
   const height=lead?.302+.146*tuck:.073+.226*release
   const aim=V(s*(.161+.04*tuck),height,z)
   const pitch=lead?.914-.569*cross:1.034+.296*release
   const spring=ramp(0,lead?.144:.132,t)
   leg.lerp(start.p.clone().lerp(aim,spring),1.-fade)
   angle=mix(mix(start.a,pitch,spring),angle,fade)
  }
  let slope
  if(state.savedByFriend){
   const {approach:u,age,heave,edge,level}=state.savedByFriend
   const hanging=ramp(.511,.995,u)
   const swing=Math.exp(-3.39*age)*sin(11.02*age+.19*s)
   const beat=sin(f.clock*4.68+s*1.531),drape=.024*beat
   const step=s<0?ramp(.514,.855,heave):ramp(.683,.969,heave)
   const lift=sin(step*PI),pick=bell((heave-.135)/.564)
   const to=V(s*(.139+.021*swing),.092+.048*swing+.019*s+.044*pick+.077*lift,
    -.081+.182*swing-.046*s-.056*pick+drape)
   let tilt=0
   if(step>0){
    // Touch down with the near foot. Both contact points stay fixed on
    // the same bark through the last part of the backward step.
    const mark=edge.clone().add(V(-.103-.052*s,0,-.521+.015*s))
    const floor=level(mark)
    const plane=grounding({bough:true,groundAt:level},mark,floor,PI,a.scale,0)
    mark.y=floor+(.0788/cos(plane.bank)+plane.offset)*a.scale
    // Keep the trailing heel aloft until it swings past the lip.
    const ankle=a.modelPoint(mark)
    ankle.y+=.078*lift
    to.lerp(ankle,step)
    tilt=plane.bank;slope=plane.slope*step
   }
   leg.lerp(to,hanging)
   angle=mix(angle,mix(.613+.183*s+.089*beat+.173*swing,tilt,step),hanging)
  }
  parts[key]={leg,angle,slope}
 }
 f.parts=parts;f.lift=lift;f.spread=sweep;f.land=land
 f.roll=f.lead*(.026+.037*wide)*k*(1-land)
 f.twist=f.lead*(.091+.13*wide)*k*(1-land)
 if(state.savedByFriend){
  const ease=ramp(.463,.948,state.savedByFriend.approach)
  f.roll*=1-.88*ease;f.twist*=1-.92*ease
 }
 if(stone){
  const flex=bell((fraction-.048)/.92)
  f.roll+=cut*.134*flex
  f.twist+=cut*.115*flex
  f.cut=cut;f.skip=skip;f.advance=boost;f.open=flex
 }
 if(state.sail){
  const {free,phase,drift}=state.sail
  f.sail=state.sail
  f.roll+=free*(.132*sin(phase-.73)+.162*drift)
  f.twist+=f.lead*free*(.188+.07*sin(phase-.76))
 }
 if(f.step){
  const {t,roll,twist}=f.step,transfer=ramp(0,.264,t)
  const sway=bell((t-.098)/.562)
  f.roll=mix(roll,f.roll+f.lead*.082*sway,transfer)
  f.twist=mix(twist,f.twist+f.lead*.103*sway,transfer)
 }
 f.liftArm=reach;f.float=float
 return f
}

