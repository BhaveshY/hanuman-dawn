import {cottages,porch} from '../scale.js'
import * as T from 'three'
import {V,UP,PI,TAU,sin,cos,hypot,abs,rand,mix,tint,scaled,h2,forward} from '../math.js'
import {offset,bed} from '../play/land.js'
import {clayLamp,relic,spot as contactShade} from './offerings.js'
import {side,band,box,beam,turned,simpleCoat} from './set.js'
import {blossoms} from './toran-flowers.js'
import {spray,whorl} from './leaf.js'

const amber=0xe29b38,ochre=0xc55a28,red=0x9d3120,teal=0x196564,lemon=0xffbc2e,coral=0xda4a24,cream=0xffe6b6
const wood=0xb47642
const clothMotion=`
 float beat=seconds*2.7+vP.x*1.1+vP.z*.41;
 vec3 sway=vec3(.113*sin(beat+.53)+.071*sin(beat*1.66+vUv.x*6.),.028*cos(beat+.59),.095*sin(1.39*beat));
 vP+=vA.x*breeze*sway;
`
export async function makePaint(set){
 await set.load('cloth plaster rooftile weathered wicker wood thatch')
 simpleCoat(set,'limewash','plaster',2.08,`
  float h=uv.y;float u=uv.x;
  vec3 patina=field(vP.xz*4.73+vP.y*.73);
  vec3 grainD=field(uv*149.);
  float cracks=noise2(uv*vec2(34.,2.));
  base*=.88+.08*patina.r+.092*grainD.b+.088*cracks;
  float dry=1.-smoothstep(.413,.455,h+.012*(grainD.r-.5));
  base=mix(base,vec3(.423,.082,.026)*(.76+.41*patina.r),dry);
  float mask=step(.434,h)*(1.-step(.514,h))+step(.67,h)*(1.-step(.707,h));
  float diamond=abs(fract(u*4.62)-.5)+abs(h-.59)*4.65;
  float zig=1.-smoothstep(.059,.081,abs(diamond-.314));
  base=mix(base,vec3(.415,.091,.032),clamp(mask+.88*zig,0.,1.));
  float chalk=1.-smoothstep(.015,.028,abs(h-.285-.052*sin(31.*u)));
  chalk+=1.-smoothstep(.0,.032,abs(h-.093));
  base=mix(base,vec3(.82,.67,.39),satur(chalk)*.71);
  ao*=.52+.47*smoothstep(-.01,.22,h);
 `)
 simpleCoat(set,'beams','wood',4.3,`ao=.94;gloss=.062;base*=.88+.21*noise2(uv*vec2(83.,5.));`)
 simpleCoat(set,'roof','rooftile',2.87,`vec3 dirt=field(uv*54.);base*=.78+.31*dirt.y;N=normalize(N+vec3(dirt-.5)*.084);gloss=.095;`)
 simpleCoat(set,'lattice','wicker',2.44,`float rib=sin(uv.y*144.);base*=.94+.14*rib;gloss=.076;`)
 simpleCoat(set,'thatch','thatch',2.56,`base*=.7+.51*noise2(uv*vec2(94.,9.));velvet=.24;`)
 simpleCoat(set,'clay','weathered',1.25,`base*=.83+.24*noise2(uv*194.);gloss=.063;`)
 set.mat('terrace',{values:{scan:set.textures.weathered},declarations:'uniform sampler2D scan;',double:true,surface:`
  vec2 q=uv*vec2(1.63,2.39);
  q.x+=.5*mod(floor(q.y),2.);
  vec2 block=fract(q)-.5;
  float edge=.5-max(abs(block.x),abs(block.y));
  vec3 rough=texture2D(scan,uv*.84).rgb;
  vec3 fine=field(p.xz*113.13);
  float chip=.0016+.0026*fine.z+.004*rough.g;
  float bevel=1.-smoothstep(chip*.57,chip+.016+fwidth(edge)*.78,edge);
  float cut=1.-smoothstep(chip-.002,chip+.004+fwidth(edge),edge);
  vec2 norm=sign(block)*smoothstep(vec2(.472),vec2(.5),abs(block));
  N=normalize(N+vec3(norm.x,0.,norm.y)*bevel*.42+vec3(rough.g-.32,0.,rough.b-.21)*.117+.053*(fine-.5));
  base=mix(base,vec3(.424,.216,.11),.38);
  base*=mix(vec3(.32,.18,.11),vec3(1.),.43+rough.g*1.78)*(.778+.26*noise2(floor(q)*26.)+.16*fine.g);
  base*=1.-.49*cut+.18*bevel;
  float polish=smoothstep(.15,.56,rough.r+.12*noise2(p.xz*3.4));
  gloss=.036+.185*polish;shine=31.+36.*polish;ao=1.-.31*cut;
 `})
 set.mat('paint',{double:true,surface:`
  if(vA.x>.95&&distance(cameraPosition,p)<4.35){
   vec2 axis=hero.xz-cameraPosition.xz;
   vec2 span=vA.yw-cameraPosition.xz;
   float k=clamp(dot(axis,span)/max(.02,dot(axis,axis)),0.,1.);
   float dist=length(span-k*axis);
   if(k<.987&&dist<.234)discard;
  }
  float stroke=noise2(vec2(vP.x+vP.z,vP.y+.533*vP.z)*244.);
  base*=.91+.18*stroke;gloss=.047;wrap=.15;
 `})
 set.mat('brass',{double:true,surface:`metal=.86;gloss=.24;shine=52.;base*=.92+.19*noise2(uv*110.);`})
 set.mat('cotton',{double:true,motion:clothMotion,surface:`
  vec2 q=uv;float theta=3.14159265;
  float edge=smoothstep(.35,.377,abs(q.x-.5))*(1.-smoothstep(.389,.412,abs(q.x-.5)));
  float sel=1.-smoothstep(.016,.03,abs(q.y-.13));
  float batik=abs(fract(q.x*7.)-.5)+abs(fract(q.y*13.)-.5);
  float stitch=1.-smoothstep(.022,.06,abs(batik-.184));
  base=mix(base,vec3(.88,.52,.093),satur(.64*edge+.7*sel+.37*stitch));
  base=fabric(base,uv);wrap=.3;velvet=.39;translucency=.51;gloss=.039;
 `})
 set.mat('petals',{motion:clothMotion,double:true,surface:`
   float down=noise2(uv*11.);base*=.73+.43*down;
   gloss=.12;wrap=.37;velvet=.22;translucency=.54;glow=base*(.09+.22*night);
 `})
 set.mat('flame',{double:true,values:{draft:V()},vertexDeclarations:'uniform vec3 draft;',motion:`
  float a=vUv.y,s=vA.y,seed=vA.x;
  float E=sin(seconds*7.7+seed)+.56*cos(seconds*17.3-seed);
  float flick=sin(seconds*10.21+seed)+.713*sin(seconds*17.317+seed*1.891)+.63*cos(seconds*33.54+seed);
  vec2 away=vP.xz-hero.xz;
  float nearby=length(away);
  vec2 stepFlow=away/max(.377,nearby)*max(0.,dot(away,draft.xz));
  float reach=(1.-smoothstep(.247,1.623,nearby))*(1.-smoothstep(.422,1.53,abs(vP.y-hero.y-.535)));
  vP.xz+=s*reach*a*a*(.049*stepFlow+.054*draft.xz+.023*away*draft.y);
  vP.y+=a*a*s*(.0125*flick-.026*reach*length(draft.xz));
  vP.x+=a*s*(.012*E+a*.018*(E+breeze));
  vP.z+=a*s*.016*sin(seconds*9.52+seed+.36*a);`,finish:`
   float v=uv.y,c=satur(NV);
   float sheath=smoothstep(.03,.213,v)*(1.-smoothstep(.74,1.,v));
   vec3 tint=mix(vec3(.149,.135,.253),vec3(2.138,.254,.006),smoothstep(.061,.32,v));
   float white=smoothstep(.401,.976,c)*smoothstep(.184,.48,v);
   float face=mix(.16,1.,c);
   rgb=tint+vec3(2.71,.587,.013)*sheath*face+vec3(8.67,4.14,.873)*white*sheath;`})
 set.mat('kolam',{double:true,options:{polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-2},surface:`
  float dust=noise2(p.xz*281.);
  base*=.85+.22*dust;
  if(dust<.103)discard;
  wrap=.14;gloss=.021;
 `})
}
export function flagline(set,a,b,dip,n,r,length=.49,festoon=false){
 const centre=a.clone().lerp(b,.5),line=set.form('root',centre,71,false)
 const flags=set.form('cotton',centre,71,false)
 const axis=b.clone().sub(a).normalize(),orth=side(axis)
 const path=t=>a.clone().lerp(b,t).addScaledVector(UP,-4*dip*t*(1-t))
 line.sweep([a,path(.5),b],.016,0x765629,{rows:18,sides:4})
 const colors=[ochre,coral,teal,0xaf3345,amber,0xe8892f,cream]
 for(let j=0;j<n;j++){
  const color=r.pick(colors),index=(j+.5)/n
  const h=length*r(.74,1.19)
  flags.grid(4,5,(u,v)=>{
   const width=(festoon?1:.044+.956*v)*.81/n
   const p=path(index+(u-.5)*width)
   p.y-=(1-v)*h;p.addScaledVector(orth,h*(.041*sin(TAU*u*1.73+v*1.7)+.21*(1-v)))
   return {p,c:color,a:[1-v,0,0,0]}
  })
 }
}
export function garland(set,a,b,depth,r,scale=1,leaves=true){
 const center=a.clone().lerp(b,.5)
 const strand=[]
 const f=set.form('bindings',center,44,false)
 const leaf=set.form('newLeaf',center,44,false)
 const n=Math.max(2,Math.ceil((a.distanceTo(b)+depth*.87)/(.092*scale)))
 const path=v=>a.clone().lerp(b,v).addScaledVector(UP,-depth*sin(PI*v))
 const phases=Array.from({length:21},(_,i)=>path(i/20))
 const curve=new T.CatmullRomCurve3(phases)
 f.sweep(curve,.007*scale,0xb58443,{rows:n,sides:5})
 for(let i=0;i<=n;i++){
  const q=curve.getPointAt(i/n)
  const tone=i%13<3?i%2?0xdf4b24:0xc0371b:i%13===7||i%13===8?0xffefca:i%3===0?0xff8616:0xffbd16
  const size=r(.054,.071)*scale
  strand.push({q,tone,size,dir:curve.getTangentAt(i/n)})
  if(leaves&&i%3===0){
   const u=forward(r(0,TAU),.46);u.y=-1
   spray(leaf,q,u,r(.17,.34)*scale,.049*scale,0x568534,r(.11,1.77),r,.21,2,4)
  }
 }
 blossoms(set,center,strand)
}
export function jar(set,p,sz,ink,full=false){
 set.land.wall(p,sz*.234,sz*.58,{pot:true})
 if(p.y>.219&&set.land.get(p.x,p.z).steps.length)contactShade(set,p,.395*sz,.97)
 const f=set.form('paint',p,46,true)
 const profile=[[-.04,.117,.4],[.01,.16,.68],[.136,.241,.91],[.28,.25,1.11],[.36,.21,1],[.431,.121,1],[.52,.115,1],[.55,.14,1.14],[.59,.138,.96],[.58,.092,.41],[.53,.1,.24],[.41,.11,.21],[.33,.16,.18]]
 turned(f,p,profile.map(([h,w,k])=>[h*sz,w*sz,k]),ink,18,(u,y)=>.993+.012*sin(9*TAU*u))
 const detail=set.form('paint',p,29,false)
 for(const [h,w,tone] of [[.301,.248,cream],[.335,.225,cream],[.474,.121,teal]])band(detail,offset(p,0,h*sz,0),w*sz,.008*sz,tone,UP,16,4)
 detail.oval(offset(p,0,.386*sz,0),[sz*.113,.039,sz*.113],0x361c1f,{rows:3,cols:10})
 if(full)whorl(set.form('newLeaf',p,37,false),offset(p,0,.489*sz,0),UP,rand(Math.floor(3123+p.z*31)),.61*sz,[0x548638,0x84a737,0xa7ac31],11)
}
function mural(set,p,size,angle){
 const f=set.form('kolam',p,27,false),r=rand(432)
 const pos=(a,rad,y=.008)=>offset(p,size*cos(a+angle)*rad,y,size*sin(a+angle)*rad)
 const line=(rad,thick,c,extra=0,n=96,fun=()=>0)=>{
  f.grid(n,1,(u,v)=>{
   const a=TAU*u,b=rad+fun(a)+thick*(v-.5)
   return {p:pos(a,b,.006+extra),c}
  })
 }
 line(.94,.018,cream);line(.981,.006,cream)
 line(.29,.133,coral);line(.21,.02,cream,.001)
 line(.711,.012,cream,.001,128,a=>.119*sin(8*a))
 line(.711,.012,cream,.001,128,a=>-.119*sin(8*a))
 line(.37,.021,cream,.001)
 for(let i=0;i<16;i++){
  const t=TAU*i/16
  const shape=(offset,w,l,c,h)=>{
   f.grid(9,2,(u,v)=>{
    const a=t+sin(PI*u)*(v-.5)*w+u*(i%2?.02:-.02)
    return {p:pos(a,offset+u*l,.01+h),c:scaled(c,.8+.24*u+.12*v)}
   })
  }
  shape(.245,.39,.39,i%2?0xf8af29:0xe75d20,0)
  shape(.306,.14,.23,cream,.002)
  for(const [radius,sz] of [[.84,.018],[.46,.013]]){
   const q=pos(t,radius,.009);f.oval(q,[size*sz,.003,size*sz],cream,{cols:6,rows:3})
  }
 }
 for(let i=0;i<165;i++){
  const a=r(0,TAU),d=r(.9,1.31)
  const q=pos(a,d,.01),s=size*r(.004,.023)
  f.oval(q,[s,.004,s*.51],r.pick([lemon,coral,cream]),{cols:5,rows:3})
 }
}
function roof(set,p,a,w,d,h,kind,H){
 const roof=set.form(kind==='palm'?'thatch':'roof',p,93,true)
 const wood=set.form('beams',p,76,true),paint=set.form('paint',p,89,true)
 const right=forward(a+PI/2),front=forward(a)
 const loc=(x,y,z)=>p.clone().addScaledVector(right,x).addScaledVector(UP,y).addScaledVector(front,z)
 const full=w+.42,deep=d+.65,spine=w*.67
 const corners=[[-full,-deep],[full,-deep],[full,deep],[-full,deep]]
 const turn=([x,z])=>loc(x,h+.033,z)
 for(let i=0;i<4;i++){
  const [x0,z0]=corners[i],[x1,z1]=corners[(i+1)%4]
  const e=turn([x0,z0]),f=turn([x1,z1])
  const width=e.distanceTo(f)
  function sample(u,v){
   const y=h+H*v-.144*sin(PI*v)+.075*(1-v)*cos(TAU*u)
   const x=mix(mix(x0,x1,u),spine*mix(Math.sign(x0),Math.sign(x1),u),v)
   const z=mix(z0,z1,u)*(1-v)
   return loc(x,y,z)
  }
  roof.grid(16,8,(u,v)=>({p:sample(u,v),uv:[u*width*.37,v*1.77],c:kind==='palm'?0xd3c58b:0xf9c6a9}),true)
  beam(wood,e,f,.132,0x84472c,.111,{mitre:true})
  beam(paint,offset(e,0,.073,0),offset(f,0,.073,0),.142,ochre,.03,{mitre:true})
  const tileCount=Math.ceil(width/.27)
  for(let j=0;j<tileCount;j++){
   const k=(j+.5)/tileCount
   let start=sample(k,0)
   if(kind==='palm'){
    for(let b=0;b<3;b++){
     const tip=offset(start,(h2(b,j)-.5)*.13,-.14-h2(j,b)*.29,.061)
     beam(wood,start,tip,.046,0xdfb363,.034)
    }
   }else{
    const path=Array.from({length:6},(_,q)=>sample(k,q/5))
    const over=path[0].clone().sub(path[1]).multiplyScalar(.19)
    path[0].add(over)
    set.form('paint',p,49,true).sweep(path,v=>.079*(i%2?1-v*.93:1-v*.27),j%3===1?0xa13d28:0xbb5734,{sides:6,rows:7})
   }
  }
  const cap=sample(0,1)
  paint.sweep([e,sample(0,.47),cap],.132,0xae4729,{sides:7,rows:5})
  beam(wood,offset(e,0,-.061,0),offset(cap,0,-.084,0),.104,0x783822)
 }
 beam(paint,loc(-spine-.167,h+H,0),loc(spine+.167,h+H,0),.104,0xbc5831,.087)
 for(const s of [-1,1])turned(set.form('brass',p,82,false),loc(s*spine,h+H,0),[[0,.11],[.133,.086],[.17,.109],[.238,.056],[.342,.009]],amber,10)
}
function house(set,{x,z,angle:orientation,w:half,d:deep,wall,kind,detail,eaves:wallHeight,ridge}){
 const p=bed(x,z),facing=forward(orientation),right=forward(orientation+PI/2)
 const r=rand(floorNumber(11093+x*37+z*541))
 const at=(u,h,v)=>p.clone().addScaledVector(right,u).addScaledVector(facing,v).addScaledVector(UP,h)
 const woodForm=set.form('beams',p,88,true),white=set.form('limewash',p,93,true),paint=set.form('paint',p,85,true)
 const pillar=set.form('paint',p,53,true),clay=set.form('clay',p,79,true),detailWood=set.form('beams',p,48,false)
 const texturePaint=set.form('paint',p,34,false)
 const block=(f,u,h,v,w,t,d,c)=>box(f,at(u,h,v),w,t,d,c,orientation)
 const along=(f,u0,h0,v0,u1,h1,v1,s,c)=>beam(f,at(u0,h0,v0),at(u1,h1,v1),s,c)
 const frontDoor=deep-porch.depth
 const corner=[[half,deep-porch.depth],[half,-deep],[-half,-deep],[-half,deep-porch.depth]]
 for(let i=0;i<4;i++){
  const [u,v]=corner[i],[a,b]=corner[(i+1)%4],bottom=-.82,top=wallHeight+.045
  white.grid(3,3,(s,t)=>{
   const px=mix(u,a,s),pz=mix(v,b,s),y=mix(bottom,top,t)
   return {p:at(px,y,pz),uv:[s*hypot(a-u,b-v)*.64,y],c:wall}
  })
  along(woodForm,u,.14,v,u,wallHeight+.1,v,.094,wood)
 }
 const rise=porch.floor,lintel=rise+porch.door
 const brass=set.form('brass',p,39,false)
 const slab=2*(deep+porch.lip+.043)
 block(clay,0,rise-.656,-.043,half*2+.44,1.19,slab-.061,0xc58858)
 const porchForm=set.form('terrace',p,87,true)
 block(porchForm,0,rise-.036,-.043,half*2+.53,.072,slab,0xd18c60)
 const threshold=(u,y,v,a,b,hue)=>{
  block(woodForm,u,y,v,a,.026,b,hue)
  block(texturePaint,u,y+.012,v+b*.504,a*.996,.009,.009,0xf5c36a)
 }
 for(const [h,v,span,run] of porch.stair){
  const n=5
  for(let i=0;i<n;i++){
   const u=span*((i+.5)/n-.5)
   block(clay,u,h-.074,deep+v,span/n-.003,.148,run,tint(0xbc764f,0xf0bf82,r()))
   block(texturePaint,u,h-.048,deep+v+run*.501,span/n-.003,.013,.008,0xefbd7a)
  }
  threshold(0,h-.014,deep+v+.114,span+.036,.123,0xac693d)
 }
 const front=deep+.049
 const beamLow=wallHeight-.207
 for(const sign of [-1,1]){
  const u=sign*(half-.161)
  const pos=at(u,rise,front)
  const H=beamLow-rise
  const profile=[[0,.231],[.139,.231],[.18,.189],[.249,.188],[.28,.129],[.4,.109],[.475,.122],[.52,.092],[H-.573,.084],[H-.464,.143],[H-.404,.098],[H-.282,.183],[H-.214,.219],[H-.15,.227],[H,.214]]
  const first=pillar.count
  turned(pillar,pos,profile,kind==='palm'?red:teal,16,(u,y)=>1+.051*cos(8*u*TAU))
  for(const y of [.166,.389,H-.49,H-.214,H-.147])band(pillar,offset(pos,0,y,0),y>H-.35?.218:y<.2?.196:y>1?.139:.116,.018,amber,UP,16,5)
  for(let k=first;k<pillar.count;k++){
   pillar.a[k*4]=1;pillar.a[k*4+1]=pos.x;pillar.a[k*4+3]=pos.z
  }
  along(woodForm,u,beamLow-.632,front,u-sign*.79,beamLow+.074,front,.072,wood)
  along(woodForm,u,beamLow-.554,front,u,beamLow+.067,front-.92,.071,wood)
  block(woodForm,u,beamLow+.018,front,.69,.113,.62,0x943817)
  // Tile the jamb with narrow timbers and inset panels. The dark recess
  // is the full width between the carved posts. No half-height false door.
  const jamb=sign*(porch.half+.081),panel=sign*(porch.half*.5)
  block(woodForm,jamb,rise+porch.door*.5,frontDoor+.152,.161,porch.door+.13,.231,0xae6d3b)
  block(paint,jamb,rise+porch.door*.5,frontDoor+.282,.097,porch.door+.04,.031,teal)
  for(const y of [rise+.132,rise+.276,lintel-.286,lintel-.13]){
   block(texturePaint,jamb,y,frontDoor+.304,.138,.027,.014,amber)
  }
  for(const face of [-1,1]){
   const stile=panel+face*.311
   block(woodForm,stile,rise+porch.door*.48,frontDoor+.108,.094,porch.door*.958,.078,0x75391c)
  }
  for(const q of [.083,.44,.91])block(woodForm,panel,rise+porch.door*q,frontDoor+.117,.677,.094,.069,0x7d492a)
  for(const q of [.262,.678]){
   const span=q>.5?.886:.634,y=rise+porch.door*q
   block(woodForm,panel,y,frontDoor+.087,.503,span,.071,0x713619)
   block(woodForm,panel,y,frontDoor+.128,.408,span-.1,.029,0x8e4821)
   for(const s of [-1,1]){
    block(texturePaint,panel+s*.22,y,frontDoor+.15,.012,span-.083,.007,0xd18c3e)
    for(const dy of [-1,1])brass.oval(at(panel+s*.289,y+dy*span*.42,frontDoor+.161),.0154,amber,{cols:8,rows:4})
   }
  }
  const brassPin=sign*.144
  const boss=at(brassPin,rise+.981,frontDoor+.167)
  brass.oval(boss,.043,0xbf7527,{cols:18,rows:9})
  band(brass,at(brassPin,rise+.981,frontDoor+.184),.046,.008,0xf2a335,facing,28,8)
  const hinge=at(brassPin,rise+.969,frontDoor+.228)
  brass.sweep([boss,hinge,at(brassPin,rise+.943,frontDoor+.218),at(brassPin,rise+.939,frontDoor+.136)],.0125,0xa65e22,{sides:10,rows:13})
  band(brass,at(brassPin,rise+.881,frontDoor+.226),.072,.0098,0xd78e33,facing.clone().addScaledVector(UP,.142).normalize(),30,8)
  if(detail){
   // A relief on the recessed panel catches a rim of sun. A copper
   // centre and separate carved petals leave shadows in the wood.
   for(const [h,radius,petals] of [[.622,.118,8],[1.592,.15,12]]){
    const center=at(panel,rise+h,frontDoor+.145)
    band(detailWood,center,radius,.009,0xe49e58,facing,32,5)
    band(detailWood,center,radius+.013,.006,0xad6c37,facing,32,4)
    for(let i=0;i<petals;i++){
     const a=TAU*i/petals
     detailWood.grid(4,8,(u,v)=>{
      const x=u*2-1,g=sin(PI*v),y=radius*(.147+.77*v)
      const width=x*.76*g*radius*PI/petals
      const lift=.021*g*(1.-x*x*.85)+.004*abs(x)
      const p=at(panel+width*cos(a)+y*sin(a),rise+h+y*cos(a)-width*sin(a),frontDoor+.146+lift)
      return {p,c:tint(0x9d5226,0xe79847,g*.81+.148*x),uv:[.146*u+i*.014,.26*v]}
     })
    }
    brass.oval(center,.025,0xd99737,{cols:14,rows:8})
   }
  }
  // Lattice and shutters sit on a sill at 0.81 m above the veranda.
  const middle=sign*(half*.632)
  block(paint,middle,rise+1.41,frontDoor+.016,1.301,1.21,.061,0x251d1e)
  for(const h of [.805,2.035])block(woodForm,middle,rise+h,frontDoor+.142,1.521,.128,.26,wood)
  for(let u=-4;u<=4;u++)block(detailWood,middle+u*.14,rise+1.416,frontDoor+.116,.052,1.205,.091,wood)
  for(let j=-1;j<=1;j++)block(pillar,middle,rise+1.426+j*.357,frontDoor+.165,1.309,.067,.067,teal)
  for(let j=0;j<2;j++){
   const cx=sign*(half+.08),z=-deep+1.45+j*2.35
   block(paint,cx,rise+1.44,z,.108,1.156,1.243,0x241d1c)
   block(woodForm,cx,rise+.834,z,.26,.136,1.447,wood)
   block(woodForm,cx,rise+2.036,z,.213,.119,1.45,wood)
   for(let b=-3;b<=3;b++)block(pillar,cx+sign*.09,rise+1.429,z+b*.171,.076,1.176,.075,teal)
  }
 }
 along(woodForm,-half,wallHeight-.088,front,half,wallHeight-.088,front,.122,wood)
 along(paint,-half,wallHeight-.088,front+.134,half,wallHeight-.088,front+.134,.028,amber)
 for(let j=-7;j<=7;j++){
  const u=(half-.34)*j/7
  along(woodForm,u,wallHeight-.062,frontDoor-.27,u,wallHeight-.081,deep+.625,.051,0x94502b)
 }
 roof(set,p,orientation,half,deep,wallHeight,kind,ridge-wallHeight)
 block(paint,0,rise+porch.door*.5,frontDoor+.021,porch.half*2,porch.door,.046,0x180f0c)
 block(woodForm,0,lintel+.093,frontDoor+.15,2.007,.186,.241,wood)
 block(paint,0,lintel+.093,frontDoor+.283,2.076,.042,.04,amber)
 block(woodForm,0,rise+.023,frontDoor+.163,1.77,.048,.367,0x8f4b24)
 if(detail){
  const pend=at(0,lintel+.096,frontDoor+.324)
  band(brass,pend,.113,.026,amber,facing,18,6)
  texturePaint.oval(pend,.105,0xc24e24,{cols:10,rows:6})
  const width=(half-.161)/1.5
  for(let j=-1;j<=1;j++)garland(set,at((j-.5)*width,wallHeight-.171,deep+.212),at((j+.5)*width,wallHeight-.171,deep+.212),j===0?.254:.563,r,1.05)
  garland(set,at(-.784,lintel+.1,frontDoor+.37),at(.784,lintel+.1,frontDoor+.37),.117,r,.683,false)
  for(const sign of [-1,1]){
   const u=sign*1.14
   const spot=at(u,rise+.001,deep-.335)
   clayLamp(set,spot,orientation-PI*.5+sign*.417,.823)
   set.land.wall(spot,.137,.239,{pot:true})
   for(const [side,h,size] of [[-.172,.035,.555],[-.256,.027,.436],[.139,.027,.425]]){
    const flower=at(u+side*sign,rise+h,deep-.453+(side<-.2?.11:0))
    relic(set,'Flower',flower,sign*side*15.3,size,side<0?0xffefd7:0xffb779,26,false)
    contactShade(set,offset(flower,0,-h,0),size*.145,.748)
   }
   jar(set,at(sign*2.19,rise,deep-.329),r(.85,1.12),sign===1?ochre:teal,sign===1)
  }
  const urnAt=at(-1.686,rise+.001,deep-.223)
  set.land.wall(urnAt,.183,.394,{pot:true})
  contactShade(set,urnAt,.281,1.1)
  relic(set,'Urn',urnAt,orientation+.23,.622,0xfffcf6,43)
 }
 set.homes.push({p,front:facing,w:half,d:deep,eaves:wallHeight,ridge})
}
function floorNumber(v){return Math.floor(v)}
export function village(set){
 const r=rand(4721)
 for(const plan of cottages)house(set,plan)
 // The courtyards breathe through the strings of cloth and citrus.
 flagline(set,V(-4.51,3.83,5.08),V(5.36,3.66,5.48),.43,21,r,.42)
 flagline(set,V(-3.11,3.37,-.64),V(-12.84,4.56,-3.66),1.01,22,r,.61,true)
 flagline(set,V(8.43,4.14,-10.51),V(6.11,3.85,2.05),.86,24,r,.53)
 flagline(set,V(-4.29,3.19,-8.4),V(4.6,6.042,-7.91),.847,21,r,.41)
 flagline(set,V(19.88,3.8,-11.08),V(24.12,3.78,-4.33),.7,16,r,.56)
 mural(set,V(-.092,.004,.62),1.12,-.27)
 jar(set,bed(3.637,2.42),1.22,0xab4a24,true)
 jar(set,bed(3.764,1.858),.79,0xc26734)
 // Low brick well with timber roof.
 const p=bed(-4.3,-8.4)
 const ring=set.form('clay',p,66,true),timber=set.form('beams',p,61,true)
 for(let k=0;k<4;k++){
  const rr=.82+(k===3?.07:0)
  for(let j=0;j<14;j++){
   const a=(j+.5*(k%2))*TAU/14
   const q=offset(p,sin(a)*rr,k*.166+.078,cos(a)*rr)
   const axis=forward(a,.129),splay=Math.tan(PI/14)
   beam(ring,q.clone().sub(axis),q.clone().add(axis),splay*rr-.002,r.pick([0xe7be96,0xecc298,0xd49477]),.078,{flare:.129*splay})
  }
 }
 set.form('paint',p,48,false).oval(offset(p,0,.35,0),[.84,.014,.84],0x225864)
 for(const s of [-1,1])beam(timber,offset(p,s*.861,.62,0),offset(p,s*.861,2.43,0),.061,wood)
 beam(timber,offset(p,-1.06,2.39,0),offset(p,1.06,2.39,0),.076,wood)
 garland(set,offset(p,-.88,2.35,.055),offset(p,.88,2.35,.055),.43,r,.81)
 const basket=set.form('lattice',p,43,false)
 turned(basket,offset(p,1.51,.02,.22),[[0,.24],[.13,.36],[.37,.401],[.414,.45],[.43,.394],[.26,.31],[.05,.17]],0xc7976a)
 set.flush()
}
