import * as T from 'three'
import {V,TAU,UP,forward,sin,cos,min,max,ramp,mix,rand,scaled,tint} from '../math.js'
import {Form} from '../form.js'
import {casts,CAST} from '../film/light.js'
import {whorl,spray} from './leaf.js'

function jointed(set,f,links,name,spec){
 const mesh=f.mesh(set.material[name],set.scene)
 mesh.name=name==='bark'?'A bough under load':'New growth'
 casts(mesh,CAST)
 const g=mesh.geometry,p=g.attributes.position,n=g.attributes.normal
 const relative=p.array.slice(),direction=n.array.slice()
 p.setUsage(T.DynamicDrawUsage);n.setUsage(T.DynamicDrawUsage)
 for(let i=0;i<links.length;i++){
  const base=spec.rest[links[i]]
  relative[3*i]-=base.x;relative[3*i+1]-=base.y;relative[3*i+2]-=base.z
 }
 g.computeBoundingSphere();g.boundingSphere.radius+=2.63
 const x=V()
 return (rings,active,visible)=>{
  mesh.visible=visible
  if(!active)return
  for(let i=0;i<links.length;i++){
   const k=rings[links[i]]
   x.fromArray(relative,3*i).applyQuaternion(k.q).add(k.p)
   p.setXYZ(i,x.x,x.y,x.z)
   x.fromArray(direction,3*i).applyQuaternion(k.q)
   n.setXYZ(i,x.x,x.y,x.z)
  }
  p.needsUpdate=n.needsUpdate=true
 }
}

export function pliant(set,spec){
 const {rest,n,width,height}=spec
 const wood=new Form(),green=new Form(),ln=[],lf=[],r=rand(584607)
 const right=[],normal=[],along=[]
 for(let i=0;i<=n;i++){
  const axis=rest[min(n,i+1)].clone().sub(rest[max(0,i-1)]).normalize()
  const across=axis.clone().cross(UP).normalize()
  right.push(across);along.push(axis);normal.push(across.clone().cross(axis).normalize())
 }
 const shell=(i,a,x=0)=>{
  const t=i/n,s=sin(a),h=cos(a)
  const knot=(1-ramp(.78,.952,t))*ramp(-.04,.132,t)
  const bark=(.047*sin(5*a+.11*i)+.048*sin(8*a-.084*i)+.019*sin(11*a+i*.157))*knot
  return rest[i].clone().addScaledVector(right[i],(width[i]*(1+bark)+x)*s)
   .addScaledVector(normal[i],(height[i]*(1+bark)+x)*h)
 }
 wood.grid(24,n,(u,v,x,i)=>{
  const p=shell(i,TAU*u),rough=.94+.085*sin(17.91*u+.739*i)
  ln.push(i)
  return {p,c:scaled(0xdbbc8f,rough),uv:[2*u,v*6.28],a:[.76,.02,.2*(1-v)]}
 },false,true)
 wood.grid(24,5,(u,v)=>{
  ln.push(n)
  const p=shell(n,TAU*u).lerp(rest[n],v).addScaledVector(along[n],v*(.134+.018*cos(TAU*8*u)))
  return {p,c:tint(0xbb966f,0x806a42,v),uv:[.5+sin(TAU*u)*.31*(1-v),.5+cos(TAU*u)*.31*(1-v)],a:[.3,.12,.17]}
 },false,true)
 const fill=i=>{
  while(ln.length<wood.count)ln.push(i)
  while(lf.length<green.count)lf.push(i)
 }
 for(let k=0;k<12;k++){
  const j=r.int(3,n-1),a=r(1.16,4.79)
  const q=shell(j,a,-.024),branch=right[j].clone().multiplyScalar(sin(a))
  branch.y=.37+cos(a)
  const top=q.clone().addScaledVector(branch,r(.26,.873)).addScaledVector(along[j],r(.11,.38))
  const elbow=q.clone().lerp(top,.62);elbow.y-=.036
  wood.sweep([q,elbow,top],v=>mix(.032,.006,v),0xb18a54,{sides:6,rows:6})
  whorl(green,top,branch,r,r(.249,.496),[0x4c853b,0x6da947,0x446835,0x9ca538],r.int(5,9),.43)
  const start=shell(j,a,-.022)
  if(k%2===1){
   const stalk=V(.07,-1,.21).normalize()
   const end=start.clone().addScaledVector(stalk,r(.6,1.435))
   const stem=new T.CatmullRomCurve3([start,elbow.clone().lerp(end,.425),end])
   wood.sweep(stem,[.018,.012,.003],0xab824e,{sides:5,rows:7})
   for(let i=0;i<5;i++){
    const u=r(.58,1)
    const p=stem.getPoint(u)
    const v=forward(r(0,TAU));v.y=r(-.48,.126)
    spray(green,p,v,r(.097,.263),.069,r.pick([0xbdc74c,0x669442,0x469445,0xf18521]),r(-.6,.68),r,.35,3,5)
   }
  }
  fill(j)
 }
 // Fork the end under the saddle. The stems and petioles ride the
 // same terminal cross section, even through the recoil at take-off.
 for(let k=0;k<5;k++){
  const side=k%2?-1:1,base=shell(n,k*1.17+.59).lerp(rest[n],.452)
  const axis=along[n].clone().multiplyScalar(.641+.263*sin(k*2.43))
  axis.addScaledVector(right[n],side*(.356+.163*cos(k*8.01)))
  const out=base.clone().add(axis);out.y-=.163+.15*k
  const neck=base.clone().lerp(out,.617).addScaledVector(right[n],-.068*side)
  neck.y-=.075
  const stem=new T.CatmullRomCurve3([base,neck,out])
  wood.sweep(stem,[.069,.037,.008],0xc19d68,{sides:7,rows:8})
  whorl(green,out,axis,r,.236,[0x81a848,0x718c3a,0xb0a937,0x629442],5,.218)
  for(const u of [.473,.65,.836]){
   const leaf=V(.65*side,r(-.618,.277),r(-.6,.6)).normalize()
   spray(green,stem.getPoint(u),leaf,.216,.054,r.pick([0x4b913f,0x8db642,0x6ba348]),r(-.73,.53),r,.36,3,5)
  }
  fill(n)
 }
 // Fine inner fibres are exposed at the failing fork.
 for(let k=0;k<21;k++){
  const i=9+Math.floor(k/8),a=.49+r(-.63,.67)
  const p=shell(i,a,-.021),q=p.clone().addScaledVector(along[i],-.032)
  q.y+=.043
  const tip=q.clone().addScaledVector(along[i],r(-.163,-.076))
  tip.y+=r(.05,.18)
  wood.sweep([p,q,tip],u=>.011*(1.-u*.965),0xffad59,{rows:4,sides:5})
  fill(i)
 }
 const branches=jointed(set,wood,ln,'bark',spec)
 const leaves=jointed(set,green,lf,'newLeaf',spec)
 let last=null
 return j=>{
  const flex=j.canopy.branch
  const visible=j.hero.distanceToSquared(spec.rest[n])<44*44
  const active=visible&&(flex!==last||j.canopy.involved)
  branches(flex.rings,active,visible);leaves(flex.rings,active,visible)
  last=visible?flex:null
 }
}

