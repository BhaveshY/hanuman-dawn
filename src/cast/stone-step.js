import {porchStep} from './porch-step.js'
import {V,PI,cos,sin,abs,mix,ramp,bell,min,max,clamp} from '../math.js'
import {loadPad} from './sole.js'

// The child leads with whichever knee will be swinging as the lip comes
// under him. The supporting ankle stays behind and rolls off the ball.
export function stepUp(actor,gait,state){
 const rise=state.riser
 if(!rise||!state.supportAt||!actor.soles||state.kneel||!state.ground)return
 if(rise.surface.porch)return porchStep(actor,gait,state)
 const {t,height,higher,lower,lip,way,weight,effort}=rise
 const {root,scale}=actor,base=root.position,inv=root.quaternion.clone().invert()
 const leadTime=-t+.04
 const next=gait.phase+leadTime*gait.rate
 let move=actor.highStep
 if(move?.rise!==rise){
  const inward=rise.surface.p.clone().sub(lip).setY(0).normalize()
  const across=way.z*inward.x-way.x*inward.z
  const first=abs(across)>.547?across>0?'L':'R':cos((next-.513)*2*PI)>0?'R':'L'
  move=actor.highStep={rise,first,slant:abs(across)}
 }
 const first=move.first
 const side=first==='L'?1:-1
 const spread=V(way.z,0,-way.x).multiplyScalar(side)
 const shift=lip.clone().sub(base).dot(way)
 const pace=clamp(state.speed/3.14,.53,1.81)
 const high=lip.clone().addScaledVector(way,.102+.041*pace).addScaledVector(spread,.059)
 const low=lip.clone().addScaledVector(way,-.311-.056*pace).addScaledVector(spread,-.063)
 const choose=state.supportAt(high)
 if(abs(choose-higher)<.163&&choose>lower+.063)high.y=choose
 else high.y=higher
 const start=state.supportAt(low)
 low.y=abs(start-lower)<.138?start:lower
 const lowWeight=ramp(-.217,-.114,t)*ramp(.218,.091,t)
 const turn=way.clone().applyQuaternion(inv)
 const yaw=clamp(Math.atan2(turn.x,turn.z),-.57,.57)
 for(const k of ['L','R']){
  const g=gait.legs[k],lead=k===first,mark=lead?high:low
  const w=lead?weight:lowWeight
  if(w<=0){faceClear(actor,g,k,rise);continue}
  const s=lead?side:-side
  const reach=mark.clone().sub(base).applyQuaternion(inv)
  let angle,y,z,load
  if(lead){
   const lift=ramp(-.138,-.008,t),clear=bell((t+.076)/.135)**1.693
   const ankle=lift*higher+(1-lift)*lower
   angle=.317*ramp(-.016,-.102,t)+.278*ramp(.087,.157,t)
   // Keep the toes in front of the shin face until they clear the lip.
   const before=clamp(shift-.121-.144*move.slant**2,-.253,.134)
   const target=clamp(reach.z,-.124,.244)
   z=mix(before,target,ramp(-.056,.073,t))
   const follow=ramp(.113,.199,t)
   y=ankle+(.076+.052*sin(angle))*scale+.056*clear+.131*follow+(high.y-higher)*lift
   load=t>.043&&t<.117
  }else{
   const release=ramp(-.087,-.008,t)
   angle=.16+.997*release-.317*ramp(.103,.178,t)
   const lift=ramp(-.083,.037,t)
   y=low.y+(.081+.071*sin(angle))*scale+(higher-low.y)*lift+.094*bell((t+.003)/.172)
   z=mix(clamp(reach.z,-.247,.157),-.198-.027*pace,ramp(-.051,.012,t))
   load=t>=-.151&&t<-.094
  }
  g.goal.x=mix(g.goal.x,s*clamp(reach.x*s,.04,.108)/scale,w)
  g.goal.z=mix(g.goal.z,z/scale,w)
  g.goal.y=mix(g.goal.y,(y-base.y)/scale,w)
  g.roll=mix(g.roll,max(0,angle),w)
  g.angle=mix(g.angle,angle,w)
  g.yaw=mix(g.yaw,yaw,w);g.slope*=1-w
  if(w>.134){
   g.plant=load&&w>.624&&abs(reach.z-z)<.042
   if(g.plant){
    const p=V(g.goal.x*scale,0,g.goal.z*scale).applyQuaternion(root.quaternion).add(base)
    p.addScaledVector(way,actor.b['toe'+k].home.z*scale*cos(angle))
    p.y=mark.y
    g.fixed={p}
   }
  }
  faceClear(actor,g,k,rise)
  if(w>.134)loadPad(actor,state,g,k)
 }
 gait.up*=1-weight
 gait.bob-=weight*(.013+.023*effort)*bell((t+.092)/.235)
 gait.tilt=weight*effort*(.11-.052*ramp(-.025,.075,t))
 gait.sway=mix(gait.sway??gait.weight*.016,side*.022*sin((t+.012)*15.9),weight)
 gait.waist=height
}


// Keep the tips of the toes outside the rock until the moving sole
// clears it. At a glancing corner a foot can arrive before the centre.
function faceClear(actor,g,k,rise){
 const {goal,angle}=g,{root,scale}=actor
 const height=root.position.y+goal.y*scale
 const facing=root.rotation.y+g.yaw
 const along=sin(facing),across=cos(facing)
 const {edge,higher}=rise
 const room=height-higher
 if(room>.106||rise.t>=(actor.highStep?.first===k?-.024:.063))return
 const p=goal.clone().multiplyScalar(scale).applyQuaternion(root.quaternion).add(root.position)
 const tip=.133-.111*ramp(.13,1.21,angle)
 const front=p.clone().add(V(tip*along,0,tip*across))
 const side=V(across,0,-along)
 const depth=.049-min(edge(front),edge(p))
 if(depth<=0)return
 const forward=V(along,0,across)
 const dx=edge(front.clone().addScaledVector(side,-.052))-edge(front.clone().addScaledVector(side,.052))
 const dz=edge(front.clone().addScaledVector(forward,-.052))-edge(front.clone().addScaledVector(forward,.052))
 const clearance=ramp(.102,.054,room)
 const strength=depth*clearance
 const cross=clamp(dx/.104,-.839,.839)
 const sign=k==='L'?1:-1
 const offset=clamp(-cross*strength,-.101,.101)
 const x=sign*max(.028,sign*(goal.x+offset/scale))
 const moved=(x-goal.x)*scale
 goal.x=x
 goal.z-=clamp((strength+cross*moved)/max(.37,dz/.104),0,.227)/scale
}

