import {V,PI,TAU,UP,sin,cos,min,abs,scaled,mix} from '../math.js'
import {offset} from '../play/land.js'
import {box,band,turned} from './set.js'
import {garland} from './house.js'
import {relic,flame} from './offerings.js'

const rust=0xba724b,stone=0xe6b889,light=0xf6d8b8,red=0xb65a34,dark=0x87523b
const profile=(p,y)=>offset(p,0,y,0)
const ring=(f,p,h,rad,w,ink,n=24)=>band(f,profile(p,h),rad,w,ink,UP,n,6)
const chisel=(f,p,h,r,rx,ink,n=22)=>{
 for(let i=0;i<n;i++){
  const a=i*TAU/n
  const q=offset(p,r*sin(a),h,r*cos(a))
  f.oval(q,[rx,rx*1.072,rx],ink,{cols:6,rows:4})
 }
}
function coat(set){
 set.mat('sandstone',{double:true,values:{rock:set.textures.weathered},declarations:'uniform sampler2D rock;',surface:`
  // Lay the bands in the stone before cutting the carved surfaces.
  vec3 axes=abs(N);axes*=axes*axes;axes/=max(.01,dot(axes,vec3(1.)));
  vec2 wall=vec2(dot(p.xz,vec2(.773,.511)),p.y);
  vec2 w=vec2(.286,.336)*mix(wall,p.xz,axes.y);
  vec3 strata=texture2D(rock,w).rgb;
  vec3 micro=field((wall+p.zx*.41)*178.);
  float grain=dot(strata,vec3(.681,.379,.073));
  float stain=field(wall*1.73+.16*micro.x).g;
  vec3 mottled=mix(vec3(.439,.219,.119),vec3(.856,.697,.563),smoothstep(.187,.74,grain+.317*stain));
  float striation=sin(p.y*96.+sin(2.42*p.x+2.6*p.z)*3.1+grain*6.1+.146*micro.y);
  float chip=smoothstep(.563,.885,stain*.375+micro.g*.093+.54*field(w*38.).x);
  base*=mottled*(.754+.39*micro.x+.086*striation-.45*chip);
  float waterline=1.-smoothstep(.497,.972,p.y+.328*stain);
  float moss=smoothstep(.495,.92,stain+.11*micro.z)*(waterline+.128*(1.-N.y));
  base=mix(base,vec3(.058,.071,.034),clamp(moss,0.,.75));
  float age=field(w*18.).r;
  N=normalize(N+.141*(micro-.5)+.12*(strata-.31)+.17*chip*vec3(.31,-.76,.18));
  ao=.88+.12*age-.25*waterline-.13*chip;
  wrap=.21;gloss=.031+.08*waterline;shine=16.+32.*waterline;
 `})
}


/** Courses have a 45 degree return around their corners. Carve a short
 * chain of linked diamonds in the lowest frieze, above the splash line. */
function baseMoulding(stonework,relief,origin,yaw,low){
 const table=[
  [min(low,-3.79),.655,.061,0xa4724f,.63],
  [-3.675,.655,.061,0xc58b5e,.86],[-3.63,.689,.063,stone,.95],
  [-3.559,.689,.063,stone,.81],[-3.525,.628,.055,dark,.72],
  [-3.484,.618,.055,rust,.77],[-3.463,.646,.052,light,1.],
  [-3.422,.648,.052,stone,.91],[-3.386,.585,.052,stone,.74],
  [-3.376,.577,.05,dark,.71],[-3.348,.592,.052,rust,.87],
  [-3.073,.592,.052,stone,.85],[-3.059,.606,.053,dark,.58],
  [-3.028,.617,.054,rust,.82],[-3.011,.651,.058,stone,.96],
  [-2.982,.651,.058,stone,.89],[-2.965,.609,.056,dark,.71],
  [-2.925,.674,.06,stone,.91],[-2.882,.694,.061,light,.98],
  [-2.808,.694,.061,stone,.97],[-2.785,.657,.06,stone,.92],
  [-2.783,.584,.054,dark,.82],[-2.737,.609,.057,rust,.96],
  [-2.684,.609,.057,stone,.92],[-2.674,.561,.047,stone,.89],
  [-2.674,0,0,dark,.71]
 ]
 for(let k=0;k<4;k++){
  const a=yaw+k*PI/2,s=sin(a),c=cos(a)
  const pt=(u,h,z)=>offset(origin,u*c+z*s,h,z*c-u*s)
  for(let i=1;i<table.length;i++){
   const [,,,tint]=table[i]
   // Duplicate the arris for a cut normal. The bevel receives the key
   // even when one side of the pillar is in the lee of the entrance.
   for(let j=0;j<2;j++)stonework.grid(1,1,(u,v)=>{
    const [h,r,bevel,,exposure]=table[i+v-1]
    const x=j?r-(1-u)*bevel:(u*2-1)*(r-bevel),d=j?r-u*bevel:r
    return {p:pt(x,h,d),c:scaled(tint,exposure)}
   })
  }
  for(const z of [-1,1]){
   const h=-3.211+z*.112
   relief.sweep([pt(-.536,h,.59),pt(.536,h,.59)],.012,stone,{sides:5,rows:1})
  }
  for(let d=-2;d<=2;d++){
   const x=d*.209
   const centre=pt(x,-3.211,.593)
   // Each four-lobed flower is cut into a diamond framing line.
   for(const sign of [-1,1]){
    const path=[pt(x-.104,-3.211,.594),pt(x,-3.211+.097*sign,.598),pt(x+.104,-3.211,.594)]
    relief.sweep(path,.0125,light,{rows:4,sides:5})
   }
   for(let j=0;j<4;j++)relief.grid(3,4,(u,v)=>{
    const a=PI*.5*j+.593*sin(v*PI)*(u*2-1),r=.012+v*.061
    const h=sin(PI*v)*sin(PI*u)
    return {p:pt(x+sin(a)*r,-3.211+r*cos(a),.592+.026*h),c:scaled(stone,.579+.683*h)}
   })
   relief.oval(centre,[.023,.022,.023],light,{rows:4,cols:6})
  }
 }
}

// A faceted shaft framed by deep mouldings. Alternate concave lip,
// fluted neck, stone beads, lotus tongue and an overhanging cushion.
function post(set,arc,p,side,index){
 const {height:h,yaw:y}=arc
 const root=V(p.x,h,p.z),base=p.y-h
 const f=set.form('sandstone',p,87,true),orn=set.form('sandstone',p,47,false)
 baseMoulding(f,orn,root,y,base)
 turned(f,root,[[-2.701,.616],[-2.641,.654],[-2.593,.606],[-2.535,.537],[-2.498,.539],[-2.453,.571],[-2.41,.551],[-2.334,.448],[-.974,.446],[-.934,.497],[-.86,.495],[-.832,.469],[-.803,.535],[-.766,.536],[-.711,.508],[-.674,.431],[-.431,.437],[-.382,.432],[-.33,.521],[-.316,.568],[-.287,.598],[-.247,.642],[-.213,.716],[-.139,.866],[-.077,.909],[-.013,.893],[.013,.801],[.012,0]],stone,16)
 ring(orn,root,-2.337,.448,.025,light)
 ring(orn,root,-2.298,.435,.009,red)
 ring(orn,root,-1.272,.452,.031,stone)
 ring(orn,root,-.949,.494,.021,rust)
 ring(orn,root,-.701,.514,.023,light)
 ring(orn,root,-.368,.476,.041,rust)
 ring(orn,root,-.092,.895,.029,light,36)
 turned(f,root,[[-.679,.469],[-.617,.555],[-.518,.57],[-.481,.552],[-.413,.48]],rust,64,(u,v)=>1+.026*cos(u*TAU*32))
 chisel(orn,root,-.273,.602,.051,light,35)
 chisel(orn,root,-2.524,.544,.051,stone,26)
 const point=(a,r,h)=>offset(root,sin(a)*r,h,cos(a)*r)
 for(let j=0;j<16;j++){
  const a=j*TAU/16+yawBias(y)
  const lip=(k,t,raise)=>point(a+k*(.006+.161*Math.pow(sin(PI*t*.946),.469)),.443+.039*raise,-.931-.389*t)
  orn.grid(5,6,(u,v)=>{
   const rib=sin(u*PI)*sin(v*PI)
   return {p:lip(u*2-1,v,rib),c:scaled(j%2?stone:rust,.78+.297*rib)}
  })
  for(const s of [-1,1]){
   const line=[0,.21,.56,.82,.936,1].map(t=>lip(s,t,.223))
   orn.sweep(line,v=>.011+v*.003,light,{rows:7,sides:4})
  }
  if(j%2===0){
   const b=point(a,.43,-1.352)
   orn.oval(b,[.036,.051,.035],light,{cols:7,rows:5})
  }
  if(j%4===0){
   for(const h of [-2.129,-1.086]){
    const q=point(a,.462,h)
    band(orn,q,.118,.023,light,V(sin(a),0,cos(a)),13,6)
    orn.oval(q,[.081,.081,.081],h<-2?rust:stone,{cols:9,rows:6})
   }
  }
 }
}
const yawBias=a=>a%(PI*.5)

// The raised inside and outside bands have different curvatures.
// The arch is a continuous stone vault. Each reveal returns to the
// opposite face, including underneath the projecting lip.
function vault(set,arc,index,r){
 const {p,w,height:h,project:c,yaw}=arc,k=w/2.486
 const stonework=set.form('sandstone',p,101,true)
 const carving=set.form('sandstone',p,59,false)
 const mold=set.form('sandstone',p,83,true)
 const width=3.463*k,inner=1.529*k,R=2.816*k,rise=1.513*k
 const at=(a,v,z)=>c(cos(PI*a)*mix(inner,width,v),h+sin(PI*a)*mix(rise,R,v),z*k)
 const shell=(u,v,tone)=>stonework.grid(60,1,(a,f)=>({p:at(a,mix(u[0],v[0],f),mix(u[1],v[1],f)),c:scaled(tone,.81+.186*f)}))
 const rims=[[0,0],[0,.476],[.039,.554],[.082,.565],[.096,.511],[.128,.515],[.132,.593],[.177,.596],[.194,.512],[.239,.469],[.693,.468],[.708,.552],[.742,.617],[.819,.621],[.837,.599],[.933,.6],[.959,.676],[1,.663],[1,0]]
 for(const s of [-1,1]){
  const face=(a,b,z)=>at(a,b,z*s)
  for(let i=1;i<rims.length;i++){
   const [u,d]=rims[i-1],[v,e]=rims[i]
   const tone=i===1||i===18?dark:i===10?rust:i%2?stone:light
   const q=[u,d*s],p=[v,e*s]
   s<0?shell(q,p,tone):shell(p,q,tone)
  }
  // Strings of pearls and a running leaf scroll, hand fitted to the
  // changing radius. Spacing is measured on the curved surface.
  const length=3.252*PI*k
  const count=Math.floor(length/.14)
  for(let j=0;j<count;j++){
   const a=(j+.5)/count
   const pt=face(a,.881,.617)
   carving.oval(pt,[.065,.066,.062],j%4?stone:light,{cols:6,rows:4})
  }
  for(let j=0;j<42;j++){
   const a=(j+.5)/42,dir=(j%2?1:-1)
   const leaf=(u,v)=>face(a+(v-.5)*.032+u*.002, .782+dir*(v-.5)*.053+.043*u*sin(PI*v),.632+.046*(1-abs(u))*sin(PI*v))
   carving.grid(3,5,(u,v)=>({p:leaf(u*2-1,v),c:scaled(stone,.82+.39*sin(u*PI))}))
  }
  const axes=[.104,.5,.896]
  for(const [i,t] of axes.entries()){
   const q=face(t,i===1?.462:.474,.478)
   const size=i===1?.474:.339
   medallion(carving,q,yaw+(s<0?PI:0),size,i===1?10:8)
  }
  for(const t of [.264,.736]){
   const q=face(t,.47,.466)
   medallion(carving,q,yaw+(s<0?PI:0),.289,7)
   // Serpentine branch shoulders.
   for(const hand of [-1,1]){
    const scroll=v=>{
     const x=t+.085*hand*v
     const z=.47+.174*sin(v*PI*1.53)*hand
     return face(x,z,.49+.035*sin(v*PI))
    }
    const path=Array.from({length:10},(_,i)=>scroll(i/9))
    carving.sweep(path,v=>.057*(1-.5*v),stone,{rows:16,sides:7})
    const dot=path.at(-1)
    carving.oval(dot,[.068,.068,.071],light,{cols:8,rows:6})
   }
  }
  // Put the architrave garland along the spring of the vault rather
  // than across the bell's swing.
  if(index===0){
   for(const j of [0,1]){
    garland(set,face(.035+j*.465,.185,.64),face(.5+j*.465,.185,.64),.314,r,.791)
   }
  }
 }
 for(const s of [-1,1]){
  for(const [y,b,d,color] of [[.021,1.972,1.32,dark],[.103,1.856,1.247,stone],[.203,1.761,1.104,rust]]){
   box(mold,c(w*s,h+y),b*k,.106,d*k,color,yaw)
  }
  // Small stepped blocks at both shoulders lead into end scrolls.
  for(let j=0;j<3;j++){
   box(mold,c((w+.731)*s,h+.259+.134*j),(.574-.119*j)*k,.173,(1.11-.137*j)*k,j%2?stone:dark,yaw)
  }
  const tip=c(s*(width-.153),h+.655)
  turned(mold,tip,[[0,.211],[.055,.231],[.239,.188],[.284,.13],[.342,.107],[.391,.012]],stone,14)
 }
 const spire=c(0,h+R-.07)
 turned(mold,spire,[[0,.281],[.161,.243],[.224,.223],[.283,.174],[.35,.208],[.456,.165],[.578,.101],[.69,.008]],stone,18,(u,y)=>1+.072*sin(TAU*8*u))
 return {height:h+rise}
}
function medallion(f,q,angle,r,count){
 const d=V(sin(angle),0,cos(angle)),l=V(cos(angle),0,-sin(angle))
 const point=(a,x,z)=>q.clone().addScaledVector(d,r*z).addScaledVector(UP,r*cos(a)*x).addScaledVector(l,r*sin(a)*x)
 const ring=(x,z,h,ink,n=24)=>band(f,point(0,0,z),r*x,r*h,ink,d,n,6)
 ring(.912,.013,.124,dark)
 ring(.966,.111,.038,light)
 ring(.833,.127,.059,stone)
 ring(.351,.206,.091,rust)
 f.oval(point(0,0,.109),[r*.35,r*.352,r*.335],stone,{cols:13,rows:9})
 for(let i=0;i<count;i++){
  const a=i*TAU/count
  f.grid(4,6,(u,v)=>{
   const ridge=sin(u*PI),h=.077+.214*ridge*sin(PI*v)+.126*(1.-v)
   const width=.914*PI/count*Math.pow(.002+sin(PI*v),.66)
   return {p:point(a+(u*2-1)*width,.286+.556*v,h),c:scaled(light,.511+.464*ridge)}
  })
 }
}

export function doorway(set,arc,r,i,hang){
 if(!set.material.sandstone)coat(set)
 const {project:c,p,yaw:y,height:h,pillars}=arc
 if(i===1){
  const k=.778
  const f=set.form('sandstone',p,62,true)
  for(const base of pillars){
   // The wick cups are offset by half a division on alternate tiers.
   const q=base.clone();q.y+=.239
   turned(f,q,[[-.347,.611],[-.097,.613],[-.031,.578],[.017,.54],[.019,0]],dark,16)
   relic(set,'Deepstambha',q,y,k,0xffdac4,77)
   for(let j=0;j<5;j++)for(let m=0;m<8;m++){
    const a=y+(m+(j%2)*.5)*PI/4
    // The rolled copper tips are staggered and shrink by 12 mm per tier.
    const radius=(.687-.012*j)*k
    const wick=offset(q,sin(a)*radius,k*(1.048+.6*j),cos(a)*radius)
    flame(set,wick,.627,false)
   }
   for(const m of [1,3]){
    const point=offset(q,0,k*(1.089+.6*m),0)
    set.lights.push({p:point,r:1.481,seed:point.x+point.y*4})
   }
  }
  return
 }
 for(const [j,q] of pillars.entries())post(set,arc,q,j?1:-1,i)
 const crown=vault(set,arc,i,r)
 const bar=set.form('brass',p,71,true)
 if(i===0){
  const ceiling=crown.height
  const hook=c(0,h+.966)
  // The inside of the vault is visible from a child's eye level.
  // Sink the mount into the stone and hang from the bottom ring.
  turned(bar,hook,[[0,.041],[.043,.074],[.078,.037],[ceiling-h-.942,.04],[ceiling-h-.919,.18]],0xcd8532,12)
  hang(set,hook,y,1.051,196.42,2)
  for(const s of [-1,1]){
   const end=c(s*1.232,h+.512)
   hang(set,end,y,.581,s<0?311.03:416.212,s<0?.91:1.93,s<0?.173:.486,.425)
   turned(bar,end,[[0,.037],[.393,.04],[.427,.126],[.55,.113]],0xd88c3e,9)
  }
 }
}
