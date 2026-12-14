// The orchard birds share the peafowl clip set. Refit the contour,
// flight feathers and feet in the skeleton's bind space, in metres.
import * as T from 'three'
import {Form,updateNormals} from '../form.js'
import {V,Q,X,UP,TAU,sin,cos,min,max,sqrt,abs,ramp,mix,clamp,spline,tint,rand,bell} from '../math.js'
import {CAST,casts} from '../film/light.js'

const surface=`
 actor=.48;castBias=.104;wrap=.25;velvet=.131;gloss=.062;shine=63.;translucency=.11;
 float tag=vA.x;
 float facing=abs(dot(N,V));
 float glimmer=1.-facing;
 // Blue-green structural colour. The little breast feathers have a
 // different angle at the edge and catch the sky in separate crescents.
 if(tag<.5){
  vec2 q=vec2(uv.x*mix(14.,42.,smoothstep(.735,.545,vLocal.y)),uv.y*53.);
  q.x+=.5*floor(q.y);
  vec2 f=fract(q)-.5;
  float crescent=1.-smoothstep(.04,.115,abs(f.y+.67*f.x*f.x-.221));
  float detail=1.-smoothstep(.29,.83,fwidth(q.y));
  float l=.127*(rnd(floor(q))-.5)+.182*crescent;
  base*=1.+l*detail;
  vec3 sheen=vec3(.012,.148,.148)*(.27+.67*glimmer);
  base+=sheen*min(1.,base.b*3.1)*(.51+detail*l);
  metal=.168;velvet=.226;
 }else if(tag<1.5){
  // The white cheek and brow wrap over the skull. Leave the blue
  // stripe from the gape to the ear continuous below the eye.
  vec2 q=vec2(vLocal.z-.252,vLocal.y-.971);
  float mask=1.-smoothstep(.92,1.,length((q-vec2(-.008,.009))*vec2(14.2,38.)));
  mask*=smoothstep(-.003,.002,q.y+.103*q.x+sq(q.x)*1.3);
  float cheek=(1.-smoothstep(.88,1.,length((q+vec2(.01,.020))*vec2(18.,66.))))*smoothstep(-.013,.019,-q.x);
  float k=1.-smoothstep(.83,1.,length(q*vec2(37.,53.)));
  base=mix(base,vec3(.87,.884,.789),max(cheek,mask));
  base=mix(base,vec3(.008,.015,.022),k);
  base*=1.+.118*(field(vLocal.yz*vec2(515.,204.)).g-.51);
 }else if(tag<2.5){
  shine=94.;gloss=.21;velvet=.0;
  if(vA.y>.5)glow=vec3(.87,1.,1.);
 }else if(tag<3.5){
  float t=uv.y*19.;
  base*=.98+.081*sin(t*6.283)*(1.-smoothstep(.19,.62,fwidth(t)));
  wrap=.15;gloss=.03;
 }else{
  // Quill, fine oblique barbs, central ridge and soft fraying.
  float x=uv.x*2.-1.,y=uv.y;
  float axis=abs(x);
  float phase=(y-.041*axis)*vA.y;
  float barb=.5+.5*sin(phase*6.283+.87*sin(phase*1.38));
  float def=1.-smoothstep(.21,.76,fwidth(phase));
  float quill=(1.-smoothstep(.018,.052+fwidth(x),axis))*(1.-smoothstep(.56,.88,y));
  if(tag<4.5){
   float spread=x*.79;
   vec2 q=vec2(spread,(y-.807)/vA.z);
   float e=length(q*vec2(1.38,1.08));
   vec3 emerald=mix(vec3(.015,.133,.137),vec3(.109,.201,.064),y);
   base=mix(base,emerald,.49);
   base=mix(base,vec3(.016,.256,.144),1.-smoothstep(.91,1.03,e));
   base=mix(base,vec3(.565,.292,.049),1.-smoothstep(.742,.849,e));
   base=mix(base,vec3(.019,.348,.391),1.-smoothstep(.581,.642,e));
   float eye=length(vec2(q.x*1.75,(q.y-.034)*1.22));
   eye+=.173*exp(-69.*q.x*q.x)*smoothstep(.05,.46,q.y);
   base=mix(base,vec3(.008,.052,.223),1.-smoothstep(.474,.567,eye));
   base=mix(base,vec3(.005,.007,.029),1.-smoothstep(.314,.387,eye));
   metal=.3;gloss=.13;
  }
  if(tag>5.5){
   float band=y*6.31-.258*axis;
   base*=.54+.46*smoothstep(-.49,.19,sin(6.283*band));
  }
  base*=1.+.38*(barb-.46)*def-.20*axis;
  base=mix(base,base*1.21+vec3(.107,.067,.027),.64*quill);
  base+=vec3(.016,.061,.046)*glimmer*vA.w;
  velvet=.31;translucency=.256;
 }
`
function cloth(){
 const f=new Form(),indices=[],weights=[]
 const bind=(a,b=a,mix=0,tag=0)=>{
  for(let i=indices.length/4;i<f.count;i++){
   const k=3*i,x=f.p[k],y=f.p[k+1],z=f.p[k+2]
   const v=typeof mix==='function'?mix(x,y,z):mix
   indices.push(a,b,0,0);weights.push(1-v,v,0,0)
   if(!f.a[i*4])f.a[i*4]=tag
  }
 }
 const finish=()=>{
  const g=f.geometry()
  g.setAttribute('skinIndex',new T.Uint16BufferAttribute(indices,4))
  g.setAttribute('skinWeight',new T.Float32BufferAttribute(weights,4))
  return g
 }
 return {f,bind,finish,indices,weights}
}
function shape(near){
 const {f,bind,finish,indices,weights}=cloth()
 const rng=rand(319)
 // Vent through nape to crown in one loft. The keel of the chest
 // runs out in front of the thighs. The neck rises in an S.
 const stations=[
  [.289,.009,-.082,-.081],[.302,.067,-.181,.065],[.34,.108,-.268,.176],
  [.423,.139,-.358,.261],[.481,.141,-.394,.304],[.54,.132,-.348,.321],
  [.598,.114,-.205,.327],[.635,.099,.009,.328],[.672,.078,.115,.325],
  [.736,.058,.169,.302],[.812,.046,.16,.266],[.863,.042,.153,.245],
  [.915,.043,.144,.247],[.94,.054,.14,.296],[.972,.0615,.141,.32],
  [1,.056,.152,.306],[1.019,.042,.177,.276],[1.03,.024,.191,.251],
  [1.035,.0002,.218,.221]]
 const profile=[1,2,3].map(i=>stations.map(s=>[s[0],s[i]]))
 const rows=near?64:30
 f.grid(near?36:20,rows,(u,v)=>{
  const y=mix(.289,1.035,v),r=spline(profile[0],y),lo=spline(profile[1],y),hi=spline(profile[2],y)
  const x=sin(u*TAU)*r,z=mix(lo,hi,.5+.5*cos(u*TAU))
  let coat=tint(0x24212c,0x715439,ramp(.33,.51,y))
  coat.lerp(tint(0x4e5e37,0x48835e,ramp(-.27,.1,z)),ramp(.465,.616,y))
  const neck=tint(0x113c71,0x055caa,ramp(.41,.772,y))
  neck.lerp(tint(0x06465d,0x287a7a,ramp(.92,1.024,y)),ramp(.253,.133,z)*ramp(.62,.85,y))
  neck.multiplyScalar(.746+.302*cos(u*TAU)*.47+.234*ramp(.971,1.027,y))
  const bib=max(ramp(.589,.662,y),ramp(.36,.411,y)*ramp(.137,.206,z))
  coat.lerp(neck,bib)
  return {p:V(x,y,z),c:coat,a:[ramp(.892,.928,y),0,0,0]}
 },false,true)
 for(let i=0;i<f.count;i++){
  const y=f.p[i*3+1],z=f.p[i*3+2],tail=ramp(-.18,-.34,z)
  const a=ramp(.515,.72,y),b=ramp(.642,.829,y),c=ramp(.81,.939,y)
  f.a[i*4]=ramp(.892,.928,y)
  if(tail){f.a[i*4]=0;f.rgb[i*3+1]*=1.38}
  if(y<.546){indices.push(0,4,0,0);weights.push(1-tail,tail,0,0)}
  else{indices.push(0,1,2,3);weights.push(1-a,a*(1-b),a*b*(1-c),a*b*c)}
 }
 // A fine horn beak, darker culmen and a separate lower mandible.
 for(const lower of [false,true]){
  const curve=lower?[[0,.95,.267],[0,.944,.325],[0,.939,.348],[0,.941,.363]]:
   [[0,.966,.281],[0,.961,.324],[0,.955,.353],[0,.942,.371]]
  f.sweep(curve,v=>[.001+(lower?.009:.015)*(1-v*v),.001+.027*(1-v**1.5)],
   (u,v)=>tint(lower?0x93786a:0xe6cc9f,0x393037,ramp(.528,.944,v)+.05*cos(TAU*u)),
   {up:UP,rows:near?9:5,sides:near?12:7})
 }
 for(const s of [-1,1]){
  const cx=.0586*s
  f.oval([cx,.972,.253],[.0076,.0133,.0148],(u,v,p,d)=>tint(0x141016,0x753a12,clamp(.16-d.y)),{cols:near?17:8,rows:near?13:5,attr:()=>[2,0,0,0]})
  if(near){
   f.oval([cx+.0054*s,.9735,.2548],[.0036,.0099,.0095],0x080811,{attr:()=>[2,0,0,0]})
   f.oval([cx+.0085*s,.9771,.258],[.0014,.00265,.0025],0xf3ffff,{cols:8,rows:6,attr:()=>[2,1,0,0]})
   f.sweep([[.054*s,.966,.233],[.06*s,.983,.241],[.062*s,.987,.254],[.055*s,.974,.271]],v=>.0022*bell(v),0x112027,{sides:5,rows:8})
   f.oval([.017*s,.969,.32],[.0042,.0023,.0054],0x5c4237,{cols:9,rows:6})
  }
 }
 // Fans of emerald tips on long, almost bare filaments.
 const n=near?15:7
 for(let i=0;i<n;i++){
  const r=i/(n-1)*2-1,sz=rng(.91,1.05)
  const root=V(r*.015,1.015,.207+rng(-.006,.006))
  const tip=V(r*.077,1.151-.028*abs(r)**1.37+.079*(sz-1),.124-.023*r*r+.016*cos(i*2.7))
  const middle=root.clone().lerp(tip,.55);middle.z+=.013
  f.sweep([root,middle,tip],v=>.00128-.00054*v,0x372c2b,{rows:4,sides:4})
  f.grid(near?6:3,near?7:4,(u,v)=>{
   const p=tip.clone().lerp(middle,(1-v)*.603)
   const r1=.0143*sz*sqrt(bell(v))*(2*u-1)*(.31+v)
   p.x+=r1;p.z+=r1*r*1.03-.006*bell(u)*bell(v)
   p.y+=v*.01
   const c=tint(0x112b34,0x278970,ramp(.17,.79,v)).lerp(tint(0x07549a,0x091746,ramp(.13,.75,abs(u-.5)*2)),ramp(.36,.46,v)*ramp(.96,.85,v))
   return {p,c,a:[5,16,0,1]}
  })
 }
 bind(3,3,0,1)
 limbs(f,bind,near)
 train(f,bind,near,rng)
 return finish()
}


function limbs(f,bind,near){
 for(const sign of [-1,1]){
  const shin=sign<0?7:10,x=sign*.085
  // Feathered thighs, narrowing over the hock.
  f.sweep([[x*.75,.404,-.009],[x*.87,.323,-.024],[x,.245,-.071],[x,.207,-.093]],
   v=>[.010+.054*(1-v**1.36),.015+.086*(1-v**1.6)],
   (u,v)=>tint(tint(0x1d1b27,0x423742,cos(u*TAU)),0x514249,v*.61),
   {rows:near?12:5,sides:near?14:7,up:X})
  bind(0,shin,(x,y)=>ramp(.366,.217,y))
  const foot=shin+1
  f.sweep([[x,.25,-.084],[x,.202,-.094],[x,.145,-.079],[x,.068,-.055],[x,.026,-.036],[x,.019,-.02]],
   v=>.012-.0026*bell(v)+.0039*bell(v*5)+.0034*bell((v-.63)*2.8),
   (u,v)=>tint(0x6a5654,0xab8b6a,.46+.38*cos(TAU*(u-.176))),
   {rows:near?16:7,sides:near?9:5,up:X})
  bind(shin,foot,(x,y)=>ramp(.208,.038,y),3)
  for(const [side,z] of [[-.052,.089],[.004,.129],[.06,.076],[.017,-.136]]){
   const start=V(x,.021,-.035)
   const tip=V(x+sign*side,.0119,z),knuckle=start.clone().lerp(tip,.42);knuckle.y=.016
   f.sweep([start,knuckle,tip],
    v=>.0086-.0041*v+.0016*bell(v*2)+.001*bell((v-.62)*2.48),
    (u,v)=>tint(0xa4866c,0x554341,v*.77),
    {sides:near?7:4,rows:near?9:4,up:UP})
   if(near){
    const claw=tip.clone().lerp(start,-.19);claw.y=.0089
    f.sweep([tip,claw.clone().lerp(tip,.5).setY(.0128),claw],v=>.0051*(1-v)+.0001,0x3f3538,{rows:4,sides:5})
   }
  }
  bind(foot,foot,0,3)
 }
}
function train(f,bind,near,rng){
 const quills=near?[7,7,6,5,4,3]:[7,6,5]
 for(const [layer,count] of quills.entries()){
  const row=layer/(quills.length-1)
  for(let i=0;i<count;i++){
   const k=i/(count-1)*2-1
   const len=.966-.515*row-.069*k*k+rng(-.043,.042)
   const tinting=tint(0x304827,0x608639,rng(.13,.96))
   const arc=rng(-.018,.018)
   f.grid(near?6:4,near?19:8,(u,v)=>{
    const x=(u*2-1)*(.059+(near?.009:.019)*row)*min(ramp(.0,.47,v)+.61,1)*sqrt(ramp(1.0,.876,v))
    const z=-.303-v*len
    const a=clamp((-z-.303)/.97)
    const p=V((.054+.151*sqrt(v)-.028*row)*k+x+arc*bell(v),
      .079+.399*(1-a)**1.42+.088*row+.006*bell(u)-.101*k*k*(.47+.53*bell(v))*(1-.78*a)-k*x*.61,
      z-.029*x)
    return {p,c:tinting,a:[4,122*len,.0607/len,1]}
   },true)
  }
 }
 bind(4,5,(x,y,z)=>ramp(-.384,-.95,z))
}

// Coordinates for a folded and open wing share the same quill roots.
// During the recovery stroke the wrist folds first, then the feathers
// follow it. Geometry is also used in the animated shadow map.
function primaries(near){
 const {f,bind,finish}=cloth(),open=[],rng=rand(472)
 for(const s of [-1,1]){
  // first layer is a continuous mantle underneath the feathers
  for(const [layer,count,reach] of [[0,1,.29],[1,near?18:12,.48],[2,near?13:8,.278],[3,near?11:6,.186],[4,near?10:5,.136]]){
   for(let i=0;i<count;i++){
    const t=i/max(1,count-1),outer=ramp(.43,.88,t),tip=.89+.11*bell(t)
    const vane=layer>0
    const color=layer===1?tint(0x252031,0xbd612e,ramp(.43,.52,t)):layer===2?tint(0x624332,0x4a4540,t):layer===3?tint(0x968166,0x8e613b,t):tint(0x355244,0x697642,t)
    color.multiplyScalar(rng(.86,1.076))
    const fall=rng(-.011,.008)
    f.grid(vane?near?6:4:near?14:9,near?10:6,(u,v)=>{
     const width=layer===1?.051:.038
     const w=vane?(2*u-1)*width*(near?1:1.55)*(.377+.623*sqrt(bell(v*.75)))*sqrt(ramp(1.,.796,v)):0
     const a=vane?t:u
     const d=layer===0?.89:reach/.48
     const w01=vane?clamp(t+w*2.35):a
     const middle=bell(w01),feather=vane?.006*bell(u)-.006*u:0
     // Folded quills go down the back in tight, overlapping rows.
     const y=.573+.028*middle-.041*a-.054*(1-middle)-v*(.105+.071*middle-.042*a)*(.56+.44*d)
     const z=.207-.358*a-.326*v*d*tip-.077*v+.026*middle-w-fall
     const widthFactor=1-.334*ramp(.032,.219,z)-.264*ramp(-.204,-.517,z)
     const x=(.099+.041*bell(v*.813+.123)+.017*middle+.007*layer+feather)*widthFactor
     const folded=V(s*x,y+fall+w*.414,z)
     // The first row fans into long copper primaries. Shorter barred
     // feathers hide the bases of the flight feathers on the upper side.
     const stem=.029+.278*a,span=stem+(reach*(.173+.819*outer)+.046)*v*tip
     const back=-.064-.099*middle+.099*a-v*(.064+reach*(.82-.843*outer+.158*middle))
     const h=.026*middle+.032*bell(v)+.011*layer-.058*v*v+feather
     open.push(span+w*(1-.758*outer),h,back+w*outer+fall)
     return {p:folded,c:color,a:[layer===2||layer===3?6:5,reach*191+.1,0,layer===4?1:.17]}
    },s<0)
   }
  }
 }
 bind(0)
 const geometry=finish()
 return {geometry,open:Float32Array.from(open),folded:new Float32Array(geometry.attributes.position.array)}
}
const skins=[]
function template(near){
 const k=+near
 return skins[k]??={body:shape(near),flight:primaries(near)}
}
export class Plumes{
 constructor(a,light){
  const high=template(true),low=template(false)
  const mat=light.mat('Mayura',{double:true,cavity:false,surface})
  for(const [i,m] of a.mesh.entries()){
   m.material=mat
   m.geometry=(i===0?high:low).body
  }
  const main=a.mesh[0]
  this.flight=high.flight
  const quills=this.quills=new T.SkinnedMesh(high.flight.geometry.clone(),mat)
  quills.bind(main.skeleton,main.bindMatrix)
  for(const key of ['position','normal'])quills.geometry.attributes[key].setUsage(T.DynamicDrawUsage)
  quills.frustumCulled=false;casts(quills,CAST);main.parent.add(quills)
  // All primaries use joint 0. Enclose every flap and shake in bind
  // space, including the lateral arc and the raised shoulder. Either
  // rotated component is bounded by |arm| + |wrist| + |height|.
  const {folded,open}=this.flight
  const box=new T.Box3(),p=V()
  for(let i=0;i<open.length;i+=3){
   const x=open[i],span=abs(x)+abs(open[i+1]),arc=.143*abs(x)
   const width=.08+span+arc,z=.163+open[i+2]
   const fx=folded[i],fy=folded[i+1],fz=folded[i+2]
   box.expandByPoint(p.set(fx-arc,fy,fz-.76*arc))
   box.expandByPoint(p.set(fx+arc,fy+.075,fz+.76*arc))
   box.expandByPoint(p.set(-width,.511-span,z-.76*arc))
   box.expandByPoint(p.set(width,.586+span,z+.76*arc))
  }
  box.expandByScalar(.001)
  quills.deformation={joint:0,box,flush:()=>this.flush(),deferred:false}
  this.rest=true
  this.wing=0
 }
 step(a,g,t){
  const path=g.path
  // Turn in the horizontal plane of the trunk (local Z in this rig).
  a.rig.Throat.rotateZ(g.listen*.25)
  a.rig.Head.rotateZ(g.listen*.84)
  const u=path?clamp((t-path.begin)/path.duration):0
  // A leg trails from the hock, rather than telescoping. The foot
  // bones are siblings of the shins, so turn the ankle as well.
  const tuck=ramp(.054,.265,u)*ramp(.861,.648,u)
  const reach=bell((u-.704)/.227)
  if(tuck>0||reach>0){
   const b=a.rig
   for(const side of ['L','R']){
    const s=side==='L'?-1:1
    const shin=b['Shin_'+side],foot=b['Foot_'+side]
    const sweep=tuck*(1.042+.157*s)-reach*(.367+.056*s)
    const rot=Q().setFromAxisAngle(X,sweep)
    const knee=shin.position
    knee.z+=tuck*.022
    knee.y+=tuck*(.024+.014*s)
    foot.position.sub(knee).applyQuaternion(rot).add(knee)
    shin.quaternion.premultiply(rot)
    foot.rotateX(tuck*(1.44+.089*s)-reach*.202)
   }
   b.Head.rotateX(.124*tuck-.076*reach)
   b.TrainTip.rotateX(-.136*tuck+.067*reach)
  }
  const spread=ramp(.003,.128,u)*ramp(.999,.842,u)
  const shake=a.active==='shake'?.063*a.actions.shake.getEffectiveWeight()*bell(a.actions.shake.time/1.65):0
  const flare=clamp(spread+shake)
  this.wing=flare
  this.phase=u
  this.pending=!!flare||!this.rest
  if(!this.quills.deformation.deferred)this.flush()
 }
 flush(){
  if(!this.pending)return
  this.pending=false
  const flare=this.wing,u=this.phase
  this.rest=flare===0
  const {folded,open}=this.flight
  const geom=this.quills.geometry,pos=geom.attributes.position,arr=pos.array
  const angle=TAU*(u-.026)*3.11
  const swing=.164+.872*sin(angle),flex=.258*cos(angle)
  const ex=cos(swing),ey=sin(swing)
  const fx=cos(swing-flex),fy=sin(swing-flex)
  const fan=(.926+.074*cos(angle))*flare,arc=.143*bell(fan)
  const hinge=.075*flare
  for(let k=0;k<arr.length;k+=3){
   const side=folded[k]>0?1:-1
   const x=open[k],y=open[k+1],z=open[k+2]
   const w=max(0,x-.279),arm=x-w
   const xx=arm*ex+w*fx-y*ey,yy=arm*ey+w*fy+y*ex
   arr[k]=mix(folded[k],side*(.08+xx),fan)+side*arc*x
   arr[k+1]=mix(folded[k+1],.511+yy,fan)+hinge*bell(fan)
   arr[k+2]=mix(folded[k+2],.163+z,fan)-arc*x*.76
  }
  pos.needsUpdate=true
  updateNormals(geom)
 }
}

