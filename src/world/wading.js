import * as T from 'three'
import {TAU,sin,cos,min,max,hypot,rand,ramp,clamp,damp,forward} from '../math.js'
import {floorWater} from '../play/land.js'
import {sprayLayer} from '../film/light.js'
import {WetPrints} from './prints.js'

// The centreline of each leg at the height of the free surface. A lifted
// knee and a foot going back under the water can be on opposite sides of
// the hip. The wake follows the leg rather than the player's origin.
function crossing(a,b,h){
 const q=a.clone().lerp(b,clamp((h-a.y)/(b.y-a.y||.001)))
 q.y=h;return q
}

export const footFlow=`
 uniform vec4 shin[2],shinDrive[2];
 // disturbance normal, height, transient bubbles
 vec4 movingWake(vec2 q){
  vec4 result=vec4(0.);
  if(dot(q-hero.xz,q-hero.xz)>2.98)return result;
  for(int i=0;i<2;i++){
   vec2 r=q-shin[i].xy;
   float energy=shin[i].w;
   if(energy<.001)continue;
   vec2 dir=shinDrive[i].xy;
   float f=dot(dir,r),s=dot(r,vec2(dir.y,-dir.x));
   float wake=max(.0,-f);
   float d=max(.003,length(r));
   float front=smoothstep(-.067,.076,f);
   float width=shin[i].z;
   float rnd=field(q*25.-dir*seconds*2.7).r;
   float curl=(d-width+.012*rnd-.033)*18.4;
   float crest=exp(-curl*curl)*(.34+.68*front);
   float fan=abs(s)-.055-wake*(.497+.067*sin(18.*wake+seconds*4.))-.034*rnd;
   float fade=exp(-2.87*wake)*smoothstep(-.011,.089,-f);
   float edge=exp(-sq(fan*15.3))*fade;
   float lobe=crest+edge*1.72;
   vec2 wing=vec2(dir.y,-dir.x)*sign(s);
   result.xy+=energy*(curl*crest*r/d+fan*edge*22.*wing)*.311;
   result.z+=energy*lobe*.034;
   result.w+=lobe*energy*(.147+.922*smoothstep(.29,.83,rnd));
   result.w+=.21*energy*fade*exp(-abs(s)*8.)*rnd;
  }
  return result;
 }
`

// Small curved veils of displaced water. The translucent skirt spreads
// out and then breaks into beads on individual ballistic trajectories.
const light=`
 uniform vec3 sunlight,skyLight,noon,horizon;
 uniform float seconds;
 varying float alpha,tip;
 varying vec3 world,front;
`
const splashVertex=light+`
 attribute vec4 start;
 attribute vec4 impulse;
 attribute vec4 shape;
 void main(){
  float age=max(.0,seconds-start.w);
  float q=clamp(age/shape.x,.0,1.);
  vec2 dir=impulse.xz;
  float arc=(uv.x-.5)*shape.y;
  vec2 side=vec2(dir.y,-dir.x);
  vec2 outwards=dir*cos(arc)+side*sin(arc);
  float seed=shape.z,edge=uv.y;
  float tooth=sin(arc*12.18+seed)+.509*sin(arc*27.18-seed);
  float frill=.821+.124*tooth+.072*sin(arc*6.7+seed*.34);
  float crest=sin(q*3.14159265)*frill*shape.w;
  float w=(.05+q*impulse.w+edge*(.013+.029*tooth))*(.96+.12*cos(arc*3.6+seed));
  vec3 p=start.xyz;
  p.xz+=outwards*w+dir*q*.025;
  p.y+=crest*(1.-(1.-edge)*(1.-edge))-.014;
  alpha=sin(uv.x*3.141593)*(.5+.44*frill)*(1.-smoothstep(.42,.999,q));
  tip=edge+.067*tooth;
  world=p;
  front=vec3(outwards.x,.6+edge*2.,outwards.y);
  gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
 }
`
const dropVertex=light+`
 attribute vec4 start;
 attribute vec4 impulse;
 attribute vec4 shape;
 void main(){
  float age=max(.0,seconds-start.w);
  float q=clamp(age/shape.x,.0,1.);
  vec3 vel=impulse.xyz-vec3(0.,age*9.81,0.);
  vec3 p=start.xyz+age*impulse.xyz-vec3(0.,age*age*4.905,0.);
  float r=impulse.w*(1.-.44*q);
  vec3 axis=normalize(vel+.001);
  p+=position*r+axis*r*(.78+.72*length(vel))*dot(position,axis);
  world=p;front=position;
  alpha=(.69+.27*shape.y)*smoothstep(0.,.062,q)*(1.-smoothstep(.79,.997,q));
  tip=shape.z;
  gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
 }
`
const splashFrag=light+`
 void main(){
  vec3 eye=normalize(cameraPosition-world);
  vec3 n=normalize(front);
  float f=1.-abs(dot(n,eye));
  float hot=max(0.,dot(n,normalize(sunlight+eye)));
  float peak=smoothstep(.772,1.08,tip);
  vec3 sky=skyLight*.612+.34*horizon;
  vec3 water=sky*vec3(.513,.774,.831)+vec3(.013,.072,.062);
  vec3 foam=skyLight*vec3(.84,.966,1.03)+noon*.126;
  vec3 rgb=mix(water,foam,.19+.741*peak);
  rgb+=noon*pow(hot,48.)*.53+skyLight*(.118+.39*f*f);
  #ifdef BEADS
   gl_FragColor=vec4(rgb,alpha*.819);
  #else
   gl_FragColor=vec4(rgb,alpha*(.40+.44*peak+.23*f));
  #endif
 }
`
function drops(set,sheet){
 const g=new T.InstancedBufferGeometry()
 g.copy(sheet?new T.PlaneGeometry(1,1,25,5):new T.IcosahedronGeometry(1,0))
 const uniforms=set.light.u,maxN=sheet?18:216
 const fields=['start','impulse','shape'].map(name=>{
  const a=new T.InstancedBufferAttribute(new Float32Array(maxN*4),4)
  a.setUsage(T.DynamicDrawUsage);g.setAttribute(name,a);return a
 })
 const mat=new T.ShaderMaterial({uniforms,defines:sheet?{}:{BEADS:1},
  vertexShader:sheet?splashVertex:dropVertex,fragmentShader:splashFrag,
  side:sheet?T.DoubleSide:T.FrontSide,...sprayLayer,forceSinglePass:true})
 const mesh=new T.Mesh(g,mat);mesh.name=sheet?'Spindrift':'Droplets';mesh.renderOrder=sheet?1:2;mesh.frustumCulled=false
 set.fx.veil.add(mesh)
 const pool=[]
 function add(p,t,v,gain,span=1,angle=0,seed=1,height=0){
  if(pool.length>=maxN)pool.shift()
  pool.push({p:p.clone(),t,v,gain,span,angle,seed,height})
 }
 function push(t){
  let j=0
  for(let i=pool.length-1;i>=0;i--){
   const o=pool[i]
   if(t-o.t>=o.span||t<o.t-.005){pool.splice(i,1);continue}
   fields[0].setXYZW(j,o.p.x,o.p.y,o.p.z,o.t)
   fields[1].setXYZW(j,o.v.x,o.v.y,o.v.z,o.gain)
   fields[2].setXYZW(j,o.span,o.angle,o.seed,o.height);j++
  }
  mesh.visible=!!j;g.instanceCount=j
  if(j)for(const x of fields){
   x.clearUpdateRanges();x.addUpdateRange(0,4*j);x.needsUpdate=true
  }
 }
 return {mesh,add,push,pool}
}
export class Wading {
 constructor(set){
  this.land=set.land;this.river=set.river;this.u=set.light.u
  this.drops=drops(set,false);this.sheets=drops(set,true)
  this.prints=new WetPrints(set)
  this.reset()
 }
 reset(){
  this.prints.clear()
  this.sheets.pool.length=this.drops.pool.length=0
  this.sheets.push(0);this.drops.push(0)
  this.u.wetCloth.value.set(0,-100,0,0)
  this.legs=[{},{}]
  this.airborne=false
  this.random=rand(771)
  for(const a of this.u.shin.value)a.set(0,0,0,0)
  for(const a of this.river.ripples)a.set(0,0,0,-12)
  this.river.next=0;this.river.lastT=null
 }
 flick(p,t,heading,strength,breakWave=false){
  const r=this.random
  const gap=r(.136,.274)*strength
  const sweep=breakWave?r(1.71,2.4):r(1.37,2.13)
  this.sheets.add(p,t,forward(heading),gap,r(.196,.288),sweep,r(0,TAU),strength*r(.098,.178))
  const n=Math.floor((breakWave?26:19)*strength)
  for(let i=0;i<n;i++){
   const yaw=heading+r(-.63,.63)*sweep
   const aim=forward(yaw,r(.31,1.42)*strength)
   const start=p.clone().addScaledVector(forward(yaw),r(.041,.114))
   start.y+=r(.002,.021)
   aim.y=r(.872,2.26)*strength
   const size=r(.002,.0087)*min(strength,1.23)
   this.drops.add(start,t,aim,size,2*aim.y/9.81,r(),r(.21,1.11))
  }
 }
 splash(p,t,power){
  const h=floorWater(p.x,p.z,this.land.rise)
  if(h< -10)return
  const start=p.clone().setY(h),seed=this.random(0,TAU)
  for(let i=0;i<3;i++)this.flick(start,t,seed+i*TAU/3,power,true)
 }
 step(j,hero,t,dt){
  const {m}=j,p=m.p
  const h=floorWater(p.x,p.z,j.water),depth=h-p.y
  const landed=m.ground&&this.airborne
  this.airborne=!m.ground
  const wet=this.u.wetCloth.value
  const splashed=depth>-.033&&depth<.94
  wet.x=max(0,wet.x-dt*.017,splashed?min(.661,depth+.045+.062*ramp(.3,2.99,m.speed)):0)
  wet.y=h
  wet.z=clamp(max(wet.z-dt*.074,splashed?ramp(-.03,.086,depth):0))
  wet.w=damp(wet.w,max(0,j.rain-.124),j.rain>wet.w?.46:.071,dt)
  this.prints.step(hero,m,depth,t,dt,j.rain)
  const shin=this.u.shin.value,drive=this.u.shinDrive.value
  for(let i=0;i<2;i++){
   const leg=this.legs[i],k=i===0?'L':'R'
   if(m.ground&&m.foot.afloat>.32&&hero.root.visible){
    // Sample the posed palm, including turns. A downward water crossing
    // starts one ring at the point of entry, even on a long frame.
    const palm=hero.hand(k),last=leg.palm
    if(last&&last.y>h&&palm.y<=h&&t-(leg.dip??-1)>.25&&dt>0){
     const power=clamp((last.y-palm.y)/dt,.12,1.9)
     j.event('plip',crossing(last,palm,h),{energy:.128+.17*power})
     leg.dip=t
    }
    leg.palm=palm
   }else leg.palm=null
   if(leg.active&&m.v.y>1&&depth<.049){
    this.flick(leg.last,t,m.yaw+(i?1:-1)*1.78,1.214,true)
    this.river.splash(leg.last,t,.81)
    leg.active=false;leg.flick=t
   }
   const print=this.prints.legs[i]
   const fresh=print.recent?.t===t&&print.recent.stone&&print.recent.film>.12
   const runoff=(landed||m.ground&&hero.contact?.[k]&&!leg.weighted)&&wet.z>.18
   if((fresh||runoff)&&depth<-.044){
    const from=fresh?print.recent.pos:hero.local('toe'+k)
    const power=max(fresh?print.recent.film*.443:0,wet.z*max(.15,print.water||0))
    const r=this.random
    for(let n=0;n<(.43+power)*(landed?11:4);n++){
     const v=forward(r(0,TAU),r(.21,1.045))
     v.y=r(.43,1.276)
     this.drops.add(from,t,v,r(.002,.0056),2*v.y/9.81,r(),r(.4,1.))
    }
   }
   leg.weighted=hero.contact?.[k]
   if(depth<-.119||depth>1.12||!hero.root.visible){
    shin[i].w=0;leg.last=null;leg.active=false;continue
   }
   const ankle=hero.local('foot'+k),knee=hero.local('shin'+k),thigh=hero.local('thigh'+k)
   const toe=hero.local('toe'+k)
   const depthLeg=h-min(ankle.y-.043,toe.y-.012)
   const visible=ramp(-.018,.048,depthLeg)
   const q=leg.palm?crossing(thigh,hero.local('upperArm'+k),h):
    knee.y<h?crossing(knee,thigh,h):ankle.y<h?crossing(ankle,knee,h):crossing(toe,ankle,h)
   const inv=leg.last&&dt>.001?1/dt:0
   // The front of a shin moving upstream pushes a larger ridge. At
   // rest a small bow wave still forms on the side facing the current.
   const pull=depth>.025&&p.x>61?this.land.stream?.at(q.x,q.z,j.water):null
   const dx=(q.x-(leg.last?.x??q.x))*inv-(pull?.x??0)
   const dz=(q.z-(leg.last?.z??q.z))*inv-(pull?.z??0)
   const speed=hypot(dx,dz),axis=speed>.01?Math.atan2(dx,dz):m.yaw
   const flow=clamp(speed*.334,.086,1)*visible
   leg.weight=damp(leg.weight||0,flow,flow>.07?18:9,dt)
   shin[i].set(q.x,q.z,.039+.024*ramp(-.03,.156,h-knee.y),leg.weight*visible)
   drive[i].set(sin(axis),cos(axis),0,0)
   const pop=depthLeg>.003&&!leg.active,swish=!leg.palm&&leg.active&&speed>1.71
   if((pop||swish)&&t-(leg.flick??-1)>.179&&visible>.194){
    const e=clamp((.459+.173*min(4.7,speed)+.064*max(0,-m.v.y))*visible,.13,1.29)
    const out=axis+(i?-1:1)*.62
    this.flick(q,t,out,e,pop)
    this.river.splash(q,t,e*(pop?.81:.47))
    leg.flick=t
   }
   leg.active=depthLeg>.001;leg.last=q
  }
  this.sheets.push(t);this.drops.push(t)
 }
}

