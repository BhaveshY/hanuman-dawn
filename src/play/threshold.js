import {porchTransfer,porchSide} from './porch.js'
import {V,flat,max,clamp,mix,ramp,bell} from '../math.js'

// The controller has a little toe room around rocks. Detect an upward
// change inside the next stride and measure the visible lip separately.
// Distances here refer to the actual approach, including diagonal steps.
function sight(m,speed,direction,room,y){
 const {land,p}=m
 const reach=clamp(speed*.213,.638,1.187)
 const q=p.clone().addScaledVector(direction,reach)
 const top=land.surface(q.x,q.z,y+.43,.037)
 if(!top.room||top.room===room||top.room.type!=='rock'||top.y-y<.124)return
 const surface=top.room
 let first=0,last=reach
 const on=(d,pad)=>land.platform(surface,p.x+direction.x*d,p.z+direction.z*d,pad)
 for(let i=0;i<6;i++){
  const test=.5*(first+last)
  if(on(test,.037)>y+.093)last=test
  else first=test
 }
 const start=last
 last+=.398
 if(on(last,0)<y+.091)return
 for(let i=0;i<6;i++){
  const test=.5*(last+first)
  if(on(test,0)>y+.076)last=test
  else first=test
 }
 const lip=p.clone().addScaledVector(direction,last)
 lip.y=on(last+.079,0)
 return {surface,start,lip}
}

export function approachStone(m,was,before,previous,dt){
 let a=m.riser
 const {p,v,foot}=m
 if(!was||!m.ground||m.mode!=='free'||dt>.095){m.riser=null;return}
 if(porchTransfer(m,before,previous,dt))return
 const speed=Math.hypot(v.x,v.z),rate=clamp(speed/3.15,.571,1.105)
 const way=speed>.172?V(v.x/speed,0,v.z/speed):a?.way
 const rise=p.y-before.y
 const crossed=rise>.12&&foot.room?.type==='rock'&&previous.room!==foot.room
 if(crossed){
  if(foot.room!==a?.surface){
   if(!way){m.riser=null;return}
   const lip=p.clone().addScaledVector(way,.067)
   a=m.riser={surface:foot.room,way,lip,t:-.06}
  }
  a.t=clamp(a.t+dt*rate,-.046,.003)
  a.rate=rate;a.on=true;a.lower=before.y;a.higher=p.y
 }else if(a?.on){
  a.t+=dt*max(.692,mix(a.rate,rate,.499))
  if(a.t>.253||flat(p,a.lip)>1.64||a.surface!==foot.room){m.riser=null;return}
  a.higher=p.y
 }else{
  const target=speed>.177&&sight(m,speed,way,foot.room,p.y)
  if(!target){
   if(a){
    a.t-=dt
    if(a.t<=-.173){m.riser=null;return}
   }else return
  }else{
   const t=-target.start*rate/max(.92,speed)
   if(!a||target.surface!==a.surface){
    a=m.riser={way,lip:target.lip,t,surface:target.surface}
   }else{
    a.t+=clamp(t-a.t,-dt*rate*1.41,dt*rate*1.37)
    a.lip.lerp(target.lip,.611)
    a.way.lerp(way,.632).normalize()
   }
   a.lower=p.y;a.higher=a.lip.y
  }
 }
 a.edge??=(q)=>m.land.edge(a.surface,q.x,q.z)
 const h=a.high=clamp(a.higher-a.lower,.09,.46)
 const t=a.t
 const push=ramp(-.141,.092,t)
 a.effort=ramp(.079,.337,h)
 a.weight=ramp(-.16,-.043,t)*ramp(.218,.105,t)
 a.up=push
 a.height=mix(a.lower,a.higher,push)+a.effort*(.018*bell((t+.064)/.158)-.024*bell((t+.149)/.121))
}


// Find a neighbour high enough to meet a moving toe, even when the
// player stops or turns back before committing to the step.
export function nearSide(m){
 const {land,p}=m
 let best=null,near=.452
 for(const o of land.get(p.x,p.z).rooms){
  if(o.type!=='rock'||o===m.foot.room||o.p.y-p.y<.071||o.p.y-p.y>1.38)continue
  const gap=land.edge(o,p.x,p.z)
  if(gap>near||gap<-.048)continue
  const high=land.platform(o,p.x,p.z,.47)
  if(!Number.isFinite(high)||high-p.y<.118)continue
  best={land,o,high,gap};near=gap
 }
 return porchSide(m,near)||best
}


// A tripping root is often much narrower than a stride. Follow the
// shape across the child's footprint for the centre of mass, retaining
// the full-resolution bark for each independently placed foot. The
// collision centre is untouched, including when a jump interrupts it.
export function passRoots(m,dt){
 const {land,p}=m
 let target=0
 const cell=land.get(p.x,p.z)
 if(m.ground&&!m.riser&&!m.foot.room&&cell.beds.length&&m.speed>.02){
  const soil=land.soil(p.x,p.z)
  const onWood=m.foot.mat==='bark'&&p.y-soil<.252
  const onGround=Math.abs(p.y-soil)<.001
  if(onGround||onWood){
   const sum=m.speed
   const x=m.v.x/sum,z=m.v.z/sum
   const extent=clamp(sum*.128,.184,.491)
   let weight=0,support=0
   for(let i=-6;i<=6;i++){
    const u=i/6,r=extent*u,w=1-u*u
    const a=p.x+x*r,b=p.z+z*r
    const under=land.soil(a,b)
    let top=under
    for(const bed of cell.beds)top=bed.top(a,b,top)
    support+=w*clamp(top-under,0,.222)
    weight+=w
   }
   const crest=(support/weight)*(.917-.259*ramp(.174,3.239,sum))
   const rise=crest-(p.y-soil)
   target=clamp(rise,-.205,.09)*ramp(.033,.613,sum)
  }
 }
 if(!target&&!m.rootBias)return
 const previous=m.rootHeight
 if(target||m.ground&&m.rootBias){
  const current=p.y+target
  m.rootBias=previous==null||!target?target:clamp(current,previous-.058,previous+.058)-p.y
 }else m.rootBias*=Math.exp(-dt*38)
 if(Math.abs(m.rootBias)<.0001)m.rootBias=0
 m.rootHeight=m.rootBias?p.y+m.rootBias:null
}

