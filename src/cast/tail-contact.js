import {V,Q,min,max,ramp,clamp,smooth,flat} from '../math.js'
import {wallGap} from '../play/footing.js'

// The animator supplies the shape and the coils. Free lengths use a
// compliant chain. Contacts are solved in metres in world space.
// Keep the base of the tail and the load-bearing vine pose kinematic.
const v=V(),normal=V(),goal=V(),delta=V(),step=V(),offset=V(),inv=Q()
const D=16
function joint(){
 return {p:V(),wish:V(),before:V(),drift:V(),last:V(),stretch:0,ratio:0}
}
export class Brush {
 constructor(actor){
  this.actor=actor;this.root=actor.root
  this.rods=Array.from({length:D+1},joint)
  this.walls=[];this.people=[]
  this.base=V()
 }
 filter(land,cast,size){
  const at=this.root.position
  this.land=land
  const cell=this.cell=land.get(at.x,at.z)
  const walls=this.walls,people=this.people
  people.length=walls.length=0
  for(const s of cell.blocks){
   if(s.top<at.y-.29||s.p.y>at.y+size*1.76)continue
   if(wallGap(s,at.x,at.z,null,at.y+.94*size)<size*1.68+.21)walls.push(s)
  }
  for(const other of cast){
   if(other===this.actor||!other.root.visible)continue
   const c=other.root.position,reach=size*1.59+other.scale*.46
   if(at.y>c.y+other.height+.33||c.y>at.y+size*1.7||flat(c,at)>reach)continue
   people.push(other)
  }
 }
 keep(q,s,ground){
  const r=q.r,p=q.p
  for(const wall of this.walls){
   if(p.y<wall.p.y-r||p.y>wall.top+r)continue
   const gap=wallGap(wall,p.x,p.z,normal,p.y)
   if(gap<r){
    // Leave room for the smoothed skin between two colliding spans.
    p.addScaledVector(normal,r-gap)
   }
  }
  for(const person of this.people){
   const b=person.root.position,h=(p.y-b.y)/person.height
   if(h<-.031||h>1.031)continue
   const width=(.238+.107*ramp(.68,.81,h)-.087*ramp(.88,1.05,h))*person.scale
   delta.subVectors(p,b);delta.y=0
   const d=delta.length()
   if(d<width+r)p.addScaledVector(delta,(width+r-d)/max(.0001,d))
  }
  if(ground){
   // At the flared roots, move along the surface normal. Sampling only
   // the height would flick the tuft upwards on a steep face.
   for(const bed of this.cell.beds){
    const cap=p.y-.25
    const floor=bed.top(p.x,p.z,cap)
    if(floor<=p.y-r)continue
    const h=.058
    const dx=bed.top(p.x-h,p.z,cap)-bed.top(p.x+h,p.z,cap)
    const dz=bed.top(p.x,p.z-h,cap)-bed.top(p.x,p.z+h,cap)
    normal.set(dx,2*h,dz).normalize()
    p.addScaledVector(normal,min(.039,(floor+r-p.y)*normal.y))
   }
   if(s>.5&&p.y<this.root.position.y+.26){
    const y=this.land.ground(p.x,p.z,p.y+.107,0)
    if(p.y<y+r)p.y=y+r
   }
  }
 }
 solve(land,cast,centres,dt,fresh){
  const {rods,root}=this
  const end=centres.length-1,origin=root.position,size=this.actor.scale
  const old=this.ready&&!fresh&&dt>0&&dt<=.112&&this.base.distanceToSquared(origin)<.28
  const h=clamp(dt,.006,.05)
  const world=root.quaternion
  inv.copy(world).invert()
  this.filter(land,cast,size)
  step.subVectors(origin,this.base)
  this.base.copy(origin)
  this.ready=true
  let affected=false
  for(let i=0;i<=D;i++){
   const k=i/D,idx=Math.round(end*k)
   const q=rods[i],a=rods[i-1]
   const {p,wish,drift,last,before}=q
   wish.copy(centres[idx]).multiplyScalar(size).applyQuaternion(world).add(origin)
   q.id=idx
   q.stretch=a?wish.distanceTo(a.wish):0
   q.r=(.04-k*.014+.025*ramp(.802,.917,k))*size+.016
   before.copy(p).add(step)
   p.copy(wish)
   if(old&&i>0){
    // Carry a little angular momentum into corners. A correction at a
    // blocked tip dissipates over several frames after it slips free.
    const drag=ramp(.073,.94,k)
    const blend=Math.exp(-h*(37-17*drag))
    offset.subVectors(before,wish)
    delta.copy(last).add(step).sub(wish)
    offset.addScaledVector(delta,-1+.217*drag)
    offset.addScaledVector(drift,h*.46).multiplyScalar(blend)
    offset.clampLength(0,size*1.06)
    p.add(offset)
   }else drift.set(0,0,0)
   if(!i)continue
   this.keep(q,k,true)
   if(wish.distanceToSquared(p)>.000006)affected=true
  }
  if(affected){
   for(let iteration=0;iteration<5;iteration++){
    // Preserve the animated curvature. Share a stroke against the bark
    // across neighbours instead of folding one ring into a right angle.
    for(let i=D;i>=2;i--){
     const q=rods[i],a=rods[i-1],b=rods[i+1]
     goal.subVectors(a.p,a.wish)
     if(b)goal.add(b.p).sub(b.wish).multiplyScalar(.5)
     q.p.lerp(goal.add(q.wish),b?.46:.39)
     delta.subVectors(q.p,a.p)
     const d=delta.length(),gap=d-q.stretch
     const f=(gap>0?.68:.39)*gap/max(.0001,d)
     q.p.addScaledVector(delta,-f*.53)
     if(i>2)a.p.addScaledVector(delta,f*.47)
    }
    for(let i=2;i<=D;i++){
     const a=rods[i-1],q=rods[i]
     delta.subVectors(q.p,a.p)
     const d=delta.length()
     if(d>q.stretch*1.08)q.p.addScaledVector(delta,.88*(q.stretch/d-1))
     this.keep(q,i/D,true)
    }
   }
  }
  for(let i=0;i<=D;i++){
   const q=rods[i]
   if(old&&i>0){
    delta.subVectors(q.p,q.before).sub(q.wish).add(q.last).add(step).multiplyScalar(1/h)
    q.drift.lerp(delta,smooth(26,h)).clampLength(0,2.4*size)
   }
   q.last.copy(q.wish)
   if(!i)continue
   const a=rods[i-1]
   offset.subVectors(a.p,a.wish)
   delta.subVectors(q.p,q.wish)
   for(let k=a.id+1;k<=q.id;k++){
    const u=(k-a.id)/(q.id-a.id)
    v.lerpVectors(offset,delta,u).applyQuaternion(inv)
    centres[k].addScaledVector(v,1/size)
   }
  }
 }
}
