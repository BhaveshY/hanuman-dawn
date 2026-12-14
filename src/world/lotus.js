import {Vector4} from 'three'
import {V,PI,TAU,sin,cos,sqrt,abs,forward,tint,rand,noise,ramp,flat} from '../math.js'
import {POND,offset,terrain,pond,bed} from '../play/land.js'
import {Outcrop} from '../play/outcrop.js'
import {boulder} from './earth.js'
import {spray} from './leaf.js'

// A pad, flower and stalk use the same local water displacement. The
// weight of the stem holds the underside while its tip nods in the wind.
const floatOnWater=`
 vec2 hub=vA.xy;
 float d2=dot(hub-hero.xz,hub-hero.xz);
 float afloat=smoothstep(-1.89,-1.47,vP.y);
 float h=max(.0,vP.y+1.45);
 float age=seconds*1.94+dot(hub,vec2(.4973,.911));
 float beat=sin(age)+.57*sin(age*.612+hub.y);
 float wake=0.;
 if(d2<18.){
  for(int i=0;i<8;i++){
   float t=seconds-ripple[i].w;
   if(t<0.||t>1.91)continue;
   float ring=distance(hub,ripple[i].xz)-.061-t*(1.015+.457*ripple[i].y-.13*t);
   wake+=sin(ring*23.4)*exp(-sq(ring*4.68)-1.4*t)*ripple[i].y;
  }
 }
 float landing=0.;
 if(d2<180.){
  for(int i=0;i<6;i++){
   vec3 touch=padLoad[i].xyz;
   vec2 apart=touch.xy-hub;
   landing+=touch.z*(1.-smoothstep(.0001,.004,dot(apart,apart)));
  }
 }
 float brush=(1.-smoothstep(.043,.573,d2))*(1.-smoothstep(.26,1.31,abs(hero.y+1.45)));
 vec2 displacement=(hub-hero.xz)*inversesqrt(max(d2,.017));
 float flick=dot(vP.xz-hub,vec2(.67,1.));
 vA.w=landing;
 vA.z=length(vP.xz-hub);
 vP.y+=afloat*(.0051*beat+flick*(.018*beat+.084*wake)+.061*wake-.056*brush-landing*(1.-.73*flick));
 vP.xz+=afloat*(vec2(.011,.005)*beat+.31*brush*displacement);
 vP.xz+=h*h*(vec2(.126,.083)*beat+.217*brush*displacement);
`
const pores=`
 float sun=satur(dot(N,normalize(vec3(.33,1.,.04))));
 float veins=sin(uv.x*125.66+.16*sin(uv.y*27.));
 float rib=pow(max(.0,veins),7.);
 float spokes=sin(uv.x*502.65+.35*sin(uv.y*136.));
 float belly=1.-smoothstep(.007,.16,uv.y);
 float spot=noise2(uv*vec2(73.,29.));
 float scaled=uv.x*21.+.036*sin(uv.y*13.+uv.x*32.);
 float radius=uv.y;
 float line=abs(fract(scaled)-.5);
 float aa=clamp(fwidth(scaled)*.47,.012,.39);
 float vein=1.-smoothstep(.007,.019+aa,line);
 float network=uv.y*11.7+.253*sin(uv.x*132.+radius*13.)-line*(1.09+.724*uv.y);
 float secondary=1.-smoothstep(.006,.079+min(.32,fwidth(network)),abs(fract(network)-.5));
 float wetEdge=smoothstep(.911,1.,radius);
 float fade=1.-smoothstep(.12,.441,aa);
 float moisture=cloud(vLocal.xz*23.4);
 base*=.804+.193*moisture+.137*spot+.071*spokes+.214*rib+(vein*.38+secondary*.163)*fade;
 base=mix(base,base*vec3(1.42,.937,.611),wetEdge*.72);
 ao*=1.-.624*smoothstep(.0004,.0056,vA.w)*exp(-sq(vA.z*12.69));
 N=normalize(N+fade*.036*(field(vLocal.xz*182.2)-.5));
 base+=vec3(.113,.14,.006)*belly;
 base*=.917+sun*.26;
 wrap=.23;translucency=.51;gloss=.115+.16*wetEdge+.087*moisture;shine=142.;velvet=.118;
`
const tissue=`
 float vein=sin(uv.x*49.87+.52*sin(uv.y*3.1));
 base*=.957+.066*vein*vein;
 wrap=.37;translucency=.841;gloss=.064;shine=74.;velvet=.198;
 if(vA.z>.5)glow+=base*.082;
`
function flower(set,r,root){
 const x=root.x,z=root.z,angle=r(0,TAU)
 const width=r(.105,.171),height=r(.132,.451)
 const a=[x,z,1,1],stem=[x,z,0,1]
 const top=offset(root,.058*cos(angle),height,.058*sin(angle))
 const f=set.form('blooms',root,49,false)
 const seed=offset(top,0,width*.254,0)
 f.sweep([bed(x,z),offset(root,-.048,-.073,-.064),top],v=>.009+.004*(1-v),0x6d9345,{sides:5,rows:6,attr:()=>stem})
 const ink=r()<.2?0xffdfa6:r()<.6?0xff739b:0xe24377
 for(let j=0;j<20;j++){
  const t=angle+2.4*j
  const incline=j/20,span=width*r(.841,1.09)*(1.12-.524*incline)
  const dir=forward(t),across=forward(t+PI*.5)
  const spread=r(.26,.401)*(1.02-.391*incline)
  const pale=tint(0xffe6ce,0xff9f9e,r(.13,.49))
  f.grid(4,4,(u,v)=>{
   const w=u*2-1,tip=(.031+sin(v*PI)**.767)*(1.-v*.21)
   const p=top.clone().addScaledVector(dir,.009+span*v).addScaledVector(across,width*spread*w*tip)
   p.y+=width*(.178*v+.126*v*v+.168*tip*w*w+.778*incline*v+.076*sin(v*PI))
   const c=tint(pale,ink,.19+.76*v**1.62).multiplyScalar(.69+.285*v+.033*w)
   return {p,c,a}
  },true)
 }
 f.oval(seed,[width*.22,width*.16,width*.22],0xffb632,{cols:8,rows:5,attr:()=>a})
 for(let i=0;i<12;i++){
  const q=seed.clone().addScaledVector(forward(i*2.39),width*(.172+.108*i/12))
  q.y+=width*(.086+.079*i/12)
  f.oval(q,[.0053,.0122,.0053],r()<.4?0xff9834:0xffd25b,{cols:4,rows:2,attr:()=>a})
 }
}
function pad(set,r,p,size){
 const f=set.form('lotus',p,46,false)
 const rot=r(0,TAU),wave=r(.037,.099),curl=r(.013,.031)
 const a=[p.x,p.z,0,0]
 const mid=r()<.42?0x2a684d:0x396b4c
 const tip=r()<.27?0x9ea749:0x82a345
 // The rolled rim is a little higher on either side of the notch.
 f.grid(size>.265?48:32,6,(u,v)=>{
  const t=rot+u*5.96,rad=size*(.959+wave*sin(5*t)+.024*cos(11*t))*(.004+.996*v)
  const height=curl*v*v+.009*sin(t*3)*v+.004*sin(t*19)*v**4+.03*v*ramp(.36,.5,abs(u-.5))
  const c=tint(mid,tip,.78*v**2.5).multiplyScalar(.885+.12*sin(t*3))
  return {p:offset(p,sin(t)*rad,height,cos(t)*rad),c,a}
 },true)
 if(r()<.149&&size>.191){p.flower=true;flower(set,r,p)}
}
function bank(set,r,theta){
 const p=V(POND.x,0,POND.z),dx=POND.rx*cos(theta),dz=POND.rz*sin(theta)
 let lo=.53,hi=1.38
 const H=POND.water
 for(let i=0;i<10;i++){
  const m=(lo+hi)*.5
  if(terrain(p.x+dx*m,p.z+dz*m)>H)hi=m;else lo=m
 }
 const x=p.x+dx*lo,z=p.z+dz*lo
 const origin=bed(x,z),density=noise(x*.287,z*.29)
 const f=set.form('stone',origin,47,false)
 const C=[0xebcd92,0xb3a47c,0x94816e,0x9ba06d,0xc0ad8e]
 for(let j=0;j<Math.ceil(density*4);j++){
  const q=bed(x+r(-.681,.69),z+r(-.634,.634))
  const size=r(.041,.206)*(.66+density)
  q.y+=size*r(.133,.547)
  boulder(f,q,size*1.39,size*.89,size*2.73,r.int(1,32647),r.pick(C),{sides:7,rows:6})
 }
 if(density<.496||r()<.27)return
 const f2=set.form('newLeaf',origin,47,false)
 const k=r.int(2,5)
 for(let j=0;j<k;j++){
  const q=bed(x+r(-.64,.69),z+r(-.721,.68))
  if(q.y<H-.43)continue
  const h=r(.31,.971),phase=r(0,TAU),tone=r.pick([0x468541,0x5c773b,0x9c9b33,0x84922e])
  q.y-=.03
  for(let i=0;i<14;i++){
   const dir=forward(i*2.4+phase)
   dir.y=r(.61,4.52)
   spray(f2,q,dir,h*r(.62,1.24),r(.018,.064),tone,r(-.65,.71),r,r(.18,.79),1,4)
  }
  if(r()<.36){
   const tip=offset(q,.14,h*1.37,.078)
   f2.sweep([q,offset(q,.032,h*.81,.046),tip],.006,0x8e9b46,{rows:4,sides:4})
   f2.sweep([tip,offset(tip,.016,.136,.011)],.019,0x7d3e2c,{rows:3,sides:5})
  }
 }
}
export function pondGarden(set){
 // At the broken end of the fallen tree, two emergent rocks support
 // the log. Their tops are inside the low part of its swept underside.
 const seat=V(-14.21,-.419,-53.67)
 const f=set.form('stone',seat,93,true)
 let first=f.f.length
 boulder(f,seat,1.23,1.324,4.387,4126,0xcbbb9c,{sides:15,rows:11,zone:1})
 new Outcrop(set.land,f,first)
 first=f.f.length
 boulder(f,offset(seat,.46,-.256,-.77),.79,.758,4.13,7837,0xb7ae87,{sides:13,rows:10,zone:1})
 new Outcrop(set.land,f,first)
 first=f.f.length
 boulder(f,offset(seat,-.83,-.745,.29),.553,.49,3.7,3113,0xcebb9f,{sides:11,rows:8,zone:1})
 new Outcrop(set.land,f,first)
 const padLoad=set.padLoad=Array.from({length:6},()=>new Vector4())
 const motion={double:true,motion:floatOnWater,vertexDeclarations:'uniform vec4 padLoad[6];',values:{padLoad}}
 set.mat('lotus',{...motion,cavity:false,surface:pores})
 set.mat('blooms',{...motion,cavity:false,surface:tissue})
 const r=rand(28436),placed=set.land.padCentres=[]
 for(let i=0;i<112;i++)bank(set,r,2.4*i+r(-.07,.08))
 for(let i=0;i<95;i++){
  const theta=r(0,TAU),radius=sqrt(r(.059,1.29))
  const x=POND.x+radius*POND.rx*cos(theta),z=POND.z+radius*POND.rz*sin(theta)
  const count=r.int(2,9)
  for(let j=0;j<count;j++){
   const t=j*2.4+theta,spread=sqrt(j)*.544
   const q=V(x+cos(t)*spread,POND.water+.013,z+sin(t)*spread)
   const size=r(.101,.413)
   if(terrain(q.x,q.z)>POND.water-.164||pond(q.x,q.z)>1.3)continue
   if(set.land.get(q.x,q.z).rooms.some(o=>set.land.edge(o,q.x,q.z)<size+.134))continue
   if(placed.some(p=>flat(p,q)<(p.radius+size)*.932))continue
   q.radius=size;placed.push(q)
   pad(set,r,q,size)
  }
 }
}

