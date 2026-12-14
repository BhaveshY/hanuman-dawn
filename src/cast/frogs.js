import {V,Q,UP,sin,cos,min,max,sqrt,exp,abs,ramp,clamp,mix,direction,flat,deltaAngle,damp,bell,spline} from '../math.js'
import {rustle} from '../play/wind-art.js'
import {POND,floorWater} from '../play/land.js'

// Surveyed landings on the rendered log, earth and ford. Normals follow
// those triangles, not a smoothed normal pointing straight up.
const paths=[
 [[-5.37,1.48051,-19.05,0.08345,0.96649,0.24275],[-6.3,1.68661,-19.56,-0.00276,0.96226,0.27211],[-7.1,2.02598,-20.71,-0.03326,0.92947,0.36739]],
 [[-6.7,2.15021,-21.44,0.24662,0.96508,0.08834],[-6.025,1.77903,-20.58,0.44986,0.89262,0.02916],[-5.41,1.57769,-19.71,0.38041,0.92479,-0.00711]],
 [[-10.74,-0.15947,-43.1,-0.03792,0.99861,0.03663],[-11.14,-0.0959,-43.83,-0.0173,0.97397,0.22601],[-11.67,-0.0056,-44.45,-0.19998,0.95254,0.22951]],
 [[78.22,-1.56035,-3.608,-0.04395,0.99606,-0.07701],[79.044,-1.59379,-3.55,0.06846,0.99757,-0.01314]],
 [[89.478,-1.19175,5.455,-0.05286,0.99828,-0.02536],[89.144,-1.23308,5.992,-0.02782,0.92373,0.38204]]
]
const lilies=[
 [[-10.88,-53.20],[-11.72,-53.51],[-11.11,-53.99]],
 [[-10.47,-61.44],[-10.72,-60.71],[-9.71,-61.39]],
 [[-25.07,-65.48],[-24.27,-65.8],[-24.52,-66.73]],
 [[-29.91,-53.19],[-29.47,-54.16],[-29.98,-54.31]],
 [[-26.36,-48.35],[-26.97,-48.81],[-26.25,-49.62]],
 [[-14.25,-56.85],[-13.60,-57.07],[-14.99,-57.32]]
]
// Height already present in the animated hop, from tools/wild-motion.
// Remove it before adding the ballistic arc, including compression
// below the bind-pose floor during the last part of the landing.
const sole=[[0,0],[.15,.001],[.199,.022],[.25,.049],[.3,.085],[.35,.105],[.38,.108],[.42,.093],[.458,.068],[.50,.041],[.55,.014],[.568,.005],[.583,-.003],[.616,-.015],[.651,-.018],[.68,-.014],[.706,-.005],[.75,0]]
const worldPoint=([x,y,z,nx,ny,nz])=>({p:V(x,y,z),axis:V(nx,ny,nz).normalize()})
function padHeight(set,contact,p,t,load){
 const q=contact.p
 const x=q.x-p.x,z=q.z-p.z,d2=x*x+z*z
 const age=t*1.94+q.x*.4973+q.z*.911
 const beat=sin(age)+.57*sin(age*.612+q.z)
 let wake=0
 if(d2<18){
  for(const a of set.light.u.ripple.value){
   const u=t-a.w
   if(u<0||u>1.91)continue
   const gap=Math.hypot(q.x-a.x,q.z-a.z)-.061-u*(1.015+.457*a.y-.13*u)
   wake+=sin(gap*23.4)*exp(-((gap*4.68)**2)-1.4*u)*a.y
  }
 }
 const brush=(1-ramp(.043,.573,d2))*(1-ramp(.26,1.31,abs(p.y-POND.water)))
 const spread=.31*brush/sqrt(max(d2,.017))
 const at=V(q.x+.011*beat+x*spread,q.y+.0051*beat+.061*wake-.056*brush-load,q.z+.005*beat+z*spread)
 return at
}
const at=(s,q,p,t,load)=>q.pad?padHeight(s,q,p,t,load):q.p.clone()
function withPads(s){
 const pads=s.land.padCentres.filter(p=>!p.flower&&p.radius>.173)
 return lilies.map(route=>{
  const list=[]
  for(const [x,z] of route){
   const item=pads.filter(p=>!list.some(w=>w.p===p)).sort((a,b)=>flat(a,{x,z})-flat(b,{x,z}))[0]
   if(item&&(!list.length||flat(item,list.at(-1).p)<1.76))list.push({p:item,axis:UP,pad:true})
  }
  return list
 })
}
const wait=(i,t)=>1.003+2.35*(.5+.5*cos(i*24.1+t*1.75))
function escape(a,j,t,emit){
 const q=a.visit,from=q.route[q.i]
 const last=q.route.length-1
 const step=q.i===0?1:q.i===last?-1:flat(q.route[q.i-1].p,j.hero)>flat(q.route[q.i+1].p,j.hero)?-1:1
 const next=q.i+step,to=q.route[next]
 const span=flat(from.p,to.p)
 const duration=clamp(.279+span*.119+abs(to.p.y-from.p.y)*.141,.278,.537)
 const leap=direction(from.p,to.p)
 q.hop={next,to,from,start:t,take:mix(.146,.077,ramp(0,5,j.m.speed)),duration,leap,startYaw:q.yaw}
 q.jumps++
 q.call=null
 a.play('hop',.067)
 a.actions.hop.setEffectiveTimeScale(0).time=0
}
function jump(set,j,a,t,emit){
 const q=a.visit,h=q.hop,{duration,start,take,leap,startYaw,from,to}=h
 const age=t-start,u=clamp((age-take)/duration),touch=age-take-duration
 const v=age<take?.148*ramp(0,take,age):u<1?.148+.432*u:min(.75,.58+touch)
 const raised=bell(u)
 const weight=ramp(.31,0,u)*.006+ramp(.65,1,u)*(.008+.014*bell(touch/.206))
 q.padLoad=weight
 q.where=u<.5?from:to
 const first=at(set,from,j.hero,t,u<.5?weight:0)
 const last=at(set,to,j.hero,t,u>=.5?weight:0)
 if(u>0&&!h.rose){
  h.rose=true
  emit(from.pad?'plip':'hop',first,{energy:from.pad?.214:.614})
 }
 if(touch>=0&&!h.landed){
  h.landed=true
  emit(to.pad?'plip':'hop',last,{energy:to.pad?.355:.477})
 }
 const p=first.lerp(last,u)
 p.y+=4.905*duration*duration*u*(1-u)-spline(sole,v)*a.size
 q.yaw=startYaw+deltaAngle(startYaw,leap)*ramp(0,take+.08,age)
 q.axis.copy(from.axis).lerp(to.axis,u).lerp(UP,raised).normalize()
 q.tilt=raised*(u-.5)*.873
 a.actions.hop.time=v
 if(touch>.17){
  q.i=h.next;q.hop=null;q.settled=t
  q.idle=t+wait(q.index,t)
  a.play('stand',.108)
 }
 return p
}
export class Frogs{
 constructor(set,make){
  this.set=set
  const homes=paths.map(route=>route.map(worldPoint)).concat(withPads(set))
  this.all=homes.map((route,i)=>{
   const a=make(i<2?1.147:i<5?1.034:1.04+.14*cos(i*21.73),i*.46)
   a.homes=route
   return a
  })
  this.reset()
 }
 reset(){
  for(const [i,a] of this.all.entries()){
   const route=a.homes
   a.root.visible=false
   a.visit={index:i,route,i:0,jumps:0,where:route[0],settled:-55,axis:route[0].axis.clone(),yaw:direction(route[0].p,route[1].p)+.907,tilt:0,idle:0,call:null,padLoad:.006}
   a.play('stand',0)
  }
  this.next=0
 }
 step(j,t,dt,emit){
  const set=this.set
  for(const [i,a] of this.all.entries()){
   const q=a.visit,f=q.route[q.i],d=j.hero.distanceTo(f.p)
   if(d>15.7||f.p.y+(.034*a.size)<floorWater(f.p.x,f.p.z,j.water)&&!f.pad){a.root.visible=false;continue}
   const near=d<(.846+.374*clamp(j.m.speed,0,6.6))||d<3.96&&j.windCall>.876||rustle(j,f.p)>.254
   if(!q.hop&&q.route.length>1&&t>q.settled+.114&&near)escape(a,j,t,emit)
   let p
   if(q.hop)p=jump(set,j,a,t,emit)
   else{
    q.padLoad=damp(q.padLoad,.006,17.4,dt)
    q.axis.copy(f.axis)
    q.tilt=0
    p=at(set,f,j.hero,t,q.padLoad)
    if(d<5.4&&d>1.26&&t>this.next&&t>q.idle&&j.m.speed<4.2&&t-q.settled>.463){
     q.call=t;this.next=t+1.24+wait(i,t)*.435;q.idle=t+5.23+wait(i,t)
     emit('croak',p,{energy:f.pad?.846:.681})
    }
   }
   if(q.where.pad)set.padLoad[i-paths.length].set(q.where.p.x,q.where.p.z,q.padLoad,0)
   a.show(p,q.yaw,q.hop?'hop':'stand',dt,j,1,0,q.tilt)
   a.root.quaternion.premultiply(Q().setFromUnitVectors(UP,q.axis))
   const call=q.call==null?0:bell((t-q.call)/.46)
   a.rig.Throat.scale.set(1+.264*call,1+.584*call,1+.432*call)
  }
 }
}
