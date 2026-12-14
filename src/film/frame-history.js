// Subpixel reconstruction of the 3D view only. Overlay type and the
// flat shadow theatre are drawn without temporal filtering.
import * as T from 'three'
import {uniform,depthStyle} from './light.js'

const shader=`
 varying vec2 v;
 uniform sampler2D presentFrame,priorFrame,depthMap;
 uniform vec2 jitter,pixel,cuts;
 uniform float reset;
 uniform mat4 unproject,projectOld,oldHead[3];
 uniform vec4 centre[3],feet[3];
 uniform vec3 delta[3];

 // Reproject with a reduced cubic kernel. The signed outer weights
 // preserve fine detail on faces and threading during slow camera moves.
 // The depth used to validate the history is always the central sample.
 vec3 reproject(vec2 uv){
  vec2 texel=uv/pixel-.5;
  vec2 start=floor(texel),f=texel-start,g=1.-f;
  vec2 a=-.44*f*g*g,d=-.44*g*f*f;
  vec2 b=g*g*(1.+2.*f)-d,c=f*f*(1.+2.*g)-a;
  vec2 mid=b+c,origin=(start+.5)*pixel;
  vec2 p=origin+c/mid*pixel;
  vec3 r=texture2D(priorFrame,p).rgb*(mid.x*mid.y);
  r+=(texture2D(priorFrame,vec2(origin.x-pixel.x,p.y)).rgb*a.x+
      texture2D(priorFrame,vec2(origin.x+2.*pixel.x,p.y)).rgb*d.x)*mid.y;
  r+=(texture2D(priorFrame,vec2(p.x,origin.y-pixel.y)).rgb*a.y+
      texture2D(priorFrame,vec2(p.x,origin.y+2.*pixel.y)).rgb*d.y)*mid.x;
  return r/(mid.x+mid.y-mid.x*mid.y);
 }
 vec3 clipBox(vec3 c,vec3 centre,vec3 halfExtent){
  vec3 difference=c-centre;
  vec3 rate=abs(difference)/max(vec3(.002),halfExtent);
  return centre+difference/max(1.,max(rate.x,max(rate.y,rate.z)));
 }
 void main(){
  float z=texture2D(depthMap,v).r;
  float metres=(cuts.x*cuts.y)/(cuts.y-z*(cuts.y-cuts.x));
  vec3 sample0=texture2D(presentFrame,v).rgb;
  vec3 aligned=texture2D(presentFrame,v+jitter).rgb;
  if(reset>.5){gl_FragColor=vec4(aligned,metres);return;}
  vec4 world=unproject*vec4(2.*v-1.,2.*z-1.,1.);
  vec3 point=world.xyz/world.w;
  vec3 previous=point;
  float body=0.;
  // The hero moves several metres per second even though the lens
  // holds him still in the frame. Pull him along with his own root.
  vec3 shift=vec3(0.);
  for(int i=0;i<3;i++){
   vec3 local=point-feet[i].xyz;
   float height=feet[i].w;
   float width=.143+.185*height;
   if(local.y<=.016||local.y>1.13*height||max(abs(local.x),abs(local.z))>width+.001)continue;
   float nearBody=(1.-smoothstep(width*.66,width,length(local.xz)))*
      smoothstep(.016,.14,local.y)*(1.-smoothstep(.991,1.129,local.y/height));
   if(nearBody>body){shift=delta[i];body=nearBody;}
  }
  previous+=shift*body;
  // An embrace can put two actors in the same column. A newly
  // exposed cheek follows just one head, never both velocities.
  float face=0.;
  for(int i=0;i<3;i++){
   vec3 gap=abs(point-centre[i].xyz);
   if(max(gap.x,max(gap.y,gap.z))>centre[i].w+.001)continue;
   float head=1.-smoothstep(.68,1.,length(gap)/centre[i].w);
   if(head>face){previous=mix(point+shift*body,(oldHead[i]*vec4(point,1.)).xyz,head);face=head;}
  }
  body*=1.-.91*face;
  vec4 clip=projectOld*vec4(previous,1.);
  vec2 uv=clip.xy/max(.001,clip.w)*.5+.5;
  float jump=length((uv-v)/pixel);
  if(clip.w<=0.||jump>49.||uv.x<0.||uv.x>1.||uv.y<0.||uv.y>1.){
   gl_FragColor=vec4(aligned,metres);return;
  }
  vec4 history=texture2D(priorFrame,uv);
  // Reject uncovered surfaces before comparing neighbourhood colours.
  float displace=abs(clip.w-history.a)/max(.21,clip.w);
  float support=1.-smoothstep(.003,.019,displace);
  // Quadratic resampling over the very same neighbourhood used for
  // disocclusion. Simple bilinear reconstruction softened moving beadwork.
  vec2 phase=jitter/pixel;
  vec2 sqPhase=phase*phase;
  vec3 wx=vec3(.5*(sqPhase.x-phase.x),1.-sqPhase.x,.5*(sqPhase.x+phase.x));
  vec3 wy=vec3(.5*(sqPhase.y-phase.y),1.-sqPhase.y,.5*(sqPhase.y+phase.y));
  vec3 outline=sample0*wx.y*wy.y;
  vec3 mu=sample0,energy=mu*mu,lo=mu,hi=mu;
  for(int j=-1;j<2;j++)for(int i=-1;i<2;i++){
   if(i==0&&j==0)continue;
   vec3 rgb=texture2D(presentFrame,v+vec2(i,j)*pixel).rgb;
   mu+=rgb;energy+=rgb*rgb;
   outline+=rgb*wx[i+1]*wy[j+1];
   lo=min(lo,rgb);hi=max(hi,rgb);
  }
  mu*=1./9.;
  vec3 sigma=sqrt(max(vec3(.000005),energy/9.-mu*mu));
  float nearRange=1.-smoothstep(2.92,7.36,metres);
  aligned=mix(aligned,clamp(outline,lo,hi),.38+.364*nearRange);
  vec3 band=sigma*(1.24-.403*body)+.002;
  lo=max(lo-.002,mu-band);hi=min(hi+.002,mu+band);
  vec3 past=history.rgb;
  if(support>0.)past=clipBox(reproject(uv),.5*(lo+hi),.5*(hi-lo));
  float change=length((history.rgb-past)/(sigma+.034));
  float hold=(.69-.237*body)*support*(1.-.73*smoothstep(.22,2.411,change));
  hold*=1.-.524*smoothstep(1.5,20.,jump);
  vec3 now=mix(aligned,sample0,smoothstep(.158,.676,hold)*.63);
  // Restore only the contrast lost during subpixel alignment. Limit
  // it to the actual range of nearby colours to avoid bright outlines.
  float detail=.174+.171*nearRange;
  now+=clamp((now-mu)*detail,min(vec3(0.),lo-now),max(vec3(0.),hi-now));
  gl_FragColor=vec4(mix(now,past,hold),metres);
 }
`
const display='varying vec2 v; uniform sampler2D image;void main(){gl_FragColor=vec4(texture2D(image,v).rgb,1.);}'
const phase=[[-.375,.125],[.125,-.375],[.375,.375],[-.125,-.125],[-.375,-.375],[.125,.125],[.375,-.125],[-.125,.375]]

const vectorSet=(type=T.Vector3)=>Array.from({length:3},()=>new type())
const nowhere=1e5

// Source is already display-referred. History keeps linear depth in its
// fourth channel, so a moving silhouette can uncover clean background.
export class FrameHistory {
 constructor(film,geometry,pass){
  const make=()=>new T.WebGLRenderTarget(1,1,depthStyle)
  this.source=make();this.last=make();this.dest=make()
  this.positions=vectorSet()
  this.heads=vectorSet(T.Matrix4)
  this.people=[null,null,null]
  this.old=[null,null,null]
  this.projection=new T.Matrix4();this.inverse=new T.Matrix4();this.vp=new T.Matrix4()
  this.eye=new T.Vector3();this.forward=new T.Vector3();this.direction=new T.Vector3()
  const u=this.u={
   presentFrame:uniform(this.source.texture),priorFrame:uniform(null),depthMap:film.post.depthMap,
   cuts:film.post.clipRange,pixel:film.post.pixel,jitter:uniform(new T.Vector2()),reset:uniform(1),
   unproject:uniform(new T.Matrix4()),projectOld:uniform(new T.Matrix4()),oldHead:uniform(vectorSet(T.Matrix4)),
   centre:uniform(vectorSet(T.Vector4)),feet:uniform(vectorSet(T.Vector4)),delta:uniform(vectorSet())
  }
  this.frame=pass(geometry,u,shader)
  this.show=pass(geometry,{image:uniform(null)},display)
  this.clear()
 }
 clear(){this.clock=null;this.step=0;this.old.fill(null)}
 resize(w,h){
  if(w===this.source.width&&h===this.source.height)return
  this.source.setSize(w,h);this.dest.setSize(w,h);this.last.setSize(w,h)
  this.clear()
 }
 // The child's face gets its own reprojection. Fill the other two
 // slots from actors near the lens. Stable identities matter when two
 // runners pass, so an exchanged slot never inherits another pose.
 pose(cast,camera){
  const a=this.people,u=this.u
  a[0]=cast?.hero??null;a[1]=null;a[2]=null
  if(cast){
   let d1=144,d2=144
   for(const person of this.support){
    if(!person.root.visible)continue
    const d=person.root.position.distanceToSquared(camera.position)
    if(d<d1){a[2]=a[1];d2=d1;a[1]=person;d1=d}
    else if(d<d2){a[2]=person;d2=d}
   }
   if(a[2]&&(a[2]===this.old[1]||a[1]===this.old[2])){
    const other=a[1];a[1]=a[2];a[2]=other
   }
  }
  for(let i=0;i<3;i++){
   const p=a[i],foot=u.feet.value[i],c=u.centre.value[i],matrix=u.oldHead.value[i]
   const same=this.old[i]===p
   this.old[i]=p
   if(!p||!p.root.visible){
    foot.set(nowhere,nowhere,nowhere,1);c.set(nowhere,nowhere,nowhere,1)
    matrix.identity();this.old[i]=null
    continue
   }
   const at=p.root.position,head=p.b.head.matrixWorld
   foot.set(at.x,at.y,at.z,p.height)
   if(same)u.delta.value[i].subVectors(this.positions[i],at)
   else u.delta.value[i].setScalar(0)
   this.positions[i].copy(at)
   c.set(0,i===0?.109:.079,.018,1).applyMatrix4(head)
   c.w=i===0?.223:Math.min(.244,.13+.06*p.height)
   if(same)matrix.copy(head).invert().premultiply(this.heads[i])
   else matrix.identity()
   this.heads[i].copy(head)
  }
 }
 bind(cast){
  this.support=[cast.ma,cast.father,...cast.troop]
  this.clear()
 }
 begin(camera,cast,time,force){
  const {u,projection,vp}=this
  projection.copy(camera.projectionMatrix)
  this.inverse.copy(camera.projectionMatrixInverse)
  vp.multiplyMatrices(projection,camera.matrixWorldInverse)
  u.unproject.value.copy(vp).invert()
  camera.getWorldDirection(this.direction)
  const dt=time-this.clock
  const clear=force||this.clock==null||dt>.092||dt<.00001||
   camera.position.distanceToSquared(this.eye)>.64||this.forward.dot(this.direction)<.969
  this.eye.copy(camera.position);this.forward.copy(this.direction)
  const jitter=u.jitter.value
  if(clear){this.step=0;jitter.set(0,0)}
  else jitter.fromArray(phase[this.step++%phase.length]).multiplyScalar(.628).multiply(u.pixel.value)
  u.reset.value=+clear
  this.pose(cast,camera)
  camera.projectionMatrix.elements[8]-=2*jitter.x
  camera.projectionMatrix.elements[9]-=2*jitter.y
  camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert()
 }
 restore(camera){
  camera.projectionMatrix.copy(this.projection)
  camera.projectionMatrixInverse.copy(this.inverse)
 }
 present(gl,output,flat,time){
  gl.setRenderTarget(this.source);gl.render(output,flat)
  this.u.priorFrame.value=this.last.texture
  gl.setRenderTarget(this.dest);gl.render(this.frame,flat)
  this.show.material.uniforms.image.value=this.dest.texture
  gl.setRenderTarget(null);gl.render(this.show,flat)
  const old=this.last;this.last=this.dest;this.dest=old
  this.u.projectOld.value.copy(this.vp)
  this.clock=time
 }
 dispose(){
  this.frame.material.dispose();this.show.material.dispose()
  this.source.dispose();this.last.dispose();this.dest.dispose()
 }
}

