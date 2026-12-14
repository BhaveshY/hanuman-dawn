import {V,X,PI,TAU,UP,sin,cos,min,abs,flat,ramp,clamp} from '../math.js'
import {Form} from '../form.js'
import {band,turned} from './set.js'
import {offset} from '../play/land.js'

// Nepalese hand bell HB_1, played at .45 of the source recording.
// Set the pitch of each moving bell relative to this measured frequency.
const tuning=1099*.45
const brass=0xeaa340,gold=0xf5c267,iron=0x8c5332
const mount=.917,pendulum=.301,g=9.81
function foundry(set){
 set.mat('ghanta',{double:true,surface:`
  float rub=field(vLocal.xy*127.+vLocal.z*.768).y;
  float wear=field(vLocal.xz*36.+vLocal.y*17.).g;
  float pits=smoothstep(.647,.912,rub*.53+wear*.47);
  N=normalize(N+.094*(field(p.yx*132.)-.5));
  base=mix(base,vec3(.039,.133,.107),pits*.723);
  base*=.721+.327*rub+.116*wear;
  metal=.831-.266*pits;gloss=.216;shine=86.;
  ao=.809+.19*wear;
 `})
 const shell=new Form(),knocker=new Form()
 // A single cast cup with real thickness, a turned inner cavity,
 // striker lip and concentric ribs. Position centred on the first link.
 const base=V(0,-1.254,0)
 turned(shell,base,[
  [.306,.001,.34],[.298,.062,.27],[.268,.091,.33],[.211,.117,.393],
  [.133,.153,.47],[.068,.196,.48],[.021,.239,.61],[.004,.243,.619],
  [0,.252,.91],[.004,.261,1],[.019,.267,.93],[.033,.267,1],[.048,.252,.89],
  [.073,.223,.79],[.14,.176,.92],[.226,.141,.957],[.268,.137,1],[.282,.139,.81],
  [.306,.123,.87],[.339,.068,.95],[.34,.039,.77],[.353,.043,.9],[.374,.047,1],
  [.385,.039,.91],[.394,.006,1]
 ],brass,36)
 for(const [h,r,w,c] of [[.021,.267,.006,gold],[.06,.241,.006,iron],[.076,.22,.006,gold],[.177,.164,.006,gold],[.197,.157,.007,iron],[.214,.153,.0046,gold],[.272,.133,.009,gold],[.327,.09,.009,iron]]){
  band(shell,offset(base,0,h,0),r,w,c,UP,30,6)
 }
 for(let i=0;i<24;i++){
  const a=i/24*TAU
  shell.grid(5,6,(u,v)=>{
   const fold=sin(u*PI)*sin(v*PI)
   const z=a+.127*(u*2-1)*Math.pow(.001+sin(PI*v),.53),h=.079+.095*v
   const x=.219-.055*v-.013*sin(PI*v)+.012*fold
   return {p:offset(base,sin(z)*x,h,cos(z)*x),c:gold}
  })
 }
 for(let i=0;i<12;i++){
  const y=-.034-i*.073
  const p=V(0,y,0),s=i%2
  // Oval links alternate by ninety degrees. Each passes through
  // the clear centre of the adjacent link, even when foreshortened.
  shell.grid(14,6,(u,v)=>{
   const angle=u*TAU,b=v*TAU
   const x=cos(angle)*(.036+.009*cos(b))
   const d=.009*sin(b)
   return {p:offset(p,s?x:d,sin(angle)*(.055+.009*cos(b)),s?d:x),c:i%3===0?iron:brass}
  },true,true)
 }
 turned(knocker,V(),[[-.369,.001,.71],[-.356,.022,.78],[-.342,.038,.83],[-.314,.049,.916],[-.298,.051,1],[-.274,.042,.85],[-.258,.019,.78],[-.254,.012,.84],[-.004,.012,.67],[.022,.026,.713],[.039,.021,.62]],iron,14)
 band(knocker,V(0,-.299,0),.049,.005,gold,UP,14,5)
 return {shell,knocker}
}

export function hanging(set,p,turn,s,pitch,phase,lag=0,level=1){
 const {shell,knocker}=set.foundry??=foundry(set)
 const solid=(form,name)=>{
  const o=form.mesh(set.material.ghanta)
  o.scale.setScalar(s);o.position.copy(p);o.name=name
  return set.add(o,52,2)
 }
 const mesh=solid(shell,'bronze'),rod=solid(knocker,'tongue')
 const f=set.form('brass',p,58,true)
 band(f,p,.031*s,.011*s,brass,X,16,6)
 turned(f,p,[[.016*s,.016*s],[.064*s,.027*s],[.067*s,.054*s],[.118*s,.042*s]],iron,12)
 const bell={mesh,rod,turn,p,s,pitch:pitch/tuning,phase,lag,level,at:p.clone()}
 reset(bell);pose(bell)
 set.chimes.push(bell)
 return bell
}
function reset(b){
 Object.assign(b,{angle:0,v:0,hammer:0,dh:0,last:-10,wave:-10,force:0,entered:false,hits:0})
}
function pose(b){
 const roll=.061*sin(b.angle*3.1)
 b.mesh.rotation.set(-b.angle,b.turn,roll,'YXZ')
 b.mesh.updateMatrix()
 b.rod.position.set(0,-mount*b.s,0).applyQuaternion(b.mesh.quaternion).add(b.p)
 b.rod.rotation.set(-b.hammer,b.turn,roll,'YXZ')
 b.rod.updateMatrix()
 b.at.set(0,-pendulum*b.s,0).applyQuaternion(b.rod.quaternion).add(b.rod.position)
}
export function clearChimes(set){
 for(const b of set.chimes||[]){reset(b);pose(b)}
 set.echo=0
}

// Semi-implicit integration in small steps. The clapper pivots inside
// the moving bell. It hears both gravity and acceleration of the hinge.
export function swingBell(b,dt,t,onHit){
 let left=min(dt,.117)
 while(left>.00001){
  const h=min(left,.00625)
  const delay=t-left-b.wave-b.lag
  const impulse=delay>=0&&delay<.396?sin(delay*PI/.396)*b.force:0
  const gust=.136*sin(t*1.371+b.phase)+.074*sin(t*2.35+b.phase*3)
  const dd=gust+7.61*impulse-g/(1.046*b.s)*sin(b.angle)-1.12*b.v
  const L=pendulum*b.s
  const sep=b.hammer-b.angle
  const reaction=mount/pendulum*(dd*cos(sep)+b.v*b.v*sin(sep))
  b.dh+=h*(-g/L*sin(b.hammer)-reaction-1.42*(b.dh-b.v))
  b.hammer+=h*b.dh
  b.v+=h*dd;b.angle+=h*b.v
  const rel=b.hammer-b.angle
  // The outer ring of the striker touches the cup at 26.18°.
  // tools/chimes.mjs measures this limit against the turning profiles.
  const limit=.45686
  if(abs(rel)>limit){
   b.hammer=b.angle+Math.sign(rel)*limit
   const impact=b.dh-b.v
   if(impact*rel>0){
    b.dh-=1.386*impact;b.v+=.028*impact
    if(abs(impact)>.489&&t-left-b.last>.703){
     b.last=t-left;b.hits++
     if(onHit){
      pose(b)
      const response=clamp((abs(impact)-.42)*.292)
      onHit(b.at,b.level*(.054+.391*response**1.19),b.pitch)
     }
    }
   }
  }
  left-=h
 }
}
export function toll(set,j,dt,t){
 if(!set.chimes?.length||j.hero.x<206||j.hero.x>276)return
 if(set.material.surya)set.material.surya.uniforms.answer.value=(j.windCall||0)*ramp(16,3,flat(j.hero,set.land.court.centre))
 const call=j.windCall>.97&&!(set.echo>.94)
 set.echo=j.windCall
 for(const b of set.chimes){
  const reach=flat(j.hero,b.p)
  if(call&&reach<14.8){
   b.wave=t+reach*.088;b.force=.881+.24*ramp(18,0,reach)
  }
  if(reach>25)continue
  const d=(j.hero.x-b.p.x)*sin(b.turn)+(j.hero.z-b.p.z)*cos(b.turn)
  const speed=j.m?.speed||0
  if(reach>5.46)b.entered=false
  if(!b.entered&&reach<3.12&&speed>.7){
   if(b.wave<t-1.11){b.force=(d>=0?1:-1)*min(.97,.697+.053*speed);b.wave=t+.041}
   b.entered=true
  }
  swingBell(b,dt,t,set.strike)
  pose(b)
 }
}
