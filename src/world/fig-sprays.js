import {CatmullRomCurve3} from 'three'
import {Q,UP,PI,TAU,sin,max,pow,abs,rand,ramp,mix,scaled,forward,flat} from '../math.js'
import {side} from './set.js'

// Angular side shoots of the banyan. The figs grow close together against
// the twig, below the long leaf stalk. Stalks, fruit and bark share one
// displacement at each node, including when a leg brushes past a shoot.
function coat(set){
 set.mat('figSpray',{double:true,cavity:false,motion:`
  float tip=vA.x;
  vec3 from=vP-hero;
  float brush=(1.-smoothstep(.0,.572,length(from.xz)))*(1.-smoothstep(.02,.74,abs(from.y)));
  float time=seconds*2.15+vA.y;
  float rustle=.61*sin(time+vP.z*.21)+.312*sin(time*1.41+vP.y*.29);
  vec2 comb=tip*from.xz;
  vP+=tip*vec3(.042,.013,.028)*breeze*rustle;
  vP.xz+=.92*brush*comb;
  vP.y-=tip*brush*.097;
 `,surface:`
  if(vA.z>1.5){
   float w=abs(uv.x*2.-1.),t=uv.y;
   float grain=noise2(uv*vec2(57.,84.));
   float vein=abs(fract((t-.165*w-.045*w*w)*6.+vA.y)-.5);
   float thin=abs(fract(uv.y*29.-w*6.+.247*noise2(uv*vec2(9.,17.)))-.5);
   float width=max(.019,fwidth(t)*2.1);
   float branch=1.-smoothstep(.006,.037+width,vein);
   float rib=1.-smoothstep(.008,.043+width,w*(.76+.97*t));
   float fall=1.-smoothstep(.013,.113,width);
   float edge=smoothstep(.86,1.,w);
   float detail=(branch*.51*(1.-w*w)+.094*(1.-smoothstep(.01,.08,thin)))*fall;
   float structure=min(1.,.51*detail+.76*rib+.17*edge);
   base*=.883+.286*grain;
   base=mix(base,base*1.271+vec3(.297,.188,.052),structure);
   ao=.73+.26*t;wrap=.321;velvet=.121;gloss=.157;shine=52.;translucency=.89;
  }else if(vA.z>.5){
   float eye=smoothstep(.897,.964,uv.y);
   float dust=smoothstep(.671,.87,noise2(vec2(p.y,p.x+.43*p.z)*259.));
   base=base*(.63+.55*uv.y)*(1.-.86*eye)+vec3(.253,.133,.042)*dust*(1.-eye);
   base*=1.-.31*smoothstep(.874,.91,uv.y)*(1.-eye);
   ao=.63+.37*uv.y;velvet=.21;wrap=.52;translucency=.641;gloss=.118;shine=41.;
  }else{
   float node=smoothstep(.39,.481,abs(fract(uv.y)-.5));
   base*=.76+.22*node+.36*noise2(uv*vec2(41.,5.));
   ao=.61+.364*vA.w;wrap=.26;gloss=.083;
  }
 `})
}
const colours=[0x398055,0x457942,0x417653,0x467c4b,0x568b50,0x6a8b38,0x438058]
const tips=[0xbdad44,0xa1ad36,0x9bb741,0xb6b13b,0x91ab46,0xe19340]
const fruit=[0xf15325,0xf17327,0xfb9027,0xd6461e,0xda4e1b,0xff8826]

function leaf(f,foot,angle,green,size,charge,phase,r){
 const length=r(.191,.298)*size
 const curl=r(-.35,.35),w=length*r(.266,.36)
 const along=forward(angle),across=side(along),d=r(-.37,.927)
 const slope=r(.162,.741),turn=r(-.16,.19)
 const attach=foot.clone().addScaledVector(along,.26*length).addScaledVector(UP,slope*length*.279)
 const next=charge+.091
 f.sweep([foot,attach],.012*length,0xa5ad54,{sides:3,rows:1,attr:(u,v)=>[mix(charge,next,v),phase,0,1]})
 const tone=r.pick(green?colours:tips)
 const fall=r(.261,.791),tilt=r(-.66,.66)
 f.grid(4,7,(u,v)=>{
  const t=u*2.-1.,round=pow(max(.0002,sin(PI*v)),.594)
  const width=round*(1.-.59*ramp(.739,.988,v))*(.958+.126*v)
  const offset=w*t*width*(1.+.041*sin(TAU*2.31*v+phase))
  const p=attach.clone().addScaledVector(along,length*v+(.019+turn*t)*offset*width)
     .addScaledVector(across,offset+curl*length*v*v)
  p.y+=length*v*(d-fall*v)+.069*length*sin(PI*v)+offset*(tilt+.21*sin(PI*v))+.161*abs(offset)
  const c=scaled(tone,(.687+.371*v)*(1.-.113*t))
  return {p,c,a:[next+v*.48,phase,2,v]}
 })
}
function node(f,at,axis,head,side,size,charge,phase,r){
 const tone=r()<.17?r.pick(tips):r.pick(fruit)
 const around=head.clone().addScaledVector(axis,-head.dot(axis)).normalize()
 // Around each pair the two shoulders touch near the base, leaving
 // the dimple on the outer pole of each fig facing out of the cluster.
 for(const s of [-1,1]){
  const dir=around.clone().applyAxisAngle(axis,s*r(.487,.709)).addScaledVector(axis,side*.226).normalize()
  const radius=size*r(.0172,.0247),pose=Q().setFromUnitVectors(UP,dir)
  const p=at.clone().addScaledVector(dir,radius*.965+size*.011)
  f.oval(p,[radius,radius*1.067,radius],tone,{
   cols:9,rows:6,rotate:pose,attr:()=>[charge,phase,1,1],
   warp:(q,d)=>{q.y-=radius*.156*ramp(.85,.996,d.y)}
  })
 }
}
export function spray(f,p,ray,scale,r){
 const up=r(.382,.771),lean=r(-.74,.74),perp=side(ray)
 const level=r(.29,.77),span=r(.17,.48),phase=r(0,TAU)
 const knots=[p]
 const points=5
 for(let j=1;j<=points;j++){
  const t=j/points
  const q=p.clone().addScaledVector(ray,scale*span*(.41*t+.59*t*t))
     .addScaledVector(perp,scale*(.78*lean*t+.056*sin(PI*1.52*t)))
  q.y+=scale*t*(up-.31*t+level*.38)
  knots.push(q)
 }
 const curve=new CatmullRomCurve3(knots)
 const strength=t=>t*(.067+.407*t)*scale
 const hue=r.pick([0x957750,0x927752,0xabb170,0xa09a62])
 f.sweep(curve,v=>scale*mix(.026,.005,v),hue,{
  sides:7,rows:points*2,tile:points,
  attr:(u,v)=>[strength(v),phase,0,v]
 })
 const d=Math.atan2(ray.x,ray.z)
 const rear=r.sign()
 for(let j=1;j<=points;j++){
  const t=j/points,angle=d+rear*(j%2?1:-1)*r(.513,1.71)
  const x=knots[j],dir=forward(angle).setY(r(-.24,.34))
  const k=strength(t)
  if(j>1&&j<5&&r()>.228)node(f,x,curve.getTangent(t),dir,-1,scale,k,phase,r)
  leaf(f,x,angle,j<4||r()>.39,scale,k,phase,r)
  if(j>=4)leaf(f,x,d+(j<5?.31:-.39),j===4,scale*.86,k,phase,r)
 }
 const root=knots.at(-1),end=root.clone().addScaledVector(curve.getTangent(1),scale*.093)
 f.sweep([root,end],v=>.011*scale*(1.-v*v),0xde6934,{sides:6,rows:4,attr:(u,v)=>[strength(1)+.07*v,phase,0,1]})
}
export function sideFigs(set){
 coat(set)
 const l=set.land,r=rand(139177),done=[]
 for(const piece of l.pieces){
  if(!piece.tree||piece.path===l.east)continue
  for(const o of piece.parts){
   const axis=o.b.clone().sub(o.a).setY(0).normalize()
   for(const s of [1,-1]){
    if(r()<.427)continue
    const across=side(axis,s),amount=r(.174,.892)
    for(let i=0;i<4;i++){
     const off=o.r*(.81-.065*i)
     if(off<.651)break
     const p=o.a.clone().lerp(o.b,amount).addScaledVector(across,off)
     const t=piece.sapwood.top(p.x,p.z)
     if(t<p.y-.47||t>p.y+.174||l.ground(p.x,p.z,t+.88)>t+.013)continue
     if(done.some(q=>flat(q,p)<1.17&&abs(t-q.y)<1.51))break
     p.y=t-.079
     if(l.grips.some(q=>flat(q.foot,p)<1.25||flat(q.landAt,p)<1.19))break
     if(l.swings.some(q=>flat(q.take,p)<1.14||flat(q.land,p)<1.29))break
     const mass=piece.parts.length<3?.69:1.
     const f=set.form('figSpray',p,27,true,23)
     const n=r.int(2,4),g=r(.705,1.036)*mass
     for(let j=0;j<n;j++){
      const ray=across.clone().applyAxisAngle(UP,(j-(n-1)*.5)*.381)
      spray(f,p,ray,g*(j?r(.58,.978):1),r)
     }
     done.push(p)
     break
    }
   }
  }
 }
}

