import {V,TAU,sin,cos,min,max,abs,sqrt,ramp,hypot,damp,clamp,rand,scaled} from '../math.js'
import {bank,pond,terrain} from '../play/land.js'
import {common} from '../film/light.js'
import {hydrology,swell} from './waves.js'
import {litter,commonBlade} from './blade.js'

const flotsam=common+hydrology+commonBlade+`
 float displacement(vec2 q,float slope,bool pool){
  vec3 vector=vec3(.0,slope,.0);
  ${swell}
  return wave;
 }
 void main(){
  vec3 point=leaf();
  vec2 rot=petiole.yz;
  point.xz=mat2(rot.y,-rot.x,rot.x,rot.y)*point.xz;
  vec3 centre=origin.xyz;
  vec3 pos=centre+point;
  vec3 dir=vec3(pos.x,centre.y,pos.z)-cameraPosition;
  float cz=max(.002,-(viewMatrix*vec4(dir,0.)).z);
  bool pool=centre.x<23.;
  vec2 q=pos.xz;
  float a=dir.y/cz;
  float lift=displacement(q,a,pool);
  // The river is projected along the viewing ray from its still level.
  // Correct the displacement on oblique views at the same ray origin.
  if(abs(a)>.049&&abs(a)<.682&&abs(lift)>.003){
   vec2 along=dir.xz/max(.01,-dir.y);
   lift=displacement(q+along*lift,a,pool);
  }
  pos.y+=lift+.0035;
  vP=pos;
  gl_Position=projectionMatrix*viewMatrix*vec4(pos,1.);
 }
`

// Small pieces of litter drift as material points on the same bathymetric
// velocity field as the foam. Tangents near the bank, differential drag
// on the tip and short-lived impulses from the legs all affect the yaw.
const shades=[0xe09c29,0xbc5923,0xe6b626,0xb58419,0xc85825,0x849132,0x869b31,0xb37220,0xc68a29]
const count=146
export class Drift {
 constructor(set,parent){
  this.land=set.land;this.u=set.river.u
  this.drawing=litter(parent,count,this.u,flotsam,true)
  this.random=rand(67013)
  this.leaves=Array.from({length:count},()=>({size:0}))
  this.flow=V();this.tip=V();this.shore={gap:0}
  this.centre=V(1180,-91,3)
 }
 depth(x,z,rise,pool,vel){
  if(pool){
   vel.x=-.064;vel.y=0;vel.z=-.021
   return -pond(x,z)-.39
  }
  if(x<=61||x>301||abs(z)>27)return 0
  this.land.stream.at(x,z,rise,vel,this.shore)
  return this.shore.gap
 }
 spawn(e,p,rise,pool,near){
  const r=this.random
  const a=r(0,TAU),d=sqrt(r(near?0:157,433))
  const x=p.x+d*sin(a),z=p.z+d*cos(a)
  if(this.depth(x,z,rise,pool,this.flow)<.13||pool&&terrain(x,z)>-1.501)return false
  Object.assign(e,{x,z,vx:this.flow.x,vz:this.flow.z,seed:r(0,TAU),spin:r(-.34,.34),a:r(0,TAU),
   size:r(.109,.246),width:r(.61,1.08),curl:r(.67,1.33),tint:scaled(r.pick(shades),r(.63,1.12)),age:near?2:0})
  return true
 }
 // Transfer the same blade from the bank, retaining the lateral
 // velocity, pigment and heading it had when it hit the water.
 float(source,j){
  if(!this.awake||this.depth(source.x,source.z,j.water,j.hero.x<23,this.flow)<.014)return false
  let far=-1,target
  for(const e of this.leaves){
   const d=e.size?(e.x-j.hero.x)**2+(e.z-j.hero.z)**2:1e6
   if(d>far){far=d;target=e}
  }
  const {x,z,seed,a,size,width,curl,tint}=source
  Object.assign(target,{x,z,seed,a,size,width,curl,tint,age:1.55,
   vx:(source.vx||0)*.35+.65*this.flow.x,vz:(source.vz||0)*.35+.65*this.flow.z,spin:(source.spin||0)*.25})
  return true
 }
 advect(e,j,t,dt,pool){
  const {flow,tip,u}=this,angle=e.a
  const h=j.water
  let vx=e.vx,vz=e.vz
  const gap=this.depth(e.x,e.z,h,pool,flow)
  if(gap<.012)return false
  const dx=sin(angle),dz=cos(angle)
  this.depth(e.x+dx*.132,e.z+dz*.132,h,pool,tip)
  const drag=(tip.x-flow.x)*dz-(tip.z-flow.z)*dx
  const k=sin(t*1.56+e.seed)
  let spin=clamp(drag*5.2,-4.13,4.13)+.18*k
  let x=flow.x+.076*k+.091*j.windCall,z=flow.z+.041*cos(e.seed-t*.84)
  if(gap<.27){
   const b=this.depth(e.x+.103,e.z,h,pool,tip)-this.depth(e.x-.103,e.z,h,pool,tip)
   const c=this.depth(e.x,e.z+.103,h,pool,tip)-this.depth(e.x,e.z-.103,h,pool,tip)
   const length=hypot(b,c)||1
   const nest=ramp(.257,.02,gap)
   const push=nest*(.223+max(0,-(b*x+c*z)/length))
   x+=push*b/length;z+=push*c/length
   spin+=nest*3.1*(b*dz-c*dx)/length
  }
  vx=damp(vx,x,7.53,dt);vz=damp(vz,z,7.53,dt)
  if((e.x-j.hero.x)**2+(e.z-j.hero.z)**2<6.25){
   for(const p of u.shin.value){
    if(p.w<.007)continue
    const a=e.x-p.x,b=e.z-p.y,d=hypot(a,b)||.012
    const push=dt*ramp(.496,.051,d)*min(21,p.w*34+1.5)
    vx+=a/d*push;vz+=b/d*push
    spin+=push*(a*dz-b*dx)*133
   }
   for(const p of u.ripple.value){
    const age=t-p.w
    if(age<0||age>1.3)continue
    const a=e.x-p.x-flow.x*age*.39,b=e.z-p.z-flow.z*age*.39,d=hypot(a,b)||.01
    const r=d-.061-age*(1.015+.457*p.y-.13*age)
    const catchUp=dt*7.1*ramp(.174,0,abs(r))*p.y*(1-age*.74)/d
    vx+=a*catchUp;vz+=b*catchUp
   }
  }
  e.vx=vx;e.vz=vz;e.x+=vx*dt;e.z+=vz*dt
  e.spin=damp(e.spin,spin,5.27,dt)
  e.a+=e.spin*dt;e.age+=dt
  return true
 }
 step(j,dt,t){
  const {drawing,centre}=this,p=j.hero,pool=p.x<23
  const level=pool?-1.45:-2.33+j.water*1.38
  if(p.y-level>27||(pool?pond:bank)(p.x,p.z)>19.2){
   drawing.show(0);this.awake=false;return
  }
  const reset=!this.awake||centre.distanceToSquared(p)>19**2||t<this.clock
  this.awake=true;this.clock=t;centre.copy(p)
  if(reset)this.random=rand(67013)
  const [place,vein,petiole]=drawing.fields
  let i=0
  for(const e of this.leaves){
   const d2=(e.x-p.x)**2+(e.z-p.z)**2
   if(reset||!e.size||d2>22.4**2){
    if(!this.spawn(e,p,j.water,pool,reset)){
     e.size=0;continue
    }
   }else if(!this.advect(e,j,t,min(.05,dt),pool)){
    e.size=0;continue
   }
   const d=(e.x-p.x)**2+(e.z-p.z)**2
   const size=e.size*ramp(22.2**2,16**2,d)*ramp(0,1.5,e.age)
   if(size<.012)continue
   const tint=e.tint
   place.setXYZW(i,e.x,level,e.z,size)
   vein.setXYZW(i,tint.r,tint.g,tint.b,e.width)
   petiole.setXYZW(i,e.curl,sin(e.a),cos(e.a),1)
   i++
  }
  drawing.show(i)
 }
}

