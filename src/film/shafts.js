// Integrate single scattering through the actual light visibility field.
// The solid map is stationary in world space. Leaves sway even when the
// viewer stops moving. A second, much nearer map includes the performers.
export const scatter=`
 varying vec2 v;
 uniform highp sampler2DShadow woods,foliageDepth,actorsMap;
 uniform sampler2D depthMap;
 uniform mat4 woodView,castView,worldEye;
 uniform vec2 clipRange,proj;
 uniform vec3 sunlight;
 uniform float night,weather,dawn;
 float depthAt(vec2 tc){
  float q=texture2D(depthMap,tc).r;
  return clipRange.x*clipRange.y/(clipRange.y-q*(clipRange.y-clipRange.x));
 }
 float roll(vec2 p){return fract(52.982*fract(dot(p,vec2(.06711056,.00583715))));}
 void main(){
  float z=depthAt(v);
  vec3 ray=mat3(worldEye)*vec3((v*2.-1.)*proj,-1.);
  float distanceToSurface=min(z*length(ray),32.);
  ray=normalize(ray);
  float nightfall=night*(1.-dawn);
  float phase=max(.0,dot(ray,sunlight));
  float glare=.083+.42*pow(phase,3.)+1.24*pow(phase,12.)+3.1*pow(phase,78.);
  vec3 centre=worldEye[3].xyz;
  vec3 begin=(woodView*vec4(centre,1.)).xyz*.5+.5;
  vec3 path=mat3(woodView)*ray*.5;
  vec3 nearBegin=(castView*vec4(centre,1.)).xyz*.5+.5;
  vec3 nearPath=mat3(castView)*ray*.5;
  float jitter=roll(gl_FragCoord.xy);
  const int count=26;
  float delta=distanceToSurface/float(count);
  float flux=0.;
  float litNear=0.;
  for(int i=0;i<count;i++){
   float t=(float(i)+jitter)*delta;
   vec3 uv=begin+t*path;
   float edge=max(max(abs(uv.x-.5),abs(uv.y-.5)),abs(uv.z-.5));
   if(edge>.495)continue;
   float light=texture(woods,uv)*texture(foliageDepth,uv);
   vec3 here=nearBegin+t*nearPath;
   if(max(abs(here.x-.5),abs(here.y-.5))<.493&&here.z>0.&&here.z<1.)light*=texture(actorsMap,here);
   light*=1.-smoothstep(.392,.495,edge);
   // Fog is densest near the valley floor and in the wet gorge.
   float attenuation=exp2(-.076*t);
   float vis=light*attenuation;
   flux+=vis;
   litNear+=vis*(1.-smoothstep(.92,3.8,t));
  }
  float pathLength=max(.0,(flux-.86*litNear)*delta);
  float air=pathLength*.029*glare;
  air*=1.-.49*weather;
  air*=1.-.54*nightfall;
  // A five-metre opening in the canopy reveals a real disc. Filter the
  // distant sky separately from the fog. It contributes no foreground glow.
  float sky=smoothstep(82.,200.,z);
  gl_FragColor=vec4(air,z,sky,phase);
 }
`
export const diffuseAir=`
 uniform sampler2D scattered;
 uniform vec3 sunTint;
 uniform float sunrise,rain;
 float transmission(vec2 tc,float z){
  // Cross bilateral reconstruction. A thin finger in front of a bright
  // gap should stay dark right up to its edge.
  float n=.0035,f=.0;
  for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){
   vec2 offset=vec2(float(i),float(j));
   vec4 ray=texture2D(scattered,tc+offset*pixel*3.);
   float w=(1.-smoothstep(.037,.37,abs(z-ray.g)/max(z,.001)))*(1.-dot(offset,offset)*.349);
   f+=w*ray.r;n+=w;
  }
  return f/n;
 }
 vec3 opening(vec2 uv,float z,float jitter){
  vec3 shaft=vec3(0.);
  if(shafts<=.001)return shaft;
  float light=transmission(uv,z);
  float rim=0.;
  if(lightUV.z>.33&&z>2.66){
   vec2 axis=lightUV.xy-uv;
   // Use actual holes between foreground shapes. Ignore samples outside
   // the lens, even on a widescreen display with a low sun off to one side.
   for(int i=0;i<13;i++){
    float u=(float(i)+jitter)*.047;
    vec2 p=uv+axis*u;
    vec2 edge=min(p,1.-p);
    float mask=smoothstep(0.,.044,min(edge.x,edge.y));
    rim+=texture2D(scattered,p).b*mask*(1.-u);
   }
   vec2 tc=axis*vec2(pixel.y/pixel.x,1.);
   rim*=.0125*smoothstep(2.66,11.,z)*exp2(-dot(tc,tc)*4.)*(1.-rain);
  }
  return shafts*sunTint*(light+rim*.86)*(1.-.32*sunrise);
 }
`

