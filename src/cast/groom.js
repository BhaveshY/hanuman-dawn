import * as T from 'three'
import {V,Q,UP,Z,PI,TAU,sin,cos,max,min,mix,clamp,abs,rand,ramp,scaled,tint,vec,gauss,spline} from '../math.js'
import {Form} from '../form.js'
import {casts,CAST} from '../film/light.js'

// The scalp is a directional surface sampled on the family's head profile.
// Curves on it describe the direction in which the strands have been brushed.
// Adjacent swathes share the same roots and never show the base of a wig.
function scalp(S,origin,p){
 let lo=66,hi=288
 const n=p.clone().sub(origin).normalize()
 for(let i=0;i<11;i++){
  const t=(lo+hi)*.5
  const y=origin.y+n.y*t
  const [w,d,z]=S.dims(y)
  const u=n.x*t/w,v=(origin.z+n.z*t-z)/d
  if(u*u+v*v>1||y>341||y<-100)hi=t
  else lo=t
 }
 return {n,r:(lo+hi)*.5}
}
function tensor(lines){
 // Interpolate first along each sweep, then across neighbouring sweeps.
 const guides=lines.map(points=>new T.CatmullRomCurve3(points.map(vec),false,'catmullrom',.456))
 const cache=new Map()
 return (u,v)=>{
  if(!cache.has(v))cache.set(v,new T.CatmullRomCurve3(guides.map(q=>q.getPoint(v)),false,'catmullrom',.48))
  return cache.get(v).getPoint(clamp(u))
 }
}
function coat(f,at,dark,cols,rows,scale,flip){
 const points=Array.from({length:rows+1},(_,j)=>Array.from({length:cols+1},(_,i)=>at(i/cols,j/rows)))
 f.grid(cols,rows,(u,v,i,j)=>{
  const {p,w,strand}=points[j][i]
  const line=points[min(j+1,rows)][i].p.clone().sub(points[max(j-1,0)][i].p).normalize()
  return {p,c:scaled(dark,w),uv:[scale*strand,v],a:[1+line.z,line.x,0,line.y]}
 },flip)
}
function fibres(wisps,at,dark,num,rows,rng,strength=1){
 for(let q=0;q<num;q++){
  const u=(q+rng(.16,.84))/num
  const start=rng(.016,.44)
  const end=min(.977,start+rng(.26,.64))
  const width=rng(.48,1.39)
  const along=rng(5,14),slope=rng(-.012,.013),phase=rng(0,TAU)
  const lift=rng(1.43,4.76)*strength
  const color=scaled(dark,rng(.91,2.1))
  const samples=Array.from({length:rows+1},(_,i)=>{
   const v=i/rows
   const x=u+sin(v*along+phase)*.003+slope*v
   const {p,n}=at(x,mix(start,end,v))
   const size=sin(PI*v)**.47
   p.addScaledVector(n,-1.23+size*lift)
   return {p,n,size}
  })
  wisps.grid(1,rows,(t,v,i,j)=>{
   const {p,n,size}=samples[j]
   const tangent=samples[min(j+1,rows)].p.clone().sub(samples[max(0,j-1)].p).normalize()
   return {p,n,c:color,uv:[t,v],a:[1+tangent.z,tangent.x,size*width,tangent.y]}
  })
 }
}

// The part runs over the crown. Each guide begins at that part, goes over
// the ear and converges into the bun. The first is also the hairline.
const comb=[
 [[0,230,151],[67,220,139],[120,186,98],[147,153,70],[164,103,7],[155,41,-25],[132,-1,-83],[76,-18,-139],[25,8,-176]],
 [[0,260,131],[72,251,130],[123,219,101],[151,173,63],[164,116,8],[158,71,-49],[132,37,-100],[74,17,-166],[24,18,-184]],
 [[0,295,99],[73,284,97],[126,248,81],[157,192,42],[164,147,-5],[153,111,-66],[130,76,-126],[87,58,-169],[42,38,-180]],
 [[0,328,52],[72,306,57],[124,270,43],[150,228,16],[161,171,-36],[146,138,-91],[119,116,-150],[75,86,-183],[41,76,-192]],
 [[0,350,-16],[70,326,-13],[115,285,-13],[144,243,-49],[145,194,-93],[128,150,-137],[106,139,-166],[75,112,-187],[42,99,-190]],
 [[0,336,-63],[61,313,-74],[90,283,-86],[111,248,-119],[105,206,-149],[92,170,-168],[75,151,-179],[59,128,-194],[31,97,-200]],
 [[0,302,-123],[37,279,-137],[61,260,-154],[63,237,-177],[55,204,-178],[56,178,-192],[49,153,-196],[33,119,-193],[17,94,-189]],
 [[0,267,-171],[0,249,-179],[0,228,-188],[0,215,-191],[0,184,-191],[0,162,-192],[0,144,-191],[0,122,-192],[0,96,-192]]
]
export function parting({a,S,f,wisps,lock,dark}){
 const map=tensor(comb),rng=rand(123881)
 const origin=V(0,146,-18)
 const half=f.count
 for(const side of [-1,1]){
  const at=(u,v)=>{
   u=clamp(u)
   const r=map(u,v)
   const part=ramp(.83,.19,u)
   const bend=sin(v*PI)
   const arch=ramp(0,.121,v)
   const start=ramp(0,.172,v)
   const rear=ramp(1,.79,u)
   const flow=side*start*rear
   const skirt=ramp(.602,.84,v)
   const phase=u*TAU*13.4+sin(u*37+v*3.93+flow*.47)*.98+sin(v*11+u*17)*.72+.57*sin(v*4+u*8+flow)
   const bounce=sin(PI*u)
   const small=cos(phase*2.7+.61*sin(v*5.12))+cos(phase*4.77-v*.49)*.34
   const shape=cos(phase)+sin(phase*.406+v*.45)*.34+.281*small
   r.x=side*r.x*a.wide+part*(1.71+1.6*sin(v*5+u*7.7))
   r.y+=4.5*sin(7*u+v*5)*bend+part*flow*3.82+(3.91*sin(v*31+flow)-3.4*(1-start))*ramp(.071,0,u)
   r.y+=sin(v*10+u*16+1.6*flow)*3.47*part*bend
   const {n,r:radius}=scalp(S,origin,r)
   const rise=13.1+5.1*bounce+4.8*cos(11*u+v*6-.5*flow)+3.043*shape
   const hairline=ramp(.0,.053+skirt*.028,u)
   const crown=mix(.13,1.,(.061*ramp(.002,.032,v)+.939*arch)*part+1.-part)
   const fold=mix(crown,1,ramp(.201,.51,u))
   const w=mix(-3.84,(rise+4.66*part)*fold,hairline)-2.87*ramp(.043,0,v)*part
   const p=origin.clone().addScaledVector(n,radius+w)
   const strand=u+.0026*sin(7*u+4*v)+sin(19*u+13*v)*.0011
   const tint=(.942+.078*shape+.045*small+flow*.037)*(.641+.359*fold)*(1.-.33*part*ramp(.077,0,v))
   return {p,n,w:tint,strand}
  }
  const cols=138,rows=52,start=f.count
  coat(f,at,dark,cols,rows,4.71,side>0)
  if(side===1){
   for(let i=43;i<=cols;i++)f.seams.push(half+i,start+i)
   for(let j=1;j<=rows;j++)f.seams.push(half+j*(cols+1)+cols,start+j*(cols+1)+cols)
  }
  fibres(wisps,at,dark,218,14,rng)
  // Soft temple curls, narrower hairs at the nape, the odd unruly strand.
  for(let i=0;i<8;i++){
   const k=i/7,back=i>=4
   const start=rng(.072,.192)+(back?.29:0)
   const end=back?rng(.68,.904):rng(.294,.524)
   const x=.023+.024*(i%4)
   const out=back?rng(5.1,8.65):rng(3,6.1)
   const path=Array.from({length:12},(_,j)=>{
    const t=j/11,b=sin(PI*t)
    const {p,n}=at(x+.013*sin(PI*t*1.47+k*21.4),mix(start,end,t))
    p.addScaledVector(n,out*b-2)
    if(!back){p.y-=b*(7+i);p.z+=b*4.91}
    return p
   })
   lock(path,rng(3.1,7.8),rng(1.96,4.18),V(side,.16,back?-.42:.85),{rows:24,detail:false,under:.064,end:.017,shade:rng(.84,1.34),tilt:-side*.52})
  }
  // Taper the outer edges of the pulled hair into minute irregular
  // filaments. Give the lower temple a small independent curl.
  for(let i=0;i<18;i++){
   const x=rng(.025,.081),d=rng(.119,.29)
   const start=rng(.007,.45),bend=rng(-9,-2)
   const path=Array.from({length:10},(_,k)=>{
    const t=k/9
    const {p,n}=at(x+.041*t+.029*sin(PI*t),start+t*d)
    p.y+=bend*(1-t*t)
    p.addScaledVector(n,-3+6.06*sin(PI*t))
    return p
   })
   lock(path,rng(.91,2.7),rng(.61,1.93),V(side,.15,.61),{rows:11,sides:5,detail:false,under:.012,end:.012,shade:rng(.81,1.36),tilt:-side*.52})
  }
  // Turn the underlayer back into the hair above the helix. The fan
  // follows the scalp through the turn rather than ending on a vertical
  // line behind the side lock. Both ends are below the swept section.
  for(let i=0;i<8;i++){
   const k=i/7
   const at=(y,z,height)=>{
    const [w,d,off]=S.dims(y)
    return [side*(w*Math.sqrt(Math.max(.01,1-((z-off)/d)**2))+height),y,z]
   }
   const path=[at(191+17*k,86-51*k,-5),at(146+29*k,76-45*k,3.8),
    at(121+32*k,64-43*k,6.1),at(105+31*k,37-47*k,5.3),
    at(92+28*k,13-49*k,3.52),at(66+34*k,-9-47*k,-4)]
   lock(path,9.4-1.6*k,5.86,V(side,.08,.28),{rows:15,sides:9,under:.1,end:.013,tilt:.3*side,shade:rng(.92,1.22),detail:i%2===0})
  }
  // Wisps beside the forward rim of the ear follow its inner contour.
  for(let j=0;j<7;j++){
   const k=j/6,taper=rng(-9,6)
   const p=[[109,213,101],[134,179,93],[143,144,82],[148,105,73],
    [143,84,68],[137,63,74],[138,41+taper,66],[133,27+taper,59]]
   const strand=p.map(([x,y,z],i)=>{
    const lat=i/7
    return [side*(x+k*(6+3*lat)-4*lat+sin(11*lat+7*k)),y-23.8*k*lat,z+14.2*(.47-k)+6*sin(lat*6.9+k)]
   })
   lock(strand,10.31-5*k,7-k*3,V(side,.04,.5),{rows:26,sides:10,under:.25,end:.02,tilt:side*(k+.41),shade:.78+.32*rng()})
  }
 }
}
// A garland tied around the gathering point, with ivory petals cupped
// around a warm yellow heart. The buds open away from the head.
export function flowers(parent,light,bun){
 // Fit the supporting thread to the bun. A fixed circular path clips
 // through the twisted bundles at the top and floats at the sides.
 const ray=new T.Ray(),hit=V(),a=V(),b=V(),c=V()
 function edge(x,y,z){
  const pos=bun.p,faces=bun.f
  ray.origin.set(x*199,65+y*199,z)
  ray.direction.set(-x,-y,0)
  let r=0
  for(let i=0;i<faces.length;i+=3){
   const ia=3*faces[i],ib=3*faces[i+1],ic=3*faces[i+2]
   if(pos[ia+2]>z&&pos[ib+2]>z&&pos[ic+2]>z||pos[ia+2]<z&&pos[ib+2]<z&&pos[ic+2]<z)continue
   if(ray.intersectTriangle(a.fromArray(pos,ia),b.fromArray(pos,ib),c.fromArray(pos,ic),false,hit))r=max(r,hit.x*x+(hit.y-65)*y)
  }
  return r
 }
 const f=new Form(),rng=rand(8462),p=V(),w=V()
 const circle=[]
 for(let i=0;i<23;i++){
  const angle=(i-11)*.184
  const a=angle+rng(-.02,.02)
  const cosA=cos(a),sinA=sin(a)
  const z=-209+sinA*4
  const rad=edge(sinA,cosA,z)+4.78
  const x=sinA*rad,y=65+rad*cosA
  const c=V(x,y,z),axis=V(sinA,cosA,-.52).normalize()
  const t=V(cosA,-sinA,0),b=t.clone().cross(axis).normalize()
  circle.push(c.clone().addScaledVector(axis,-4.88))
  const petals=5
  const phase=rng(0,TAU)
  for(let j=0;j<petals;j++){
   const h=phase+TAU*j/petals
   w.copy(t).multiplyScalar(sin(h)).addScaledVector(b,cos(h))
   p.copy(c).addScaledVector(w,5.29)
   const rot=Q().setFromUnitVectors(UP,w.clone().addScaledVector(axis,.45).normalize())
   f.oval(p,[4.96,6.53,4.5],tint(0xffedc4,0xfffcf8,rng(.07,.82)),{rows:5,cols:8,rotate:rot})
  }
  f.oval(c.addScaledVector(axis,2.34),[3.74,4.5,3.74],0xffd568,{rows:5,cols:8})
 }
 f.sweep(circle,4.78,0x596035,{rows:87,sides:8})
 const mat=light.mat('malli',{surface:'actor=1.;gloss=.053;shine=37.;wrap=.39;velvet=.227;translucency=.21;castBias=.16;'})
 f.mesh(mat,parent)
}

// A single combed surface grows out of the brow and nape. Each family
// member has a different hairline, crest and direction of growth. Follow
// a spherical arc on the actual skull, then build volume in its normal.
export function familyGroom({a,S,f,wisps,lock,dark,strong,variant,light,parent}){
 const rng=rand((strong?718:563)+71*variant)
 const origin=V(0,128,-21)
 const root=strong?
  [[0,226],[.296,232],[.667,221],[.887,190],[1.016,163],[1.17,121],[1.343,91],[1.488,77],[1.645,23],[1.859,-15],[2.217,-38],[2.87,-53],[PI,-56]]:
  [[0,208],[.281,211],[.652,202],[.928,176],[1.113,119],[1.223,89],[1.327,78],[1.457,67],[1.61,9],[1.85,-11],[2.17,-23],[2.86,-31],[PI,-35]]
 const tilt=strong?.14:[.095,-.238,.146][variant]
 const focus=V(tilt,.483,-.873).normalize()
 const volume=strong?1:[.89,.71,.83][variant]
 const ray=new Map()
 const at=(u,v)=>{
  v=clamp(v)
  const t=(u-.5)*TAU
  let base=ray.get(t)
  if(!base){
   const irregular=3.882*sin(t*7+1.37)+1.4*cos(t*18-1.6)+.7*sin(t*37+.23)
   const bang=strong?0:variant===1?
    11.6*gauss((t-.23)/.17,0)-47*gauss((t+.143)/.393,0)-21*gauss((t-.48)/.25,0):
    variant===0?-14*gauss((t-.19)/.336,0):16*gauss(t/.71,0)
   const y=spline(root,abs(t))+irregular+(strong?0:4.7*(variant-1)*cos(t))+bang
   const [w,d,z]=S.dims(y)
   const point=V(w*sin(t),y,z+d*cos(t))
   const n=point.sub(origin).normalize()
   const angle=Math.acos(clamp(n.dot(focus),-1,1))
   base={n,angle,front:ramp(-.17,.943,cos(t)),back:ramp(-.29,-.964,cos(t))}
   ray.set(t,base)
  }
  const {n,angle,front,back}=base
  const lift=sin(PI*v)
  const crest=front*gauss((v-.383)/.269,0)
  const center=sin(PI*v)**.456
  const flow=(strong?.48:.31)+.146*cos(t*3-.86)
  const dir=n.clone().multiplyScalar(sin((1.-v)*angle)).addScaledVector(focus,sin(v*angle)).normalize()
  dir.x+=lift*(tilt*(.33+.87*front)-.032*sin(t*2+v*7.1))
  dir.z+=crest*.064+(strong?.037:.071)*cos(t*3.2-v*6)*lift
  dir.applyAxisAngle(UP,flow*lift*front+.083*sin(t*2+1.46-v*5.7)*lift)
  const flick=strong?0:gauss((t-.12)/.77,(v-.369)/.173)*[21,13,28][variant]
  const wave=t*21.+1.68*sin(t*5+v*4.6)+v*1.173+sin(7.33*v+t*8)*.668
  const main=cos(wave)+.68*sin(9*t-v*3.61)+.23*sin(2.17*wave-v*6.38)
  const fine=.51*cos(t*58+v*8.46+1.4*sin(t*11+3.1*v))+.39*sin(wave*3.43+v*5)
  const amplitude=(main*3.23+fine*1.41)*(.82+.53*crest)*center
  const edge=ramp(.0,.051,v)
  const close=1.-ramp(.82,.996,v)
  const swell=volume*(17.4+back*4.3+crest*(strong?14:11)+amplitude+1.9*sin(v*17)*lift+flick)
  const gathered=gauss((1-v)/.134,0)
  const size=mix(-4.3,swell-gathered*(3.74+1.6*main),edge)
  const probe=origin.clone().addScaledVector(dir,223)
  const {n:normal,r}=scalp(S,origin,probe)
  const p=origin.clone().addScaledVector(normal,r+size)
  p.x*=1.-.063*gauss((p.y-64)/54,(p.z-22)/29)*ramp(124,159,abs(p.x))
  p.z+=S.relief(normal.x*r,p.y)*ramp(0,.39,normal.z)*ramp(.34,0,v)
  const shade=1.+(.108*main+.071*fine+.061*sin(t*8-.4*v))*center
  const strand=u+.0023*sin(t*13-5.8*v)+.0023*cos(t*7+v*6.3)
  return {p,n:normal,w:shade*(.673+.327*edge)*(.938+.062*close),strand}
 }
 const first=f.count,cols=strong?222:144,rows=strong?62:37
 coat(f,at,dark,cols,rows,strong?8.413:6.17,false)
 for(let j=0;j<=rows;j++)f.seams.push(first+j*(cols+1),first+j*(cols+1)+cols)
 fibres(wisps,at,dark,strong?394:133,strong?14:9,rng,1.36)
 // Near the temples shorter hairs unbind. Across the crown only selected
 // strands rise off the main sweep and turn back into it at the far end.
 const locks=strong?34:17
 for(let i=0;i<locks;i++){
  const u=rng(.006,.996),front=ramp(.26,.136,abs(u-.5))
  const v0=rng(.024,.27),v1=rng(.461,.852)
  const direction=i%2===0?1:-1
  const twist=direction*rng(.006,.026)
  const lift=rng(2.6,6.37)
  const start=rng(4.7,7.36)
  const path=Array.from({length:13},(_,j)=>{
   const k=j/12,v=mix(v0,v1,k)
   const {p,n}=at(u+twist*sin(k*PI),v)
   p.addScaledVector(n,-3.9+lift*sin(PI*k)**.716)
   p.x+=sin(PI*k)*sin(start+6*k)*2.1*front
   return p
  })
  const axis=at(u,mix(v0,v1,.5)).n
  lock(path,rng(3.1,8.52),rng(1.47,3.8),axis,{under:.065,end:.016,shade:rng(.993,1.32),rows:strong?16:11,sides:6,detail:false,tilt:twist*8})
 }
 // Soften the line at the temples. The roots begin under the coat, the
 // fine tips lengthen towards the ear and brush against the cheek.
 for(const side of [-1,1])for(let i=0;i<(strong?31:14);i++){
  const offset=rng(.091,.278)
  const arc=rng(.001,.013)
  const width=rng(.61,2.38)
  const height=rng(.18,.31)
  const length=rng(2.2,11.4)+7*ramp(.174,.218,offset)
  const path=Array.from({length:10},(_,k)=>{
   const v=k/9
   const {p,n}=at(.5+side*(offset+arc*v),height*(1-v)+.034)
   p.addScaledVector(n,6.25*sin(PI*v)-2.51+4.41*v**3)
   p.y-=length*v**3
   return p
  })
  lock(path,width,.563*width,V(side,.11,.44),{detail:false,sides:4,rows:9,under:.053,end:.01,shade:rng(.78,1.52)})
 }
 if(!strong&&variant!==1){
  // A soft broken crest for each of the three children.
  for(let i=0;i<11;i++){
   const k=(i-5)/5,x=47*k,offset=variant===1?-34:variant===2?42-12*k:23
   const h=[387,352,407][variant]-[37,33,51][variant]*k*k+rng(-12,10)
   lock([[x-12,304,91],[x,340,86],[x+offset*.32,h-11,48],[x+offset,h,.9-5*k],[x+offset*1.28,h-rng(9,24),-rng(29,61)-13*k]],
    rng(6,14),rng(8,15),V(.16,.88,.26),{rows:11,sides:6,detail:false,shade:rng(.996,1.46),tilt:-k*.33,under:.17,end:.01})
  }
 }
 if(!strong&&variant===1){
  // Lay the fringe in with the wave above the forehead.
  for(let i=0;i<11;i++){
   const k=i/10
   const path=Array.from({length:15},(_,j)=>{
    const h=j/14,edge=sin(PI*h),sweep=.649-.307*h
    const v=.025+.071*k+.011*cos(k*6+5*h)
    const {p,n}=at(sweep,v)
    p.addScaledVector(n,-10.6+edge**1.178*(9.6+2.2*sin(k*7)))
    p.y-=edge*(.5+1.36*k)
    return p
   })
   lock(path,rng(.91,2.77),rng(.94,2.1),V(0,.29,.86),
    {under:.02,end:.025,rows:18,sides:6,tilt:k*.41,shade:rng(.83,1.31),detail:false})
  }
  sprig(at,rng,light,parent)
 }
 if(strong)facialHair({a,S,f,wisps,lock,dark,rng})
 else sideTufts({S,f,wisps,lock,dark,rng,variant})
}

function facialHair({a,S,f,wisps,lock,dark,rng}){
 // Sweep the ruff from the cheekbone around and under the jaw. Side guides
 // pass in front of the ear, then roll under the lobe to reveal its shell.
 const start=(x,y)=>[x,y,S.front(x,y)-5]
 const guides=[
  [start(0,-64),[0,-78,192],[0,-96,187],[0,-118,166],[0,-131,127],[0,-123,72],[0,-91,28]],
  [start(39,-62),[45,-75,185],[44,-98,181],[42,-116,156],[41,-129,124],[33,-121,71],[23,-90,26]],
  [start(68,-52),[79,-64,169],[91,-84,151],[91,-105,131],[78,-122,106],[58,-111,57],[29,-86,17]],
  [start(93,-23),[107,-29,139],[118,-56,135],[127,-84,109],[117,-107,76],[94,-109,44],[61,-74,26]],
  [start(111,11),[126,4,126],[140,-18,116],[153,-49,97],[152,-79,56],[126,-97,17],[83,-72,9]],
  [start(122,51),[142,34,103],[148,6,99],[158,-17,91],[174,-52,42],[154,-78,-8],[102,-61,-6]],
  [start(137,101),[153,66,94],[151,21,91],[154,-9,84],[168,-41,27],[173,-59,-27],[112,-42,-37]],
  [start(155,135),[161,91,69],[157,36,68],[155,-2,58],[169,-31,2],[174,-47,-54],[125,-34,-56]],
  [[162,134,3],[163,83,2],[158,47,0],[158,19,-3],[175,-12,-32],[168,-37,-76],[118,-16,-84]],
  [[153,122,-52],[163,74,-32],[167,45,-36],[168,19,-42],[176,-1,-68],[152,-35,-98],[105,-17,-88]],
  [[119,119,-106],[153,90,-92],[161,66,-92],[164,36,-93],[154,3,-109],[129,-33,-123],[89,-26,-93]],
  [[72,111,-128],[108,76,-133],[131,52,-132],[130,18,-127],[120,-9,-124],[95,-39,-112],[57,-31,-76]]
 ]
 const sample=tensor(guides)
 let previous
 for(const side of [-1,1]){
  const at=(u,v)=>{
   u=clamp(u)
   const x=u
   const fringe=ramp(.007,.139,x)
   const b=sin(PI*v)
   const t=x*PI*1.016
   const r=sample(x,v)
   const sideburn=ramp(.243,.59,x)
   const ruff=gauss((x-.51)/.215,(v-.59)/.34)
   const phase=2.3*sin(13*x+v*3.61)+x*99-v*2.761+side*.96*fringe
   const wave=sin(phase)+.44*sin(phase*1.913+v*7)+.33*cos(phase*.47)
   const n=V(side*sin(t)*1.13,-ramp(.08,.817,v)*.96,cos(t*.91)+.19).normalize()
   r.x*=side
   const end=ramp(.0,.17,v)*ramp(1,.817,v)
   const scale=fringe
   const volume=scale*(2.79*wave+4.2*cos(x*27+v*5.4)+5*ruff)
   r.addScaledVector(n,volume*end-3.1*ramp(.14,0,v))
   r.y+=sideburn*(sin(t*12+v*3)*3.1-9.7*ruff)*fringe*b
   // Leave the shell and lobe exposed. Comb the ruff under the stud
   // and down onto the jaw before turning it back towards the nape.
   const ear=gauss((r.y-35)/54,(r.z-34)/28)*ramp(118,157,abs(r.x))
   const lobe=gauss((r.y+10)/36,(r.z-44)/41)*ramp(112,164,abs(r.x))
   r.x-=side*(23.5*ear+27.1*lobe)
   r.z-=14*lobe*ramp(64,31,r.z)
   r.y-=8.8*lobe
   const shade=(.829+.173*x+.098*wave*fringe+.153*b+.061*sideburn)
   return {p:r,n,w:shade*(.675+.325*ramp(.01,.17,v)),strand:u+.006*sin(13.*u+7.*v)}
  }
  const cols=101,rows=47,first=f.count
  coat(f,at,dark,cols,rows,3.46,side>0)
  if(side===1)for(let j=0;j<=rows;j++)f.seams.push(previous+j*(cols+1),first+j*(cols+1))
  previous=first
  fibres(wisps,at,dark,214,10,rng,1.13)
  for(let k=0;k<25;k++){
   const x=rng(.032,.898),start=rng(.061,.34),end=rng(.52,.92)
   const turn=rng(.019,.094)
   const w=rng(2.13,7.29)
   const curve=Array.from({length:10},(_,i)=>{
    const u=i/9,b=sin(PI*u)
    const {p,n}=at(x+turn*b,mix(start,end,u))
    return p.addScaledVector(n,-3.21+6.97*b)
   })
   const n=at(x,.41).n
   lock(curve,w,w*.46,n,{detail:false,rows:12,sides:6,under:.06,end:.01,shade:rng(.88,1.52),tilt:turn*side*6})
  }
 }
}

// The children's individual wisps lift off the soft jawline, fan beneath
// the ear and disappear back into the hair at the nape.
function sideTufts({S,f,wisps,lock,dark,rng,variant}){
 const start=(x,y)=>[x,y,S.front(x,y)-8]
 const map=tensor([
  [start(103,-3),[105,-17,87],[104,-32,57],[91,-42,21],[85,-43,-8],[74,-35,-42],[57,-31,-58]],
  [start(113,7),[124,-10,106],[135,-28,76],[137,-44,32],[130,-51,-7],[110,-43,-49],[83,-29,-73]],
  [start(123,29),[134,3,102],[146,-20,81],[154,-36,43],[158,-49,-4],[135,-41,-58],[115,-22,-76]],
  [start(130,53),[142,22,93],[151,-5,80],[159,-29,46],[167,-41,2],[156,-38,-53],[117,-16,-98]],
  [start(135,72),[148,43,82],[150,9,71],[156,-17,45],[166,-30,4],[166,-21,-46],[121,-2,-94]],
  [start(141,95),[151,62,69],[151,22,64],[150,-9,41],[159,-21,6],[162,-12,-29],[131,2,-86]],
  [start(144,112),[154,69,55],[149,27,42],[143,4,14],[143,-10,-6],[150,-4,-37],[131,19,-63]],
  [[142,89,13],[148,61,23],[141,32,14],[129,5,-3],[123,1,-17],[119,12,-38],[103,32,-52]]
 ])
 for(const side of [-1,1]){
  const at=(u,v)=>{
   u=clamp(u)
   const p=map(u,v)
   const n=V(side*(.76+.74*sin(PI*v)),-.84*sin(PI*v),1.27-2.21*v).normalize()
   const u0=sin(PI*u),h=sin(PI*v)
   const turn=ramp(.71,.96,v)
   p.x*=side*S.dims(76)[0]/160
   p.x*=1.-.08*turn
   const wing=sin(PI*v)**.876*u0**.65
   const fringe=ramp(.36,.03,v)*ramp(.68,.21,u)
   p.x*=1.-fringe*(variant===2?.143:.072)
   p.z-=fringe*7.
   p.y+=4.5*sin(13*u+.34)*ramp(.47,.1,v)*u0
   const flare=[5,-3,1][variant]
   const phase=u*54+2.06*sin(u*13+1.12*v)+1.2*sin(v*13)*.52+side*.96
   const wave=sin(phase)+.463*sin(1.71*phase+v*6)+.28*cos(phase*.47)
   p.addScaledVector(n,wing*(2.68*wave+flare+2.3*cos(u*21+v*6)))
   p.y+=wing*(variant===1?9.53:3)*ramp(.44,.8,v)+turn*19.1
   p.y+=6.6*wing*sin(u*14+v*8)
   p.z-=wing*ramp(.68,.92,v)*14
   p.y+=17.6*ramp(.58,.827,u)*ramp(.44,.67,v)
   return {p,n,strand:u+.019*sin(1.9*u+4.91*v),w:(.68+.21*h+.18*u0+.085*wave)}
  }
  coat(f,at,dark,48,29,2.13,side>0)
  fibres(wisps,at,dark,99,10,rng,1.05)
  for(let i=0;i<17;i++){
   const k=i/16,q=.112+.751*k,v0=.023+q*.087
   const along=rng(.67,.89),lift=rng(5,12)
   const curve=Array.from({length:13},(_,j)=>{
    const v=j/12,arc=sin(PI*v)
    const {p,n}=at(q+.043*arc,mix(v0,along,v))
    p.y+=arc*3.1*cos(k*8+v*7)
    return p.addScaledVector(n,-5.1+lift*arc)
   })
   lock(curve,rng(3.1,7.36),rng(1.57,3.54),V(side,-.4,.09),{rows:12,sides:5,detail:false,shade:rng(.975,1.34),end:.01,under:.078})
  }
 }
}

// One little cluster pinned on the left. The petals share the same cup
// axis and each twists over the edge of the adjacent petal.
function sprig(at,rng,light,parent){
 const f=new Form()
 const {p,n}=at(.664,.139)
 const axis=n.clone().addScaledVector(Z,.59).addScaledVector(UP,.237).normalize()
 const B=V().crossVectors(axis,UP).normalize(),A=V().crossVectors(B,axis).normalize()
 const c=p.clone().addScaledVector(n,7.92)
 const ray=t=>A.clone().multiplyScalar(cos(t)).addScaledVector(B,sin(t))
 for(const t of [.78,1.3,-1.438,2.1]){
  const dir=ray(t),width=t<0?14.1:12.9
  const p=c.clone().addScaledVector(axis,-10.)
  const r=t<0?57:rng(49,62)
  f.sweep([p,p.clone().addScaledVector(dir,r*.47).addScaledVector(axis,6),p.clone().addScaledVector(dir,r).addScaledVector(axis,-4)],
   v=>[.3+2.6*sin(v*PI),.46+width*sin(v*PI)**1.39],(u,v)=>tint(0x284632,0x829849,.27+.61*v),
   {rows:9,sides:6,up:axis,twist:v=>.54*v*sin(t)})
 }
 function corolla(origin,radius,phase,cream){
  for(let i=0;i<5;i++){
   const t=phase+i*TAU/5,L=radius*rng(.86,1.13)
   const end=origin.clone().addScaledVector(ray(t),L).addScaledVector(axis,.23*radius)
   const mid=origin.clone().addScaledVector(ray(t-.15),L*.53).addScaledVector(axis,.37*radius)
   f.sweep([origin,mid,end],v=>[L*.155*sin(PI*v)**.44+.17,L*.526*sin(PI*v**1.352)**.61+.247],
    (u,v)=>tint(0xff9827,cream?0xfff0ce:0xe65759,ramp(.07,.88,v)),
    {up:axis,rows:11,sides:8,twist:v=>v*1.034})
  }
  for(let i=0;i<9;i++){
   const t=TAU*i/9
   f.oval(origin.clone().addScaledVector(ray(t),radius*.149).addScaledVector(axis,radius*.35),
    [radius*.096,radius*.11,radius*.12],0xfed762,{rows:4,cols:6})
  }
 }
 corolla(c.clone().addScaledVector(ray(.22),37),16.6,-.317,true)
 corolla(c.clone().addScaledVector(ray(-1.9),32),15.1,.897,true)
 corolla(c,31.9,.26,false)
 const surface='actor=1.;gloss=.031;shine=37.;wrap=.46;velvet=.195;translucency=.18;castBias=.16;'
 casts(f.mesh(light.mat('sprig',{surface,double:true}),parent),CAST)
}
