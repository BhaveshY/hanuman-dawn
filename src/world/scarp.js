import * as T from 'three'
import {V,TAU,cos,sin,abs,min,max,rand,scaled,ramp} from '../math.js'
import {spray,whorl,palettes,cloudlet} from './leaf.js'
import {Outcrop} from '../play/outcrop.js'
import {offset} from '../play/land.js'

// Coordinates for each face of the range are fixed in the world. The
// previous interpolation of X and Z made erosion slide across a corner.
export const mineral=`
 vec3 n=abs(N);
 vec3 w=n*n*n*n;
 w/=max(.001,w.x+w.y+w.z);
 float fault=.079*p.x-.029*p.z+.61*noise2(p.xz*.052);
 vec3 raw=field(vec2(p.x+p.z,p.y)*vec2(.57,.42));
 float wet=1.-smoothstep(7.7,21.4,min(length(p.xz-vec2(189.,16.8)),length(p.xz-vec2(290.47,-5.7))));
 float lift=.033*(raw.r-.5)+.19*(noise2(p.xz*.274)-.5);
 float bed=p.y+fault+lift;
 vec2 a=vec2(p.z*.183,bed*.243);
 vec2 b=turnUV(p.xz*.203);
 vec2 c=vec2(p.x*.183,bed*.243);
 vec3 layer=texture2D(scab,a).rgb*w.x+texture2D(scab,b).rgb*w.y+texture2D(scab,c).rgb*w.z;
 vec3 micro=texture2D(scabN,a).rgb*w.x+texture2D(scabN,b).rgb*w.y+texture2D(scabN,c).rgb*w.z;
 vec3 grit=field(vec2(p.x-.54*p.z,p.z*.26+p.y)*2.19);
 float streak=cloud(vec2((p.x+p.z)*.51,p.y*.16));
 float vein=abs(fract(bed*.49+.2*raw.g)-.5);
 float trace=pow(1.-smoothstep(.0,.052,vein),2.);
 float joint=1.-smoothstep(.0,.112,abs(fract(bed*.289+.037*grit.b)-.5));
 float warm=raw.g*.57+grit.r*.22+.21*streak;
 vec3 iron=mix(vec3(.54,.65,.76),vec3(.978,.695,.455),smoothstep(.411,.779,warm));
 vec3 stone=iron*(vec3(.105,.13,.149)+layer*vec3(.791,.835,.891));
 stone*=.78-.41*joint+.37*raw.g+.137*grit.b;
 stone+=vec3(.11,.076,.056)*trace*raw.b;
 float moss=smoothstep(.35,.753,N.y*.58+.66*streak+.1*grit.g);
 float clump=smoothstep(.314,.787,raw.b*.46+.26*grit.b+.429*streak);
 vec3 green=mix(vec3(.051,.092,.047),vec3(.198,.269,.079),clump)*(.74+layer*2.);
 float shade=mix(.37,1.,wet);
 float seep=smoothstep(.26,.65,streak+.19*raw.r)*wet;
 base*=mix(stone,green,moss*shade*.824)*(1.-.41*seep);
 vec3 gradients=vec3(micro.xy-.5,.0);
 vec2 top=mat2(.8,-.6,.6,.8)*gradients.xy;
 vec3 bump=vec3(0.,gradients.y,gradients.x)*w.x+vec3(top.x,0.,-top.y)*w.y+gradients*w.z;
 N=normalize(N+bump*(1.12-.33*moss));
 gloss=.028+seep*(.15-.085*moss);
 shine=19.+117.*seep;
`

// A shelf is a faulted stone with a cap, a darker undercut and a narrow
// ledge. Its plants grow from sampled vertices on the exposed outer lip.
function plate(g,origin,lateral,front,w,d,height,tone,r){
 const n=r.int(14,19)
 const angle=r(-.16,.22),fault=r(-.252,.218)
 const lean=r(-.319,.246),pitch=r(-.17,.169),warp=r(0,TAU)
 const edges=Array.from({length:6},(_,i)=>[(i+r(-.352,.335))*TAU/6,r(.758,.958)])
 const outline=Array.from({length:n},(_,i)=>{
  const t=angle+TAU*(i+r(-.235,.227))/n
  let k=r(.949,1.174)
  for(const [a,cut] of edges)k=min(k,cut/max(.016,cos(a-t)))
  return [cos(t)*k,sin(t)*k,r(-.057,.069),r(.786,1.093)]
 })
 const bevel=min(.46,.13*height)
 const strata=[[height,.002,.67],[height,.74,.72],[height-.49*bevel,.89,.41],[height-1.08*bevel,.954,.21],
  [height*.72,.972,.091],[height*.61,.94,.18],[height*.586,.981,.21],[height*.424,.99,.04],
  [bevel*1.53,.929,.39],[bevel*1.24,.961,.18],[bevel*.91,.984,0],[.22*bevel,.871,.0],[0,.67,.0],[0,.002,0]]
 const rim=[]
 g.grid(n,strata.length-1,(u,v,i,j)=>{
  const [along,out,dx,ink]=outline[i%n]
  const [y,weight,shade]=strata[j]
  const k=y/height
  const dip=.082*cos(warp+2.7*along+1.24*k)+.098*sin(warp+out*5.2-k*1.3)
  const fissure=.21*max(0,sin(warp+8*along+k*1.21))**5
  const side=w*(along*weight*(.92+dip+.061*sin(k*8.15+along*6.37))+lean*k)
  const deep=d*(out*weight*(1.+dip-fissure)+.08*k+.063*weight*sin(2*TAU*u+warp+3.*k))
  const wobble=(.11*sin(5.3*k+TAU*u+warp)+dx)*min(3,height)*weight
  const q=origin.clone().addScaledVector(lateral,side).addScaledVector(front,deep)
  q.y+=-y+wobble+side*fault+deep*pitch
  if(j===11&&out>.3&&i<n)rim.push({p:q,out,side})
  return {p:q,c:scaled(tone,ink*(.851+.214*(1.-k))),a:[0,0,shade,1]}
 },false,true)
 return rim
}
const fern=[0x539140,0x53752a,0x40833c,0x658e33,0x96a246]
function hangingGarden(set,p,face,across,r,large){
 const leaf=set.form('newLeaf',p,64,false,33)
 const twigs=set.form('root',p,74,false,34)
 const creek=set.land.brooks?.some(test=>test(p,3.8))
 const gap=r(.27,.53)
 const n=large?5:3
 for(let k=0;k<n;k++){
  const start=p.clone().addScaledVector(across,r(-.084,.062))
  const turn=r(-.71,.76),reach=r(.48,1.16)
  const elbow=start.clone().addScaledVector(face,gap).addScaledVector(across,turn*.58)
  elbow.y+=r(.02,.4)
  const tip=p.clone().addScaledVector(face,reach).addScaledVector(across,turn)
  tip.y+=(large?r(.24,1.32):r(-.34,.32))+(creek?.51:0)
  twigs.sweep([start,elbow,tip],v=>(1.-.82*v)*.026,0x5a4b2d,{rows:4,sides:4})
  whorl(leaf,tip,face,r,large?r(.52,.98):r(.261,.56),fern,large?7:4,creek?.95:large?.32:.09)
 }
 if(r()<.71){
  const n=large?r.int(4,7):r.int(1,4)
  for(let i=0;i<n;i++){
   const h=r(.641,large?4.31:1.93)*(creek?.123:1)
   const arc=r(-.62,.63),flourish=r(0,TAU),w=r(.11,.279)
   const out=r(.34,.98)
   const q=p.clone().addScaledVector(face,out).addScaledVector(across,arc)
   const end=offset(q,.14*cos(flourish),-h,.16*sin(flourish))
   const path=new T.CatmullRomCurve3([p,offset(q,0,.068,0),offset(q,.07,-.231*h,.08),
    offset(q,.21*sin(flourish),-.67*h,.1*cos(flourish)),end])
   twigs.sweep(path,v=>.014-.011*v,0x596331,{rows:10,sides:4,tile:h})
   for(let j=0;j<h*4.44;j++){
    const a=flourish+j*2.36
    const base=path.getPoint(.17+.823*j/(h*4.44))
    const axis=face.clone().multiplyScalar(.49+.7*cos(a)).addScaledVector(across,sin(a));axis.y=r(-.73,.46)
    const len=w*r(.73,1.28)
    spray(leaf,base,axis,len,len*r(.25,.48),r.pick(palettes),r(-1,1),r,.42,2,3)
   }
  }
 }
}

// Several tilted courses meet at a seam. The shorter bands cross the
// long ones and give the viewer a scale reference between trees and spray.
export function escarpment(set,site){
 const {p,front,across,sz}=site
 const east=p.x>240
 const r=rand(east?8217:775)
 const g=set.form('basalt',p,141,true,40)
 headwater(set,site,g,rand(east?1456:43))
 const tones=[0xbab9ad,0xb7b9b6,0xcac1ab,0xc0c3b4,0xdac6af,0x999e92]
 for(const sign of [-1,1]){
  const overhang=east&&sign<0
  for(let ridge=0;ridge<4;ridge++){
   if(overhang&&ridge>=2)continue
   const x0=sz*(.758+.239*ridge)
   let h=p.y+[r(.7,3.54),r(2.84,7),r(3.21,6),r(.26,5.48)][ridge]
   let lane=0
   while(h> -4&&lane<19){
    const w=sz*r(.128,.234),d=r(2.19,3.98)
    const centre=max(.595*sz+w,x0+r(-.96,1.07))
    const step=r(1.47,5.43)
    let reach=.56+2.25*sin(.32*h+ridge*2.61)+r(-1.3,1.61)
    if(lane===0)reach-=.76
    if(overhang&&h<19)reach-=5.33
    const b=p.clone().addScaledVector(across,sign*centre).addScaledVector(front,reach-d)
    b.y=h
    const first=g.f.length
    const edge=plate(g,b,across,front,w,d,step*1.17+.54,r.pick(tones),r)
    if(h-step<11)new Outcrop(set.land,g,first,{cliff:true})
    if(!overhang&&edge.length&&(r()<.32||lane===0)){
     // Roots creep over the same rock face that supports the crowns.
     const q=r.pick(edge).p
     const lateral=abs((q.x-p.x)*across.x+(q.z-p.z)*across.z)
     if(lateral>sz*.728&&q.y>1.3)hangingGarden(set,q,front,across,r,lane===0||r()<.34)
    }
    h-=step;lane++
   }
  }
 }
}


// The upper brook is visible from the canopy. Thread it between two
// shoulders of the scarp and let its wake break into the racing tongues.
function headwater(set,site,g,r){
 const {p,front,across,sz}=site,east=p.x>240
 const L=east?9.47:13.9
 const channel=t=>1.81*sin(t*3.47)*t
 const spread=t=>sz*(.574-.22*t+.041*sin(t*5.13))
 const reach=(t,x=0)=>p.clone().addScaledVector(across,x+channel(t)).addScaledVector(front,-L*t)
 const brooks=set.land.brooks??=[]
 brooks.push((q,pad)=>{
  if(Math.abs(q.y-p.y-.83)>1.08+pad||Math.abs(q.x-p.x)>L+4+pad)return false
  const dx=q.x-p.x,dz=q.z-p.z,run=-dx*front.x-dz*front.z
  if(run< -1.11-pad||run>L+pad)return false
  const t=min(1,max(0,run/L))
  return abs(dx*across.x+dz*across.z-channel(t))<spread(t)+.3+pad
 })
 const offsetAt=(u,t)=>{
  const width=spread(t)
  const x=(u*2.-1.)*width,q=reach(t,x)
  q.y+=.498+.71*t*t+.029*sin(x*.93+t*2)+.033*sin(t*17+x*1.93)
  return q
 }
 set.mat('spring',{double:true,motion:`
  float a=vUv.y+seconds*3.19;
  vP.y+=.034*(sin(a*3.25+vA.x*1.4)+.56*sin(a*7.31+vA.x*.47));
 `,surface:`
  vec2 down=vec2(uv.x*13.,uv.y+seconds*3.19);
  vec3 run=field(down*vec2(2.83,1.34));
  vec3 cap=field(down*vec2(6.23,3.98)+1.2*run.gb);
  vec3 crest=field(down*vec2(16.37,9.1)+cap.rg);
  float foam=run.r*.41+cap.g*.31+crest.b*.21;
  float edge=smoothstep(.31,.5,abs(uv.x-.5));
  foam=smoothstep(.45,.794,foam+.16*edge+.128*(1.-smoothstep(.0,1.91,uv.y)));
  base=mix(vec3(.091,.235,.213),vec3(.69,.86,.89),foam);
  N=normalize(N+vec3(run.g-.5,.0,cap.r-.5)*.51);
  gloss=.34-.16*foam;shine=146.;
 `,finish:`
  rgb+=skyLight*vec3(.144,.163,.176)*(.45+rim);
 `})
 const water=set.form('spring',p,155,false)
 water.grid(57,43,(u,v,i,j)=>{
  // Round the brink down into the sheets. Each protruding tongue and
  // exposed rock breaks the sill at a slightly different distance.
  const tuck=max(0,(6-j)/6),t=max(0,(j-6)/37)
  const q=offsetAt(u,t)
  const x=(u-.5)*1.148
  const jut=.14+.127*sin(48*x)+.131*sin(21*x)
  const lip=.63+jut
  q.addScaledVector(front,tuck*lip)
  q.y-=(.69+.67*ramp(.453,.561,abs(x)))*tuck*tuck
  return {p:q,uv:[u,t*L-tuck*lip],a:[u*sz,0,0,0]}
 },true)
 g.grid(25,11,(u,t)=>{
  const q=reach(t,(u-.5)*sz*1.46)
  q.y+=-.11+.13*t-.16*cos(11*u+13*t)
  return {p:q,c:0x9ca194}
 },true)
 for(const sign of [-1,1]){
  const n=east?4:6
  for(let i=0;i<n;i++){
   const t=(i+.181)/n
   const from=offsetAt(sign<0?0:1,t).addScaledVector(across,sign*r(.43,1.53))
   from.y+=r(.57,2.38)
   const edge=plate(g,from,across,front,r(1.69,2.94),r(2.18,3.16),r(3.21,6.16),0xb2b5a2,r)
   if(i>1&&edge.length)hangingGarden(set,r.pick(edge).p,front,across,r,i>2)
   if(i>=2){
    const c=offset(from,.03,r(.23,.61),0).addScaledVector(across,sign*1.29)
    if(east&&sign<0)c.addScaledVector(front,-1.7)
    const f=set.form('canopy',from,96,false,34)
    cloudlet(f,c,V(r(1.6,2.29),r(1.14,2.79),r(1.5,2.26)),r,0,.81,0x59753c)
   }
  }
 }
 // Outcrops just above the waterline give the brook a broken silhouette.
 const shale=rand(east?6027:6032)
 for(let i=0;i<18;i++){
  const t=shale(.017,.79)
  const u=i<2?i:shale()<.48?shale(0,.14):shale(.81,1)
  const q=offsetAt(u,t)
  const b=shale(.31,1.39)
  q.y+=b*shale(.34,1.07)
  plate(g,q,across,front,b,b*.98,b*1.69,0xb7af98,shale)
 }
 for(let i=-4;i<=4;i++){
  const q=reach(1.03,i*2.15),rise=r(3.41,7.63)
  q.y+=rise
  const side=plate(g,q,across,front,r(1.92,3.72),r(2.09,3.69),rise+6.6,0xc3b9a2,r)
  if(side.length){
   const b=r.pick(side).p
   hangingGarden(set,b,front,across,r,true)
   cloudlet(set.form('canopy',b,98,false,35),b,V(2.62,r(1.84,2.91),2.13),r,0,1.03)
  }
 }
}

