import {V,X,UP,PI,TAU,sin,cos,max,abs,pow,rand,scaled,forward} from '../math.js'
import {offset} from '../play/land.js'
import {spray} from './leaf.js'
import {side} from './set.js'

// Brittle new growth above the canopy. Each leaf has a curved midrib,
// a broad blade, a pointed tip and a translucent underside. The warm
// rosettes at the edge catch the day before the bark does.
export function upperGarden(set){
 const r=rand(6401)
 set.mat('figLeaves',{motion:`
  float wave=sin(vP.x*.43+vP.z*.71-2.41*seconds)+.42*cos(seconds*4.3+vP.y);
  vP+=vA.x*breeze*wave*vec3(.044,.018,.036);
 `,double:true,surface:`
  float w=abs(uv.x-.5)*2.;
  float vein=1.-smoothstep(.006,.036,w);
  float curve=fract(uv.y*8.-w*1.29+.34*w*w);
  float branch=(1.-smoothstep(.0,.053,abs(curve-.5)))*smoothstep(.0,.22,w)*(1.-smoothstep(.46,1.,w));
  base=mix(base,vec3(.31,.44,.087),vein*.85+branch*.46);
  base*=.89+.19*noise2(uv*vec2(36.,61.));
  wrap=.38;gloss=.072;velvet=.31;translucency=.89;
 `,finish:`
  float backlight=pow(max(0.,dot(-V,sunlight)),7.);
  rgb+=dawn*backlight*base*noon*vec3(.78,1.31,1.69)*(.38+.41*vA.y);
 `})
 const path=set.land.east,stem=set.form('root',path[4],63,true,32)
 const f=set.form('figLeaves',path[4],51,true,32),petals=set.form('petals',path[4],37,false,32)
 function blade(origin,ray,span,hue,phase){
  const axis=ray.clone().normalize(),across=V().crossVectors(axis,abs(axis.y)>.86?X:UP).normalize()
  across.applyAxisAngle(axis,phase)
  const normal=V().crossVectors(across,axis)
  if(normal.y<0)normal.negate()
  const droop=r(.13,.54),width=r(.234,.387)*span
  f.grid(4,7,(u,v)=>{
   const w=u*2-1
   const pad=pow(max(.002,sin(v*PI)),.71)*(1.12-.29*v)
   const p=origin.clone().addScaledVector(axis,span*v).addScaledVector(across,width*pad*w)
   p.addScaledVector(normal,(.31-.32*abs(w))*width*pad)
   p.y+=span*(.114*sin(v*PI)-droop*v*v)
   const c=scaled(hue,(.54+.53*v)*(1.-.086*w))
   return {p,c,a:[v*.58,v,0,0]}
  })
 }
 function flower(center,axis){
  for(let i=0;i<7;i++){
   const k=i*TAU/7,ray=V(sin(k),.43,cos(k)).addScaledVector(axis,.37)
   spray(petals,center,ray,r(.061,.108),.026,i%3?0xffab2e:0xf66b26,.35,r,.16,2,4)
  }
  petals.oval(center,[.024,.019,.025],0xffda73,{cols:8,rows:4})
 }
 for(let i=1;i<path.length;i++){
  const a=path[i-1],b=path[i],across=side(b.clone().sub(a))
  const width=set.land.pieces.find(o=>o.path===path)?.parts[i-1]?.r||1.41
  for(const s of [-1,1]){
   const count=i===path.length-1?5:3
   for(let j=0;j<count;j++){
    const u=(j+r(.1,.92))/count
    const stemBase=a.clone().lerp(b,u).addScaledVector(across,s*width*.58)
    stemBase.y-=width*.51
    const distance=r(.23,1.26),length=r(.79,2.52)
    const high=r(.33,1.31)*(i>4?.71:1)
    const tip=offset(stemBase,r(-.51,.94),width*.29+high,0).addScaledVector(across,s*length)
    const knuckle=stemBase.clone().lerp(tip,.58);knuckle.y-=distance*.43
    stem.sweep([stemBase,knuckle,tip],v=>(1.-v*.921)*.054,0xa48a4b,{sides:7,rows:11})
    for(let k=0;k<6;k++){
     const origin=knuckle.clone().lerp(tip,(k+.21)/6)
     const vec=forward((i*.32+j+k*2.39)*s,r(.14,.43))
     vec.y=r(.03,.44)
     const end=origin.clone().add(vec)
     stem.sweep([origin,end],v=>.0136*(1.-v*.74),0xa49948,{sides:4,rows:3})
     for(let q=0;q<4;q++){
      const ray=forward(k*1.7+q*2.399963)
      ray.y=r(.14,1.23)
      blade(end,ray,r(.162,.44),r.pick([0x386246,0x62883b,0x8c9d37,0x91ad53,0x549041,0xe29d3c,0x607b32]),r(-.91,.73))
     }
     if(r()<.33)flower(end,vec)
    }
   }
  }
 }
}

