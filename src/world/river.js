import * as T from 'three'
import {PI,sin,cos,max,sqrt,hypot,abs,rand,mix,clamp} from '../math.js'
import {common,shadow,sprayLayer,depthStyle,uniform} from '../film/light.js'
import {W,H} from '../play/current.js'
import {hydrology,swell} from './waves.js'
import {Reflection,reflection} from './mirror.js'

const through=`
 varying vec2 uv0;
 void main(){uv0=position.xy*.5+.5;gl_Position=vec4(position.xy,0.,1.);}
`
const liquid=common+shadow+reflection+hydrology+`
 varying vec2 uv0;
 uniform sampler2D opaque,solid;
 uniform int capCount;
 uniform vec4 capWave[4];
 uniform mat4 worldFromCamera,screenFromWorld;
 uniform vec2 clip,proj;
 uniform vec3 eye;
 float linearZ(float z){return clip.x*clip.y/(clip.y-z*(clip.y-clip.x));}
 float readZ(vec2 uv){return linearZ(texture2D(solid,uv).r);}
 vec3 pearl(vec3 rgb,vec3 p){
  vec3 ray=p-eye;float d=length(ray);
  float glare=max(0.,dot(ray/max(.001,d),sunlight));
  float k=1.-exp(-mist*(.0047*d+.000121*d*d));
  return mix(rgb,mix(airColor,horizon,smoothstep(18.,148.,d)*.8)+ember*.6*pow(glare,4.),k);
 }
 // Capillary waves form in fixed cells, then fade before reaching the
 // edge of a cell. Two offset grids keep each drop independent. A second,
 // weaker ring spreads behind the breaking crown.
 vec3 drop(vec2 q,float t,float pixel){
  vec2 cell=floor(q);
  vec3 seed=field(cell+vec2(71.,36.));
  float age=fract(t*(.741+.364*seed.b)+seed.r*2.37);
  vec2 v=fract(q)-(.5+.261*(seed.rg-.5));
  float r=max(.001,length(v));
  float travel=sqrt(.03+age)*.483-.082;
  float width=.021+min(.047,pixel*.57);
  float leading=exp(-sq((r-travel)/width));
  float inner=exp(-sq((r-travel+.026)/(width+.004)));
  float next=exp(-sq((r-travel+.079)/(width*1.24)));
  float splash=exp(-sq(r*13.9))*max(0.,1.-age*14.);
  float a=(1.-smoothstep(.064,.682,age))*(1.-smoothstep(.273,.352,r));
  return a*vec3(v/r*(leading-inner+.41*next),splash+.052*leading+.027*next);
 }
 vec3 rainRings(vec2 q,float d,float coverage){
  if(weather<.024||d>24.)return vec3(0.);
  vec3 a=drop(q*2.37,seconds,coverage*2.37);
  vec3 b=drop(turnUV(q)*2.71+vec2(13.71,21.5),seconds+.34,coverage*2.71);
  return (a+b)*weather*(1.-smoothstep(8.,24.,d))*(1.-smoothstep(.021,.071,coverage));
 }
 vec3 trace(vec3 p,vec3 dir,vec3 background,float travel){
  // A short screen-space reflection ray. Screen edges, grazing hits, and
  // disocclusion all fall back smoothly to directional skylight.
  float last=.12;
  float stride=.083+travel*.016;
  for(int i=0;i<14;i++){
   float next=last+stride;
   vec3 world=p+dir*next;
   vec4 clipPos=screenFromWorld*vec4(world,1.);
   vec2 uv=(clipPos.xy/clipPos.w)*.5+.5;
   vec2 e=min(uv,1.-uv);
   if(min(e.x,e.y)<.001||clipPos.w<.04)break;
   float ray=clipPos.w;
   float depth=readZ(uv);
   if(ray>depth-.005&&world.y>p.y+.04){
    float w=(1.-smoothstep(.0,.28+stride*2.7,ray-depth))*smoothstep(.0,.097,min(e.x,e.y));
    return mix(background,texture2D(opaque,uv).rgb,w*.87);
   }
   stride*=1.33;last=next;
  }
  return background;
 }
 // The half-float scene holds a wetness mask above opaque alpha.
 // Resolve it here, once the actor and the reflected bank have both
 // been drawn, with no extra render target or pass.
 vec3 onStone(vec3 rgb,vec3 p,vec3 incoming,float weight){
  vec3 ray=normalize(incoming);
  float d=distance(eye,p);
  vec2 ground=p.xz;
  float pixel=min(.19,d*.00109/max(.036,-ray.y));
  vec3 drops=rainRings(ground,d,pixel);
  // A short capillary wave follows the wet sole across the film.
  // Read only the wet pixels and keep the signal on this level.
  for(int i=0;i<4;i++){
   if(i>=capCount)break;
   vec3 delta=p-capWave[i].xyz;
   float t=capWave[i].w,r=length(delta.xz);
   if(abs(delta.y)>.062||r>.421)continue;
   float crest=(r-(.035+t*(1.027-.731*t)))*84.;
   float amp=(1.-smoothstep(.043,.483,t))*smoothstep(.0,.028,t)*(1.-smoothstep(.005,.024,pixel));
   amp*=exp(-.248*crest*crest);
   drops.xy+=delta.xz/max(.015,r)*(.56*amp*sin(crest));
   drops.z+=amp*.66;
  }
  vec2 grit=(field(ground*vec2(8.7,13.2)).rg-.5)*.084;
  vec3 N=normalize(vec3(grit.x,1.,grit.y)+drops.xzy*.125);
  vec3 R=normalize(reflect(ray,N));
  vec3 backing=mix(horizon,zenith,smoothstep(.03,.772,R.y));
  backing*=mix(vec3(.39,.54,.51),vec3(.812),smoothstep(.0,.73,R.y));
  // A reflection at the river height displaces the bank when the
  // rock is raised. Reproject from this precise point and sample the
  // oblique depth buffer twice to correct the change in parallax.
  if(mirrorMix>.002){
   vec4 O=waterView*vec4(p,1.);
   vec4 D=waterView*vec4(R,0.);
   if(D.w>.01&&O.w>.07){
    vec2 inf=D.xy/D.w*.5+.5,root=O.xy/O.w*.5+.5;
    float z=mirrorZ(clamp(inf,.001,.999));
    vec2 st=mix(inf,root,satur(O.w/max(.01,z)));
    float depth=mirrorZ(clamp(st,.001,.999));
    st=mix(inf,root,satur(O.w/max(.01,depth)));
    vec2 edgeUV=min(st,1.-st);
    float mask=smoothstep(.002,.059,min(edgeUV.x,edgeUV.y))*smoothstep(.028,.56,depth-O.w);
    vec3 other=texture2D(lookingGlass,st).rgb;
    backing=mix(backing,other,mirrorMix*mask);
   }
  }
  // The rock can hide the child from the lower mirror. Trace the near
  // part from the actual height of the pool before falling back to it.
  vec3 image=trace(p+N*.021,R,backing,d*.46);
  float grazing=pow(1.-satur(-dot(ray,N)),4.);
  float coat=(.087+.52*grazing)*weight;
  return mix(rgb,min(image,vec3(3.43)),coat)+skyLight*(.107*weight*drops.z);
 }
 void main(){
  vec4 scene=texture2D(opaque,uv0);
  vec3 rgb=scene.rgb;
  float depth=texture2D(solid,uv0).r;
  gl_FragDepth=depth;
  // A negative alpha marks the near-lens transition. Values above
  // one belong to wet stone and are consumed by this pass.
  gl_FragColor=vec4(rgb,scene.a<0.?scene.a:1.);
  vec3 vector=mat3(worldFromCamera)*vec3((uv0*2.-1.)*proj,-1.);
  if(vector.y>-.005)return;
  bool pool=eye.x<23.;
  float H=pool?-1.45:tide;
  float floorZ=linearZ(depth);
  if(scene.a>1.023&&!pool){
   vec3 slab=eye+floorZ*vector;
   if(slab.y>H-.037)gl_FragColor.rgb=onStone(rgb,slab,vector,min(1.,scene.a-1.));
  }
  float travel=(H-eye.y)/vector.y;
  if(travel<.001||travel>floorZ+.52||travel>159.)return;
  vec3 p=eye+vector*travel;
  vec2 q=p.xz;
  if(pool&&length((q-vec2(-19.,-58.))/vec2(20.3,15.2))>1.08)return;
  if(!pool&&(q.x<61.||q.x>302.||abs(q.y)>27.))return;
  ${swell}
  vec2 f=q;
  vec2 driftVel=drive;
  travel=(H+wave-eye.y)/vector.y;
  if(travel>=floorZ||travel<=.01)return;
  gl_FragDepth=(clip.y-clip.x*clip.y/travel)/(clip.y-clip.x);
  p=eye+vector*travel;q=p.xz;
  vec3 V=normalize(-vector);
  float d=length(p-eye);
  vec3 chop=advect(f*vec2(.19,.317)+vec2(.011*seconds,wave*.36),driftVel*vec2(.167,.276),phase*1.27+.29);
  vec3 ripples=advect(q*vec2(.273,.517)+broad.gb*.042,drive*vec2(.172,.324),phase*1.81);
  vec2 slope=(broad.gb-.5)*.267+(crossWave.bg-.5)*.194+(chop.gb-.5)*.18+(ripples.gb-.5)*.163;
  float coverage=min(.31,d*.00109/max(.036,V.y));
  vec3 rain=rainRings(q,d,coverage);
  slope*=amplitude;
  slope+=ring.xy*.152+rain.xy*.172+chopLeg.xy-.133*frolick*cos(ridge)*vec2(.963,.276);
  slope*=1.-.73*smoothstep(13.,83.,d);
  // Short wind ripples travel on the same current as the reflected
  // image. At a distance fold their slopes into a broader sun glint.
  float resolve=1.-smoothstep(.007,.062,coverage);
  vec2 foot=turnUV(q*vec2(.362,.742)+vec2(.033,-.027)*seconds+chop.gb*.063);
  vec3 micro=advect(foot,turnUV(drive*vec2(.161,.324)),phase*2.83+.193);
  vec2 rippleSlope=(micro.gb-.5)*(.716+.173*current)*resolve;
  vec3 fine=vec3(rippleSlope.x,0.,rippleSlope.y);
  vec3 N=normalize(vec3(slope.x,1.,slope.y)+fine*.11);
  vec3 R=normalize(reflect(-V,N));
  vec3 facet=normalize(N+fine*.89);
  float fade=smoothstep(.0,.36,floorZ-travel);
  vec2 drift=slope*.043*fade;
  vec2 bend=uv0+drift;
  if(dot(hero.xz-q,hero.xz-q)<.62)bend=uv0+drift*.64;
  if(readZ(bend)<travel)bend=uv0;
  float thick=max(.0,min(floorZ-travel,readZ(bend)-travel));
  float floorH=(floorZ-travel)*abs(vector.y);
  vec3 floorP=eye+vector*floorZ;
  vec2 direct=inLight(p,vec3(0.,1.,0.));
  float sunlit=direct.x*direct.y;
  float bankShadow=.58+.42*smoothstep(.079,1.45,bank.a);
  vec3 medium=pool?vec3(.041,.122,.091):vec3(.016,.143,.139);
  medium=mix(medium,vec3(.037,.116,.118),weather*.86);
  vec3 light=skyLight*.59+noon*(.044+.297*sunlit);
  float fineLight=.898+.14*broad.r+.067*chop.r;
  vec3 scatter=medium*light*bankShadow*fineLight;
  vec3 wet=texture2D(opaque,bend).rgb*vec3(.93,1.,.959);
  vec2 tile=floorP.xz*1.51+vec2(seconds*.17,.08*seconds)+crossWave.gb*.44;
  float caustic=1.-smoothstep(.004,.069,abs(.48-noise2(tile)));
  wet+=sunlit*caustic*noon*vec3(.027,.053,.04)*smoothstep(.01,.35,floorH);
  vec3 absorption=exp(-thick*(pool?vec3(1.37,.74,.91):vec3(1.32,.561,.468))*(.81+.21*current+.45*weather));
  vec3 refracted=mix(scatter,wet,absorption);
  vec3 flash=reflect(-V,facet);
  float angle=clamp(dot(flash,sunlight),0.,1.);
  float sun=pow(angle,mix(233.,1523.,resolve))*(.631+1.384*resolve);
  float sparkle=pow(angle,98.);
  float fres=pow(1.-clamp(dot(facet,V),0.,1.),4.36);
  vec3 sky=mix(horizon,zenith,smoothstep(.0,.68,R.y));
  float trees=1.-smoothstep(.036,.46,R.y+(broad.r-.43)*.27);
  sky=mix(sky,airColor*vec3(.19,.28,.18),trees*.85);
  vec3 reflected=sky;
  if(mirrorMix<.998)reflected=trace(p+N*.032,R,sky,d);
  if(mirrorMix>.001)reflected=mix(reflected,silver(p,R,sky,H,bank.b),mirrorMix);
  // A thin film over an exposed stone still reflects the sky, but
  // bright reflected openings should not obliterate the submerged bed.
  reflected/=1.+.113*max(vec3(0.),reflected-.76);
  float film=mix(.139,.264,1.-current);
  float flare=mix(film,.939,fres)*mix(.59,1.,smoothstep(.0,.088,thick));
  vec3 outColor=mix(refracted,reflected,flare);
  outColor+=skyLight*vec3(.045,.069,.076)*smoothstep(.081,.315,abs(ring.z))*(.24+.76*max(.0,N.x));
  outColor+=sunlit*noon*(sun*2.83+sparkle*.17)*(1.-weather*.81);
  float erosion=noise2(q*4.31+chop.gb*1.57+vec2(seconds*.263,.091));
  float meniscus=1.-smoothstep(.008,.028+.024*chop.r,thick);
  float foam=0.;
  if(!pool){
   // The blue channel is entrained air advected down the channel. The
   // finer comb and bubbles evolve in the same velocity field. Sample
   // it a short distance upstream to trail each exposed lip.
   vec4 ahead=streamData(q+drive*(.54+.26*surge));
   float wakefield=max(foaminess,.777*ahead.b);
   float strands=advect(f*vec2(.122,.474)+crossWave.r*.083,driftVel*vec2(.103,.397),phase*1.38+.74).r;
   float lace=1.-smoothstep(.017,.16,abs(.43-erosion));
   float bubbles=textureLod(grain,(q*39.+chop.gb*2.37+vec2(seconds*.81,.0))/256.,max(.0,log2(max(.01,coverage*17.)))).g;
   float foamField=chop.r*.34+strands*.44+.216*erosion+.052*weather+.067*(bubbles-.5);
   float edge=bank.a+.19*(erosion-.54)+.21*(strands-.4);
   float rim=1.-smoothstep(.018,.194+.12*current,edge);
   float fringe=smoothstep(.62,.85,foamField+.223*wakefield)*mix(.023+.11*weather,1.,wakefield);
   float curl=smoothstep(.536,.773,.58*strands+.32*chop.r+.26*erosion+.09*weather);
   float sprayLine=.49*lace+.18+.33*bubbles;
   float crest=smoothstep(.53,.92,wakefield)*curl*(.44+.66*sprayLine);
   float breaker=smoothstep(.37,.95,current)*smoothstep(.653,.917,foamField+.083*max(0.,sin(ridge)));
   foam=.81*fringe+.48*crest+.73*breaker+rim*sprayLine*.53;
   foam*=.172+.77*smoothstep(.21,1.16,speed+.45*wakefield)+.16*weather;
   foam+=meniscus*(.1+.63*erosion)*current;
   // The plunging sheet drives a high concentration of oxygen down
   // through the current. Bring it to the surface at the edge of the boil.
   if(foaminess>.61){
    vec2 delta=q-(q.x<235.?vec2(188.94,12.41):vec2(284.79,-4.18));
    vec2 plume=q.x<235.?delta:mat2(-.2,-.98,-.98,.2)*delta;
    float force=1.-smoothstep(.48,1.26,length(plume/vec2(9.3,5.1)));
    float boil=smoothstep(.624,.966,foaminess)*force;
    foam=max(foam,boil*smoothstep(.07,.513,foamField+.13*lace)*(.83+.151*erosion));
   }
  }
  float splash=chopLeg.w+max(.0,ring.z-.096)*.226;
  if(splash>.002){
   vec3 beads=field(73.*q+drive*seconds*2.9);
   float thread=smoothstep(.442,.818,splash+.56*beads.g+.123*erosion);
   splash=thread*(.31+beads.b)*min(1.13,splash);
  }
  foam=clamp(foam+splash+rain.z*.77,.0,1.);
  vec3 suds=vec3(.72,.893,.967)*(skyLight*.804+noon*(.05+.249*sunlit));
  outColor=mix(outColor,suds,foam);
  outColor*=mix(.68+.32*chop.r,1.,1.-meniscus)*contact(p);
  gl_FragColor=vec4(pearl(outColor,p),1.);
 }
`
function currents(land){
 const texture=new T.DataTexture(land.stream.data,W,2*H)
 texture.minFilter=texture.magFilter=T.LinearFilter
 texture.needsUpdate=true
 return texture
}
// Intersect the actual rays in liquid, including the wet stone pass.
// The beauty projection may be jittered. The water quad always takes
// its rays from the centred, unjittered half-width and height.
export function riverView(){
 const view=new T.Frustum(),clip=new T.Matrix4(),box=new T.Box3()
 return (camera,proj,tide)=>{
  const p=camera.position,pool=p.x<23
  const l=proj.x*.001,h=proj.y*.001
  view.setFromProjectionMatrix(clip.makePerspective(-l,l,h,-h,.001,162).multiply(camera.matrixWorldInverse))
  if(pool){
   box.min.set(-42,-1.55,-75)
   box.max.set(4,-1.35,-41)
   return view.intersectsBox(box)
  }
  box.min.set(60,tide-.1,-28)
  box.max.set(303,tide+.1,28)
  if(view.intersectsBox(box))return true
  // The rock mask extends outside the channel. It ends at altitude
  // seven and at a span of 26 m from the eye. Allow an extra metre.
  if(p.y>34||p.x<32)return false
  box.min.set(Math.max(p.x-27,59),tide-.2,p.z-27)
  box.max.set(p.x+27,7.2,p.z+27)
  return view.intersectsBox(box)
 }
}
export class Water {
 constructor(set){
  const film=set.film
  this.film=film;this.ripples=film.light.u.ripple.value
  const pair=()=>uniform([new T.Vector4(),new T.Vector4()])
  Object.assign(film.light.u,{shin:pair(),shinDrive:pair()})
  this.next=0
  this.mirror=new Reflection(set)
  this.intersects=riverView()
  this.layer=new T.WebGLRenderTarget(16,16,{...depthStyle,depthBuffer:true,depthTexture:new T.DepthTexture(16,16,T.UnsignedIntType)})
  this.u={
   ...film.light.u,...this.mirror.u,opaque:uniform(film.sceneTarget.texture),solid:uniform(film.sceneTarget.depthTexture),
   worldFromCamera:uniform(film.camera.matrixWorld),screenFromWorld:uniform(new T.Matrix4()),eye:uniform(film.camera.position),
   clip:film.post.clipRange,proj:film.post.proj,bankMap:uniform(currents(set.land)),downstream:uniform(0),surge:uniform(0),ripple:uniform(this.ripples)
  }
  const m=new T.ShaderMaterial({vertexShader:through,fragmentShader:liquid,uniforms:this.u,depthTest:true,depthFunc:T.AlwaysDepth,depthWrite:true})
  const quad=this.surface=new T.Mesh(film.output.geometry,m)
  quad.frustumCulled=false
  film.water=this
 }
 splash(p,t,energy=.86){
  const val=this.ripples[this.next];val.set(p.x,clamp(energy,.12,1.67),p.z,t)
  this.next=(this.next+1)%this.ripples.length
 }
 inView(){
  const p=this.film.camera.position
  if(p.y>81)return false
  return p.x<23?hypot(p.x+19,p.z+58)<=48:p.x>=26&&p.x<=356&&abs(p.z)<=87
 }
 draw(force=false){
  const {film,u,layer}=this
  const {gl,camera,flat,sceneTarget}=film,p=camera.position
  if(!force&&!this.inView())return sceneTarget
  const pool=p.x<23
  if(layer.width!==sceneTarget.width||layer.height!==sceneTarget.height)layer.setSize(sceneTarget.width,sceneTarget.height)
  u.screenFromWorld.value.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse)
  u.surge.value=clamp((u.tide.value+2.33)/1.38)
  const t=u.seconds.value
  u.downstream.value+=(1.04+u.surge.value*.79)*(t-(this.lastT??0))
  this.lastT=t
  if(force||this.intersects(camera,u.proj.value,u.tide.value))this.mirror.draw(pool,pool?-1.45:u.tide.value,force)
  else u.mirrorMix.value=0
  gl.setRenderTarget(layer);gl.render(this.surface,flat)
  return layer
 }
}
// The long axis is a time coordinate. The parcels in the core stretch
// as they accelerate. A finer cloud of drops peels off at either edge.
const cascade=common+shadow+`
 varying vec3 vP;
 varying vec2 vUv;
 varying vec4 vA;
 uniform float tide;
 vec3 detail(vec2 uv){return texture2D(grain,(uv+.5)/256.).rgb;}
 void main(){
  float along=vUv.y;
  float width=vA.y;
  float fromSide=min(vUv.x,1.-vUv.x)*width;
  float phase=vA.x;
  float run=along-seconds*vA.w;
  float u=(vUv.x-.5)*width+phase;
  float fall=smoothstep(.16,.97,along);
  float nearRock=smoothstep(-.21,1.14+.7*sin(phase),vP.y-tide);
  float foot=1.-smoothstep(.0,6.6,vP.y-tide);
  // A low frequency variation fixed to the lip seeds denser spillways.
  vec3 lip=field(vec2(u*2.83,phase+.62*seconds-.21*along));
  vec3 roll=detail(vec2(u*1.17,run*13.47));
  float bend=(lip.b-.5)*(.027+.23*fall)+(roll.r-.5)*(.27+.67*fall);
  vec2 down=vec2(u+bend,run);
  vec3 curl=detail(down*vec2(4.22,29.3)+roll.bg*.81);
  float draw=(curl.r-.5)*(.068+.22*fall);
  vec3 fibre=detail(vec2((u+bend+draw)*21.6,run*57.13)+roll.gb*2.41);
  vec3 snow=detail(vec2((u+bend+draw)*38.2,run*354.3)+curl.bg*2.95);
  vec3 jet=detail(vec2(u*9.34,run*172.)+curl.rb*1.95);
  float lace=.33*curl.r+.21*jet.g+.28*fibre.r+.18*snow.r;
  float puffs=.55*roll.b+.36*curl.b+.25*jet.r;
  float low=.38*lip.r+.41*roll.g+.21*fibre.b;
  float edge=smoothstep(.0,min(.43+.28*fall,.45*width),fromSide);
  float tear=low*.31+lace*.54+puffs*.26-.247*(1.-edge);
  float dissolve=.323+.145*fall+.117*(1.-edge);
  float density=smoothstep(dissolve-.149,dissolve+.198,tear);
  float widthWeight=mix(.52,1.,smoothstep(.38,2.4,width));
  float fringe=(.19+.81*edge)*smoothstep(.0,.046,fromSide);
  float opacity=fringe*widthWeight*(.134+.906*density)*mix(.964,.773,fall);
  opacity*=smoothstep(.011,.097,along)*nearRock;
  if(opacity<.004)discard;
  float head=1.-smoothstep(.113,.31,along);
  float cold=.262*low+.37*lace+.38*puffs;
  float foam=smoothstep(.391,.754,cold+.13*fall+.053*foot-.069*head);
  vec3 V=normalize(cameraPosition-vP);
  vec3 normal=normalize(vec3(curl.r-.5,.196+head*.74,(fibre.r-.5)*.49)+vec3(.0,.11,-.68));
  if(vA.z>.5)normal=vec3(.98*normal.z-.2*normal.x,normal.y,-.2*normal.z-.98*normal.x);
  vec2 direct=inLight(vP,normal);
  float sun=direct.x*direct.y;
  float glimmer=smoothstep(.694,.931,.44*snow.g+.23*jet.b+.41*fibre.b);
  float rays=satur(dot(-V,sunlight));
  float rim=pow(rays,7.);
  float gleam=pow(satur(dot(normal,normalize(V+sunlight))),7.);
  vec3 blue=mix(vec3(.045,.139,.166),vec3(.157,.344,.39),.37+.53*roll.r);
  vec3 milk=mix(vec3(.535,.724,.792),vec3(.957,.994,1.),.24+.61*puffs);
  vec3 front=mix(blue,milk,.14+.793*foam);
  front*=.644+.747*lace+.124*lip.b+.21*foot;
  vec3 rgb=front*(skyLight*.874+noon*(.059+sun*(.139+.23*rim)));
  rgb+=noon*sun*(.096+gleam)*glimmer*(.46+.47*head);
  gl_FragColor=vec4(air(rgb,vP),opacity);
 }
`
// A returning fan of water is rooted at each sheet's actual intersection
// with the river. Its sheet follows a free trajectory. Downstream the
// surface current takes over. The same impacts seed the ballistic spray.
const jets=common+shadow+`
 varying vec3 vP;
 varying vec2 vUv;
 varying vec4 vA;
 uniform float tide;
 void main(){
  float travel=vUv.y;
  float wing=abs(vUv.x-.5)*2.;
  float press=(travel-seconds*vA.z);
  vec2 q=vec2((vUv.x-.5)*vA.y+vA.x,press);
  vec3 r=field(vec2(q.x*4.3,q.y*2.85));
  vec3 spray=field(vec2(q.x*11.37,q.y*9.17)+r.rg*1.73);
  vec2 spatter=texture2D(grain,(q*vec2(34.,31.)+spray.gb*2.5)/256.).gb;
  float f=.34*r.b+.31*spray.g+.25*spatter.y+.21*spatter.x;
  float veil=(1.-smoothstep(.25,1.,wing))*(1.-smoothstep(.21,.89,travel));
  float misty=.24+.71*smoothstep(.15,.83,travel);
  float beads=smoothstep(.15+.34*misty,.611+.292*misty,f);
  float alpha=veil*(.12+beads*.91)*smoothstep(-.25,.056,vP.y-tide);
  if(alpha<.006)discard;
  vec2 direct=inLight(vP,vec3(.0,1.,.0));
  vec3 scatter=skyLight*(.72+.29*spatter.x)+noon*(.128+direct.x*direct.y*.16);
  vec3 water=mix(vec3(.26,.497,.533),vec3(1.14,1.26,1.33),smoothstep(.17,.697,f));
  gl_FragColor=vec4(air(scatter*water*(.8+.41*spray.b),vP),alpha*.876);
 }
`
function throwback(g,site,curve,extent,seed){
 const {across,front}=site,r=rand(seed+300)
 // A lower rise shortens the amount of time needed to reach the surface.
 const spot=(u,h)=>{
  let low=.77,high=1
  for(let i=0;i<14;i++){
   const k=(high+low)*.5
   if(curve(u,k).p.y<h)high=k
   else low=k
  }
  return curve(u,(high+low)*.5).p
 }
 for(let k=0;k<4;k++){
  const u=(k+.5)/4,base=spot(u,-2.33),top=spot(u,-.95)
  site.impacts.push({base,top,extent})
 }
 for(let i=0;i<5;i++){
  const a=r(-.83,.83)
  const out=front.clone().multiplyScalar(cos(a)).addScaledVector(across,sin(a))
  const tangent=across.clone().multiplyScalar(cos(a)).addScaledVector(front,-sin(a))
  const h=r(.31,.98)*r(.74,1.36),time=sqrt(8*h/9.81)
  const phase=r(0,83),breadth=r(.46,1.046)*(.69+extent*.54),carry=r(1.13,3.8)*time
  const centre=r(0,1)
  const main=spot(centre,-2.33)
  g.grid(10,14,(u,k)=>{
   const q=main.clone().addScaledVector(tangent,breadth*(u-.5)*(.53+.81*k))
   q.addScaledVector(out,carry*k+.071*sin(14*u+phase+k*6.1))
   q.y+=-.126+4*h*k*(1.-k)*(1.-.52*(u-.5)**2)
   return {p:q,a:[phase,breadth,1/time,h]}
  })
 }
}
export function falls(set){
 set.mat('jet',{double:true,vertexDeclarations:'uniform float tide;',options:{fragmentShader:jets,...sprayLayer,forceSinglePass:true},motion:`
   float u=(vUv.x-.5)*vA.y+vA.x;
   float t=vUv.y-seconds*vA.z;
   float lift=field(vec2(u*4.,t*2.85)).b;
   float phase=(lift-.5)*vA.w;
   vP.y+=2.33+tide+4.*vUv.y*(1.-vUv.y)*(phase*.59+.118*sin(7.*u+t*17.));
   vP.xz+=.12*vUv.y*vec2(cos(4.5*u+t*13.),sin(t*9.1-u*3.1));
 `})
 set.mat('fall',{double:true,options:{fragmentShader:cascade,...sprayLayer,forceSinglePass:true},motion:`
   float u=(vUv.x-.5)*vA.y+vA.x;
   float t=vUv.y-seconds*vA.w;
   float pulse=sin(u*6.4+t*19.3);
   vP.y+=.036*pulse;
   vP.xz+=(.026+.074*vUv.y)*vec2(cos(3.21*u+t*13.),pulse);
 `})
 const r=rand(2772)
 for(const site of set.waterfalls){
  const {p,front,across,sz}=site
  if(p.x<54)continue
  const f=set.form('fall',p,151,false),height=p.y+2.33
  const g=set.form('jet',p,98,false)
  site.impacts=[]
  // Different spill heights, launch velocities and dry gaps expose the
  // hanging rock behind the principal torrent. The lip sits inside the rock.
  const tongues=[
   [-.523,.083,.46],[-.38,.164,.49],[-.263,.132,.52],[-.16,.228,.61],
   [.032,.224,.56],[.207,.182,.526],[.368,.128,.488],[.52,.07,.421],
   [-.216,.054,.678],[.019,.084,.695],[.311,.073,.636],[-.367,.06,.612],
   [-.586,.039,.41],[.287,.033,.49],[.566,.046,.446],
   [-.108,.104,.752],[.132,.076,.654],[-.066,.15,.44],[.116,.168,.417]
  ]
  for(let i=0;i<tongues.length;i++){
   const [center,width,travel]=tongues[i]
   const phase=r(0,51),speed=sqrt(4.9/height)*r(.96,1.046)
   const start=r(.37,.69),velocity=r(-1.36,1.69),lip=r(-.18,-.086)
   const extent=sz*width
   function sheet(u,v){
    const x=(u-.5)*2,v0=(v-.126)/.874
    const age=max(0,v0)
    const splay=1.-.23*sin(age*PI)+.9*age*age*age+.063*cos(phase+v*13)
    const bank=sz*center+velocity*age+age*.73*sin(phase)+.5*x*extent*splay
    const dist=sz*(v0<0?mix(lip,.006,v/.126):.006+travel*v0)+.089*sin(phase+x*3+v*3)+
      .074*sin(phase+x)+age*(.57*sin(phase+x)+.216*cos(phase+x*3.1+v*1.72))
    const q=p.clone().addScaledVector(across,bank).addScaledVector(front,dist)
    q.y+=start-height*1.13*age*age+.061*sin(x*3.07+v*5+phase)
    return {p:q,c:0xb4e3e1,a:[phase,extent,+(p.x>240),speed*.874]}
   }
   f.grid(Math.max(6,Math.round(9*extent)),32,sheet)
   throwback(g,site,sheet,extent,i)
  }
 }
}
