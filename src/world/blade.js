import * as T from 'three'
import {Form} from '../form.js'
import {PI,abs,sin,V} from '../math.js'
import {common,shadow} from '../film/light.js'

// Model a small curled lanceolate leaf in units of its length. The
// midrib, folded edge and stem have a silhouette even at grazing angles.
function blade(){
 const f=new Form()
 f.grid(4,9,(u,t)=>{
  const x=2*u-1,w=Math.pow(Math.max(.0001,sin(PI*Math.pow(t,.827))),.782)
  const tip=(t-.47)**2,fold=x*x*(.049-.03*t)
  const h=.11*tip+w*(fold+.032*x*(t-.53))+.006*(1.-abs(x))
  return {p:V(x*.188*w+.027*sin(t*4.41),h,t-.5)}
 },true)
 f.grid(1,2,(u,t)=>({p:V((u-.5)*(.008+.015*t),.021+.031*(1.-t)**2,t*.157-.624),uv:[u,-.9]}),true)
 return f.geometry()
}
export const commonBlade=`
 attribute vec4 origin,vein,petiole;
 varying vec2 grainUV;
 varying vec3 vP,pigment;
 varying float shade;
 vec3 leaf(){
  grainUV=uv;
  pigment=vein.rgb;
  shade=petiole.w;
  vec3 local=position;
  local.x*=vein.w;
  local.y*=petiole.x;
  return local*origin.w;
 }
`
const surface=common+shadow+`
 varying vec2 grainUV;
 varying vec3 vP,pigment;
 varying float shade;
 void main(){
  vec3 a=dFdx(vP),b=dFdy(vP);
  vec3 N=normalize(cross(a,b));
  vec3 eye=normalize(cameraPosition-vP);
  vec2 q=vec2(abs(grainUV.x-.5)*2.,grainUV.y);
  vec3 raw=field(vec2(q.x*9.,q.y*26.)+pigment.xy*181.);
  float grain=sin((q.y-q.x*(.082+.113*q.y)-q.x*q.x*.026)*85.);
  float vane=smoothstep(.841,.994,grain);
  float spine=1.-smoothstep(.0,.043+.033*(1.-q.y),q.x);
  float bruise=smoothstep(.68,.918,raw.r+.19*raw.g);
  float curled=smoothstep(.68,1.,q.x);
  vec3 bark=mix(pigment*.27,vec3(.39,.159,.024),.52);
  vec3 base=pigment*(.845+.27*raw.b+.1*vane-.28*curled-.511*bruise);
  base=mix(base,vec3(.91,.646,.197),spine*.49);
  if(q.y<0.)base=bark;
  float hill=clamp(N.y*.69+.34,.0,1.);
  vec2 s=inLight(vP,N);
  vec3 direct=noon*s.x*s.y;
  vec3 R=normalize(eye+sunlight);
  float su=clamp(dot(N,sunlight),.0,1.);
  float through=max(.0,-dot(N,sunlight));
  float shine=max(.0,dot(R,N));
  vec3 light=skyLight*(.3+.49*hill)+earthLight*(.51-.36*hill);
  vec3 rgb=base*(light+direct*(.112+.86*su+.32*through));
  #ifdef AFLOAT
   float edge=pow(1.-max(.0,dot(N,eye)),4.);
   rgb=mix(rgb,skyLight*vec3(.61,.71,.67),.038+.28*edge);
   rgb+=direct*.48*pow(shine,87.);
  #else
   rgb+=direct*.112*pow(shine,33.);
  #endif
  gl_FragColor=vec4(air(rgb*shade*contact(vP),vP),1.);
 }
`
export function litter(parent,n,uniforms,vertexShader,water=false){
 const geo=new T.InstancedBufferGeometry().copy(blade())
 const fields=['origin','vein','petiole'].map(k=>{
  const attr=new T.InstancedBufferAttribute(new Float32Array(4*n),4)
  attr.setUsage(T.DynamicDrawUsage)
  geo.setAttribute(k,attr)
  return attr
 })
 geo.instanceCount=0
 const material=new T.ShaderMaterial({vertexShader,fragmentShader:surface,uniforms,side:T.DoubleSide,defines:water?{AFLOAT:1}:{}})
 const mesh=new T.Mesh(geo,material)
 mesh.name=water?'Along the current':'Leaves underfoot'
 mesh.frustumCulled=false
 parent.add(mesh)
 return {mesh,geo,fields,show(count){
  mesh.visible=!!count
  geo.instanceCount=count
  if(count)for(const attr of fields){
   attr.clearUpdateRanges();attr.addUpdateRange(0,4*count);attr.needsUpdate=true
  }
 }}
}

