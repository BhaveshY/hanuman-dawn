// Shoulder feathers, brush and hackles move in the character's space.
// At the apex the long primaries continue up as the wing comes down.
// Compressed rear quills stand proud before the thorn magic breaks out.
import * as T from 'three'
import {V,PI,TAU,sin,cos,max,abs,pow,rand,ramp,mix,tint,scaled,damp} from '../math.js'
import {Form} from '../form.js'
import {casts,CAST} from '../film/light.js'
import {bronze,gilt,rim,white,emboss,strand,enamel} from './masks.js'

function brooch(f,a,s,pivot){
 const {gem}=a
 for(const [x,y,z,offset,c] of [[48,57,20,0,bronze],[39,49,21,6,gilt],[33,43,19,12,rim],[26,33,21,16,gem]]){
  f.oval(pivot.clone().add(V(0,0,offset)),[x,y,z],c,{cols:12,rows:7,attr:c===gem?enamel:emboss})
 }
 for(let j=0;j<9;j++){
  const t=TAU*j/9,s=sin(t),c=cos(t)
  f.oval(pivot.clone().add(V(39*s,49*c,17)),6.7,white,{rows:4,cols:6,attr:emboss})
 }
}
function ruff(f,a,r){
 const {hair,skin,kind}=a
 const dark=tint(hair,skin,.128)
 // Close the rear neck and cover the additional shoulder articulations
 // with overlapping locks, angled outward from the spinal ridge.
 for(let tier=0;tier<3;tier++){
  const n=17+tier*4
  for(let i=0;i<n;i++){
   const t=TAU*(i+tier*.45)/n,x=sin(t),z=cos(t)
   const flare=kind===2?1.13:kind===0?1:.964
   const rear=ramp(.079,-.84,z),neck=ramp(.32,.82,z)
   const rise=15*sin(3*t)+r(-12,10)
   const soft=1.-tier*.2
   const span=mix(256,165,tier*.5)*flare
   const depth=mix(234,197,tier*.5)
   const base=1355+rise+tier*53-66*neck
   const p=V(x*span*.681,base+49,45+depth*z*.671)
   const q=V(x*span,base+34,28+depth*z)
   const h=V(x*span*1.17+12*z,base-22,41+depth*z*1.104)
   const tip=V(x*span*1.226+32*z,base-104-52*rear-53*neck+38*tier,29+depth*z*1.262)
   if(kind===1)tip.y-=32*neck
   const radius=(47+12*abs(x))*soft
   const dye=scaled(dark,r(.771,1.43))
   f.sweep([p,q,h,tip],v=>max(.32,radius*pow(1.002-v,.639)*(1+.191*sin(PI*v))),
    (u,v)=>scaled(tint(dye,skin,.12+.07*sin(TAU*u)),.736+.377*v),{rows:8,sides:7,attr:strand})
  }
 }
 for(const s of [-1,1]){
  const p=V(s*191,1294,234)
  f.sweep([[s*184,1284,197],[s*219,1389,154],[s*199,1443,27],[s*152,1437,-162],[s*60,1252,-206]],
   v=>[27*(1-v*.42),15],a.sash,{sides:10,rows:22,up:V(.951,0,.307*s)})
  brooch(f,a,s,p)
 }
}
function flightFeather(f,start,end,width,dye,live,side,r,tip=false){
 const axis=end.clone().sub(start),norm=axis.clone().normalize()
 const across=V(norm.y,-norm.x,0).normalize()
 if(across.x*side<0)across.negate()
 const scale=axis.length(),phase=r(0,TAU),bend=r(-.081,.041)
 const at=(u,v)=>{
  const x=2*u-1
  const w=width*pow(sin(PI*v)*.994+.006,.633)*(.94+.16*v)
  const arc=Math.sin(PI*v)*scale
  const p=start.clone().addScaledVector(axis,v).addScaledVector(across,x*w+arc*bend)
  p.z+=arc*(.078-.061*abs(x))-.08*x*w
  p.z+=1.3*sin(6.7*v+phase)*x
  return p
 }
 f.grid(6,11,(u,v)=>{
  const x=u*2-1,border=ramp(.89,1,abs(x))
  const line=.489+.5*sin(v*82+phase+5*abs(x))
  const dry=ramp(.6,.713,v)*ramp(.797,.765,v)
  const c=tint(dye,tip?0xe4aa51:0xbb6531,live*.41*dry)
  const tipTone=tint(c,0x151321,.831*ramp(.692,.961,v))
  return {p:at(u,v),c:scaled(tipTone,.601+.241*line+.287*(1.-abs(x))-.1*border),
   a:[0,.549,live*dry*.137,0],uv:[v*.341+abs(x)*.031,u]}
 },side===-1)
 const shaft=Array.from({length:7},(_,i)=>at(.5,i/6))
 f.sweep(shaft,v=>.3+(tip?5.9:4.7)*pow(1.-v,.729),
  (u,v)=>tint(tip?0xb38349:0x754133,0x1b151c,v),{rows:8,sides:4})
}

function wings(actor,a,mat,r){
 const parent=actor.b.chest,rows=[]
 for(const s of [-1,1]){
  const wing=new T.Group(),tip=new T.Group(),feathers=new Form(),ends=new Form()
  wing.position.set(.173*s,.277,-.14);tip.position.set(.484*s,.151,-.016)
  parent.add(wing);wing.add(tip)
  // Two articulated parts. Long primaries live beyond the wrist.
  for(let j=0;j<13;j++){
   const t=j/12,p=V(s*(51+404*t),34+132*t,-8-29*t)
   const q=V(s*(84+603*t),-429+184*t,-80-92*t)
   flightFeather(feathers,p,q,71-16*t,tint(0x632431,0x2e1d33,t),.559,s,r)
  }
  for(let j=0;j<13;j++){
   const t=j/12,p=V(s*(t*146-66),-22+35*t,-28)
   const q=V(s*(113+762*t),-482+477*pow(t,1.52),-143-89*t)
   flightFeather(ends,p,q,76-28*t,tint(0x3c1a28,0x1f1d34,t),1,s,r,true)
  }
  for(let layer=0;layer<3;layer++){
   for(let j=0;j<11;j++){
    const t=j/10,k=layer*.5,x=mix(0,473,t),y=56+162*t+42*sin(PI*t)
    const p=V(s*x,y+34*k,-12+51*k)
    const q=V(s*(x+98+87*t-65*k),y-286+114*k,36*k-64)
    const dye=tint(0x8e3319,0xc87329,t*.23+.57*k)
    flightFeather(feathers,p,q,68-14*k,dye,1-k,s,r)
   }
   for(let j=0;j<8;j++){
    const t=j/7,k=layer*.5
    flightFeather(ends,V(s*(143*t-91),47+57*t,26*k),
      V(s*(164+t*436-142*k),-316+274*t+82*k,-95+75*k),72-21*k,tint(0xaa4926,0x4c1d2b,t),.73,s,r)
   }
  }
  feathers.sweep([[0,-28,3],[s*143,120,-53],[s*287,176,-49],[s*392,204,-33],[s*498,162,-17]],
   v=>[73-33*v,62-32*v],(u,v)=>tint(0x51202b,0x852821,v),{rows:17,sides:10,attr:strand})
  ends.sweep([[s*-97,19,-13],[s*81,54,-8],[s*219,66,21],[s*344,74,-49],[s*467,35,-86]],
   v=>.62+51*pow(1-v,.682),0xb84d21,{rows:13,sides:9,attr:strand})
  for(const [f,b] of [[feathers,wing],[ends,tip]]){
   const mesh=casts(f.mesh(mat,b),CAST);mesh.scale.setScalar(.001)
  }
  rows.push({s,wing,tip})
 }
 let open=0,bend=0,follow=0
 return (t,dt,state)=>{
  const run=actor.running,air=actor.air,magic=actor.magic||0
  open=damp(open,state.spread??max(magic*.782,air,run*.391),15.5,dt)
  const beat=state.wingBeat??sin(t*12.7)
  const impulse=(state.blow||0)*.39
  bend=damp(bend,open*(.221+.749*air*beat)+impulse,24,dt)
  follow=damp(follow,bend,11,dt)
  for(const {s,wing,tip} of rows){
   const lift=.396*(1-open)+.022*sin(t*2.7+s)+.091*run*sin(TAU*actor.phase)
   wing.rotation.set(-.164+.203*open,s*(.949-.736*open+.124*run),s*(lift+bend),'ZYX')
   tip.rotation.set(.138-.152*open,s*(.596-.723*open),s*(-.966+.782*open+follow*1.091),'ZYX')
  }
 }
}

function thorns(actor,a,mat,r){
 const parent=actor.b.chest
 const rows=[]
 for(let j=0;j<3;j++){
  const rank=new Form()
  for(let i=-5;i<=5;i++){
   const x=i/5,sgn=Math.sign(i),h=1.-abs(x)*.56,dx=x*(281+12*j)
   const len=224+93*j-51*abs(x)+r(-19,22)
   const root=V(dx,-53-71*x*x,61*x*x+39)
   const apex=V(x*(len+99)+dx,len*h,-len*(.454+.224*j)+r(-34,13))
   const mid=root.clone().lerp(apex,.371).add(V(6*sgn,38,7))
   const end=apex.clone().add(V(34*x,46,15))
   rank.sweep([root,mid,apex,end],v=>max(.36,(45+16*h-9*j)*pow(1.-v,.731)),(u,v)=>{
    const dark=tint(0x172221,0x63422c,pow(sin(v*PI),2)*.793)
    return scaled(tint(dark,0xf5c05c,ramp(.637,.961,v)),.878+.179*sin(u*TAU*3.))
   },{rows:12,sides:8,attr:(u,v)=>[.15,.415,ramp(.54,.751,v)*.38,0]})
  }
  const m=casts(rank.mesh(mat,parent),CAST)
  m.position.set(0,.348-.129*j,-.124-.019*j);m.scale.setScalar(.001)
  rows.push(m)
 }
 const wave=[0,0,0]
 return (t,dt,state)=>{
  const magic=actor.magic||0,run=actor.running
  for(let i=0;i<rows.length;i++){
   const active=i?wave[i-1]:state.spines??magic
   const k=wave[i]=damp(wave[i],active,14,dt)
   const flap=sin(actor.phase*TAU*2-i*.634)
   rows[i].rotation.x=-.781+.952*k+.086*run*flap-.286*(state.blow||0)
   rows[i].scale.set(.001,.001*(.827+.37*k),.001)
  }
 }
}
function brush(actor,a,mat,r){
 const parent=actor.b.hips,link=new T.Group(),f=new Form()
 link.position.set(0,.016,-.159);parent.add(link)
 for(let j=0;j<19;j++){
  const t=TAU*j/19,dx=cos(t),dy=sin(t)
  const x=r(-49,31),y=r(-19,49)
  const end=V(x+71*dx,y+71*dy,-807+r(-48,47))
  const path=[[0,0,47],[dx*37,31+dy*37,-133],[41+dx*54,dy*49-17,-334],[75*dx,-67+dy*72,-532],[64*dx,dy*69-24,-699],end]
  f.sweep(path,v=>max(.2,(32+25*sin(PI*v))*pow(1.001-ramp(.7,1,v),.61)),
   (u,v)=>scaled(tint(a.hair,0xd99862,ramp(.62,.834,v)),.724+.42*sin(TAU*u)+.33*v),{sides:6,rows:14,attr:strand})
 }
 const mesh=casts(f.mesh(mat,link),CAST);mesh.scale.setScalar(.001)
 return (t,dt,state)=>{
  const run=actor.running
  link.rotation.y=.27*sin(t*2.46)+.34*run*sin(TAU*actor.phase-.6)-.386*actor.lean
  link.rotation.x=-.126+.21*run+.223*(actor.magic||0)+.164*sin(t*3.7)+.21*actor.air
 }
}
export function mantle(actor,a,material){
 const f=new Form(),r=rand(7531+a.kind)
 ruff(f,a,r)
 const mesh=casts(f.mesh(material,actor.b.chest),CAST)
 mesh.geometry.translate(0,-1034.17,35.67).scale(.001,.001,.001)
 return [brush,wings,thorns][a.kind](actor,a,material,r)
}

