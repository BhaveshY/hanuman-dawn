import * as T from 'three'
import {V,PI,TAU,sin,cos,min,max,ramp,scaled,color,Q,UP} from '../math.js'
import {offset} from '../play/land.js'

// Each part has its own UV island layout, normal and material maps.
// Positions use the part's local bounds. The two bytes of each position
// provide better than a fifth of a millimetre even on the large spire.
function parts(buffer){
 const view=new DataView(buffer)
 const size=view.getUint32(0,true),start=4+size+(size&1)
 const shapes=JSON.parse(new TextDecoder().decode(new Uint8Array(buffer,4,size)))
 const unpack=(data,count)=>{
  const {at,low,unit}=data,values=new Uint16Array(buffer,start+at,low.length*count)
  const out=new Float32Array(values.length)
  for(let i=0;i<values.length;i++)out[i]=low[i%low.length]+unit[i%low.length]*values[i]
  return out
 }
 for(const s of shapes){
  s.vertices=unpack(s.position,s.count)
  s.uvs=unpack(s.uv,s.count)
  s.normals=new Int8Array(buffer,start+s.normal,3*s.count)
  s.faces=new Uint16Array(buffer,start+s.f,s.tris*3)
 }
 return {shapes,start}
}

async function ink(buffer,offset,[at,length],srgb){
 const file=new Blob([new Uint8Array(buffer,offset+at,length)],{type:'image/webp'})
 let t
 if(typeof createImageBitmap==='function'){
  const image=await createImageBitmap(file,{premultiplyAlpha:'none',colorSpaceConversion:'none'})
  t=new T.Texture(image)
 }else{
  const path=URL.createObjectURL(file)
  try{t=await new T.TextureLoader().loadAsync(path)}finally{URL.revokeObjectURL(path)}
 }
 t.flipY=false
 t.colorSpace=srgb?T.SRGBColorSpace:T.NoColorSpace
 t.wrapS=t.wrapT=T.RepeatWrapping;t.anisotropy=4;t.needsUpdate=true
 return t
}
export async function offerings(set){
 let buffer=set.relicBytes
 if(!buffer&&set.film.gl){
  const packed=await fetch('art/props/sanctuary.silk')
  if(!packed.ok)throw Error('Missing temple art')
  buffer=await new Response(packed.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()
 }
 if(!buffer)return
 const {shapes,start}=parts(buffer)
 set.mat('lampOil',{double:true,surface:`
  float a=seconds*.74+vA.x;
  vec2 q=uv-.5;
  float waves=length(q-vec2(.673,.01));
  float wave=.32*sin(37.8*waves+.78*sin(1.81*a)-a*2.7)+.42*cos(q.x*24.83+q.y*42.1+sin(a));
  N=normalize(N+.013*vec3(wave,0.,cos(q.x*51.+q.y*35.-a*1.6)));
  float sheen=pow(1.-satur(dot(N,V)),3.);
  base=mix(vec3(.051,.017,.002),vec3(.503,.245,.055),.051+.26*sheen);
  gloss=.165;shine=93.;metal=.009;
 `,finish:`
  // The verandah shades the oil from the sky. A broad amber
  // reflection appears under the narrow reflected wick.
  vec3 refl=reflect(-V,N);
  float lip=length(uv-.5);
  float lifted=smoothstep(.376,.48,lip);
  vec3 through=mix(vec3(.032,.009,.0018),vec3(.046,.014,.002),1.-smoothstep(.21,.5,lip));
  vec3 portal=mix(vec3(.009,.008,.01),vec3(.328,.232,.119),smoothstep(.172,.35,refl.z+.173*sin(refl.x*11.)+.047*wave));
  rgb=through*(.77+.083*wave)+portal*(.049+.29*sheen)+.096*rgb+vec3(.047,.021,.005)*lifted;
  for(int i=0;i<6;i++){
   if(i>=fireCount)break;
   vec3 path=fire[i].xyz-p;
   if(dot(path,path)>.13)continue;
   float f=satur(dot(refl,normalize(path)));
   float dist=length(path);
   rgb+=(vec3(3.2,1.3,.17)*pow(f,48.)+vec3(.561,.129,.011)*exp(-13.49*dist)+vec3(.29,.103,.015)*lifted*exp(-9.42*dist))*fire[i].w;
  }
 `})
 set.mat('hearth',{double:true,options:{polygonOffset:true,polygonOffsetFactor:-.85,polygonOffsetUnits:-1,transparent:true,depthWrite:false,blending:T.CustomBlending,blendSrc:T.ZeroFactor,blendDst:T.SrcColorFactor,blendEquation:T.AddEquation},finish:`
   float radius=length(uv-.5)*2.;
   float angle=atan(uv.x-.5,uv.y-.5);
   float dark=(1.-smoothstep(.124,.877,radius))*.63+(1.-smoothstep(.29,1.,radius))*.11;
   float ink=1.-smoothstep(.009,.039,abs(radius-.612-.079*sin(12.*angle)));
   ink+=1.-smoothstep(.008,.025,abs(radius-.793));
   float stain=field(p.xz*260.).g;
   gl_FragColor=vec4(clamp(vec3(1.)-dark*vA.x-vec3(.267,.476,.58)*ink*vA.y*(.47+.59*stain),.07,1.),1.);
   return;
 `})
 set.relics={}
 await Promise.all(shapes.map(async s=>{
  set.relics[s.name]=s
  const values={}
  const images={pigment:s.paint,detail:s.grain,orm:s.material}
  await Promise.all(Object.entries(images).map(async([key,loc])=>{
   if(!loc)return
   const value=set.film.gl?await ink(buffer,start,loc,key==='pigment'):null
   values[key]=value
   if(value)set.textures[s.name+'_'+key]=value
  }))
  set.mat(s.name,{double:true,values,
   declarations:'uniform sampler2D pigment,orm,detail;',
   surface:`
    vec3 pigmentRow=texture2D(pigment,uv).rgb;
    vec3 response=texture2D(orm,uv).rgb;
    vec3 rel=texture2D(detail,uv).xyz*2.-1.;
    rel.xy*=.93;
    N=perturb(N,p,uv,rel);
    base*=pigmentRow;
    ao=.166+.834*response.r;
    metal=response.b*.811;
    ${s.name==='Urn'?`
     float wear=field(uv*491.).b*.29+field(p.xy*97.).g*.51+field(uv*71.).r*.2;
     base*=vec3(.89,.734,.581)*(.72+.42*wear);
     float stain=smoothstep(.607,.92,wear+.25*(1.-response.r));
     base=mix(base,vec3(.062,.127,.097),.63*stain);
     metal*=.89-.44*stain;
    `:''}
    gloss=mix(.197,.034,response.g);
    shine=mix(121.,13.,response.g*response.g);
    velvet=${s.name==='Flower'?'.33':'.037'};
    ${s.name==='Flower'?'translucency=.51;wrap=.31;':''}
   `})
 }))
}
// Merge nearby copies into the same static material batch. Moving
// ornaments share the same source but keep their own pivot.
export function relic(set,key,at,yaw=0,scale=1,tint=0xffffff,range=48,cast=true,separate=null){
 const s=set.relics?.[key]
 if(!s)return null
 const f=separate||set.form(key,at,range,cast)
 const origin=f.count,c=color(tint),q=typeof yaw==='number'?Q().setFromAxisAngle(UP,yaw):yaw
 const p=V(),n=V(),pair=[0,0]
 for(let i=0;i<s.count;i++){
  p.fromArray(s.vertices,i*3).applyQuaternion(q).multiplyScalar(scale).add(at)
  n.fromArray(s.normals,i*3).normalize().applyQuaternion(q)
  pair[0]=s.uvs[i*2];pair[1]=s.uvs[i*2+1]
  f.point(p,c,pair,n)
 }
 for(let i=0;i<s.faces.length;i++)f.f.push(s.faces[i]+origin)
 return f
}
export function localLights(set,j,t){
 const lights=set.light.u.fire.value,p=j.hero
 if(set.material.garlands)set.material.garlands.uniforms.flourish.value=j.windCall||0
 const draft=set.material.flame.uniforms.draft.value
 if(j.m?.v)draft.copy(j.m.v).multiplyScalar(.223).clampLength(0,1.131)
 else draft.set(0,0,0)
 const close=set.lampsInSight??=[]
 close.length=0
 const eye=set.film.camera.position
 for(const o of set.lights){
  const d=o.p.distanceToSquared(p)
  if(d>400)continue
  // Fade a light before its replacement can take over. When two
  // wicks trade places in the sorted list, neither changes exposure.
  o.distance=d
  o.priority=(d*.63+o.p.distanceToSquared(eye)*.37)/(1.+.267*o.r)
  let k=close.length
  while(k>0&&close[k-1].priority>o.priority){
   close[k]=close[k-1]
   k--
  }
  close[k]=o
 }
 const n=min(lights.length,close.length),fade=close[n]?.priority??999
 for(let k=0;k<n;k++){
  const o=close[k],g=o.seed
  const breathe=.896+.107*sin(10.21*t+g)+.069*sin(17.317*t+g*1.891)+.051*cos(33.54*t+g)
  const sway=sin(7.7*t+g)+.56*cos(17.3*t-g)
  const at=lights[k],r=o.r,d=o.distance
  const influence=ramp(400,217,d)*ramp(fade,fade-min(4.217,fade*.165),o.priority)
  const ride=.024*ramp(2.42,.207,d)
  at.set(o.p.x+(sway*.009+ride*draft.x)*r,o.p.y+breathe*.049*r,
   o.p.z+(.009*sin(t*9.52+g)+ride*draft.z)*r,r*r*breathe*influence)
 }
 set.light.u.fireCount.value=n
}
export function spot(set,p,r,strength=1,ink=0){
 const f=set.form('hearth',p,28,false)
 f.grid(1,1,(u,v)=>({p:offset(p,r*(u*2-1),.0014,r*(v*2-1)),n:UP,uv:[u,v],a:[strength,ink,0,0]}),true)
}
export function clayLamp(set,p,yaw,scale=1){
 const s=scale
 relic(set,'ClayDiya',p,yaw,s,0xffeee0,36)
 // The lamp's pinched side faces local +X. The tip of its baked
 // cotton wick is 23 cm from the origin of the full-size saucer.
 const local=(x,y,z)=>offset(p,s*(x*cos(yaw)+z*sin(yaw)),s*y,s*(-x*sin(yaw)+z*cos(yaw)))
 const at=local(.225,.135,-.002)
 const seed=p.x*3.431+p.z*1.749
 const surface=set.form('lampOil',p,32,false)
 surface.grid(36,2,(u,v)=>{
  const a=u*TAU,x=cos(a),z=sin(a)
  const r=.15*v
  return {p:local(x*r,.069+.0026*v*v,z*r),n:UP,uv:[.5+v*x*.5,.5+v*z*.5],a:[seed,0,0,0]}
 },false,true)
 const cotton=set.form('paint',p,28,false)
 cotton.sweep([local(.068,.056,0),local(.142,.075,.002),local(.181,.09,.003),local(.206,.113,-.001),local(.222,.119,-.001),local(.226,.14,-.002)],
     v=>(.007+.0054*(1-v))*s,(u,v)=>scaled(v>.74?0x3c1e0e:0xd9a94f,.726+.188*cos((u*4+v*5)*TAU)),{sides:10,rows:18})
 spot(set,p,.318*s,1.2,.886)
 flame(set,at,s)
 return at
}
export function flame(set,p,s=1,spill=true){
 const seed=p.x*3.431+p.z*1.749
 const f=set.form('flame',p,64,false)
 const axis=.194*sin(seed)
 // An asymmetric inner cone and a bright sheath taper off together.
 f.grid(11,10,(u,h)=>{
  const a=u*TAU
  const r=s*(.0028+.0221*Math.pow(max(.0007,sin(PI*Math.pow(h,.687))),.827))*(1.-h*.738)
  const pos=offset(p,r*cos(a)+axis*.083*s*h*h,s*(.147*h-.006),r*sin(a))
  return {p:pos,uv:[u,h],a:[seed,s,0,0],c:0xffae33}
 },true,true)
 if(spill)set.lights.push({p,r:s,seed})
}
