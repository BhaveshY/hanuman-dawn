import * as T from 'three'
import {V,Q,Z,UP,PI,TAU,sin,cos,max,ramp,abs,tint,scaled,rand,flat,bell,forward,direction,deltaAngle,atan2,clamp,mix} from '../math.js'
import {Form,group} from '../form.js'
import {casts,CAST} from '../film/light.js'
import {grip} from './pannier.js'
import {figHands} from './fig-hand.js'
import {Glider} from './glider.js'
import {fitPerches,flightLine,catchTime,tossTime,takeoffPhase} from '../play/honey.js'

const surface=`
 actor=.32;
 if(vA.x<.5){
  // Rough cork, with small transverse lenticels.
  float ridges=noise2(uv*vec2(23.,5.));
  float dots=noise2(uv*vec2(9.,129.));
  base*=.74+.341*ridges+.37*smoothstep(.71,.91,dots);
  gloss=.041;velvet=.075;
 }else if(vA.x<1.5){
  float side=abs(uv.x-.5);
  float tooth=uv.y-.173*side-.39*side*side+.015*noise2(uv*5.);
  float rib=abs(fract(tooth*10.+.351)-.5);
  float mid=(1.-smoothstep(.007,.028,side))*(1.-uv.y);
  float vein=smoothstep(.406,.477,rib)*(1.-1.74*side);
  float film=noise2(uv*vec2(31.,73.));
  base*=.78+.22*film+(.103+film*.19)*vein;
  base+=vec3(.27,.174,.031)*mid;
  gloss=.094;shine=37.;velvet=.08;translucency=.741;wrap=.27;
 }else{
  float rib=cos(uv.x*69.115+.28*sin(uv.y*5.24));
  float freckles=noise2(uv*vec2(57.,39.));
  base*=.886+.062*rib+.14*freckles;
  base+=smoothstep(.79,.92,freckles)*vec3(.38,.244,.092);
  skin=.27;wrap=.28;gloss=.178;velvet=.147;shine=46.;
  glow=base*(.122+.212*night)*vA.y;
 }
`
function banyanLeaf(f,at,ray,w,length,r,bright){
 const x=ray.clone().normalize(),z=V().crossVectors(x,UP).normalize().applyAxisAngle(x,r(-.579,.561))
 const y=V().crossVectors(z,x).normalize()
 const droop=r(.21,.59),roll=r(-.35,.35)
 const base=at.clone().addScaledVector(x,length*.147)
 f.sweep([at,base],v=>.00261-.0013*v,0x88a63d,{rows:2,sides:4})
 const tinting=bright?r.pick([0xbd6521,0xc0ad27,0xd18c2e,0x99a231]):r.pick([0x4c762e,0x72a13c,0x457944,0x437244,0x5c8831])
 f.grid(6,10,(u,v)=>{
  const s=u*2.-1
  const spread=w*bell(v**.939)**.669*(.793+.311*v)
  const p=base.clone().addScaledVector(x,length*v).addScaledVector(z,s*spread)
  p.y-=length*droop*v*v
  p.addScaledVector(y,spread*(.246*abs(s)+s*roll*v+.065*s*s*sin(21*v)))
  const c=scaled(tint(0x46601f,tinting,ramp(0,.64,v)),.764+.31*v+.116*s)
  return {p,c,a:[1,v*v,0,0]}
 })
}
function fig(f,p,size,hue=0xe83e17,light=0){
 const ripe=light>0
 f.oval(p,V(.0191,.021,.0191).multiplyScalar(size),(u,v,x,n)=>{
  const c=tint(hue,ripe?0xee9133:0xf8a349,.046+.79*ramp(.16,.908,v))
  c.lerp(tint(0x9e3024,0x616322,ramp(.79,.942,v)),ramp(.797,.993,v))
  return scaled(c,.827+.195*v)
 },{cols:ripe?20:10,rows:ripe?16:7,warp:(q,d,u,v)=>{
  const s=(1.143-.403*v+.023*sin(TAU*11*u))*(1.-.292*ramp(.681,.942,v))
  q.x*=s;q.z*=s;q.y+=size*(.006*pow4(v)+.003*ramp(.135,0,v))
 },attr:()=>[2,light]})
 for(let i=0;i<3;i++){
  const n=forward(i*TAU/3+.277,.0041*size)
  n.y=.022*size
  f.oval(n.add(p),V(.004,.0038,.0038).multiplyScalar(size),0x726124,{cols:5,rows:3})
 }
 if(ripe){
  f.oval(p.clone().addScaledVector(UP,-.0189*size),V(.0034,.001,.0029).multiplyScalar(size),0x6a2228,{cols:7,rows:4})
  f.sweep([p.clone().addScaledVector(UP,.0234*size),p.clone().addScaledVector(UP,.0321*size)],.00182*size,0x98a62c,{rows:2,sides:6})
 }
}
function pow4(a){return a*a*a*a}
function shoot(set,a,mat,geo){
 const r=rand(38871+a.id*2017),f=new Form()
 const away=a.across.clone().multiplyScalar(a.sign),along=a.tangent
 const p=a.p.clone().sub(a.root)
 const point=(h,x,z)=>V(0,h,0).addScaledVector(away,x).addScaledVector(along,z)
 const tip=p.clone().addScaledVector(UP,.047)
 const nodes=[point(-.181,.012,-.041),point(.082,.043,.009),point(p.y*.38,r(.008,.181),r(-.17,.028)),
  point(p.y*.818,r(.049,.163),r(-.19,.126)),point(p.y+.118,-.061,.026),tip.clone().addScaledVector(away,.081).addScaledVector(UP,.062),tip]
 f.sweep(nodes,v=>.0019+.026*(1.-v)**1.421,(u,v)=>tint(0x633827,0xb0834c,v),{rows:23,sides:9})
 for(let i=0;i<11;i++){
  const h=i%3+2,z=(i%2?.13:-.13)*r(.637,1.63)
  const u=nodes[h].clone().lerp(nodes[h+1],r(.013,.87)),dir=point(r(.067,.186),r(-.056,.129),z)
  const end=u.clone().add(dir)
  f.sweep([u,u.clone().addScaledVector(dir,.47).addScaledVector(UP,.039),end],v=>.00274+.0057*(1.-v),0xa17535,{rows:6,sides:5})
  const side=Math.sign(z)
  for(let k=0;k<4;k++){
   const ray=point(r(-.214,.906),r(-.719,1.12),side*r(.239,1.019))
   banyanLeaf(f,end,ray,r(.048,.096),r(.114,.23),r,k===0&&h===4)
  }
  if(i%2!==0)continue
  for(let k=0;k<4;k++){
   const q=point(-.019-k*.012,(k%2?1:-1)*.025,side*(k%2?.034:.011)).add(end)
   f.sweep([end,q],.0021,0x839222,{rows:3,sides:4})
   fig(f,q,r(.751,1.287),r.pick([0x837a27,0xa52b35,0xd8491b,0x9f4f23]))
  }
 }
 for(const s of [-1,1]){
  const n=nodes.at(-2),q=n.clone().add(point(-.081,.032,s*.072))
  f.sweep([n,q],.00281,0xa8893e,{rows:3,sides:5})
  fig(f,q,1.464,0xdf411f)
  banyanLeaf(f,n,point(.48,-.491,s*.68),.076,.211,r,true)
 }
 const root=group(set.scene,a.root)
 const crown=casts(f.mesh(mat,root),CAST)
 const fruit=casts(new T.Mesh(geo,mat),CAST)
 root.name='Banyan shoot '+(a.id+1);set.scene.add(fruit)
 return {p,a,root,crown,fruit,rest:a.p.clone(),sway:0,velocity:0}
}


// The fold is solved in the same frame as the four sets of toes.
// Sample the bough at the actual contact end of each paw, so the two
// rear feet can straddle the join between logs.
function squirrel(j,animal,a,time){
 if(!animal.seated){fitPerches(j.land);animal.seated=true}
 const o=a.site,age=j.time-a.off
 const phase=takeoffPhase(a,j.time)
 const since=a.share&&!a.share.cut?j.time-a.share.until:-1e4
 const engaged=a.share?ramp(.651,.311,-since)*ramp(1.796,1.386,since):0
 const tuck=ramp(-.311,-.096,phase)*ramp(.087,-.018,age)
 const land=bell((age-o.flight+.045)/.28)
 const flight=flightLine(o,age),air=age>0&&age<o.flight
 let heading=age<0?a.face:flight.yaw
 const root=animal.root
 const jumping=air?ramp(0,.17,age)*ramp(0,.27,o.flight-age):0
 const lean=air?flight.pitch*jumping:0
 const lift=flight.open,
       loose=ramp(.001,.117,age)*ramp(.001,.172,o.flight-age)
 const support=p=>j.land.ground(p.x,p.z,flight.p.y+.298)
 const floor=o=>{const p=o.clone().applyAxisAngle(UP,heading).add(flight.p);return support(p)-flight.p.y}
 const y=clamp(atan2(floor(V(0,0,-.116))-floor(V(0,0,.129)),.245),-.47,.47)*(1-lift)
 const z=clamp(atan2(floor(V(.049,0,0))-floor(V(-.049,0,0)),.098),-.36,.36)*(1-lift)
 // During flight never sample a higher branch or the void as a paw hold.
 const tilt=Q().setFromEuler(new T.Euler(mix(y,lean,loose),heading,mix(z,flight.bank,loose),'YXZ'))
 root.position.copy(flight.p);root.quaternion.copy(tilt)
 const face=clamp(deltaAngle(heading,direction(o.start,j.hero)),-.844,.844)
 const awake=a.wary*ramp(-.459,-.712,phase)
 const call=awake*(.679+.321*sin(time*2.013))
 const foot=(p,axis,s,rear)=>{
  if(loose>.991)return
  const side=s*(rear?-1:1)
  const turn=deltaAngle(o.facing,o.heading)
  if(phase<-.121&&phase>-.78){
   const b=side>0?-.069:.053
   const first=ramp(-.667+b,-.463+b,phase),last=ramp(-.421+b,-.183+b,phase)
   const arc=turn*(.441*first+.559*last)-deltaAngle(o.facing,heading)
   p.applyAxisAngle(UP,arc)
   axis.premultiply(Q().setFromAxisAngle(UP,arc))
   p.y+=.028*(bell(first)+bell(last))
  }
  const sole=(x,y,z)=>{
   const toe=V(x,y,z).applyQuaternion(axis).add(p).applyQuaternion(tilt).add(flight.p)
   return support(toe)-toe.y
  }
  const len=rear?.064:.044
  const gap=max(sole(0,-.00669,len+.0037),sole(-.0154,-.00669,len*.861+.0037),
   sole(.0154,-.00669,len*.861+.0037),sole(0,-.0056,.32*len))
  if(abs(gap)<.088)p.y+=(1-loose)*clamp(gap+.00038,-.014,.06)
 }
 const settle=ramp(1.24,2.77,age-o.flight)
 const sit=max(.34*call,engaged,ramp(.33,.86,age-o.flight)*(.47+.25*settle))
 animal.pose(time,{
  open:lift,sit,feed:engaged,foot,load:max(tuck,land),
  fan:.8*call+.16*engaged,tailYaw:.476*call,trail:-.147+.081*sin(time*7.289),
  sniff:.249*call*(1-engaged),press:.52*bell((age-o.flight-.34)/.51),
  seek:face*awake*(1-.879*engaged),peek:awake*(1-engaged)*.869
 })
}
const place=(hero,p)=>p.clone().applyQuaternion(hero.root.quaternion).add(hero.root.position)
function mouth(hero){
 return hero.local('head',V(0,-.026,.253))
}
// A fruit already thrown keeps its velocity when the squirrel bolts.
// Before release, let it fall from the last position in the hand.
function dropFruit(fruit,a,age){
 const t=max(0,age-a.cut)
 if(!a.lost){
  a.lost=fruit.position.clone()
  a.drift=V()
  if(a.sent&&a.target){
   a.drift.subVectors(a.target,a.sent).divideScalar(a.arc)
   a.drift.y+=9.81*(.5*a.arc-(a.cut-tossTime))
  }
 }
 fruit.position.copy(a.lost).addScaledVector(a.drift,t)
 fruit.position.y-=4.905*t*t
 fruit.scale.setScalar(ramp(.487,.257,t))
 fruit.visible=t<.487
}

const facialEnd=1.167
export class FigGarden{
 constructor(set){
  this.land=set.land
  const mat=set.mat('honey fig',{double:true,surface,motion:`
   if(vA.x>.5&&vA.x<1.5){
    float phase=seconds*3.47+vP.z*1.711+vP.x*1.144;
    vP+=vA.y*vA.y*breeze*vec3(.012*cos(phase),.009*sin(2.1*phase),.007*sin(phase));
   }
  `})
  const ripe=new Form()
  fig(ripe,V(),1.142,0xc93225,.22)
  const g=ripe.geometry()
  this.shoots=this.land.figs.map(f=>shoot(set,f,mat,g))
  this.animal=new Glider(set)
 }
 prepare(j,hero,state){
  const a=j.honey.last
  if(j.mode!=='play'||j.current.act!==2||j.m.mode!=='free'||j.animation)return
  const here=j.honey.nearby
  const age=a?j.time-a.when:1e3
  const active=a&&!a.cut&&age<facialEnd
  const pass=active?ramp(.012,.182,age)*ramp(facialEnd,.727,age):0
  if(active){
   const tilt=a.key==='L'?1:-1
   const catchIt=ramp(.488,.206,age)
   state.lookX=mix(state.lookX||0,tilt*(.092+.497*catchIt),pass)
   state.lookY=mix(state.lookY||0,.25+.153*catchIt,pass)
   state.gazeX=mix(state.gazeX||0,tilt*.108*catchIt,pass)
   state.gazeY=mix(state.gazeY||0,-.146,pass)
   state.joy=max(state.joy||0,pass*.761)
   state.wide=max(state.wide||0,pass*catchIt*.266)
   state.attending=pass
   if(!a.share){
    const tasting=bell((age-.523)/.291)
    state.open=max(state.open||0,1.122*tasting+.213*bell((age-.814)/.171)+.121*bell((age-.972)/.156))
    state.blink=max(state.blink||0,.963*ramp(.632,.733,age)*ramp(.934,.808,age))
    state.joy=mix(state.joy,.98,bell((age-.62)/.519))
   }
  }
  if(here||j.honey.offering){
   const site=here?.site||a.f.nest
   const wait=here?ramp(3.2,.53,j.m.speed):ramp(tossTime-.152,tossTime+.135,age)*ramp(a.until+3.452,a.until+2.748,j.time)*ramp(3.55,.829,j.m.speed)
   const toward=deltaAngle(j.m.yaw,direction(j.hero,site.start))
   const h=atan2(hero.eye+j.hero.y-site.start.y-.23,max(.374,flat(j.hero,site.start)-.092))
   const look=wait*ramp(2.41,1.773,abs(toward))*(1.-j.firefly.hand)
   state.lookX=mix(state.lookX||0,clamp(toward,-1.03,1.03),look*.85)
   state.lookY=mix(state.lookY||0,clamp(h,-.57,.656),look*.929)
   state.gazeX=mix(state.gazeX||0,clamp(toward*.24,-.173,.173),look)
   state.gazeY=mix(state.gazeY||0,-.24*h,look)
   state.joy=max(state.joy||0,.869*look)
   state.leanIn=(state.leanIn||0)+.125*look
   state.crouch=(state.crouch||0)+.273*look
  }
 }
 reach(j,hero,state){
  const a=j.honey.last
  if(!a||a.cut)return
  const t=j.time-a.when
  if(t>1.024||t<=0)return
  if(state.gripPoints?.[a.key]||state.hands||state.contacts||j.m.mode!=='free'||j.animation){
   if(t<tossTime)a.cut=t
   return
  }
  const s=a.key==='L'?1:-1
  const offer=a.share
  const lift=ramp(.322,.639,t)*ramp(1.038,.763,t)
  const amount=ramp(0,catchTime-.043,t)*ramp(1.024,.743,t)
  const swing=offer?bell((t-.323)/.301):0
  const beside=V(s*(.299+.071*bell(t/.37)),.737-.167*swing,.333-.094*swing)
  beside.y+=clamp(hero.b.hips.here.y*hero.scale-.478,-.129,.097)
  const target=place(hero,beside)
  const up=V(s*.112,.243,1.)
  const toward=V(s,.137,.346)
  if(offer){
   target.lerp(place(hero,V(s*.219,.844,.398)),lift)
   up.lerp(V(-s*.247,.616,1),lift);toward.y+=.39*lift
  }else{
   const near=mouth(hero).addScaledVector(Z.clone().applyQuaternion(hero.root.quaternion),.0089*ramp(.644,.735,t))
   target.lerp(near,lift)
   up.lerp(V(-s*.958,.531,-.278),lift)
   toward.lerp(V(-s*.128,.362,1),lift)
  }
  const hold=grip({p:target,q:hero.root.quaternion},'honey',a.key,V(),up,toward,amount,.018+.286*bell((t-.173)/.689))
  hold.at=figHands[a.key].at
  hold.fingers=figHands[a.key].fingers
  hold.fingerWeight=ramp(.132,catchTime+.037,t)*ramp(offer?.731:.848,offer?.579:.644,t)
  hold.pole=V(.927*s,-1.358,-.607)
  const grips=state.gripPoints??={}
  grips[a.key]=hold
 }
 update(j,cast,t,dt){
  const hero=cast.hero,animal=this.animal,honey=j.honey,now=j.time
  const visit=honey.visits.find(a=>!a.away&&(a.site.start.distanceToSquared(j.hero)<25*25||now>=a.off&&a.site.end.distanceToSquared(j.hero)<24*24))
  animal.root.visible=!!visit
  if(visit)squirrel(j,animal,visit,t)
  const a=honey.last
  for(const g of this.shoots){
   const {fruit,root,a:f}=g
   const dist=f.p.distanceToSquared(j.hero)
   root.visible=dist<35*35
   const plucked=j.gathered.has(f.id)&&f.taste
   const age=a?.f===f?now-a.when:1e3
   const paid=f.nest&&honey.visits.find(v=>v.site===f.nest).share
   fruit.visible=root.visible&&(!plucked&&!paid||age<(a?.share?3.2:.844))
   if(!root.visible)continue
   const pulse=now-honey.stems[f.id]
   const force=pulse>=0&&pulse<2.1?sin(19*pulse)*Math.exp(-pulse*3.47):0
   const sway=.022*sin(t*1.72+f.id*2.854)+.015*cos(t*3.71+f.id)-.183*force
   const bend=.018*sin(t*2.617+f.id*4.97)+.082*force
   root.quaternion.setFromAxisAngle(f.tangent,sway*f.sign).multiply(Q().setFromAxisAngle(f.across,bend))
   g.rest.copy(g.p).applyQuaternion(root.quaternion).add(root.position)
   if(!fruit.visible)continue
   if(a?.cut&&a.f===f){dropFruit(fruit,a,age);continue}
   fruit.position.copy(g.rest);fruit.quaternion.copy(root.quaternion);fruit.scale.setScalar(1)
   if(age>10||a?.f!==f)continue
   const hand=hero.local('hand'+a.key,figHands[a.key].at.clone())
   if(age<catchTime){
    const u=ramp(.02,catchTime,age)
    fruit.position.lerp(hand,u)
    fruit.position.y+=.146*bell(u)
    fruit.rotateX(u*PI*.831)
    continue
   }
   fruit.rotation.set(2.611-.117*sin(t*6.43),a.f.id+age,.33)
   if(a.share&&age>=tossTime&&visit?.share===a){
    const aim=animal.fruit.clone().applyQuaternion(animal.root.quaternion).add(animal.root.position)
    if(!a.sent){a.sent=hand.clone();a.target=aim}
    const u=clamp((age-tossTime)/a.arc)
    fruit.position.lerpVectors(a.sent,aim,u)
    fruit.position.y+=.5*9.81*a.arc*a.arc*u*(1-u)
    fruit.rotation.x+=u*4.209
    const eat=now-a.until
    fruit.scale.setScalar((1-.232*u)*ramp(1.611,.886,eat))
    const meal=animal.mouth.clone().applyQuaternion(animal.root.quaternion).add(animal.root.position)
    fruit.position.lerp(meal,ramp(.853,1.514,eat))
    fruit.visible=eat<1.611
   }else{
    fruit.position.copy(hand)
    if(!a.share){
     const u=ramp(.624,.756,age)
     fruit.position.lerp(hero.local('head',V(0,-.026,.219)),u)
     fruit.scale.setScalar(ramp(.789,.643,age))
     fruit.visible=age<.788
    }
   }
  }
 }
}


