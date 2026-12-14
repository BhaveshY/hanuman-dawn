import * as T from 'three'
import {cupFruit} from './mango-toss.js'
import {Brush} from './tail-contact.js'
import {V,Z,Q,sin,cos,min,max,abs,PI,TAU,ramp,clamp,bell,tint,smooth} from '../math.js'
import {Form} from '../form.js'
import {casts,CAST} from '../film/light.js'

// Flexible continuous skin. During a catch, its terminal curl surrounds the vine.
export class Tail {
 constructor(parent,light,role,variant=0){
  this.role=role;this.unit=.682
  const langur=role==='troop'
  const f=new Form()
  const tone=langur?[0xa09380,0x89715f,0xb99772][variant]:role==='kesari'?0xaf602e:0xc07b53
  const tuft=langur?[0x503b2d,0x4b2b1f,0x794625][variant]:role==='kesari'?0x502619:0x281813
  const sides=this.sides=langur?12:role==='kesari'?18:11,rows=this.rows=langur?45:47
  f.grid(sides,rows,(u,t)=>{
   const c=tint(tone,tuft,ramp(.79,.875,t)).multiplyScalar(.92+.08*cos(u*TAU*5))
   return {p:V(sin(u*TAU),t,cos(u*TAU)),c,uv:[u,t]}
  },false,true)
  this.mesh=casts(f.mesh(light.mat('tail',{character:true,surface:`
   actor=1.;gloss=.038;wrap=.32;skin=.84;velvet=.29;castBias=.2;
   float tips=smoothstep(.727,.894,uv.y);
   float cord=noise2(uv*vec2(72.,29.));
   float hair=uv.x+.041*sin(13.*uv.y+uv.x*6.28);
   float deep=fwidth(hair);
   float fiber=field(vec2(hair*153.,uv.y*21.)).r-.5;
   base*=.92+.135*cord+(.21+.177*tips)*fiber*(1.-smoothstep(.003,.051,deep));
   velvet+=.19*tips;
   `}),parent),CAST)
  this.box=new T.Box3()
  this.mesh.geometry.computeBoundingSphere()
  for(const key of ['position','normal'])this.mesh.geometry.attributes[key].setUsage(T.DynamicDrawUsage)
  this.controls=Array.from({length:9},()=>V())
  this.path=new T.CatmullRomCurve3(this.controls)
  this.current=Array.from({length:9},()=>V())
  this.first=true
 }
 pose(t,dt,hip,rotation,run,lean,jump,rest,carry,catchAt,twist,flight=0,easeAway=0,climb=0,shift=0,state={}){
  const {skyward:performance,tailCatch,branch,paddle,pace,stroke}=state
  const over=state.mantle?.braid?state.mantle.u:null
  const a=this.current,fresh=this.first
  const base=hip.clone().add(V(0,.062,-.095).applyQuaternion(rotation))
  const y=base.y, flex=sin(3*t-.6)*.031+run*.055*cos(t*9.8)
  const reach=run*.35+abs(jump)*.12
  const side=-.11+lean*.27
  const raise=sin(2.2*t)*.065-carry*.16
  a[0].copy(base)
  a[1].set(base.x-.101,y+.022,-.22)
  a[2].set(-.20+side*.37,y+.04+flex,-.39-.3*reach)
  a[3].set(-.36+side*.59,y+.19+flex+raise*.55-.19*run,-.42-.6*reach)
  a[4].set(-.42+side*.81,y+.40+flex+raise-.31*run,-.37-.82*reach)
  a[5].set(-.54+side+twist*.18,y+.56+flex+raise-.29*run,-.26-reach)
  a[6].set(-.71+side+twist*.28,y+.57+flex+raise-.26*run,-.18-reach)
  a[7].set(-.81+side+twist*.34,y+.43+flex+raise-.27*run,-.173-reach)
  a[8].set(-.78+side+twist*.41,y+.25+flex+raise-.34*run,-.17-reach)
  for(let i=2;i<9;i++){
   const k=i/8
   a[i].x+=k*sin(t*2.52-i*.37)*.067
   a[i].y-=k*rest*.15+k*k*easeAway*.196
   a[i].z-=k*k*easeAway*.356
   a[i].z+=k*cos(t*2.15-i*.44)*.089-.206*k*carry
   a[i].y=max(.06,a[i].y)
  }
  // As the right palm opens, counter the lift from the hip. The
  // free curl travels backward in a wave so the tuft clears his hand.
  const offer=this.actor?.salute||0
  if(offer>.001&&!catchAt&&this.role==='bal'){
   const curve=[[-.071,-.011,-.251],[-.172,-.075,-.438],[-.276,-.141,-.631],[-.392,-.177,-.753],[-.571,-.152,-.823],[-.735,-.085,-.807],[-.814,-.045,-.754],[-.846,-.019,-.601]]
   for(let i=1;i<=8;i++){
    const [x,h,z]=curve[i-1]
    a[i].lerp(V(x+.064*sin(t*3.47-i*.472),y+h+.057*sin(t*3.04-i*.314),z),offer)
   }
  }
  const guard=this.actor?.balanceTail||0
  if(guard>.001&&!catchAt&&this.role==='bal'){
   // Counter the shoulder turn. A wave reaches the tuft a little
   // later, keeping its arc behind the moving fingers.
   const turn=this.actor.counterTurn
   for(let i=1;i<=8;i++){
    const u=i*.125,k=sin(u*2.7),v=u*u
    const x=-.032*u+.368*v-.402*turn*u+.104*u*sin(4.24*t-3.1*u)
    const z=-.106-1.42*u+.527*ramp(.619,1,u)
    const h=-.261*k+.477*v-.388*u*jump+.087*sin(t*3.86-4.1*u)*u
    a[i].lerp(V(x,max(.092,y+h),z),guard)
   }
  }
  if(paddle&&!catchAt){
   // The tuft trails the hip and bobs behind the recovering shoulder.
   for(let i=1;i<=8;i++){
    const u=i/8,wave=stroke-4.8*u
    const x=base.x-.39*sin(PI*u)*(1-.69*pace)+u*(.21*sin(wave)-.23*lean)
    const level=.246+.036*sin(wave*2)+.052*sin(PI*u)
    a[i].lerp(V(x,y+level*ramp(0,.61,u),base.z-u*(1.21+.231*pace)),paddle)
   }
  }
  const quiet=this.actor?.quietTail||0
  if(quiet>.001&&!catchAt&&this.role==='bal'){
   // Trace a loose S behind his heels. The tip follows the base late
   // and dips as the elbows come together.
   const curve=[[-.071,-.035,-.227],[-.117,-.136,-.386],[-.111,-.292,-.538],[-.029,-.438,-.712],[.129,-.531,-.774],[.34,-.507,-.762],[.477,-.404,-.611],[.521,-.301,-.485]]
   for(let i=1;i<=8;i++){
    const [x,h,z]=curve[i-1]
    a[i].lerp(V(x+.068*sin(t*2.445-i*.414),y+h+.034*sin(t*3.46-i*.314),z+.036*sin(t*2.32-i*.51)),quiet)
   }
  }
  if(this.role==='bal'&&carry>.001&&!catchAt){
   // The loaded wrists are ahead of his centre of mass. As his last step
   // comes to rest the tail counterbalances them, then curls back toward
   // the body. Stagger the action from the base to the tuft.
   const settle=carry*(1-ramp(.06,.791,run))*(1-ramp(.03,.63,jump))
   if(settle>.001){
    const poise=[[-.091,-.021,-.245],[-.195,-.078,-.456],[-.336,-.048,-.637],[-.457,.113,-.788],[-.579,.303,-.848],[-.753,.429,-.802],[-.921,.401,-.675],[-.978,.273,-.544]]
    for(let i=1;i<9;i++){
     const [x,h,z]=poise[i-1],s=i/8
     const turn=s*sin(2.26*t-2.09*s)*.095
     a[i].lerp(V(x+turn,y+h+s*sin(3.21*t-3.74*s)*.067,z-.66*turn),settle)
    }
   }
  }
  if(easeAway<.82&&this.role==='bal'&&!catchAt){
   const slip=(1-ramp(.42,.82,easeAway))*.034
   a[1].x-=slip;a[2].x-=.48*slip
  }
  if(climb>.001||over!=null){
   // The tail drops below the hands and counterbalances the leading
   // shoulder. Leave room at the waist for the loaded basket.
   const drape=[[.19,.024,-.345],[.24,-.064,-.506],[.27,-.264,-.589],[.25,-.495,-.596],[.255,-.702,-.641],[.302,-.816,-.742],[.41,-.781,-.924]]
   const wave=.29*sin(t*3.1)+.14*shift
   for(let i=2;i<9;i++){
    const [x,h,z]=drape[i-2],w=i*i/64
    const low=V(-x+wave*w,y+h+.044*w*sin(t*3.5-i*.45),z+sin(t*3.1-i*.61)*w*.16)
    if(over==null){a[i].lerp(low,climb);continue}
    // The hip clears the edge well before the trailing foot. Open the
    // hook backwards first, then let the curl travel down to the tuft.
    // The middle of this arc keeps the links from folding back through
    // zero length when the free end changes direction.
    const s=(i-1)/7
    const arc=ramp(.35+.164*s,.932+.068*s,over)
    const u=arc+.955*arc*(1-arc)*(.5-arc)
    const sweep=V(-.107-.387*s-.363*s*s+.1*w*wave,y+.036-.096*s-.126*w,-.213-1.322*s+.248*s*s)
    a[i].multiplyScalar(u*u).addScaledVector(sweep,2*u*(1-u)).addScaledVector(low,(1-u)*(1-u))
   }
  }
  if(rest>.003){
   // Fold down beside the knee when seated. Let the tuft settle with
   // gravity along the stone instead of extending above the shoulder.
   const curve=[[-.067,.33,-.264],[-.172,.22,-.412],[-.368,.095,-.55],[-.557,.041,-.536],[-.69,.035,-.392],[-.79,.042,-.235],[-.83,.08,-.13],[-.854,.104,-.098]]
   for(let i=1;i<9;i++){
    const [x,y,z]=curve[i-1]
    a[i].lerp(V(x+sin(t*1.76)*.047*i/8,y+.013*cos(t*1.3+i*.4),z),ramp(.04,.91,rest))
   }
  }
  // Pilu snaps the long free end back on take-off. After the catch,
  // the tuft overshoots, sways below the hips and comes up a beat late.
  const hanging=this.actor?.squall
  if(hanging&&this.role==='troop'){
   const {approach,age,heave}=hanging
   for(let i=1;i<=8;i++){
    const u=i/8,phase=age-.189*u
    const stretch=ramp(.0,.44,approach)*ramp(.978,.556,heave)
    const drop=ramp(.47,.982,approach)*ramp(.731,.262,heave)
    const wave=sin(10.03*phase)*Math.exp(-3.39*max(0,phase))*drop
    const drift=u*u*sin(flex*4.8-t*2.6+u*3.13)
    const bend=.42*wave-.263*drop
    const x=-.15*u-.19*sin(u*PI)+.147*drift
    const z=-.108-1.43*u+(.33-.24*wave)*ramp(.647,1,u)
    const h=(.253-.742*drop)*u+(.28+bend)*u*u+.172*sin(5.83*u-3.448*t)*u
    const curve=V(x,y+h+.32*wave*u,z)
    a[i].lerp(curve,stretch)
   }
  }
  if(flight>0){
   for(let i=1;i<=8;i++){
    const u=i*.125
    const xy=sin(t*3.03-3.68*u)
    const height=y-u*.61+sin(7.*u-t*4.48)*.17*u+.25*ramp(.68,1,u)
    const far=-.122-u*1.33+.126*ramp(.83,1,u)
    a[i].lerp(V(-.44*u+.34*u*xy,height,far),flight)
   }
  }
  if(performance&&!catchAt)performance.tail(a,y)
  // Gather the free curl behind the shoulder as the body passes the
  // braid. A newly released tip unwinds before dropping under gravity.
  if(this.first)this.loop=null
  const coil=catchAt?.grip??0
  if(catchAt&&!catchAt.released){
   const wind=ramp(.21,.816,catchAt.reach)
   for(let i=1;i<9;i++){
    const u=i/8
    const arc=V(-.513*u-.11*sin(PI*u),y+.419*u+.132*sin(u*PI),-.12-.516*u-.064*sin(PI*u))
    arc.x-=.132*bell((u-.61)/.39)
    arc.x*=catchAt.wrap??1
    arc.y+=.202*bell((u-.53)/.47)
    a[i].lerp(arc,wind)
   }
   if(coil>0)this.loop={wrap:catchAt.wrap??1,p:catchAt.p,up:catchAt.up,k:coil,release:catchAt.slip,age:catchAt.age,reach:catchAt.reach,span:max(.53,catchAt.duration||.53)}
  }else if(this.loop){
   this.loop.release+=dt
   if(this.loop.release>.246)this.loop=null
  }
  for(let i=0;i<9;i++)this.controls[i].lerp(a[i],this.first||i===0?1:smooth(48-i*4,dt))
  this.first=false
  const {sides,rows,path}=this
  const {position,normal}=this.mesh.geometry.attributes
  const centres=this.centres??=Array.from({length:rows+1},()=>V())
  for(let j=0;j<=rows;j++)path.getPoint(j/rows,centres[j])
  const curl=this.loop
  this.onBraid=0
  if(curl){
   const {up,release}=curl
   const locked=curl.k*ramp(.226,.077,release)
   this.onBraid=locked
   const axle=Z.clone().addScaledVector(up,-Z.dot(up)).normalize()
   const left=V().crossVectors(up,axle).multiplyScalar(curl.wrap)
   // The open loop passes *under* the free end. Slide it up to
   // take the load. Unthread at the same end as he springs away.
   const origin=curl.p.clone()
   const age=curl.age+curl.span*(curl.reach-1)
   const slide=release>0?ramp(.012,.094,release):ramp(.011,-.075,age)
   origin.addScaledVector(up,-.478*slide)
   if(release>.085)origin.addScaledVector(up,-.211*ramp(.085,.186,release))
   if(!release&&!curl.age)origin.lerp(V(-.175*curl.wrap,y-.124,-.414),1-locked**2)
   const radius=.083/this.unit
   const start=origin.clone().addScaledVector(axle,radius)
   // Meet the first winding tangentially. The endpoint derivative
   // of the connecting curve shares the spiral's pitch.
   const link=new T.CubicBezierCurve3(base,
    base.clone().add(V(-.164*curl.wrap,.061,-.338)),
    start.clone().addScaledVector(left,.269).addScaledVector(up,-.042),start)
   link.arcLengthDivisions=29
   // A continuous helical segment. Its diameter includes the skin and
   // the four wound cords. The dark tuft rests on top of the last turn.
   for(let j=1;j<=rows;j++){
    const f=j/rows,h=clamp((f-.486)/.514)
    let goal
    if(f<.486)goal=link.getPointAt(f/.486)
    else{
     const turn=-h*TAU*(1.105-.756*ramp(.032,.198,release))
     const wide=radius*(1+.127*ramp(.48,.93,h)+.14*ramp(.057,.143,release))
     goal=origin.clone().addScaledVector(axle,wide*cos(turn))
       .addScaledVector(left,wide*sin(turn)).addScaledVector(up,h*.133)
    }
    centres[j].lerp(goal,locked)
   }
  }
  // Do not linearly shrink the curl when the silhouette turns over.
  // Distribute the sculpt's arc length over the free curve. Once the
  // vine takes the load its physical winding supplies the length instead.
  const wrap=catchAt&&!catchAt.released?ramp(.048,.314,catchAt.reach):0
  const lengthMatch=curl?ramp(.126,.246,curl.release):1-wrap
  if(lengthMatch>.001){
   const last=centres[0].clone(),drift=V(),d=V()
   for(let j=1;j<=rows;j++){
    const p=centres[j]
    d.subVectors(p,last);last.copy(p)
    const length=d.length()
    const rest=this.lengths?.[j]??(1.73+.32*sin(PI*j/rows)-.218)/rows
    const weight=ramp(3,10,j)*lengthMatch
    const stretch=clamp(length,rest*.958,rest*1.052)
    drift.addScaledVector(d,weight*(stretch/max(.0001,length)-1))
    p.add(drift)
   }
  }
  if(catchAt){
   // A conservative capsule for the outside of all four strands
   // guards the short transition from loose tip to load-bearing coil.
   const up=catchAt.up,origin=catchAt.p
   const loaded=ramp(.932,1,catchAt.reach||0)*ramp(.04,.0,catchAt.slip||0)
   const dir=V(),nearest=V(),radius=(.092-.00715*loaded)/this.unit
   for(let j=4;j<=rows;j++){
    const p=centres[j]
    const below=dir.copy(p).sub(origin).dot(up)
    nearest.copy(origin).addScaledVector(up,max(-.122/this.unit,below))
    dir.copy(p).sub(nearest)
    if(dir.lengthSq()<radius*radius)p.copy(nearest).addScaledVector(dir.normalize(),radius)
   }
  }
  if(this.land&&this.actor&&!curl&&!catchAt&&flight<.03){
   this.brush??=new Brush(this.actor)
   this.brush.solve(this.land,this.cast,centres,dt,fresh)
  }else if(this.brush)this.brush.ready=false
  if(tailCatch&&!curl&&!catchAt)cupFruit(centres,tailCatch,this.unit)
  // Keep the tip fixed to the sampled bark as the pelvis swings under it.
  if(branch)this.hook=branch
  else if(this.hook){
   this.hook.weight-=dt*8
   if(this.hook.weight<=0||fresh||catchAt)this.hook=null
  }
  if(this.hook?.weight>0){
   const rim=this.hook.path.map(p=>this.actor.modelPoint(p))
   const wrap=this.hook.wrap
   const bend=base.clone().lerp(rim[0],.48)
   bend.z-=.062;bend.x-=.086*(1-wrap)
   const root=base.clone().add(V(-.049,.054-.139*this.hook.invert,-.138))
   const curve=new T.CatmullRomCurve3([base,root,bend,...rim])
   // Feed the tuft over the edge with the rising hips. A fingertip-width
   // of slack at the base is enough once the distal curl takes the load.
   curve.arcLengthDivisions=36
   const available=min(1,1.14/(curve.getLength()*this.unit))
   const reach=available+(1-available)*wrap
   const q=V()
   for(let j=1;j<=rows;j++)centres[j].lerp(curve.getPointAt(reach*j/rows,q),this.hook.weight)
  }
  // Use the solved curve, including the mango catch and rope coil.
  // The maximum radius is below (.031 + .025) * 1.07.
  this.box.setFromPoints(centres).expandByScalar(.062).getBoundingSphere(this.mesh.geometry.boundingSphere)
  let T0=V().subVectors(centres[1],centres[0]).normalize(),N=V(0,1,0)
  N.addScaledVector(T0,-N.dot(T0)).normalize()
  const R=V(),B=V(),P=V(),q=Q()
  for(let j=0;j<=rows;j++){
   const C=centres[j],v=j/rows
   const T1=V().subVectors(centres[min(rows,j+1)],centres[max(0,j-1)]).normalize()
   N.applyQuaternion(q.setFromUnitVectors(T0,T1)).normalize()
   B.crossVectors(T1,N)
   T0=T1
   const tuft=ramp(.819,.915,v)
   const tuftRadius=this.role==='bal'?.021:this.role==='kesari'?.023:.025
   const radius=(.031*(1-v*.53)+tuftRadius*tuft)*(1-.98*ramp(.918,1.,v))
   for(let i=0;i<=sides;i++){
    const k=j*(sides+1)+i,u=TAU*i/sides
    R.copy(N).multiplyScalar(cos(u)).addScaledVector(B,sin(u))
    P.copy(C).addScaledVector(R,radius*(1+.07*tuft*cos(5*u+v*3.)))
    position.setXYZ(k,P.x,P.y,P.z)
    normal.setXYZ(k,R.x,R.y,R.z)
   }
  }
  position.needsUpdate=normal.needsUpdate=true
 }
}
