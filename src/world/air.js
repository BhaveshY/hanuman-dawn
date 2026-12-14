import * as T from 'three'
import {V,PI,TAU,UP,forward,direction,clamp,sin,cos,min,max,abs,atan2,bell,ramp,mix,rand,color,scaled} from '../math.js'
import {offset} from '../play/land.js'
import {flightPoint} from '../play/motor.js'
import {common,sprayLayer} from '../film/light.js'
import {LeafBed} from './leaf-bed.js'
import {Charms} from './charms.js'
import {Drift} from './drift.js'
import {Lamps} from './lamplight.js'
import {NightVisitor} from '../cast/firefly.js'

// Two instanced fields slide around the camera in world space. A mote at
// rest keeps its position when the camera orbits, even where the box wraps.
// A floating seed can cross the camera several metres in front of a
// face. Attenuate its bloom along that sight line in camera space so
// light from particles behind the head stays intact around its contour.
const portrait=`
 uniform vec3 firelightFace;
 float eyeClear(vec4 p,float size){
  vec3 face=(viewMatrix*vec4(firelightFace,1.)).xyz;
  float slope=max(.1,face.z/min(-.1,p.z));
  float d=length(face.xy-p.xy*slope);
  float spot=min(.29,size*slope*.6);
  float clear=smoothstep(.096+spot,.26+spot,d);
  return mix(1.,.04+.96*clear,smoothstep(-.031,.076,p.z-face.z));
 }
`
function weatherField(set,parent,wet=false){
 const n=wet?5800:2830,r=rand(wet?741:84)
 const geo=new T.InstancedBufferGeometry().copy(new T.PlaneGeometry(2,2))
 const origins=new Float32Array(n*4)
 for(let i=0;i<origins.length;i++)origins[i]=r()
 geo.setAttribute('drift',new T.InstancedBufferAttribute(origins,4))
 geo.instanceCount=n
 const vert=common+portrait+`
 uniform highp sampler2DShadow woods,foliageDepth;
 uniform mat4 woodView;
 attribute vec4 drift;
 varying vec2 coord;
 varying vec4 pigment;
 void main(){
  coord=position.xy;
  vec3 size=vec3(34.,14.,34.);
  float a=drift.w;
  vec3 pos=(drift.xyz-.5)*size;
  float t=seconds,phase=139.3*a;
  #ifdef MONSOON
    pos+=vec3(4.7+a*2.,-19.-4.*a,1.63)*t;
  #else
    float freq=.46+.64*a;
    float progress=t*freq+phase;
    pos+=vec3(.27*t+.56*sin(progress),-.085*t+.87*sin(.74*progress),.087*t+.63*cos(progress*.84));
  #endif
  vec3 anchor=cameraPosition+vec3(0.,2.4,0.);
  pos=mod(pos-anchor+size*.5,size)-size*.5;
  float dist=length(pos);
  float fade=(1.-smoothstep(10.,17.,dist))*smoothstep(.72,2.,dist)*(1.-smoothstep(5.,7.,abs(pos.y)));
  vec3 world=pos+anchor;
  vec4 p=viewMatrix*vec4(world,1.);
  #ifdef MONSOON
   float c=fade*(.16+.4*a)*weather*smoothstep(.03,.25,weather);
   vec3 speed=mat3(viewMatrix)*vec3(.23,-1.,.11);
   vec2 norm=normalize(speed.xy+.0001);
   p.xy+=speed.xy*(.083+.103*a)*coord.y+vec2(norm.y,-norm.x)*(.0041+.0046*a)*coord.x;
   pigment=vec4((skyLight+noon*.47)*.84,c);
  #else
   float k=.54+.45*sin(t*(1.71+1.6*drift.y)+phase);
   float star=night*smoothstep(.24,.57,a);
   vec3 grid=(woodView*vec4(world,1.)).xyz*.5+.5;
   vec3 edge=abs(grid-.5);
   float sun=1.;
   if(max(max(edge.x,edge.y),edge.z)<.498){
    sun=texture(woods,grid)*texture(foliageDepth,grid);
   }
   float bright=(.047+.95*sun)*(1.-night);
   float glint=(.12+.58*pow(k,3.))*bright+star*1.3*k;
   fade*=smoothstep(.41,.94,-p.z);
   float w=mix(.011,.032,a*a)*(.52+.92*k)+.078*star;
   fade*=eyeClear(p,w);
   p.xy+=coord*w;
   vec3 gold=mix(vec3(1.46,1.12,.52),vec3(2.6,.95,.092),star);
   if(drift.x>.84)gold=mix(gold,vec3(.51,1.63,1.48),star);
   pigment=vec4(gold,glint*fade*(1.-weather*.95));
  #endif
  gl_Position=projectionMatrix*p;
 }`
 const frag=`varying vec2 coord;varying vec4 pigment;
 void main(){
  #ifdef MONSOON
   float k=1.-abs(coord.y);
   float w=1.-abs(coord.x);
   gl_FragColor=vec4(pigment.rgb,pigment.a*k*w);
  #else
   float r=dot(coord,coord);
   float strength=exp(-r*142.)+.20*exp(-r*8.);
   gl_FragColor=vec4(pigment.rgb,pigment.a*strength);
  #endif
 }`
 const m=new T.ShaderMaterial({defines:wet?{MONSOON:1}:{},uniforms:set.light.u,transparent:true,depthWrite:false,vertexShader:vert,fragmentShader:frag,...wet?sprayLayer:{blending:T.AdditiveBlending}})
 const field=new T.Mesh(geo,m);field.name=wet?'South-west rain':'Motes';field.frustumCulled=false;parent.add(field)
 return field
}
// Buffered contact particles, directional wind, spray and loose petals share
// one upload and one draw. There are no text or character quads.
class Gusts {
 constructor(set,parent){
  const n=2048
  const mesh=new T.InstancedBufferGeometry().copy(new T.PlaneGeometry(2,2))
  for(const name of ['centre','appearance','tint']){
   this[name]=new T.InstancedBufferAttribute(new Float32Array(n*4),4).setUsage(T.DynamicDrawUsage)
   mesh.setAttribute(name,this[name])
  }
  this.geometry=mesh;this.n=0;mesh.instanceCount=0
  const shader=new T.ShaderMaterial({uniforms:set.light.u,...sprayLayer,
   vertexShader:portrait+`attribute vec4 centre,appearance,tint;
   varying vec2 q;
   varying vec4 paint;
   varying vec2 shape;
   void main(){
    q=position.xy;
    vec4 p=viewMatrix*vec4(centre.xyz,1.);
    float a=appearance.z,c=cos(a),s=sin(a);
    float visible=centre.w<.5?eyeClear(p,appearance.x):1.;
    p.xy+=mat2(c,s,-s,c)*(appearance.xy*q);
    paint=vec4(tint.rgb,tint.a*visible*smoothstep(.21,1.2,-p.z));
    shape=vec2(centre.w,appearance.w);
    gl_Position=projectionMatrix*p;
   }`,
   fragmentShader:common+`
   varying vec2 q;varying vec4 paint;varying vec2 shape;
   void main(){
    float d=dot(q,q);
    float k=shape.x;
    vec3 rgb=paint.rgb;
    float fade=1.;
    if(k<.5){
     // Firefly, sunlight on a droplet or a flower's luminous centre.
     fade=exp(-d*103.)*1.1+.39*exp(-d*12.)+.09*exp(-d*3.);
    }else if(k<1.5){
     vec2 st=q*shape.y+shape.y*11.7;
     float vapour=cloud(st*1.74+seconds*.4)+.34*noise2(st*11.-seconds*.84);
     fade=(1.-smoothstep(.01,.94,d))*smoothstep(.38,1.12,vapour);
     rgb*=skyLight*.69+noon*.23+vec3(.13);
    }else if(k<2.5){
     float bend=q.y+.37*(1.-q.x*q.x);
     float vein=abs(bend);
     float size=(1.-abs(q.x));
     fade=1.-smoothstep(size*.86,size+.06,vein);
     rgb*=.64+.32*step(.0,bend)+.33*(1.-smoothstep(.0,.11,vein));
    }else if(k<3.5){
     fade=1.-smoothstep(.12,1.,d);
    }else{
     float len=clamp(1.-q.x*q.x,.0,1.);
     fade=len*(1.-smoothstep(.0,.94,abs(q.y)));
    }
    gl_FragColor=vec4(rgb,clamp(paint.a*fade,.0,1.));
   }`})
  const obj=new T.Mesh(mesh,shader);obj.frustumCulled=false;obj.name='Wind in the leaves';obj.renderOrder=2;parent.add(obj)
 }
 put(p,type,w,h,ang,c,alpha=1,frequency=1){
  if(alpha<.005||this.n>=2048)return
  const i=this.n++
  this.centre.setXYZW(i,p.x,p.y,p.z,type)
  this.appearance.setXYZW(i,w,h,ang,frequency)
  this.tint.setXYZW(i,c.r,c.g,c.b,alpha)
 }
 done(){
  this.geometry.instanceCount=this.n
  for(const attr of [this.centre,this.appearance,this.tint]){
   attr.clearUpdateRanges()
   if(this.n>0){attr.addUpdateRange(0,this.n*4);attr.needsUpdate=true}
  }
  this.n=0
 }
}
const gold=scaled(0xffc552,3.8),teal=scaled(0xa6f6eb,2),spray=scaled(0xc9f0ff,1.17)
const warm=color(0xf1c990),smoke=color(0x978572),amber=scaled(0xffbd59,1.73),sun=scaled(0xffffb9,3.24)
const petals=[0xf48326,0xf5c345,0xacc234,0x798c31,0xc0ad4a].map(q=>scaled(q,1.44))
export class Air {
 constructor(set){
  this.set=set
  this.face=null
  set.light.u.firelightFace={value:V(0,-100,0)}
  const veil=this.veil=new T.Scene()
  this.specks=new Gusts(set,veil)
  this.charms=new Charms(this)
  this.drift=new Drift(set,veil)
  this.leaves=new LeafBed(set,this.drift)
  this.rain=weatherField(set,veil,true)
  this.fireflies=weatherField(set,veil)
  this.visitor=new NightVisitor(set);this.lamps=new Lamps(set)
  this.smalls=[];this.r=rand(71942)
  this.seed=Array.from({length:400},()=>[this.r(),this.r(),this.r(),this.r()])
  set.film.atmosphere=this
 }
 // Transparent sheets have no opaque depth. The river would project the
 // bed through their feet if they were drawn in the opaque pass. Retain
 // the original for the reflection camera and share its buffers here.
 cataracts(){
  this.curtains=[]
  for(const {mesh} of this.set.sectors){
   const {name}=mesh.material
   if(name!=='fall'&&name!=='jet')continue
   const mist=mesh.clone(false)
   mesh.layers.disable(0)
   mesh.renderOrder=mist.renderOrder=name==='fall'?-2:-1
   this.veil.add(mist)
   this.curtains.push({mist,mesh})
  }
 }
 event(key,p,data,t){
  if(key==='spirit'){this.charms.event(p,data,t);return}
  if(!p||key==='splash'||data.mat==='water'||key==='mark'||data.item&&['greet','give','pickUp','release'].includes(data.item.kind))return
  const step=key==='step'||key==='jump'||key==='grip'
  if(key==='catch'&&data.o?.cord){
   // The tug dislodges a few dry leaflets higher on the same vine.
   const r=this.r
   for(let i=0;i<5;i++){
    const a=r(0,TAU)
    const start=p.clone().lerp(data.o.pivot,r(1.13,2.63)/data.o.cord).addScaledVector(forward(a),r(.04,.16))
    const v=forward(a,r(.17,.61)).addScaledVector(data.o.dir,r(.48,1.71))
    v.y=r(-.26,.076)
    this.smalls.push({p:start,v,t,w:r(.023,.055),c:r.pick(petals),kind:2,spin:r(-5.3,5.3),angle:a,life:r(1.18,1.85),g:r(1.77,3.8)})
   }
   return
  }
  const land=['top','alight','land','catch'].includes(key)
  const gift=['friends','secret','basket','pick','fig','give','tag','hug','fawn','dawn'].includes(key)
  const burst=['wind','lift','leap','swing'].includes(key)
  if((land||step)&&data.mat==='stone'&&this.set.light.u.wetCloth.value.z>.134)return
  const wet=this.set.light.u.weather.value>.56&&(land||step)
  const small=['basket','friends','pick','secret','fig'].includes(key)
  const n=small?7:gift?23:burst?24:wet?7:data.mat==='stone'?(step?1:3):step?4:land?11:0
  const r=this.r
  for(let i=0;i<n;i++){
   const axis=r(0,TAU)
   const kind=gift?0:burst||data.mat==='grass'&&i%2===1?2:wet?3:data.mat==='stone'||key==='grip'?3:1
   const c=kind===0?(r()<.79?gold:teal):kind===2?r.pick(petals):wet?spray:kind===3?warm:smoke
   const extent=gift?.19:burst?.69:land?.31:.11
   const pos=p.clone().addScaledVector(forward(axis),r(0,extent))
   pos.y+=r(.032,.077)
   const v=forward(axis,r(.19,gift?1.42:burst?2.54:wet?1.97:land?.91:.58))
   v.y=r(.18,burst?4.5:gift?2.6:wet?3.11:land?1.31:.69)
   const w=small?r(.014,.049):kind===1?r(.09,.17):kind===0?r(.04,.137):kind===2?r(.029,.069):r(.004,.012)
   if(this.smalls.length>=280)this.smalls.shift()
   this.smalls.push({p:pos,v,t,w,c,kind,spin:r(-6.3,6.3),angle:axis,life:r(.49,1.22)*(burst?1.32:gift?.95:wet?.53:.36),g:wet?13.4:kind===1?.83:gift?3.9:burst?4.26:7.6})
  }
 }
 contact(t){
  const f=this.specks,list=this.smalls,q=V()
  for(let i=list.length-1;i>=0;i--){
   const o=list[i],age=t-o.t,k=age/o.life
   if(k>1||age<0){list.splice(i,1);continue}
   q.copy(o.p).addScaledVector(o.v,age*(1.-.24*k))
   q.y-=o.g*age*age*.5
   if(o.kind===2&&this.face){
    const dist=q.distanceToSquared(this.face)
    if(dist<.142){
     // A leaflet in the bow wave parts to one side of the cheeks.
     const r=Math.sqrt(dist)
     const away=q.clone().sub(this.face).multiplyScalar(1/max(.001,r))
     q.addScaledVector(away,(.3767-r)*ramp(.377,.167,r))
    }
   }
   const spin=o.spin*age
   const w=o.w*(o.kind===1?.6+1.11*k:1.-.49*k)
   f.put(q,o.kind,w,o.kind===2?w*(.08+.43*abs(cos(spin*1.83))):w,o.angle+spin,o.c,ramp(1,.17,k)*(o.kind===1?.31:.96),1.+abs(o.spin))
  }
 }
 path(j,t){
  const m=j.m,p=j.hero,f=this.specks,w=j.current
  const focus=j.focus
  const bright=j.guiding>.22
  const explicit=ramp(0,.61,j.guiding),wind=j.windCall
  if(j.mode!=='play'||j.quietReunion||j.canopy.answer||j.part==='sunrise'||j.idx===0&&j.intro<2.83||j.animation&&['greet','give','release','pickUp'].includes(j.animation.item?.kind))return
  const visitor=j.canopy.hiding.scene
  const space=(visitor?1.-ramp(0,.179,visitor.time)*ramp(2.351,1.886,visitor.time)*ramp(7.43,4.73,visitor.distance):1)*(1.-j.firefly.hand)
  const distance=focus.distanceTo(p)
  const q=V(),from=positionFrom(p,.44),aim=focus.clone().sub(from)
  const yaw=direction(from,focus),perp=forward(yaw+PI/2)
  const awake=j.time-j.callTime
  if(this.callPalm&&awake<1.6){
   const part=ramp(.129,.477,awake)*ramp(1.53,.783,awake)
   if(part>.005){
    const hand=this.callPalm
    from.lerp(hand,part);aim.copy(j.facingSurya?j.land.court.eyes:visitor?positionFrom(visitor.p,.326):focus).sub(from)
    // A few points gather just above his palm before the leading
    // edge draws them away. Their first movement follows the wrist.
    for(let i=0;i<11;i++){
     const [a,b,c]=this.seed[23+i]
     const angle=a*TAU+awake*3.58,h=(awake*.87+c)%1
     q.copy(hand).addScaledVector(UP,.035+h*.188)
     q.x+=cos(angle)*(.084+b*.023);q.z+=sin(angle)*(.094-.033*b)
     q.addScaledVector(aim,h*h*h*.457/max(1,distance))
     const size=.021+.023*b+.019*bell(h)
     const clear=this.face?ramp(.234,.47,this.face.distanceTo(q)):1
     f.put(q,0,size,size,0,i%3?sun:teal,clear*part*bell(h)*.559)
    }
   }
  }
  if(space<.003||j.trial?.live||j.listening&&!j.lesson.far&&!j.lesson.sent)return
  const friend=j.canopy.hiding.around&&j.canopy.hiding.spots.find(h=>h.awake&&h.distance<9)
  const face=friend?positionFrom(friend.p,.264+.327*friend.reveal):null
  if(!m.riding&&distance>1.17&&j.time-j.prayerAt>2.73&&!j.facingSurya){
   const count=bright?48:j.night>.7?21:8
   const factor=clamp(distance/5.49,.21,1)
   const opacity=(.231+.38*j.night+.514*explicit)*factor
   const end=min(1.,16./distance)
   for(let i=0;i<count;i++){
    const [a,b,c,d]=this.seed[i+3]
    const v=(t*(.33+.14*b)+a)%1,k=v*end,phase=c*TAU
    const gust=sin((k*5.-t*2.7)+phase*.29)*(.26+.32*wind)+.21*(b-.5)
    q.copy(from).addScaledVector(aim,k).addScaledVector(perp,gust)
    const h=(.46+.33*sin(phase+t*2.61)+.52*(w.kind==='land'))*bell(v)
    q.y+=h+.36*(c-.5)
    const size=(.051+.087*d+.059*wind)*(.62+.48*bell(v))
    const show=space*(face?ramp(.338,.819,face.distanceTo(q)):1)
    f.put(q,0,size,size,0,j.night>.58?gold:sun,show*bell(v)*opacity*(.56+.44*sin(phase+t*4.74)))
    if(bright&&i%3===0)f.put(q,2,.075,.026*cos(t*4.3+phase),t*2+phase,amber,show*bell(v)*explicit*.82)
   }
  }
  if(distance<18&&!m.riding&&!j.via&&w.kind!=='tag'){
   const k=ramp(18,9,distance)*ramp(1.02,2.38,distance)
   const twinkle=(.82+.18*sin(5.2*t))*space
   if(w.kind==='fruit'||w.kind==='fig')f.put(focus,0,.42,.42,0,gold,k*twinkle*(.166+.14*explicit))
   for(let i=0;i<(bright?12:6);i++){
    const [a,b,c,d]=this.seed[i+42],u=a*TAU+t*(.63+c*.54)
    const size=.052+.065*d+.034*explicit
    q.copy(focus).addScaledVector(forward(u),.28+b*.63)
    q.y+=-.48+.97*b+.23*sin(2.61*t+4.64*a)
    f.put(q,0,size,size,0,d<.32?teal:gold,k*twinkle*(.19+.44*c+.318*explicit))
   }
  }
 }
 wind(j,t){
  const f=this.specks,probe=V(),p=j.hero
  for(const o of this.set.land.streams){
   const active=j.m.attach?.o===o||j.current.wind===o
   if(!active&&p.distanceToSquared(o.p)>17**2)continue
   const n=active?104:44
   const dir=o.end.clone().sub(o.p),angle=direction(o.p,o.end)
   const normal=forward(angle-PI/2)
   for(let i=0;i<n;i++){
    const [a,b,c,d]=this.seed[i]
    const k=(t*(.29+.12*b)+a)%1
    const whirl=i%3*TAU/3+(k*TAU*1.76)+sin(t*.72)*.67
    if(i>n*.54&&active){
     const u=k*PI
     probe.copy(o.p).addScaledVector(dir,k)
     probe.y+=.32+sin(u)*(o.loft+.29)+d*.74
     probe.addScaledVector(normal,(.59+c)*sin(whirl))
    }else{
     probe.copy(o.p).addScaledVector(forward(whirl),.48+c*.54+k*.94)
     probe.y+=k*(o.chimney?8.51:4.71)+.09
    }
    const size=.063+d*.061,bright=bell(k)*(active?.89:.46)
    if(i%3)f.put(probe,2,size,size*(.21+.11*sin(t*8.+a*TAU)),whirl-t*2.3,d<.28?teal:amber,bright)
    else f.put(probe,0,.113,.113,0,d<.46?teal:sun,bright*.65)
   }
  }
 }
 wake(j,t){
  const m=j.m,f=this.specks,start=m.attach.start,age=m.age
  const p=V(),first=ramp(.12,.45,age),last=ramp(7.7,6.18,age)
  const speed=ramp(2.84,5.63,age),expand=ramp(.16,1.3,age)
  const quiet=1-.31*ramp(1.61,2.52,age)*ramp(3.91,3.16,age)
  const rise=.67+.36*expand
  // Two loose streams pulled off the crown by the spring of his heels.
  // Each flower follows behind by a fixed amount of time, uncoiling into
  // gold flecks as the sun fills the frame.
  for(let i=0;i<240;i++){
   const [a,b,c,d]=this.seed[i],k=(t*(.53+b*.48)+a)%1
   const ageBehind=k*mix(1.68,.56,speed)
   const unwind=sin(k*PI)
   const spin=i%2*PI+age*3.67-k*4.86+b*.87
   const size=(.26+.087*c+.76*unwind+.23*k)*rise*(1+.61*speed)
   const leaf=i%5<2
   const r=(size+.76*(d-.44))*first
   flightPoint(p,start,age-ageBehind)
   p.y+=.21+.53*expand+r*sin(spin)+.44*(c-.57)-.31*k
   p.z+=r*cos(spin)+.54*(b-.52)
   const alpha=first*last*quiet*unwind*(.62+.37*b)
   const scale=(.028+.047*c)*(1.-.52*k)*(.89+.41*speed)
   if(leaf){
    f.put(p,2,scale,scale*(.29+.17*cos(t*6.37+TAU*b)),spin+t*(2.88+1.76*c),i%4?amber:petals[1],alpha*(1.-.69*speed))
   }else{
    const w=scale*2.7
    f.put(p,0,w,w,spin,i%6===0?teal:sun,alpha)
   }
  }
 }
 falls(j,t){
  const f=this.specks,eye=this.set.film.camera.position
  const q=V()
  for(const wall of this.set.waterfalls){
   const {p,front,across,impacts}=wall
   const d=eye.distanceTo(p)
   if(!impacts||d>93||eye.y>p.y+23)continue
   const fade=ramp(93,56,d)
   // Billows roll up off the surface. The smaller drops have a much
   // shorter ballistic path, with the brightest point near its crest.
   for(let i=0;i<116;i++){
    const [a,b,c,d]=this.seed[i],k=(t*(.077+.137*b)+a)%1
    const site=impacts[(i*47)%impacts.length]
    q.copy(site.base).lerp(site.top,j.water)
    q.addScaledVector(across,(c-.5)*site.extent+(.45+2.28*k)*sin(k*PI+c*23.))
    q.addScaledVector(front,.72*d+k*(2.63+3.44*c))
    q.y+=.16+k*(1.17+7.61*b)
    const w=1.03+1.57*d+2.13*k
    f.put(q,1,w,w*.81,k*1.86+c*TAU,spray,fade*(.143+.16*c)*bell(k)*(1-.43*k),1.31+b*2.)
   }
   for(let i=116;i<400;i++){
    const [a,b,c,d]=this.seed[i]
    const site=impacts[(i*11)%impacts.length]
    const lift=2.3+6.46*b,span=2*lift/9.81
    const k=(t/span+a)%1,age=k*span
    q.copy(site.base).lerp(site.top,j.water)
    q.addScaledVector(across,age*(c-.5)*5.82+site.extent*(d-.5))
    q.addScaledVector(front,age*(.57+3.24*d))
    q.y+=age*(lift-4.905*age)
    const w=.009+.031*c
    f.put(q,3,w,w*(1.+abs(1.-2.*k)*1.59),atan2((c-.5)*4.34,lift*(1.-2.*k)),spray,fade*bell(k)*.71)
   }
  }
 }
 update(j,dt,t,title){
  if(this.face)this.set.light.u.firelightFace.value.copy(this.face)
  this.drift.step(j,dt,t)
  this.leaves.step(j,dt,t)
  this.rain.visible=j.rain>.01
  this.contact(t)
  if(!title)this.path(j,t)
  if(j.mode==='leap'||j.mode==='end')this.wake(j,t)
  this.wind(j,t)
  this.falls(j,t)
  this.charms.update(j,t,title)
  const twilight=title?0:this.set.light.u.night.value
  this.visitor.step(this,j,t,twilight)
  if(j.mode==='play')this.lamps.step(this,j,t,twilight)
  this.specks.done()
 }
 draw(gl,camera,surface){
  for(const {mist,mesh} of this.curtains)mist.visible=mesh.visible
  const clear=gl.autoClear
  gl.setRenderTarget(surface);gl.autoClear=false
  try{gl.render(this.veil,camera)}finally{gl.autoClear=clear}
 }
}
const positionFrom=(p,h)=>offset(p,0,h,0)
