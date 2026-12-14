// Bind-space patterns for the forest masks. Measurements below are mm.
// Each lock has a tapered cross section, lit core and individually swept
// tangent. The three crests have to read as silhouettes in the mist.
import * as T from 'three'
import {V,PI,TAU,sin,cos,max,abs,pow,rand,ramp,mix,tint,scaled} from '../math.js'
import {expressiveVertex} from './sculpt.js'

const bronze=0x9c4a19,gilt=0xd78829,rim=0xffce68,white=0xf2deb3
const emboss=()=>[1,0,0,0],strand=()=>[0,1,0,0],enamel=()=>[.49,0,1,0]
export function metalwork(light,name,values){
 return light.mat(name,{character:true,
  double:true,cavity:false,values,
  options:{vertexShader:expressiveVertex},
  declarations:'uniform float magic;uniform vec3 spark;uniform vec2 gaze;',
  surface:`
   float lock=vA.y;
   float tress=uv.x+sin(uv.y*8.+uv.x*5.)*.037;
   float thread=field(vec2(tress*129.,uv.y*3.1)).r;
   float stria=sin(tress*57.18)*.126+(thread-.5)*.51;
   base*=1.+lock*stria*(1.-smoothstep(.85,3.8,d));
   float grain=noise2(uv*vec2(197.,48.));
   actor=1.;wrap=.18;castBias=.26;
   base*=.941+.104*grain;
   metal=vA.x;gloss=.109+.21*metal+.059*lock;
   shine=32.+74.*metal+25.*lock;velvet=.118+.24*lock;
   glow+=vA.z*spark*(.087+magic*1.35);
   if(vA.w>.85){
    vec2 iris=uv-gaze;
    float spot=length(iris*vec2(2.32,1.02));
    float pupil=1.-smoothstep(.291,.359,length(iris*vec2(2.61,.495)));
    float grain=cos(atan(iris.y,iris.x)*31.+spot*3.);
    vec3 pearl=mix(vec3(.81,.057,.003),vec3(1.,.599,.079),.64-.37*iris.y);
    vec3 fire=mix(pearl,spark,(.36+.352*magic))*(.77+.16*spot);
    fire=mix(fire,vec3(.39,.069,.021),smoothstep(.59,.89,spot));
    fire=mix(fire,vec3(.92,.451,.122),smoothstep(.87,1.04,spot));
    base=mix(fire*(.931+.076*grain),vec3(.007,.001,.004),pupil);
    float rimFade=1.-smoothstep(.841,2.38,spot);
    base*=.43+.64*rimFade;
    float gem=1.-smoothstep(.05,.138,length(iris-vec2(-.097,.263)));
    glow+=base*(.16+magic*.72)+vec3(1.48,1.32,1.)*gem;
    gloss=.363;shine=146.;
   }`})
}

function circlet(f,kind,width,ink){
 // Padded textile underneath a linked, rose-cut gold frontlet.
 const ring=(a,y=0,d=0)=>{
  const x=sin(a),z=cos(a)
  return V((165*width+d)*x,1712+y+45*z+7*cos(2*a)-13*ramp(.935,1,z),
   79+(192+d)*z)
 }
 const c=[0x23575b,0x75251f,0x4f2420][kind]
 f.grid(62,8,(u,v)=>{
  const t=u*TAU
  return {p:ring(t,61*v-18,3+9*sin(v*PI)),c:scaled(c,.62+.42*sin(v*PI))}
 },false,true)
 for(const [y,d,h] of [[-16,3,7],[-7,6,3],[28,9,6],[38,6,3]]){
  f.sweep(Array.from({length:28},(_,i)=>ring(i*TAU/28,y,d)),h,y===-7?rim:gilt,{closed:true,rows:64,sides:6,attr:emboss})
 }
 const n=kind===2?18:14
 for(let j=0;j<n;j++){
  const t=TAU*j/n,pos=ring(t,9,15)
  const angle=new T.Quaternion().setFromAxisAngle(V(0,1,0),t)
  const boss=(y,z,r,c,attr=emboss)=>f.oval(pos.clone().add(V(0,y,z).applyQuaternion(angle)),r,c,{rotate:angle,rows:5,cols:8,attr})
  boss(0,0,[15,17,7],bronze)
  boss(2,3,[13,15,7],rim)
  boss(3,8,[8,10,5],ink,enamel)
  boss(-16,1,[4,4,4],white)
 }
 const p=ring(0,-7,15)
 const rosette=(size,z,dye,attr=emboss)=>{
  const outline=[[0,-31,0],[-20,-1,-4],[-14,21,-4],[0,44,-9],[14,21,-4],[20,-1,-4]]
  f.grid(outline.length,3,(u,v,j)=>{
   const [x,y,a]=outline[j%outline.length],r=1-v
   return {p:p.clone().add(V(x*r*size,y*r*size,z+size*(a+v*16))),c:scaled(dye,.75+v*.49),a:attr()}
  })
 }
 rosette(1.34,6,bronze);rosette(1.2,11,rim);rosette(.86,15,ink,enamel)
 f.oval(p.clone().add(V(-2,4,28)),[5,7,3],white,{attr:emboss,cols:6,rows:5})
}

function crown(f,kind,w,dye,r){
 // Swept volume behind the hairline, tapering into the nape.
 const amber=kind===1
 const cap=(u,v)=>{
  const a=TAU*u,t=PI*.5*v,x=sin(a),z=cos(a)
  const low=1443+316*ramp(-.37,.841,z),lift=mix(low,1838,sin(t))
  return V(x*w*(167+12*sin(PI*v))*cos(t),lift,56+z*cos(t)*(z>0?206:187))
 }
 f.grid(40,13,(u,v)=>({p:cap(u,v),c:scaled(dye,.81+.26*v),a:strand()}),false,true)
 const strandAt=(path,girth,tone,tip=0)=>{
  f.sweep(path,v=>girth*(.811+.212*sin(PI*v))*pow(max(.006,1-ramp(.39,1,v)),.72),
   (u,v)=>scaled(tone,(.8+.19*cos(u*TAU)+.27*sin(v*PI))*(.71+.28*v)),{
    rows:10,sides:7,twist:v=>v*(tip?2.36:1.04),attr:strand,
    modify:(p,u,v,d)=>p.addScaledVector(d,.038*sin(u*TAU*3.+4.*v))
   })
 }
 for(let i=0;i<27;i++){
  const a=(i+.23)*TAU/27,x=sin(a),z=cos(a),near=ramp(.15,.927,z)
  const side=Math.sign(x),y=r(-19,12)
  const tip=kind===0?-1:kind===1?1:0
  const p=V(x*138*w,1767+33*z,52+z*171)
  const arc=kind===1?85:kind===2?39:19
  const q=V(x*163*w,1828+arc*.47+19*z+y,53+z*189)
  const crest=V(x*155*w+tip*23*near,1764+arc*(.31+near)+75*near+y,8+z*160)
  const end=V(x*167*w+tip*46*near,1712+near*(116+arc)+13*cos(a*3)+y,-84+z*126)
  if(kind===1){end.y+=z*44;end.x+=x*39}
  if(kind===0){end.x+=x*23;end.z-=68;end.y-=25*(1-z)}
  strandAt([p,q,crest,end],r(28,38),scaled(dye,r(.82,1.66)),side)
 }
 for(let j=0;j<20;j++){
  const a=(.218+.56*j/19)*TAU,x=sin(a),z=cos(a)
  const size=28+17*abs(z),depth=21+38*abs(z),s=r(.89,1.45)
  const p=V(x*170*w,1718,41+z*190)
  const q=p.clone().add(V(x*14,-57,z*12-26))
  const t=p.clone().add(V(x*45,-128,z*15-44))
  const end=p.clone().add(V(x*(33+depth),-159+31*z+(amber?47:3)+r(-24,17),z*47-79))
  if(amber)end.y+=63*abs(x)
  strandAt([p,q,t,end],size,scaled(dye,s))
 }
 // A quiff of shorter overlapping locks closes the hole at the crown.
 for(let k=-4;k<=4;k++){
  const x=k*29,dy=amber?113-abs(x)*.63:r(-6,31)
  strandAt([V(x,1756,151),V(x*1.13,1823+dy,87),V(1.41*x-31,1824+dy,7),V(x-78,1787+dy,-142)],42,scaled(dye,r(.94,1.55)),1)
 }
}
function horns(f,kind,w,gold){
 for(const s of [-1,1]){
  const path=[
   [[96,1750,111],[158,1778,121],[216,1812,102],[227,1874,64],[209,1921,27]],
   [[115,1735,83],[175,1783,75],[198,1854,63],[232,1958,16],[278,2016,-29]],
   [[128,1725,116],[207,1740,149],[301,1769,151],[342,1832,106],[321,1932,75]]
  ][kind].map(([x,y,z])=>V(x*s+(w-1)*116*s,y+43,z+41))
  const curve=new T.CatmullRomCurve3(path),rad=[37,39,56][kind]
  const wide=v=>rad*pow(1.001-v,.728)*(1+.116*sin(PI*v)-.019*cos(v*76))
  const ivory=kind===2?0xd9a96f:kind===1?0x703125:0x49302e
  f.sweep(curve,wide,(u,v)=>scaled(tint(ivory,kind===1?0xffcd6b:0x2a1921,ramp(.392,1,v)),1+.116*cos(TAU*u)-.062*cos(v*76)),{rows:23,sides:11})
  for(const [p,half,m] of [[.155,.076,gilt],[.258,.017,rim],[.339,.013,gold],[.58,.027,gilt],[.625,.008,rim]]){
   const segment={getPoint:t=>curve.getPoint(p+half*(2*t-1)),getTangent:t=>curve.getTangent(p+half*(2*t-1))}
   f.sweep(segment,v=>wide(p+half*(2*v-1))+1.52+1.39*sin(PI*v),m,{rows:4,sides:12,attr:emboss})
  }
 }
}


export function diadem(f,a){
 const {kind,w,hair,gem}=a
 crown(f,kind,w,hair,rand(918+kind))
 circlet(f,kind,w,gem)
 horns(f,kind,w,rim)
}
export {bronze,gilt,rim,white,emboss,strand,enamel}

