import {V,Z,UP,TAU,PI,sin,cos,min,max,rand,mix,tint,scaled,ramp,forward} from '../math.js'
import {tuft} from './leaf.js'
import {side} from './set.js'

// Keep precisely the same stems and branch tips at a distance. A
// smaller index buffer reuses the visible vertices, normals and wind
// weights, omitting only the cross sections too small to resolve.
function coarseGrid(f,cols,columns,rows){
 const faces=f.farIndex??=[]
 const index=(u,v)=>f.count+(cols+1)*v+u
 for(let j=1;j<rows.length;j++){
  const y=rows[j-1],z=rows[j]
  for(let i=1;i<columns.length;i++){
   const x=columns[i-1],w=columns[i]
   const b=index(w,y),d=index(x,z)
   faces.push(index(x,y),b,d,b,index(w,z),d)
  }
 }
}

// A single line travels with every vertex of a culm. It anchors the
// moving branchlets, narrow blades and peeling sheaths to the same stalk.
// Positive V is a count of internodes. Negative V separates each skin.
function blade(f,line,at,axis,color,size,r){
 const along=axis.clone().normalize()
 const w=V().crossVectors(along,UP).normalize().applyAxisAngle(along,r(-1.11,1.14))
 const b=V().crossVectors(w,along).normalize()
 const roll=r(-1.1,1.1),twist=r(-.29,.29)
 const fall=r(.43,.934),width=size*r(.034,.079)
 coarseGrid(f,2,[0,2],[0,2,4,5])
 f.grid(2,5,(u,v)=>{
  const x=u*2-1,girth=width*(.01+.99*sin(PI*v)**.876)*(1.37-.724*v)
  const p=at.clone().addScaledVector(along,size*v).addScaledVector(w,size*v*v*twist)
  p.y-=size*v*v*fall
  p.addScaledVector(w,cos(v*roll)*girth*x).addScaledVector(b,girth*(x*sin(v*roll)+.229*(1-Math.abs(x))))
  return {p,c:scaled(color,.58+.54*v+x*.056),uv:[u,-4-v],a:line}
 })
}

function twig(f,line,at,face,up,r,size,colour){
 const across=V().crossVectors(up,face).normalize()
 const scale=r(.84,1.26),width=min(.0123,size*.128)
 const reach=r(.322,.863)*scale,lift=r(.196,.594),turn=r(-.38,.38)
 const knot=v=>at.clone().addScaledVector(face,reach*v).addScaledVector(across,v*v*turn).addScaledVector(up,v*lift-.231*v*v)
 const axis=knot(1).sub(at).normalize()
 coarseGrid(f,4,[0,1,2,3,4],[0,2,3,5])
 f.sweep([at,knot(.333),knot(.666),knot(1)],v=>width*(1.042-.887*v),
   (u,v)=>tint(0x735532,0x829342,v),{rows:5,sides:4,attr:()=>line,tile:-.91})
 const n=r.int(6,10),roll=r.sign()
 for(let j=0;j<n;j++){
  const t=(.23+.758*j/(n-1))
  const p=knot(t),sign=j%2?roll:-roll
  const side=axis.clone().multiplyScalar(.39+t*t*.618).addScaledVector(across,sign*r(.44,1.1)*(1-.66*t**4))
  side.y+=r(-.446,.24)
  blade(f,line,p,side,r()>.922?0xc1aa54:scaled(colour,r(.622,1.26)),r(.194,.339)*scale,r)
 }
}


function sheath(f,line,at,up,face,width,r){
 const side=V().crossVectors(up,face).normalize()
 const length=r(.081,.261),lean=r(-.53,.39),curl=r(.5,1.08)
 const base=r(.61,1.98),shift=r(-.44,.44)
 const dry=r.pick([0xbd863f,0x806335,0xd4aa6b,0xb39352])
 const early=r(.091,.288)
 coarseGrid(f,6,[0,2,4,6],[0,2,4,5])
 f.grid(6,5,(u,v)=>{
  const x=2*u-1,w=(.01+.99*(1-v**.72))*base
  const turn=x*w+shift*v
  const rad=width*(1.008+.082*sin(v*PI)+.061*Math.abs(x)*v)+length*(curl*v*v*v*.713)
  const p=at.clone().addScaledVector(face,cos(turn)*rad).addScaledVector(side,sin(turn)*rad)
  p.addScaledVector(up,length*v*(1.-curl*v*v*.53-early*x*x)).addScaledVector(side,length*lean*v*v)
  return {p,c:tint(0x4b341d,dry,ramp(-.26,.78,v)),uv:[u,-2-v],a:line}
 })
}

function culm(wood,start,end,rad,c,seed){
 const axis=end.clone().sub(start),dy=axis.y,r=rand(seed)
 const count=Math.ceil(dy/r(.39,.548))
 const line=[start.x-axis.x*start.y/dy,start.z-axis.z*start.y/dy,axis.x/dy,axis.z/dy]
 const up=axis.clone().normalize(),arm=V().crossVectors(up,Z).normalize()
 const normal=V().crossVectors(up,arm)
 const around=a=>arm.clone().multiplyScalar(cos(a)).addScaledVector(normal,sin(a))
 const span=[0,.019,.042,.127,.524,.941],w=[1.046,1.079,1.038,1,.965,1.008]
 const ring=Array.from({length:count+2},(_,i)=>(i+(i&&i<count?r(-.111,.111):0))/count)
 const taper=v=>rad*(1.135-.481*v)
 const age=r(),nodeAngle=r(0,TAU)
 const hue=tint(scaled(c,r(.576,.916)),0xb89c54,.641*ramp(.681,1.,age))
 const turn=k=>nodeAngle+k*(PI+.071)
 const lip=(k,a)=>.082*rad*(sin(a+turn(k))+.4*sin(2*a-turn(k))-.97*max(0,cos(a-turn(k)))**8)/dy
 const sides=rad>.072?12:9
 const rings=[0]
 for(let j=0;j<count;j++)rings.push(span.length*j+2)
 rings.push(span.length*count)
 coarseGrid(wood,sides,sides===12?[0,2,4,6,8,10,12]:[0,2,3,5,6,8,9],rings)
 wood.grid(sides,span.length*count,(u,t,i,j)=>{
  const k=Math.floor(j/span.length),phase=j%span.length,x=span[phase],a=TAU*u
  const v=mix(ring[k]+lip(k,a),ring[k+1]+lip(k+1,a),x)
  const n=around(a)
  const width=taper(v)*w[phase]*(1+.019*sin(2*a+v*1.72+nodeAngle)+.004*sin(4*a+nodeAngle))
  const p=start.clone().addScaledVector(axis,v).addScaledVector(n,width)
  const tone=.718+.371*ramp(.041,.407,v)+.042*sin(k*2.489+nodeAngle)-.123*(phase===0)
  return {p,c:scaled(hue,tone),uv:[u,k+x],a:line}
 },false,true)
 for(let j=1;j<count&&ring[j]*dy<4.472;j++){
  const a=turn(j)+r(-.2,.2),face=around(a)
  const at=start.clone().addScaledVector(axis,ring[j]+lip(j,a))
  const size=taper(ring[j])
  const low=ring[j]*dy<1.17
  const bush=r()<(low?.071:.234)
  if(bush){
   const tip=at.clone().addScaledVector(face,size*.631)
   const leaf=r.pick([0x718c3e,0x629236,0x819f45,0x538449,0x6d9940])
   twig(wood,line,tip,face,up,r,size,leaf)
   if(r()<.342)twig(wood,line,tip,around(a+r(.296,1.027)*r.sign()),up,r,size*.73,leaf)
  }
  if(bush||r()<(low?.525:.193))sheath(wood,line,at,up,face,size,r)
 }
}

export function bamboo(set,p,sz,seed){
 const r=rand(seed),wood=set.form('bamboo',p,86,true),tops=set.form('canopy',p,87,3)
 const n=r.int(5,11)
 for(let k=0;k<n;k++){
  const dir=forward(k*TAU/n)
  const leaning=sz*r(.053,.42)
  const h=r(.64,1.14)*sz
  const start=p.clone().addScaledVector(dir,r(.19,.84));start.y-=.53
  const mid=start.clone().addScaledVector(dir,leaning*.47);mid.y+=h*.47
  const end=start.clone().addScaledVector(dir,leaning);end.y+=h
  const rad=r(.048,.107)
  set.land.wall(start,rad*1.082,h,{bamboo:true,leanX:end.x-start.x,leanZ:end.z-start.z})
  const c=r.pick([0x96a35b,0x667640,0x6a854a,0x98b16a])
  culm(wood,start,end,rad,c,seed*371+k)
  for(let j=0;j<3;j++){
   const p=end.clone().lerp(mid,r(.03,.92))
   const a=forward(r(0,TAU));a.y=r(.17,.61)
   const s=side(a).applyAxisAngle(a,r(.43,1.39))
   const length=r(1.07,2.25)
   tuft(tops,p,a,s,length*.92,length,0xb7d578,r.int(4,7),r(.63,1.34),1.31,length*.25,true)
   tuft(tops,p,a,side(a),length*.89,length*.93,0x9cb15e,r.int(4,7),r(.69,1.14),1.48,length*.31)
  }
 }
}

export function bambooCoat(set){
 set.mat('bamboo',{double:true,cavity:false,values:set.clearing,declarations:'uniform vec4 duelB;',motion:`
  if(vUv.y<0.){
   vec2 stem=vA.xy+vP.y*vA.zw;
   float tip=smoothstep(.102,.971,length(stem-vP.xz));
   float beat=seconds*1.9+windPhase*.38+vP.x*.49+vP.z*.34;
   float wave=sin(beat)*.51+.35*sin(beat*.27+vP.y*.36)+.18*cos(beat*2.7+vP.y*3.);
   float blade=step(3.9,-vUv.y)*(-4.-vUv.y);
   vec3 drift=normalize(vec3(.94,.13,.385));
   vP+=tip*breeze*wave*(.081*drift+blade*vec3(.039,.058,.021));
   vec3 touch=vP-hero;
   touch.y-=clamp(touch.y,.142,1.237);
   float range=length(touch);
   vP+=clearBoom*touch*(1.-smoothstep(.056,.618,range))*(.71+.631*blade)*smoothstep(.088,.314,length(stem-vP.xz));
  }
 `,surface:`
   // A narrow stalk should brush past without a collision zoom or a
   // floating piece overhead. Dither the entire leaning stalk together.
   vec3 rope=hero+vec3(0.,.77,0.)-cameraPosition;
   vec2 toStem=vA.xy+cameraPosition.y*vA.zw-cameraPosition.xz;
   vec2 run=rope.xz-rope.y*vA.zw;
   float t=clamp(dot(toStem,run)/max(.001,dot(run,run)),0.,.89);
   float across=length(toStem-run*t);
   float opacity=smoothstep(.22,.62,across+.19*t);
   // A tracking shot can frame a second actor well outside the ray
   // to the child. Keep each whole culm together, including its joints.
   if(duelB.w>.001){
    vec3 other=duelB.xyz+vec3(0.,.61,0.)-cameraPosition;
    vec2 sight=other.xz-other.y*vA.zw;
    float u=clamp(dot(toStem,sight)/max(.001,dot(sight,sight)),0.,.968);
    float gap=length(toStem-sight*u);
    float radius=.216+.49*u;
    opacity=min(opacity,mix(1.,smoothstep(radius,radius+.395,gap),smoothstep(.064,.793,duelB.w)));
   }
   if(clearBoom>.5&&inMirror<.5&&opacity<1.&&opacity<=fract(52.982*fract(dot(vec2(.06711056,.00583715),gl_FragCoord.xy))))discard;
   vec2 centre=vA.xy+vA.zw*p.y;
   float seed=fract(dot(vA.xy,vec2(.3621,.1914)));
   if(uv.y< -3.9){
    float axis=abs(uv.x-.5);
    float strand=abs(fract((uv.y-.18*axis)*17.)-.5);
    float clear=1.-smoothstep(.031,.28,fwidth(uv.x));
    base*=.917+clear*(.096*strand+.33*(1.-smoothstep(.02,.07,axis)))+.22*smoothstep(.38,.51,axis);
    base+=vec3(.097,.051,.003)*smoothstep(4.83,5.012,-uv.y);
    gloss=.053+weather*.088;shine=31.;velvet=.118;translucency=.826;wrap=.27;
   }else if(uv.y<0.){
    vec3 flute=field(uv*vec2(23.,4.));
    float seam=abs(uv.x-.5);
    base*=.736+.62*flute.r;
    if(uv.y< -1.93){
     base*=1.24-.49*smoothstep(.26,.5,seam);
     base+=vec3(.096,.057,.024)*smoothstep(.949,.999,-uv.y-2.);
     translucency=.452;
    }
    velvet=.221;gloss=.038;wrap=.21;
   }else{
    vec2 radial=normalize(p.xz-centre);
    vec3 axis=normalize(vec3(vA.z,1.,vA.w));
    vec3 across=normalize(cross(N,axis));
    vec2 sector=radial*3.2+seed*71.;
    vec2 scale=vec2(uv.y*.357,-uv.y*.091);
    vec3 old=field(sector+scale);
    float tone=cloud(radial*1.04+vA.xy+scale*.93);
    float graininess=1.-smoothstep(.044,.334,fwidth(uv.x));
    float wrinkle=.009*old.y+.005*(field(sector*3.1+scale*1.85).r-.5);
    float level=fract(uv.y+.309+wrinkle)-.309;
    float aa=min(.036,.5*fwidth(uv.y));
    float scar=1.-smoothstep(.002,.011+aa,abs(level-.013));
    float rim=1.-smoothstep(.001,.013+aa,abs(level-.028));
    float bloom=smoothstep(.029,.049+aa,level)*(1.-smoothstep(.052,.227,level))*old.g;
    float fold=1.-smoothstep(.032,.119+aa,abs(level-.016));
    float flute=field(sector*2.26+scale*.56).x-.5;
    float stripe=field(sector*8.01+scale*1.36).g-.5;
    vec3 speckle=field(sector*6.79+vec2(.51,uv.y*29.));
    float worn=smoothstep(.541,.77,tone+(.29*old.x-.13)+.226*flute);
    float scuff=smoothstep(.63,.91,speckle.r*.66+old.x*.61)*graininess;
    float patina=worn*(.256+.189*speckle.g+.19*scuff+.44*smoothstep(.49,.981,seed));
    base*=.547+.58*tone+.329*old.b+.367*flute+stripe*graininess*.352;
    base=mix(base,vec3(.235,.216,.122)*(.76+.56*old.r),patina*.768);
    base*=1.-.472*fold-.328*scuff;
    base=mix(base,vec3(.373,.382,.251),bloom*.351);
    base=mix(base,vec3(.042,.027,.014),scar*.826);
    base=mix(base,vec3(.392,.307,.163),rim*.58*(1.-aa*18.));
    base*=1.-.249*weather;
    N=normalize(N+across*(flute*.151+stripe*.129*graininess)+axis*(.138*rim-.341*scar));
    gloss=(.072+.151*weather)*(1.-.472*patina);shine=51.;wrap=.15;velvet=.109;
   }
 `})
}

