// Three independent muzzle and jaw profiles. Each profile is a stack of
// vertical sections along the bridge, with a second skin inside the lips.
// The pivot is at the back teeth. The front teeth follow the moving gum.
import {V,Q,PI,TAU,sin,cos,max,abs,pow,ramp,mix,tint,scaled,spline,gauss} from '../math.js'
import {gilt,bronze,emboss,strand} from './masks.js'

const gums=0x6d1c26,gap=0x230f18,tongue=0xae4045,root=0xb78756,tip=0xffecd0
const wild=0x211323
const nose=[
 [[135,63,1513,1617],[192,121,1519,1659],[244,114,1532,1663],[301,87,1549,1653],[368,66,1560,1638],[419,48,1572,1630],[449,24,1587,1621],[454,0,1607,1607]],
 [[155,57,1523,1638],[213,97,1523,1676],[271,86,1546,1674],[345,69,1553,1662],[412,50,1510,1631],[452,31,1455,1587],[468,18,1421,1534],[471,0,1420,1420]],
 [[126,71,1512,1616],[193,143,1514,1654],[254,144,1538,1663],[297,121,1553,1657],[362,102,1558,1654],[419,98,1569,1662],[438,102,1574,1668],[452,68,1580,1657],[454,0,1625,1625]]
]
const chins=[
 [[112,80,1436,1525],[181,122,1422,1544],[228,110,1427,1535],[287,90,1446,1531],[339,67,1472,1544],[391,52,1494,1550],[423,41,1510,1554],[434,0,1536,1536]],
 [[99,82,1436,1556],[180,102,1437,1523],[242,93,1446,1535],[313,72,1465,1541],[374,49,1493,1540],[415,21,1497,1516],[430,0,1503,1503]],
 [[88,63,1421,1521],[158,141,1398,1537],[210,152,1404,1548],[270,143,1417,1538],[313,124,1433,1537],[366,102,1452,1544],[407,88,1481,1550],[419,0,1524,1524]]
]
function signed(x,e){return Math.sign(x)*pow(abs(x),e)}
function loft(f,sections,surface,{rows=28,cols=32,power=.797,chop}={}){
 const curves=[1,2,3].map(k=>sections.map(s=>[s[0],s[k]]))
 const start=sections[0][0],finish=sections.at(-1)[0]
 f.grid(cols,rows,(u,v)=>{
  const z=mix(start,finish,v),t=u*TAU
  const x=signed(sin(t),power),y=signed(cos(t),power)
  const [radius,bottom,top]=curves.map(h=>spline(h,z))
  const p=V(x*radius,mix(bottom,top,.5+y*.5),z)
  chop?.(p,x,y,v)
  return {p,c:surface(x,y,v,p),uv:[u*2,v],a:[0,.19,0,.24]}
 },false,true)
}
function incisor(f,path,r,c,d=tip){
 const brush=(u,v)=>scaled(tint(c,d,ramp(0,.64,v)),.952+.068*sin(TAU*u*2+.58*v))
 f.sweep(path,v=>[r*pow(1.002-v,.665),r*.78*pow(1.002-v,.77)],brush,{sides:r>24?12:8,rows:r>24?15:8})
}
function pad(f,{kind,w,skin,hair,muzzle},s){
 const snout=kind===2
 const rim=snout?tint(muzzle,0xbc6761,.41):0x251827
 const size=snout?1.27:.831
 const center=V(s*(snout?47:23),snout?1620:1624,snout?470:462)
 const right=V(s,.184,-.12).normalize(),up=V(-.16*s,.91,-.223).normalize()
 f.grid(20,9,(u,v)=>{
  const d=TAU*u,t=sin(d),h=cos(d)
  const r=(mix(1,.41,v)+.14*sin(v*PI*1.76))*ramp(1.04,.97,v)
  const q=(snout?22:14)*size*r
  const p=center.clone().addScaledVector(right,q*t*(.83+.24*h)).addScaledVector(up,q*1.25*h)
  p.z+=size*(12*sin(PI*v)-18*v-8)
  return {p,c:scaled(rim,.23+.998*sin(PI*v)),a:[0,0,0,.39]}
 },s===1,true)
 f.oval(center.clone().add(V(0,0,-13)),[19*size,23*size,12],0x140c12,{cols:12,rows:7})
}
function beastMuzzle(f,a){
 const {kind,skin,muzzle}=a,boar=kind===2
 loft(f,nose[kind],(x,y,v,p)=>{
  const bridge=tint(muzzle,skin,ramp(.05,.81,y)*(.977-.362*v))
  const stripe=.18*pow(.5+.5*cos((v*3.1+y*.451)*TAU),4)*ramp(.44,.9,y)
  const lip=ramp(-.752,-.981,y)
  return scaled(tint(bridge,wild,lip*.831),(.849+.12*y+.216*abs(x))*(1-stripe))
 },{chop:(p,x,y,v)=>{
  const bridge=ramp(.125,.37,v)*ramp(.88,.689,v)*ramp(.28,.99,y)
  p.y+=bridge*(2.89*sin(v*48+x*x*2.15)-5*x*x)
  p.z-=ramp(.85,1,v)*7*gauss(x*11,0)
 }})
 if(boar){
  f.oval([0,1621,433],[108,69,33],(u,v,p,d)=>tint(tint(muzzle,skin,.29),0xae5050,(.58+.42*d.y)*ramp(-.11,.8,d.z)),{cols:32,rows:14,
   warp:(p,d)=>{p.x*=1.+.054*cos(d.y*PI)-.116*d.y;p.y-=12*pow(1-abs(d.x),4);p.z-=12*d.y}})
 }else{
  f.oval([0,1620,433],[55,36,29],(u,v,p,d)=>scaled(0x291d2c,.74+.67*d.y+.316*d.z),{cols:28,rows:13,
   warp:(p,d)=>{p.x*=1+.573*d.y;p.y+=9*abs(d.x);p.z-=3*d.y}})
  f.sweep([[0,1617,459],[0,1601,451],[0,1587,445],[0,1577,435]],2.58,0x21131f,{sides:5,rows:9})
 }
 for(const s of [-1,1]){
  pad(f,a,s)
  for(let k=0;k<3;k++){
   const h=1594+k*12
   const x=(boar?105:68)-k*1.52
   f.sweep([[s*(x-26),h,389],[s*(x-3),h-2,355],[s*(x+18),h+9,309],[s*(boar?141:119),h+16,254]],v=>5.3*sin(PI*v)+.3,
    scaled(skin,.567+.075*k),{rows:11,sides:5})
   for(let j=0;j<3;j++){
    const z=384-14*j+4*k
    const px=x-.172*(z-355)+2
    f.oval([s*px,1579+k*9.1,z],2.42,0x3e201b,{cols:5,rows:4})
   }
  }
  if(!boar)incisor(f,[[s*63,1579,376],[s*69,1544,372],[s*69,1514,361],[s*60,1490,348]],14.8,root)
  for(let j=0;j<5;j++){
   const z=269+18*j,x=boar?129-6.1*j:92-5*j,y=1552+2.7*j
   incisor(f,[[s*x,y+12,z],[s*x,y-9,z-2],[s*(x-3),y-23-j%2*4,z-6]],9.51,root)
  }
  f.sweep([[s*(boar?127:91),1563,204],[s*(boar?139:111),1557,244],[s*(boar?123:94),1553,295],[s*(boar?97:56),1567,386]],v=>7.83*sin(PI*v)+.52,tint(wild,muzzle,.35),{rows:16,sides:7})
 }
 f.oval([0,1549,209],[boar?119:94,49,121],gap,{cols:20,rows:10})
 for(const s of [-1,1]){
  const h=boar?1558:1561
  const path=boar?[[128,249],[110,312],[95,362],[92,403],[65,416],[0,433]]:[[101,254],[86,314],[59,371],[48,405],[29,421],[0,429]]
  f.sweep(path.map(([x,z],i)=>[s*x,h-11+3.516*i,z]),v=>7.1+3*sin(v*PI),
    (u,v)=>tint(tint(gums,wild,.48),muzzle,.199*sin(u*TAU)),{rows:24,sides:8})
  for(let j=0;j<4;j++){
   const x=(j+.484)*(boar?14.51:8.24)
   const z=boar?421-j*.31:423-2.21*j
   incisor(f,[[s*x,h+14,z-2],[s*x,h+1,z],[s*x,h-10-j%2*4,z-3]],boar?9.53:6.19,root)
  }
 }
}
function hooked(f,a){
 const reed=0xd88d2e,root=0x91482a
 loft(f,nose[1],(x,y,v,p)=>{
  const horn=scaled(tint(reed,0xffcf5b,.36+.389*y),1+.053*cos(v*131.+y*4.))
  const edge=ramp(-.716,-.962,y)
  return tint(tint(horn,root,ramp(.4,.062,v)),0x361b21,max(edge,ramp(.747,.956,v)))
 },{power:.899,chop:(p,x,y,v)=>{p.y+=12*(1-abs(x))*ramp(.623,.94,y)}})
 for(const s of [-1,1]){
  f.sweep([[s*65,1604,188],[s*86,1597,241],[s*76,1592,301],[s*61,1593,355],[s*38,1597,388]],v=>9.77*sin(v*PI)+.57,0xae5a1d,{sides:6,rows:15})
  f.oval([s*77,1626,270],[12,8,24],0x381c1b,{rotate:Q().setFromAxisAngle(V(0,0,1),s*.676),cols:14,rows:7})
 }
 f.oval([0,1538,206],[82,61,89],gap,{cols:16,rows:11})
}
export function growl(top,bottom,a){
 const {kind,skin,muzzle,hair}=a,boar=kind===2,bird=kind===1
 if(bird)hooked(top,a)
 else beastMuzzle(top,a)
 loft(bottom,chins[kind],(x,y,v)=>{
  const beard=tint(muzzle,hair,ramp(-.31,-.92,y)*.467)
  const dye=bird?tint(0xcb7931,0x301823,ramp(.732,1,v)):tint(skin,beard,.631+.315*v)
  return tint(dye,gap,ramp(.461,.834,y))
 })
 bottom.oval([0,1519,287],[bird?55:boar?74:61,20,109],(u,v,p,d)=>scaled(tongue,.47+.463*d.y),{cols:17,rows:9,
  warp:(p,d)=>{p.y+=9*d.z-5*gauss(d.x*7,0)}})
 if(bird)return
 for(const s of [-1,1]){
  if(boar){
   const path=[[s*89,1488,322],[s*136,1497,368],[s*185,1550,383],[s*191,1612,364],[s*162,1650,343]]
   incisor(bottom,path,37,root)
   bottom.sweep(path.slice(0,2),v=>33-3*v,bronze,{rows:6,sides:12,attr:emboss})
   bottom.sweep([[s*119,1485,347],[s*132,1493,364],[s*138,1500,371]],v=>31.6+3*sin(v*PI),gilt,{rows:7,sides:13,attr:emboss})
  }else{
   incisor(bottom,[[s*38,1527,394],[s*46,1553,405],[s*49,1570,415],[s*52,1594,409]],12,root)
  }
  for(let j=0;j<5;j++){
   const z=245+29*j,x=boar?121-8.6*j:92-12*j,y=1522+2.82*j
   incisor(bottom,[[s*(x-6),y-13,z],[s*x,y+6,z+3],[s*(x-2),y+18,z+5]],10.4,root)
  }
  const tuft=boar?26:19
  for(let i=0;i<5;i++){
   const x=s*(i+.33)*18.5,z=boar?272:264
   const y=boar?1427:1453
   bottom.sweep([[x,y+52,z+15],[x*1.12,y+7,z-12],[x*1.07,y-28,z-38],[x*1.2,y-36+5*i,z-81]],v=>.4+tuft*pow(1-v,.602),
    scaled(hair,1.121-i*.047),{rows:8,sides:6,attr:strand})
  }
 }
}

