import * as T from 'three'
import {V,clamp,sin,rand,ramp,mix,damp,floor} from '../math.js'
import {common,uniform} from '../film/light.js'

// Tileable fractal density with its sunward derivative. Four hundred metres of
// sky slide past without translating the stars, horizon or solar disc.
function vapour(){
 const n=512,f=new Float32Array(n*n),out=new Uint8Array(n*n*4),r=rand(12376)
 let amplitude=.49
 for(let k=4;k<=512;k*=2){
  const grid=Float32Array.from({length:k*k},()=>r(-1,1))
  const step=k/n
  for(let j=0;j<n;j++){
   const y=j*step,iy=floor(y),jy=(iy+1)%k
   const ty=y-iy,v=ty*ty*(3-2*ty)
   for(let i=0;i<n;i++){
    const x=i*step,ix=floor(x),jx=(ix+1)%k
    const tx=x-ix,u=tx*tx*(3-2*tx)
    f[j*n+i]+=amplitude*mix(mix(grid[iy*k+ix],grid[iy*k+jx],u),mix(grid[jy*k+ix],grid[jy*k+jx],u),v)
   }
  }
  amplitude*=.62
 }
 const val=(x,y)=>f[((y+n)%n)*n+(x+n)%n]
 for(let j=0;j<n;j++)for(let i=0;i<n;i++){
  const k=j*n+i,o=k*4,c=f[k]
  out[o]=clamp(c*.69+.5)*255
  out[o+1]=clamp(.5+(val(i-5,j)-val(i+5,j))*.91+(val(i-1,j)-val(i+1,j)))*255
  out[o+2]=clamp(.5+(val(i,j-5)-val(i,j+5))*.91+(val(i,j-1)-val(i,j+1)))*255
  out[o+3]=r(0,256)
 }
 const t=new T.DataTexture(out,n,n)
 t.wrapS=t.wrapT=T.RepeatWrapping;t.minFilter=T.LinearMipMapLinearFilter;t.magFilter=T.LinearFilter
 t.generateMipmaps=true;t.needsUpdate=true
 return t
}
const skyVert=`
 varying vec3 vDir;
 void main(){
  vDir=position;
  gl_Position=(projectionMatrix*vec4(mat3(viewMatrix)*position,1.)).xyww;
 }
`
const skyFrag=common+`
 varying vec3 vDir;
 uniform sampler2D vapour;
 uniform float goldenDisc,altitude,storm;
 vec3 cloudSheet(vec3 sky,vec3 q,float below){
  float elev=max(.016,.052+abs(q.y));
  vec2 uv=q.xz/(elev+.105)*mix(.12,.22,below);
  uv+=cameraPosition.xz*.00072+vec2(.00089,-.00043)*seconds;
  vec3 layer=texture2D(vapour,uv).rgb;
  vec3 tuft=texture2D(vapour,turnUV(uv*2.83)+vec2(seconds*.00062,0.)).rgb;
  vec3 detail=texture2D(vapour,uv*7.9+vec2(.17,seconds*.00083)).rgb;
  float density=layer.r*.70+tuft.r*.21+detail.r*.09;
  float mass=density-.54+storm*.244+below*.182;
  float peak=smoothstep(-.062,.037,mass);
  vec2 normal=(layer.gb-.5)*1.69+(tuft.gb-.5)*1.32+(detail.gb-.5)*.51;
  float angle=dot(normal,sunlight.xz);
  float glare=max(0.,dot(q,sunlight));
  float back=pow(glare,4.);
  float side=.47+.61*angle+.26*sunlight.y+.13*(detail.r-.42);
  vec3 shade=mix(zenith*.53+horizon*.27,airColor*.62+vec3(.11,.052,.082),altitude);
  vec3 highlight=horizon*.85+ember*(.8+1.6*back);
  vec3 water=mix(shade,highlight,smoothstep(.03,1.,side-.34*mass));
  water+=ember*pow(glare,5.)*exp(-abs(mass)*28.)*1.35;
  water*=1.-storm*.32;
  float haze=mix(smoothstep(-.025,.30,elev),smoothstep(.0,.17,elev),below);
  return mix(sky,water,peak*haze*(1.-.39*night));
 }
 // Far Ghats layered by aerial perspective. Keep the low eastern notch
 // distinct so that the sun emerges from behind a real silhouette.
 float ridgeHeight(vec2 s,float k){
  vec2 p=s*(6.37+3.16*k)+k*27.43;
  float cells=1.-abs(noise2(p)*2.-1.);
  float facets=abs(noise2(p*3.23)-.5);
  float ribs=abs(noise2(p*8.46)-.5);
  float valley=1.-smoothstep(.056,.496,abs(s.y-.046));
  return .137*cells+.094*facets+.043*ribs+.015*noise2(p*25.)+
         .007*noise2(p*53.)+.0032*noise2(p*133.)-.099-.069*k-.046*valley;
 }
 vec3 ranges(vec3 sky,vec3 ray,float light){
  float height=ray.y+.00287*max(0.,cameraPosition.y-127.);
  if(height>.167)return sky;
  vec2 side=normalize(ray.xz+.0001);
  vec2 n=vec2(-side.y,side.x);
  float distanceToSun=length(ray-sunlight);
  float red=.78*exp(-3.87*distanceToSun);
  for(int i=0;i<4;i++){
   float k=float(i);
   vec2 s=side+(cameraPosition.xz-vec2(335.,6.))*(.00089+.00092*k);
   float summit=ridgeHeight(s,k);
   float mask=1.-smoothstep(summit-.00051,summit+.00079,height);
   if(mask<.001)continue;
   float gap=max(.0,summit-height);
   float d=ridgeHeight(s-n*.0032,k)-summit;
   float slope=smoothstep(-.029,.026,d);
   vec3 cobalt=mix(vec3(.115,.083,.194),vec3(.036,.054,.096),k/3.);
   vec3 plum=mix(vec3(.325,.112,.129),vec3(.043,.029,.084),k/3.);
   vec3 haze=mix(cobalt,plum,dawn);
   // Folded spurs below each summit catch a very narrow band of
   // raking light. Their shadows run down into the valley mist.
   vec2 folded=s*24.+n*(height*8.6+noise2(s*39.-height*5.)*.26);
   float folds=cloud(folded*3.7)+.39*noise2(folded*13.);
   float strata=smoothstep(.22,.96,folds);
   haze*=.63+.37*mix(slope,strata,smoothstep(.0,.07,gap))+.16*strata;
   haze+=vec3(.266,.157,.067)*dawn*slope*strata*exp(-gap*39.);
   vec3 valley=mix(vec3(.188,.16,.298),vec3(.99,.52,.233),dawn);
   float fade=.076+.48*smoothstep(.013,.127,gap);
   vec3 outC=mix(haze,valley,fade*(1.-k*.147));
   outC+=ember*red*(.49-.094*k)*(.62+.86*exp(-gap*29.));
   sky=mix(sky,outC,mask);
  }
  return sky;
 }
 // A turn in azimuth must wrap a whole number of tiles. Correct the
 // derivative as well, or the two pixels across the cut use the 1x1 mip.
 vec3 cirrus(vec2 p){
  vec2 dx=dFdx(p),dy=dFdy(p);
  dx.x-=floor(dx.x+.5);dy.x-=floor(dy.x+.5);
  return textureGrad(vapour,p,dx,dy).rgb;
 }
 float stars(vec3 q){
  vec2 cell=q.xz/(q.y+.21)*123.;
  vec2 index=floor(cell);
  float r=rnd(index);
  vec2 loc=fract(cell)-.14-.72*field(index).xy;
  float amp=exp(-dot(loc,loc)*mix(320.,58.,r));
  return smoothstep(.914,.965,r)*amp*(.76+.22*sin(seconds*1.91+r*714.))*smoothstep(.09,.39,q.y);
 }
 void main(){
  vec3 q=normalize(vDir);
  float v=max(0.,q.y);
  float disk=max(0.,dot(q,sunlight));
  float halo=pow(disk,5.);
  float lower=q.y<0.?1.:0.;
  float day=1.-night;
  vec3 sky=mix(horizon,zenith,pow(smoothstep(-.063,.68,v),.53));
  sky+=ember*(.62*halo+.72*pow(disk,17.));
  if(q.y<0.)sky=mix(horizon,airColor*.82,smoothstep(.0,.32,-q.y));
  if(q.y>-.025||altitude>.1)sky=cloudSheet(sky,q,lower*altitude);
  if(night>.004){
   vec3 moondir=normalize(vec3(.48,.44,-.92));
   float m=dot(q,moondir);
   float ring=distance(q,moondir);
   sky+=night*vec3(.14,.28,.59)*pow(max(0.,m),18.);
   sky+=night*vec3(.68,.91,1.3)*(1.-smoothstep(.032,.033,ring))*2.3;
   if(q.y>.05)sky+=vec3(.74,.82,1.)*stars(q)*night;
  }
  float dist=length(q-sunlight);
  float diskEdge=1.-smoothstep(goldenDisc-.0016,goldenDisc+.0018,dist);
  vec3 sun=vec3(19.,11.,4.7)*diskEdge;
  sun+=vec3(2.4,1.42,.25)*exp(-max(0.,dist-goldenDisc)*18.);
  sun+=vec3(.54,.18,.04)*exp(-max(0.,dist-goldenDisc)*4.1);
  sky+=sun*day*day*(1.-storm*.98)*smoothstep(-.07,.01,q.y);
  if(altitude>.36){
   float climb=smoothstep(.36,.931,altitude);
   vec3 rose=mix(horizon,zenith,pow(smoothstep(-.067,.46,q.y),.56));
   float r=dist/max(.012,goldenDisc);
   vec3 glow=ember*(.124*exp(-1.82*dist)+.73*exp(-4.91*dist)+.61*exp(-15.*max(.0,dist-goldenDisc)));
   rose+=glow;
   // Long fine cirrus in the high air. Leave a window around the sun.
   float longitude=atan(q.z,q.x+1.e-7);
   float turns=longitude*.15915494309;
   float shear=sin(longitude);
   vec2 air=vec2(seconds*.00073,q.y*2.7+.004);
   vec3 stratus=cirrus(vec2(turns+shear*.0465,0.)+air*.457);
   vec2 windUV=air*1.77+stratus.g*.051;
   float fine=cirrus(windUV*3.6+vec2(turns*18.+.0008*seconds,.06)).r;
   float strand=cirrus(windUV*vec2(.58,1.58)+vec2(turns*3.-shear*.0155,0.)).r;
   float streak=.59*stratus.r+.29*strand+.12*fine;
   float cloudLight=smoothstep(.0,.26,q.y)*(1.-smoothstep(.61,1.,q.y));
   vec3 milk=horizon*.38+ember*(.254+.869*pow(disk,4.));
   milk*=mix(vec3(.72,.49,.59),vec3(1.,.98,.93),smoothstep(.23,.73,strand-.14*stratus.g));
   milk+=.13*skyLight*stratus.b;
   milk+=vec3(.73,.25,.07)*dawn*exp(-abs(streak-.514)*32.)*pow(disk,3.);
   rose=mix(rose,milk,smoothstep(.401,.706,streak)*cloudLight*.82);
   rose+=vec3(.49,.53,.85)*stars(q)*night*step(.17,q.y);
   // The upper face of the fruit is almost too bright to look at.
   // Redden the curved underside like the sun seen through warm air.
   vec2 chord=(q.zy-sunlight.zy)/goldenDisc;
   float high=satur(.5+.47*chord.y-.13*chord.x);
   float pole=atan(chord.x,chord.y);
   vec2 arc=vec2(cos(pole),sin(pole));
   vec2 moving=chord*2.7+vec2(.024,-.017)*seconds;
   float grain1=cloud(moving+.51*cloud(moving*3.1));
   float grain2=cloud(moving*17.64);
   float grain3=noise2(moving*81.);
   float pulp=(grain1-.5)*.51+(grain2-.5)*.24+(grain3-.5)*.114;
   float flesh=clamp(.17+.85*high+.46*(1.-r*r)+pulp*.27,.0,1.22);
   vec3 gold=mix(vec3(2.31,.201,.019),vec3(6.7,2.4,.315),smoothstep(.15,.83,flesh));
   gold+=vec3(5.3,3.8,1.32)*smoothstep(.78,1.23,flesh);
   gold*=1.+pulp*(.256+.753*r);
   float surge=cloud(arc*23.4+seconds*.047+grain1*.28);
   float coal=exp(-abs(r-.994)*109.);
   gold+=vec3(5.43,2.22,.61)*coal*(.73+.79*surge);
   float fruit=diskEdge*(1.-smoothstep(.15,.55,night));
   float glare=exp(-max(.0,r-1.)*(6.4+surge*11.))*(.36+.7*surge);
   rose+=vec3(1.96,.687,.12)*glare*dawn;
   rose=mix(rose,gold,fruit);
   float crossing=smoothstep(.52,.75,streak+.061*fine)*cloudLight;
   rose=mix(rose,vec3(1.39,.436,.136)+milk,crossing*fruit*.48);
   rose=ranges(rose,q,disk);
   sky=mix(sky,rose,climb);
  }
  gl_FragColor=vec4(max(vec3(.0005),sky),1.);
 }
`
const scales={
 grove:{sunlight:[.604,.263,-.752],noon:[3.28,2.13,.97],skyLight:[.303,.493,.736],earthLight:[.428,.245,.129],airColor:[.231,.392,.496],horizon:[1.46,1.22,.88],zenith:[.046,.278,.698],ember:[1.29,.738,.263],mist:.667,exposure:1.06},
 ford:{sunlight:[.831,.55,-.076],noon:[2.27,1.98,1.59],skyLight:[.33,.56,.81],earthLight:[.27,.28,.23],airColor:[.28,.55,.72],horizon:[1.31,1.39,1.25],zenith:[.036,.32,.78],ember:[1.09,.84,.59],mist:.53,exposure:1},
 flood:{sunlight:[.82,.38,.32],noon:[.68,.64,.65],skyLight:[.36,.52,.73],earthLight:[.18,.231,.267],airColor:[.235,.41,.53],horizon:[.7,.74,.72],zenith:[.082,.175,.28],ember:[.41,.295,.172],mist:1.3,exposure:1.05},
 orange:{sunlight:[.74,.34,.18],noon:[2.88,1.19,.47],skyLight:[.46,.38,.62],earthLight:[.47,.25,.13],airColor:[.52,.392,.47],horizon:[1.68,.813,.4],zenith:[.143,.224,.52],ember:[1.32,.56,.18],mist:.79,exposure:1.11},
 dark:{sunlight:[.38,.62,-.77],noon:[.34,.57,.97],skyLight:[.115,.162,.29],earthLight:[.048,.088,.14],airColor:[.064,.153,.284],horizon:[.19,.266,.395],zenith:[.009,.025,.089],ember:[.048,.099,.15],mist:.885,exposure:1.28},
 early:{sunlight:[.998,.08,.05],noon:[.57,.304,.37],skyLight:[.257,.206,.389],earthLight:[.28,.118,.123],airColor:[.414,.233,.317],horizon:[1.2,.51,.245],zenith:[.083,.113,.265],ember:[.96,.28,.084],mist:.68,exposure:1.24},
 fruit:{sunlight:[.998,.147,.083],noon:[3.52,1.46,.51],skyLight:[.291,.364,.595],earthLight:[.44,.191,.103],airColor:[.51,.263,.236],horizon:[.912,.313,.126],zenith:[.035,.112,.291],ember:[1.23,.462,.117],mist:.52,exposure:1.01}
}
const keys=Object.keys(scales.grove)
const axis=V()
export class Weather{
 constructor(film){
  this.film=film
  const u=this.u=film.light.u
  Object.assign(u,{ripple:uniform(Array.from({length:8},()=>new T.Vector4(0,0,0,-12))),vapour:uniform(vapour()),goldenDisc:uniform(.033),altitude:uniform(0),storm:uniform(0),tide:uniform(0)})
  const sky=new T.Mesh(new T.BoxGeometry(2,2,2),new T.ShaderMaterial({vertexShader:skyVert,fragmentShader:skyFrag,uniforms:u,side:T.BackSide,depthWrite:false,depthTest:true}))
  sky.name='Long morning';sky.frustumCulled=false;sky.renderOrder=90;film.scene.add(sky)
  this.sky=sky
 }
 update(j,dt=0){
  const u=this.u,p=j.hero,film=this.film
  const sea=ramp(45,76,p.x)
  const crown=ramp(101,128,p.y)
  const tint=(k,r)=>{
   if(r<=0)return
   const data=scales[k]
   for(const name of keys){
    if(name==='mist')u.mist.value=mix(u.mist.value,data.mist,r)
    else if(name==='exposure')film.post.exposure.value=mix(film.post.exposure.value,data.exposure,r)
    else u[name].value.lerp(axis.fromArray(data[name]),r)
   }
  }
  tint('grove',1);tint('ford',sea);tint('flood',j.storm)
  tint('orange',ramp(.14,.57,j.twilight));tint('dark',j.night)
  tint('early',crown);tint('fruit',j.dawn)
  u.sunlight.value.normalize()
  if(crown>.75){
   u.sunlight.value.y=mix(u.sunlight.value.y,-.086+.246*j.sunup,ramp(.75,1,crown))
   u.sunlight.value.normalize()
  }
  u.goldenDisc.value=mix(.034,.118,j.dawn)
  u.tide.value=-2.33+j.water*1.38
  u.weather.value=j.rain;u.storm.value=j.storm;u.night.value=j.night*(1-.59*crown)*(1-j.dawn)
  u.altitude.value=j.clouds
  // Integrate the gust over this step only. Multiplying the whole chapter
  // clock by a changing speed made leaves skip cycles late in the climb.
  const wind=.71+.28*sin(j.time*.81)+j.windCall*1.41+j.storm*1.35+j.clouds*.76
  const before=u.breeze.value
  u.breeze.value=damp(before,wind,wind>before?6:3.5,dt)
  u.windPhase.value+=dt*(before+u.breeze.value)*.5
  u.dawn.value=j.dawn
  if(j.mode==='leap'||j.mode==='end'){
   u.goldenDisc.value+=.097*ramp(.68,7.36,j.time-j.endAt)
  }
  if(j.flash>0){u.noon.value.addScalar(.84*j.flash);u.skyLight.value.addScalar(.46*j.flash)}
  film.post.bloom.value=.155-j.dawn*.029+.092*u.night.value
  film.post.shafts.value=1.-.53*j.dawn
 }
}
