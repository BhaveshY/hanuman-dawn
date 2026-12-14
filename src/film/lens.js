import * as T from 'three'
import {V} from '../math.js'
import {uniform,depthStyle,Light} from './light.js'
import {FrameHistory} from './frame-history.js'
import {scatter,diffuseAir} from './shafts.js'

const vertex=`varying vec2 v;void main(){v=position.xy*.5+.5;gl_Position=vec4(position.xy,0.,1.);}`
const down=`
 varying vec2 v;uniform sampler2D beauty;uniform vec2 pixel;
 void main(){
  vec3 c=vec3(0.);
  float rim=0.;
  for(int j=0;j<4;j++)for(int i=0;i<4;i++){
    vec2 d=(vec2(i,j)-1.5)*pixel;
    vec4 a=texture2D(beauty,v+d);
    c+=min(vec3(19.),a.rgb);
    rim=max(rim,-a.a);
  }
  c*=.0625;
  float l=max(c.r,max(c.g,c.b));
  gl_FragColor=vec4(c*smoothstep(.57,2.,l),rim);
 }
`
const soft=`
 varying vec2 v;uniform sampler2D lower;uniform vec2 pixel;
 void main(){
  vec3 c=vec3(0.);
  for(int i=0;i<12;i++){
   float t=(float(i)+.5)/12.;
   float a=t*28.799;
   c+=texture2D(lower,v+pixel*sqrt(t)*25.*vec2(sin(a),cos(a))).rgb;
  }
  gl_FragColor=vec4(c/12.,1.);
 }
`
const veil=`
 varying vec2 v;uniform vec2 pixel,proj;uniform vec2 clipRange;uniform sampler2D depthMap;
 float zz(vec2 uv){float q=texture2D(depthMap,uv).r;return clipRange.x*clipRange.y/(clipRange.y-q*(clipRange.y-clipRange.x));}
 vec3 at(vec2 uv){float z=zz(uv);return vec3((uv*2.-1.)*proj,-1.)*z;}
 vec3 best(vec3 base,vec2 dir){
  vec3 a=base-at(v-dir),b=at(v+dir)-base;
  return abs(a.z)<abs(b.z)?a:b;
 }
 float roll(vec2 p){return fract(52.982*fract(dot(p,vec2(.06711056,.00583715))));}
 void main(){
  vec3 P=at(v);
  float z=-P.z;
  if(z>38.){gl_FragColor=vec4(1.,z,0.,1.);return;}
  vec3 N=normalize(cross(best(P,vec2(pixel.x*1.41,0.)),best(P,vec2(0.,pixel.y*1.41))));
  float phase=roll(gl_FragCoord.xy)*6.283;
  vec2 q=vec2(cos(phase),sin(phase)),radius=.49*clamp(z*.091,.22,.85)/(proj*z);
  float fog=0.;
  for(int i=0;i<12;i++){
   float k=(float(i)+.9)/12.;
   vec2 tc=v+radius*q*(.011+.86*k*k);
   vec3 diff=at(tc)-P;
   float len=length(diff);
   float vis=max(0.,(dot(N,diff)-.00076*z)/max(.0001,len)-.059);
   fog+=vis*(1.-smoothstep(.0,.63+z*.016,len));
   q=mat2(-.73737,.67549,-.67549,-.73737)*q;
  }
  float k=1.-min(.71,.281*fog)*(1.-smoothstep(17.,38.,z));
  gl_FragColor=vec4(k,z,0.,1.);
 }
`
// Centre-weighted, two-speed eye adaptation in log units. Sampling on
// the GPU keeps the render queue independent from the animation clock.
// Cloud and sky samples have less influence than nearby faces and land.
const meter=`
 uniform sampler2D beauty,depthMap,previous;
 uniform vec2 clipRange;
 uniform float night,period;
 void main(){
  float weight=0.,light=0.,shine=0.;
  for(int j=0;j<10;j++)for(int i=0;i<16;i++){
   vec2 c=vec2(float(i),float(j));
   vec2 jitter=fract(c.yx*vec2(.618,.376)+vec2(.25,.73));
   vec2 uv=(c+.15+.7*jitter)/vec2(16.,10.);
   vec2 off=(uv-vec2(.5,.46))*vec2(1.37,1.);
   float q=texture2D(depthMap,uv).r;
   float z=clipRange.x*clipRange.y/(clipRange.y-q*(clipRange.y-clipRange.x));
   vec3 rgb=texture2D(beauty,uv).rgb;
   float y=dot(rgb,vec3(.2126,.7152,.0722));
   float w=(.22+exp(-dot(off,off)*7.))*(1.-.86*smoothstep(12.,52.,z));
   weight+=w;
   light+=log2(clamp(y,.005,.72))*w;
   shine+=smoothstep(.24,.91,y)*(1.-smoothstep(3.,16.,z))*w;
  }
  float key=light/weight;
  float hot=shine/weight;
  float target=clamp(.24*(mix(-3.83,-5.46,night)-key)-1.4*hot,-.423,.368);
  float old=texture2D(previous,vec2(.5)).r;
  float rate=target<old?3.42:1.55;
  float value=period<0.?target:mix(old,target,1.-exp(-rate*period));
  gl_FragColor=vec4(value,target,exp2(key),hot);
 }
`
const grade=`
 varying vec2 v;
 uniform vec2 pixel,clipRange;
 uniform sampler2D beauty,depthMap,lower,haze,occluded,adapted;
 uniform float occlusion;
 float shade(vec2 uv,float z){
  if(occlusion<.01||z>38.)return 1.;
  float n=.047,total=.047;
  for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){
   vec2 at=uv+vec2(float(i),float(j))*pixel*2.;
   vec2 ambient=texture2D(occluded,at).rg;
   float w=1.-smoothstep(.007,.084,abs(z-ambient.y)/max(z,.001));
   total+=w*ambient.x;n+=w;
  }
  return mix(1.,total/n,occlusion);
 }
 uniform vec3 lightUV;
 uniform float focus,iris,bloom,exposure,vignette,fade,grit,night,frame,shafts;
 ${diffuseAir}
 float yValue(vec3 c){return dot(c,vec3(.2126,.7152,.0722));}
 float zAt(vec2 uv){float q=texture2D(depthMap,uv).r;return (clipRange.x*clipRange.y)/(clipRange.y-q*(clipRange.y-clipRange.x));}
 float random(vec2 p){return fract(52.982*.999*fract(dot(p,vec2(.06711056,.00583715))));}
 vec3 film(vec3 x){
   x=max(x-.003,0.);
   vec3 y=(x*(1.79*x+.17))/(x*(1.72*x+.64)+.24);
   float lum=yValue(y);
   y=mix(vec3(lum),y,1.052-.156*smoothstep(.68,1.,lum));
   return pow(clamp(y,0.,1.),vec3(.4545));
 }
 float eyeLight(vec3 c){return sqrt(max(.000025,yValue(c)));}
 vec3 smoothEdge(vec3 c){
  vec3 a=texture2D(beauty,v+vec2(-.712,-.712)*pixel).rgb;
  vec3 b=texture2D(beauty,v+vec2( .712,-.712)*pixel).rgb;
  vec3 d=texture2D(beauty,v+vec2(-.712, .712)*pixel).rgb;
  vec3 e=texture2D(beauty,v+vec2( .712, .712)*pixel).rgb;
  float A=eyeLight(a),B=eyeLight(b),D=eyeLight(d),E=eyeLight(e),L=eyeLight(c);
  float lo=min(L,min(min(A,B),min(D,E))),hi=max(L,max(max(A,B),max(D,E)));
  float span=hi-lo;
  float strength=smoothstep(.018+.049*hi,.063+.216*hi,span);
  if(strength<.001)return c;
  vec2 tangent=vec2(A+B-D-E,B+E-A-D);
  float slope=max(abs(tangent.x),abs(tangent.y));
  vec2 along=tangent*(.94/(slope+.034))*pixel;
  vec3 edge=.5*(texture2D(beauty,v-along).rgb+texture2D(beauty,v+along).rgb);
  float needle=abs(.25*(A+B+D+E)-L)/max(.001,span);
  float speck=smoothstep(.19,.85,needle);
  vec3 line=mix(c,edge,.381);
  return mix(c,mix(line,(a+b+d+e)*.25,.077+.339*speck),strength*.64);
 }

 // A fixed pupil. Rotating the sample pattern each frame made sunlit
 // flecks crawl even when the child and camera were at rest. The far
 // disc rejects foreground pixels, especially wisps at the hairline.
 vec3 gather(vec3 sharp,float radius,float depth,float veil){
  float z=max(.044,depth);
  float side=(z-focus)/z;
  float fall=1./max(.09,side);
  float turn=random(gl_FragCoord.xy)*.72;
  vec2 dir=vec2(cos(turn),sin(turn));
  vec3 weight=sharp;
  float total=1.;
  int count=radius>3.32?24:12;
  for(int i=0;i<24;i++){
   if(i>=count)break;
   vec2 uv=v+dir*sqrt((float(i)+.69)/float(count))*radius*pixel;
   float at=max(.044,zAt(uv));
   float same=smoothstep(.046,.729,(at-focus)/at*fall);
   float w=side<.0||veil>.06?1.:same;
   weight+=w*texture2D(beauty,uv).rgb;
   total+=w;
   dir=mat2(-.73737,.67549,-.67549,-.73737)*dir;
  }
  return weight/total;
 }
 void main(){
  float rnd=random(gl_FragCoord.xy+frame*.12);
  float z=zAt(v);
  vec4 surface=texture2D(beauty,v);
  float through=surface.a<0.?1.:clamp(surface.a,0.,1.);
  vec3 scene=surface.rgb;
  // Reuse the quarter resolution bloom fetch to mark the tiny
  // region containing a near-lens occluder. Diffuse coverage here
  // so its edge can cross the player without a sharp circular hole.
  vec4 lowerTap=texture2D(lower,v);
  float veil=smoothstep(.013,.606,lowerTap.a);
  // The angle of defocus follows reciprocal depth. At a normal chase
  // distance a limb on the ground plane keeps its grooves while the
  // wall behind it leaves focus. Scale the radius with render height.
  float aperture=mix(1.158,max(3.24,iris),smoothstep(1.418,3.83,iris));
  float diopter=abs(z-focus)/max(.12,z);
  float disc=min(1.,max(.0,diopter-.108)*1.108);
  float aperturePx=.63*aperture*smoothstep(.009,.641,iris)*clamp(1./(810.*pixel.y),.52,1.34);
  float blur=max(aperturePx*disc,veil*3.92);
  if(blur<1.49)scene=smoothEdge(scene);
  if(blur>.53){
   vec3 lens=gather(surface.rgb,blur,z,veil);
   scene=mix(scene,lens,smoothstep(.53,1.49,blur));
  }
  vec2 q=v-.5;
  vec3 glint=lowerTap.rgb;
  vec3 glow=texture2D(haze,v).rgb;
  vec3 distant=vec3(0.);
  for(int i=0;i<7;i++){
    float a=6.283*float(i)/7.;
    distant+=texture2D(haze,v+vec2(cos(a),sin(a))*pixel*46.).rgb;
  }
  vec3 light=glint*.13+glow*.48+distant*(.39/7.);
  float ao=mix(1.,shade(v,z),through*(1.-.387*smoothstep(.93,3.6,blur)));
  vec3 c=scene*vec3(ao,mix(ao,1.,.07),mix(ao,1.,.13))+bloom*light*vec3(1.,.95,.84);
  c+=opening(v,z,rnd)*mix(.55,1.,through);
  c*=exposure*exp2(texture2D(adapted,vec2(.5)).r)*(1.-vignette*dot(q,q));
  c=film(c);
  c=mix(c,c*vec3(.994,1.01,1.019)+vec3(.008,.015,.026),1.-smoothstep(.0,.65,yValue(c)));
  // Lift display midtones after eye adaptation. Roll off all three
  // channels together to keep skin, gold and the rising sun in gamut.
  c*=1.+.125*(1.-smoothstep(.46,1.,max(c.r,max(c.g,c.b))));
  c+=.79*grit*(rnd-.5);
  gl_FragColor=vec4(c*fade,1.);
 }
`
function pass(g,uniforms,fragmentShader){
 const m=new T.ShaderMaterial({vertexShader:vertex,fragmentShader,uniforms,depthTest:false,depthWrite:false})
 const plane=new T.Mesh(g,m);plane.frustumCulled=false
 return plane
}
export class Film {
 constructor(canvas,samples=0){
  // The canvas only receives the final full-screen triangle. All 3D
  // passes keep their own depth attachments, including multisampled HDR.
  const renderer=this.gl=new T.WebGLRenderer({canvas,antialias:false,powerPreference:'high-performance',alpha:false,depth:false,stencil:false})
  renderer.info.autoReset=false
  const ctx=renderer.getContext()
  this.scratch=[ctx.COLOR_ATTACHMENT0,ctx.DEPTH_ATTACHMENT]
  renderer.autoClear=true
  renderer.setClearColor(0x243f58)
  this.scene=new T.Scene()
  // The valley root stays at identity. Rebuilding it would force every
  // baked sector to recompute its world matrix on every frame.
  this.scene.matrixAutoUpdate=false
  this.light=new Light()
  const camera=this.camera=new T.PerspectiveCamera(51,1.7778,.035,550)
  this.flat=new T.Camera()
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute([-1,-1,0,3,-1,0,-1,3,0],3))
  const depth=new T.DepthTexture(16,16,T.UnsignedIntType)
  this.sceneTarget=new T.WebGLRenderTarget(16,16,{...depthStyle,depthBuffer:true,depthTexture:depth,samples:Math.max(0,Math.min(4,Math.trunc(samples)||0))})
  this.half=new T.WebGLRenderTarget(4,4,depthStyle)
  this.blur=new T.WebGLRenderTarget(2,2,depthStyle)
  this.halo=new T.WebGLRenderTarget(2,2,depthStyle)
  this.ao=new T.WebGLRenderTarget(2,2,{...depthStyle,format:T.RGFormat,minFilter:T.NearestFilter,magFilter:T.NearestFilter})
  const pixel={...depthStyle,minFilter:T.NearestFilter,magFilter:T.NearestFilter}
  this.meter=new T.WebGLRenderTarget(1,1,pixel)
  this.lastMeter=new T.WebGLRenderTarget(1,1,pixel)
  this.stamp=null
  const u=this.post={
   previous:uniform(null),adapted:uniform(null),period:uniform(-1),
   occluded:uniform(this.ao.texture),occlusion:uniform(.92),proj:uniform(new T.Vector2()),
   pixel:uniform(new T.Vector2()),clipRange:uniform(new T.Vector2(camera.near,camera.far)),beauty:uniform(this.sceneTarget.texture),depthMap:uniform(depth),lower:uniform(this.half.texture),haze:uniform(this.blur.texture),
   focus:uniform(4),iris:uniform(0),bloom:uniform(.14),exposure:uniform(1),vignette:uniform(.68),grit:uniform(.009),
   lightUV:uniform(V()),fade:uniform(1),night:this.light.u.night,frame:uniform(0),shafts:uniform(1.),
   scattered:uniform(this.halo.texture),sunTint:uniform(V()),sunrise:this.light.u.dawn,rain:this.light.u.weather
  }
  this.meterPass=pass(g,u,meter)
  this.haloPass=pass(g,{...u,...this.light.u,worldEye:uniform(camera.matrixWorld)},scatter)
  this.shadowPass=pass(g,u,veil)
  this.first=pass(g,u,down);this.second=pass(g,u,soft);this.output=pass(g,u,grade)
  this.history=new FrameHistory(this,g,pass)
  this.setSize()
  this.presentations=0
 }
 setSize(w=innerWidth,h=innerHeight,scale=1){
  // Set the budget in physical pixels so a HiDPI canvas can use the
  // whole display without stretching an 810p image across it.
  const native=Math.min(devicePixelRatio,3)
  const full=Math.sqrt((1920*1080)/(w*h))
  const pixelRatio=Math.min(native,Math.min(native,full)*scale)
  const ww=Math.max(2,Math.round(w*pixelRatio)),hh=Math.max(2,Math.round(h*pixelRatio))
  this.camera.aspect=w/h;this.camera.updateProjectionMatrix()
  // Safari sends resize events when browser controls change state.
  // Never recreate an identical backing store or clear valid history.
  if(this.post.pixel.value.x===1/ww&&this.post.pixel.value.y===1/hh)return
  this.gl.setSize(ww,hh,false)
  this.sceneTarget.setSize(ww,hh);this.half.setSize(Math.ceil(ww/4),Math.ceil(hh/4));this.blur.setSize(Math.ceil(ww/8),Math.ceil(hh/8))
  this.ao.setSize(Math.ceil(ww/2),Math.ceil(hh/2))
  this.halo.setSize(Math.ceil(ww/3),Math.ceil(hh/3))
  this.post.pixel.value.set(1/ww,1/hh)
  this.history.resize(ww,hh)
 }
 // Linking shaders alone leaves the first real skin, cloth and hair
 // draws to the orchard. Warm both render formats behind the loader.
 warmActor(root){
  const {gl,sceneTarget,water}=this
  const camera=this.camera.clone(),before=gl.getRenderTarget()
  const visible=root.visible
  camera.position.copy(root.position).add(V(0,1.1,4))
  camera.lookAt(root.position.x,root.position.y+.9,root.position.z)
  try{
   root.visible=true
   root.updateMatrixWorld(true)
   gl.setRenderTarget(sceneTarget)
   gl.render(root,camera)
   this.releaseSamples()
   gl.setRenderTarget(water.mirror.layer)
   gl.render(root,camera)
  }finally{
   root.visible=visible
   gl.setRenderTarget(before)
  }
 }
 bind(cast){
  this.cast=cast;this.history.bind(cast)
  // Three updates each skeleton once per render(), but shadows, water
  // and colour all draw the same pose. Share the upload only inside
  // photograph(). Standalone draws (including the tear mask) stay live.
  const seen=new Set()
  this.poseNumber=0
  this.scene.traverse(mesh=>{
   const rig=mesh.skeleton
   if(!mesh.isSkinnedMesh||seen.has(rig))return
   seen.add(rig)
   const update=rig.update.bind(rig)
   let last=-1
   rig.update=()=>{
    if(this.inPhoto&&last===this.poseNumber)return
    update()
    if(this.inPhoto)last=this.poseNumber
   }
  })
 }
 draw(time,subject,force=false){
  const {scene,gl,light,camera,post}=this
  light.u.seconds.value=time;light.u.hero.value.copy(subject)
  gl.info.reset()
  camera.updateMatrixWorld()
  const dir=light.u.sunlight.value
  const loc=post.lightUV.value.copy(camera.position).addScaledVector(dir,300).project(camera)
  loc.set(.5+.5*loc.x,.5+.5*loc.y,camera.getWorldDirection(V()).dot(dir))
  // No pose changes between the sun, foliage and colour passes.
  // Compute one set of scene matrices and use it for all three.
  const auto=scene.matrixWorldAutoUpdate
  // Update whole visible rigs, including bones hidden from the lens.
  // Offstage roots rejoin on their first visible frame. Fixed sector
  // leaves need work only when their local transform changes.
  if(auto)for(const obj of scene.children){
   if(!obj.visible)continue
   if(obj.matrixAutoUpdate||obj.matrixWorldNeedsUpdate||obj.children.length)obj.updateMatrixWorld()
  }
  this.fitCast?.()
  light.updateCast(this.cast,camera)
  this.history.begin(camera,this.cast,time,force)
  this.poseNumber++
  this.inPhoto=true
  try{this.photograph(time,subject,force,auto)}
  finally{this.inPhoto=false;this.history.restore(camera)}
 }
 photograph(time,subject,force,auto){
  const {scene,gl,light,camera,post}=this
  post.frame.value=this.presentations%17
  post.clipRange.value.set(camera.near,camera.far)
  const f=Math.tan(camera.fov*Math.PI/360)
  post.proj.value.set(f*camera.aspect,f)
  const target=this.sceneTarget
  const wet=this.water?.inView()
  const defer=target.samples>0&&this.atmosphere&&!wet&&
   !gl.extensions.has('WEBGL_multisampled_render_to_texture')
  scene.matrixWorldAutoUpdate=false
  try{
   light.shadow(gl,scene,camera,subject,force,this.standView)
   this.grassView?.prepare(camera)
   this.gardenView?.(camera,light.u.breeze.value)
   this.standView?.prepare(camera,light)
   gl.setRenderTarget(target)
   // Three r187 binds the multisample framebuffer above and resolves it
   // after *each* render(). On dry land the next draw blends into that
   // same buffer. Keep all samples alive and resolve once after the air.
   // Water samples the intermediate image. Clouds depth-test in place.
   const samples=target.samples
   if(defer)target.samples=0
   try{gl.render(scene,camera)}
   finally{target.samples=samples}
  }finally{
   this.standView?.restore()
   scene.matrixWorldAutoUpdate=auto
  }
  // Keep the translucent draws separate to preserve their order.
  // On wet ground the reflection and veil use their own targets.
  // On dry ground the samples stay live through the last air draw.
  if(wet)this.releaseSamples()
  const final=wet?this.water.draw():target
  this.cloudbank?.draw(final,false,defer)
  this.atmosphere?.draw(gl,camera,final)
  if(!wet)this.releaseSamples()
  this.sample?.scene(wet)
  this.resolve(final,time,force,true)
 }
 releaseSamples(){
  const {gl,sceneTarget}=this
  // Three r187 binds the separate MSAA framebuffer again after
  // resolving both textures. Never invalidate render-to-texture.
  if(!sceneTarget.samples||!gl.properties.get(sceneTarget).__webglMultisampledFramebuffer)return
  const ctx=gl.getContext()
  ctx.invalidateFramebuffer(ctx.DRAW_FRAMEBUFFER,this.scratch)
 }
 // The shadow theatre fills the lens for most of the telling. It has
 // its own source of light but shares exposure, bloom and colour response.
 print(mesh,time,force=false){
  const {gl,post}=this
  const iris=post.iris.value,shafts=post.shafts.value,ao=post.occlusion.value
  post.iris.value=0;post.shafts.value=0;post.occlusion.value=0
  gl.info.reset()
  gl.setRenderTarget(this.sceneTarget)
  gl.render(mesh,this.flat)
  post.frame.value=this.presentations%17
  this.history.clear()
  this.releaseSamples()
  this.resolve(this.sceneTarget,time,force,false)
  post.iris.value=iris;post.shafts.value=shafts;post.occlusion.value=ao
 }
 resolve(final,time,force,spatial){
  const {gl,post,light}=this
  post.beauty.value=final.texture
  post.depthMap.value=final.depthTexture
  post.period.value=force||this.stamp==null||time<this.stamp?-1:Math.min(.5,time-this.stamp)
  this.stamp=time
  const old=this.meter;this.meter=this.lastMeter;this.lastMeter=old
  post.previous.value=old.texture
  gl.setRenderTarget(this.meter);gl.render(this.meterPass,this.flat)
  post.adapted.value=this.meter.texture
  if(post.shafts.value>0){
   post.sunTint.value.copy(light.u.noon.value).multiplyScalar(.365).addScaledVector(light.u.ember.value,.136)
   gl.setRenderTarget(this.halo);gl.render(this.haloPass,this.flat)
  }
  if(post.occlusion.value>0){
   gl.setRenderTarget(this.ao);gl.render(this.shadowPass,this.flat)
  }
  gl.setRenderTarget(this.half);gl.render(this.first,this.flat)
  gl.setRenderTarget(this.blur);gl.render(this.second,this.flat)
  if(spatial)this.history.present(gl,this.output,this.flat,time)
  else{gl.setRenderTarget(null);gl.render(this.output,this.flat)}
  this.presentations++
 }
}
