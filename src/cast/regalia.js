// Bind the pleats to either leg, the tied band to the hips, and the
// draped pectoral to the ribs. Nothing follows the camera or the view.
import * as T from 'three'
import {V,Q,PI,TAU,sin,cos,max,abs,pow,ramp,mix,tint,scaled} from '../math.js'
import {Form} from '../form.js'
import {crossSection} from './conform.js'
import {casts,CAST} from '../film/light.js'
import {bronze,gilt,rim,white,emboss,enamel} from './masks.js'

const weave=()=>[0,.13,0,1]
const band=(f,centre,axis,r,h,c,heavy=1,guard)=>{
 const direction=axis.clone().normalize(),path=(d)=>centre.clone().addScaledVector(direction,d)
 const fit=crossSection(f.skin,centre,direction,r,h+8)
 const strip=(y,size,gauge,dye,attr)=>{
  f.sweep([path(y-size),path(y),path(y+size)],v=>gauge+1.66*heavy*sin(v*PI),
   (u,v)=>scaled(dye,.951+.072*cos(u*TAU*13.)),{sides:20,rows:4,attr,modify:(p,u,v,d)=>{
    const offset=3.8+(gauge-r)*1.62+1.71*heavy*sin(v*PI)
    const k=fit(p,offset)
    if(!k)return
    if(guard){
     const [j,w]=k
     const accept=j.map(i=>guard.test(f.bones[i].name))
     const t=w.reduce((q,v,i)=>q+(accept[i]?v:0),0)
     // A ray in the armpit can meet the ribs. Keep this part of the
     // bangle on the arm, even if an extra shoulder is moving behind it.
     if(t<.49){
      p.copy(path(y-size+2*v*size)).addScaledVector(d,(r*1.221+offset)/d.length())
      return
     }
     for(let i=0;i<4;i++)w[i]=accept[i]?w[i]/t:0
    }
    f.bindings.set(f.count,k)
   }})
 }
 strip(0,h,r,c,weave)
 for(const s of [-1,1]){
  strip(h*s*.83,4.7*heavy,r+3.1*heavy,gilt,emboss)
  strip(h*s*.602,1.48*heavy,r+2.01*heavy,rim,emboss)
 }
}

function silk(f,a,stitch){
 const {kind,wrapColor,sash,gem}=a
 for(const s of [-1,1]){
  const k=s===1?'L':'R'
  // The cut rises on the inside of the leg, below a wide, separate fold
  // that covers the split when the thigh swings across the centre line.
  const fold=(u,v)=>{
   const angle=(u-.25)*TAU,x=sin(angle),z=cos(angle)
   const inner=ramp(-.31,-.97,x),outside=ramp(.23,.94,x)
   const cut=437+77*inner-25*outside+19*z+13*cos(angle*3.1+.488)
   const low=cut+(kind===1?20:kind===2?-20:0)
   const h=mix(low,793,v)
   const phase=5.1*PI*v+angle*3.16+.91*x+.479*sin(angle*2.7+v*1.6)
   const tuck=10*sin(phase)+5*cos(phase*1.89+angle)+3*sin(13*angle+v*4.)
   const pocket=sin(PI*v)
   const span=mix(134,157,ramp(.06,.537,v))+11*pocket-49*ramp(.453,.97,v)
   const radius=span+tuck*(.23+.672*pocket)+10
   const y=h+(12.5*sin(phase)+6*sin(angle*5.17-2*v))*pocket
   const p=V(s*(153-39*v+x*radius),y,31+z*(radius+17*v+9)+11*v)
   return {p,tuck,angle}
  }
  f.grid(48,27,(u,v)=>{
   const {p,tuck,angle}=fold(u,v)
   const selvedge=ramp(.202,.063,v)
   const c=scaled(tint(wrapColor,sash,selvedge),.817+.0099*tuck+.103*sin(angle*8.-v*4.92))
   return {p,c,uv:[u*2,v],a:weave()}
  },s===-1,true)
  for(const [h,width] of [[.016,5],[.049,2.4],[.086,1.9]]){
   f.sweep(Array.from({length:44},(_,j)=>fold(j/44,h).p),width,h===.049?rim:gilt,{closed:true,rows:54,sides:5,attr:emboss})
  }
  stitch('thigh'+k,'hipHalf'+k,'hips',(x,y,z)=>{
   const high=ramp(556,798,y),inside=ramp(169,22,x*s)
   const waist=ramp(718,795,y)*.57,half=high*(.409+.331*inside)*(1.-waist)
   return [1-half-waist,half,waist]
  })
 }
 // A diagonal cummerbund follows the protruding belly. The lower edge
 // is gathered below the knot, leaving no horizontal cut through the body.
 const trace=crossSection(f.skin,V(0,796,76),V(0,1,0),284,162)
 const bandAt=(u,v,off=0)=>{
  const t=u*TAU,x=sin(t),z=cos(t),front=ramp(-.331,.977,z),back=ramp(.07,-.98,z)
  const ripples=sin(t*.946+v*17.65+.43*x)+.43*sin(v*37+3*t)
  const y=mix(622-54*front-7*back+22*x,908-7*back+7*x+8*cos(t*2),v)+8*ripples
  const side=368-68*v+6*ripples
  const radius=mix(213,239,front)+8*ripples*front+57*front*v
  const p=V((side+off)*x,y,46+(radius+off)*z+11*v)
  if(v>.561){
   const b=p.clone()
   b.z+=46*ramp(.621,.967,v)
   const ref=trace(b,3.8+off+2.17*ripples+7*(1.-ramp(.752,1.,v)))
   if(ref)p.lerp(b,ramp(.561,.983,v))
  }
  return p
 }
 f.grid(68,23,(u,v)=>{
  const p=bandAt(u,v)
  const q=.83+.136*sin(v*18.147+TAU*u)+.096*cos(v*21.84-TAU*u)
  return {p,c:scaled(sash,q),a:weave()}
 },false,true)
 for(const [h,w] of [[.021,5],[.078,2.7],[.921,3],[.978,4]]){
  f.sweep(Array.from({length:48},(_,j)=>bandAt(j/48,h,1)),w,gilt,{rows:72,sides:6,closed:true,attr:emboss})
 }
 const belt=(u,y=0,z=0)=>bandAt(u,.556,12+z).add(V(0,y,0))
 f.grid(72,7,(u,v)=>({p:belt(u,(v-.5)*68,3*sin(v*PI)),c:scaled(bronze,.819+.211*sin(PI*v)),a:emboss()}),false,true)
 for(const h of [-31,31])f.sweep(Array.from({length:52},(_,j)=>belt(j/52,h,2)),4.36,rim,{rows:76,sides:6,closed:true,attr:emboss})
 for(let i=0;i<34;i++){
  const p=belt(i/34,0,4)
  f.oval(p,[12,15,12],i%2?gilt:white,{cols:8,rows:5,attr:emboss})
  if(i%2===0)f.oval(belt(i/34,0,12),8.35,gem,{cols:8,rows:5,attr:enamel})
 }
 const flower=belt(0,0,17)
 for(let j=0;j<10;j++){
  const angle=j*TAU/10
  f.oval(flower.clone().add(V(41*sin(angle),41*cos(angle),7)),[13,23,9],gilt,{rotate:Q().setFromAxisAngle(V(0,0,1),-angle),attr:emboss,rows:5,cols:8})
 }
 f.oval(flower,[42,42,23],rim,{attr:emboss})
 f.oval(flower.clone().add(V(0,1,16)),[28,30,17],gem,{attr:enamel,cols:10,rows:6})
 stitch('hips','spine','spine',(x,y,z)=>{
  const t=ramp(687,860,y)*.821
  return [1-t,t,0]
 })
}
function necklet(f,a,stitch){
 // The shoulders carry a plait of three differently hanging strands.
 const {sash}=a
 const knot=(u,t=0,h=0)=>{
  const z=cos(u),x=sin(u)
  const lower=max(z,0)**3
  const rad=236+9*t
  return V(x*(199+23*t),1402-206*lower-39*t-39*z+h,44+rad*z+22*lower)
 }
 for(let layer=0;layer<3;layer++){
  const size=layer===1?3.4:5.7
  f.sweep(Array.from({length:52},(_,j)=>knot(TAU*j/52,layer)),size,layer===0?sash:gilt,{closed:true,rows:70,sides:6,attr:layer===0?weave:emboss})
  if(layer===1)continue
  const n=layer===0?57:32
  for(let i=0;i<n;i++){
   const t=i*TAU/n,p=knot(t,layer),c=layer===0?i%3?0x57251b:rim:i%2?gilt:bronze
   f.oval(p,layer===0?[12,15,12]:[22,21,17],c,{cols:8,rows:5,attr:layer&&i%2===0?emboss:weave})
   if(layer===2&&cos(t)>.391){
    const x=sin(t),z=cos(t),tip=p.clone().add(V(25*x,-98+25*abs(x),38*z))
    f.sweep([p,p.clone().add(V(8*x,-36,8*z)),tip],v=>max(.26,18*pow(1-v,.681)),(u,v)=>tint(0xa56638,white,ramp(.03,.78,v)),{rows:8,sides:7})
   }
  }
 }
 stitch('chest','spineMid','spine',(x,y,z)=>{
  const low=ramp(1288,1034,y)
  return [1.-low*.399,low*.282,low*.117]
 })
}
function nails(f,stitch,k,s,kind){
 const fingers=[
  ['index',[579,904,396],[-2,-21,20]],['middle',[605,873,377],[4,-22,17]],
  ['ring',[618,866,346],[9,-26,12]],['pinky',[613,869,310],[5,-20,9]],
  ['thumb',[511,948,356],[-7,-17,26]]
 ]
 for(const [name,base,ray] of fingers){
  const at=V(...base);at.x*=s
  const d=V(...ray);d.x*=s
  const knuckle=at.clone().addScaledVector(d,.91)
  const tip=knuckle.clone().addScaledVector(d,kind===1?1.67:1.04).add(V(-s*(kind===1?26:14),-3,-7))
  const path=[at.clone().addScaledVector(d,.23),knuckle,tip]
  f.sweep(path,v=>max(.4,(kind===1?9.73:8.451)*pow(1.-v,.729)),(u,v)=>tint(0x482b2c,0xf2bc73,v*.94),{rows:7,sides:6})
  stitch(name+'3'+k)
 }
}
export function armlets(f,a,s,k,stitch){
 const origin=V(s*411,1115,49),axis=V(s*135,-135,199).normalize()
 const at=d=>origin.clone().addScaledVector(axis,d)
 band(f,at(223),axis,64,35,a.sash,.91)
 band(f,at(167),axis,78,11,bronze,.82)
 stitch('foreArmTwistB'+k)
 nails(f,stitch,k,s,a.kind)
 const arm=V(s*211,1347,39),along=origin.clone().sub(arm)
 band(f,arm.clone().addScaledVector(along,.598),along,109,23,bronze,1,/upperArm|elbow|shoulderHalf/)
 stitch('upperArm'+k)
}
function anklets(f,a,k,s,stitch){
 const p=V(s*215,114,-23),d=V(s*.106,-1,-.068)
 band(f,p,d,73,21,a.sash,.71)
 stitch('shin'+k)
 for(let i=0;i<4;i++){
  const x=s*(181+25*i),z=145-27*(i/3)**2
  const tip=V(x+s*(i-1)*11,7,z+(a.kind===1?61:32))
  f.sweep([V(x,18,z-32),V(x,22,z-6),V(x,19,z+14),tip],v=>[13*pow(1.002-v,.639),10*pow(1.002-v,.483)],
   (u,v)=>tint(0x463032,0xf8c678,v),{rows:9,sides:8,up:V(1,0,0)})
 }
 stitch('toe'+k)
}

export function loom(actor,rig,material,alter,body){
 const f=new Form(),indices=[],weights=[]
 f.skin=body;f.bindings=new Map();f.bones=rig.bones
 const bone=new Map(rig.bones.map((q,i)=>[q.name,i]))
 const stitch=(a,b=a,c=b,profile)=>{
  const i=bone.get(a),j=bone.get(b),k=bone.get(c)
  if(i==null||j==null||k==null)throw Error('Missing costume anchor '+[a,b,c].join(' '))
  for(let n=indices.length/4;n<f.count;n++){
   const fixed=f.bindings.get(n)
   if(fixed){
    indices.push(...fixed[0]);weights.push(...fixed[1])
    continue
   }
   const [u,v,w]=profile?profile(f.p[n*3],f.p[n*3+1],f.p[n*3+2]):[1,0,0]
   indices.push(i,j,k,0);weights.push(u,v,w,0)
  }
 }
 return {f,stitch,finish(){
  const p=V()
  for(let i=0;i<f.p.length;i+=3){
   p.fromArray(f.p,i).multiplyScalar(.001)
   if(alter)alter(p)
   p.toArray(f.p,i)
  }
  const geo=f.geometry()
  geo.setAttribute('skinIndex',new T.Uint16BufferAttribute(indices,4))
  geo.setAttribute('skinWeight',new T.Float32BufferAttribute(weights,4))
  const mesh=casts(new T.SkinnedMesh(geo,material),CAST)
  mesh.frustumCulled=false;mesh.bind(rig,new T.Matrix4())
  actor.root.add(mesh)
  return mesh
 }}
}
export function regalia(actor,rig,light,a,alter,values){
 const mat=light.mat('Forest cloth '+a.kind,{character:true,cavity:false,
  double:true,values,declarations:'uniform vec3 spark;',
  surface:`
   actor=1.;wrap=.11;castBias=.235;
   if(vA.w>.5){
    vec2 loom=uv*vec2(4.,2.);
    vec2 repeatUV=loom*vec2(7.,11.);
    repeatUV.x+=.5*mod(floor(repeatUV.y),2.);
    float edge=max(fwidth(repeatUV.x),fwidth(repeatUV.y));
    vec2 k=fract(repeatUV)-.5;
    float bud=(1.-smoothstep(.064,.061+max(.04,edge),length(k*vec2(1.23,.83))))*(1.-smoothstep(.21,.51,edge));
    base=mix(fabric(base,loom),vec3(.764,.373,.065),.764*bud);
    velvet=.292;gloss=.086;shine=34.;
   }else{
    float tooth=1.-vA.x;
    metal=vA.x;gloss=.103+.219*metal;shine=41.+61.*metal;
    base*=.917+.124*noise2(uv*vec2(132.,69.));
    glow+=spark*.033*vA.z;
   }`
 })
 const {f,stitch,finish}=loom(actor,rig,mat,alter,a.body)
 silk(f,a,stitch)
 necklet(f,a,stitch)
 for(const s of [-1,1]){
  const k=s===1?'L':'R'
  armlets(f,a,s,k,stitch)
  anklets(f,a,k,s,stitch)
 }
 finish()
 return mat
}
