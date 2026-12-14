import {rustle} from '../play/wind-art.js'
import {V,PI,sin,cos,min,max,sqrt,abs,ramp,clamp,mix,forward,direction,flat,deltaAngle,damp} from '../math.js'
import {POND} from '../play/land.js'

const H=POND.water
// Separate the soft body envelopes, including the flapshell's plastron.
// Avoidance takes care of most meetings. This last small current carries
// an individual sideways if a passing splash scatters the whole shoal.
function separate(l,crew){
 const away=(p,x,z,r)=>{
  const test=p.clone()
  test.x+=x*r;test.z+=z*r
  if(!deep(l,test))return false
  p.x=test.x;p.z=test.z
  return true
 }
 for(let i=0;i<crew.length;i++){
  const a=crew[i]
  if(!a.root.visible)continue
  const p=a.life.p
  for(let k=i+1;k<crew.length;k++){
   const b=crew[k]
   if(!b.root.visible)continue
   const q=b.life.p,square=p.distanceToSquared(q)
   if(square>.296)continue
   const len=max(.0001,flat(q,p)),x=(p.x-q.x)/len,z=(p.z-q.z)/len
   const width=w=>w.size*(w.life.shell?.181:.064+.064*abs(x*sin(w.life.yaw)+z*cos(w.life.yaw)))
   const span=width(a)+width(b)
   if(square>span*span)continue
   const d=sqrt(max(0,span*span-(q.y-p.y)**2))-len
   const shift=b.life.shell?.949:.5
   const pushed=away(p,x,z,d*shift)
   if(!away(q,x,z,pushed?-d*(1-shift):-d)&&pushed)away(p,x,z,d*(1-shift))
  }
 }
 for(const a of crew)if(a.root.visible)a.root.position?.copy(a.life.p)
}
const surface=(p,y=H)=>V(p.x,y,p.z)
function deep(l,p,pad=.035){
 if(l.soil(p.x,p.z)>H-.22)return false
 if(l.ground(p.x,p.z,H+.311,pad)>H-.25)return false
 for(const rock of l.get(p.x,p.z).rooms){
  if(!rock.p||rock.p.y<H-.58||rock.p.y>3)continue
  if(l.edge(rock,p.x,p.z)<pad+.153)return false
 }
 return true
}
// Look beyond the snout. A turn is begun before an island or a shallow
// lip would force the fish through the river bed.
function steer(l,q,want,look){
 const {p,yaw}=q,turtle=q.shell,pad=turtle?.17:.036
 const sign=deltaAngle(yaw,want)>=0?1:-1
 const check=(a,d)=>deep(l,p.clone().add(forward(a,d)),pad)
 if(check(want,look)&&check(yaw,look*.59))return want
 for(const b of [.64,1.21,1.714,2.088,2.68,PI]){
  for(const s of [sign,-sign]){
   const h=yaw+s*b
   if(check(h,look)&&check(h,look*.43))return h
  }
 }
 return direction(p,q.anchor)
}
function move(l,q,want,velocity,dt){
 const prior=q.yaw
 const gap=deltaAngle(prior,want)
 const bend=q.shell?1.98:5.72+q.fear*3.506
 const angle=clamp(gap,-bend*dt,bend*dt)
 q.yaw+=angle
 const speed=velocity*mix(1,.058,ramp(.48,2.29,abs(gap)))
 q.v=damp(q.v,speed,q.shell?4.3:9.19,dt)
 const d=forward(q.yaw)
 const where=q.p.clone().addScaledVector(d,q.v*dt)
 if(deep(l,where.clone().addScaledVector(d,q.shell?.21:.136),q.shell?.176:.041)&&deep(l,where,.072)){
  q.p.copy(where)
 }else q.v*=.27
 q.bank=damp(q.bank,-clamp(angle/max(.001,dt)*.066,-.47,.47),7,dt)
}
function threat(j,q,noise){
 const p=q.p,b=j.hero
 const near=flat(b,p)
 const height=ramp(2.68,.37,b.y-H)
 const call=ramp(.37,1,j.windCall)
 const speed=max(j.m.speed,.73*abs(j.m.v.y))
 const shock=max(noise||0,call*.57,ramp(.17,4.46,speed))
 const fear=height*ramp(1.34+2.6*shock,.37,near)
 return {near,fear,shock}
}
export const pools=[[-12.02,-52.956,5],[-18.887,-60.942,6],[-29.23,-56.37,5]]
export class Pool{
 constructor(l,fish,turtles){
  this.land=l;this.fish=fish;this.turtles=turtles
  this.all=[...fish,...turtles]
  this.reset()
 }
 reset(){
  const l=this.land
  const settle=(a,x,z,i,size,anchor,shell)=>{
   const p=V(x,H-.193,z)
   const phase=2.4*i
   const goal=p.clone()
   let radius=0
   for(let n=0;n<36;n++){
    if(deep(l,p,shell?.329:.172))break
    radius+=.043
    p.copy(goal).add(forward(phase+n*2.39,radius))
   }
   a.root.visible=false
   a.life={p,shell,anchor,phase,yaw:phase-1.42,v:.17,bank:0,fear:0,size,start:p.clone(),next:0,under:.094,angle:0}
  }
  let n=0
  for(const [x,z,count] of pools){
   const anchor=V(x,H,z)
   for(let k=0;k<count;k++){
    const a=this.fish[n],p=anchor.clone().add(forward(2.399*k,.356+sqrt(k)*.356))
    settle(a,p.x,p.z,n++,a.size,anchor,false)
   }
  }
  for(const [k,a] of this.turtles.entries()){
   const p=k?V(-25.638,H,-63.5):V(-10.632,H,-53.856)
   settle(a,p.x,p.z,k+4,a.size,p.clone(),true)
   a.life.yaw=k?-1.391:-3.24
  }
  this.lastSplash=null;this.dormant=true
 }
 splashed(p,t,amount){
  if(p.x<13&&p.z< -36&&amount>.25)this.lastSplash={p:p.clone(),t,amount}
 }
 update(j,t,dt,emit){
  const l=this.land,hero=j.hero
  if(hero.x>4||hero.z> -34||hero.z< -83||hero.x< -42||hero.y>14){
   if(!this.dormant)for(const a of this.all)a.root.visible=false
   this.dormant=true;return
  }
  this.dormant=false
  const busy=this.all,hit=this.lastSplash
  for(const a of busy){
   const q=a.life,p=q.p
   if(p.distanceToSquared(hero)>169){a.root.visible=false;continue}
   const impact=hit?ramp(.716,.012,t-hit.t)*ramp(3.43,.57,flat(hit.p,p))*hit.amount:0
   const puff=rustle(j,p)
   const {near,fear}=threat(j,q,max(puff,impact))
   q.fear=max(fear,impact,puff,damp(q.fear,0,q.shell?1.43:2.245,dt))
   const danger=impact>.632&&hit?hit.p:hero
   if(q.shell)this.turtle(a,t,dt,j,emit,near,danger)
   else this.swim(a,t,dt,j,emit,near,danger)
  }
  separate(l,busy)
 }
 swim(a,t,dt,j,emit,near,danger){
  const q=a.life,{p,phase,anchor}=q
  const fear=ramp(.049,.846,q.fear)
  const clock=t*.334+.38*phase+.3*anchor.z
  const centre=surface(anchor).add(forward(clock,1.21+.344*sin(.79*clock)))
  const target=centre.add(forward(phase+clock*1.173,.51+.216*cos(t*.967+phase)))
  // A quiet child at the edge can draw the shoal close.
  if(near<4.2&&j.hero.y-H<1.774&&j.m.speed<.18){
   target.lerp(surface(j.hero).add(forward(phase+t*.518,.832)),.741*(1-fear))
  }
  let swim=target.sub(p).setY(0).normalize()
  for(const peer of this.all){
   if(a===peer||!peer.root.visible)continue
   const at=peer.life.p,d2=p.distanceToSquared(at)
   if(d2>2.66||d2<.0001)continue
   if(!peer.life.shell)swim.addScaledVector(forward(peer.life.yaw),.139)
   const safe=peer.life.shell?.264:.122
   if(d2<safe)swim.addScaledVector(p.clone().sub(at),min(42,(safe-d2)*2.21/d2))
  }
  const avoid=direction(danger,p)
  const heading=Math.atan2(swim.x,swim.z)
  const want=heading+deltaAngle(heading,avoid)*fear
  const speed=.299+.084*sin(phase+t*1.725)+fear*1.071
  const bearing=steer(this.land,q,want,.56+.261*fear)
  move(this.land,q,bearing,speed,dt)
  const rise=sin(t*.845+phase)
  const h=H-.122-.046*cos(phase+t*.762)-.242*fear+.037*rise
  const ceiling=H-.084*a.size-.011
  const floor=this.land.soil(p.x,p.z)+.112*a.size
  const y=damp(p.y,clamp(h,floor,ceiling),6.52,dt)
  q.angle=damp(q.angle,clamp((p.y-y)/max(.001,q.v*dt),-.416,.414),6.83,dt)
  p.y=y
  a.show(p,q.yaw,'swim',dt,j,clamp(.377+q.v*2.19,.53,3.54),q.bank,q.angle)
 }
 turtle(a,t,dt,j,emit,near,danger){
  const q=a.life,{p,phase,anchor}=q
  if(q.fear>.417&&q.hiding==null){
   q.hiding=t
   q.next=t+.373
   emit('plip',surface(p),{energy:.463})
  }
  const age=t-(q.hiding??-50)
  const tucked=q.hiding!=null&&age<1.187
  const retreat=q.hiding!=null&&age<4.1
  const bob=.009*sin(t*2.37+phase)
  const time=t*.171+phase
  let want=direction(p,anchor.clone().add(forward(time,1.126)))
  if(retreat){
   const away=direction(danger,p)
   want+=deltaAngle(want,away)*ramp(3.57,2.1,age)
  }
  if(age>6.33&&near>3.6)q.hiding=null
  const target=tucked?0:retreat?.618:.159+.077*sin(phase+t*.519)
  const bearing=steer(this.land,q,want,.832)
  move(this.land,q,tucked?q.yaw:bearing,target,dt)
  let cover=0
  for(const pad of this.land.padCentres??[]){
   const d=flat(pad,p)-pad.radius
   if(d<.669)cover=max(cover,ramp(.566,.146,d))
  }
  const depth=retreat||q.fear>.267?.468:.037-.014*cos(time)+cover*.119
  q.under=damp(q.under,depth,tucked?3.86:1.824,dt)
  const bottom=this.land.soil(p.x,p.z)+.122*a.size
  const y=max(bottom,H-q.under+bob)
  const dip=clamp((p.y-y)/max(.001,dt*1.32),-.316,.348)
  p.y=y
  q.angle=damp(q.angle,dip-.207*ramp(.174,.077,q.under),6.74,dt)
  if(q.under<.066&&q.next<t&&near<9){
   q.next=t+1.347
   emit('plip',surface(p).add(forward(q.yaw,-.168*a.size)),{energy:.139})
  }
  a.show(p,q.yaw,tucked?'withdraw':'swim',dt,j,tucked?1.12:.45+1.56*q.v,q.bank*.721,q.angle)
 }
}
