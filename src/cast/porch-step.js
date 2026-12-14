import {V,cos,sin,abs,mix,ramp,bell,min,max,clamp} from '../math.js'
import {ankleHeight,loadPad} from './sole.js'

export function porchStep(actor,gait,state){
 const rise=state.riser
 const {t,height,higher,lower,lip,way,normal,weight,down}=rise
 const {root,scale}=actor,base=root.position,inv=root.quaternion.clone().invert()
 const side=V(way.z,0,-way.x)
 const cross=side.dot(normal)*(down?1:-1)
 // On a diagonal lead with the foot nearest the landing, otherwise pick
 // the free leg. Keep that choice until the full transfer is complete.
 let move=actor.highStep
 if(move?.rise!==rise){
  const first=abs(cross)>.217?cross>0?'L':'R':gait.legs.L.plant?'R':gait.legs.R.plant?'L':gait.legs.L.air>gait.legs.R.air?'L':'R'
  move=actor.highStep={rise,first}
 }
 const first=move.first
 const dir=way.clone().applyQuaternion(inv)
 const yaw=clamp(Math.atan2(dir.x,dir.z),-.7,.7)
 const shift=lip.clone().sub(base).dot(way)
 const slow=down?ramp(3.45,1.95,rise.scale):0
 const retreat=down||rise.on?0:ramp(0,1.2,-state.velocity.dot(way))
 for(const k of ['L','R']){
  const g=gait.legs[k],lead=k===first,sign=k==='L'?1:-1
  const w=(lead?ramp(-.246,-.133,t)*ramp(.203,.051,t):ramp(-.222,-.084,t)*ramp(.197+.044*slow,.076+.042*slow,t))*rise.fade
  // When stepping down slowly hold the trailing foot on the porch until
  // the first sole has met the ground.
  const high=lead!==down
  const release=ramp(down?.012:-.099,down?.092:-.023,t)
  const toeUp=lead&&!down?bell((t+.194)/.154):0
  const angle=lead?-.68*toeUp+.324*ramp(.072,.177,t):.76*release
  const start=lead?(down?-.044:-.219):down?.071+.036*slow:-.038
  const end=lead?down?.059:-.096+.104*retreat:down?.177+.036*slow:.079
  const lift=ramp(start,end,t)
  const leave=lead?ramp(.069,.153,t):0
  const loadArc=lead&&!down?.021*bell((t+.128)/.098):0
  const arc=(lead?down?.027:.011:down?.044:.067)*bell((t-start)/(end-start))+loadArc
  const bottom=mix(down?higher:lower,down?lower:higher,lift)+arc+.069*leave
  const y=bottom+ankleHeight(actor,k,angle,-.927*max(0,angle))*scale
  const anchor=lip.clone().addScaledVector(side,sign*.074)
  const foot=actor.b['toe'+k].home
  const hold=lead?.094:(down?-.081:-.117)-scale*(cos(angle)*foot.z+sin(angle)*foot.y)
  const enter=lead?(down?ramp(-.164,-.048,t):ramp(-.171,-.062,t)):(down?ramp(.087,.157,t):ramp(-.034,.095,t))
  const to=clamp(shift+hold,-.206,lead?.25:.164)
  const load=(lead?t>=(down?.059:-.033)&&t<.083:t<(down?.026+.036*slow:-.039)&&t>-.097)&&abs(to-hold-shift)<.012
  const from=down?.022:.083
  const travel=lead?mix(from,to,enter):mix(to,-.085,enter)
  anchor.addScaledVector(way,travel-shift)
  const local=anchor.clone().setY(y).sub(base).applyQuaternion(inv).multiplyScalar(1/scale)
  local.x=sign*clamp(sign*local.x,.041,.272)
  g.goal.lerp(local,w)
  g.roll=mix(g.roll,max(0,angle),w);g.angle=mix(g.angle,angle,w)
  g.yaw=mix(g.yaw,yaw,w);g.slope*=1-w
  // Keep the entire heel on the high side, or clear the vertical face
  // with the toes while the ankle is still below the landing.
  const p=g.goal.clone().multiplyScalar(scale).applyQuaternion(root.quaternion).add(base)
  if(p.y<higher+.038||high){
   const heading=g.yaw+root.rotation.y
   const along=sin(heading)*normal.x+cos(heading)*normal.z
   const need=.068+.113*max(0,-along)
   const gap=rise.edge(p)
   if(high){
    const release=down?ramp(.019+.039*slow,.076+.037*slow,t):ramp(-.039,-.104,t)
    const land=min(gap,-.06)
    const outside=max(gap,need)
    const nudge=mix(land,outside,release)-gap
    g.goal.addScaledVector(normal.clone().applyQuaternion(inv),nudge*w/scale)
   }else if(gap<need){
    const shift=(need-gap)*ramp(higher+.038,higher-.061,p.y)
    g.goal.addScaledVector(normal.clone().applyQuaternion(inv),shift/scale)
   }
  }
  if(w>.061){
   g.plant=load&&w>.738
   if(g.plant){
    const p=anchor.clone().addScaledVector(way,scale*(cos(angle)*foot.z+sin(angle)*foot.y))
    p.y=high?higher:lower
    g.fixed={p}
   }
   if(g.plant&&!high||bottom>higher-.009&&w<.999||bottom<lower+.007)loadPad(actor,state,g,k)
  }
 }
 gait.up*=1-weight
 gait.bob=mix(gait.bob,-.022,weight)
 gait.tilt=weight*(down?.014:.084)
 gait.sway=(first==='L'?1:-1)*.025*sin((t+.006)*16)*weight
 gait.waist=height
}
