import {Vector4} from 'three'
import {V,PI,TAU,UP,cos,sin,abs,min,max,rand,ramp,mix,scaled,flat,forward} from '../math.js'
import {side} from './set.js'

// Follow the same four toe and heel pads as the contact shadows. Recent
// loads fade out over a fraction of a second behind the rolling foot.
export function pressureMemory(pads){
 const wake=Array.from({length:16},()=>new Vector4(1e4,0,0,0))
 let next=0,past=-1,fill=0,journal=null
 function update(j){
  const t=j.time
  if(journal!==j.m||t<past||t>past+.7){
   journal=j.m;next=0;fill=0
   for(const p of wake)p.w=0
  }
  if(t===past)return
  const dt=min(.5,max(0,t-past))
  past=t;fill+=dt
  for(const p of wake)p.w=max(0,p.w-dt*3.86)
  if(fill<.048||!j.m.ground||!j.m.foot.room?.sapwood)return
  fill=0
  for(const k of [1,2,4,5]){
   const p=pads[k]
   wake[next].set(p.x,p.y,p.z,.886)
   next=(next+1)%wake.length
  }
 }
 return {wake,update}
}
function surface(set){
 const trail=pressureMemory(set.light.u.pads.value)
 set.softGround=trail.update
 set.mat('mossBed',{double:true,cavity:false,
 values:{colony:set.textures['leaf-moss'],grainN:set.textures['leaf-moss-n'],softSteps:trail.wake},
 vertexDeclarations:'uniform vec4 pads[6],softSteps[16];',
 declarations:'uniform sampler2D colony,grainN;',
 motion:`
  float press=0.;
  float raised=max(0.,vA.x);
  vec3 footpoint=vP-vec3(0.,raised,0.);
  if(dot(footpoint-hero,footpoint-hero)<7.3){
   for(int i=0;i<6;i++){
    vec3 reach=footpoint-pads[i].xyz;
    float radial=dot(reach.xz,reach.xz);
    float push=1.-smoothstep(.0029,.0182,radial);
    press=max(press,push*(1.-smoothstep(.033,.098,abs(reach.y))));
   }
   for(int i=0;i<16;i++){
    vec3 reach=footpoint-softSteps[i].xyz;
    float radial=dot(reach.xz,reach.xz);
    float after=softSteps[i].w*(1.-smoothstep(.003,.019,radial));
    press=max(press,after*(1.-smoothstep(.041,.107,abs(reach.y))));
   }
  }
  vP.y-=raised*press*1.08;
  float silk=step(1.5,vA.z)*mix(1.,.317,step(3.5,vA.z));
  float wave=breeze*raised*silk*(1.-press)*sin(seconds*2.9+vP.z*.78+vA.y);
  vP.xz+=vec2(.154,.091)*wave;
  vC*=1.-.33*press;
 `,surface:`
  if(vA.z<.5){
   vec2 co=turnUV(p.xz*.817)+.12*vA.y;
   vec3 moss=texture2D(colony,co).rgb;
   vec3 tuft=texture2D(grainN,co).rgb;
   vec2 del=tuft.rg-.5;
   float tips=field(p.xz*86.).g;
   float bodyMask=tuft.b+.391*tips;
   if(vA.w<.287-.241*(bodyMask-.574))discard;
   vec3 body=mix(moss,moss*vec3(.397,.56,.27),smoothstep(.061,.32,moss.b));
   base*=.317+body*4.44;
   base*=.848+.236*noise2(co*14.)+.236*(tips-.5);
   N=perturb(N,p,co,normalize(vec3(del*2.21,.764)));
   velvet=.296;gloss=.031+.057*weather;wrap=.27;
   ao=.773+.22*smoothstep(-.004,.016,vA.x);
  }else if(vA.z<1.5){
   vec2 co=turnUV(p.xz*1.76)+.42*vA.y;
   vec3 folds=texture2D(grainN,co).rgb;
   vec3 marks=field(vec2(p.x-.33*p.y,p.z+.21*p.y)*74.);
   float lace=dot(marks,vec3(.39,.294,.31))+.28*noise2(co*31.)+.333*folds.b;
   float edge=lace+.454*vA.w;
   if(edge<.884)discard;
   float ivory=smoothstep(.921,1.116,edge);
   float tips=smoothstep(1.13,1.185,edge);
   vec3 shell=mix(vec3(.319,.389,.297),vec3(.693,.809,.747),ivory);
   base*=shell*(1.027-.37*tips)*(.723+.591*marks.g);
   N=perturb(N,p,co,normalize(vec3((folds.xy-.5)*1.74,.684)));
   gloss=.031;velvet=.233;wrap=.32;ao=.835;
  }else{
   float edge=abs(uv.x*2.-1.);
   float vein=1.-smoothstep(.031,.153,edge);
   float green=step(2.51,vA.z)*(1.-step(3.5,vA.z));
   base*=.81+.297*uv.y+.327*vein*green;
   ao=.819+.181*uv.y;velvet=.127;gloss=.101;shine=63.;
   wrap=.41;translucency=.62;
   if(vA.z>3.5){
    velvet=.37;translucency=.38;wrap=.54;gloss=.038;
    ao=.48+.51*uv.y;
    N=normalize(N+vec3(0.,.861,0.));
   }
  }
 `})
}
const bedColors=[0x698739,0x628239,0x83a635,0x768643,0x537031,0x89a13f]
const leafColors=[0x70a934,0x89a530,0x84b444,0xb7af25,0xa7c767,0x94bd25]
const cupColors=[0xee942e,0xe87325,0xa73a12,0xffbb33]
function bud(f,origin,dir,size,phase,tint,rise,r){
 const along=dir.clone().normalize(),across=side(along),length=size*r(.614,1.)
 const curl=r(.36,.93),tip=r(.84,1.44),roll=r(-.86,.68)
 const w=length*r(.147,.253)
 f.grid(2,4,(u,v)=>{
  const x=2*u-1,span=w*sin(PI*v*(.718+.17*v))
  const p=origin.clone().addScaledVector(along,length*v).addScaledVector(across,x*span)
  p.y+=length*v*(tip-curl*v)+span*(.222*abs(x)+roll*x)
  return {p,c:scaled(tint,.431+.709*v),a:[max(0,rise+p.y-origin.y),phase,3,0]}
 })
}
function cushion(f,skin,center,basis,width,length,h,color,kind,r){
 const z=side(basis),phase=r(0,TAU),tilt=r(-1.6,1.6)
 const xj=[],zj=[],jig=[],base=[]
 const flake=kind===1
 const sides=flake?10:12,rows=flake?2:4
 // Seat each border on the rendered bark. A fractured end or the gap
 // between two branches should interrupt the growth.
 for(let i=0;i<sides;i++){
  const t=TAU*i/sides
  const off=r(.864,1.109)+.084*cos(t*3+phase)+.118*sin(t*4.12)
  const dx=width*off*cos(t),dz=length*off*sin(t)
  xj.push(dx);zj.push(dz)
  jig.push((.936+.322*sin(5*t+phase*.67)+.22*r())*h)
  const y=skin.top(center.x+basis.x*dx+z.x*dz,center.z+basis.z*dx+z.z*dz,center.y+width+.092)
  if(!Number.isFinite(y)||abs(center.y-y)>max(.047,width*.98))return
  base.push(y)
 }
 // Ease down into the bark. The last ring closes on a single crown
 // so neither the normals nor the foot pressure split at a pole.
 const faceStart=f.f.length
 for(let j=0;j<rows;j++){
  const v=j/rows,edge=1-v*(.86+.14*v)
  for(let i=0;i<sides;i++){
   const u=i/sides
   const p=center.clone().addScaledVector(basis,xj[i]*edge).addScaledVector(z,zj[i]*edge)
   const g=skin.top(p.x,p.z,center.y+width+.104)
   const height=Number.isFinite(g)?g:mix(center.y,base[i],edge)
   const up=mix(jig[i],h,v)*ramp(.028,.949,v)-(flake?.0017:.0037)*edge*edge
   p.y=height+up
   const c=scaled(color,.717+.341*v+.121*sin(3*TAU*u+phase)*(1.-v))
   const a=f.point(p,c,[u,v],null,[up,phase,kind,v])
   if(!j)continue
   const b=a+(i+1)%sides-i
   f.quad(a-sides,b-sides,b,a,true)
  }
 }
 const tip=f.point(center.clone().addScaledVector(UP,h),scaled(color,1.067),[.5,1.],null,[h,phase,kind,1])
 for(let i=0;i<sides;i++)f.f.push(tip-sides+i,tip,tip-sides+(i+1)%sides)
 if(flake)return
 if(width>.056)fringe(f,faceStart,skin,width,color,phase)
 const origin=center.clone().addScaledVector(UP,h*.68)
 if(r()<.334){
  const count=r.int(4,8)
  for(let i=0;i<count;i++){
   const dir=forward(TAU*i/count+tilt)
   bud(f,origin,dir,r(.03,.086),phase+i*.078,r.pick(leafColors),h*.68,r)
  }
 }else if(r()<.424){
  const tufts=r.int(3,8)
  for(let i=0;i<tufts;i++){
   const stalk=origin.clone().addScaledVector(basis,width*r(-.276,.276)).addScaledVector(z,length*r(-.426,.426))
   const base=skin.top(stalk.x,stalk.z,center.y+width+.104)
   const ground=Number.isFinite(base)?base:center.y
   stalk.y=ground+.423*h
   const dir=forward(r(0,TAU)),rise=r(.028,.068)
   const top=stalk.clone().addScaledVector(UP,rise).addScaledVector(dir,r(.01,.033))
   const eye=top.clone().addScaledVector(dir,.009)
   const hue=r.pick(cupColors)
   f.sweep([stalk,top,eye],v=>.00085+.002*ramp(.617,.793,v)*ramp(1.05,.984,v),hue,{
    rows:6,sides:4,attr:(u,v,q)=>[max(0,q.y-ground),phase,2,0]
   })
  }
 }
}
export function velvet(set){
 surface(set)
 const l=set.land,r=rand(904144)
 for(const piece of l.pieces){
  const skin=piece.sapwood
  if(!skin)continue
  for(const o of piece.parts){
   const axis=o.b.clone().sub(o.a).setY(0).normalize()
   const span=flat(o.a,o.b)
   if(o.r<.51||span<.42)continue
   for(const s of [-1,1]){
    const across=side(axis,s),count=Math.floor(span*r(.34,1.22)+r())
    for(let i=0;i<count;i++){
     if(o.a.y>103.&&r()<.52)continue
     const edge=r()<.17?r(.26,.65):r(.67,.838)
     const p=o.a.clone().lerp(o.b,(i+r(.07,.93))/count).addScaledVector(across,edge*o.r)
     const y=skin.top(p.x,p.z,p.y+.211)
     if(!Number.isFinite(y)||abs(p.y-y)>.302)continue
     p.y=y
     if(l.grips.some(q=>flat(q.landAt,p)<.61||flat(q.foot,p)<.61))continue
     const f=set.form('mossBed',p,19,false,14),hue=r.pick(bedColors)
     const amount=r.int(3,7),small=edge*o.r<.57
     const len=r(.11,.427)
     for(let k=0;k<amount;k++){
      const along=(k/amount-.41)*len
      const center=p.clone().addScaledVector(axis,along).addScaledVector(across,r(-.075,.061))
      center.y=skin.top(center.x,center.z,y+.176)
      if(!Number.isFinite(center.y)||abs(center.y-y)>.224)continue
      const dir=axis.clone().applyAxisAngle(UP,r(-1.04,1.04))
      const scale=r(.049,.161)*(small?.621:1)
      const lichen=r()<.263
      const h=lichen?r(.003,.008):scale*r(.117,.269)
      cushion(f,skin,center,dir,scale,scale*r(.57,.917),h,lichen?0xb7b593:hue,lichen?1:0,r)
     }
    }
   }
  }
 }
}

// A few loose heads catch light above the fine painted mat. Work
// directly from the actual triangles so the shoots keep their roots on
// sloping shoulders as well as over the high middle of a cushion.
function fringe(f,from,skin,width,base,phase){
 const r=rand(1+Math.round(phase*27337516)),last=(f.f.length-from)/3-1
 const count=r.int(11,21)+Math.round((width-.056)*162.)
 const at=i=>V().fromArray(f.p,i*3)
 const side=forward(r(0,TAU))
 for(let i=0;i<count;i++){
  const index=from+3*r.int(0,last)
  const [a,b,c]=[f.f[index],f.f[index+1],f.f[index+2]]
  const root=at(a).lerp(at(b),r()).lerp(at(c),r(.02,.62))
  const y=skin.top(root.x,root.z,root.y+.04)
  if(!Number.isFinite(y))continue
  const high=root.y-y
  if(high<.0004||high>width*.32)continue
  root.y-=min(.0031,high*.51)
  const length=r(.004,.0121),w=length*r(.119,.255)
  const angle=r(0,TAU),lean=forward(angle).lerp(side,.411)
  const d=forward(angle+PI*.5)
  const tilt=r(.18,1.26),peak=root.clone().addScaledVector(lean,length*tilt)
  peak.y+=length
  const mid=root.clone().lerp(peak,.473).addScaledVector(lean,-.17*length)
  const c0=scaled(base,r(.23,.41)),c1=scaled(base,r(.66,1.061))
  const c2=scaled(r()<.447?0xa9b54a:base,r(.82,1.45))
  const point=(p,c,u,v)=>f.point(p,c,[u,v],null,[max(p.y-y,0),phase,4,0])
  const h=point(root,c0,.5,0)
  point(mid.clone().addScaledVector(d,w),c1,1,.54)
  point(peak,c2,.5,1)
  point(mid.clone().addScaledVector(d,-w),c1,0,.54)
  f.quad(h,h+1,h+2,h+3)
 }
}

