import * as T from 'three'
import {sqrt,floor,rand,clamp} from '../math.js'
import {uniform,depthStyle,common} from '../film/light.js'

// A small, periodic three-dimensional field of billows and eroding cells.
// It is rebuilt from the seed once. The camera can fly over and around the
// clouds without rotating a stack of painted cards toward the eye.
function billows(){
 const n=48,bytes=new Uint8Array(2*n*n*n),rng=rand(8218)
 for(const [ch,k] of [5,11].entries()){
  const nodes=Float32Array.from({length:3*k*k*k},()=>rng(.068,.932))
  const s=k/n
  let out=ch
  for(let z=0;z<n;z++)for(let y=0;y<n;y++)for(let x=0;x<n;x++){
   const X=x*s,Y=y*s,Z=z*s
   const fx=floor(X),fy=floor(Y),fz=floor(Z)
   let d1=2.2,d2=4.4
   for(let h=fz-1;h<=fz+1;h++){
    for(let j=fy-1;j<=fy+1;j++){
     const l=((h+k)%k*k+(j+k)%k)*k
     for(let i=fx-1;i<=fx+1;i++){
      const index=(l+(i+k)%k)*3
      const u=X-i-nodes[index],v=Y-j-nodes[index+1],w=Z-h-nodes[index+2]
      const d=u*u+v*v+w*w
      if(d<d1){d2=d1;d1=d}else if(d<d2)d2=d
     }
    }
   }
   bytes[out]=255*clamp(1.11-sqrt(d1)*1.21+.047*sqrt(d2))
   out+=2
  }
 }
 const tex=new T.Data3DTexture(bytes,n,n,n)
 tex.format=T.RGFormat;tex.type=T.UnsignedByteType
 tex.minFilter=tex.magFilter=T.LinearFilter
 tex.wrapS=tex.wrapT=tex.wrapR=T.RepeatWrapping
 tex.unpackAlignment=1;tex.needsUpdate=true
 return tex
}
const vertex=`
 varying vec2 uv0;
 void main(){uv0=position.xy*.5+.5;gl_Position=vec4(position.xy,0.,1.);}
`
const integrate=common+`
 varying vec2 uv0;
 uniform highp sampler3D billows;
 uniform sampler2D vapour;
 uniform mat4 worldFromCamera;
 uniform vec2 proj;
 uniform vec3 eye;
 uniform float atmosphere;
 // The last platform stands 128 m above the valley. Higher islands in
 // the cloud layer rim a clear well around the tree and its crown.
 float mass(vec3 p){
  vec3 advect=p+vec3(.62*seconds,0.,.124*seconds);
  vec2 flatP=advect.xz*.00167;
  vec3 a=textureLod(vapour,flatP,0.).rgb;
  vec2 billow=textureLod(billows,advect*.00725,0.).rg;
  vec2 edge=textureLod(billows,advect*.0241,0.).rg;
  float dome=84.2+24.*a.r+17.1*billow.r+7.13*billow.g+3.1*edge.r+1.86*edge.g;
  float well=1.-smoothstep(26.,59.,length(p.xz-vec2(335.,6.)));
  dome-=well*32.;
  float slope=smoothstep(68.,84.,p.y);
  return min(1.,(dome-p.y)*.141)*slope;
 }
 void main(){
  vec3 raw=mat3(worldFromCamera)*vec3((uv0*2.-1.)*proj,-1.);
  vec3 ray=normalize(raw);
  gl_FragDepth=1.;gl_FragColor=vec4(0.);
  if(eye.y>128.&&ray.y>-.005)return;
  float dy=abs(ray.y)<.0002?.0002:ray.y;
  float bottom=(68.-eye.y)/dy,top=(130.-eye.y)/dy;
  float start=max(2.4,min(bottom,top));
  float end=min(479.,max(bottom,top));
  if(start>=end)return;
  float len=end-start;
  // Fixed screen-space stratification keeps the output steady on a
  // paused frame. The actual density remains anchored in world space.
  float jitter=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
  float facing=max(0.,dot(ray,sunlight));
  vec3 phase=ember*(.041+pow(facing,8.)*.61);
  vec3 dim=mix(vec3(.057,.071,.207),vec3(.056,.076,.187),dawn);
  vec3 fill=dim*.77+skyLight*vec3(.19,.178,.27);
  vec3 direct=noon*vec3(.357,.399,.54)+.08*skyLight+phase;
  vec3 sun=normalize(vec3(sunlight.x,max(.16,sunlight.y+.05),sunlight.z));
  vec3 accumulation=vec3(0.);
  float trans=1.,hit=0.;
  // Skip clear air above the upper envelope and resolve the first few
  // metres within a cloud more finely. An even kilometre-wide step
  // left conspicuous horizontal bands below a fast-moving camera.
  float remaining=start;
  for(int i=0;i<58;i++){
   if(remaining>end||trans<.011)break;
   float dt=.85+remaining*.0148;
   float t=remaining+dt*jitter;
   vec3 p=eye+ray*t;
   float density=mass(p);
   remaining+=dt;
   if(density<.001){
    remaining+=min(7.7,max(.0,-density-.084)*2.29);
    continue;
   }
   float opacity=1.-exp(-density*.198*dt);
   float path=max(0.,mass(p+sun*4.2));
   float farPath=max(0.,mass(p+sun*13.9));
   float warm=smoothstep(78.,120.,p.y);
   float shadow=exp(-max(0.,path*1.15+farPath*.84+density*.69)*1.93);
   float amount=trans*opacity;
   vec3 light=fill*(.43+.64*warm)+direct*shadow*(.38+.72*warm);
   float fabric=1.-exp(-density*3.36);
   vec3 crown=ember*max(.0,shadow-density*.22)*(.32+.66*facing);
   light+=crown*(1.-fabric)*warm;
   light+=phase*exp(-density*3.3)*.21;
   light=mix(light,airColor*.68+phase*.56,smoothstep(90.,369.,t)*.67);
   accumulation+=light*amount;
   hit+=amount*t;trans*=1.-opacity;
   if(trans<.011)break;
  }
  float alpha=1.-trans;
  if(alpha<.001)return;
  gl_FragDepth=clamp(hit/(alpha*length(raw)*550.),.0001,.998);
  gl_FragColor=vec4(accumulation,alpha)*atmosphere;
 }
`
const settle=`
 varying vec2 uv0;
 uniform sampler2D fogBank,cloudZ;
 uniform vec2 clipRange;
 void main(){
  vec2 dx=.793/vec2(textureSize(fogBank,0));
  vec4 pigment=texture2D(fogBank,uv0)*.32;
  pigment+=.17*(texture2D(fogBank,uv0+dx)+texture2D(fogBank,uv0-dx)+
     texture2D(fogBank,uv0+vec2(dx.x,-dx.y))+texture2D(fogBank,uv0+vec2(-dx.x,dx.y)));
  if(pigment.a<.004)discard;
  float z=max(.18,texture2D(cloudZ,uv0).r*550.);
  gl_FragDepth=(clipRange.y-clipRange.x*clipRange.y/z)/(clipRange.y-clipRange.x);
  gl_FragColor=pigment;
 }
`
export class Cloudbank{
 constructor(film){
  this.film=film
  const depth=new T.DepthTexture(2,2,T.UnsignedIntType)
  this.layer=new T.WebGLRenderTarget(2,2,{...depthStyle,depthBuffer:true,depthTexture:depth})
  const u=this.uniforms={...film.light.u,proj:film.post.proj,clipRange:film.post.clipRange,
   worldFromCamera:uniform(film.camera.matrixWorld),eye:uniform(film.camera.position),billows:uniform(billows()),
   atmosphere:uniform(0),fogBank:uniform(this.layer.texture),cloudZ:uniform(depth)}
  this.clouds=new T.Mesh(film.output.geometry,new T.ShaderMaterial({
   uniforms:u,vertexShader:vertex,fragmentShader:integrate,depthFunc:T.AlwaysDepth,depthTest:true,depthWrite:true
  }))
  this.over=new T.Mesh(film.output.geometry,new T.ShaderMaterial({uniforms:u,vertexShader:vertex,fragmentShader:settle,
   depthTest:true,depthWrite:false,transparent:true,blending:T.CustomBlending,blendSrc:T.OneFactor,blendDst:T.OneMinusSrcAlphaFactor}))
  this.clouds.frustumCulled=this.over.frustumCulled=false
  film.cloudbank=this
 }
 draw(final,force=false,defer=false){
  const {layer,film,uniforms:u}=this,{camera,gl,flat}=film
  const visibility=clamp((camera.position.y-85)/14)
  if(visibility<=0&&!force)return
  u.atmosphere.value=visibility
  const w=Math.ceil(final.width*.47),h=Math.ceil(final.height*.47)
  if(layer.width!==w||layer.height!==h)layer.setSize(w,h)
  gl.setRenderTarget(layer)
  gl.render(this.clouds,flat)
  gl.setRenderTarget(final)
  const clear=gl.autoClear;gl.autoClear=false
  // Bind the multisample surface first. The veil will resolve it.
  const samples=final.samples
  if(defer)final.samples=0
  try{gl.render(this.over,flat)}finally{gl.autoClear=clear;final.samples=samples}
 }
}

