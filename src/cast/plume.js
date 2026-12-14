import {V,Q,X,Z,UP,PI,TAU,sin,cos,min,max,ramp,mix,clamp,tint,scaled,rand,bell,forward,abs,atan2,hypot} from '../math.js'
import {Form,group} from '../form.js'
import {grip,reed} from './pannier.js'

// The convex side and underside retain the same eye. Vary reflected
// hue at a grazing angle and let the loose barbs flutter independently
// of the much stiffer shaft. All measurements here are in metres.
export function plumeSilk(set){
 set.mat('feather',{double:true,motion:`
  float air=sin(6.43*seconds+17.1*vLocal.y+3.1*vP.x)+.31*cos(9.32*seconds+vP.z*.7);
  vP+=vec3(.0062,.0038,-.0083)*vA.x*breeze*air;
 `,surface:`
  if(vA.y>.5){
   vec2 xy=uv*2.-1.;
   float tress=abs(xy.x)-.57*xy.y+.33*xy.x*xy.x;
   float hair=sin(222.*tress+2.7*sin(xy.y*5.7));
   float vein=.73*sin(109.*tress+1.6*xy.y)+.27*hair;
   xy.y+=.167+.016*vein;
   xy.x*=1.05-.104*xy.y+.023*vein;
   xy.x+=.048*sin(4.4*xy.y);
   float R=length(xy);
   float detail=sin(123.*abs(xy.x)-78.*xy.y-29.*R*R);
   vec2 k=xy-vec2(.022,.018);
   k.y*=1.114;
   float nick=.225*exp(-k.x*k.x*53.)*(1.-smoothstep(-.4,.15,k.y));
   float centre=length(k)+nick;
   vec3 crown=mix(vec3(.012,.036,.094),vec3(.012,.043,.346),smoothstep(.187,.362,centre));
   crown=mix(crown,vec3(.011,.391,.676),smoothstep(.384,.421,centre));
   crown=mix(crown,vec3(.019,.302,.497),smoothstep(.536,.572,R));
   crown=mix(crown,vec3(.187,.044,.022),smoothstep(.578,.606,R));
   crown=mix(crown,vec3(.446,.247,.067),smoothstep(.604,.657,R));
   crown=mix(crown,vec3(.354,.139,.051),smoothstep(.692,.792,R));
   crown=mix(crown,vec3(.153,.55,.183),smoothstep(.783,.82,R));
   crown=mix(crown,vec3(.016,.198,.157),smoothstep(.84,1.,R));
   base=crown*(.858+.089*detail+.053*sin(72.*R)+(.157+.121*R)*vein);
   base*=1.-.33*smoothstep(.71,.96,R)*smoothstep(.41,1.,hair);
  }else{
   base*=.88+.12*sin(uv.x*21.+uv.y*5.32);
  }
  float shimmer=pow(1.-abs(dot(N,V)),1.31);
  base=mix(base,base.gbr,.31*shimmer);
  metal=.197;gloss=.128;velvet=.38;wrap=.32;translucency=.52;
  glow=base*(.194+.209*night);
 `})
}
export function quill(h){
 return V(.051*h*h+.014*sin(PI*h),.56*h-.217,.051*sin(PI*h))
}
export function plume(set,p,id){
 const g=group(set.scene,p),barbs=new Form(),stem=new Form(),r=rand(53*id+6)
 g.name='Wind feather '+(id+1)
 stem.sweep(Array.from({length:11},(_,i)=>quill(i*.09)),v=>.0039*(1.-.769*v),
  (u,v)=>tint(0xf8df9c,0xa99a37,v),{rows:23,sides:7})
 // The tips sweep up and back. Tiny separations in the vane and a
 // broken edge are visible both in silhouette and beside the fingers.
 for(const s of [-1,1])for(let i=0;i<81;i++){
  // The rays at the throat grow out and up, then bend back inward
  // around the ocellus. The small streamers above it curl away like
  // two fine brush tips. Adjacent barbs share the underlying sweep.
  const h=.163+.697*i/81,head=ramp(.282,.564,h),tip=ramp(.481,.838,h)
  const split=r(.936,1.049)*(i%17===7?.83:1)
  const breadth=(.052+.073*head)*(.88+.12*bell(i/81))*split*(1.-.72*tip)
  const lift=(.111+.117*head-.104*tip)*r(.913,1.065)
  const height=min(.986+r(-.047,.072),h+lift/.56)
  const shape=r(.041,.114),roll=r(-.011,.019)
  const hue=tint(s>0?0x63805b:0x575e3d,0x378157,head)
  const light=scaled(hue,r(.741,1.53))
  barbs.grid(1,11,(u,v)=>{
   const w=(.00165+.00164*head)*(1.-.983*v**3)
   const far=h+(height-h)*v
   const q=quill(far)
   const curve=mix(.214,.676,head)
   const reach=(v*(1.-.605*tip)+curve*sin(PI*v)*v**.67)
   q.x+=s*breadth*reach+.013*v*tip+.006*bell(v)
   q.y+=(2*u-1)*w-.031*head*bell(v)
   q.z+=roll*v*v-.117*head*v*breadth+shape*.061*bell(v)
   const ink=tint(light,0xb6873a,.031+.394*bell(v)*head)
   return {p:q,c:scaled(ink,mix(1.34,.42,u)),a:[v*v*ramp(.11,1,far),0,0,0]}
  },s===1)
 }
 // A cupped train with a continuous colour field over the central
 // barbules. Loose fringe extends beyond it on every side.
 for(const side of [-1,1]){
  barbs.grid(44,13,(u,v)=>{
   const angle=TAU*u,x=sin(angle)*v,y=cos(angle)*v
   const h=.745+.213*y
   const p=quill(h),width=.082*(.936-.171*y)
   p.x+=x*width;p.z+=side*(.015-.006*v*v)+.009*x*x
   return {p,c:0x197c93,uv:[.5+.5*x,.5+.5*y],a:[.077*v*v,1,0,0]}
  },side<0,true)
 }
 stem.mesh(set.material.brass,g);barbs.mesh(set.material.feather,g)
 return g
}


const around=(axis,angle)=>Q().setFromAxisAngle(axis,angle)
const freeAge=.219,liftOff=.642
function breezy(f,g,t){
 const i=f.id,p=f.p,h=t*1.516+1.453*i
 const roll=.227*sin(.718*h)+.165*sin(1.742*h)
 g.position.copy(p)
 g.position.x+=.103*sin(.73*h)+.034*sin(h*1.37)
 g.position.y+=.101*sin(h)+.048*sin(1.936*h)
 g.position.z+=.087*sin(.584*h)
 g.rotation.set(.103+.191*sin(1.075*h),i*1.731+.967*sin(.595*h)+.11*sin(1.79*h),.37+roll,'YXZ')
 g.scale.setScalar(1)
}
// The signal to collect a feather never owns the input or the whole
// arm. A grab for a tree, an animal or the basket can interrupt it.
export function offerPalm(j,hero,state,tokens){
 const f=j.memories
 if(!f||f.call||f.basket)return
 const age=j.time-f.when
 if(age<0||age>.989)return
 const g=tokens[f.id]
 if(g.interrupted?.f===f)return
 if(j.m.mode!=='free'||j.animation||state.hands||state.contacts||state.gripPoints?.[f.key]||state.carry||state.bracing){
  if(age<liftOff){
   // The next contact takes priority. Let go from the last rendered
   // transform, even if the player turned or reached for a branch.
   g.interrupted={f,age,p:g.position.clone(),q:g.quaternion.clone(),r:g.scale.x,d:forward(j.m.yaw+(f.key==='L'?1:-1)*1.272)}
  }
  return
 }
 const weight=ramp(.003,freeAge,age)*ramp(.934,liftOff,age)
 if(weight<.001)return
 const s=f.key==='L'?1:-1
 const q=hero.root.quaternion
 const reach=bell(age/.414),raise=ramp(.113,.541,age)
 const p=V(s*(.299+.071*reach-.078*raise),.794+.124*raise+ .021*bell(age/.613),.267+.068*reach-.02*raise)
 p.y+=clamp(hero.b.hips.here.y*hero.scale-.478,-.138,.102)
 const tangent=V(s*(.17-.82*raise),.281+.137*raise,1)
 const thumb=V(s,.174,.36*raise)
 const hold=grip({p:hero.root.position.clone().add(p.applyQuaternion(q)),q},'quill',f.key,V(),tangent,thumb,weight,.021+.192*bell((age-.141)/.577))
 hold.pole=V(.974*s,-1.272,-.602)
 const gripPoints=state.gripPoints??={}
 gripPoints[f.key]=hold
}
export function watchPlume(j,hero,state,tokens){
 const f=j.memories
 if(!f||f.call||j.m.riding||j.m.mode!=='free'||j.animation)return
 const age=j.time-f.when,g=tokens[f.id]
 if(g.interrupted?.f===f||!g.visible||age<0||age>(f.basket?.973:1.381))return
 const load=ramp(0,.177,age)*ramp(f.basket?.962:1.329,f.basket?.46:.934,age)
 // Orient the head on the last known position just before the spine
 // solve. The eyes make up the remaining angle ahead of it.
 const at=quill(.738).multiplyScalar(g.scale.x).applyQuaternion(g.quaternion).add(g.position)
 at.sub(hero.root.position).applyQuaternion(hero.root.quaternion.clone().invert())
 const yaw=clamp(atan2(at.x,max(.095,at.z)),-1.067,1.067)
 const pitch=clamp(atan2(hero.eye-at.y,max(.091,hypot(at.x,at.z)-.092)),-.813,.647)
 const spin=ramp(4.72,10,abs(j.m.spin))
 const look=load*(1.-.77*spin)
 state.lookX=mix(state.lookX||0,yaw*.947,look)
 state.lookY=mix(state.lookY||0,pitch*.923,look)
 state.gazeX=mix(state.gazeX||0,(yaw-hero.lookX*.788)*.322,look)
 state.gazeY=mix(state.gazeY||0,-(pitch-hero.lookY*.77)*.42,look)
 state.joy=max(state.joy||0,look*.906)
 state.wide=max(state.wide||0,look*.43)
 state.attending=look
}
function attach(g,q,p,at,scale){
 g.quaternion.copy(q);g.scale.setScalar(scale)
 g.position.copy(p).addScaledVector(at.clone().applyQuaternion(q),-scale)
}
// Sweep outside the near cheek on the way in, with the eye following
// the shaft. Once the quill comes to rest both share the same pivot.
function turnIn(g,f,u,p,q,at,scale,hero,t,side,age){
 const inv=hero.root.quaternion.clone().invert()
 const arc=bell(u),anchored=quill(at)
 const startTime=t-age*u
 breezy(f,g,startTime)
 const from=g.position.addScaledVector(anchored.clone().applyQuaternion(g.quaternion),g.scale.x)
 const point=from.clone().lerp(p,u)
 const local=point.clone().sub(hero.root.position).applyQuaternion(inv)
 const around=clamp(1.23-abs(local.z)*3.1)
 local.x+=side*arc*(.193+.171*around)
 local.y+=arc*.139
 local.z+=arc*.13
 if(around>0&&local.x*side>=-.136)local.x=side*max(side*local.x,around*.284*arc)
 point.copy(hero.root.position).add(local.applyQuaternion(hero.root.quaternion))
 const pose=g.quaternion.clone().slerp(q,u).multiply(aroundTilt(arc,side))
 attach(g,pose,point,anchored,mix(1,scale,u))
}
function aroundTilt(arc,side){return around(Z,-.561*side*arc).multiply(around(X,.346*arc))}
export function settlePlume(g,i,j,cast,t){
 const f=j.memories,hero=cast.hero,record=j.land.memories[i]
 if(!j.stars.has(i)){
  g.visible=record.p.distanceToSquared(j.hero)<52*52
  if(g.visible)breezy(record,g,t)
  g.took=null;g.interrupted=null
  return
 }
 const age=f?.id===i?j.time-f.when:Infinity
 const basket=cast.props.basket.model
 if(j.keepsake===i){
  g.visible=basket.visible
  if(!g.visible)return
  const stop=ramp(.08,.388,age)
  const flutter=sin(t*8.64)*.033+.097*clamp(j.m.speed/5.1)
  // Tuck the stem through the rear binding. The quill leans over
  // the fruit and along the rim, clear of the receiver's chin.
  const q=basket.quaternion.clone().multiply(around(X,.152-.61*flutter)).multiply(around(Z,.968+.056*sin(t*4.77))).multiply(around(UP,.311))
  const p=reed(PI-.218,1.027,-.0046).applyQuaternion(basket.quaternion).add(basket.position)
  if(stop<1){
   turnIn(g,f,stop,p,q,.132,.571,hero,t,-1,age)
   g.position.y+=.168*bell(stop)
  }else attach(g,q,p,quill(.132),.571)
  return
 }
 g.visible=age>=0&&age<1.319
 if(!g.visible)return
 if(g.interrupted?.f===f){
  const a=g.interrupted,air=ramp(a.age,a.age+.649,age)
  g.position.copy(a.p).addScaledVector(a.d,.546*air)
  g.position.y+=air*.922
  g.quaternion.copy(a.q).premultiply(around(UP,2.973*air))
  g.scale.setScalar(a.r*ramp(1,.17,air))
  g.visible=air<1
  return
 }
 const key=f.key,s=key==='L'?1:-1
 const load=ramp(.008,freeAge+.035,age)
 const carry=ramp(.156,.554,age)
 const fly=ramp(liftOff,1.314,age)
 const q=hero.root.quaternion.clone().multiply(around(Z,-s*(.49+.277*carry-.148*fly)))
  .multiply(around(X,.317-.411*carry-.556*fly)).multiply(around(UP,PI+.614*s+.664*sin(t*2.7)*fly))
 const point=hero.local('middle2'+key).lerp(hero.local('index2'+key),.58)
 point.y+=.0175
 if(load<1){
  g.took=null
  turnIn(g,f,load,point,q,.154,.696,hero,t,s,age)
  return
 }
 if(fly>0){
  // Free flight is expressed in world space. A sudden change of
  // direction after release must not whip the plume around his head.
  if(!g.took||g.took.f!==f)g.took={f,p:point.clone(),q:q.clone(),d:forward(hero.root.rotation.y+s*1.36),v:j.m.v.clone().multiplyScalar(.127).clampLength(0,.66)}
  const a=g.took
  point.copy(a.p).addScaledVector(a.d,.614*fly).addScaledVector(a.v,ramp(0,1.29,fly))
  point.y+=1.028*fly+.038*sin(PI*fly)
  q.copy(a.q).multiply(around(X,.511*fly)).premultiply(around(UP,s*3.761*fly))
 }else g.took=null
 attach(g,q,point,quill(.154),.696*ramp(1,.17,fly))
}

