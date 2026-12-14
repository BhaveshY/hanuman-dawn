import {PI,TAU,UP,cos,sin,abs,rand,ramp,scaled,flat} from '../math.js'
import {side} from './set.js'

// In the crook of each old branch a few young ferns grow in damp
// pockets. Each leaf and its stem share the same root and bend, so
// the two rows of leaflets stay attached as the child brushes past.
export function maidenhair(set){
 set.mat('maidenhair',{double:true,cavity:false,motion:`
  float high=vA.x;
  vec3 from=vP-hero;
  float brush=(1.-smoothstep(.07,.53,length(from.xz)))*(1.-smoothstep(.13,.74,abs(from.y)));
  vec2 current=vec2(.038,.024)*breeze*sin(vA.y+seconds*2.7+.61*sin(seconds*2.93+vA.y));
  vP.xz+=high*(current+brush*from.xz*.76);
  vP.y-=high*(length(current)*.087+brush*.064);
 `,surface:`
  float u=uv.x,t=uv.y;
  if(vA.z>.5){
   // The veins of a fan branch out from one thread-like stalk.
   float span=abs(u-.5)*2.;
   float x=u+.014*sin(3.21*vA.y+t*2.35+u*5.33);
   float reach=t+span*.064;
   float branch=4.*x;
   float large=abs(fract(branch)-.5);
   float little=abs(fract(branch*2.-.5)-.5);
   float end=abs(fract(branch*4.)-.5);
   float fine=1.-smoothstep(.06,.27,fwidth(u));
   float width=.021+fwidth(u)*.264;
   float vein=1.-smoothstep(width,.081+width,large);
   vein=mix(vein,1.-smoothstep(width,.091+width,little),smoothstep(.19,.62,reach));
   vein=mix(vein,1.-smoothstep(.016,.09,end),smoothstep(.59,.87,reach));
   float fold=cos(x*6.283*4.+t*.26);
   float rim=smoothstep(.857,.991,reach);
   float spot=1.-smoothstep(.099,.27,length(vec2(large,(t-.873)*4.7)));
   base*=.816+.196*noise2(uv*vec2(38.,64.))+.096*fold;
   base+=vec3(.064,.062,.015)*(.56*vein*fine+.81*rim+.17*span);
   base*=1.-.41*spot*fine*(1.-smoothstep(-.2,.3,dot(vN,V)));
   ao=.531+.17*sqrt(max(.0,vA.x))+.31*t;
   wrap=.41;gloss=.106;velvet=.116;shine=52.;translucency=.86;
  }else{
   ao=.69+.39*sqrt(max(.0,vA.x));wrap=.19;gloss=.108;
  }
 `})
 const r=rand(90351),bunches=[]
 const blades=[0x92ad37,0x70ad65,0xaec453,0x9aca63,0x61b989,0xa3ce47],tops=[0xf1ba45,0xf38f34,0xe06335]
 function frond(f,p,ray,h,phase,tone,tip){
  const perp=side(ray),turn=r(-.29,.29),curl=r(.273,.692),wave=r(.35,.65)
  const q=(v,off=0)=>p.clone().addScaledVector(ray,h*v*(wave+.29*v)).addScaledVector(perp,h*(turn*v*v+off))
   .addScaledVector(UP,h*(v*(1.06-curl*v)-.29*off*off))
  const attr=(v,k=0)=>[v*v*h*1.6,phase,k,0]
  const spine=scaled(0x482729,.74+.296*sin(phase))
  const count=tip?5:7
  // A low triangular rib; the central vein of a leaflet leaves it at
  // a node in that mesh. Flatten and turn outward toward the tip.
  const ring=f.f.length
  f.grid(3,count*2+2,(u,v)=>{
   const a=u*TAU,w=h*(.011-.009*v)
   return {p:q(v).addScaledVector(perp,w*sin(a)).addScaledVector(UP,w*cos(a)),c:spine,a:attr(v)}
  },false,true)
  ;(f.farIndex??=[]).push(...f.f.slice(ring))
  for(let i=0;i<count;i++)for(const s of [-1,1]){
   const v=(2*i+2+(s+1)*.5)/(count*2+2)
   const len=(.119+.16*sin(.54+v*PI))*(1-.46*v)
   const tint=tip&&i>=count-2?r.pick(tops):tone
   const sprout=q(v),across=perp.clone().multiplyScalar(s).addScaledVector(ray,.37+v*.49).normalize()
   const along=side(across,-s)
   const offset=phase*1.31+v*18+2.86*s
   const aim=.296*sin(offset)
   const fan=.624+.087*sin(offset*1.172)
   const hang=.176+.217*cos(offset*.424)
   const stem=f.count
   f.grid(12,3,(u,k,x0)=>{
    const x=u*2-1,span=abs(x),angle=x*fan*(.861+.139*k)
    const notch=x0%3===0?.137:0
    const round=.947+.056*sin(offset+x*5.31)-notch-.198*span**4
    const length=h*len*(k*(1.-k)+round*k*k)
    const spread=length*sin(angle)
    const b=v+k*(1-v)*.166
    const a=sprout.clone().addScaledVector(across,length*cos(angle))
     .addScaledVector(along,spread+aim*length*k)
    a.y+=h*len*(.164*sin(PI*k)+hang*k-.231*k*k)
    a.y+=spread*(turn+aim)*.48-.148*abs(spread)+length*(.027*cos(u*TAU*4+.55)+.061*span)
    return {p:a,c:scaled(tint,.491+.361*k+.362*v+.097*x),a:attr(b,1)}
   },s===1)
   // At the far end of this short patch preserve each fan's silhouette
   // using the attachment and the second and outer rows.
   const coarse=f.farIndex??=[]
   const tri=(a,b,c)=>{if(s===1)coarse.push(stem+a,stem+c,stem+b);else coarse.push(stem+a,stem+b,stem+c)}
   for(let q=0;q<12;q+=3){
    tri(6,29+q,26+q)
    tri(26+q,29+q,39+q);tri(29+q,42+q,39+q)
   }
  }
 }
 function fiddle(f,p,ray,h,phase){
  const path=[]
  for(let i=0;i<5;i++){
   const k=i/5
   path.push(p.clone().addScaledVector(UP,h*k).addScaledVector(ray,h*(.083*k+.17*k*k)))
  }
  for(let i=0;i<=15;i++){
   const t=i/15,a=t*TAU*1.17,w=h*(.141-.109*t)
   path.push(p.clone().addScaledVector(UP,.9*h+w*sin(a)).addScaledVector(ray,.369*h-w*cos(a)))
  }
  const ring=f.f.length
  f.sweep(path,v=>h*(.017+.013*ramp(.36,.958,v)),(u,v)=>scaled(v>.58?0xf49529:0xa9d644,.63+.54*v),{
   sides:6,rows:33,attr:(u,v,q)=>[Math.max(0,q.y-p.y)*1.66,phase,0,0]
  })
  f.farIndex.push(...f.f.slice(ring))
 }
 function bed(p,ray,size){
  const f=set.form('maidenhair',p,27,false,25)
  const n=r.int(3,5),a=r(0,TAU)
  const tone=r.pick(blades)
  for(let i=0;i<n;i++){
   const dir=ray.clone().applyAxisAngle(UP,(i/(n-1)-.5)*3.58+r(-.32,.32))
   frond(f,p,dir,size*r(.582,1.26),a+i*.45,i%2?tone:r.pick(blades),r()<.21)
  }
  if(r()<.59)fiddle(f,p,ray,size*r(.62,1.08),a)
  bunches.push(p)
 }
 for(const piece of set.land.pieces){
  if(piece.path===set.land.east||piece.parts[0].r<.632)continue
  for(const o of piece.parts){
   const a=o.a,b=o.b,span=flat(a,b)
   if(span<1.17)continue
   const dir=b.clone().sub(a).setY(0).normalize()
   for(const s of [-1,1]){
    if(r()>(o.r<1.03?.5:.79))continue
    const across=side(dir,s)
    const u=r(.14,.86)
    for(let i=0;i<3;i++){
     const off=o.r*(.79-.071*i)
     if(off<.51)break
     const p=a.clone().lerp(b,u).addScaledVector(across,off)
     const y=piece.sapwood.top(p.x,p.z)
     if(y<p.y-.28||y>p.y+.137)continue
     p.y=y-.016
     if(bunches.some(q=>q.distanceToSquared(p)<.201))break
     if(set.land.ground(p.x,p.z,y+.63)>y+.016)break
     if(set.land.grips.some(q=>flat(q.landAt,p)<.61||flat(q.foot,p)<.57))break
     bed(p,across,r(.204,.436))
     break
    }
   }
  }
 }
}
