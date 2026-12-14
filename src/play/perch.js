import {Triangle} from 'three'
import {V,UP,PI,forward,clamp,min,max,abs,direction,flat,mix,ramp,bell,spline,deltaAngle} from '../math.js'
import {nearestBough,amongForks} from './bark.js'

// Work out where the widening fork first meets a child hanging beside it.
// Circling to a fixed offset from the middle works only for thin poles.
export function besideFork(a,o,lip,p,angle,dir){
 const tree=a.o
 let y=clamp(p.y-.954,tree.minY,tree.top-.898)
 const space=(phi,h)=>{
  const side=forward(phi),tr=tree.center(h+.634)
  const r=tree.radius(phi,h+.667)
  tr.y=h+.061
  const hips=tr.addScaledVector(side,r+.302)
  const d=amongForks(tree,hips,1.103)
  const knees=hips.addScaledVector(side,-.218)
  return min(d,amongForks(tree,knees,.987)+.02)
 }
 const az=direction(tree.center(lip.y),lip)
 const at=a.angle+deltaAngle(a.angle,az)
 const arc=clamp(1.44/max(.25,a.distance),.434,2.067)
 let best=Infinity,phi=a.angle
 for(let k=0;k<=32;k++){
  const t=at+dir*k*arc/32
  const gap=space(t,y)
  const travel=abs(t-a.angle)*a.distance
  const cost=abs(gap-.18)+max(0,.164-gap)*6+travel*.052
  if(cost<best){best=cost;phi=t}
 }
 return {y,phi}
}

// Work from the real approach after the last contact on the stem.
// A palm goes to the near shoulder of the arch, the feet to the crown.
// Pick a patch of the actual outer curve that can be pressed by the
// leading hand. A spherical cap makes a poor proxy for a broken elbow.
function gripOf(b){
 const {o,from,p}=b
 const {points,indices}=o.shape
 const toward=forward(direction(from,p))
 const shoulder=from.clone().addScaledVector(forward(b.start),.042).addScaledVector(forward(b.start+.5*PI),.122*b.dir)
 shoulder.y+=.816
 const desired=shoulder.clone().addScaledVector(toward,.338)
 desired.y+=.067
 const tri=new Triangle(),q=V(),normal=V(),d=V(),a=V(),c=V()
 const lift=UP.clone().addScaledVector(toward,-.68).normalize()
 let best=Infinity,handNormal=UP.clone()
 const fill=(v,i)=>o.tree.world(v.fromArray(points,indices[i]*3))
 for(let i=0;i<indices.length;i+=3){
  fill(tri.a,i);fill(tri.b,i+1);fill(tri.c,i+2)
  tri.closestPointToPoint(desired,q)
  if(q.distanceToSquared(shoulder)>.64)continue
  tri.getNormal(normal)
  const frame=nearestBough(o,q.x,q.z)
  if(d.copy(q).sub(frame.p).dot(normal)<0)normal.negate()
  if(normal.y<.14||normal.dot(toward)>.062)continue
  o.tree.center(q.y,c)
  if(flat(c,q)-o.tree.radius(direction(c,q),q.y)<.137)continue
  a.copy(q).addScaledVector(normal,.037)
  const stretch=a.distanceTo(shoulder)
  const price=q.distanceTo(desired)+.109*(1-normal.dot(lift))+max(0,stretch-.44)*.67+1.58*max(0,from.y+.776-q.y)
  if(price<best){best=price;b.lip.copy(q);handNormal.copy(normal)}
 }
 b.normal=handNormal
 b.lip.addScaledVector(handNormal,-.0002)
}
export function overFork(b){
 const {o,from,p}=b
 gripOf(b)
 b.toward=forward(direction(from,p))
 b.forward=forward(direction(from,b.lip))
 b.near=b.toward.clone().negate()
 b.dest=flat(from,p)
 // On a broad elbow the inside hand reaches farther round the turn.
 // Float the shoulders across the gap first while the far leg braces.
 b.reach=clamp((flat(from,b.lip)-.55)*.834,0,.203)
 // Move around the outside of the trunk on the way onto the limb.
 const center=o.tree.center(from.y+.9)
 const away=forward(direction(center,from))
 b.out=away
 b.arc=clamp(b.dest*.14,.087,.194)
 b.length=1.007+.119*b.dest
}
export function sideVault(m,b,u){
 const {p,from}=b
 const dy=from.y-p.y
 const lift=spline([[0,dy],[.106,dy-.033],[.208,dy+.047],[.312,dy+.164],[.39,-.605],[.471,-.291],[.567,-.028],[.65,.062],[.724,.012],[.882,.021],[1,0]],u)
 const travel=spline([[0,0],[.155,0],[.292,.159],[.415,.394],[.536,.548],[.66,.787],[.787,.943],[.921,.996],[1,1]],u)
 m.p.copy(from).lerp(p,travel).addScaledVector(b.out,b.arc*bell((u-.078)/.852)*(1.-.317*ramp(.347,.517,u))+.036*bell((u-.141)/.314))
 m.p.addScaledVector(b.forward,b.reach*ramp(.092,.293,u)*ramp(.637,.361,u))
 m.p.y=p.y+lift
 const aim=b.start+deltaAngle(b.start,direction(from,p))
 const turn=mix(b.start,aim,ramp(.076,.608,u))
 m.yaw=mix(turn,b.face,ramp(.511,.922,u))
}

// Preserve the meaning of "up" on the transition from climbing to
// walking. Steering or looking away immediately hands back full control.
export function leaveFork(m,b){
 if(!b.normal||!m.foot.room?.fork)return
 const o=m.foot.room
 const first=o.rails[0].p,end=o.rails.at(-1).q
 const away=q=>flat(o.tree.center(q.y),q)
 const sign=away(first)<away(end)?1:-1
 m.crest={o,sign,b,age:0,straight:0,p:m.p.clone(),axis:b.face}
}
export function balanceInput(m,input,dt){
 const a=m.crest
 if(m.mode!=='free'||!m.ground||m.foot.room!==a.o||input.tap||input.orbit||input.reset||input.call||
    Math.abs(input.across||0)>.419||(input.up||0)<-.04||a.age>2.42||a.straight>1.91){
  m.crest=null;return input
 }
 const {rail}=nearestBough(a.o,m.p.x,m.p.z)
 const dot=Math.atan2(rail.dx*a.sign,rail.dz*a.sign)
 a.age+=dt
 a.axis+=clamp(deltaAngle(a.axis,dot),-5.8*dt,5.8*dt)
 if(input.up>.04){
  a.straight+=dt
  const side=Math.atan2(-input.across||0,input.up)
  const move=forward(a.axis+side,input.move.length())
  return {...input,move}
 }
 return input
}
