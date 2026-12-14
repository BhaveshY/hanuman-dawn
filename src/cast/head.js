import * as T from 'three'
import {V,sin,cos,min,max,abs,PI,TAU,sqrt,pow,gauss,ramp,ease,mix,clamp,tint,scaled,color,spline} from '../math.js'
import {group,Form,updateNormals} from '../form.js'
import {casts,CAST} from '../film/light.js'
import {pendants} from './suspension.js'
import {coiffure} from './hair.js'

// Coordinates here are in millimetres. All silhouettes and facial landmarks were
// laid out against the supplied portrait. The same patches form the family.
const shapes={
 bal:   {scale:1.067,wide:1.046,jaw:1.086,cheek:1.05,dx:68,eye:35.4,brow:0, skin:0xcb8469,blush:0xdb7162,fur:0xe6a57d,hair:0x1c151b,iris:0x562a20,lip:0xb8604c},
 anjana:{scale:.76, wide:.94,jaw:.92, cheek:.82, dx:65,eye:33, brow:1, skin:0xc87c50,blush:0xc16445,fur:0xf2bd84,hair:0x271414, iris:0x65301b,lip:0xb33629},
 kesari:{scale:.867,wide:1.04,jaw:1.158,cheek:1.15,dx:69,eye:28.8, brow:2, skin:0xb2673e,blush:0xaf5042,fur:0xe7985b,hair:0x57301f, iris:0x8b451a,lip:0x8a4430},
 troop: {scale:.97, wide:1,  jaw:.93, cheek:.96, dx:66,eye:34, brow:3, skin:0x302722,blush:0x53332c,fur:0x8c7666,hair:0xe0d5b6, iris:0x744522,lip:0x88564a}
}
// Each child has their own brow, ears, cheeks and bite. The family of
// profiles is shared so that all five performances use the same rig.
const children=[
 {...shapes.troop,child:0,dx:69,eye:32.7,jaw:.989,cheek:1.027,wide:1.014,iris:0x9a5421,fur:0x846950,lip:0x664334},
 {...shapes.troop,child:1,dx:65.7,eye:35.3,jaw:.901,cheek:.829,wide:.967,iris:0x612b1a,fur:0x9a7263,skin:0x402821,lip:0x91453c},
 {...shapes.troop,child:2,dx:68.4,eye:36.4,jaw:1.079,cheek:.79,wide:1.046,iris:0x734423,fur:0xab8363,skin:0x392c27,lip:0x804d3f}
]
const sections=[// chin to vertex. height, half-width, depth, advance
 [-100,2,2,77],[-98,26,31,82],[-90,56,70,69],[-72,92,107,48],[-49,116,132,32],[-20,136,146,11],
 [12,148,157,7],[49,157,161,0],[83,162,165,-4],[114,165,168,-5],[155,167,173,-8],[203,164,173,-12],
 [237,155,164,-17],[274,139,145,-21],[305,109,113,-22],[328,70,72,-23],[337,38,38,-24],[341,2,2,-24]
]
const profile=[1,2,3].map(k=>sections.map(row=>[row[0],row[k]]))
function shape(a){
 const h=Array.from({length:444},(_,i)=>profile.map(knots=>spline(knots,i-100)))
 const dims=y=>{
  const q=clamp(y+100,0,441),i=q|0,f=q-i,p=h[i],n=h[i+1]
  return [mix(p[0],n[0],f)*a.wide*mix(a.jaw,1,ramp(-60,45,y)),mix(p[1],n[1],f),mix(p[2],n[2],f)]
 }
 const relief=(x,y)=>{
  const ax=abs(x),e=(ax-a.dx)/a.eye,b=(y-85)/a.eye
  // Orbit, soft upper brow, bridge, temporal hollow, apple of cheek.
  const orbit=-15*gauss(e*.71,b*.70)-2*gauss(e,b*.66)+8*gauss(e*.74,(y-135)/27)
  const cheeks=14*gauss((ax-95)/41,(y-14)/41)+9*gauss((ax-119)/37,(y-43)/51)
  const muzzle=a.cheek*(19*gauss(x/87,(y+18)/45)+30*gauss((ax-31)/34,(y+4)/33)+7*gauss((ax-53)/37,(y+21)/22))
  const broad=a.brow===2?1.19:a.brow===3?1.11:1
  const mother=a.brow===1
  const nose=13.4*gauss(x/28,(y-55)/53)+(mother?19.1:24.77)*gauss(x/(26.3*broad),(y-29)/17.57)+12.2*gauss((ax-17*broad)/(13.2*broad),(y-21)/12.1)
  const cleft=-2.14*gauss(x/5.8,(y+8)/23)-6.1*gauss((ax-14)/6,(y-20-(ax-14)*.38)/5)
  const chin=14*gauss(x/65,(y+70)/27)+6*gauss(x/49,(y+45)/22)
  const lips=8*gauss(x/54,(y+31)/12)+6*gauss(x/43,(y+46)/9)-2*gauss(x/43,(y+38)/3.8)-4*gauss((ax-46)/9,(y+33)/8)
  const family=a.brow===2?18*gauss((ax-79)/74,(y-129)/27)+11*gauss(x/61,(y-35)/46)+19*gauss((ax-59)/57,(y+61)/42)
    :a.brow===1?6*gauss((ax-58)/41,(y-29)/34)+4*gauss(x/46,(y-51)/31)+4.73*gauss((ax-16)/41,(y+8)/29)+4.35*gauss((ax-73)/46,(y+17)/38)
    :a.brow===3?17*gauss(x/81,(y+11)/57)+11*gauss((ax-108)/33,(y-38)/29)
    :4.5*gauss((ax-36)/34,(y+14)/25)+2.5*gauss((ax-53)/35,(y+31)/18)
  const portrait=a.brow===2?
   7*gauss((ax-89)/55,(y+25)/57)+5*gauss(x/38,(y-19)/37)-4*gauss((ax-47)/17,(y+9)/24):
   a.child===0?5*gauss(x/67,(y+37)/39)+7*gauss((ax-93)/31,(y-117)/19):
   a.child===1?-8.1*gauss(x/75,(y+4)/53)+4.8*gauss((ax-97)/29,(y-22)/32):
   a.child===2?15.6*gauss((ax-93)/46,(y-6)/39)-7.6*gauss(x/67,(y+7)/48):0
  return orbit+cheeks+muzzle+nose+cleft+chin+lips+family+portrait
 }
 const front=(x,y)=>{
  const [w,r,z]=dims(y),d=sqrt(max(0,1-(x/w)**2))
  return z+r*d+relief(x,y)*ramp(0,.42,d)
 }
 return {dims,relief,front}
}
const soft=`
 actor=1.;skin=1.;wrap=.29;velvet=.098;gloss=.051;shine=43.;castBias=.31;
 float freckles=field(uv*vec2(1024.,512.)).r-.5;
 base*=1.+.037*freckles;ao=mix(1.,.80,vA.x);
`
const facial=`
 if(vLocal.z>60.){
  vec2 q=vec2(abs(vLocal.x),vLocal.y);
  float aa=max(.45,fwidth(vLocal.x));
  if(vA.w<.5){
   vec2 f=vec2(q.x*.64,q.y*.46);
   float thread=field(vec2(f.x*.56+f.y*1.14,f.y*.18)+noise2(f*.4)).x;
   float down=smoothstep(.03,.78,vA.y);
   base*=1.+down*(thread-.37)*.13;
   float angle=(q.x-14.2)*.49;
   float noseTip=exp(-sq(q.x/25.)-sq((q.y-29.)/14.));
   base=mix(base,base*vec3(1.05,.86,.92),noseTip);
   gloss+=.111*noseTip;
   float rimNose=length(vec2((q.x-14.2)*.49,q.y-20.-angle));
   float nostril=1.-smoothstep(1.91,3.45+aa,rimNose);
   base=mix(base,vec3(.057,.012,.007),nostril*.94);
   base*=1.-.26*exp(-sq(q.x/4.1))*smoothstep(-32.,-19.,q.y)*(1.-smoothstep(15.,24.,q.y));
   float core=exp(-sq((q.x-34.)/28.)-sq((q.y+6.)/34.));
   float blush=exp(-sq((q.x-53.)/31.)-sq((q.y-12.)/23.));
   base=mix(base,base*vec3(1.21,.83,.94),.81*blush);
   base*=1.+.047*core;
   float whisker=exp(-sq((q.x-47.)/37.)-sq((q.y+8.)/38.));
   float fuzz=field(vec2(q.x*.64,q.y*1.12)+vec2(.6*thread,q.x*.28)).g-.5;
   float shortHair=field(vec2(q.x*.63+q.y*1.03+fuzz*.4,q.x*.13)).b;
   base+=vec3(.045,.037,.035)*whisker*(.81+.17*fuzz+.34*shortHair);
   velvet+=.105*whisker;
   float downLight=pow(1.-clamp(abs(dot(N,V)),0.,1.),2.);
   base+=vec3(.14,.099,.085)*whisker*downLight;
   base*=1.-.081*exp(-sq((q.x-38.)/13.)-sq((q.y+22.)/13.));
   base*=1.-.11*exp(-sq((q.x-69.)/14.)-sq((q.y+26.)/21.));
   gloss+=.016*core;
   float dimples=exp(-sq((q.x-44.)/8.)-sq((q.y+38.)/6.4));
   base*=1.-.32*dimples;
  }
 }
`
const forehead=[
 `vec2 s=vec2(q.x,q.y-163.);
   float mark=length(vec2(s.x+.42*sin(s.y*.093),min(s.y,0.)));
   mark+=noise2(q*.83)*.48-.24;
   float paint=1.-smoothstep(23.-aa,24.+aa,mark);
   vec3 clay=mix(vec3(.94,.815,.651),vec3(.72,.035,.017),1.-smoothstep(9.-.6*aa,9.5+aa,mark));
   clay*=.91+.14*noise2(q*.5)+.058*noise2(q*.75);
   paint*=.98+.041*noise2(q*vec2(.51,.21));
   base=mix(base,clay,paint*.94);`,
 `float mark=length(q-vec2(0.,166.));base=mix(base,vec3(.52,.01,.004),1.-smoothstep(8.-aa,8.+aa,mark));
   float part=1.-smoothstep(3.,7.5+aa,abs(vLocal.x-2.6));
   float red=smoothstep(227.,239.,q.y)*(1.-smoothstep(274.,307.,q.y));
   base=mix(base,vec3(.21,.036,.011),part*smoothstep(219.,230.,q.y)*.65);
   base=mix(base,vec3(.49,.022,.005),part*red*.77);`,
 `vec2 s=vec2(vLocal.x,q.y-167.);
   float grain=noise2(s*vec2(.61,.19));
   float stroke=s.x-.37*sin(.14*s.y)-.57*sin(.032*s.y);
   float mark=length(vec2(stroke*(1.-max(0.,s.y)*.0019),min(s.y,0.)))+.725*(grain-.5);
   float rice=1.-smoothstep(18.-aa,19.+aa,mark);
   float red=1.-smoothstep(5.3-aa,6.+aa,mark);
   float rise=q.y+2.86*sin(.14*s.x)+1.2*grain;
   float tips=smoothstep(212.-aa,217.+aa,rise+red*4.);
   vec3 clay=mix(vec3(.95,.82,.643),vec3(.581,.027,.014),red);
   clay*=.858+.17*grain+.091*noise2(s*.93);
   base=mix(base,clay,.932*rice*(1.-tips));
   float whiskers=exp(-sq((q.x-54.)/33.)-sq((q.y+17.)/31.));
   float furrow=exp(-sq((q.y-110.+q.x*.117)/4.)-sq((q.x-93.)/27.));
   base*=1.-.116*furrow-.074*whiskers;`,`
   float spread=exp(-sq((q.x-90.)/39.)-sq((q.y-14.)/39.));
   base=mix(base,base*vec3(1.25,.84,.83),.54*spread);`
]
function tone(a,x,y,k=1){
 const rad=abs(x),flesh=gauss(x/92,(y+12)/66)*k
 const blush=gauss((rad-100)/45,(y-22)/39)*k
 const orbit=gauss((rad-a.dx)/44,(y-82)/41)*k
 const tip=gauss(x/24,(y-29)/14)*k
 let col=tint(a.skin,a.fur,flesh*.69).lerp(color(a.blush),min(.78,blush*.59+tip*.87))
 col.lerp(color(a.lip),.65*k*gauss(x/45,(y+38)/9))
 col.multiplyScalar(1- .173*orbit-.13*(1-k)-.19*ramp(185,253,y))
 return {c:col,a:[orbit+blush*.16,flesh,0,0]}
}
function skull(a,S,light,root,low){
 const {dims,relief}=S, f=new Form()
 // Concentrate the tessellation in the face. The back is hidden under the hair.
 const w=low?104:188,h=low?79:139
 f.grid(w,h,(u,v)=>{
  const t=(2*u-1),ang=PI*(t*.52+.48*t*t*t)
  const y=-100+441*(.76*v+.24*ease(v))
  const [width,depth,off]=dims(y)
  const x=sin(ang)*width,c=cos(ang),k=ramp(0,.42,c)
  const z=off+c*depth+relief(x,y)*k
  return {p:V(x,y,z),...tone(a,x,y,k)}
 },false,true)
 for(const side of [-1,1]){
  // Roll the outer cartilage into the rear of the ear in one continuous
  // surface. Thicker lobes take the weight of the earrings.
  f.grid(low?36:58,low?26:40,(u,v)=>{
   const t=u*TAU,sy=cos(t),sx=sin(t)
   const phase=PI*v
   const r=sin(phase),edge=cos(phase)
   const roll=ramp(-.26,.24,edge)
   const lobe=gauss((r-.62)/.51,(sy+.91)/.47)
   const x=side*(166*a.wide+r*(sx*((a.child===2?43:37)+8*sy)+10*sy)+lobe*2)
   const y=43+r*61*sy
   const u1=sx*r,v1=sy*r
   const rim=gauss((r-.833+.029*sy)/.146,0)
   const shelf=gauss((r-.536+.066*sx)/.134,(sy+.06)/1.11)
   const fork=gauss((u1-.128-.627*v1)/.113,(v1-.34)/.29)
   const well=gauss((u1+.069)/.318,(v1-.048)/.36)
   const lip=gauss((u1+.353)/.162,(v1+.058)/.153)
   const edgeFold=gauss((edge-.27)/.32,(sy-.31)/1.32)
   const pinna=(14.8*rim+8.9*shelf+3.2*v1-9.3*well+6.6*fork+6.8*lip)
   const z=24-20.4*u1+(14.94+2.06*lobe)*edge+3.1*v1+roll*pinna+3.42*lobe
   const flush=clamp(.066+.44*rim+.31*shelf+.17*lobe+.23*lip-.237*edgeFold)
   const c=tint(a.blush,a.skin,flush).multiplyScalar((.81+.174*r+.076*roll)*(1-.287*well*roll))
   return {p:V(x,y,z),c,a:[.22*well*roll,.76*edgeFold+.24*rim,0,1]}
  },side<0,true)
 }
 const mat=light.mat('face'+a.brow,{character:'skin',surface:soft+`
  if(vA.w>.5){
   float backlight=pow(satur(dot(-V,sunlight)),2.);
   base*=1.-.058*pow(satur(1.-abs(dot(N,V))),1.71);
   glow+=vec3(.132,.026,.008)*backlight*vA.y*(1.-night);
   velvet=.066;
  }
 `+facial.replace('if(vA.w<.5){','if(vA.w<.5){'+forehead[a.brow]),double:true})
 const mesh=casts(f.mesh(mat,root),CAST)
 const positions=mesh.geometry.attributes.position,rest=positions.array.slice()
 const active=[]
 for(let i=0;i<positions.count;i++){
  const x=rest[i*3],y=rest[i*3+1],z=rest[i*3+2]
  if(z<75||y>135)continue
  const jaw=gauss(x/78,(y+67)/29),cheek=gauss((abs(x)-60)/46,(y+14)/51),upper=gauss(x/63,(y+32)/18)
  if(jaw+cheek+upper>.005)active.push([i*3,jaw,cheek,upper])
 }
 // Only the cheek and jaw rows move. The ears and upper skull
 // retain their original vertices throughout every expression.
 const first=active[0][0],count=active.at(-1)[0]+3-first
 let last=-1,was=-1
 return (smile,open)=>{
  if(Math.abs(smile-last)+Math.abs(open-was)<.018)return
  last=smile;was=open
  const array=positions.array
  for(const [i,jaw,cheek,upper] of active){
   array[i+1]=rest[i+1]-open*jaw*15+smile*(cheek*9+upper*1.4)
   array[i+2]=rest[i+2]+cheek*smile*2.7-jaw*open*3
  }
  positions.clearUpdateRanges()
  positions.addUpdateRange(first,count)
  positions.needsUpdate=true
 }
}
const eyeFragment=`
 // Warm transmission, a dark limbal ring and two distinct reflections
 // from the sky and ground. The lids cast a gradient across the cornea.
 vec2 gaze=(uv-expression.xy-vec2(0.,.007)+vec2(sign(vLocal.x)*.063,0.));
 vec2 irisPos=gaze/vec2(.643,.729);
 float r=length(irisPos),a=atan(irisPos.y,irisPos.x);
 float lid=clamp(vA.x,0.,1.);
 vec3 sclera=mix(vec3(.468,.244,.191),vec3(.783,.733,.679),smoothstep(.0,.32,1.-abs(uv.x)));
 float fibers=noise2(vec2(a*17.,r*3.))*.61+noise2(vec2(a*55.+r*5.,r*7.))*.35;
 float low=1.-smoothstep(-.77,.57,irisPos.y);
 vec3 iris=irisColor*(.33+fibers)*(.46+.89*low);
 iris+=vec3(.093,.043,.019)*low*exp(-sq((r-.656)/.19));
 iris=mix(vec3(.012,.006,.007),iris,smoothstep(.585,.664,r));
 iris=mix(iris,vec3(.021,.007,.004),smoothstep(.78,.98,r)*.893);
 vec3 ball=mix(iris,sclera,smoothstep(.926,1.029,r));
 float shadowTop=smoothstep(.0,.54,lid);
 ball*=.46+.49*shadowTop;
 float inner=(1.-smoothstep(-.97,-.67,uv.x*sign(vLocal.x)));
 float wet=(1.-smoothstep(.0,.121,1.-lid))*(1.-smoothstep(.68,.967,abs(uv.x)));
 ball*=1.-.11*wet;
 ball=mix(ball,vec3(.36,.136,.083),.46*inner);
 float gleam=exp(-sq((1.-lid-.024)/.021))*wet;
 float lidShade=smoothstep(.0,.18,lid);
 float irisEdge=exp(-sq((r-.906)/.22));
 float pane=smoothstep(-.01,.36,irisPos.y)*(1.-smoothstep(.63,1.11,r));
 vec3 refl=vec3(.021,.038,.057)*pane*(.44+.66*noise2(irisPos*3.7))*smoothstep(-.63,.37,-irisPos.x);
 refl+=vec3(.095,.064,.043)*irisEdge*low*.52;
 float drop=length((irisPos-vec2(-.34,.42))*vec2(.91,1.14));
 float sparkle=.85*exp(-sq(drop/.095))+.073*exp(-sq(drop/.171));
 float dew=exp(-sq(length(irisPos-vec2(.409,-.284))/.054));
 float lower=.121*gleam*(.72+.28*cos(uv.x*6.7));
 float tint=1.-.24*night;
 rgb=ball*(.88*sqrt(indirect)+.19*sqrt(direct)+vec3(.218,.194,.198))*tint+refl*lidShade*(.46+skyLight)+
   vec3(.99,.965,.91)*(sparkle*(1.15-.47*night)+.219*dew+.63*lower)*(.52+.48*lidShade);
`
function eyes(a,S,light,root,low){
 const {front}=S,gaze=new T.Vector2()
 const white=new Form(),rim=new Form(),hair=new Form(),lines=new Form()
 const nu=low?24:36,nv=low?9:14
 // Patches share the exact same parameterised rim, including at a full blink.
 const commands=[]
 const save=(form,index,op)=>{commands.push({form,index,op})}
 for(const side of [-1,1]){
  const cx=a.dx*side,cy=80,r=a.eye
  const outer=a.brow===1?.914:a.brow===2?.869:a.brow===3?.858:.975
  const row=(t)=>{
   const cx0=cos(t*PI),h=sin(t*PI),q=-cx0
   const x=cx+side*r*q*1.04,mid=cy+q*(a.brow===1||a.child===1?4:a.child===0?1:2)-2*h
   const z=front(x,mid)
   return {x,q,h,mid,z}
  }
  const cap=(u,v,b,joy,wide)=>{
   const {x,q,h,mid,z}=row(u)
   const top=(.812+.089*wide)*outer-.053*q-joy*.095
   const bottom=.694*outer-.03*q-joy*.143
   const y=mid+r*h*mix(mix(-bottom,top,v),-.137+joy*.122,b)
   const yy=(y-cy)/r
   const depth=z+1.6+(16.43*h*h-10.14*yy*yy)
   const n=V((q*.78+.22)*side,yy,.92).normalize()
   return {x,y,z:depth,n,h,q,yy}
  }
  const corner=(u,v,blink,joy,wide)=>{
   const {x,y,z,n,q,yy}=cap(u,v,blink,joy,wide)
   return {p:V(x,y,z),c:0xffffff,n,uv:[q*side,yy],a:[1-v,0,0,0]}
  }
  const x0=white.count
  white.grid(nu,nv,(u,v)=>corner(u,v,0,0,0),side<0)
  save(white,x0,{type:'eye',sample:corner,w:nu,h:nv})
  for(const top of [0,1]){
   const band=(u,v,blink,joy,wide)=>{
    const lid=cap(u,top,blink,joy,wide)
    const {x,h,q,mid}=row(u),s=top?1:-1
    const xx=x+side*v*q*19
    const outside=mid+s*(h*r*(top?1.39:1.15)+3)*(.64+.36*outer)+q*1.4
    const yy=mix(lid.y,outside,v)
    const depth=front(xx,yy)
    const z=mix(lid.z+.16,depth-.47,ease(v))+sin(PI*v)**2*(1.97*h+.49)-gauss((v-.51)/.162,0)*h*(top?1.25:.24)
    const col=tone(a,xx,yy)
    col.c.lerp(color(a.blush),.176*(1-v)).multiplyScalar(1.-(.081*(1-v)+.145*gauss((v-.51)/.143,0)*(top?1:.12)))
    col.a[3]=1
    return {p:V(xx,yy,z),...col}
   }
   const i0=rim.count
   rim.grid(nu,low?6:9,(u,v)=>band(u,v,0,0,0),side*signed(top)<0)
   save(rim,i0,{type:'lid',sample:band,w:nu,h:low?6:9})
   const stroke=(u,v,blink,joy,wide)=>{
    const {x,y,z,h,q}=cap(u,top,blink,joy,wide)
    const corner=top&&(a.brow===1||a.child===1)?4.7:top?2.74:.94
    const thickness=(.06+.94*pow(max(0,h),.46))*(corner+.8*q)*(top?1.07:.79)
    return {p:V(x,y+(top?1:-1)*(v-.26)*thickness,z+.85+.37*sin(PI*v)),c:top?0x301414:0x995b47}
   }
   const k=lines.count
   lines.grid(nu,2,(u,v)=>stroke(u,v,0,0,0),side*signed(top)<0)
   save(lines,k,{type:'line',sample:stroke,w:nu,h:2})
   if(top&&!low){
    for(let i=0;i<8;i++){
     const along=.614+.036*i
     const lash=(u,v,b,joy,wide)=>{
      const {x,y,z,h}=cap(along,1,b,joy,wide)
      const length=(a.brow===1?6.86:4.11)*(.86+.26*sin(i*1.6)+.19*i/8)
      const tip=1.-v,spread=(i+1)*.063+.38
      const outer=v*length
      return {p:V(x+side*(outer*spread+tip*(u-.5)*1.13),y+(.42-b*.72)*outer*v+1.12*h,z+.78+outer*(1.-.41*v)),c:0x321913}
     }
     const start=lines.count
     lines.grid(2,4,(u,v)=>lash(u,v,0,0,0),side<0)
     save(lines,start,{type:'line',sample:lash,w:2,h:4})
    }
   }
  }
  const brow=(u,v,b,joy,wide,ask=0)=>{
   const x=side*(a.dx-38+u*(a.brow===1?91:94))
   const arch=a.brow===2?10:a.child===0?8.6:a.child===1?18.8:a.child===2?15:15.5
   const y=134+sin(PI*(u+.051))*arch-11*u*u+ask*(15-18*u)+wide*7+joy*3+(a.brow===2?u*8-4:a.child===2?1-u*6:a.child===0?-8+5*u:0)
   const width=pow(max(.002,sin(PI*u)),.41)*(1.32-.76*u)*(a.brow===2?20.7:a.child===0?14.63:a.child===1?8.76:10.8)
   const h=y+width*(v-.5)
   return {p:V(x,h,front(x,h)+.72+sin(PI*v)*2.1),c:scaled(a.brow===3?[0x664b3b,0x552c21,0x966345][a.child]:a.brow===2?0x472219:a.hair,1.08+.22*v),uv:[u,v]}
  }
  const start=hair.count
  hair.grid(26,4,(u,v)=>brow(u,v,0,0,0),side<0)
  save(hair,start,{type:'brow',sample:brow,w:26,h:4,side})
 }
 const eye=light.mat(null,{declarations:'uniform vec2 expression;uniform vec3 irisColor;',finish:eyeFragment,values:{expression:gaze,irisColor:color(a.iris)},double:true})
 const meshes=new Map([[white,white.mesh(eye,root)],[rim,rim.mesh(light.mat('lid',{character:'skin',surface:soft,double:true}),root)],[lines,lines.mesh(light.mat('lash',{surface:'actor=1.;gloss=.018;',double:true}),root)],[hair,hair.mesh(light.mat('brow',{surface:'actor=1.;gloss=.022;base*=.69+.38*noise2(vec2(uv.x*23.+uv.y*5.,uv.y*9.))+.26*noise2(vec2(uv.x*6.,uv.y*24.-uv.x*17.));',double:true}),root)]])
 // Cache a small set of sculpted expressions. Blink and brow raise have
 // their own channels. A half-closed correction keeps the lids on the globe.
 const lids=[],commands2=[]
 for(const {form,index,op} of commands){
  const g=meshes.get(form).geometry
  const brow=op.type==='brow',eyeball=form===white
  const rows=(op.w+1)*(op.h+1),data=new Float32Array(rows*13)
  let count=0
  for(let j=0;j<=op.h;j++)for(let k=0;k<=op.w;k++){
   const u=k/op.w,v=j/op.h
   const read=(b,y,w,ask=0)=>op.sample(u,v,b,y,w,ask).p
   const a=read(0,0,0),smile=read(0,1,0),wide=read(0,0,1)
   const d=brow?read(0,0,0,op.side===-1?1:.57):read(1,0,0)
   const e=brow?d:read(1,1,0)
   const c=brow?read(0,0,0,op.side===-1?.5:.285):read(.5,0,0)
   data.set([a.y,a.z,smile.y-a.y,smile.z-a.z,wide.y-a.y,wide.z-a.z,d.y,d.z,
    e.y-d.y,e.z-d.z,4*(c.y-.5*(a.y+d.y)),4*(c.z-.5*(a.z+d.z)),a.x],count*13)
   if(form===rim&&v>.285){
    const x=a.x,y=a.y
    const n=V(front(x-.4,y)-front(x+.4,y),front(x,y-.4)-front(x,y+.4),.8).normalize()
    lids.push({i:index+count,t:ramp(.29,.92,v),n})
   }
   count++
  }
  commands2.push({data,index,rows,g,brow,eyeball})
 }
 return moveEyes(gaze,a.eye,commands2,lids,meshes.get(rim).geometry,meshes.get(hair).geometry)
}

// Keep the rig and fitted expressions. The construction meshes and
// sampling closures can be released before the title appears.
function moveEyes(gaze,eyeScale,commands,lids,surface,brows){
 const prev=[-1,-1,-1,-1],n=V()
 return (blink,joy,wide,gx,gy,ask)=>{
  gaze.set(gx,gy)
  const state=[blink,joy,wide,ask]
  if(state.every((v,i)=>Math.abs(v-prev[i])<.009))return
  const blinkChanged=Math.abs(blink-prev[0])+Math.abs(joy-prev[1])+Math.abs(wide-prev[2])>.005
  for(const {data:q,index,rows,g,brow,eyeball} of commands){
   if(!blinkChanged&&!brow)continue
   const {position,uv}=g.attributes
   const blend=brow?ask:blink,curve=blend*(1-blend)
   for(let j=0,k=0;j<rows;j++,k+=13){
    let y=q[k]+joy*q[k+2]+wide*q[k+4]
    let z=q[k+1]+joy*q[k+3]+wide*q[k+5]
    if(brow){
     y+=(q[k+6]-q[k])*ask+curve*q[k+10]
     z+=(q[k+7]-q[k+1])*ask+curve*q[k+11]
    }else{
     y=mix(y,q[k+6]+joy*q[k+8],blink)+curve*q[k+10]
     z=mix(z,q[k+7]+joy*q[k+9],blink)+curve*q[k+11]
    }
    const i=index+j
    position.setXYZ(i,q[k+12],y,z)
    if(eyeball)uv.setY(i,(y-80)/eyeScale)
   }
   position.needsUpdate=true
   if(eyeball)uv.needsUpdate=true
  }
  if(blinkChanged){
   updateNormals(surface)
   const nn=surface.attributes.normal
   for(const q of lids){
    n.fromBufferAttribute(nn,q.i).lerp(q.n,q.t).normalize()
    nn.setXYZ(q.i,n.x,n.y,n.z)
   }
  }
  updateNormals(brows)
  state.forEach((v,i)=>prev[i]=v)
 }
}
function signed(b){return b?1:-1}
function mouth(a,S,light,root,low){
 const f=new Form(),cols=low?32:44
 // The upper bow, lip seam, teeth, inner mouth and lower lip are lofted
 // along the same smile arc. Opening the jaw reveals depth behind it.
 function sample(u,j,joy,open,round=0){
  const q=2*u-1,h=pow(max(.0002,1-q*q),.79),k=abs(q)
  const x=q*((a.brow===2?51:a.brow===0?44.7:a.child===0?46:a.child===2?37:41)+joy*(a.brow===3?7.2:4.85)-open*1.64)*(1-.342*round)
  const y=-37-.47*gauss(q/.167,0)+q*q*(joy*(a.brow===3?15.6:12.3)-2.7)*(1-.76*round)+joy*2.23+.82*q*joy-.74*round
  const gap=h*(1.18+open*(.79+.21*open)*(a.brow===1?20.6:22.45))
  const bow=h*(4.76+1.3*round+1.14*gauss((k-.23)/.17,0))
  const lower=h*(6.55+.41*joy+1.38*round)
  const layout=[
   [y-gap-lower*1.41,.2,0xd78b69],
   [y-gap-lower,2.1,0xd87755],
   [y-gap-lower*.48,3.43,0xda7655],
   [y-gap-.12,4.2,0xc1644a],
   [y-gap,3.68,0x823322],
   [y-gap*.93,2.83,0x60161a],
   [y-gap*.76,2.12,0x9d3e40],
   [y-gap*.59,1.92,0x622128],
   [y-gap*.39,1.85,0x3e1118],
   [y-gap*.32,1.84,0x431319],
   [y-gap*.285,2.19,0xf5c9ad],
   [y-gap*.085,2.37,0xfbdac2],
   [y,3.54,0x77231c],
   [y+.384,3.98,0xb9573f],
   [y+bow*.52,3.04,a.lip],
   [y+bow,2.,0xc2694a],
   [y+bow*1.38,.21,0xd68361]
  ]
  let [yy,depth,tone]=layout[j]
  const inner=j>=4&&j<=12
  const edges=k>.91?ramp(.91,1,k):0
  const front=dy=>S.front(x,dy)
  const z=inner?max(front(yy),mix(front(y-gap),front(y),clamp(1.-(y-yy)/max(gap,.001)))):front(yy)
  const c=color(tone)
  if(j===10||j===11)c.lerp(color(0x49191a),1-ramp(.117,.44,open)*ramp(.81,.42,k))
  if(a.brow===0&&!inner){
   const edge=j<4?(3-j)/3:(j-13)/3
   c.lerp(color(0xe79e79),.24+.44*edge)
  }
  if(a.brow===3)c.multiplyScalar(inner?.732:.29).lerp(color(a.lip),inner?.019:.297)
  if(a.brow===2)c.lerp(color(a.lip),.32)
  if(a.brow===1&&!inner)c.lerp(color(0xb64531),.49)
  if(j===16||j===0)c.lerp(color(a.fur),.33)
  // Sink the edges into the moving cheeks. Roll the vermilion border
  // into the skin, allowing the lips to purse only near their centre.
  const blend=j===0||j===16?-3.31:j===1||j===15?-.35:0
  const edge=edges*2.08
  const pz=z+1.06+depth*(.125+.72*h)+joy*.8-edge+(round*h*3.25+blend)*h
  return {p:V(x,yy,pz),c}
 }
 f.grid(cols,16,(u,v,i,j)=>sample(u,j,0,0))
 const mouth=f.mesh(light.mat('mouth',{character:'skin',surface:'actor=.78;skin=1.;wrap=.39;gloss=.053;shine=52.;castBias=.36;',double:true}),root)
 // Interpolate adjacent jaw and smile shapes, then add a vowel purse.
 // Only the two rows along the teeth change pigment as the mouth opens.
 const {position,color:pigment}=mouth.geometry.attributes
 const shapes=[],jawSteps=4,smileSteps=2
 for(let r=0;r<=jawSteps;r++)for(let s=0;s<=smileSteps;s++){
  const p=new Float32Array(position.array.length),delta=new Float32Array(p.length),c=new Float32Array((cols+1)*6)
  for(let i=0;i<=cols;i++)for(let j=0;j<=16;j++){
   const point=sample(i/cols,j,s/smileSteps,r/jawSteps)
   const n=3*((cols+1)*j+i)
   point.p.toArray(p,n)
   sample(i/cols,j,s/smileSteps,r/jawSteps,1).p.sub(point.p).toArray(delta,n)
   if(j===10||j===11)point.c.toArray(c,3*((cols+1)*(j-10)+i))
  }
  shapes.push({p,c,delta})
 }
 let last=-1,was=-1,purse=0
 return (smile,open,round=0)=>{
  if(Math.abs(smile-last)+Math.abs(open-was)+Math.abs(round-purse)<.009)return
  last=smile;was=open;purse=round
  const x=clamp(smile)*smileSteps,y=clamp(open)*jawSteps
  const i=min(smileSteps-1,x|0),j=min(jawSteps-1,y|0)
  const a=i+(smileSteps+1)*j,c=a+smileSteps+1
  const A=shapes[a],B=shapes[a+1],C=shapes[c],D=shapes[c+1]
  const u=x-i,v=y-j
  const f=(1-u)*(1-v),g=u*(1-v),h=(1-u)*v,k=u*v
  for(let n=0;n<position.array.length;n++)position.array[n]=A.p[n]*f+B.p[n]*g+C.p[n]*h+D.p[n]*k
  if(round>.005)for(let n=0;n<position.array.length;n++)position.array[n]+=round*(A.delta[n]*f+B.delta[n]*g+C.delta[n]*h+D.delta[n]*k)
  const offset=(cols+1)*30
  for(let n=0;n<A.c.length;n++)pigment.array[n+offset]=f*A.c[n]+g*B.c[n]+h*C.c[n]+k*D.c[n]
  position.needsUpdate=pigment.needsUpdate=true
  updateNormals(mouth.geometry)
 }
}
export function head(parent,role,light,low=false,variant=0){
 const a=role==='troop'?children[variant]:shapes[role],root=group(parent),S=shape(a)
 root.scale.setScalar(.001*a.scale)
 if(role==='kesari')root.scale.y*=1.097
 if(role==='anjana')root.scale.y*=1.037
 root.position.set(0,role==='anjana'?-.003:role==='kesari'?.001:.011,role==='bal'?.011:.003)
 const cheek=skull(a,S,light,root,low),read=eyes(a,S,light,root,low),lip=mouth(a,S,light,root,low)
 const hairEnergy=coiffure(a,S,light,root,low,variant)
 const jewelry=[]
 for(const s of [-1,1]){
  if(low)continue
  const adult=a.brow===1||a.brow===2
  const x=s*(166*a.wide+(a.brow===2?3:-5)),gold=0xefaa39
  const z=a.brow===2?48:46
  const j=group(root,a.brow===1?[x+s*.74,-8,z+.96]:[x,-8,z])
  const stud=group(root,[x,-5,z])
  const ornament=new Form(),fixed=new Form()
  const yaw=adult?.706:0
  stud.rotation.y=s*yaw
  jewelry.push({pivot:j,side:s,yaw,length:a.brow===1?.0132:.012,drag:.349,inward:.081,back:.13})
  // The post runs back through the lobe. The gold loop and pearl
  // hang from it and swing towards gravity as the head inclines.
  if(adult){
   const radius=a.brow===1?10.82:12.61
   const pts=Array.from({length:29},(_,i)=>[radius*sin(TAU*i/29),radius*(cos(TAU*i/29)-1),0])
   ornament.sweep(pts,1.98,gold,{sides:10,rows:30,closed:true})
   fixed.sweep([[0,0,-15],[0,0,1.1]],1.92,gold,{sides:8,rows:4})
   fixed.oval([0,0,.4],[5.3,5.63,3.8],0xfdd078,{cols:14,rows:11})
   fixed.oval([0,0,3.54],[3.38,3.36,2.1],0xcb4031,{cols:12,rows:8})
   if(a.brow===1){
    const y=-radius*2
    ornament.oval([0,y,0],[4.12,3.65,4.12],gold,{cols:12,rows:8})
    ornament.oval([0,y-6.64,0],[4.88,6.12,4.88],0xffedc4,{cols:16,rows:13})
    for(let i=0;i<5;i++){
     const a=(i-2)*.36
     if(i!==2)ornament.oval([radius*sin(a),-radius*(1+cos(a)),0],2.42,0xffd26d,{cols:10,rows:6})
    }
   }
  }else{
   fixed.oval([0,0,0],[5.3,5.6,4.7],gold)
   ornament.oval([0,-8,0],[6.3,9.8,5.9],0xfed182)
  }
  const mount=light.mat('earrings',{surface:`
   float ivory=smoothstep(.202,.394,base.b);
   float gold=smoothstep(.062,.186,base.g)*(1.-ivory);
   actor=1.;metal=.86*gold;gloss=.157+.16*gold;shine=52.+56.*gold;
   base*=1.+.037*(noise2(uv*vec2(38.,23.))-.5);
  `})
  fixed.mesh(mount,stud)
  ornament.mesh(mount,j)
 }
 const face={root,joy:.26,open:0,blink:0,wide:0,ask:0,gx:0,gy:0,
  pendants:jewelry.length?pendants(jewelry):null,
  pose(time,energy){
   const {joy,open,wide,gx,gy,blink,ask}=face
   cheek(joy,open);read(ramp(.016,.916,blink),joy,wide,gx,gy,ask);lip(joy,open,face.round)
   if(hairEnergy)hairEnergy.value=energy
  }}
 return face
}
