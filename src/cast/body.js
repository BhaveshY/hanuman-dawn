import * as T from 'three'
import {seatOnSkin} from './surface-rig.js'
import {wrapDhoti} from './dhoti.js'
import {color} from '../math.js'
import {casts,CAST} from '../film/light.js'
const cache=new Map()
async function read(id){
 const res=await fetch('art/cast/'+id+'.silk')
 if(!res.ok)throw Error('Missing costume '+id)
 const buffer=await new Response(res.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()
 const view=new DataView(buffer),n=view.getUint32(0,true)
 const data=JSON.parse(new TextDecoder().decode(new Uint8Array(buffer,4,n)))
 let off=4+n
 for(const part of data.parts){
  const g=part.geo=new T.BufferGeometry()
  // Fill the final rig buffers in place. The decoded vertex count
  // is already known, including duplicated vertices along UV seams.
  const allocate=(name,width,Type=T.Float32BufferAttribute)=>{
   const a=new Type(part.n*width,width)
   g.setAttribute(name,a)
   return a.array
  }
  const pos=allocate('position',3),ns=allocate('normal',3)
  const uv=allocate('uv',2),col=allocate('color',3)
  const w=allocate('skinWeight',4),accent=allocate('accent',4)
  const j=allocate('skinIndex',4,T.Uint16BufferAttribute)
  for(let i=0;i<part.n;i++){
   for(let k=0;k<3;k++){
    pos[3*i+k]=view.getInt16(off+k*2,true)/13500
    ns[3*i+k]=view.getInt8(off+6+k)/127
    col[3*i+k]=(view.getUint8(off+9+k)/255)**2
   }
   for(let k=0;k<2;k++)uv[2*i+k]=view.getInt16(off+14+k*2,true)/2048
   for(let k=0;k<4;k++){
    j[4*i+k]=view.getUint8(off+18+k)
    w[4*i+k]=view.getUint8(off+22+k)/255
   }
   accent[4*i]=view.getUint8(off+12)/255
   accent[4*i+1]=view.getUint8(off+26)/255
   off+=28
  }
  const faces=new Uint16Array(buffer.slice(off,off+2*part.i));off+=part.i*2
  g.setIndex(new T.BufferAttribute(faces,1))
 }
 // Sparse expression channels are streamed separately from the rest pose.
 for(const part of data.parts){
  if(!part.targets)continue
  const g=part.geo
  g.morphTargetsRelative=true
  g.morphAttributes.position=[];g.morphAttributes.normal=[]
  for(const {id,count} of part.targets){
   const p=new Float32Array(3*part.n),n=new Float32Array(p.length)
   for(let i=0;i<count;i++){
    const index=view.getUint16(off,true)
    for(let k=0;k<3;k++){
     p[3*index+k]=view.getInt16(off+2+2*k,true)/65536
     n[3*index+k]=view.getInt16(off+8+2*k,true)/8192
    }
    off+=14
   }
   for(const [key,values] of [['position',p],['normal',n]]){
    const attr=new T.BufferAttribute(values,3)
    attr.name=id
    g.morphAttributes[key].push(attr)
   }
  }
 }
 if(off!==buffer.byteLength)throw Error('Incomplete costume '+id)
 return data
}
const swatches={
 bal:[0xc17b59,0xdf6e1d,0xc83616],
 troop:[0xb6ab92,0x327677,0x276665],
 anjana:[0xc7784e,0x285e50,0x8e2243],
 kesari:[0xae602f,0x993328,0x903c1a]
}
function material(id,kind,light,variant){
 const [skin,cloth,band]=swatches[id]
 if(kind==='body')return light.mat(id+' body '+variant,{character:'skin',values:{complexion:color(id==='troop'?[0xa49982,0x937760,0xc5a278][variant]:skin)},declarations:'uniform vec3 complexion;',surface:`
  float palm=1.-smoothstep(.0,.11,vLocal.y);
  float lower=smoothstep(.35,.68,vLocal.y)*(1.-smoothstep(.78,.89,vLocal.y));
  float fur=field(uv*vec2(1096.,768.)).r-.5;
  float neckAO=smoothstep(${id==='bal'||id==='troop'?'1.13,1.31':id==='anjana'?'1.32,1.48':'1.42,1.6'},vLocal.y);
  base=mix(complexion,complexion*vec3(1.05,.73,.68),palm*.43);
  base*=.985+.069*fur;
  ${id==='troop'?`
  float ankle=1.-smoothstep(.085,.218,vLocal.y);
  // Follow the oblique forearm in its bind pose right into the
  // fingertips. A horizontal cutoff never reached the angled wrist.
  vec3 local=vec3(abs(vLocal.x),vLocal.yz);
  float wrist=dot(local-vec3(.42561,.89252,.16255),vec3(.466,-.432,.753));
  float tuft=field(vec2(uv.x*883.,uv.y*49.+uv.x*31.)).r;
  float mask=smoothstep(-.124,.011,wrist+.017*(tuft-.5))*smoothstep(.306,.369,local.x);
  float cuff=max(ankle,mask);
  float chin=smoothstep(1.13,1.31,local.y);
  float belly=(1.-smoothstep(.1,.19,local.x))*smoothstep(.078,.173,vLocal.z);
  float warmFur=mix(.881,1.05,belly);
  vec3 coat=vec3(.86,.917,.98)*warmFur*(.946+tuft*.31);
  base*=mix(coat,vec3(.146,.097,.097),max(cuff,chin*.86));
  base=mix(base,vec3(.077,.037,.026)*(.83+tuft*.21),mask*.41);
  base*=1.-.091*exp(-sq((local.y-.861)/.026));
  
  `:''}
  ao=(1.-vA.y*.83)*(1.-neckAO*.27)*(1.-.13*lower);
  actor=1.;skin=1.;wrap=.33;velvet=.16;shine=31.;gloss=.067;castBias=.24;
  ${id==='bal'||id==='troop'?`
  float lining=smoothstep(.532,.562,vLocal.y)*(1.-smoothstep(.764,.81,vLocal.y))*(1.-smoothstep(.211,.23,abs(vLocal.x)));
  base=mix(base,vec3(${id==='bal'?'.64,.134,.009':'.14,.083,.061'})*(.73+.27*noise2(uv*393.)),lining);
  skin*=1.-lining;
  `:''}
  `,double:true})
 if(kind==='mantle')return drape(id,light)
 if(kind==='pearls')return light.mat('threaded gold',{double:true,motion:clothInBreeze,surface:`
  float pearl=smoothstep(.53,.73,base.b);
  float lacquer=1.-smoothstep(.064,.163,base.g);
  metal=.77*(1.-pearl)*(1.-lacquer);
  gloss=.118+lacquer*.25+.1*metal;shine=58.+32.*lacquer;
  actor=1.;castBias=.158;`})
 if(kind==='metal')return light.mat('ornaments',{surface:`
  float l=max(base.r,base.g);
  metal=smoothstep(.11,.38,l)*.95;
  base=mix(base*.78,vec3(.88,.396,.063),metal*.65);
  actor=1.;gloss=.18;shine=72.;castBias=.22;
  `,double:true})
 if(id==='anjana')return choli(light)
 const clothColor=id==='troop'?[0x27a186,0x6a539b,0xcd524b][variant%3]:cloth
 return light.mat(id+' cloth '+variant,{character:'silk',values:{weft:color(clothColor),hem:color(band)},declarations:'uniform vec3 weft,hem;',surface:`
  vec2 tex=vec2(uv.x,fract(uv.y));
  float l=dot(base,vec3(.30,.54,.16));
  float zari=1.-smoothstep(.013,.023,abs(tex.y-.04));
  float piping=1.-smoothstep(.006,.010,abs(tex.y-.078));
  float brocade=abs(fract(tex.x*16.)-.5)+2.5*abs(tex.y-.14);
  float thread=1.-smoothstep(.028,.057,abs(brocade-.143));
  float dotField=length(fract(vec2(tex.x*17.+floor(tex.y*8.)*.5,tex.y*8.))-.5);
  float motifs=(1.-smoothstep(.052,.124,dotField))*(1.-smoothstep(.1,.42,fwidth(uv.x)*17.));
  float originalGold=smoothstep(.485,.78,l);
  float gold=max(zari*.78+piping*.65+thread*.62,originalGold);
  vec3 silk=${id==='troop'?'weft*mix(.83,1.27,l)':id==='anjana'?'mix(weft,hem,smoothstep(.05,.4,base.r-base.g))*(.82+l*.63)':'mix(weft,hem,smoothstep(.12,.29,base.r-base.g*3.))*(.86+l*.47)'};
  silk=mix(silk,base,${id==='troop'?'.08':'.37'});
  base=fabric(mix(silk,vec3(.95,.50,.092),max(gold,motifs*${id==='anjana'?'.52':'.21'})),uv);
  metal=.49*gold;gloss=.081+gold*.23;shine=48.;actor=1.;velvet=.31;castBias=.17;ao=1.-vA.y*.45;
  `,double:true})
}
export function loadCostume(id){
 if(!cache.has(id))cache.set(id,read(id))
 return cache.get(id)
}

export async function costume(id,group,make){
 const data=await loadCostume(id)
 const array=data.bones.map(b=>{
  const t=new T.Bone()
  t.name=b.name;t.position.fromArray(b.p)
  t.home=t.position.clone()
  return t
 })
 data.bones.forEach((b,i)=>(b.parent===-1?group:array[b.parent]).add(array[i]))
 group.updateMatrixWorld(true)
 const rig=new T.Skeleton(array)
 for(const {name,geo} of data.parts){
  const obj=make(name,geo)
  if(!obj)continue
  const mesh=casts(obj,CAST)
  mesh.name=id+' '+name;mesh.frustumCulled=false
  if(name==='body'&&data.tuck)mesh.userData.tuck=data.tuck
  mesh.normalizeSkinWeights()
  group.add(mesh)
  mesh.bind(rig,new T.Matrix4())
 }
 return {array,rig}
}
export async function clothe(id,group,light,variant){
 const {array,rig}=await costume(id,group,(name,geo)=>new T.SkinnedMesh(id==='troop'&&variant?geo.clone():geo,material(id,name,light,variant)))
 if(id!=='anjana')wrapDhoti(id,group,array,rig,light,variant)
 if(id==='troop'){
  const data=await loadCostume('knots'),{geo}=data.parts[0]
  const charm=light.mat('Forest threads '+variant,{
   values:{cotton:color([0x199980,0xee6a36,0xe7331c][variant])},
   declarations:'uniform vec3 cotton;',
   surface:`
    float brass=vA.x;
    float fibre=noise2(uv*vec2(57.,14.)+vLocal.xy*127.);
    base=mix(base,cotton,vA.y)*(.905+.179*fibre);
    actor=1.;gloss=.072+brass*.239;shine=37.+brass*62.;
    metal=brass;velvet=.235*(1.-brass);castBias=.134;
   `,double:true})
  const strand=casts(new T.SkinnedMesh(variant?geo.clone():geo,charm),CAST)
  strand.name='troop leaf and threads';strand.frustumCulled=false
  group.add(strand)
  group.trim=seatOnSkin(strand,group.getObjectByName('troop body'),data)
 }
 return Object.fromEntries(array.map(b=>[b.name,b]))
}

// A narrow madder selvedge, two fine zari threads and staggered buds.
// Filter by the actual width on screen so the weaving fades into silk
// instead of sparking at a distance.
const weave=`
 float strip(float x,float w,float pixel){
  float aa=max(.0004,pixel*.799);
  return (1.-smoothstep(max(.0,w-aa),w+aa,abs(x)))*min(1.,w*1.52/aa);
 }
 float dotLeaf(vec2 q){
  float m=length((fract(q)-.5)*vec2(.82,1.31));
  float footprint=max(fwidth(q.x),fwidth(q.y));
  return strip(m,.099,footprint)*(1.-smoothstep(.19,.62,footprint));
 }
`
function choli(light){
 // The gold buds wrap around the arm in rest coordinates. Carry the warp
 // through the same bone transforms as the sleeve, even at the shoulder.
 return light.mat('peacock silk',{character:'sleeve',double:true,declarations:weave,motion:`
  #ifdef USE_SKINNING
   vLine=mat3(modelMatrix)*mat3(skin)*vec3(.677*sign(position.x),-.736,.016);
  #endif
 `,surface:`
  vec3 q=vLocal;
  float sleeve=smoothstep(.166,.233,abs(q.x));
  vec2 panel=vec2(q.x+.34*q.z,q.y+.12*q.z);
  panel=mix(panel,vec2(q.z+.18*abs(q.x),q.y-.41*abs(q.x)),sleeve);
  vec2 dotUV=panel*vec2(31.,39.5);
  dotUV.x+=.5*mod(floor(dotUV.y),2.);
  vec3 shoulderG=vec3(abs(q.x),q.yz)-vec3(.17389,1.319265,.021514);
  float dropG=dot(shoulderG,vec3(.677,-.736,.016));
  float roundG=dot(shoulderG.xy,vec2(.736,.677));
  float lonG=atan(shoulderG.z,roundG);
  vec2 sleeveUV=vec2(2.069014*lonG,34.4*dropG);
  sleeveUV.x+=.5*mod(floor(sleeveUV.y),2.);
  float upperG=smoothstep(.138,.193,abs(q.x));
  float buds=mix(dotLeaf(dotUV),dotLeaf(sleeveUV),upperG);
  // A pair of fine selvedge threads sit just above the gold cuff.
  float seamG=dropG-.112;
  buds=max(buds,upperG*(.72*strip(seamG,.00075,fwidth(dropG))+.49*strip(seamG+.004,.00056,fwidth(dropG))));
  float gem=smoothstep(.306,.59,dot(base,vec3(.32,.54,.14)));
  float border=abs(q.y-1.11);
  float trim=strip(border,.0023,fwidth(q.y))*(1.-sleeve);
  float gold=max(.64*buds,max(.877*gem,.76*trim));
  base=fabric(mix(vec3(.0153,.092,.063),vec3(.033,.14,.12),.37+.24*sleeve),panel*8.);
  base=mix(base,vec3(.831,.383,.082),gold);
  metal=.59*gold;actor=1.;velvet=.267;gloss=.038+gold*.117;shine=46.;castBias=.112;
 `,finish:`
  vec3 weaveG=mix(vec3(.0,-1.,.0),vLine,upperG);
  vec3 cutG=weaveG-N*dot(weaveG,N);
  vec3 warpG=cutG*inversesqrt(max(.031,dot(cutG,cutG)));
  rgb+=silkReflection(base,p,N,V,warpG,metal)*ao;
 `})
}
const clothInBreeze=`
   float drape=accent.y*smoothstep(.44,1.,accent.y);
   vP+=drape*(.0011+breeze*.00085)*vec3(.35,.24,-1.)*sin(seconds*2.83+position.x*11.+position.y*4.);
  `
function drape(id,light){
 return light.mat(id+' wrapped silk',{character:'silk',double:true,declarations:weave,
  motion:clothInBreeze,
  surface:`
   vec2 width=fwidth(uv);
   float cord=smoothstep(.41,.78,vA.x);
   float hem=min(uv.x,1.-uv.x);
   float endBand=1.-uv.y;
   float binding=1.-smoothstep(.068-width.x,.074+width.x,hem);
   float band=1.-smoothstep(.116-width.y,.12+width.y,endBand);
   float pattern=strip(hem-.016,.008,width.x)+strip(hem-.054,.004,width.x);
   pattern+=.85*strip(hem-.081,.004,width.x)+.63*strip(hem-.094,.002,width.x);
   vec2 square=uv*vec2(6.6,42.);
   square.x+=.5*mod(floor(square.y),2.);
   float buds=dotLeaf(square);
   float x=abs(fract(uv.x*10.)-.5),y=abs(endBand-.066)*9.;
   float leaf=x+y;
   float diamond=strip(leaf-.35,.053,fwidth(leaf))+.81*strip(leaf-.197,.056,fwidth(leaf));
   float endStripe=strip(endBand-.01,.0025,width.y)+strip(endBand-.021,.0013,width.y);
   endStripe+=strip(endBand-.112,.0021,width.y)+strip(endBand-.098,.0013,width.y);
   float edge=max(binding,band);
   float gold=clamp(max(pattern,max(endStripe,diamond*band))+.711*buds*(1.-edge),0.,1.)*(1.-cord);
   float fold=1.-.171*edge;
   vec3 cloth=mix(base,base*.18+vec3(.163,.012,.014),edge*.87*(1.-cord));
   base=fabric(mix(cloth*fold,vec3(.956,.511,.071),gold*.916),uv*vec2(1.43,8.6));
   actor=1.;velvet=.255;metal=.59*gold;gloss=.052+gold*.18;shine=47.;castBias=.18;translucency=.097;
  `})
}
