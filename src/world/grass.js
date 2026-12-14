import * as T from 'three'
import {Form} from '../form.js'
import {PI,sin,cos,min,max,abs,hypot,pow,rand,ramp,forward,scaled} from '../math.js'
import {common,surfaceVaryings} from '../film/light.js'
import {pressure,driftSpeed,airCurve,ringSpeed} from '../play/wind-art.js'
import {grassView} from './grass-view.js'
import {side} from './set.js'

// The heel and toe of each step leave a short-lived impression. Keep the
// samples in world space so an orbit or a sudden stop never moves the trail.
export function grassPress(pads,land=null){
 const fresh=()=>new T.Vector4(0,-1e3,0,0)
 const trail=Array.from({length:24},fresh),visitors=Array.from({length:6},fresh)
 const heelBox=new T.Vector4(1e4,1e4,-1e4,-1e4)
 const pulse=fresh(),heading=fresh(),ring=fresh(),airTime=fresh(),stopAir=new T.Vector2()
 let stamp=-1,previous=null,head=0,ringAt=-1e3
 function step(j){
  const t=j.time
  if(j.m!==previous||t<stamp||t>stamp+.71){
   for(const p of trail)p.w=0
   previous=j.m;head=0;stamp=t;ringAt=-1e3
  }
  const elapsed=max(0,t-stamp)
  stamp=t
  if(elapsed>0){
   for(const p of trail)p.w=max(0,p.w-elapsed*.787)
   if(j.m.ground)for(const k of [1,2,4,5]){
    const p=pads[k]
    if(abs(p.y-j.hero.y)>.25||abs(p.x-j.hero.x)>1.07||abs(p.z-j.hero.z)>1.07)continue
    if(land&&abs(land.soil(p.x,p.z)-p.y)>.059)continue
    let at=trail.find(q=>q.w>0&&(q.x-p.x)**2+(q.z-p.z)**2<.0064&&abs(q.y-p.y)<.06)
    if(!at){at=trail[head];head=(head+1)%trail.length}
    at.set(p.x,p.y,p.z,.984)
   }
  }
  // Each heel sample affects at most sqrt(.026) metres in XZ.
  // Empty bounds also skip the loop on the first frame after a reset.
  heelBox.set(1e4,1e4,-1e4,-1e4)
  for(const p of trail)if(p.w>0){
   heelBox.x=min(heelBox.x,p.x-.17);heelBox.y=min(heelBox.y,p.z-.17)
   heelBox.z=max(heelBox.z,p.x+.17);heelBox.w=max(heelBox.w,p.z+.17)
  }
  let live=0
  function visit(o,r){if(o?.p&&live<visitors.length)visitors[live++].set(o.p.x,o.p.y,o.p.z,r)}
  visit(j.trial,.514);visit(j.companion,.356);visit(j.baby,.218)
  if(j.race||j.part==='return')for(const v of j.troop)visit(v,.283)
  while(live<visitors.length)visitors[live++].w=0
  const wave=j.arts?.wave,shock=j.trial?.ring
  pulse.w=0
  if(wave&&t>=wave.start&&t-wave.start<.464){
   const age=t-wave.start
   pulse.set(wave.p.x,wave.p.y,wave.p.z,pressure(wave,age))
   airTime.set(age,wave.travel,wave.reach,driftSpeed(wave))
   heading.set(sin(wave.angle),cos(wave.angle),wave.grade||0,ramp(.464,.308,age)*(wave.charged?1.64:1.04))
  }
  // After a successful counter, let reeds inside the last ring rise
  // back naturally. The closed edge can no longer reach new ground.
  if(shock?.age>.22){
   ring.set(shock.p.x,shock.p.y,shock.p.z,shock.radius)
   ringAt=t
  }
  if(t-ringAt>.4||!j.trial)ring.w=0
  stopAir.set(max(0,t-ringAt),wave?.gap??9)
 }
 const values={heelTrail:trail,heelBox,visitors,pulse,heading,ring,airTime,stopAir}
 return {values,step}
}
// The terrain is triangulated on a 48 by 48 grid per 32 metre tile,
// with a finer ford. Reuse those heights. A bilinear lookup above a
// sharp shoulder can leave grass roots suspended between the two faces.
export function meadowHeights(land){
 const w=864,h=280,values=new Float32Array(w*h)
 for(let j=0;j<=276;j++){
  const z=j/1.5-116
  for(let i=0;i<=696;i++)values[j*w+i]=land.soil(i/1.5-72,z)
 }
 for(let j=0;j<=144;j++)for(let i=0;i<=144;i++)
  values[j*w+i+704]=land.soil(i/4.5+64,j/4.5-32)
 const t=new T.DataTexture(values,w,h,T.RedFormat,T.FloatType)
 t.needsUpdate=true
 return t
}
const bladeVert=`
 uniform sampler2D hills,bedHeight;
 ${surfaceVaryings}
 attribute vec4 seed;
 attribute vec4 accent;
 uniform vec4 pads[6],heelTrail[24],visitors[6],pulse,heading,ring,airTime;
 uniform vec4 heelBox;
 uniform vec2 stopAir;
`+common+`
 float support(vec2 xz){
  bool ford=xz.x>=64.&&xz.x<96.&&xz.y>=-32.&&xz.y<0.;
  vec2 grid=ford?(xz-vec2(64.,-32.))*4.5+vec2(704.,0.):(xz+vec2(72.,116.))*1.5;
  ivec2 cell=ivec2(floor(grid));
  vec2 uv=fract(grid);
  ivec2 selectSide=uv.x>uv.y?ivec2(1,0):ivec2(0,1);
  float a=texelFetch(bedHeight,cell,0).r;
  float b=texelFetch(bedHeight,cell+ivec2(1,1),0).r;
  float c=texelFetch(bedHeight,cell+selectSide,0).r;
  return a*(1.-max(uv.x,uv.y))+b*min(uv.x,uv.y)+c*abs(uv.x-uv.y);
 }
 vec2 spread(vec2 d,float power){
  return d*inversesqrt(max(.0021,dot(d,d)))*power;
 }
 vec2 push(vec3 p,vec4 centre){
  vec3 d=p-centre.xyz;
  float r=dot(d.xz,d.xz);
  if(centre.w<=.0||abs(d.y)>.41||r>centre.w*centre.w)return vec2(0.);
  return spread(d.xz,(1.-smoothstep(.0,centre.w*centre.w,r))*(1.-smoothstep(.172,.41,abs(d.y))));
 }
 vec2 airFront(vec3 p,vec4 center,bool fan){
  if(center.w<=.0)return vec2(0.);
  vec3 d=p-center.xyz;
  float h=fan?dot(heading.xy,d.xz):0.;
  float norm=max(.018,length(d.xz));
  float delta=norm-center.w;
  if(abs(d.y-heading.z*max(.0,h))>1.61||delta>.71||(!fan&&delta< -2.63))return vec2(0.);
  if(fan&&norm>stopAir.y)return vec2(0.);
  float lag=stopAir.x-delta/${ringSpeed};
  float intensity=1.-smoothstep(.258,.391,stopAir.x);
  if(fan){
   float beyond=norm-airTime.z;
   float left=clamp(-beyond/max(.001,airTime.z-.384),0.,1.);
   float arrival=airTime.y*(1.-pow(left,${1/airCurve}))+max(.0,beyond)/airTime.w;
   lag=airTime.x-arrival;
   intensity=heading.w*smoothstep(.22,.87,h/norm);
  }
  // The stalk bows, then crosses its rest position once on its way
  // back. The root is fixed even when a last ring vanishes mid-pulse.
  lag=max(.0,lag-.039);
  float tail=exp2(-9.68*lag)*(.857*cos(15.91*lag)+.143);
  return d.xz/norm*tail*intensity*(1.-smoothstep(-.026,.71,delta));
 }
 vec3 touch(vec3 p){
  vec3 offset=p-hero;
  float dist2=dot(offset,offset);
  vec2 lean=vec2(0.);
  float load=0.;
  if(dist2<2.1){
   lean=push(p,vec4(hero,.291))*.434;
   for(int i=0;i<6;i++){
    vec3 reach=p-pads[i].xyz;
    float bend=(1.-smoothstep(.0024,.0317,dot(reach.xz,reach.xz)))*(1.-smoothstep(.052,.185,abs(reach.y)));
    lean+=spread(reach.xz,bend*.796);
    load=max(load,.844*bend);
   }
  }
  if(dist2<36. && all(greaterThanEqual(p.xz,heelBox.xy)) && all(lessThanEqual(p.xz,heelBox.zw))){
   for(int i=0;i<24;i++){
    if(heelTrail[i].w<=0.)continue;
    vec3 d=p-heelTrail[i].xyz;
    if(abs(d.y)>.205||dot(d.xz,d.xz)>.026)continue;
    float foot=(1.-smoothstep(.0027,.0257,dot(d.xz,d.xz)))*(1.-smoothstep(.062,.204,abs(d.y)));
    float charge=heelTrail[i].w;
    load=max(load,foot*smoothstep(.12,1.,charge));
    lean+=spread(d.xz,foot*.32*charge);
   }
  }
  for(int i=0;i<6;i++){
   vec2 drag=push(p,visitors[i]);
   lean+=drag;
   load=max(load,.72*dot(drag,drag));
  }
  lean+=airFront(p,pulse,true)+airFront(p,ring,false);
  return vec3(lean,load);
 }
 void main(){
  // Seed the field from integer coordinates *before* converting to metres.
  // View changes replace a fringe, but never reshuffle the standing grass.
  gl_Position=vec4(0.,2.,0.,1.);
  vec2 cell=seed.xy+floor(cameraPosition.xz/seed.w);
  vec2 q=cell*seed.w;
  vec3 variation=field(cell*vec2(17.,31.));
  q+=(variation.rg-.5)*seed.w*1.084;
  vec2 from=cameraPosition.xz-q;
  float radius=length(from);
  float nearWeight=1.-smoothstep(4.52,6.51,radius);
  float midWeight=1.-smoothstep(10.47,14.31,radius);
  float fade=seed.w<.15?nearWeight:seed.w<.29?(1.-nearWeight)*midWeight:(1.-midWeight)*(1.-smoothstep(21.,29.,radius));
  if(fade<.018)return;
  vec4 soil=texture2D(hills,(q+vec2(72.25,116.25))/vec2(464.,184.));
  float height=soil.x;
  vec3 centre=vec3(q.x,height,q.y);
  vec3 view=(viewMatrix*vec4(centre,1.)).xyz;
  if(abs(view.x)*projectionMatrix[0][0]+view.z>1.43||abs(view.y)*projectionMatrix[1][1]+view.z>1.91)return;
  float softness=smoothstep(.88,1.52,soil.y+variation.b*.385-.213);
  float growth=softness*soil.a;
  if(growth<.042||abs(cameraPosition.y-height)>22.)return;

  vec3 fleck=field(q*7.73);
  float phase=fleck.z*6.283+variation.b*.96;
  float c=cos(phase),s=sin(phase);
  mat2 rotate=mat2(c,s,-s,c);
  float life=satur(growth*(.84+.37*variation.r)+.131*(fleck.x-.45));
  float t=uv.y;
  float slender=mix(.47,1.,smoothstep(.09,.71,life));
  float stand=field(q*.94).y;
  float strength=sqrt(fade)*(.46+.667*life)*(.58+.73*soil.z)*(.706+.505*variation.g)*(.684+.551*stand);
  float heightScale=strength*smoothstep(.0,.214,growth);
  heightScale*=.81+.318*fract(variation.g*7.487+accent.z*7.39);
  float run=sin(dot(q,vec2(.71,.48))-seconds*2.08);
  float breezeBeat=sin(phase+seconds*4.9+3.*run);
  float gust=sin(dot(q,vec2(.98,.77))-seconds*3.74)+.52*breezeBeat;
  vec2 wind=vec2(.173,.084)*gust*min(breeze,2.1);
  vec3 stroke=vec3(0.);
  vec2 offset=rotate*position.xz;
  if(seed.w<.29){
   vec3 crown=centre+vec3(offset.x,0.,offset.y);
   if(radius<6.65)crown.y=support(crown.xz);
   stroke=touch(crown);
   float easeAway=(1.-smoothstep(.096,.542,radius))*(1.-smoothstep(.231,.586,abs(cameraPosition.y-height)));
   stroke.xy+=spread(q-cameraPosition.xz,easeAway);
   stroke.z=max(stroke.z,easeAway);
  }
  vec2 blade=rotate*accent.xy;
  vec2 edge=vec2(-blade.y,blade.x);
  float weight=stroke.z;
  vec2 rest=blade*(accent.z*t+.063);
  vec2 press=stroke.xy*(.61+.56*t)+blade*weight*.53;
  vec2 lean=rest+wind*t+press;
  // Bend in an arc with a fixed base. Foot pressure rolls the tip
  // sideways through its available length, then it springs back up.
  float tilt=inversesqrt(1.+dot(lean,lean))*(1.-.847*weight);
  float lengthY=position.y*heightScale;
  float span=sqrt(max(.0,1.-tilt*tilt));
  vec2 xz=q+offset*slender*sqrt(fade)+spread(lean,lengthY*span);
  float h=mix(height-.022,support(xz)-.008*(1.-t),nearWeight)+lengthY*tilt;
  vP=vec3(xz.x,h,xz.y);vLocal=position;vUv=uv;vA=accent;vLine=vec3(0.);
  vec2 across=edge*(uv.x-.5)*.81;
  vec2 face=blade*.648+across+lean*.327;
  vN=normalize(vec3(face.x,.814+.26*t+.276*weight,face.y));
  vec3 shade=vec3(.067,.141,.032),green=vec3(.309,.416,.072);
  vec3 meadow=mix(shade,green,satur(soil.z*.713+.221*variation.y+.212*fleck.z));
  float sunburn=smoothstep(.611,.928,.38*variation.r+.46*fleck.g+.297*(1.-life));
  meadow=mix(meadow,vec3(.421,.328,.085),sunburn*.712);
  vC=meadow*(.473+.723*t)*(.887+.259*variation.g)*color*(1.-.15*weight);
  gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);
 }`

const bladeSurface=`
 float fold=satur(abs(2.*uv.x-1.));
 float rib=1.-smoothstep(.012,.176,fold);
 float tip=smoothstep(.71,.99,uv.y);
 float detail=1.-smoothstep(1.7,5.6,d);
 float frost=field(p.xz*53.).x;
 N=normalize(vN);
 base*=.884+.107*frost+.093*tip+detail*(.247*rib-.213*fold*fold);
 base*=mix(vec3(1.),vec3(.563,.756,.688),weather);
 translucency=.58+.241*tip;wrap=.32;velvet=.151;
 gloss=.024+.129*weather+.094*tip*smoothstep(.69,.973,frost);
 shine=28.+67.*weather;ao=.742+.258*satur(uv.y);
`
function turf(set,layer,hills,values,gate){
 const {step,range,minDist,stems,rows,key}=layer
 const r=rand(11071+stems),f=new Form()
 const wide=step/.115
 for(let i=0;i<stems;i++){
  const axis=forward(i*2.3999+r(-.217,.217)),lateral=side(axis)
  const base=axis.clone().multiplyScalar(r(.004,.042)*wide)
  const lean=r(.15,1.015)+(i%3===0?.47:0.)
  const arc=r(-.041,.039)
  const height=r(.15,.295)*(i<2?.713:1.),width=r(.008,.018)*min(1.62,pow(wide,.51))
  const tone=r.pick([0xfff9d1,0xebffd4,0xfff1b3,0xf5ffe2,0xfffffd])
  const glow=r(.816,1.127)
  f.grid(1,rows,(u,t)=>{
   const w=width*(.046+pow(1.-t,.693)*(.671+.512*sin(PI*t)))
   const p=base.clone().addScaledVector(lateral,w*(u-.5)+arc*t*t)
   p.y=height*t
   return {p,c:scaled(tone,glow),a:[axis.x,axis.z,lean,0]}
  })
 }
 const mat=set.mat(key,{double:true,cavity:false,values:{hills,...values},surface:bladeSurface,options:{vertexShader:bladeVert}})
 const g=f.geometry(),geometry=new T.InstancedBufferGeometry()
 geometry.index=g.index
 for(const [name,attr] of Object.entries(g.attributes))geometry.setAttribute(name,attr)
 const d=Math.ceil(range/step)+1,seed=[]
 for(let i=-d;i<=d;i++)for(let j=-d;j<=d;j++){
  const distance=hypot(i,j)*step
  if(distance>range+2.6*step||distance<minDist-2.6*step)continue
  seed.push(i,j,0,step)
 }
 gate.add(geometry,seed)
 const m=new T.Mesh(geometry,mat);m.name=mat.name;m.frustumCulled=false;set.scene.add(m)
 return m
}
const layers=[
 {key:'grassNear',step:.115,range:6.51,minDist:0,stems:7,rows:4},
 {key:'grassMid',step:.218,range:14.31,minDist:4.52,stems:6,rows:2},
 {key:'grassFar',step:.386,range:29,minDist:10.47,stems:5,rows:2}
]
export function meadowGrass(set,hills){
 const {values,step}=grassPress(set.light.u.pads.value,set.land)
 values.bedHeight=meadowHeights(set.land)
 set.meadowStep=step
 const gate=grassView(hills)
 set.film.grassView=gate
 return layers.map(layer=>turf(set,layer,hills,values,gate))
}
