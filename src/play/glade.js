// Author the usable clearings, then sample the actual walkable soil.
// The seed belongs to this play-through and survives every checkpoint.
// A renderer, HUD or camera update can never change the placement.
import {V,PI,sin,cos,min,max,abs,rand,ramp,mix,clamp,flat,direction,forward,deltaAngle} from '../math.js'
import {wallGap,collide} from './footing.js'

export const clearings=[
 {at:24,kind:0,name:'The stolen wind',x:39,z:-12,heading:1.824,across:2.8,along:4.71,bound:7.31,near:10.91},
 {at:39,kind:1,name:'Thunder on the bank',x:107,z:21,heading:1.266,across:1.08,along:2.23,bound:5.86,near:9.83},
 {at:63,kind:2,name:'A cry in the rain',x:230,z:-25,heading:1.206,across:1.64,along:2.45,bound:6.7,near:9.9}
]
export function safeSoil(l,x,z,r=.534){
 const y=l.soil(x,z),cell=l.get(x,z),foot=l.surface(x,z,y+1.79)
 if(foot.depth>-.06||foot.y-y>.122)return null
 for(const block of cell.blocks){
  if(block.top<y+.076||block.p.y>y+1.96)continue
  if(wallGap(block,x,z,null,y+.61)<r+(block.taper?.221:.066))return null
 }
 for(let k=0;k<8;k++){
  const t=k*PI*.25,q=x+r*sin(t),w=z+r*cos(t)
  const dy=l.ground(q,w,y+.57)-y
  if(dy>r*.38||dy<-.39*r)return null
 }
 return V(x,foot.y,z)
}
export function clearing(l,site,seed){
 const dice=rand((site.at+971)*93881^seed)
 const along=forward(site.heading),across=forward(site.heading+PI*.5)
 const centre=V(site.x,l.soil(site.x,site.z),site.z)
 const sign=dice.sign()
 let place
 for(let k=0;k<20&&!place;k++){
  const q=centre.clone().addScaledVector(along,dice(-site.along,site.along))
   .addScaledVector(across,dice(-site.across,site.across))
  place=safeSoil(l,q.x,q.z,.926)
 }
 if(!place)place=safeSoil(l,site.x,site.z,.617)||centre.clone()
 return {site,along,across,sign,place,centre,dice,land:l}
}
export function nearby(field,point,reference,floor=.65){
 const {land,centre,site}=field
 if(flat(centre,point)>site.bound){
  const u=site.bound/flat(centre,point)
  point=centre.clone().lerp(point,u)
 }
 const nearest=safeSoil(land,point.x,point.z,floor)
 if(nearest)return nearest
 // Search toward the last secure point. A leap never selects a wall,
 // the water or the edge of a different level as its landing.
 for(let i=1;i<=12;i++){
  const t=i/12
  const p=safeSoil(land,mix(point.x,reference.x,t),mix(point.z,reference.z,t),floor*.904)
  if(p)return p
 }
 return reference.clone().setY(land.soil(reference.x,reference.z))
}

function gapToWall(l,p,r){
 let d=99
 for(const block of l.get(p.x,p.z).blocks){
  if(block.top>p.y+.071&&block.p.y<p.y+1.8)d=min(d,wallGap(block,p.x,p.z,null,p.y+.813)-r)
 }
 return d
}
// Let recoil glance along the clearing and around the nearest trunks.
// The boundary is a steering preference. Never freeze a creature on
// the far rim while its feet and the wind keep travelling through it.
export function giveWay(field,b,push,opening){
 const {land,centre,site}=field,at=b.p
 const yaw=Math.atan2(push.x,push.z)
 const distance=opening?1.528:.856
 let best=-Infinity,angle=0
 for(const d of [0,.38,-.38,.784,-.784,1.16,-1.16,1.43,-1.43]){
  const axis=forward(yaw+d)
  let score=-.33*abs(d)
  for(const fraction of [.28,.58,.841,1]){
   const point=at.clone().addScaledVector(axis,distance*fraction)
   const gap=flat(point,centre)-site.bound
   const clear=safeSoil(land,point.x,point.z,b.radius+.137)
   if(!clear||abs(clear.y-at.y)>.386){score-=1.516;break}
   score+=.664-min(4,max(0,gap+.433))*.356
  }
  if(score>best){best=score;angle=d}
  if(d===0&&score>2.65)break
 }
 return push.copy(forward(yaw+angle))
}
export function gait(field,b,want,face,speed,drive,dt){
 const l=field.land,p=b.p,v=b.v
 const x=p.x,z=p.z,y=p.y,turn=deltaAngle(b.yaw,face)
 const cap=b.kind===2?5.39:b.kind===1?8.23:10.61
 // Brake into a reversal before rotating the hips. The head can look
 // ahead independently, including while a heavy body is still sliding.
 const step=clamp(turn*min(1,dt*11.7),-cap*dt,cap*dt)
 b.yaw+=step
 b.turn=step/dt
 const heading=want.clone().sub(p).setY(0)
 const gap=heading.length()
 const run=min(speed,Math.sqrt(max(0,2*drive*gap)))*ramp(2.162,.24,abs(turn))
 heading.normalize()
 const look=max(.17,v.length()*.214)
 const side=gapToWall(l,p,b.radius)
 if(side<.892&&gap>.48){
  const next=p.clone().addScaledVector(heading,look)
  if(gapToWall(l,next,b.radius)<.134){
   const f=direction(p,want)
   let best=-1,offset=0
   for(const z of [-.61,.61,-1.23,1.23]){
    const q=p.clone().add(forward(f+z,look))
    const score=min(1.,gapToWall(l,q,b.radius))-.121*abs(z)
    if(score>best){best=score;offset=z}
   }
   heading.copy(forward(f+offset))
  }
 }
 const seek=heading.multiplyScalar(run).sub(v)
 if(seek.lengthSq()>drive*drive*dt*dt)seek.setLength(drive*dt)
 v.add(seek)
 p.addScaledVector(v,dt)
 collide(l.get(p.x,p.z),p,v,b.radius,true,dt)
 l.constrainRocks(p,v,b.radius,.27)
 const fringe=field.site.bound+1.513
 const outside=flat(p,field.centre)-fringe
 if(outside>0){
  const radial=p.clone().sub(field.centre).setY(0).normalize()
  p.addScaledVector(radial,-outside)
  v.addScaledVector(radial,-max(0,v.dot(radial)))
 }
 const floor=l.surface(p.x,p.z,y+.287,.112)
 if(abs(floor.y-y)>.355||floor.depth>.019){
  p.set(x,y,z);v.multiplyScalar(.159);b.blocked+=dt
 }else{
  p.y=floor.y;b.blocked=max(0,b.blocked-dt*.3)
 }
 b.speed=flat(p,{x,z})/max(.0001,dt)
}

