// A footprint is in the coordinates of the struck stone or the earth.
// The impression is evaluated by that material, so it cannot float, darken
// a neighbouring grass blade, end up on a passing leg, or cast a shadow.
import * as T from 'three'
import {dampness} from '../play/moisture.js'
import {V,min,max,ramp,sqrt,flat} from '../math.js'

const count=14
const rows=(n=count)=>({value:Array.from({length:n},()=>new T.Vector4())})
export function printUniforms(){
 return {capWave:rows(4),capCount:{value:0},tread:rows(),treadShape:rows(),treadBounds:{value:new T.Vector4()},treadCount:{value:0}}
}
export const prints=`
 uniform vec4 tread[${count}],treadShape[${count}],treadBounds;
 uniform int treadCount;
 float mark(vec2 v,vec2 c,vec2 s){
  vec2 rel=(v-c)/s;
  return dot(rel,rel);
 }
 float soaking(vec3 p,vec3 normal,float owner){
  if(treadCount==0||normal.y<.53||any(lessThan(p.xz,treadBounds.xy))||any(greaterThan(p.xz,treadBounds.zw)))return .0;
  float weight=.0;
  for(int i=0;i<${count};i++){
   if(i>=treadCount)break;
   vec3 q=p-tread[i].xyz;
   if(abs(tread[i].w-owner)>.1||dot(q.xz,q.xz)>.013||abs(dot(q,normal))>.046)continue;
   vec4 S=treadShape[i];
   // Local positions are metres. Reflect the foot across its own
   // centre line to keep the great toe on the inside on both sides.
   vec2 v=vec2(dot(q.xz,vec2(S.y,-S.x))*sign(S.z),dot(q.xz,S.xy));
   v+=.0052*(field(p.xz*327.).rg-.5);
   float b=mark(v,vec2(.0002,.019),vec2(.0338,.0234));
   b=min(b,mark(v,vec2(.012,-.005),vec2(.0162,.031)));
   b=min(b,mark(v,vec2(.001,-.043),vec2(.0233,.029))*max(1.,4.7-S.w*4.4));
   b=min(b,mark(v,vec2(-.0231,.054),vec2(.0103,.0129)));
   b=min(b,mark(v,vec2(-.0061,.056),vec2(.0071,.0093)));
   b=min(b,mark(v,vec2(.0074,.054),vec2(.0064,.0089)));
   b=min(b,mark(v,vec2(.0187,.05),vec2(.0055,.0076)));
   b=min(b,mark(v,vec2(.0282,.043),vec2(.0048,.0066)));
   float rim=.55+.89*(1.-abs(S.z))+.29*(noise2(p.xz*192.)-.5);
   weight=max(weight,(1.-smoothstep(.59,1.+rim,b))*abs(S.z));
  }
  return weight;
 }
`
export function imprint(owner){
 return `
 float patchWet=soaking(p,N,${owner});
 base*=mix(vec3(1.),vec3(.317,.384,.42),patchWet);
 gloss+=.164*patchWet;
 shine=mix(shine,109.,patchWet);
 `
}

export class WetPrints {
 constructor(set){
  this.land=set.land;this.u=set.light.u
  this.clear()
 }
 clear(){
  this.active=[]
  this.legs=[{},{}];this.charged=false
  this.u.treadCount.value=this.u.capCount.value=0
 }
 step(hero,m,depth,t,dt,weather){
  if(depth<-.018&&!this.active.length&&!this.charged&&dampness(m.foot,weather)<.123)return
  let charged=false
  for(const [i,name] of ['L','R'].entries()){
   const leg=this.legs[i],side=i===0?1:-1
   const toe=hero.local('toe'+name,V(0,-.008,.013))
   const heel=hero.local('foot'+name,V(0,-.074,-.014))
   // Detect a landing from the rendered toes. A jump chained into
   // another jump can touch down and leave between two gait cycles.
   let stone=null,plant=false,sole=0
   if(m.ground&&toe.y-m.p.y<.225){
    const floor=this.land.surface(toe.x,toe.z,m.p.y+.19)
    stone=floor.room
    const ball=toe.y-floor.y
    const back=heel.y-this.land.ground(heel.x,heel.z,m.p.y+.19)
    sole=ramp(.049,.003,back)
    plant=ball<.006&&ball>-.033||back<.007&&back>-.025
    const wet=dampness(floor,weather)
    if(plant)leg.water=max(leg.water||0,floor.depth>-.007?1:wet*.761)
    if(plant&&floor.depth>-.007){
     leg.anchor=null
    }else if(plant&&leg.water>.068&&(!stone||stone.type==='rock')&&floor.depth<-.007){
     // A heel can rock up for a few frames without taking a new
     // step. Keep the pressure mark through that short loss of contact.
     const hold=leg.anchor||(t-leg.recent?.t<.198&&leg.recent)
     const pos=toe.clone().lerp(heel,.491)
     pos.y=this.land.ground(pos.x,pos.z,m.p.y+.19)
     if(!hold||stone!==hold.stone||flat(pos,hold.pos)>.17){
      const x=toe.x-heel.x,z=toe.z-heel.z,r=sqrt(x*x+z*z)
      const floor2=this.land.surface(pos.x,pos.z,m.p.y+.19)
      if(r>.034&&floor2.room===stone&&floor2.y>m.p.y-.29&&floor2.depth<-.005){
       const mark={pos,stone,y:pos.y-(stone?.dy||0),x:x/r,z:z/r,sole,side,t,weight:leg.water*(1-.45*weather),duration:6.86-5.31*weather,film:wet}
       this.active.push(mark)
       if(this.active.length>count)this.active.shift()
       leg.water*=.591;leg.anchor=leg.recent=mark
      }
     }else{hold.sole=max(hold.sole,sole);leg.anchor=hold}
    }
   }
   if(!plant)leg.anchor=null
   if(depth>0&&toe.y<m.p.y+depth+.018)leg.water=1
   if(leg.water)leg.water=max(0,leg.water-dt*.017)
   charged||=leg.water>.067
  }
  this.charged=charged
  const u=this.u,bounds=u.treadBounds.value
  let n=0,waves=0
  bounds.set(1e4,1e4,-1e4,-1e4)
  for(let i=this.active.length-1;i>=0;i--){
   const f=this.active[i],age=t-f.t
   if(age>f.duration||age<0){this.active.splice(i,1);continue}
   const x=f.pos.x,z=f.pos.z,y=f.y+(f.stone?.dy||0)
   if((x-m.p.x)**2+(z-m.p.z)**2>21*21)continue
   if(age<.483&&waves<4&&f.film>.12&&f.stone)u.capWave.value[waves++].set(x,y,z,age)
   const alpha=f.weight*ramp(f.duration,.374,age)
   u.tread.value[n].set(x,y,z,f.stone?f.stone.id+1:0)
   u.treadShape.value[n].set(f.x,f.z,f.side*alpha,f.sole)
   bounds.x=min(bounds.x,x-.12);bounds.y=min(bounds.y,z-.12)
   bounds.z=max(bounds.z,x+.12);bounds.w=max(bounds.w,z+.12)
   n++
  }
  u.treadCount.value=n;u.capCount.value=waves
 }
}

