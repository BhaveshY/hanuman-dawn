// Indian giant flying squirrel • a single weighted hide from the tip of
// the nose to the rump. The body, wrist/ankle folds and tail share a
// skeleton. Each animal measures 396 mm before the 478 mm brush.
import * as T from 'three'
import {V,Q,M,Z,UP,TAU,PI,sin,cos,min,max,abs,pow,rand,gauss,ramp,clamp,spline,tint,scaled,bell,mix,color} from '../math.js'
import {Form,group} from '../form.js'
import {casts,CAST} from '../film/light.js'

const surface=`
 actor=.72;castBias=.16;wrap=.25;
 float zone=vA.x;
 if(zone<1.6){
  float fiber=uv.x+sin(uv.y*13.+uv.x*27.)*.0047;
  vec2 comb=vec2(fiber*239.,uv.y*17.);
  float nap=.74*noise2(comb)+.26*noise2(comb*vec2(2.4,.74));
  float grain=1.-smoothstep(.17,.91,fwidth(comb.x));
  float thread=noise2(uv*vec2(94.,12.)+vLocal.y*44.);
  base*=.916+.182*thread+grain*.753*(nap-.53);
  float cream=smoothstep(.71,.91,nap)*grain;
  base+=cream*vec3(.118,.079,.048);
  velvet=.27;gloss=.062;shine=41.;translucency=.096;
  if(zone>.5){
   translucency=.313;wrap=.39;velvet=.194;
  }
 }else if(zone<2.6){
  // Cornea with a broad cool reflection from the upper canopy.
  float nv=max(0.,dot(N,V));vec3 sky=reflect(-V,N);
  base+=vec3(.071,.104,.147)*smoothstep(.146,.84,sky.y);
  glow=vec3(.381,.517,.761)*pow(max(0.,dot(sky,normalize(vec3(-.338,.781,.52)))),39.);
  gloss=.57;shine=137.;velvet=.019;wrap=.08;
 }else if(zone<3.6){
  skin=.18;gloss=.119;shine=57.;wrap=.312;velvet=.053;
 }else{
  glow=base*.73;gloss=.25;velvet=0.;
 }
`
const odd=(x,p)=>Math.sign(x)*pow(abs(x),p)
const rufous=0xac5230,bark=0x613330,soot=0x30222d,cream=0xffe6c1
const mm=(x,y,z)=>V(.001*x,.001*y,.001*z)
export const hip=mm(0,116,-97),chest=mm(0,124,71),neck=mm(0,146,127)
export const eye=s=>mm(34.1*s,165.9,197.4)
export const ear=s=>mm(38*s,189,145)
export const tips=mm(0,132.5,226.6),jaw=mm(0,128,193)
const tag=zone=>()=>[zone]
function palette(stops,x){
 let i=1
 while(i<stops.length-1&&x>stops[i][0])i++
 return tint(stops[i-1][1],stops[i][1],ramp(stops[i-1][0],stops[i][0],x))
}
const tab=rows=>{
 const knots=rows[0].slice(1).map((_,k)=>rows.map(row=>[row[0],row[k+1]]))
 return x=>knots.map(line=>spline(line,x))
}
class Hide{
 constructor(){
  this.f=new Form();this.joints=[];this.index=[];this.weight=[];this.r=rand(73284)
 }
 bone(k){
  if(typeof k==='number')return k
  if(!this.joints.includes(k))this.joints.push(k)
  return this.joints.indexOf(k)
 }
 // Assign the new piece in the same pass that defines its shape.
 bind(name){
  const first=this.index.length/4,f=this.f
  for(let i=first;i<f.count;i++){
   const k=typeof name==='function'?name(V().fromArray(f.p,i*3),f.uv[2*i],f.uv[2*i+1]):name
   const [a,b,t]=Array.isArray(k)?k:[k,k,0]
   this.index.push(this.bone(a),this.bone(b),0,0)
   this.weight.push(1-t,t,0,0)
  }
 }
 finish(set,root){
  const g=this.f.geometry()
  g.setAttribute('skinIndex',new T.Uint16BufferAttribute(this.index,4))
  g.setAttribute('skinWeight',new T.Float32BufferAttribute(this.weight,4))
  const bones=this.joints.map(k=>{const b=new T.Bone();b.name=k;root.add(b);return b})
  const m=casts(new T.SkinnedMesh(g,set.mat('gliding squirrel',{double:true,surface})),CAST)
  m.name='Charcoal and russet • flying squirrel';m.frustumCulled=false
  m.bind(new T.Skeleton(bones,bones.map(()=>M())),M())
  root.add(m)
  return {skin:m,bones:Object.fromEntries(bones.map(b=>[b.name,b]))}
 }
}
// A combed fringe breaks up the silhouette. The short hairs end on
// the same skin weights as their roots and turn with the anatomy.
function tuft(f,p,n,along,c,w,len,a=.245){
 const j=f.count,h=along.clone().normalize().addScaledVector(n,a)
 const cross=V().crossVectors(n,h).normalize().multiplyScalar(w)
 const base=p.clone().addScaledVector(n,-.00092)
 f.point(base.clone().add(cross),scaled(c,.677),[.073,0],n)
 f.point(base.clone().sub(cross),scaled(c,.79),[.151,0],n)
 f.point(p.clone().addScaledVector(h,len),scaled(c,1.357),[.121,1],n)
 f.f.push(j,j+1,j+2)
}
const contour=tab([
 // longitudinal station, cheek or flank width, spine, breast
 [-167,1,122,121],[-164,23,145,98],[-152,45,165,73],[-131,59,182,54],
 [-108,66,188,47],[-74,65,191,47],[-34,62,189,48],[9,60,184,51],
 [52,59,182,55],[77,58,185,63],[97,53,183,75],[116,47,188,89],
 [131,50,201,97],[146,54,208,99],[162,55,209,102],[178,52,206,106],
 [190,47,199,111],[201,39,188,116],[210,31,174,119],[219,24,164,124],
 [226,15,155,130],[229,.9,146,141]
])
function mantle(u,z){
 const theta=u*TAU,x=cos(theta),y=sin(theta)
 const [w,hi,lo]=contour(z)
 const y1=mix(lo,hi,(y+1)*.5)
 const nose=ramp(199,226,z)
 const orbital=gauss((y1-166)/17,(z-197)/15)
 const muzzle=gauss((y1-141)/12,(z-213)/14)
 const cheek=gauss((y1-143)/22,(z-183)/21)
 const p=mm(odd(x,.965-.136*nose)*(w+cheek*4.3+muzzle*4.4-5.8*orbital),y1-muzzle*1.6,z)
 const spice=gauss((y+.34)/.53,z/118)
 const grey=ramp(103,155,z)*ramp(229,201,z)
 const collar=ramp(-.36,-.628,y-.28*cheek-.106*grey)
 const wash=gauss((y1-139)/15,(z-214)/20)
 let c=palette([[-167,bark],[-91,0x542a2c],[34,0x6a3329],[105,bark],[151,0x65504a],[211,0x8e6959],[229,0x784735]],z)
 c.lerp(color(0xd56331),spice*.784).lerp(color(0x9e8a7a),grey*.63)
 c.lerp(color(cream),max(collar,.81*wash))
 const mask=gauss((y1-165)/18.7,(z-198)/18)*ramp(.3,.72,abs(x))
 const brow=gauss((y1-183)/6.7,(z-197)/15)
 c.lerp(color(0xe4c3a0),brow*.74).lerp(color(0x241622),ramp(.03,.59,mask))
 const dark=gauss(p.x/.018,(z-176)/37)*ramp(.41,.78,y)
 c.lerp(color(soot),dark*.607)
 return {p,c,uv:[u,(167+z)/396]}
}
function torso(h){
 const {r,f}=h
 f.grid(48,73,(u,v)=>mantle(u,-167+396*(1-pow(1-v,1.317))),false,true)
 for(let k=0;k<1550;k++){
  const u=r(),z=r(-161,216)
  const {p,c}=mantle(u,z)
  const long=mantle(u,z+.47).p.sub(p).normalize().negate()
  const n=V().crossVectors(long,mantle(u+.002,z).p.sub(p)).normalize()
  const eye=gauss((p.y-.165)/.017,(p.z-.196)/.021)
  if(eye>.316)continue
  const side=ramp(-.04,.04,p.x)-.5
  long.x+=side*r(0,.39);long.y+=r(-.22,.075)
  const neck=ramp(121,188,z)
  tuft(f,p,n,long,scaled(c,r(.69,1.379)),r(.00074,.00232),r(.005,.016)*(1-.496*neck),r(.072,.339))
 }
 h.bind(p=>p.z>.068?['chest','head',ramp(.083,.142,p.z)]:['hip','chest',ramp(-.091,.061,p.z)])
}


// The lids, both ears and the lower lip can move independently of
// the head. All highlights are local to the cornea.
function face(h){
 const {r,f}=h
 for(const s of [-1,1]){
  const e=eye(s),out=V(s*.73,.109,.69).normalize()
  const across=V().crossVectors(UP,out).normalize()
  const top=V().crossVectors(out,across)
  function lens(x,y,z){return e.clone().addScaledVector(across,x*.001).addScaledVector(top,y*.001).addScaledVector(out,z*.001)}
  f.grid(32,12,(u,v)=>{
   const a=TAU*u,t=PI*(1-v)*.5
   const c=palette([[0,0x0d0a12],[.36,0x140e13],[.57,0x754127],[.79,0x361a1a],[1,0x1d131c]],sin(t))
   return {p:lens(12.61*cos(a)*sin(t),11.93*sin(a)*sin(t),.1+8.41*cos(t)),c,a:[2]}
  },false,true)
  const rim=Array.from({length:25},(_,i)=>{
   const a=TAU*i/24
   return lens(12.54*cos(a),11.53*sin(a),1.01+1.7*sin(a))
  })
  f.sweep(rim,v=>.00127+.00041*sin(v*TAU),0x241322,{rows:28,sides:5})
  for(const [x,y,z,rad] of [[-3.46,4.52,7.44,1.69],[2.7,-5.31,7.41,.701]]){
   f.oval(lens(x,y,z),mm(rad,rad,rad),0xfff9df,{rows:4,cols:7,attr:tag(4)})
  }
  h.bind('eye'+s)
  f.grid(32,8,(u,v)=>{
   const a=TAU*u,t=sin(a)
   const z=1.77+2.21*t+.83*bell(v)-9.6*v**1.738
   const c=palette([[0,0x211521],[.25,0x38212a],[.653,0x65514c],[1,0x8c766a]],v)
   return {p:lens((12.1+8.46*v)*cos(a),(11.12+9.47*v)*t,z),c}
  },true,true)
  h.bind((p,u,v)=>['eye'+s,'head',ramp(.01,.8,v)])
  const a=ear(s)
  // Ear cup. A fine ochre lip turns over the darker inner bowl.
  const bowl=(u,v)=>{
   const angle=TAU*u,rho=sin(PI*v)
   const z=cos(PI*v),x=cos(angle),y=sin(angle)
   const p=a.clone().add(mm(s*(x*(15.1+3.46*y)*rho+6.84+7.82*y*rho+2*z),5.31+22.64*y*rho,2.1-9.16*x*rho+4.74*z+6.53*rho**4))
   const c=palette([[-1,bark],[-.47,0x553239],[-.22,0xc38963],[.18,0xedbe8d],[.46,0xc17b59],[.77,0xa65741],[1,0x553139]],z)
   return {p,c,a:[3]}
  }
  f.grid(22,14,bowl,s>0,true)
  for(let k=0;k<57;k++){
   const u=r(.005,.51),o=bowl(u,.48)
   tuft(f,o.p,V(.43*s,.691,.518).normalize(),V(s*(cos(u*TAU)+.11),sin(u*TAU),-.33),o.c,.000945,r(.0028,.0068))
  }
  h.bind('ear'+s)
  // The whiskers fan from the two pads, with a second short row
  // under the eye. No transparent cards at a grazing angle.
  for(let i=0;i<10;i++){
   const e=r(131,148),v=r(211,219),dy=r(-21,32),dz=r(-38,16),len=r(59,99)
   const path=[mm(s*18,e,v),mm(s*33,e+2,v+3),mm(s*(len*.68),e+dy*.71,v+3+dz*.31),mm(s*len,e+dy-5,v+dz)]
   f.sweep(path,v=>.00035*(1.-.91*v),i%3?0xeed6aa:0x492327,{rows:6,sides:3})
   f.oval(mm(s*r(21.3,25.4),e,v),mm(.64,.62,.94),0x48232c,{cols:5,rows:4})
  }
  f.sweep([mm(0,131.9,227),mm(s*6.4,130,225),mm(s*15,131,219),mm(s*18,133,211)],v=>.0012*(1-.69*v),0x361825,{rows:9,sides:4})
 }
 const velvet=0x9a5453
 f.oval(mm(0,145,226),mm(13.1,7.5,6.3),(u,v)=>tint(0x653538,0xe39c7c,ramp(.33,.9,v)),{cols:24,rows:12,warp:q=>q.x*=1+.39*q.y/.0075,attr:tag(3)})
 for(const s of [-1,1]){
  f.oval(mm(s*6.1,145.5,231.47),mm(3.35,1.65,1.12),0x381625,{rotate:Q().setFromAxisAngle(Z,s*.389),rows:6,cols:8})
 }
 f.sweep([mm(0,141,230),mm(0,137,229),mm(0,131,226)],.00083,0x5c2d31,{rows:4,sides:4})
 h.bind('head')
 f.oval(mm(0,128.8,209),mm(15.74,7.64,17),(u,v)=>tint(cream,velvet,ramp(.422,.704,v)),{cols:18,rows:11,attr:tag(3)})
 f.oval(mm(0,132.16,215),mm(10.47,2.34,9.43),0x361823,{cols:10,rows:5})
 h.bind('jaw')
}


// In rest space each limb runs along positive Z. The weighted mid-ring
// follows the bisection of the bend. Its width survives a deep crouch.
export const limbs=[
 {key:'fore',from:chest,y:.001,z:.002,x:.038,a:.078,b:.082,toes:4,foot:.044},
 {key:'hind',from:hip,y:-.002,z:0,x:.042,a:.092,b:.099,toes:5,foot:.064}
]
export function limbStations(o){return [-.018,0,o.a*.52,o.a,o.a+o.b*.48,o.a+o.b,o.a+o.b+.004]}
function limbsOn(h){
 const {r,f}=h
 for(const o of limbs)for(const s of [-1,1]){
  const rear=o.toes===5,id=o.key+s,sizes=limbStations(o)
  const sections=tab(sizes.map((z,i)=>[z,...(rear?
   [[9,11],[29,34],[37,44],[23,27],[18.5,20],[9,9],[4,4]]:
   [[7,8],[24,27],[23,27],[18,21],[12,14],[8,8],[3,4]])[i]]))
  function name(p){
   let i=0
   while(i<5&&p.z>sizes[i+1])i++
   return [id+i,id+(i+1),clamp((p.z-sizes[i])/(sizes[i+1]-sizes[i]))]
  }
  const edge=(u,v)=>{
   const a=TAU*u,z=mix(sizes[0],sizes[6],v),[x,y]=sections(z)
   const warm=bell(v/.95)
   const p=V(.001*x*cos(a),.001*y*sin(a),z)
   const c=palette([[0,bark],[.24,rear?0x74332c:0x9e4730],[.56,rufous],[.7,0x6d332b],[.94,0x291e28],[1,soot]],v)
   c.lerp(color(0xca7242),clamp(.371*warm+.14*cos(a)*s))
   return {p,c}
  }
  f.grid(17,21,edge,false,true)
  for(let i=0;i<133;i++){
   const u=r(),v=r(.06,.89),o=edge(u,v),n=V(cos(u*TAU),sin(u*TAU),0)
   tuft(f,o.p,n,Z,scaled(o.c,r(.79,1.35)),.00176,r(.004,.0121))
  }
  h.bind(name)
  // Soft pads taper into separate digits, with narrow curved nail tips.
  const length=o.foot*1000
  const pad=tab([[0,6,6],[.231,11,7],[.49,13.43,6],[.642,12,4],[.734,.9,.8]])
  f.grid(16,12,(u,v)=>{
   const z=.734*v,[x,y]=pad(z),a=u*TAU
   const c=tint(0x39202b,0x745050,.42+.36*sin(a))
   return {p:mm(cos(a)*x,1.11+sin(a)*y-1.42*v,length*z-3),c}
  },false,true)
  for(let i=0;i<o.toes;i++){
   const t=i/(o.toes-1)*2-1,per=abs(t)
   const x=t*14*s,z=length*(1.-per**2*.139)
   const path=[mm(x*.491,0,length*.34),mm(x*.79,1.83,length*.609),mm(x,1.28,z-5),mm(x*1.04,-1.7,z-2)]
   f.sweep(path,v=>.00184+.00177*bell(v+.092),v=>tint(0x422329,0x7d4a47,v),{rows:6,sides:6,attr:tag(3)})
   f.sweep([path[2],mm(x*1.076,.37,z),mm(x*1.1,-3.39,z+3.45),mm(x*1.1,-6.69,z+3.77)],v=>.00203*(1-.934*v),0xb59572,{rows:4,sides:5})
  }
  h.bind('paw'+id)
 }
}
// A broad, tapered, combed tail. The tip is light enough to change
// heading after launch without dragging the entire body around.
export const brushRoot=mm(0,127,-141),brushN=12,seg=.478/brushN
function brush(h){
 const {r,f}=h
 const width=[[0,.019],[.091,.028],[.292,.042],[.551,.048],[.729,.052],[.893,.044],[.967,.029],[1,.003]]
 const sample=(u,v)=>{
  const a=u*TAU,k=spline(width,v),x=cos(a),y=sin(a)
  const c=palette([[0,bark],[.19,0x704138],[.474,0x4c3030],[.646,0x33262b],[.879,0x271f2b],[.937,0x593a34],[1,0xdeb785]],v)
  c.lerp(color(0xd57846),.27*ramp(-.433,-.98,y)*ramp(.891,.643,v))
  const p=V(x*k,y*k*(.678+.246*ramp(.387,0,v)),-.478*v)
  return {p,c}
 }
 f.grid(20,41,sample,true,true)
 for(let i=0;i<1174;i++){
  const u=r(),v=r(.013,.997),{p,c}=sample(u,v)
  const n=V(cos(u*TAU),sin(u*TAU),0)
  const along=V(r(-.214,.214),r(-.086,.278),-1)
  tuft(f,p,n,along,scaled(c,r(.67,1.472)),r(.0012,.0038),r(.013,.043),r(.14,.462))
 }
 h.bind(p=>{
  const q=clamp(-p.z/seg,0,brushN),i=min(brushN-1,Math.floor(q))
  return ['tail'+i,'tail'+(i+1),q-i]
 })
}
export function flyingCoat(set){
 const body=new Hide(),root=group(set.scene)
 root.name='Indian giant flying squirrel'
 torso(body);face(body);limbsOn(body);brush(body)
 const {skin,bones}=body.finish(set,root)
 return {skin,bones,root}
}

