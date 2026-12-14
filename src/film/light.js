import * as T from 'three'
import {hoofPad} from '../cast/hooves.js'
import {probeLight,darkRoom} from './radiance.js'
import {CharacterLight,characterLight} from './character-light.js'
import {V,mix,ramp,rand} from '../math.js'

export const uniform=value=>({value})
// The late spray pass writes transmittance in the HDR target's alpha.
// This keeps the depth-only shadow of the background rock behind the mist.
export const sprayLayer={transparent:true,depthWrite:false,blending:T.CustomBlending,
 blendSrc:T.SrcAlphaFactor,blendDst:T.OneMinusSrcAlphaFactor,
 blendSrcAlpha:T.ZeroFactor,blendDstAlpha:T.OneMinusSrcAlphaFactor}
export const depthStyle={minFilter:T.LinearFilter,magFilter:T.LinearFilter,type:T.HalfFloatType,depthBuffer:false}
function noiseMap(){
 const n=256,buf=new Uint8Array(n*n*4),rng=rand(432)
 for(let y=0;y<n;y++)for(let x=0;x<n;x++){
  const i=(y*n+x)*4
  buf[i]=rng(0,256);buf[i+1]=rng(0,256);buf[i+2]=rng(0,256);buf[i+3]=rng(0,256)
 }
 const t=new T.DataTexture(buf,n,n)
 t.wrapS=t.wrapT=T.RepeatWrapping;t.minFilter=T.LinearMipMapLinearFilter;t.magFilter=T.LinearFilter
 t.generateMipmaps=true;t.needsUpdate=true
 return t
}
export const common=`
 uniform vec3 butterfly;
 uniform vec3 veilLight;
 uniform vec4 fire[6];
 uniform int fireCount;
 uniform vec4 ripple[8];
 uniform vec3 sunlight, noon, skyLight, earthLight, airColor, horizon, zenith, ember, hero;
 uniform float clearBoom,inMirror,seconds, mist, night, weather, breeze, windPhase, dawn;
 uniform sampler2D grain;
 float sq(float x){return x*x;}
 float satur(float x){return clamp(x,0.,1.);}
 vec2 turnUV(vec2 p){return mat2(.8,.6,-.6,.8)*p;}
 vec3 field(vec2 p){return textureLod(grain,(p+.5)/256.,0.).rgb;}
 float noise2(vec2 uv){return field(uv).r;}
 float cloud(vec2 p){return dot(vec3(noise2(p),noise2(turnUV(p)*2.17),noise2(p*4.83)),vec3(.57,.31,.12));}
 float rnd(vec2 p){vec3 a=fract(vec3(p.xyx)*.1031);a+=dot(a,a.yzx+33.33);return fract((a.x+a.y)*a.z);}
 vec3 air(vec3 rgb,vec3 p){
  vec3 ray=p-cameraPosition;float d=length(ray);vec3 dir=ray/max(.001,d);
  float glare=max(0.,dot(dir,sunlight));
  float floorH=satur((cameraPosition.y-p.y)*.038+.28);
  float run=max(d-2.6,0.);
  run*=1.-.52*smoothstep(22.,105.,p.y)*smoothstep(70.,184.,run);
  float scatter=1.-exp(-mist*(.0047*run+.000121*run*run)*(.68+.55*floorH));
  vec3 airLight=mix(airColor,horizon,smoothstep(18.,148.,d)*.8);
  airLight+=ember*(.32*pow(glare,4.)+1.55*pow(glare,32.))*smoothstep(3.,48.,d);
  return mix(rgb,airLight,scatter);
 }
`
export const shadow=`
 uniform highp sampler2DShadow woods, foliageDepth, actorsMap;
 uniform mat4 woodView, castView;
 uniform vec2 softness;uniform float shadowPixel;
 float visibility(highp sampler2DShadow shadowMap,vec3 uv,float stepSize){
   float edge=max(abs(uv.x-.5),abs(uv.y-.5));
   if(edge>.497||uv.z<=0.||uv.z>=1.)return 1.;
   vec3 u=vec3(.32*stepSize,.83*stepSize,0.);
   float sum=texture(shadowMap,uv+u.xyz)+texture(shadowMap,uv+vec3(-u.y,u.x,0.))+
             texture(shadowMap,uv-u.xyz)+texture(shadowMap,uv+vec3(u.y,-u.x,0.));
   return mix(sum*.25,1.,smoothstep(.428,.495,edge));
 }
 uniform vec4 feet[10],bodyShade[5],pads[6];
 float contact(vec3 p){
  float occlusion=0.;
  for(int i=0;i<5;i++){
   vec3 d=p-bodyShade[i].xyz;
   float range=bodyShade[i].w;
   float r=dot(d.xz,d.xz);
   if(r<1.6&&range>.0){
    float slope=1.-smoothstep(.0,.57,abs(d.y)*.87);
    occlusion+=.66*exp(-r*7.7/(range*range))*slope;
   }
  }
  for(int i=0;i<10;i++){
   vec3 delta=p-feet[i].xyz;
   float r=dot(delta.xz,delta.xz);
   occlusion+=feet[i].w*max(0.,1.-r*52.)*(1.-smoothstep(.035,.18,abs(delta.y)));
  }
  // Near the player, shade beneath each heel, toe pad and palm in
  // world space. This remains on the receiver when its normal turns
  // from flat ground to the side of a trunk.
  if(dot(p-hero,p-hero)<2.82){
   for(int i=0;i<6;i++){
    vec3 delta=p-pads[i].xyz;
    float q=max(0.,1.-dot(delta,delta)*pads[i].w);
    occlusion+=q*q*.92;
   }
  }
  return 1.-.75*(1.-exp(-1.42*occlusion));
 }
 vec2 inLight(vec3 p,vec3 N){
  vec3 wuv=(woodView*vec4(p+N*.016,1.)).xyz*.5+.5;
  // A receiver tangent almost parallel to the light crosses an entire
  // filter footprint. Offset it by the footprint in metres. A fixed depth
  // bias alone leaves diagonal bands on curved cheeks and shoulders.
  float tilt=1.-min(1.,abs(dot(N,sunlight)));
  float bias=shadowPixel*(.56+1.91*sqrt(tilt));
  vec3 cuv=(castView*vec4(p+N*bias,1.)).xyz*.5+.5;
  wuv.z-=.00028;cuv.z-=.00006+shadowPixel*.014;
  float tree=visibility(woods,wuv,softness.x);
  float veil=visibility(foliageDepth,wuv,softness.x*1.35);
  return vec2(tree*(.043+.957*veil),visibility(actorsMap,cuv,softness.y));
 }
`
// A covered sample can be on a triangle even when the pixel centre is
// outside. On slivers of grass or hair this extrapolates UVs, pigments
// and normals far beyond their range, poisoning the HDR lens samples.
// Interpolate at a covered location for the entire surface instead.
export const surfaceVaryings=`
 centroid varying vec3 vP,vN,vC,vLocal;
 centroid varying vec3 vLine;
 centroid varying vec4 vA;
 centroid varying vec2 vUv;
`
export const vert=`
 #include <common>
 #include <skinning_pars_vertex>
 attribute vec4 accent;
 ${surfaceVaryings}
`+common+`
 void main(){
  vec3 p=position,nn=normal; vUv=uv; vC=color.rgb; vA=accent;vLocal=p;
  #include <skinbase_vertex>
  #ifdef USE_SKINNING
   mat4 skin=bindMatrixInverse*(skinWeight.x*boneMatX+skinWeight.y*boneMatY+skinWeight.z*boneMatZ+skinWeight.w*boneMatW)*bindMatrix;
   p=(skin*vec4(p,1.)).xyz;nn=mat3(skin)*nn;
  #endif
  #ifdef USE_INSTANCING
   p=(instanceMatrix*vec4(p,1.)).xyz;nn=mat3(instanceMatrix)*nn;
   #ifdef USE_INSTANCING_COLOR
    vC*=instanceColor;
   #endif
  #endif
  vP=(modelMatrix*vec4(p,1.)).xyz;
  vN=normalize(mat3(modelMatrix)*nn);
  vLine=mat3(modelMatrix)*vec3(vA.y,vA.w,abs(vA.x)-1.0);
  // MOTION
  gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);
 }
`
const frag=common+shadow+probeLight+characterLight+`
 ${surfaceVaryings}
 // UNIFORMS
 vec3 perturb(vec3 surfNormal,vec3 pos,vec2 coord,vec3 mapN){
  vec3 ex=dFdx(pos),ey=dFdy(pos);
  vec2 du=dFdx(coord),dv=dFdy(coord);
  vec3 a=cross(ey,surfNormal),b=cross(surfNormal,ex);
  vec3 t=a*du.x+b*dv.x,bt=a*du.y+b*dv.y;
  float s=inversesqrt(max(1.e-16,max(dot(t,t),dot(bt,bt))));
  return normalize(surfNormal*mapN.z+(t*mapN.x+bt*mapN.y)*s);
 }
 vec3 fabric(vec3 albedo,vec2 uv){
  vec2 q=uv*vec2(144.,98.);
  vec2 f=.5+.5*sin(q*6.283);
  float fiber=noise2(q*vec2(.8,.06))-.5;
  float presence=1.-smoothstep(.18,.7,max(fwidth(q.x),fwidth(q.y)));
  return albedo*(1.+presence*(fiber*.22+.20*(f.x*f.y-.25)));
 }
 void main(){
  vec3 N=normalize(vN)*(gl_FrontFacing?1.:-1.);
  vec3 V=normalize(cameraPosition-vP);
  float d=distance(cameraPosition,vP);
  vec2 uv=vUv;vec3 p=vP;
  vec3 base=vC;
  float ao=1.,wrap=.09,gloss=.055,shine=28.,velvet=.04,metal=0.,translucency=0.;
  float actor=0.,skin=0.,castBias=0.;
  vec3 glow=vec3(0.);
  float clearance=1.;
  // SURFACE
  float NL=dot(N,sunlight);
  float NV=max(0.,dot(N,V));
  float rim=1.-NV;
  vec3 H=normalize(V+sunlight);
  float NH=max(0.,dot(N,H));
  vec2 sunVis=inLight(p,N);
  float canopy=sunVis.x;
  float shadows=mix(canopy,1.,castBias*(1.-gi*.64))*sunVis.y;
  float lit=satur((NL+wrap)/(1.+wrap));
  vec3 indirect=mix(earthLight,skyLight,.53+.47*N.y);
  vec3 direct=noon*lit*shadows;
  vec3 reflected=mix(earthLight,skyLight,.5+.5*reflect(-V,N).y);
  vec3 bounce=vec3(1.,.51,.22)*max(0.,dot(N,normalize(vec3(-sunlight.x,-.74,-sunlight.z))))*.18*(1.-night);
  float fres=pow(rim,3.);
  vec3 spec=vec3(gloss)*noon*(pow(NH,shine)*(.26+.74*lit))*shadows;
  spec+=reflected*gloss*(.45*fres+.025);
  indirect*=.78+.22*canopy;
  indirect*=mix(vec3(.82,.94,1.08),vec3(1.),canopy);
  vec3 localLight=irradiance(p,N,d,actor,indirect,bounce);
  if(actor>0.){
   vec3 screenLeft=vec3(viewMatrix[0][0],viewMatrix[1][0],viewMatrix[2][0]);
   vec3 light=normalize(V*.33+vec3(0,.55,0)-screenLeft*.93);
   float lift=max(0.,dot(light,N)*.71+.29);
   vec3 fill=mix(vec3(1.,.746,.54),vec3(.44,.67,1.),night);
   vec3 bounceL=normalize(vec3(.01,.19,.01)-V*.63+screenLeft*1.);
   float edgeLight=pow(max(0.,dot(bounceL,N)),2.);
   vec3 blue=mix(vec3(.24,.62,1.04),vec3(.59,.68,1.53),night);
   #ifdef CAST_LIGHT
    float moon=night;
    vec3 moonEdge=vec3(.125,.287,.59);
    blue*=1.-.39*night;
    fill*=mix(vec3(1.),vec3(.968,.844,.72),night);
   #else
    float moon=0.;
    vec3 moonEdge=vec3(.22,.53,1.3);
   #endif
   float exposure=mix(1.,.544+.345*localLight.g+.147*localLight.b,gi);
   vec3 edgeTone=mix(blue,skyLight*.87+.3*blue,gi);
   vec3 studio=fill*(.071+lift*lift*.71)+skyLight*vec3(.16,.15,.23)+edgeTone*edgeLight*.67;
   indirect=mix(indirect,indirect*(.45+.256*gi)+studio*exposure,actor);
   bounce*=1.+.48*actor*gi;
   if(skin>.5){
    // Soft wrap under the cheekbones, with a cool skylight against the
    // warm key. The warmer transmitted colour peaks near the terminator.
    float redVis=shadows;
    #ifdef CAST_SKIN
     if(d<9.){
      vec2 spread=acrossSkin(p,N);
      float fillVis=mix(spread.x,1.,castBias*(1.-gi*.64))*spread.y;
      float amount=.746*(1.-smoothstep(4.5,9.,d));
      vec3 reach=mix(vec3(shadows),vec3(fillVis),amount*vec3(.739,.509,.369));
      vec3 radius=wrap+amount*vec3(.119,.031,.011);
      vec3 lobe=clamp((NL+radius)/(1.+radius),0.,1.);
      direct=noon*reach*lobe;
      redVis=reach.r;
     }
    #endif
    float softEdge=exp(-sq((NL+.038)*3.1))*(.11+.89*redVis);
    vec3 silk=vec3(.161,.041,.018)*softEdge;
    // Compress very hot skin highlights before applying the film curve.
    // The ear and cheek still pick up the low, warm solar colour.
    direct=direct*vec3(.816,.753,.748)/(1.+.267*direct.r)+noon*silk;
    indirect*=1.-.22*smoothstep(.57,2.1,direct.r);
    float turnLight=pow(satur(dot(N,normalize(V*.27+screenLeft*.76+vec3(0.,.16,0.)))),3.);
    indirect+=vec3(.033,.13,.236)*turnLight*(1.-.49*weather)*(.61+.39*localLight.g)*(1.-.69*moon);
   }
   // With a low sun directly over the viewer's shoulder the key can
   // fill in all the shape at once. Flag one side of the close light
   // and keep the cool reflection from the valley on the turned side.
   float close=(1.-smoothstep(1.35,4.72,d))*gi*actor;
   float axial=close*smoothstep(.22,.91,dot(V,sunlight))*(1.-dawn);
   float graze=smoothstep(-.17,.77,dot(N,normalize(-screenLeft+.28*V+vec3(0.,.26,0.))));
   float stop=1.-.647*axial*(1.-graze);
   direct*=stop*(1.-.21*axial);
   indirect*=1.-close*skin*(.126+.285*(1.-graze))*(1.-.57*night);
   indirect+=vec3(.011,.096,.179)*(1.-graze)*close*skin*(1.-.74*moon);
   bounce*=stop*(1.-.26*close*skin);
   spec*=stop*(1.-.47*axial);
   // Golden hour. Filter the near-axial solar light through the haze.
   // Preserve the turn of a cheek using the sky on the far side.
   if(dawn>.001){
    float angle=satur(dot(V,sunlight));
    float glowSide=satur(dot(N,normalize(-screenLeft*.75+V*.43+vec3(0.,.39,0.))));
    float shade=angle*(1.-glowSide);
    direct*=mix(vec3(1.),vec3(.77,.834,1.0)*(.36+.72*glowSide),dawn*angle);
    indirect*=mix(vec3(1.),vec3(.77,.82,1.)*(1.-.25*shade),dawn);
    indirect+=vec3(.081,.182,.33)*shade*shade*dawn;
    bounce*=1.-.43*dawn;
    spec*=1.-dawn*angle*.36;
   }
   // As the cotton breaks, the screen is a warm area light behind him.
   // The weaker amber bounce on the ground survives through the bow.
   if(veilLight.x+veilLight.y>.001){
    vec3 silk=normalize(vec3(.18,.67,.95));
    float high=satur(.24+dot(N,silk)*.76);
    float under=satur(-.61*N.y+.391);
    vec3 honey=vec3(1.,.51,.132);
    float lifted=veilLight.x*high;
    float low=veilLight.y*under;
    indirect+=vec3(.118,.074,.046)*veilLight.x+honey*(.66*lifted+.492*low);
    glow+=honey*(.866*lifted+.141*low)*(.043+1.314*rim*rim);
    spec+=vec3(1.,.687,.264)*gloss*veilLight.x*pow(satur(dot(N,normalize(silk+V))),max(14.,.52*shine));
   }
   vec3 wingSpot=butterfly-p;
   float nearby=dot(wingSpot,wingSpot);
   if(nearby<.23){
    float point=max(.0,dot(N,normalize(wingSpot))+.45);
    indirect+=vec3(.394,.13,.026)*point*exp(-nearby*34.);
   }
   float softSpec=pow(satur(dot(N,normalize(light+V))),shine*.85);
   spec+=gloss*fill*softSpec*.76*actor;
   glow+=actor*base*skin*(vec3(.116,.032,.024)*(1.-lit)+.057*fill*rim);
   glow+=actor*blue*edgeLight*(.022+pow(rim,2.1)*.14);
   glow+=actor*skin*vec3(1.02,.216,.072)*pow(rim,2.9)*(1.-NL)*.087;
   glow+=actor*mix(vec3(1.05,.48,.12),moonEdge,night)*pow(rim,3.8)*satur(dot(N,normalize(vec3(sunlight.x,.62,sunlight.z)))+.1)*(.21+shadows*.50);
  }
  if(metal>0.){
   vec3 R=reflect(-V,N);
   float h=R.y*.5+.5;
   // A polished edge picks up the sky, the darker tree canopy
   // and the local ground colour. Avoid a painted horizontal stripe
   // across curved brass when the view changes elevation.
   vec3 ray=p+R*7.;
   float crown=field(ray.xz*.482+ray.y*.394).y;
   float gap=smoothstep(.183,.709,crown+.31*R.y-.063);
   float pool=smoothstep(.277,.792,h+.296*(crown-.43));
   vec3 earth=mix(earthLight,localLight,.378);
   vec3 env=.049+mix(earth*.558,reflected*(1.54+.625*gap),pool);
   env+=mix(vec3(1.586,1.224,.827),vec3(.39,.68,.92),night)*gap*
    pow(1.-abs(h-.59)*1.31,2.)*(.46+.47*canopy);
   env+=vec3(1.31,.84,.475)*pow(satur(dot(R,normalize(vec3(.44,.38,-.74)))),12.);
   // REFLECT
   spec=mix(spec,base*(env+pow(NH,79.)*noon*shadows*2.+3.5*pow(max(0.,dot(R,normalize(vec3(-.6,.71,.12)))),36.)),metal);
  }
  // A wick is a small area source. Bound its inverse-square falloff
  // near the cotton and allow a broad reflection in polished surfaces.
  if(fireCount>0&&d<24.){
   for(int i=0;i<6;i++){
    if(i>=fireCount)break;
    vec3 dp=fire[i].xyz-p;
    float r2=dot(dp,dp);
    if(r2>4.8)continue;
    float radius=sqrt(max(1.e-6,r2));
    vec3 L=dp/radius;
    float wrapF=.069+.19*skin;
    float df=satur((dot(L,N)+wrapF)/(1.+wrapF));
    float flow=fire[i].w*(.062+.119*night)*(1.-smoothstep(1.0,4.8,r2))/(r2+.027);
    vec3 candle=vec3(1.0,.366,.085)*flow;
    float flicker=pow(satur(dot(N,normalize(V+L))),min(95.,shine));
    spec+=candle*flicker*(.026+.56*gloss+.41*metal);
    indirect+=candle*(.122+.944*df);
   }
  }
  vec3 scattering=noon*shadows*translucency*(.08+.92*pow(max(0.,dot(-V,sunlight)),3.))*max(0.,-NL+.24);
  // Geometry using the third channel for veins, bark axes or wind
  // has its own shading. Only apply baked creases on designated meshes.
  float cavity=/*OCCLUSION*/0.;
  ao*=1.-.86*cavity;
  vec3 rgb=base*((indirect+bounce)*ao+direct*(1.-.44*cavity)+scattering)*(1.-metal*.65)+spec*ao+glow*(1.-.71*cavity);
  rgb+=velvet*rim*rim*(.17+.8*shadows)*mix(skyLight,noon,.34)*sqrt(max(vec3(.001),base));
  // FINISH
  #ifdef CAST_WARP
   vec3 warpDir=dFdx(p)*dFdy(uv.x)-dFdy(p)*dFdx(uv.x);
   float threadLength=length(warpDir);
   warpDir/=max(.000000001,threadLength);
   rgb+=.733*ao*silkReflection(base,p,N,V,warpDir,metal)*smoothstep(.0,.000000003,threadLength);
  #endif
  #ifdef CAST_LIGHT
   rgb=returnedLight(rgb,base,p,N,V,skin,metal,d,localLight);
  #endif
  // CONTACT
  gl_FragColor=vec4(air(rgb,p),1.);
  // OUTPUT
  if(clearance<1.)gl_FragColor.a=-3.;
 }
`
function map(size,span,dist){
 const depth=new T.DepthTexture(size,size,T.UnsignedIntType)
 depth.minFilter=depth.magFilter=T.LinearFilter
 depth.compareFunction=T.LessEqualCompare
 const target=new T.WebGLRenderTarget(size,size,{depthTexture:depth,minFilter:T.NearestFilter,magFilter:T.NearestFilter,format:T.RedFormat})
 const view=new T.OrthographicCamera(-span,span,span,-span,.01,dist*2)
 return {target,view,span,dist,size,at:V(1e4),matrix:new T.Matrix4(),dir:V()}
}
export const WOODS=1,CAST=2
export function casts(m,layer=WOODS){m.layers.enable(layer);return m}
export class Light {
 constructor(){
  this.characters=new CharacterLight()
  this.unusedColour=null
  const woods=this.woods=map(2048,20,58),cast=this.cast=map(1024,3.4,8)
  this.sprays=map(1024,woods.span,woods.dist)
  const data={
   fire:Array.from({length:6},()=>new T.Vector4()),fireCount:0,
   ...darkRoom(),foliageDepth:this.sprays.target.depthTexture,
   seconds:0,hero:V(),butterfly:V(1e4,0,0),veilLight:V(),sunlight:V(-.56,.68,-.46).normalize(),noon:V(2.27,1.7,.96),
   skyLight:V(.39,.54,.67),earthLight:V(.41,.235,.12),airColor:V(.34,.56,.58),
   horizon:V(1.4,1.06,.61),zenith:V(.07,.37,.69),ember:V(1.25,.84,.39),mist:.83,
   wetCloth:new T.Vector4(0,-100,0,0),inMirror:0,clearBoom:1,weather:0,night:0,breeze:1,windPhase:0,dawn:0,grain:noiseMap(),
   pads:Array.from({length:6},()=>new T.Vector4(10000,0,0,1)),
   feet:Array.from({length:10},()=>new T.Vector4(0,0,0,0)),bodyShade:Array.from({length:5},()=>new T.Vector4(0,0,0,0)),
   shadowPixel:2*cast.span/cast.size,woods:woods.target.depthTexture,actorsMap:cast.target.depthTexture,woodView:woods.matrix,castView:cast.matrix,softness:new T.Vector2(1.3/woods.size,1.08/cast.size)
  }
  this.data=data
  this.u=Object.fromEntries(Object.entries(data).map(([k,v])=>[k,uniform(v)]))
  this.depth=new T.MeshDepthMaterial({side:T.DoubleSide,colorWrite:false})
  this.depth.onBeforeRender=()=>{}
  this.mats=new Map()
 }
 updateCast(cast,camera){this.characters.update(this.u,cast,camera)}
 mat(name,{motion='',surface='',reflection='',finish='',output='',vertexDeclarations='',declarations='',values={},double=false,cavity=true,character=false,options={}}={}){
  if(name&&this.mats.has(name))return this.mats.get(name)
  const receives=['stone','earth','bark','sapling','root','bamboo','paint','kolam','grassNear','garden','clay','lattice','cotton','bindings','mossBed'].includes(name)
  const foliage=name==='newLeaf'||name==='canopy'||name==='leafTips'
  const twig=['sprigs','orchardLeaves','figSpray','figRoot'].includes(name)
  const solid=['stone','basalt','bark','root','sapling','bindings','mossBed'].includes(name)
  // Cull foreground growth that would obscure the child. Limit the
  // cutaway on rock and timber to the actual volume of the camera boom.
  const sight=foliage||solid||twig?`
   if(clearBoom>.5&&inMirror<.5&&d<6.2) {
    vec3 reach=hero+vec3(0.,.79,0.)-cameraPosition;
    float arm2=max(dot(reach,reach),.001);
    float along=dot(reach,p-cameraPosition)/arm2;
    vec3 drift=p-cameraPosition-reach*clamp(along,0.,1.02);
    ${foliage?`
     float radius=1.97-.74*smoothstep(.35,1.34,along);
     if(d<1.52||(along<1.31&&dot(drift,drift)<radius*radius))discard;
    `:twig?`
     // Keep the fruit and the sprig in view during a reach. Clear
     // individual foreground leaves only if the lens overtakes them.
     float eye=smoothstep(.54,.96,d);
     float view=smoothstep(.54,1.,length(drift));
     clearance=min(eye,max(smoothstep(.58,.786,along),view));
    `:`
     float rad=.471-.178*clamp(along,0.,1.);
     // Leave the contact surface beside the hand intact, even on a
     // tangential camera orbit. Keep only the optical path clear.
     float guard=smoothstep(.36,1.71,arm2);
     float eye=mix(smoothstep(.153,.25,d),smoothstep(.597,1.19,d),guard);
     float view=smoothstep(rad-.038,rad+.129+.194*(1.-smoothstep(.81,2.1,d)),length(drift));
     clearance=min(eye,max(smoothstep(.811,.946,along),view));
     // Looking into a cut-away stem reveals its inside wall before
     // the outside edge if the far side is treated independently.
     if(!gl_FrontFacing&&d<1.17&&along<.777&&clearance<1.)discard;
    `}
    if(clearance<1.){
     float threshold=fract(52.982*fract(dot(vec2(.06711056,.00583715),gl_FragCoord.xy)));
     if(clearance<=threshold)discard;
    }
   }
  `:''
  const defines=name==='earth'?{EARTH_RECEIVER:1}:{}
  if(character){
   defines.CAST_LIGHT=1
   if(character==='skin')defines.CAST_SKIN=1
   if(character==='silk'||character==='sleeve')defines.CAST_SILK=1
   if(character==='silk')defines.CAST_WARP=1
   if(character==='coat')defines.CAST_COAT=1
   if(character==='cane')defines.CAST_CANE=1
  }
  const m=new T.ShaderMaterial({
   name:name||'Character detail',defines,uniforms:{...this.u,...(character?this.characters.uniforms:{}),...Object.fromEntries(Object.entries(values).map(([k,v])=>[k,uniform(v)]))},
   vertexColors:true,side:double?T.DoubleSide:T.FrontSide,
   vertexShader:vertexDeclarations+'\n'+vert.replace('// MOTION',motion),
   fragmentShader:frag.replace('/*OCCLUSION*/0.',cavity?'satur(vA.z)':'0.').replace('// UNIFORMS',declarations).replace('// SURFACE',sight+surface).replace('// REFLECT',reflection).replace('// FINISH',finish).replace('// OUTPUT',output).replace('// CONTACT',receives?'if(d<15.)rgb*=contact(p);':''),...options
  })
  m.defaultAttributeValues={...m.defaultAttributeValues,accent:[0,0,0,0]}
  if(name)this.mats.set(name,m)
  return m
 }
 contacts(actors,animals=[]){
  const blocks=this.u.bodyShade.value,feet=this.u.feet.value
  let k=0,foot=0
  const hero=actors[0],anchor=hero.root.position,pads=this.u.pads.value
  if(hero.root.visible&&hero.b&&hero.role==='bal'){
   let n=0
   for(const s of [-1,1]){
    const key=s>0?'L':'R'
    const hand=hero.local('hand'+key,V(s*.023,-.027,.058))
    const heel=hero.local('foot'+key,V(0,-.038,-.014))
    const toes=hero.local('toe'+key,V(0,-.009,.019))
    pads[n++].set(hand.x,hand.y,hand.z,131)
    pads[n++].set(heel.x,heel.y,heel.z,142)
    pads[n++].set(toes.x,toes.y,toes.z,196)
   }
  }else for(const v of pads)v.set(10000,0,0,1)
  for(const a of actors){
   if(!a?.root.visible||k>=blocks.length)continue
   const pos=a.root.position,weight=a.height/1.26
   if(pos.distanceToSquared(anchor)>17**2)continue
   blocks[k].set(pos.x,pos.y,pos.z,weight)
   if(foot+2<=feet.length)for(const s of ['L','R']){
    const pt=a.local('toe'+s)
    feet[foot++].set(pt.x,pt.y,pt.z,a===hero?.285:.7)
   }
   k++
  }
  // Diffuse contact survives soft overcast light. Follow the actual hooves
  // as the fawn curls up and the doe turns or lowers her head.
  const at=V()
  for(const a of animals){
   if(!a.root.visible||k>=blocks.length)continue
   const pos=a.root.position
   if(pos.distanceToSquared(anchor)>15**2)continue
   const young=a.kind==='fawn'
   if(young&&a.held>.95)continue
   if(a.plumes){
    a.rig.Trunk.getWorldPosition(at)
    blocks[k++].set(at.x,at.y-.45*a.size,at.z,.792)
    if(foot+2>feet.length)continue
    for(const bone of [a.rig.Foot_L,a.rig.Foot_R]){
     bone.localToWorld(at.set(0,-.038,-.022))
     feet[foot++].set(at.x,at.y,at.z,.387)
    }
    continue
   }
   blocks[k++].set(pos.x,pos.y,pos.z,young?.71:1.13)
   if(foot+4>feet.length)continue
   for(const name of ['Backleg_L_Hoof','Backleg_R_Hoof','Frontleg_L_Hoof','Frontleg_R_Hoof']){
    const bone=a.rig[name]
    if(!bone)continue
    bone.localToWorld(hoofPad(a,name,at))
    feet[foot++].set(at.x,at.y,at.z,young?.45*(1.-a.held):.517)
   }
  }
  for(let i=k;i<blocks.length;i++)blocks[i].w=0
  for(let i=foot;i<feet.length;i++)feet[i].w=0
 }
 shadow(renderer,scene,camera,player,force=false,stands){
  const sun=this.u.sunlight.value
  const keep=scene.overrideMaterial,background=scene.background
  // The sun sees a different stand from the eye. Keep every tree that
  // can cast into this shadow map, including those behind the camera.
  const drawMap=(layer,view,target)=>{
   renderer.setRenderTarget(target)
   const batch=stands&&layer!==CAST
   if(batch)stands.prepare(view,this,layer)
   try{
    renderer.render(scene,view)
    // Only the depth texture is sampled, including on cached frames.
    const ctx=renderer.getContext()
    this.unusedColour??=[ctx.COLOR_ATTACHMENT0]
    ctx.invalidateFramebuffer(ctx.DRAW_FRAMEBUFFER,this.unusedColour)
   }finally{if(batch)stands.restore()}
  }
  scene.overrideMaterial=this.depth;scene.background=null
  for(const [a,layer] of [[this.woods,WOODS],[this.cast,CAST]]){
   const target=player.clone();target.y+=.86
   if(layer===WOODS){
    const toward=camera.getWorldDirection(V());toward.y*=.4
    target.addScaledVector(toward,4)
    if(!force&&a.at.distanceToSquared(target)<14&&a.dir.dot(sun)>.999943)continue
    // Freeze both projections to integral leaf texels as the cache
    // moves. Recentring must not move shadows on a stationary wall.
    const spacing=a.span*2/this.sprays.size
    const right=V(sun.z,0,-sun.x).normalize()
    const up=V().crossVectors(sun,right).normalize()
    for(const axis of [right,up]){
     const d=axis.dot(target)
     target.addScaledVector(axis,Math.round(d/spacing)*spacing-d)
    }
   }
   if(layer===CAST){
    const dist=camera.position.distanceTo(target)
    const emphasis=ramp(3.43,1.31,dist)
    const zoom=mix(1,2.52,emphasis)
    this.u.shadowPixel.value=2*a.span/(zoom*a.size)
    if(Math.abs(a.view.zoom-zoom)>.001){
     a.view.zoom=zoom;a.view.updateProjectionMatrix()
    }
   }
   a.dir.copy(sun);a.at.copy(target)
   a.view.layers.set(layer)
   a.view.position.copy(target).addScaledVector(sun,a.dist)
   a.view.lookAt(target);a.view.updateMatrixWorld()
   a.matrix.multiplyMatrices(a.view.projectionMatrix,a.view.matrixWorldInverse)
   drawMap(layer,a.view,a.target)
  }
  // The solid valley is cached. Only the flexible layers need another
  // alpha-tested pass, with exactly the same motion as the beauty pass.
  const sprays=this.sprays,view=this.woods.view
  if(this.leaves){
   view.layers.set(3);scene.overrideMaterial=this.leaves
   drawMap(3,view,sprays.target)
  }else if(!sprays.empty){
   renderer.setRenderTarget(sprays.target)
   renderer.clear();sprays.empty=true
  }
  scene.overrideMaterial=keep;scene.background=background
 }
}
