import * as T from 'three'
import {V,Z,UP,vec,Q,sin,cos,abs,PI,TAU,pow,rand,gauss,ramp,mix,tint,scaled} from '../math.js'
import {group,Form} from '../form.js'
import {parting,flowers,familyGroom} from './groom.js'
import {ribbonVertex,coverage,followViewport} from '../film/strands.js'
import {casts,CAST,vert} from '../film/light.js'

// The locks are lofted perpendicular to their comb direction. Each lock carries
// its own fibre coordinates so that both its colour and the specular lobe follow it.
const fibre=`
 actor=1.;gloss=.011;shine=66.;velvet=.051;castBias=.15;
 float tress=uv.x+sin(uv.y*8.+uv.x*6.)*.006+.003*sin(uv.y*17.+uv.x*3.1);
 float fiberL=field(vec2(tress*113.,uv.y*2.7)).g;
 float fiberS=field(vec2(tress*367.,uv.y*11.)).r;
 float shape=.82+fiberL*.31;
 float aa=1.-smoothstep(.007,.062,fwidth(uv.x));
 float neat=1.-smoothstep(.0012,.017,fwidth(uv.x));
 base*=mix(1.,shape,aa)*mix(1.,.76+.52*fiberS,neat)*.96;
 vec3 T=normalize(vLine+vec3(.0000001));
 float shaft=sin(tress*54.+sin(uv.y*6.28)*.11);
 N=normalize(N+(aa*.065*shaft+neat*.17*(fiberS-.5))*cross(N,T));
`
const shine=`
 float k=abs(dot(N,T));
 float ht=dot(H,T);
 float sl=exp(-sq((abs(ht)-.12)/.238));
 vec3 over=normalize(vec3(-.2,.89,.34)+V);
 float softband=exp(-sq((abs(dot(over,T))-.13)/.34));
 float strand=mix(.76,.19+fiberL*.69+mix(.28,fiberS*.59,neat),aa);
 float cover=smoothstep(.27,.96,dot(V,sunlight))*(1.-dawn);
 rgb+=strand*(shadows*noon*max(0.,NL+.19)*sl*.023*(1.-.61*cover)+skyLight*(.006+.079*softband)*(.22+.55*max(N.y,0.)))*(.33+.67*ao);
 // Soft secondary highlight with a cooler hue. The grazing edge of a
 // bundle catches light where the ends separate into finer curls.
 float fine=pow(max(0.,1.-abs(dot(N,V))),3.)*smoothstep(.3,.96,uv.y);
 rgb+=strand*(skyLight*.039+noon*.033*shadows)*fine;
`
const breeze=`
 float windPhase=seconds*3.64+vLocal.y*.016+vLocal.z*.018;
 float flutter=(.58*sin(windPhase)+.37*sin(windPhase*1.94)+.18*cos(windPhase*3.27));
 float tail=pow(clamp(vUv.y,0.,1.),3.)*(1.-smoothstep(27.,164.,vLocal.y));
 vec3 shift=normalize(mat3(modelMatrix)*vec3(.69,.17,-1.));
 vP+=shift*tail*(.0028+breeze*.0031)*flutter;
`
function looseHair(light){
 const vertex='uniform float motionEnergy;\n'+vert.replace('// MOTION',breeze+`
  float sweep=tail*min(1.,accent.z)*motionEnergy;
  vP+=shift*(.00172*sweep*sin(windPhase*1.7));
 `)
 const vertexShader=ribbonVertex(vertex,'accent.z*length(mat3(modelMatrix)*normal)')
 return light.mat('flyaways',{
  surface:'N=normalize(vN);actor=1.;velvet=.051;gloss=.009;castBias=.36;',
  declarations:'varying vec2 thread;',values:{filmHeight:810,motionEnergy:0},
  double:true,cavity:false,options:{vertexShader,forceSinglePass:true,transparent:true,depthWrite:false},
  output:`
   ${coverage}
   float fade=1.-smoothstep(3.2,6.6,d);
   gl_FragColor.rgb*=.91/(1.+.27*gl_FragColor.r);
   gl_FragColor.a=.69*coverage*fade;
  `})
}
export function coiffure(a,S,light,parent,low,variant=0){
 const rng=rand(479+a.brow*113+variant),f=new Form(), wisps=new Form(),metal=new Form()
 const mama=a.brow===1, strong=a.brow===2, langur=a.brow===3
 const dark=langur?[0x998e7c,0x785543,0xca9e68][variant]:strong?0x46251d:a.hair
 const capColor=tint(dark,0x100a0c,langur?.17:.38)
 const root=group(parent)
 const pigment=(phase,v)=>scaled(dark,(.81+.22*sin(phase*14.1)+.09*sin(phase*38.))*mix(.69,1.,ramp(0,.19,v)))
 const hairline=theta=>{
  const c=cos(theta),s=sin(theta)
  const border=langur?218-38*abs(s)**2:strong?239-39*abs(s)**2:mama?223-24*abs(s)**2:245-14*sin(theta*4.3+.3)-13*gauss((s+.35)/.31,0)
  return mix(-61+(strong?-25:12),border,ramp(-.42,.81,c))+(mama?14:0)
 }
 if(!mama&&!strong&&!langur)f.grid(low?35:88,low?10:21,(u,v)=>{
  const t=(u-.5)*TAU,c=cos(t),s=sin(t),start=hairline(t)
  const y=mix(start,341,v)
  let [w,d,off]=S.dims(y)
  const swell=1+.046*pow(1-v,.21)+.015*sin(t*19+v*5)*ramp(0,.4,v)
  const x=s*w*swell,z=off+c*d*swell
  return {p:V(x,y+24*v*v,z),c:capColor,uv:[u*5,v],a:[1.-c*.5,0,0,1]}
 },false,true)
 function lock(points,width,thick,axis=Z,opts={}){
  const {sides=low?8:10,rows=low?14:19,puff=0,under=.17,end=.045,tilt=0,detail=!low,shade=1}=opts
  const path=new T.CatmullRomCurve3(points.map(vec),false,'catmullrom',.42),hue=rng(0,20)
  // Carry an orthogonal cross-section down the lock. A fixed world-space
  // axis turns inside out as it crosses a sharp curve at the ear or bun.
  // Choose the broad face from the middle of the lock and transport it
  // out to both ends, including in the turn back underneath the hair.
  const stations=Array.from({length:rows+1},(_,i)=>({T:path.getTangent(i/rows),p:path.getPoint(i/rows)}))
  const pivot=Math.floor(rows*.48)
  const middle=stations[pivot]
  const normal=axis.clone().normalize()
  if(abs(normal.dot(middle.T))>.94){
   normal.copy(middle.p).sub(V(0,135,-21)).normalize()
   if(abs(normal.dot(middle.T))>.94)normal.copy(abs(middle.T.z)>.76?UP:Z)
  }
  middle.R=normal.addScaledVector(middle.T,-normal.dot(middle.T)).normalize()
  for(const s of [-1,1])for(let i=pivot+s;i>=0&&i<=rows;i+=s){
   const here=stations[i],last=stations[i-s]
   const R=last.R.clone().applyQuaternion(Q().setFromUnitVectors(last.T,here.T))
   const outward=here.p.clone().sub(V(0,143,-27))
   outward.addScaledVector(here.T,-outward.dot(here.T)).normalize()
   if(outward.dot(R)>.31)R.lerp(outward,.18).normalize()
   here.R=R
  }
  for(const [i,s] of stations.entries()){
   const t=i/rows
   s.R.applyAxisAngle(s.T,tilt*(t-.29))
   s.B=V().crossVectors(s.T,s.R).normalize()
   const bulb=pow(.0001+sin(PI*t),puff||.665)
   s.swell=bulb+under*(1-t)*ramp(0,.071,t)+end*t*ramp(1,.91,t)
  }
  const point=(h,i,weight=1)=>{
   const {p,R,B,swell}=stations[i],v=i/rows
   const comb=.982+.046*cos(h*4+v*1.6)+.026*sin(h*7+v*3.1)
   return p.clone().addScaledVector(R,cos(h)*swell*thick*comb*weight).addScaledVector(B,sin(h)*swell*width*comb*weight)
  }
  f.grid(sides,rows,(u,v,i,j)=>{
   const theta=(u-.5)*TAU
   const p=point(theta,j)
   const {T:tangent}=stations[j]
   const c=pigment(hue+sin(theta)*.01,v).multiplyScalar(shade*(.91+.1*cos(theta*3)))
   return {p,c,uv:[hue+u,v],a:[1.+tangent.z,tangent.x,0,tangent.y]}
  },false,true)
  if(detail){
   // Wisps skip between neighbouring grooves and peel free near the tip.
   // Keep width in millimetres rather than in UV units. A change of width
   // of the underlying clump must not thicken these outer fibres.
   const count=width>=19?5:3
   const fly=rand(483+(hue*971)|0)
   for(let j=0;j<count;j++){
    const u0=fly(-1.43,1.43),offset=fly(1.003,1.156),bend=fly(-.31,.31)
    const col=scaled(dark,fly(1.18,2.1))
    const breadth=fly(.49,1.02),lift=fly(.51,2.29)
    wisps.grid(1,rows,(u,v,i,k)=>{
     const h=u0+bend*v+.063*sin(v*PI*2.7+j*.52),s=stations[k]
     const taper=pow(sin(v*PI),.56)
     const p=point(h,k,offset+.034*sin(v*PI*4))
     p.addScaledVector(s.R,taper*lift)
     const n=s.R.clone().multiplyScalar(cos(h)).addScaledVector(s.B,sin(h)).normalize()
     return {p,n,c:col,uv:[u,v],a:[1.+s.T.z,s.T.x,breadth*taper,s.T.y]}
    })
   }
  }
 }
 if(mama){
  parting({a,S,f,wisps,lock,dark})
 }
 if(!langur){
  // Lateral hair falls behind the ear, then curls back against the nape.
  if(!mama&&!strong)for(const s of [-1,1]){
   const w=s*a.wide
   for(let i=0;i<3;i++){
    const x=w*(145+i*5)
    lock([[w*117,220,63],[w*134,218,101],[x,179,93-i*6],[w*(153+i*3),116-i*5,74+i],
     [w*(142+i*4),65-i*13,71-i*3],[w*(130+i*5),39-i*19,61-i*5]],17+i*2,10,V(s*.84,.03,.54),{tilt:.49*s,shade:.93,puff:.95})
   }
   // Short locks brushed back from the temples to define the cheek silhouette.
   for(let i=0;i<(strong?6:3);i++){
    const k=strong?1.27:1
    lock([[w*153,111-i*13,57],[w*153,74-i*16,57],[w*144,42-i*21,66],[w*(135-i*8),13-i*22*k,49],[w*(143-i*8),6-i*19*k,38]],11*k,9*k,V(s*.81,.17,.41),{detail:false,shade:strong?1.6:.8,rows:10})
   }
  }
  if(!mama&&!strong){
   // A diagonal combed wave from the topknot, two shorter arcs over
   // the ears and the occasional loose curl. Stagger the ends so he
   // doesn't acquire a flat fringe at the nape in the follow camera.
   const waves=rand(1241)
   const curls=[
    [31,339,39,-53, .05],[111,308,113,-32,-.15],
    [155,253,169,-26,-.04],[171,188,181,-19,.124],
    [171,114,179,-23,.054],[164,64,158,-33,-.055],
    [164,20,147,-34,-.151],[154,-26,139,-34,-.027],[125,-49,104,-33,.162]
   ]
   const stream=(a,j,bow,wave,tip,rake,head=0)=>{
    let [rx,y,rz,off,drift]=curls[j]
    const age=j/8
    const down=ramp(.43,.98,age)
    const s=a<PI?1:-1
    const turn=a+drift+(.075*wave+.082*bow)*sin(age*9.74+.56)+down*rake
    const outward=bow*(3+down*9)+wave*sin(age*PI*3.4)*9+head
    let x=sin(turn)*(rx+outward)*aWide
    const direction=cos(turn)
    let z=off+direction*(rz+outward)
    const ear=ramp(.65,1,abs(sin(a)))
    if(j>=4){
     const roll=ramp(.42,.86,age)*ear
     z-=roll*(53+12*wave)
     x*=1.-.078*roll
     if(j===8){
      z+=ear*(wave*23+18)
      x+=s*(wave*17+10)*ear
     }
    }
    y+=down*(tip+(j===8?11*wave:0))+sin(age*PI)*wave*8
    return V(x,y,z)
   }
   const aWide=a.wide
   for(let i=0;i<22;i++){
    const u=i/21,angle=1.177+(TAU-2.354)*u+waves(-.021,.021)
    const wave=sin(i*4.73+1.26),bow=cos(i*3.48),tip=waves(-19,18)+9*sin(angle*5.7)
    const rake=.12*bow+.092*sin(i*1.16)
    const points=curls.map((_,j)=>stream(angle,j,bow,wave,tip,rake))
    const normal=V(sin(angle),.1,cos(angle)).normalize()
    lock(points,29+waves(-1.6,4.7),19+waves(-1.1,3.8),normal,
     {end:.044,under:.42,tilt:.82*bow+.57*wave,shade:waves(.81,1.08),puff:.56,rows:24,sides:12})
    // Split off one narrower, irregular strand from each larger lock.
    // The tips sweep away from the head so the rim light breaks up.
    const recoil=wave>.18?1:-1
    const strand=points.slice(1).map((p,j)=>{
     const v=j/7
     const lift=sin(PI*v)*(17+4*bow)+7*wave+6*v
     const kick=10*sin(7.21*v+angle)+recoil*30*v**3
     return p.clone().addScaledVector(normal,lift).add(V(cos(angle)*kick,-v*(14+6*bow),-sin(angle)*kick))
    })
    strand[7].addScaledVector(normal,16+8*bow)
    lock(strand,10+4*wave,6+1.74*bow,normal,
     {end:.017,under:.12,tilt:.44*wave+rake,shade:waves(.95,1.31),puff:.85,rows:19,sides:8,detail:i%2===1})
   }
  }
  if(!mama&&!strong){
   // Part on the child's left. The longest forelock is the shallow S above the tilak.
   for(let i=0;i<5;i++){
    const k=i/4
    lock([[48-51*k,315+18*k,56-46*k],[82+9*k,281+32*k,115-46*k],[122,243+39*k,117-38*k],
      [151+3*k,217+27*k,91-48*k],[172+4*k,185+8*k,48-61*k],[183-k*8,148,5-49*k],
      [177-11*k,98+13*k,-44-49*k],[151,77,-102]],
      22.5-2*k,13+3*k,V(.72,.19,.81).normalize(),{tilt:-.52,under:.32,rows:22})
    if(i===1||i===3)lock([[58,271+28*k,128],[93,250+21*k,147-17*k],[129,232+23*k,129-19*k],
     [165,190+25*k,80-18*k],[179,166,55-11*k],[170,110,33-12*k]],7.4,5.3,V(.53,.19,.76),{tilt:-.63,under:.03})
   }
   for(let i=5;i>=0;i--){
    const k=i/5,xoff=strong?-32:0
    lock([[25,331+18*k,-24-79*k],[64+xoff,326+12*k,71-96*k],[47+xoff,263+66*k,146-70*k],
     [-12+xoff,229+88*k,161-75*k],[-83,231+69*k,141-62*k],[-132,208+48*k,93-53*k],[-163,149+39*k,43-74*k]],
     22.4+7*k,17+6*k,V(-.12,.19,.98).normalize(),{tilt:-.59,under:.31,shade:.97,rows:24,sides:12})
   }
   lock([[65,320,81],[51,252,159],[-4,220,174],[-56,220,157],[-93,220,130],[-122,201,97]],9,6,Z,{puff:.68,under:.4,rows:23})
   for(let j=0;j<4;j++){
    const u=j/3
    lock([[70,280+31*u,117],[27,235+42*u,166-20*u],[-18,215+59*u,174-26*u],[-71,219+54*u,166-25*u],[-110,214+41*u,131-28*u],[-155,169+47*u,72-46*u]],
     5.4+j*.44,3.8+j*.61,V(.1,.21,1).normalize(),{tilt:.35,end:.01,under:.13,rows:18,shade:1.15})
   }
  }
  if(mama||strong){
   for(let i=0;i<9;i++){
    const phase=i/9*TAU
    const pts=Array.from({length:10},(_,k)=>{
     const t=k/9*PI
     return [76*sin(t)*sin(phase+t*.7),65+71*sin(t)*cos(phase+t*.7),-181-67*cos(t)]
    })
    lock(pts,30,23,V(sin(phase),cos(phase),0),{under:.45,end:.45})
   }
  }else{
   const ring=(y,rx,rz)=>Array.from({length:30},(_,i)=>[22+rx*sin(i*TAU/30),y+6*cos(i*TAU/30)-5*sin(i*TAU/30),-57+rz*cos(i*TAU/30)])
   for(let i=0;i<13;i++){
    const a=TAU*i/13
    const path=Array.from({length:12},(_,k)=>{
     const t=k/11,h=t*PI
     const w=30*(1-t)+55*pow(sin(h),.8)
     return [13+23*t+sin(a+t*1.47)*w,336+89*t+9*sin(3*a)*sin(h),-56+cos(a+1.47*t)*w*.92]
    })
    lock(path,24,17,V(sin(a),.12,cos(a)),{under:.3,end:.45,tilt:.52})
   }
   metal.sweep(ring(362,88,84),3.6,0xa05d1f,{rows:38,sides:7,closed:true})
   for(const p of ring(363,89,85))metal.oval(p,[4.7,5.1,4.4],0xf5c267,{cols:8,rows:6})
  }
 }
 if(strong||langur)familyGroom({a,S,f,wisps,lock,dark,strong,variant,light,parent:root})
 if(mama)flowers(root,light,f)
 const hair=light.mat('tresses',{character:true,surface:fibre,finish:shine,motion:breeze,double:true})
 casts(f.mesh(hair,root),CAST)
 const loose=wisps.count?followViewport(wisps.mesh(looseHair(light),root)):null
 if(metal.count)metal.mesh(light.mat('knot',{surface:'actor=1.;metal=.83;gloss=.2;'}),root)
 // Only the uniform changes after fitting. A closure here can keep the
 // construction arrays for the braids and every loose strand alive.
 return loose?.material.uniforms.motionEnergy
}
