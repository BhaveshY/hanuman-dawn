// Keep secondary motion in world coordinates across both levels of detail.
// Character contact is applied in the instance frame, before wind and rain.
// Measure the air in front of each figure at the root of a plant.
// All vertices on a stem share the pressure, even on a camera turn.
export const clearingWind=`
 uniform vec4 duelA,duelB;
 float passTo(vec3 origin,vec3 subject,float width){
  vec3 ray=subject-cameraPosition;
  float u=clamp(dot(origin.xz-cameraPosition.xz,ray.xz)/max(.04,dot(ray.xz,ray.xz)),0.,1.);
  vec3 q=origin-cameraPosition-u*ray;
  float r=width*(.72+.28*u);
  return (1.-smoothstep(.357,1.52,dot(q.xz,q.xz)/(r*r)))
    *smoothstep(-2.31,-.85,q.y)*(1.-smoothstep(.27,.67,q.y));
 }
`
export const leafMotion=`
 vec3 root=modelMatrix[3].xyz;
 #ifdef USE_INSTANCING
  root=(modelMatrix*instanceMatrix[3]).xyz;
 #endif
 vec3 branch=vP-root;
 float summer=sin(dot(root.xz,vec2(34.4,1.091)));
 if(vA.y>2.5&&vA.y<3.5)vC*=vec3(1.+summer*.057,1.-summer*.125,1.-summer*.104);
 else vC*=vec3(1.+summer*.179,1.+summer*.091,1.-summer*.16);
 float seed=dot(root.xz,vec2(.65,.39));
 float puff=sin(seconds*2.7+seed+dot(branch.xz,vec2(.86,.43)));
 float pulse=sin(dot(vP.xz,vec2(.89,.71))-seconds*3.13);
 vec2 breezeTip=vec2(1.,.51)*(.043*puff+.074*pulse)*breeze;
 bool fronds=vA.x>=0.;
 float flex=fronds?vA.x:-vA.x-1.;
 vP.xz+=flex*breezeTip;
 float sway=sin(5.*seconds+seed*3.8+branch.y*1.14);
 vP.y+=flex*(.021*pulse+.013*sway*abs(branch.z))*breeze;
 // The camera parts taller growth along its approach. Rotate the whole
 // stem about its foot so its flower stays assembled even near the lens.
 if(clearBoom>.5&&inMirror<.5){
  vec3 arm=hero+vec3(0.,.751,0.)-cameraPosition;
  float along=satur(dot(root.xz-cameraPosition.xz,arm.xz)/max(.004,dot(arm.xz,arm.xz)));
  vec3 gap=root-cameraPosition-arm*along;
  float lateral=dot(gap.xz,gap.xz);
  float nearEye=smoothstep(-1.93,-.62,gap.y)*(1.-smoothstep(.05,.4,gap.y));
  float theta=1.054*(1.-smoothstep(.047,1.22,lateral))*nearEye*(1.-smoothstep(.65,1.1,along));
  vec2 away=gap.xz*inversesqrt(max(.036,lateral));
  float s=sin(theta),c=cos(theta);
  vec3 d=vP-root;
  float crossStem=dot(away,d.xz);
  float keep=1.-smoothstep(.72,1.17,abs(vLocal.x)+abs(vLocal.z));
  float y=d.y*c-crossStem*s;
  vP.y=root.y+mix(d.y,max(-.024,y),keep);
  vP.xz+=away*keep*(d.y*s+crossStem*(c-1.));
  float n=dot(vN.xz,away);
  vN.xz+=away*(s*vN.y+n*(c-1.));
  vN.y=c*vN.y-s*n;
 }
 // Broad fronds spread along the ground as the two gusts meet. Rotate
 // each tip along an arc about its anchored base. A rotate-only stem
 // can otherwise lift the leaves on its far side right over a face.
 if(fronds&&duelA.w>.001&&inMirror<.5&&clearBoom>.5){
  vec3 blade=vP-root;
  float a=passTo(root,duelA.xyz,.967);
  float b=passTo(root,duelB.xyz,1.177);
  float pressure=max(a,b)*duelA.w;
  float rise=blade.y;
  if(pressure>.001&&rise>.037){
   float r=max(length(blade.xz),.001),l2=r*r+rise*rise;
   vec2 axis=blade.xz/r;
   float ease=smoothstep(.03,.37,r+.63*rise);
   float y=mix(rise,min(rise,.062+.087*r),pressure*ease);
   float span=sqrt(max(.0,l2-y*y));
   vP.xz+=axis*(span-r);vP.y=root.y+y;
   float c=(r*span+rise*y)/l2,s=(rise*span-r*y)/l2;
   float n=dot(vN.xz,axis);
   vN.xz+=axis*((c-1.)*n+s*vN.y);vN.y=c*vN.y-s*n;
  }
 }
`
export const leafSurface=`
 if(clearBoom>.5&&inMirror<.5&&d<1.53){
  vec3 arm=hero+vec3(0.,.784,0.)-cameraPosition;
  float along=dot(arm,p-cameraPosition)/max(.0001,dot(arm,arm));
  float gap=length((p-cameraPosition)-arm*along);
  if(d<.165||(along>0.&&along<.69&&gap<.47*(1.-smoothstep(1.11,1.53,d))))discard;
 }
 float h=satur(vLocal.y*1.88);
 float part=vA.y;
 float veins=-vA.z;
 ao=.452+.548*h;wrap=.32;gloss=.055;shine=52.;velvet=.151;translucency=.57;
 base*=.98+.079*sin(vA.w*11.372);
 if(part>.5){
  vec2 b=uv*vec2(2.,1.)-vec2(1.,0.);
  float grainWidth=max(fwidth(b.x),fwidth(b.y));
  float a=abs(b.x);
  float x=b.y;
  float r=satur(1.-smoothstep(.063,.371,grainWidth));
  float y=clamp(sin(x*3.14159265),0.,1.);
  float thickness=1.-smoothstep(.007,.036+grainWidth,a*y);
  float dye=noise2(uv*vec2(7.,13.)+vA.w*28.1);
  float flecks=noise2(uv*vec2(41.,118.)+vA.w*127.1);
  if(part>6.5){
   float filament=sin(21.*b.x+8.*x+1.79*dye);
   base*=.859+.136*dye+.294*r*filament;
   velvet=.318;translucency=1.36;wrap=.54;gloss=.072;shine=37.;
   ao=mix(.82,.98,x);
  }else if(part>2.5&&part<3.5){
   float thread=(b.x+.024*sin(7.*x))*veins;
   float n=sin(thread*6.283);
   float weft=1.-smoothstep(.2,.8,fwidth(thread));
   base*=.947+.141*dye+.097*weft*n;
   float litEdge=smoothstep(.733,1.,a);
   base*=1.+.139*litEdge;
   ao=.78+.22*x;wrap=.43;gloss=.048;shine=52.;velvet=.22;translucency=.804;
   N=perturb(N,p,uv,vec3(.113*weft*n,.072*r*(flecks-.5),1.));
   glow=base*(.058+.11*night);actor=.15;
  }else if(part>4.5&&part<5.5){
   glow=base*.072;wrap=.52;translucency=.3;ao=.89;
  }else{
   float across=a*pow(max(.002,y),.778);
   float arc=(x-.084*across-.081*across*across+.021*(dye-.5))*veins;
   if(part>5.5)arc=(b.x+.041*sin(3.14*x))*.49*veins;
   float fade=1.-smoothstep(.17,.61,fwidth(arc));
   float vein=1.-smoothstep(.003,.084+fwidth(arc),abs(fract(arc)-.5));
   float fadeTip=1.-smoothstep(.82,.996,x);
   float shaft=thickness*fadeTip;
   float margin=smoothstep(.92,.995,a)*y;
   float detail=r*(.139*flecks+.23*dye-.171);
   float weathering=smoothstep(.667,.88,dye*.76+flecks*.24)*r;
   base*=.977+detail+(.076+.104*r)*margin+.039*sin(x*18.+.4*b.x);
   base=mix(base,base*vec3(1.38,1.21,.835),fade*vein*(.754-.51*a));
   base=mix(base,base*vec3(1.97,1.47,.94)+vec3(.0078,.0095,.00081),.807*r*shaft);
   base*=mix(vec3(1.),vec3(1.27,.693,.433),weathering*(.281+.477*a));
   vec2 tilt=vec2(.319*shaft*sign(b.x),.114*fade*vein*sin(arc*6.283));
   tilt+=r*(vec2(dye,flecks)-.5)*.136;
   N=perturb(N,p,uv,vec3(tilt,1.));
   if(part>3.5&&part<4.5){ao=.734;gloss=.037;wrap=.19;translucency=.316;}
   else{
    gloss=.068+.085*weather;shine=62.+62.*weather;
    translucency=.642-.246*shaft*r;
    base*=1.-.112*weather;
   }
  }
 }
`
