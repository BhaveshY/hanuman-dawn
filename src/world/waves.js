// These two shader sections are common to the water surface and the
// floaters. A new disturbance needs one position, phase and amplitude.
import {footFlow} from './wading.js'

export const hydrology=footFlow+`
 uniform sampler2D bankMap,vapour;
 uniform float tide,surge,downstream;
 vec3 fieldWave(vec2 uv){return texture2D(vapour,uv).rgb;}
 // Advect details along flow-map tangents for less than a metre at a
 // time. Two staggered samples hand off at zero weight, so a standing
 // eddy never stretches with the age of the WebGL context.
 vec3 advect(vec2 uv,vec2 flow,float clock){
  float a=fract(clock)-.5;
  float b=fract(clock+.5)-.5;
  return mix(fieldWave(uv+a*flow),fieldWave(uv+b*flow),2.*abs(a));
 }
 // A damped cylindrical wave and its radial derivative. Earlier rings
 // leaned along the XY diagonal regardless of where a foot had landed.
 vec3 wake(vec2 q,vec2 flow){
  vec3 swell=vec3(0.);
  if(dot(q-hero.xz,q-hero.xz)>81.)return swell;
  vec3 bend=field(q*4.9+flow*seconds*.71);
  float shear=(bend.r-.5)*.064+(bend.g-.5)*.042;
  for(int i=0;i<8;i++){
   float t=seconds-ripple[i].w;
   if(t<0.||t>1.91)continue;
   vec2 v=q-ripple[i].xz+flow*t*.39;
   float d=max(.006,length(v));
   float r=d-.061-t*(1.015+.457*ripple[i].y-.13*t)+shear*min(1.,t*2.9);
   float decay=exp(-1.82*t)*ripple[i].y*(.801+.36*bend.b);
   float profile=exp(-sq(r*7.9));
   float phase=r*35.2+.63;
   float crest=(profile+.134*exp(-sq((r+.224)*7.42)))*decay;
   swell+=vec3(-(cos(phase)-2.5*r*sin(phase))*v/d,sin(phase))*crest;
  }
  return swell;
 }
 vec4 streamData(vec2 q){
  vec2 uv=clamp((q-vec2(54.,-28.))/vec2(256.,56.),vec2(.0003,.0012),vec2(.9997,.9988));
  uv.y*=.5;
  vec4 a=texture2D(bankMap,uv);
  vec4 b=texture2D(bankMap,uv+vec2(0.,.5));
  vec4 water=mix(a,b,surge);
  return vec4(water.xy*8.-4.,water.b,water.a*2.55);
 }
`
export const swell=`
  vec4 bank=pool?vec4(-.064,-.021,0.,1.5):streamData(q);
  float speed=length(bank.xy);
  float current=pool?.036:smoothstep(.096,2.13,speed);
  float foaminess=bank.b;
  vec2 drive=-bank.xy;
  float phase=seconds*.891;
  // Fronts downstream of a pressure ridge can shear sideways. Keep the
  // advection horizon shorter for the small waves than the long swell.
  vec3 broad=advect(q*.077,drive*.0864,phase);
  vec3 crossWave=fieldWave(turnUV(q*.111+vec2(downstream*.031,-.018*seconds)));
  float amplitude=pool?.13:.132+.649*current+.437*foaminess+.48*weather;
  vec3 ring=wake(q,drive);
  vec4 chopLeg=movingWake(q);
  float ridge=dot(q,vec2(.963,.276))*5.04+.9*seconds+3.*broad.b+3.16*crossWave.r;
  float frolick=foaminess*smoothstep(.26,1.82,speed);
  float froth=.036*frolick*sin(ridge);
  float wave=((broad.r-.5)*.136+(crossWave.r-.5)*.079)*amplitude+.018*ring.z+chopLeg.z+froth;
  wave*=mix(.48,1.,smoothstep(.016,.11,abs(vector.y)));
`
