import {V,PI,TAU,sin,cos,min,max,sqrt,rand,ramp,mix,scaled,flat} from '../math.js'
import {side} from './set.js'

// Adventitious roots leave a node together. Thicker ends stop swaying as
// they grow down and take hold. The fine new ends are copper coloured.
const fibres=[0x977150,0xba8d62,0xa88257,0xbe9c74,0x927157,0x937759]
function rootMaterial(set){
 set.mat('figRoot',{double:true,cavity:false,motion:`
  float tug=seconds*1.72+vA.y+vP.z*.34;
  vec3 bend=vec3(sin(tug)+.31*sin(1.63*tug+vP.y*.73),.16,cos(tug*.92+vP.y*.09));
  vP+=bend*vA.x*(.66*breeze+.22);
 `,surface:`
  vec2 wood=uv*vec2(12.,.81);
  float flute=sin(wood.x*3.14159+.82*noise2(wood*.87));
  float pore=noise2(wood*vec2(4.,8.));
  float speck=noise2(vec2(p.y,p.x+.7*p.z)*37.);
  base*=.69+.118*flute+.34*pore+.181*speck;
  base+=vec3(.11,.103,.057)*smoothstep(.75,.88,speck)*vA.z;
  base=mix(base,vec3(.48,.215,.062),vA.w*.71);
  ao=.58+.42*vA.z;
  velvet=.14;wrap=.26;gloss=.055;translucency=.33*vA.w;
 `})
}

// Account for the space above open platforms and the arc of a player in
// the air. Let the young roots finish above that space. Leave windows
// through the centre so the next hold is visible past the current one.
export function lowerLimit(l,p,limit,w){
 let y=limit
 for(const o of l.get(p.x,p.z).rooms){
  const h=l.platform(o,p.x,p.z,w+.99)
  if(h<p.y-1.11)y=max(y,h+3.46)
 }
 for(const s of l.swings)if(p.y>s.take.y-6&&flat(p,s.pivot)<w+4.64)y=max(y,s.pivot.y+.83)
 for(const a of l.grips)if(p.y>a.foot.y-.9&&min(flat(a.foot,p),flat(a.top,p))<w+1.89)y=max(y,a.top.y+2.8)
 return y
}

export function curtain(set,start,along,across,r,count,reach,spread){
 const phase=r(0,TAU),sink=r(-.14,.19)
 const f=set.form('figRoot',start,56,true,29)
 // The individual splayed roots share the initial stem and wind phase.
 for(let i=0;i<count;i++){
  const trunk=i===0
  const gap=r(-1,1)*spread,slant=r(-.18,.18)
  const length=reach*(trunk?.94:r(.22,1)),dia=(trunk?r(.046,.124):r(.008,.028))*min(1.01,.34+.21*reach)
  const base=r.pick(fibres),turn=r(-1,1)*PI,offset=r(-.11,.12)
  const amp=trunk?.077:.082+r(.0,.109)
  const n=trunk?11:7,m=trunk?7:4
  const segments=[]
  for(let j=0;j<=n;j++){
   const t=j/n,b=ramp(.0,.32,t)
   const wiggle=sin(9.43*t+turn)
   const span=sqrt(t)*min(1,length*.698)
   const delta=gap*b+span*(.61*amp*wiggle+slant*t)
   const arch=span*(sink+.54*amp*cos(t*10.36+turn)+offset*b)
   const q=start.clone().addScaledVector(across,arch).addScaledVector(along,delta)
   q.y-=length*t
   segments.push(q)
  }
  const motion=min(1.,length/3.)*(trunk?.035:.129)
  f.sweep(segments,v=>dia*(1.15-.49*v+.77*(1.-ramp(.0,.186,v)))*(1.-.946*ramp(.68,1,v)),
   (u,v)=>scaled(base,(1.+.129*cos(13.71*v+turn))*mix(.39,1,ramp(.04,.31,v))),{
    sides:m,rows:n,tile:length*2.7,
    modify:(p,u,v,d)=>p.addScaledVector(d,amp*1.26*sin(u*TAU*3.+tremor(v,turn))),
    attr:(u,v)=>[v*v*motion,phase+.16*turn,ramp(.0,.28,v),trunk?0:ramp(.77,.94,v)]
   })
 }
}
const tremor=(v,a)=>v*6+a+.4*cos(11.62*v+a)

// Sample the underside of an existing ring on an overhanging limb. This
// gives the background curtains a real point of attachment as well.
export function suspended(set,f,start,rows,sides){
 if(!set.material.figRoot)rootMaterial(set)
 const r=rand(start*5087+rows+Math.floor(f.p[start*3]*297.83+f.p[start*3+2]*78.31))
 const point=(j,k)=>V().fromArray(f.p,3*(start+j*(sides+1)+k))
 const along=point(rows,0).sub(point(0,0)).setY(0).normalize()
 const across=side(along),l=set.land
 const span=r(.41,.761)
 if(r()<.342)return
 const stride=floorSpread(rows)
 const from=Math.round(min(1-stride/rows,span)*rows)
 for(let j=from;j<=from+stride;j++){
  const a=point(j,0)
  for(let k=1;k<sides;k++){
   const p=point(j,k)
   if(p.y<a.y)a.copy(p)
  }
  if(a.y<9)continue
  const p=a.clone().addScaledVector(V(0,1,0),.12)
  const open=lowerLimit(l,p,max(l.soil(p.x,p.z)-.25,p.y-r(6.41,16.3)),1.02)
  if(p.y-open<2.61)continue
  curtain(set,p,along,across,r,r.int(5,9),p.y-open,.547)
 }
}
function floorSpread(rows){return Math.min(3,Math.floor(rows*.138))}
export function figRoots(set){
 if(!set.material.figRoot)rootMaterial(set)
 const l=set.land,r=rand(93614)
 for(const piece of l.pieces){
  if(!piece.tree||piece.path===l.east)continue
  for(const o of piece.parts){
   if(r()<.32)continue
   const dir=o.b.clone().sub(o.a).setY(0).normalize(),across=side(dir,r.sign())
   const patch=r(.231,.799),n=r.int(2,5)
   const reach=r(2.42,8.52),spread=r(.238,.52)
   for(let j=0;j<n;j++){
    const u=patch+(j-(n-1)*.5)*.136+r(-.06,.06)
    const p=o.a.clone().lerp(o.b,u).addScaledVector(across,o.r*r(.29,.793))
    const y=piece.sapwood.bottom(p.x,p.z)
    if(!isFinite(y)||y>p.y-o.r*.88)continue
    p.y=y+.108
    const cap=lowerLimit(l,p,max(l.soil(p.x,p.z)-.26,p.y-reach*r(.49,1.)),spread+.35)
    if(p.y-cap<1.09)continue
    curtain(set,p,dir,across,r,r.int(4,8),p.y-cap,spread)
   }
  }
 }
}

