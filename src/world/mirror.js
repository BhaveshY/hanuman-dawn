import * as T from 'three'
import {V,UP,clamp,ramp} from '../math.js'
import {CAST,depthStyle,uniform} from '../film/light.js'
import {bank,pond} from '../play/land.js'

const BANK=4
// Invert both world height and camera up. The reflected basis is still
// right handed, including when the lens has rolled on a rope swing.
export function reflectCamera(view,mirror,h,overscan=.897){
 const e=mirror.matrixWorld.copy(view.matrixWorld).elements
 for(const i of [1,5,9,13])e[i]=-e[i]
 e[13]+=2*h
 for(const i of [4,5,6])e[i]=-e[i]
 mirror.matrixWorldInverse.copy(mirror.matrixWorld).invert()
 mirror.position.setFromMatrixPosition(mirror.matrixWorld)
 const projection=mirror.projectionMatrix.copy(view.projectionMatrix)
 const m=projection.elements
 m[0]*=overscan;m[5]*=overscan
 const inv=mirror.projectionMatrixInverse.copy(projection).invert()
 // Reject submerged surfaces, including the underside of a lily pad.
 // A millimetre above the plane is enough for the seam along a foot.
 const edge=new T.Plane(UP.clone(),-.001-h).applyMatrix4(mirror.matrixWorldInverse)
 const normal=new T.Vector4().copy(edge.normal)
 normal.w=edge.constant
 const corner=new T.Vector4(Math.sign(normal.x),Math.sign(normal.y),1,1).applyMatrix4(inv)
 const denom=normal.dot(corner)
 if(denom<=.0001)return false
 normal.multiplyScalar(2/denom)
 m[2]=normal.x;m[6]=normal.y;m[10]=normal.z+1;m[14]=normal.w
 inv.copy(projection).invert()
 return true
}

export class Reflection{
 constructor(set){
  this.set=set
  const depth=new T.DepthTexture(16,16,T.UnsignedIntType)
  this.layer=new T.WebGLRenderTarget(16,16,{...depthStyle,depthBuffer:true,depthTexture:depth})
  const camera=this.camera=new T.PerspectiveCamera()
  camera.layers.set(BANK);camera.layers.enable(CAST)
  camera.matrixAutoUpdate=false;camera.matrixWorldAutoUpdate=false
  this.u={lookingGlass:uniform(this.layer.texture),mirrorDepth:uniform(depth),waterView:uniform(new T.Matrix4()),waterInv:uniform(camera.projectionMatrixInverse),mirrorMix:uniform(0)}
  this.viewDirection=V()
  this.power=1;this.quality=.44
 }
 prepare(){
  const set=this.set
  set.air.sky.layers.enable(BANK)
  for(const {mesh:m} of set.moving)m.layers.enable(BANK)
  const reach={earth:78,bark:58,canopy:51,leafTips:47,stone:69,basalt:86,fall:82,jet:54,blooms:38,lotus:24,newLeaf:32,sapling:35,root:67,bamboo:33,bindings:25,sprigs:31,orchardLeaves:29,paint:37,clay:37,lattice:37,cotton:34,petals:35}
  this.draws=[]
  for(const entry of set.sectors){
   const r=reach[entry.mesh.material.name]
   if(r)this.draws.push({entry,range:r+entry.r})
  }
 }
 draw(pool,h,force=false){
  const {set,camera,layer,u}=this
  const {gl,camera:view,sceneTarget,light,scene}=set.film
  const p=view.position
  const v=view.getWorldDirection(this.viewDirection)
  const shore=pool?pond(p.x,p.z):bank(p.x,p.z)
  const visible=ramp(32,12,shore)*ramp(22,9,p.y-h)*ramp(.028,.21,p.y-h)*ramp(.76,.38,v.y)
  const factor=force?1:visible*this.power
  u.mirrorMix.value=0
  if(factor<.002||!reflectCamera(view,camera,h))return
  if(!this.draws)this.prepare()
  const scale=clamp(this.quality,.229,.843)
  const w=Math.ceil(sceneTarget.width*scale*.25)*4,height=Math.ceil(sceneTarget.height*scale*.25)*4
  if(layer.width!==w||layer.height!==height)layer.setSize(w,height)
  u.waterView.value.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse)
  for(const {entry,range} of this.draws){
   const {mesh}=entry
   if(mesh.visible&&entry.p.distanceToSquared(p)<range*range)mesh.layers.enable(BANK)
   else mesh.layers.disable(BANK)
  }
  const old=scene.matrixWorldAutoUpdate
  // Reuse the exact skeletal matrices, shadow maps and filtered sun of
  // the primary pass. Keep the primary lens cutaway out of the reflection.
  scene.matrixWorldAutoUpdate=false;light.u.inMirror.value=1
  try{
   set.film.standView?.prepare(camera,light,BANK)
   gl.setRenderTarget(layer)
   gl.render(scene,camera)
   u.mirrorMix.value=factor
  }finally{
   set.film.standView?.restore()
   light.u.inMirror.value=0;scene.matrixWorldAutoUpdate=old
  }
 }
}

export const reflection=`
 uniform sampler2D lookingGlass,mirrorDepth;
 uniform mat4 waterView,waterInv;
 uniform float mirrorMix;
 float mirrorZ(vec2 uv){
  float z=texture2D(mirrorDepth,uv).r;
  vec4 q=waterInv*vec4(vec3(uv,z)*2.-1.,1.);
  return z>.99999?368.:-q.z/max(q.w,.00001);
 }
 vec3 silver(vec3 p,vec3 ray,vec3 fallback,float H,float turbulence){
  vec4 foot=waterView*vec4(p.x,H,p.z,1.);
  vec2 flatUV=foot.xy/foot.w*.5+.5;
  vec4 dir=waterView*vec4(ray,0.);
  vec2 delta=dir.xy/max(.14,dir.w)*.5+.5-flatUV;
  float z=mirrorZ(flatUV);
  // A ripple hardly moves the image where the foot meets the surface.
  // The crown of a distant tree is free to travel much farther.
  float spread=satur(1.-foot.w/max(.1,z));
  vec2 duv=clamp(delta,vec2(-.166),vec2(.166))*(.44+.42*turbulence);
  vec2 warped=flatUV+duv*spread;
  float z2=mirrorZ(warped);
  warped=flatUV+duv*mix(spread,satur(1.-foot.w/max(z2,.1)),.38);
  vec2 edge=min(warped,1.-warped);
  float mask=smoothstep(.002,.047,min(edge.x,edge.y));
  vec3 colour=texture2D(lookingGlass,warped).rgb;
  return mix(fallback,colour,mask);
 }
`



