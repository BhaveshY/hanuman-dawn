import * as T from 'three'
import {V,UP,PI,TAU,sin,cos,ramp,mix,tint,direction,bell} from '../math.js'
import {group,Form} from '../form.js'

// The small visitor from the courtyard turns up again on the far bank.
// Both wings have separate fore and hind lobes and veins which fan out
// from the thorax. The thin membrane lights from either side.
const scales=`
  float a=vA.x,y=uv.y,x=uv.x;
  vec2 raw=vec2(uv.x*83.,uv.y*57.);
  float grainy=noise2(raw)*.2+noise2(raw*1.72)*.32;
  float thick=max(.005,fwidth(x));
  float vein=abs(fract(x*(a>.5?6.:8.)+.22*sin(y*3.-x*5.))-.5);
  float aa=1.-smoothstep(.019,.104,thick);
  float stripe=1.-smoothstep(.019,.07+thick,vein);
  float borderWing=smoothstep(.82,.93,y+.034*sin(17.*x));
  float lower=smoothstep(.05,.4,y);
  float pearl=length(vec2((y-.9)*1.44,.093*sin(29.*x)));
  float dust=1.-smoothstep(.019,.048,pearl);
  float nearEdge=1.-smoothstep(.004,.02+thick,min(x,1.-x));
  vec3 dark=vec3(.249,.053,.008);
  base=mix(base,dark,(borderWing*.83+stripe*.43*aa)*lower);
  base=mix(base,vec3(1.,.839,.48),dust*.82*aa);
  base*=.85+grainy*.38;
  actor=.65;wrap=.74;velvet=.55;translucency=.63;gloss=.18;shine=32.;
  glow=base*vec3(1.11,1.22,1.93)*(.35+lower*(1.-borderWing*.66)*(1.-stripe*aa*.19));
`
function wing(set,body,s){
 const pivot=group(body,[s*.001,.003,0])
 const f=new Form()
 for(let lobe=0;lobe<=1;lobe++){
  const fore=lobe===0
  const path=new T.CatmullRomCurve3((fore?[
   [.011,0,.026],[.024,0,.04],[.051,0,.052],[.066,0,.054],[.062,0,.033],[.049,0,.011],[.032,0,-.001],[.009,0,-.006]
  ]:[
   [.011,0,.005],[.031,0,.008],[.05,0,.004],[.056,0,-.012],[.051,0,-.027],[.032,0,-.035],[.015,0,-.027],[.007,0,-.016]
  ]).map(q=>V(...q)))
  f.grid(34,7,(u,v)=>{
   const p=path.getPoint(u)
   p.x*=s*(1+.018*sin(u*TAU*(fore?9:7)))
   p.y=(fore?.0022:-.0013)+.011*sin(u*PI)*sin(v*PI)-.004*u*v+.00094*cos(u*TAU*7)*v
   p.multiplyScalar(.018+.982*v)
   p.z+=.011*(1-v)
   const pigment=tint(0xffad25,fore?0xffec83:0xffce39,v)
   return {p,c:pigment,a:[lobe,0,0,0]}
  },s===1)
 }
 f.mesh(set.mat('lemon wing',{surface:scales,double:true}),pivot)
 return pivot
}
// The three pairs span the index and middle fingers. The middle pair
// reaches farther down on the thumb side of the open palm.
export function footTip(s,i){
 const y=(s===-1?[-.00329,-.00369,-.00503]:[-.00433,-.00642,-.00509])[i]
 return V(s*.011337,y,.014-i*.01)
}
export class Sunwing{
 constructor(set){
  this.scene=set.scene
  this.root=group(set.scene);this.root.name='The first visitor'
  this.root.visible=false
  const f=new Form()
  f.oval([0,.003,0],[.0035,.0038,.021],0x5c2a15)
  f.oval([0,.004,.018],[.0045,.0048,.005],0x733613)
  const accents=new Form()
  for(const s of [-1,1]){
   const tip=V(s*.012,.019,.036)
   f.sweep([[s*.002,.007,.018],[s*.006,.011,.029],tip],.00049,0x33170b,{sides:5,rows:6})
   accents.oval(tip,.00123,0xffac20)
   for(let i=0;i<3;i++){
    const z=.01-i*.007
    f.sweep([[s*.002,.003,z],[s*.004,.0006,z+.002],footTip(s,i)],.00042,0x381708,{sides:4,rows:4})
   }
  }
  f.mesh(set.mat('butterfly velvet',{surface:'base*=.94;velvet=.43;actor=.78;'}),this.root)
  accents.mesh(set.material.brass,this.root)
  this.wings=[wing(set,this.root,-1),wing(set,this.root,1)]
  this.lamp=set.light.u.butterfly.value
  this.tookOff=false;this.start=V()
 }
 // The visitor from the first shot returns to the child's outstretched
 // hand. Build its landing plane from the moving fingernails. The root
 // of the wing folds upward before the feet settle on the skin.
 returnVisit(j,hero,t){
  const scene=j.listening,o=this.root,a=scene.age,v=scene.answering
  const foot=hero.local('middle2R'),tip=hero.local('middle3R')
  const near=hero.local('index2R'),across=near.clone().sub(foot).normalize()
  const z=tip.sub(foot).normalize()
  const n=V().crossVectors(z,across).normalize()
  if(n.y<0)n.negate()
  const x=V().crossVectors(n,z).normalize()
  const folded=new T.Quaternion().setFromRotationMatrix(new T.Matrix4().makeBasis(x,n,z))
  folded.multiply(new T.Quaternion().setFromEuler(new T.Euler(.239,-.026,.092,'ZXY')))
  const weight=scene.wing*ramp(.322,.962,hero.unfurl||0)*ramp(2.81,.61,j.m.speed)
  const release=ramp(.841,2.573,v)
  const enter=ramp(.62,2.34,a)
  const simple=V(-.373-.193*cos(a*3.1),1.26+.117*sin(a*4.68)+.059*cos(a*7.1),.491+.156*cos(2.93*a))
   .applyQuaternion(hero.root.quaternion).add(j.hero)
  const launch=V(-.26,1.96,2.74).applyQuaternion(hero.root.quaternion).add(j.hero)
  const hold=foot.lerp(near,.448).addScaledVector(z,.001).addScaledVector(n,.0151).addScaledVector(x,-.0017)
  const takeOff=V().subVectors(j.guide,j.hero).setY(0).normalize()
  const away=j.hero.clone().addScaledVector(takeOff,5.08*release).addScaledVector(UP,1.43+.673*bell(release))
  away.addScaledVector(V().crossVectors(UP,takeOff),.336*sin(release*TAU))
  o.position.copy(launch).lerp(simple,enter).lerp(away,ramp(.73,1.464,v))
  o.position.lerp(hold,weight).addScaledVector(UP,.154*bell(weight))
  const dir=j.m.yaw+PI+.612*sin(a*2.664)
  o.rotation.set(-.19-.192*sin(a*5),dir,.187*sin(a*2.21),'YXZ')
  const yaw=direction(j.hero,j.guide)
  o.quaternion.slerp(new T.Quaternion().setFromAxisAngle(UP,yaw),ramp(.68,1.43,v))
  o.quaternion.slerp(folded,weight)
  const home=ramp(5.2,1.639,scene.from.distanceTo(j.hero))
  o.scale.setScalar(.941*ramp(.61,1.18,a)*ramp(2.83,2.18,v)*home)
  o.visible=o.scale.x>.004
  if(o.visible)this.lamp.copy(o.position)
  return 1-ramp(.39,.952,weight)
 }
 update(j,hero,t,opening){
  const u=j.intro,o=this.root,active=opening||u<5.4&&j.idx===0
  const glade=j.part==='dusk'&&j.timePart<8.9
  const end=j.part==='sunrise'&&j.mode==='play'
  const answer=!!j.listening
  o.visible=active||glade||end||answer
  this.lamp.set(1e4,0,0)
  if(!o.visible)return
  let flight=1
  const p=o.position
  if(active){
   if(opening||u<.18||!this.tookOff){
    this.start.copy(hero.local('index3R',V(.003,.009,.011)))
    this.tookOff=!opening
   }
   const k=ramp(.15,5.4,u),turn=ramp(.098,.66,u)
   flight=ramp(.032,.38,u)
   const q=j.land.mangoes[0].p
   p.copy(this.start)
   p.x-=.21*turn-.19*sin(k*PI*3.46)*turn
   p.z-=.176*turn
   p.y+=turn*.46+turn*(.13*sin(t*4.68)+.042*sin(t*9.1))
   p.lerp(q,ramp(.13,1,k))
   p.addScaledVector(UP,.26*bell(k)+.53*ramp(.68,.92,k))
   o.rotation.set(.16-.45*flight,-2.14+.15*sin(t*.71)-1.9*ramp(.38,2.1,u),.12*sin(t*1.37)+turn*.32*sin(t*3.14),'YXZ')
   o.scale.setScalar(.834*(1.-ramp(4.81,5.35,u)))
   this.lamp.copy(p)
  }else if(answer){
   flight=this.returnVisit(j,hero,t)
  }else if(glade){
   const time=j.timePart,k=ramp(.22,8.52,time)
   p.copy(j.land.doe).lerp(j.guide,k)
   p.x+=.48+.85*sin(time*2.7);p.z+=.132+.7*cos(time*2.31)
   p.y+=.61+.28*sin(time*3.9)+.76*k
   o.scale.setScalar(1.7*bell(time/8.9)**.53)
   o.rotation.set(-.31,direction(p,j.guide),.31*sin(time*2.68),'YXZ')
  }else{
   const q=j.land.tip,time=j.timePart
   p.copy(q)
   p.y+=1.17+.21*sin(time*2.3)+.12*sin(time*3.77)
   p.x+=.54+.7*sin(time*.78);p.z+=.67*cos(time*1.133)
   o.scale.setScalar(1.4*ramp(.76,3.8,time))
   o.rotation.set(-.26,time*.77,.23*cos(time*2.81),'YXZ')
  }
  const clock=t*TAU*6.86
  const wingline=mix(.96+.19*sin(t*4.87)+.09*sin(t*1.24)+.34*sin(t*8.01)**13,.56+.825*sin(clock)+.066*cos(clock*2),flight)
  for(const [i,w] of this.wings.entries())w.rotation.z=(i?-1:1)*(-wingline+.025*sin(i+t*2.6))
 }
}
