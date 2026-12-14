// The same regional coat at all three distances. The small surfaces
// carry their colour and pore detail in bind space as the animal moves.
const canopy=`
 vec3 leafLocal=vec3(abs(vLocal.x),vLocal.yz)*1000.;
 vec3 skin0=coatRGB;
 float brightness=dot(skin0,vec3(.23,.68,.09));
 float green=smoothstep(.03,.13,skin0.g-.93*skin0.b);
 float toe=smoothstep(.076,.29,skin0.r-skin0.g)*(1.-smoothstep(.013,.029,vLocal.y));
 float mottled=cloud(leafLocal.xz*.281+leafLocal.y*.184);
 float pebbles=noise2(leafLocal.yz*.971+leafLocal.x);
 vec3 leafColour=mix(vec3(.018,.087,.011),vec3(.117,.447,.047),smoothstep(.004,.656,brightness));
 vec3 flash=mix(vec3(.032,.077,.014),vec3(.276,.411,.052),clamp(skin0.b*2.7,0.,1.));
 float blue=smoothstep(.01,.136,skin0.b-skin0.g*.824);
 vec3 belly=mix(skin0*vec3(1.09,1.,.876),flash,blue);
 base=mix(mix(belly,leafColour,green),vec3(.954,.217,.015)*(.53+.853*brightness),toe);
 float pale=smoothstep(.011,.162,min(skin0.r,skin0.b))*(1.-smoothstep(.044,.056,vLocal.y))*(1.-blue);
 pale*=smoothstep(-.032,.016,vLocal.z)*(1.-smoothstep(.018,.034,abs(vLocal.x)));
 float limbs=smoothstep(.017,.041,abs(vLocal.x))*(1.-toe)*smoothstep(.023,.16,skin0.g);
 base=mix(base,leafColour*vec3(1.622,.881,.583),limbs*.596);
 base=mix(base,vec3(.858,.751,.463)*(.244+.929*brightness),pale);
 base*=.787+.363*mottled+.143*pebbles;
 float freckle=smoothstep(.663,.89,mottled)*green*smoothstep(.045,.079,vLocal.y);
 base*=1.-.4*freckle;
 N=normalize(N+.037*(field(leafLocal.xz*.846+leafLocal.y)-.5));
 float shade=smoothstep(.001,.036,vLocal.y);
 ao=.512+.468*shade;
 gloss=.113+.165*mottled;
 shine=47.+mottled*36.;
 // The eyelid, iris, horizontal pupil and a sky reflection all sit
 // on the eye that is part of the authored mesh.
 vec3 socket=(leafLocal-vec3(20.875,75.863,36.226))/8.005;
 if(dot(socket,socket)<2.56){
  vec3 axis=normalize(vec3(.794,.129,.591));
  vec3 lateral=normalize(cross(axis,vec3(0,1,0)));
  vec3 high=cross(lateral,axis);
  vec2 disk=vec2(dot(socket,lateral),dot(socket,high));
  float dist=length(disk);
  float aa=clamp(fwidth(dist)*.526,.015,.27);
  float irisArea=(1.-smoothstep(.853-aa,.936+aa,dist))*smoothstep(.306,.581,dot(socket,axis));
  float original=max(smoothstep(.039,.162,skin0.r-skin0.g),1.-smoothstep(.004,.028,brightness));
  float area=max(irisArea,original*(1.-smoothstep(.918,1.231,dist))*smoothstep(-.173,.145,dot(socket,axis)));
  float redEdge=smoothstep(.018,.121,skin0.r-.97*skin0.g);
  base=mix(base,vec3(.047,.06,.021),redEdge);
  float band=fract(atan(disk.y,disk.x)*13.381+dist*.198);
  float textureRing=.155*sin(band*6.283+pebbles*5.)+.334*pebbles;
  float spot=length((disk-vec2(.036,-.02))*vec2(1.49,2.638));
  float pupil=1.-smoothstep(.92-aa,1.07+aa,spot);
  float shadeIris=1.-smoothstep(.261,.933,disk.y+.087);
  float bezel=smoothstep(.702-aa,.829+aa,dist);
  vec3 iris=mix(vec3(.189,.083,.026),vec3(.597,.409,.086),.366+.53*shadeIris+textureRing);
  iris=mix(iris,vec3(.008,.006,.003),max(pupil,bezel));
  vec3 ray=reflect(-V,N);
  float skyWindow=smoothstep(.1,.929,ray.y);
  vec3 glintDir=normalize(vec3(.17,.831,-.36));
  float fleck=pow(max(0.,dot(ray,glintDir)),166.);
  float glimmer=1.-smoothstep(.027,.113+aa,length(disk-vec2(.159,.216)));
  float flutter=1.-smoothstep(.004,.021,abs(fract(.184*seconds+irisPhase)-.173));
  float eyelid=1.-smoothstep(.16-.43*flutter,.32-.35*flutter,abs(disk.y)-.78+1.106*flutter);
  vec3 lid=mix(vec3(.023,.081,.017),vec3(.079,.264,.039),.53+.47*disk.y);
  base=mix(base,mix(lid,iris,eyelid),area);
  glow+=area*eyelid*(vec3(.041,.062,.095)*skyWindow+vec3(1.,.952,.786)*(fleck+glimmer*1.41));
  gloss=mix(gloss,.413,area*eyelid);
  shine=mix(shine,138.,area);
 }
`
export function poolSkin(kind,map,seed){
 const dye=kind==='goldfish'?'vec3(1.22,1.31,1.096)':kind==='frog'?'vec3(.943,1.142,1.076)':'vec3(1.431,1.582,1.261)'
 return {values:{fur:map,irisPhase:seed*.7299},declarations:'uniform sampler2D fur;uniform float irisPhase;',double:true,surface:`
  vec3 coatRGB=texture2D(fur,uv).rgb;
  base=coatRGB*${dye};
  float eye=1.-smoothstep(.007,.037,max(coatRGB.r,max(coatRGB.g,coatRGB.b)));
  float cell=field(vLocal.xz*127.+vLocal.y*.673).r;
  base*=.917+cell*.154;
  float wet=1.-smoothstep(-1.469,-1.381,vP.y);
  actor=.646;castBias=.126;wrap=.296;gloss=.127+.216*wet+.351*eye;
  shine=61.+97.*eye+27.*wet;velvet=.059;translucency=.158;
  ${kind==='frog'?canopy:kind==='goldfish'?`
   float gilding=smoothstep(.03,.216,coatRGB.r-coatRGB.g);
   base=mix(base,vec3(1.37,.439,.047)*(.56+.93*coatRGB.r),gilding*.719);
   gloss+=.073*cell*cell;translucency+=.247*smoothstep(.081,.158,-vLocal.z);
  `:`
   float shell=smoothstep(.0,.049,vLocal.y)*(1.-smoothstep(.047,.128,vLocal.z));
   base*=1.-shell*.142;
   gloss+=.145*shell;
  `}
 `}
}
