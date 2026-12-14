import * as T from 'three'
import {V,X,UP,PI,TAU,sin,cos,min,max,abs,hypot,floor,rand,mix,clamp,tint,scaled,ramp,flat,projectXZ,forward,vec} from '../math.js'
import {Form} from '../form.js'
import {windThread} from './thread.js'
import {breakEnd} from './limb-ends.js'
import {bambooCoat} from './bamboo.js'
import {Sapwood} from '../play/sapwood.js'
import {Bark,attachTree,saveFork} from '../play/bark.js'
import {RootBed} from '../play/footing.js'
import {bed,terrain,offset,crown} from '../play/land.js'
import {makeLiana} from './liana.js'
import {looseVine} from '../play/swing.js'
import {whorl,palettes,spray,cloudlet} from './leaf.js'
import {side} from './set.js'

const bark=`
 bool cap=vA.z<-.1;
 float lipLayer=clamp(-vA.z-1.,0.,1.);
 vec2 cut=uv;
 vec3 albedo=texture2D(rough,cut).rgb;
 vec3 relief=texture2D(roughN,cut).xyz*2.-1.;
 relief.xy*=.82;
 float lining=.67+.47*noise2(cut*vec2(34.,3.))+.18*sin(16.43*cut.x+3.16*cut.y);
 float top=N.y;
 N=perturb(N,p,cut,normalize(relief));
 float pattern=cloud(p.xz*.65+p.y*.27);
 float crust=texture2D(rough,cut*.4+1.).g;
 float moss=smoothstep(.57,.98,.44*top+.14*(cap?.67+.11*lipLayer:vA.x)+.71*pattern+.36*crust+.31*albedo.g);
 vec3 green=mix(vec3(.12,.22,.031),vec3(.39,.48,.15),smoothstep(.2,.82,pattern));
 vec3 warm=albedo*vec3(1.81,1.46,1.24)*lining;
 base*=mix(warm,green*(albedo*3.48+.38)*lining,moss*.89);
 float polished=cap?.92*lipLayer:vA.y;
 if(polished>.1){
   float enamel=smoothstep(.35,.8,albedo.r+.37*pattern);
   base=mix(base,vec3(.84,.451,.14)*lining,polished*enamel*.33);
 }
 float wet=weather*(.76+.18*pattern);
 if(p.y<.14&&p.x>62.&&p.x<305.){
   float edge=p.y-tide-.35*pattern-.14*relief.x;
   float stain=1.-smoothstep(-.98,-.6,p.y-.36*lining-.22*crust);
   base*=1.-stain*vec3(.29,.19,.272);
   wet=max(wet,1.-smoothstep(-.05,.42,edge));
   glow+=.033*vec3(.24,.48,.41)*stain;
 }
 gloss=.026+.15*wet;
 base*=1.-.33*wet;
 wrap=.16;
 if(vA.w>0.){
   vec3 shell=base,shellNormal=N;
   if(cap)cut=vA.xy;
   // Distorted end grain, cracks which narrow towards the heart and
   // a very narrow strip of sapwood just inside the fibrous rim.
   vec2 axis=cut-vec2(.093,-.059);
   float radius=max(.001,length(axis));
   float wave=noise2(cut*.81)-.5;
   float ring=radius*27.+wave*1.64+noise2(cut*2.17)*.51+.91*sin(radius*5.2);
   if(cap)ring+=1.02*(cloud(cut*4.85)-.5)+.19*(noise2(cut*13.)-.5)+.47*sin(11.*cut.x);
   float ridges=sin(ring*6.283)*.071-.262*pow(.5+.5*cos(ring*6.283),5.);
   ridges*=1.-smoothstep(.21,.62,fwidth(ring));
   float crack=atan(axis.y,axis.x)*1.75+.071*noise2(cut*4.5)+.117*wave;
   float scale=.002+.026*smoothstep(.31,.91,radius);
   float split=(1.-smoothstep(.0,scale+.008*noise2(cut*24.),abs(fract(crack)-.5)))*smoothstep(.26,.86,vA.w+.67*wave);
   split*=1.-smoothstep(.032,.21,fwidth(crack));
   vec3 heart=vec3(.39,.199,.078)*(.82+.21*noise2(cut*27.)+.67*albedo.r+.34*wave+ridges);
   heart+=vec3(.106,.092,.057)*smoothstep(.69,.86,vA.w);
   float decay=smoothstep(.65,.94,vA.w+.23*wave+.084*albedo.g);
   base=mix(heart,mix(base,green*.51,cap?.137:.43),decay)*(1.-.77*split*(1.-decay));
   if(cap){
    N=normalize(mix(vN*(gl_FrontFacing?1.:-1.),N,.364+.482*decay));
    vec2 wound=turnUV(cut);
    vec3 season=texture2D(rough,wound*.511).rgb;
    float splitFibre=noise2(wound*vec2(11.,96.));
    float latewood=dot(season,vec3(.87,2.1,1.));
    float tongue=wound.x+.043*noise2(cut*7.9)+.013*noise2(cut*38.);
    float sliver=abs(fract(tongue*4.7)-.5);
    float weather=smoothstep(.367,.722,.35*wave+.71*vA.w+.308*latewood);
    float checks=1.-smoothstep(.004,.012+.065*weather,sliver);
    checks*=1.-smoothstep(.018,.28,fwidth(tongue)*4.7);
    float bruise=smoothstep(.281,.674,.51*cloud(cut*2.91)+season.g*.89+.184*vA.w);
    vec3 raw=base*vec3(.782,.717,.706)*clamp(.933+.353*latewood,.471,1.56);
    raw*=mix(vec3(.862,.732,.64),vec3(1.,1.16,1.278),bruise);
    raw*=1.-.72*checks*weather;
    base=mix(raw,base,.914*decay);
    base*=mix(vec3(.883,.804,.718),vec3(1.),.754*decay+.176*noise2(cut*21.))*(.905+.153*splitFibre);
    base=mix(base,shell,lipLayer);N=normalize(mix(N,shellNormal,lipLayer));
   }else N=normalize(mix(vec3(0.,1.,0.),N,.25+decay*.65));
 }
 // A continuous mat of lichen grows over the seams between fallen
 // wood, old bark, stretched flutes, exposed end grain and younger
 // strangler roots. Its grain and relief have the same physical scale
 // across all five. Leave the sides and broken edge readable.
 float coat=smoothstep(.43,.88,top);
 if(coat>0.&&(vA.y>.54||vA.z<-.1)){
   vec2 bed=turnUV(p.xz*vec2(.445,-.512));
   vec3 peat=texture2D(ridge,bed).rgb;
   vec3 soft=texture2D(ridgeN,bed).xyz*2.-1.;
   vec3 flock=texture2D(grain,(p.xz*52.+.5)/256.).rgb;
   vec3 freckles=field(p.xz*3.47);
   float greenPatch=smoothstep(.19,.76,pattern*.48+.48*freckles.g+.31*(flock.b-.43));
   float wetSpot=smoothstep(.34,.72,.54*pattern+.36*freckles.r+.181*flock.r);
   float grainTone=clamp(dot(peat,vec3(.39,.5,.11))*3.34,.04,1.63);
   vec3 pigment=mix(vec3(.393,.205,.083),vec3(.195,.307,.063),greenPatch);
   vec3 nap=pigment*(.24+.85*grainTone)*(.72+.18*pattern+.41*flock.g);
   nap+=vec3(.144,.173,.089)*smoothstep(.68,.89,.53*flock.g+.36*freckles.g+.26*peat.g);
   nap*=1.-.41*wet-.23*wetSpot;
   vec3 plane=normalize(mix(vec3(0.,1.,0.),normalize(vN)*(gl_FrontFacing?1.:-1.),.61));
   vec3 velvetN=perturb(plane,p,bed,normalize(vec3(.573*soft.xy+.17*(flock.xy-.5),max(.33,soft.z))));
   if(!cap&&vA.w<-.01){
    // Competition is strongest on the damp shoulders. The travelled
    // middle wears through to the same bark the sides expose.
    float verge=clamp(-vA.w,0.,1.);
    vec2 colony=turnUV(p.xz*.78125)+.091*vec2(pattern-.34,freckles.r-.47);
    vec3 matGreen=texture2D(softBark,colony).rgb;
    vec3 mossPad=texture2D(cushion,colony).rgb;
    float change=smoothstep(.293,.682,.57*pattern+.56*freckles.r+.18*(crust-.31));
    vec2 other=turnUV(vec2(-colony.y,colony.x)*.681)+vec2(.31,.52);
    vec3 matTwo=texture2D(softBark,other).rgb;
    vec3 padTwo=texture2D(cushion,other).rgb;
    padTwo.xy=.5+mat2(-.6,-.8,.8,-.6)*(padTwo.xy-.5);
    mossPad=mix(mossPad,padTwo,change);
    matGreen=mix(matGreen,matTwo,change);
    float trail=smoothstep(.167,.708,verge+.263*(freckles.g-.493));
    float dry=smoothstep(88.,122.,p.y)+.154*(1.-night);
    float humid=mix(.153,.611,trail)+.345*(greenPatch-.49)+.212*(freckles.b-.483)-.203*dry;
    float cover=smoothstep(.793,1.334,mossPad.z+humid);
    float detail=1.-smoothstep(4.,12.4,d);
    float lichens=smoothstep(.131,.296,matGreen.b);
    float patina=mix(.29,.718,smoothstep(.38,.754,greenPatch-.084*dry));
    vec3 living=mix(matGreen*vec3(.973,1.073,.821),matGreen*patina,lichens);
    living*=.801+.36*greenPatch+.487*(freckles.r-.51);
    living*=1.-.461*wet-.13*wetSpot;
    float islands=cover*(.374+.558*detail)*(.876+.124*trail);
    float grainContrast=smoothstep(.23,.71,grainTone);
    nap=mix(nap,base*(.696+.354*grainContrast),.53-.202*trail);
    nap=mix(nap,living,islands);
    vec2 slopes=(mossPad.xy*2.-1.);
    vec3 shoots=perturb(plane,p,colony,normalize(vec3(slopes*1.17,.944)));
    velvetN=normalize(mix(velvetN,shoots,islands));
    greenPatch=max(greenPatch,1.44*islands);
   }
   N=normalize(mix(N,velvetN,coat));
   base=mix(base,nap,coat);
   velvet+=.156*greenPatch*coat;
   gloss=mix(gloss,.022+.094*wet+.025*wetSpot,coat);
 }
`
export async function woodCoats(set){
 await set.load('bark-rugged bark-rugged-n bark-smooth bark-smooth-n leaf-moss leaf-moss-n')
 const t=set.textures
 for(const [name,type] of [['bark','rugged'],['sapling','smooth']])set.mat(name,{
  surface:bark,values:{rough:t['bark-'+type],roughN:t['bark-'+type+'-n'],ridge:t['bark-rugged'],ridgeN:t['bark-rugged-n'],softBark:t['leaf-moss'],cushion:t['leaf-moss-n']},
  declarations:'uniform sampler2D rough,roughN,ridge,ridgeN,softBark,cushion;uniform float tide;',double:true
 })
 bambooCoat(set)
 set.mat('root',{double:true,
  surface:`
   float thread=noise2(uv*vec2(41.,6.))*.3+.12*noise2(uv*vec2(13.,2.));
   base*=.77+thread+.11*sin(uv.x*72.+.4*uv.y);
   velvet=.11;gloss=.055;
   if(vA.y>.2){base*=vec3(1.3,1.2,1.);glow=base*(.16+.56*night);}
  `})
 set.mat('bindings',{double:true,motion:`
  if(vA.x>0.){
   float t=vA.y+seconds*3.74+windPhase*.68;
   float swing=.51*sin(t+vA.x*3.1)+.34*sin(t*1.73+vA.x*1.83)+.15*sin(t*.4);
   float lean=vA.x*vA.x*(.32+.74*min(2.,breeze));
   vec2 face=vec2(sin(vA.z),cos(vA.z)),along=vec2(face.y,-face.x);
   float lift=swing*swing*lean;
   vP.xz+=.023*along*swing*lean+.018*face*lift;
   vP.y+=.014*lift;
  }
 `,surface:`
  base=fabric(base,uv);base*=.94+.14*noise2(uv*53.);
  if(vA.w>.1){
   float yarn=uv.x*108.+uv.y*1.7;
   float braid=.84+.35*smoothstep(-.91,.73,sin(yarn*6.283));
   base*=mix(braid,1.,smoothstep(.162,.729,fwidth(yarn)));
   base*=.88+.113*noise2(uv*vec2(17.,8.));
  }
  gloss=.051;velvet=.12;glow=base*(.041+night*.53);
 `})
}
export const sampleWidth=(w,v)=>{
 if(typeof w==='function')return w(v)
 if(!Array.isArray(w))return w
 const q=min(w.length-1.0001,v*(w.length-1)),j=max(0,floor(q))
 return mix(w[j],w[j+1]??w[j],q-j)
}
export function splitBark(f,pts,radii,tone=0xf9d3a6,opts={}){
 const path=pts.map(vec)
 if(f.sources)f.sources.push({at:f.f.length/3,pts:path.map(p=>p.toArray().map(n=>+n.toFixed(2)))})
 const {rows=(path.length-1)*5,sides=12,amp=.107,seed=1,tile=1,moss=.51,notch=0,rough=true,shade=0,axis=UP}=opts
 const curve=new T.CatmullRomCurve3(path,false,'catmullrom',.45)
 const L=path.slice(1).reduce((s,p,i)=>s+p.distanceTo(path[i]),0)
 const avg=(sampleWidth(radii,.52)+sampleWidth(radii,.23))*.5
 const seam=TAU*seed
 const grooves=u=>sin(u*TAU*5+seam)*.61+.28*sin(u*TAU*7-seam)
 const begin=f.count
 f.sweep(curve,v=>sampleWidth(radii,v),(u,v,p,radial)=>{
  const raw=1+.088*grooves(u)+.054*sin(u*TAU*4+seam+v*5)
  return scaled(tone,raw*(1-shade*ramp(.36,.03,v)))
 },{rows,sides,up:abs(curve.getTangent(0).dot(axis))<.96?axis:X,
  twist:v=>amp*(sin(v*3.16+seed)*1.24+v*.63),
  modify:(p,u,v,d,center,radial)=>{
   if(rough)p.addScaledVector(d,amp*(grooves(u)+.64*sin(TAU*2*u+v*6.23+seam)+.43*sin(TAU*u*4-v*7.2-seam)))
  },
  attr:(u,v,p)=>[moss,notch,.48*shade*ramp(.38,.01,v),0],
  tile:L*tile/(1.83+avg*.34)})
 const turns=max(1,Math.round(TAU*avg*tile/1.53))
 for(let i=begin;i<f.count;i++)f.uv[i*2]*=turns
 return curve
}
function offshoot(set,p,axis,r,large,flower){
 const bark=set.form('bark',p,87,true),frond=set.form('canopy',p,82,3)
 const reach=large?r(1.6,3.8):r(.6,1.66)
 const u=axis.clone().normalize().multiplyScalar(reach)
 const mid=p.clone().addScaledVector(u,.61);mid.y-=r(.07,.28)
 const tip=p.clone().add(u);tip.y+=r(.23,.74)
 splitBark(bark,[p,mid,tip],[reach*.082,reach*.047,.016],0xc6ac8b,{sides:7,rows:6})
 cloudlet(frond,tip,V(reach*.76,reach*.42,reach*.71),r,flower?3:2,large?.86:.54)
 if(large&&r()<.86)whorl(set.form('newLeaf',p,31,false,18),tip,axis,r,.62,palettes)
}
export function vines(set,p,kind,length,r,n=3){
 const f=set.form('root',p,67,false),leaf=set.form('newLeaf',p,48,false)
 for(let j=0;j<n;j++){
  const start=offset(p,r(-.23,.23),.02,r(-.28,.28)),wanted=length*r(.57,1.22)
  let len=wanted
  if(start.y>7.82&&start.y<23&&start.x<14)for(const {a,b,radius,y} of set.land.canopyOpenings||[]){
   const u=projectXZ(start,a,b)
   const gap=flat(start,a.clone().lerp(b,u))
   if(gap<radius&&start.y>wanted*.5+7.86)len=mix(len,min(len,max(.14,start.y-y)),ramp(radius,radius-.684,gap))
  }
  const curve=new T.CatmullRomCurve3([start,offset(start,r(-.29,.34),-len*.21,.156),offset(start,r(-.16,.22),-len*.67,.01),offset(start,r(-.19,.25),-len,.19)])
  f.sweep(curve,v=>mix(kind?.033:.014,.006,v),kind?0x6a462e:0x667039,{sides:4,rows:8,tile:len})
  if(j===0||r()<.38)for(let k=0;k<wanted*3.5;k++){
   const a=r(0,TAU)
   const keep=k<len*3.5
   spray(keep?leaf:new Form(),curve.getPoint(r(.09,.96)),V(sin(a),-.43,cos(a)),r(.11,.29),r(.041,.122),r.pick(palettes),r(-1,1),r,r(.18,.56),2,3)
  }
 }
}
// Mark the take-off side of gaps and the upper wind lifts. Several
// adjacent branches cross the same trunk. Wrapping the back of a dead
// spur would lead a child away from the next jump.
const departures=new Set([1,2,4,16,18,20,21,23,25,26,27,28,29,31,32,33])
export function limbs(set){
 const {land:l}=set
 const r=rand(916)
 for(const [id,piece] of l.pieces.entries()){
  const {path,r:radius,tree,fallen}=piece
  const w=path.map((_,i)=>typeof radius==='number'?radius:radius[min(radius.length-1,i)])
  const f=set.form('bark',path[0],128,true)
  const startShell=f.count,skinStart=f.f.length
  const mid=path.map((p,i)=>offset(p,0,-w[i]*.982,0))
  const m=splitBark(f,mid,w,tree?0xeed4b9:fallen?0xe0c393:0xeed9c1,
    {sides:18,rows:(path.length-1)*8,moss:.78,notch:.92,amp:.062,seed:id*.26,axis:UP})
  const lastRing=f.count-19
  const seamA=breakEnd(f,startShell,m.getTangent(0),mid[0],w[0],id,true)
  const seamB=breakEnd(f,lastRing,m.getTangent(1),mid.at(-1),w.at(-1),id,false)
  for(const s of [-1,1]){
   const curve=[]
   const n=path.length*2
   for(let j=0;j<=n;j++){
    const t=j/n,d=m.getTangent(t),h=sampleWidth(w,t)
    const root=ramp(0,1.26,j)*ramp(n,n-1.26,j)
    const p=m.getPoint(t).addScaledVector(side(d),s*(.631+root*(.269+.093*sin(t*8.15+s)))*h)
    p.y+=h*(.32*sin(s+.87*id+t*9.39)+.205)*(.51+.49*root)
    curve.push(p)
   }
   splitBark(f,curve,t=>(.136+.067*sin(PI*t))*sampleWidth(w,t)*(.69+.31*sin(t*7.4)),0xb8a781,{sides:6,rows:n*2,moss:.91,notch:.62})
  }
  // A tree's back supports the soles even where two tapering sections
  // meet on a slope. Ease the swept upper skin onto the collision crown,
  // leaving the grain and fluting on the sides and underneath.
  for(let j=startShell;j<f.count;j++){
   const k=j*3,x=f.p[k],y=f.p[k+1],z=f.p[k+2]
   let top=-Infinity,rad=1,axis=null
   for(const o of piece.parts){
    const floor=l.platform(o,x,z,.27)
    if(floor>top){top=floor;rad=o.r;axis=o}
   }
   if(top===-Infinity)continue
   const dy=y-top
   if(f.a[4*j+2]>=0&&f.a[4*j+3]===0){
    const t=projectXZ({x,z},axis.a,axis.b)
    const gap=hypot(x-mix(axis.a.x,axis.b.x,t),z-mix(axis.a.z,axis.b.z,t))
    f.a[4*j+3]=-max(.053,clamp(gap/rad))
   }
   const weight=ramp(-.552*rad,-.214*rad,dy)
   if(weight>0){
    const dapple=sin(5.41*x+z*2.15)*.006+.008*sin(5.18*z-.51*x)
    const close=mix(dy,.005+dapple+min(.009,.058*dy),weight)
    f.p[k+1]=top+close
   }
  }
  f.sewRing(seamA,startShell,18,3);f.sewRing(seamB,lastRing,18,3)
  if(!fallen){
   // Take the bud sites directly off the cambium before the construction
   // mesh is released. Only the exact broken edge knows where bark ends.
   for(const begin of [false,true]){
    const center=begin?mid[0]:mid.at(-1),rad=begin?w[0]:w.at(-1)
    const outward=m.getTangent(begin?0:1).multiplyScalar(begin?-1:1)
    const start=(begin?seamA:seamB)+3*55
    const collar=Array.from({length:54},(_,j)=>V().fromArray(f.p,(start+j)*3))
    ;(set.scions??=[]).push({id,begin,tree,center,rad,outward,collar})
   }
  }
  const skin=piece.sapwood=new Sapwood(f,skinStart,f.f.length)
  for(const segment of piece.parts)segment.sapwood=skin
  for(let i=0;i<path.length*2;i++){
   const t=r(.04,.998),a=m.getTangent(t),rad=sampleWidth(w,t)
   const spot=m.getPoint(t),axis=side(a,r.sign())
   axis.y=r(-.22,.19)
   const p=spot.clone().addScaledVector(axis,rad*.65)
   if(r()<.37)vines(set,p,tree,tree?r(2,7):r(.61,2.1),r,tree?4:2)
   if(tree&&r()<.44){axis.y+=r(-.61,.14);offshoot(set,p,axis,r,true,r()<.29)}
   if(r()<.54){
    const leaves=set.form('newLeaf',p,39,false)
    const bed=spot.clone().addScaledVector(axis,rad*.75);bed.y+=rad*.62
    whorl(leaves,bed,axis,r,r(.29,.72),palettes,6)
   }
  }
  if(!fallen&&departures.has(id))windThread(set.form('bindings',mid.at(-1),51,false),f,skinStart,m,w.at(-1),id)
 }
 for(const room of l.rooms)if(room.stump)brokenTrunk(set,room)
}

// The break is nearly level. Sweeping a tilted tube to the top left
// an open rim higher than either ankle. Build both sides of the break
// from the rounded support surface the feet actually use.
function brokenTrunk(set,o){
 const f=set.form('bark',o.p,112,true)
 const base=bed(o.p.x,o.p.z),n=72
 const rim=(t,v)=>{
  const ridge=.033*sin(11*t+v*1.29)+.041*sin(5*t-v*.56)+.016*sin(19*t+.32)
  return 1+ridge*(1-.66*v)+(.29+.11*sin(6*t))*(1-v)**3
 }
 const cap=(u,v)=>{
  const t=u*TAU,w=rim(t,1)*v
  const p=offset(o.p,sin(t)*o.rx*w,crown(o,w,t),cos(t)*o.rz*w)
  p.y+=v*(.004*cos(t*16+v*.42)+.008*sin(v*4.83+t*9))-.025*ramp(.918,1,v)
  return p
 }
 f.grid(n,12,(u,v)=>{
  const t=TAU*u,w=rim(t,v)
  const p=offset(o.p,sin(t)*o.rx*w,0,cos(t)*o.rz*w)
  p.y=mix(base.y-.447,cap(u,1).y,v)
  const tone=scaled(0xf6d0a6,.87+.206*v+.1*sin(t*19+v*.85))
  return {p,c:tone,uv:[u*4,v*.89],a:[1.07,0,.41*ramp(.4,0,v),0]}
 },false,true)
 f.grid(n,21,(u,v)=>{
  const radius=max(.00001,1-v),p=cap(u,radius)
  const vein=.911+.064*sin(u*TAU*7)+.031*sin(u*TAU*15)
  return {p,c:scaled(0xfed299,vein),uv:[p.x-o.p.x,p.z-o.p.z],a:[.55,0,.13*ramp(.71,1,radius),radius+.001]}
 },false,true)
}

// Grow each fruiting shoot out of a load-bearing fork. In particular,
// keep the space between neighbouring boughs free for climbing. The
// hanging tip at the other end still lines up with the plucking pose.
// The large orchard branches carry the route. Grow a crotch under each
// unsupported span from the actual parent bole, including the flared
// collar. Use the same rings for walking, climbing and camera clearance.
export function orchardElbows(set){
 const l=set.land,r=rand(9129)
 const grow=(n,h,points,radii)=>{
  const tree=l.trunks.find(t=>flat(t.p,l.orchard[n].p)<.026)
  const root=tree.center(h)
  const f=set.form('bark',root,128,true),first=f.count,tri=f.f.length
  const path=[root,...points.map(vec)]
  const rows=path.length*5
  const curve=splitBark(f,path,radii,0xe6c6a9,{sides:15,rows,moss:.79,seed:r(.17,.8),shade:.32})
  saveFork(tree.shape,f,first,tri,rows,15)
  for(const s of [-1,1]){
   const furrow=[]
   for(let j=0;j<=11;j++){
    const t=j/11,p=curve.getPoint(t),d=curve.getTangent(t)
    const w=sampleWidth(radii,t)
    p.addScaledVector(side(d),s*w*(.83+.061*sin(t*8.15+s)))
    p.y-=w*(.118+.183*sin(t*6.23+s))
    furrow.push(p)
   }
   splitBark(f,furrow,t=>sampleWidth(radii,t)*(.118+.091*sin(PI*t)),0xb79c75,{sides:7,rows:18,moss:.62})
  }
 }
 grow(5,3.8,[[13.94,4.14,-34.96],[13.17,4.56,-35.59],[12.417,5.04,-35.94],[11.3,5.29,-35.57]],[.78,.811,.715,.718,.43])
 grow(5,4.11,[[13.49,4.419,-35.64],[12.83,4.65,-36.74],[12.32,5.25,-37.42]],[.753,.55,.49,.39])
 grow(6,7.953,[[-.56,8.17,-44.234],[-.91,8.385,-45.42],[-.982,9.155,-46.91],[-1.693,9.55,-47.34]],[.872,.831,.732,.798,.549])
 // The break at the bottom of the chase rests against the old tree.
 grow(6,2.52,[[-.94,2.312,-43.27],[-1.391,2.173,-45.037],[-2.054,2.298,-46.424]],[.703,.627,.541,.488])
}

export function mangoBoughs(set){
 const {land:l}=set,r=rand(4209)
 const parents=l.orchard.map(o=>l.trunks.find(t=>flat(t.p,o.p)<.052))
 const nearFork=(tree,end)=>{
  let root=tree.center(end.y+2.18),cost=Infinity
  const gap=flat(tree.p,end)
  for(const branch of tree.shape.forks){
   if(branch.spray)continue
   for(const {p,r} of branch.rings){
    if(r<.091||p.y<end.y+.483)continue
    const d=flat(p,tree.center(p.y))
    if(d<min(.841,gap*.49))continue
    const price=flat(end,p)+.686*abs(d-gap*.72)+.439*abs(end.y+1.837-p.y)-r
    if(price<cost){cost=price;root=p}
   }
  }
  return root.clone()
 }
 set.mat('orchardLeaves',{double:true,surface:`
  base*=.88+.23*noise2(uv*vec2(21.,7.))+.24*(1.-smoothstep(.01,.07,abs(uv.x-.5)));
  wrap=.24;gloss=.051;translucency=.7;
 `})
 for(const [i,fruit] of l.mangoes.entries()){
  const f=set.form('bark',fruit.p,93,true)
  const tree=parents[fruit.anchor],end=offset(fruit.p,.08,.375,.04)
  if(i===2||i===6||i===7)end.y-=.095
  if(i===6){end.y+=.56;end.x+=.12}
  if(i===2){end.x+=.31;end.z-=.12;end.y+=.41}
  if(i===7){end.x+=.11;end.z-=.43;end.y+=.57}
  const root=nearFork(tree,end)
  const away=end.clone().sub(tree.p);away.y=0;away.normalize()
  const mid=root.clone().lerp(end,.497).addScaledVector(away,.331)
  mid.y+=min(.84,.317*(root.y-end.y))
  const curl=mid.clone().lerp(end,.66);curl.y+=.29
  fruit.twig=end.clone()
  const first=f.count,tri=f.f.length
  splitBark(f,[root,mid,curl,end],[.103,.079,.031,.009],0xe9c89b,{sides:9,rows:16,notch:.47})
  saveFork(tree.shape,f,first,tri,16,9,true)
  const leaf=set.form('orchardLeaves',end,48,false)
  whorl(leaf,mid,side(end.clone().sub(mid)),r,.74,palettes,13)
  whorl(leaf,curl,side(mid.clone().sub(end)),r,.44,palettes,9)
  whorl(leaf,end,end.clone().sub(curl),r,.213,[0x97be36,0x79a641,0x4a8227],5,.73)
  // Older, unripe clusters grow further up this same branch.
  const budding=rand(1105+74*i)
  for(const s of [-1,1]){
   const stem=offset(mid,s*budding(.35,.8),budding(-.83,-.417),budding(-.73,.65))
   const root=mid.clone().lerp(stem,.62)
   root.y+=.135
   f.sweep([mid,root,stem],v=>.015-.011*v,0x9b933f,{rows:8,sides:5})
   whorl(leaf,root,stem.clone().sub(mid),budding,.248,[0x88aa3f,0x4a9037,0xb6b82b],5,.45)
   for(let j=0;j<3;j++){
    const sprig=offset(stem,budding(-.092,.068),budding(-.199,-.094),budding(-.077,.071))
    f.sweep([stem,sprig],.0024,0xa5a04d,{rows:3,sides:4})
    leaf.oval(sprig,[.029,.046,.026],(u,v)=>tint(j===1?0xf9aa1f:0xc2b538,0x6d931a,ramp(.29,.98,v)),{rows:7,cols:10,warp:(p,d,u,v)=>{p.x+=v*v*.013;p.z+=.011*v}})
   }
  }
  for(const s of [-1,1]){
   const fork=offset(mid,0,r(.02,.48),0).addScaledVector(away,r(-.057,.51)).addScaledVector(side(away),s*r(.611,.934))
   const start=f.count,face=f.f.length
   splitBark(f,[mid,fork],[.041,.009],0xd4bc97,{sides:6,rows:4})
   saveFork(tree.shape,f,start,face,4,6,true)
   cloudlet(set.form('canopy',fork,98,3),fork,V(.74,.49,.79),r,1,.61)
  }
 }
}
// The first four pendulums grow out of the riverbank and the bed.
 // Keep the entire swept surface through the change of direction at
 // the elbow. Both the grip and the walking surface use those triangles.
function saveArm(f,first,tri,bottom,base,rows,sides){
 const elbow=rows/2+1,n=(elbow+1)*(sides+1)
 const p=f.p.slice(3*first,3*(first+n)),index=f.f.slice(tri,tri+6*sides*elbow)
 const shape=new Bark({p,f:index.map(k=>k-first),count:n},0,0,elbow,sides)
 const low=elbow-3
 saveFork(shape,f,first+low*(sides+1),tri+low*6*sides,rows-low,sides)
 return {shape,bottom,base}
}
// The elbow visible from the river doubles as a landing. The first
// three have their weight over the bank. The oldest has a long, drooping
// second crown which can be reached from the ledge above the flood.
function waterside(set,arm,id){
 const {shape}=arm,r=rand(3912+id*57)
 const node=(y)=>shape.center(y,V())
 const dir=[1.963,.607,-2.14,2.073,1.302][id],side=[-1,1,1,-1,-1][id]
 const h=[7.16,7.19,7.2,8.48,12.34][id],c=node(h)
 const pt=(d,y,shift)=>offset(c,0,y,0).add(forward(dir+shift*side,d))
 const path=[pt(.3,-.89,.83),pt(1.33,-.16,.65),pt(2.07,.083,.583)]
 if(id===3)path.push(V(272.26,8.116,9.3),V(274.5,7.22,7.95),V(276.19,6.42,6.71),V(278.52,6.13,5.08),V(279.33,6.46,4.27))
 else if(id===0)path.push(pt(3.21,.167,.381),pt(4.63,.036,.227),pt(5.32,-.24,.146))
 else if(id===1)path.push(pt(3.26,.381,.46),pt(4.36,.605,.277),pt(5.65,.838,.155),pt(6.76,1.08,-.035))
 else if(id===2)path.push(pt(3.43,.021,.401),pt(4.9,-.27,.268),pt(6.079,.024,.195),pt(6.91,.73,.302))
 else path.push(pt(2.81,.16,.532),pt(4.26,.046,.277),pt(5.32,.224,.182))
 const rad=[[.634,.57,.45,.438,.319,.211],[.615,.541,.477,.441,.283,.162,.021],[.724,.641,.55,.497,.424,.239,.014],[.71,.526,.481,.597,.486,.481,.4,.29],[.64,.514,.492,.459,.37,.242]][id]
 const rows=id===3?39:28,sides=18
 const f=set.form('bark',c,121,true),first=f.count,tri=f.f.length
 const curve=splitBark(f,path,rad,0xe6ca9e,{rows,sides,seed:id*.187,amp:.082,shade:.36,moss:.96})
 saveFork(shape,f,first,tri,rows,sides)
 // The high lookout returns to the thick part of the lower bough.
 // The others face the actual stone they grew over.
 const deck=shape.forks.at(-1)
 if(id===4){
  const elbow=shape.forks.at(-2).rings[23]
  deck.crossing=offset(elbow.p,0,elbow.r,0)
 }else deck.crossing=set.land.swings[[0,1,1,3][id]].land.clone()
 const end=path.at(-1),tan=curve.getTangent(1)
 const ring=first+rows*(sides+1)
 f.sewRing(breakEnd(f,ring,tan,end,rad.at(-1),id+21,false),ring,sides,3)
 // Stringy roots and new shoots grow from underneath the old break.
 // Keep the landing itself free instead of running the path through a crown.
 for(const i of [-1,1]){
  const q=curve.getPointAt(.69+.19*i)
  const axis=id<3?forward(dir+side*(1.281+.477*i)):curve.getTangentAt(.69+.19*i).applyAxisAngle(UP,i*1.35)
  axis.y=-.67
  axis.normalize()
  const a=q.clone().addScaledVector(axis,.49),b=q.clone().addScaledVector(axis,r(1.34,1.99))
  const tip=b.clone().addScaledVector(axis,.67)
  tip.y+=.49
  splitBark(f,[q,a,b,tip],[.165,.118,.053,.01],0xdfba89,{sides:8,rows:10,amp:.14})
  vines(set,b,false,id===3?1.67:id===4?.76:1.75,r,id===4?1:3)
  const leaf=set.form('newLeaf',q,54,false)
  for(let j=0;j<7;j++){
   const p=j<5?a.clone().lerp(b,r(.19,1)):b.clone().lerp(tip,r(.103,1))
   const d=axis.clone().applyAxisAngle(UP,r(-.72,.72));d.y=r(-.17,.399)
   whorl(leaf,p,d,r,r(.29,.669),j%3&&id===1?[0xb08322,0xe48024,0x829532]:palettes,6,.49)
  }
  offshoot(set,b,axis,r,false,id===1)
 }
}
export function growArms(set){
 const {land}=set
 for(const {shape,bottom,base,bed} of set.arms){
  const block=land.wall(bottom,2.1,base.y-bottom.y,{tree:true,leanX:abs(base.x-bottom.x)+1.62,leanZ:abs(base.z-bottom.z)+1.94})
  const trunk=attachTree(land,bottom,shape,1.47,base.y-.097)
  if(block.stem!==trunk)throw Error('Missing swing-tree collision')
  if(bed)land.put('beds',bed,bottom.x,bottom.z,4.2)
 }
}
export function swings(set){
 const {land:l,scene}=set
 const r=rand(603)
 set.hanging=[];set.arms=[]
 for(const o of l.swings){
  const a=o.dir,u=side(a,o.id%2&&o.id!==3?-1:1),peg=o.pivot
  const base=peg.clone().addScaledVector(u,r(6,9)).addScaledVector(a,r(-2,2))
  const bottom=base.clone()
  if(o.id===3){base.addScaledVector(u,3.8);bottom.set(267.28,0,13.16)}
  bottom.y=l.ground(bottom.x,bottom.z,peg.y-7)
  const fork=peg.clone().addScaledVector(u,3);fork.y+=.31
  const tip=peg.clone().addScaledVector(u,-3);tip.y+=.81
  const bark=set.form('bark',peg,128,true)
  let arm
  if(peg.x<302){
   const roots=bark.f.length
   const below=offset(bottom,.53,-2.36,-1)
   if(o.id===3){
    for(let i=0;i<6;i++){
     const dir=forward(i*TAU/6,1)
     const heel=bottom.clone().addScaledVector(dir,3.6)
     heel.y=terrain(heel.x,heel.z)-.23
     splitBark(bark,[offset(bottom,0,2.4,.74),offset(bottom,0,.61,.41).addScaledVector(dir,1.3),heel],[.57,.36,.065],0xcaac8e,{sides:8,rows:10,amp:.17})
    }
   }
   const vertex=bark.count,tri=bark.f.length
   splitBark(bark,[below,offset(bottom,.51,3.88,1.3),offset(base,-.64,-3.39,.72),base,fork,peg,tip],
    [1.71,1.39,1,.85,.53,.355,.08],0xdac6a4,{sides:18,rows:44,amp:.16})
   arm=saveArm(bark,vertex,tri,bottom,base,44,18)
   if(bottom.y> -3.2)arm.bed=new RootBed(bottom,4.2,bark,roots)
   set.arms.push(arm)
   waterside(set,arm,o.id)
   if(o.id===3)waterside(set,arm,4)
  }else{
   const trunk=peg.y>121?V(324.8,base.y-7.23,-18.48):peg.y>50&&peg.y<64?V(326,base.y-2.34,18):V(335,base.y-5,6)
   const pts=[trunk,offset(base,.15,-1.16,-.71),base,fork,peg,tip]
   if(peg.y>121){
    pts.unshift(V(336,107.32,4.24),V(327.36,108.18,-13.21))
    splitBark(bark,pts,[2.32,1.86,1.54,1.11,.84,.56,.37,.11],0xdac6a4,{sides:16,rows:43})
   }else splitBark(bark,pts,[2.43,1.11,.84,.56,.37,.11],0xdac6a4,{sides:16,rows:37})
  }
  for(const side of [-1,1]){
   const secondary=base.clone().addScaledVector(o.dir,side*3.56);secondary.y+=2.63
   const vertex=bark.count,tri=bark.f.length
   splitBark(bark,[base,secondary],[.61,.09],0xe3ccbe,{rows:6})
   if(arm)saveFork(arm.shape,bark,vertex,tri,6,12)
   cloudlet(set.form('canopy',peg,136,3),secondary,V(3.2,2.36,3.1),r,o.id%4,1.47)
  }
  cloudlet(set.form('canopy',peg,126,3),tip,V(2.48,1.49,2.72),r,2,1.01)
  vines(set,tip,true,4.61,r,5)
  const motion=new T.Group();scene.add(motion);motion.position.copy(peg)
  const leaf=new Form(),L=o.cord
  makeLiana(set,o,motion)
  for(let j=0;j<12;j++){
   const angle=r(0,TAU),v=r(.04,.79)
   spray(leaf,V(0,-L*v,0),V(sin(angle),r(-.7,.58),cos(angle)),r(.21,.41),r(.057,.119),r.pick(palettes),.39,r,.61)
  }
  // New leaves originate in the seams, with the bottom handspan
  // left bare for the tail. Give each braid its own small fork.
  const bud=rand(o.id*576+1331)
  for(const [h,a] of [[.976,bud(-PI,PI)],[1.35,bud(-PI,PI)],[1.82,bud(-PI,PI)]]){
   const axis=forward(a),start=axis.clone().multiplyScalar(.049)
   start.y=h-L
   const sprout=start.clone().addScaledVector(axis,bud(.043,.079))
   sprout.y+=.028
   leaf.sweep([start,sprout],.0049,0x939345,{rows:3,sides:4})
   for(const s of [-1,1]){
    const ray=forward(a+s*bud(.2,1.14));ray.y=bud(-.71,.19)
    spray(leaf,sprout,ray,bud(.099,.187),bud(.03,.049),bud.pick(palettes),.36,bud,.49)
   }
  }
  leaf.mesh(set.material.newLeaf,motion)
  set.hanging.push({group:motion,o,len:L,theta:0,omega:0})
 }
}
export function swingPose(set,j){
 for(const obj of set.hanging){
  const {group,o}=obj
  group.visible=flat(o.pivot,j.hero)<77&&abs(o.pivot.y-j.hero.y)<66
  if(!group.visible)continue
  const a=j.m.attach
  const direction=j.m.mode==='swing'&&a?.o===o?a.dir:looseVine(o,j.m.clock)
  group.quaternion.setFromUnitVectors(V(0,-1,0),direction)
 }
}
