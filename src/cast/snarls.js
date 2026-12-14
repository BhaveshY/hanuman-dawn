import * as T from 'three'
import {V,PI,TAU,sin,cos,max,abs,pow,ramp,mix,clamp,tint,scaled,spline,gauss} from '../math.js'
import {Form} from '../form.js'
import {casts,CAST} from '../film/light.js'
import {diadem,metalwork,emboss,strand,enamel,bronze,gilt,rim,white} from './masks.js'
import {mantle} from './mantles.js'
import {growl} from './fang.js'

const origin=V(0,1588.05,81.8)
function cranium(f,a){
 const {w,skin,kind,hair,muzzle}=a
 // Rounded temples, hollow sockets, a wide zygomatic arch and a cleft
 // between the ears and the mandible.
 const profile=[[1398,56,-14,128],[1431,98,-49,173],[1484,132,-80,206],[1535,153,-97,245],
  [1580,166,-101,269],[1624,181,-97,279],[1659,172,-94,262],[1701,163,-84,281],[1722,157,-73,271],
  [1773,137,-39,244],[1816,102,-1,185],[1852,30,67,113],[1855,0,85,85]]
 const columns=[1,2,3].map(k=>profile.map(p=>[p[0],p[k]]))
 f.grid(62,42,(u,v)=>{
  const t=u*TAU,x=sin(t),z=cos(t),y=mix(1398,1855,v)
  const [radius,b,e]=columns.map(s=>spline(s,y)),r=abs(x)*radius
  const soft=ramp(.23,.82,z)
  const eye=gauss((r-73)/47,(y-1657)/25)
  const cheek=gauss((r-122)/44,(y-1602)/23)
  const cheekbone=(9*cheek-13*eye)*soft
  const p=V(x*radius*w,y,mix(b,e,.5+z*.5)+cheekbone)
  const zone=gauss((r-78)/91,(y-1650)/46)*soft
  const base=tint(skin,hair,.452*zone+.41*ramp(1586,1456,y))
  return {p,c:scaled(base,1.012-.495*zone+.081*cheek+.099*z),a:[0,.12,0,.24]}
 },false,true)
 for(const s of [-1,1]){
  const paint=tint(skin,hair,.48)
  for(let i=0;i<5;i++){
   const h=(kind===1?1563:1610)-i*(kind===1?18.4:23.1),dx=(139-4.1*i)*w,dz=212-i*1.07
   const near=kind===1?238:kind===0?194:176
   const p=[[dx-41,h,dz+8],[dx+9,h-(i===0?7:13),dz+18],[dx+32,h-7,dz-29],[near*w,h+13-3*i,dz-75],
   [(near+23)*w,h+38-i*7.1,dz-89]]
   const band=kind===0?i%2:kind===1?i/7:.1
   const tintA=tint(paint,muzzle,band*.252)
   f.sweep(p.map(([x,y,z])=>[x*s,y,z]),v=>[(kind===1?15:23)*pow(1.002-v,.633),33*pow(1.002-v,.537)],
   (u,v)=>scaled(tint(tintA,hair,.43*v),.741+.349*sin(TAU*u)+.2*v),{rows:11,sides:9,attr:strand,up:V(0,1,0)})
   const path=p.slice(0,4).map(([x,y,z],i)=>[x*s,y+3.1,z+[22,34,27,10][i]])
   f.sweep(path,v=>max(.3,(3.4+1.6*band)*sin(v*PI)),i%2?scaled(muzzle,.66):tint(a.gem,skin,.211),{rows:10,sides:5})
  }
 }
}
function auricle(f,a,s){
 const {kind,w,hair,skin,muzzle,gem}=a
 const length=kind===2?121:kind===1?96:142
 const sweep=kind===2?57:kind===1?136:163
 for(let layer=0;layer<2;layer++){
  f.grid(15,14,(u,v)=>{
   const y=2*v-1,flare=sin(PI*u)
   const cut=1-ramp(.07,1,u)
   const margin=1.-ramp(.68,.92,abs(y))
   const angle=64*pow(cut,.691)+17*flare
   const edge=u*length*(1+.182*y*flare)
   const x=(139*w+edge)+y*16*flare
   const h=1630+sweep*pow(u,1.37)+y*angle+12*flare
   const z=106-61*u+76*flare-32*margin*flare-17*y*flare-layer*(12+39*flare)
   return {p:V(s*x,h,z),c:layer?hair:tint(skin,tint(muzzle,0x6a2229,.691),margin*ramp(.199,.38,u)*cut),a:[0,.147,0,.29]}
  },(s<0)!==!!layer)
 }
 const knot=V(s*(203*w+21),1606,199)
 f.sweep([[s*(149*w),1633,107],[s*(182*w+17),1629,159],knot],v=>16-9*v,gilt,{rows:8,sides:9,attr:emboss})
 f.oval(knot,[13,14,9],rim,{attr:emboss})
 f.oval(knot.clone().add(V(0,1,8)),[8,9,5],gem,{attr:enamel})
 return knot
}
function earring(f,a,s,pivot){
 const {kind,gem}=a
 const length=kind===0?44:kind===1?34:49
 const design=(d,r,z,t=0)=>V(s*(d*sin(t)+9),-length+r*cos(t),z+8*sin(t)+9)
 for(const [w,r,z,h] of [[26,length,4,5.75],[19,length-7,1,2.4]]){
  f.sweep(Array.from({length:17},(_,j)=>design(w,r,z,j*TAU/17)),h,r===length?gilt:rim,{closed:true,rows:24,sides:7,attr:emboss})
 }
 for(let j=0;j<5;j++){
  const p=design(26,length,5,PI+(j-2)*.34)
  f.oval(p,[7,8,7],j%2?rim:bronze,{rows:4,cols:6,attr:emboss})
 }
 f.oval(design(24,length+16,4,PI),[8,16,8],gem,{rows:6,cols:7,attr:enamel})
}
function eye(f,a,s,xf,yf,zf,width,scale,extra,markers){
 const {kind,hair,skin,muzzle}=a
 const half=width*.5,ht=21.5*scale,slope=(extra?11:13.6)*scale,socket=extra?.8:.49
 const skull=(x,q,lid=0)=>{
  const edge=pow(max(0,1-x*x),.676)
  const y=yf+slope*x+ht*q*edge
  const z=zf-socket*half*x+12*scale*edge*(1-.409*q*q)+lid
  return V(s*(xf+x*half),y,z)
 }
 for(const layer of [0,1]){
  f.grid(22,9,(u,v)=>{
   const x=2*u-1,q=2*v-1,xx=x*(layer?1:1.13),yy=q*(layer?1:1.42)
   const p=skull(xx,yy,layer?5.7*scale:0)
   const uv=[s*(x*.918+.069),q*pow(1-x*x,.676)+slope*x/ht]
   markers.push({id:f.count,dy:yf+slope*xx-p.y,extra})
   return {p,c:layer?0xffbb33:0x160d17,a:layer?[0,0,0,1]:[0,.21,0,.16],uv}
  },s===-1)
 }
 for(const top of [-1,1]){
  const first=f.count,from=x=>skull(2*x-1,top*1.132,scale*4.32),p=Array.from({length:15},(_,j)=>from(j/14))
  f.sweep(p,v=>max(.09,(top<0?6.01:7.96)*scale*(.289+.78*sin(v*PI))),
   (u,v)=>scaled(top===1?hair:tint(hair,skin,.552),.671+.568*v),{rows:17,sides:7,attr:strand})
  for(let j=first;j<f.count;j++){
   const t=Math.floor((j-first)/8)/17
   markers.push({id:j,dy:-(top*1.132*ht)*pow(max(0,1-(2*t-1)**2),.676),extra})
  }
 }
 // The brows carry out over the temple like the black sweep of a dancer's eye.
 for(let j=0;j<(extra?1:3);j++){
  const rise=extra?9:17
  const path=[
   [xf-half*.938,yf+rise*scale,zf+socket*half+9],
   [xf-half*.354,yf+scale*(32+j*5.7),zf+socket*half*.52+17],
   [xf+half*.599,yf+scale*(44+j*8.6),zf-socket*half*.458+14],
   [xf+half*1.409,yf+scale*(53+j*8.9),zf-.906*socket*half-6],
   [xf+half*1.932,yf+scale*(68+j*7.1),zf-1.742*socket*half-22]
  ]
  f.sweep(path.map(([x,y,z])=>[s*x,y,z]),v=>scale*(j===0?19:14)*pow(1.002-v,.55)*(.526+.53*ramp(0,.27,v)),
   (u,v)=>scaled(hair,.828+j*.391+.153*sin(TAU*u)),{rows:16,sides:9,attr:strand})
 }
 const kohl=Array.from({length:8},(_,j)=>skull(j/7,-1.71,1.07*scale))
 f.sweep(kohl,v=>.3+(extra?1.8:3.41)*sin(v*PI),kind===1?rim:scaled(muzzle,1.072),{rows:13,sides:6})
}
function facial(f,a,markers){
 const {kind,w,muzzle}=a
 for(const s of [-1,1]){
  eye(f,a,s,(kind===2?83:74)*w,1661,270,kind===2?114:103,kind===0?1.044:.989,false,markers)
  if(kind===1){
   eye(f,a,s,138,1620,250,59,.698,true,markers)
   eye(f,a,s,154,1586,243,48,.576,true,markers)
  }
  // Ochre eyebrows and a pale cut-in beneath the eyes.
  const x=kind===2?111:105
  const pallor=tint(white,muzzle,kind===1?.37:.56)
  f.sweep([[s*x*w,1631,254],[s*(x+14)*w,1637,243],[s*(x+34)*w,1652,224],[s*(x+53)*w,1686,183]],
   v=>sin(v*PI)*5.97+.1,pallor,{rows:12,sides:6})
  for(let i=0;i<4;i++){
   const p=V(s*(91+i*13)*w,1624+i*6,258-i*6)
   f.oval(p,3.8,kind===1?gilt:rim,{cols:6,rows:4,attr:emboss})
  }
 }
 for(const s of [-1,1]){
  f.sweep([[s*15,1660,251],[s*18,1689,270],[s*28,1718,274],[s*35,1749,258]],v=>5.94*sin(v*PI)+.37,gilt,{rows:12,sides:6,attr:emboss})
 }
}
function mount(f,material,parent,offset=origin,markers){
 const g=f.geometry()
 g.translate(-offset.x,-offset.y,-offset.z).scale(.001,.001,.001)
 if(markers){
  g.morphTargetsRelative=true
  g.morphAttributes.position=[false,true].map(extra=>{
   const d=new Float32Array(f.count*3)
   for(const p of markers)if(p.extra===extra)d[3*p.id+1]=.001*p.dy
   return new T.Float32BufferAttribute(d,3)
  })
 }
 const mesh=casts(new T.Mesh(g,material),CAST)
 parent.add(mesh)
 return mesh
}
export function snarl(actor,a,light,values){
 const top=new Form(),mouth=new Form(),marks=[],eyes=new Form()
 const material=metalwork(light,null,values)
 actor.plumage=mantle(actor,a,material)
 cranium(top,a)
 growl(top,mouth,a)
 diadem(top,a)
 facial(eyes,a,marks)
 const parent=actor.b.head,stud=[]
 for(const s of [-1,1]){
  const pivot=auricle(top,a,s),f=new Form()
  earring(f,a,s,pivot)
  const jewel=mount(f,material,parent,V())
  jewel.position.copy(pivot).sub(origin).multiplyScalar(.001)
  stud.push(jewel)
 }
 const hinge=V(0,1543,117)
 const jaw=mount(mouth,material,parent,hinge)
 jaw.position.copy(hinge).sub(origin).multiplyScalar(.001)
 mount(top,material,parent)
 const mask=mount(eyes,material,parent,origin,marks)
 return (t,face,run)=>{
  const {blink,open,wide}=face
  const power=actor.magic||0
  material.uniforms.magic.value=power
  const spare=actor.variant===1?ramp(.027,.572,power):1
  mask.morphTargetInfluences[0]=clamp(blink*.999+.14-.178*wide+.09*sin(t*2.7))
  mask.morphTargetInfluences[1]=max(.991-spare,clamp(blink*1.26))
  jaw.rotation.x=-.042+open*.519+.042*run+.022*sin(3.43*t)
  for(let j=0;j<2;j++){
   const e=stud[j]
   e.rotation.z=(j?1:-1)*.063+sin(t*3.1+j*.31)*.057+.143*run*cos(actor.phase*TAU+1.03)
   e.rotation.x=.128+run*(.12+.235*cos(actor.phase*TAU*2+.17))
  }
 }
}

