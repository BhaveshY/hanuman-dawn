import {V,Q,UP,forward,clamp,abs,bell,ease,deltaAngle,ramp,PI,max,min,sqrt} from '../math.js'

// Toe pads in joint space, taken from the lowest vertex on each
// cloven hoof. Use the same point for foot placement and occlusion.
export function hoofPad(animal,name,out){
 const fore=name.startsWith('Front'),young=animal.kind==='fawn',s=name.includes('_L')?1:-1
 if(young)return fore?out.set(s*.00886,.07086,-.00575):out.set(-s*.01,.0654,-.0056)
 return fore?out.set(s*.01565,.1109,-.00965):out.set(-s*.01774,.1024,-.0094)
}

function legs(a){
 const list=[]
 const young=a.kind==='fawn'
 for(const front of [true,false])for(const side of [1,-1]){
  const name=(front?'Frontleg_':'Backleg_')+(side>0?'L':'R')
  const upper=a.rig[name],lower=a.rig[name+'_Shin'],foot=a.rig[name+'_Hoof']
  list.push({
   upper,lower,foot,front,side,group:(front===(side>0)?0:1),
   tip:hoofPad(a,foot.name,V()),point:V(),knee:V(),pad:V(),
   width:side*(young?(front?.0436:.04945):(front?.0886:.10075)),
   long:young?(front?.132:-.0924):(front?.264:-.185)
  })
 }
 return {list,last:-1,anchor:V(),rows:[0,0],phase:1,group:0}
}

// Diagonal pairs alternate during a pivot. A planted hoof keeps its
// direction in the world until the other pair is ready to support her.
function pivot(stand,yaw,now,dt,p){
 const {rows}=stand
 if(stand.last<0||now<stand.last||now-stand.last>.16||stand.anchor.distanceToSquared(p)>.014){
  stand.group=0;rows.fill(yaw);stand.phase=1;stand.yaw=yaw
 }
 const rate=clamp(deltaAngle(stand.yaw,yaw)/max(dt,.001),-3.72,3.72)
 stand.yaw=yaw;stand.last=now;stand.anchor.copy(p)
 if(stand.phase>=1){
  const next=1-stand.group
  const gap=abs(deltaAngle(rows[next],yaw))
  if(gap>.098||gap>.032&&abs(rate)<.19){
   stand.group=next;stand.phase=0;stand.from=rows[next]
   stand.duration=clamp(.175-abs(rate)*.023,.081,.176)
  }
 }
 if(stand.phase<1){
  const k=stand.group
  const ahead=clamp(rate*.047,-.147,.147)
  stand.phase=min(1,stand.phase+dt/stand.duration)
  rows[k]=stand.from+deltaAngle(stand.from,yaw+ahead)*ease(stand.phase)
 }
}

function aim(joint,to,weight){
 to.normalize().applyQuaternion(joint.parent.getWorldQuaternion(Q()).invert())
 const from=UP.clone().applyQuaternion(joint.quaternion)
 const rotation=Q().setFromUnitVectors(from,to).multiply(joint.quaternion)
 joint.quaternion.slerp(rotation,weight)
}

export function footholds(a,j,dt,weight=1,steps=null){
 if(!a.root.visible||weight<=.0001)return
 const young=a.kind==='fawn',root=a.root,p=root.position,yaw=root.rotation.y
 if(p.distanceToSquared(j.hero)>11**2){a.stand=null;return}
 const stand=a.stand??=legs(a)
 pivot(stand,yaw,j.time,dt,p)
 let dip=0
 for(const leg of stand.list){
  const {group,upper,lower,foot,front,side}=leg
  const step=steps?.[side>0?'L':'R']||0
  const turn=deltaAngle(yaw,stand.rows[group])
  const heading=yaw+clamp(turn,-.38,.38)
  const reach=leg.long+(front?.056:-.012)*step
  const at=leg.point.copy(p).add(forward(heading,reach)).add(forward(heading+PI*.5,leg.width))
  const lift=group===stand.group?bell(stand.phase)*ramp(.033,.32,abs(turn)+.084):0
  const rise=max((young?.024:.049)*lift,bell(step)*(front?.021:.008))
  at.y=j.land.ground(at.x,at.z,p.y+.18,.034)+.00056+rise
  const rot=leg.rotation=foot.getWorldQuaternion(Q())
  const target=leg.goal=at.clone().sub(leg.tip.clone().multiplyScalar(a.size).applyQuaternion(rot))
  const start=upper.getWorldPosition(V()),len=leg.a=lower.position.length()*a.size,end=leg.b=foot.position.length()*a.size
  dip=max(dip,start.distanceTo(target)-len-end+.00012)
 }
 // Let the shoulders settle over the forward foot, rather than stretching
 // a straight leg or burying the toe when the bank slopes away.
 p.y-=clamp(dip,0,young?.014:.023)*weight
 for(const leg of stand.list){
  const {upper,lower,foot,goal,rotation,a:len,b:end,front}=leg
  const start=upper.getWorldPosition(V())
  const dir=goal.clone().sub(start)
  const span=clamp(dir.length(),abs(len-end)+.0001,len+end-.00001)
  dir.normalize()
  const t=(len*len-end*end+span*span)/(2*span)
  const bend=forward(yaw,front?1:-1)
  bend.addScaledVector(dir,-dir.dot(bend)).normalize()
  const knee=leg.knee.copy(start).addScaledVector(dir,t).addScaledVector(bend,sqrt(max(0,len*len-t*t)))
  aim(upper,knee.clone().sub(start),weight)
  aim(lower,goal.clone().sub(lower.getWorldPosition(V())),weight)
  foot.quaternion.slerp(lower.getWorldQuaternion(Q()).invert().multiply(rotation),weight)
 }
}

