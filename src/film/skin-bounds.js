// Three sees the bind-pose volume of a skin unless told otherwise. A fist,
// a horn or a cloth fold can reach well beyond it. Use the same bones as the
// vertex shader, so each camera can safely reject a whole skinned draw.
import {Box3,Frustum,Matrix4,Sphere,Vector3} from 'three'

const {abs,min,max}=Math
function inBindPose(g){
 const {position:p,skinIndex:ids,skinWeight:weights}=g.attributes
 const morph=g.morphAttributes.position||[]
 if(!p||!weights||!ids)return null
 const boxes=[],low=new Vector3(),high=new Vector3()
 for(let i=0;i<p.count;i++){
  const x=p.getX(i),y=p.getY(i),z=p.getZ(i)
  // Include all expressions, including a negative brow influence. We only
  // use the result while every target weight is between -1 and 1.
  let a=0,b=0,c=0
  for(const other of morph){
   a+=abs(other.getX(i)-(g.morphTargetsRelative?0:x))
   b+=abs(other.getY(i)-(g.morphTargetsRelative?0:y))
   c+=abs(other.getZ(i)-(g.morphTargetsRelative?0:z))
  }
  low.set(x-a,y-b,z-c);high.set(x+a,y+b,z+c)
  let sum=0
  for(let k=0;k<4;k++){
   const w=weights.getComponent(i,k)
   if(w<0)return null
   if(!w)continue
   sum+=w
   const joint=ids.getComponent(i,k)
   const box=boxes[joint]??=new Box3()
   box.expandByPoint(low);box.expandByPoint(high)
  }
  if(!(abs(sum-1)<.0001))return null
 }
 return boxes.map((b,joint)=>({
  joint,centre:b.getCenter(new Vector3()),half:b.getSize(new Vector3()).multiplyScalar(.5)
 })).filter(Boolean)
}

// For any vertex, the weighted sum of its posed points lies in the convex
// hull of the transformed boxes. The union AABB contains that hull. Taking
// absolute values of the basis extents handles nonuniform scales and shear.
function pose(mesh,pieces,sphere,basis,point){
 const {bones,boneInverses}=mesh.skeleton
 let x=Infinity,y=Infinity,z=Infinity,X=-Infinity,Y=-Infinity,Z=-Infinity
 for(const {joint,centre,half} of pieces){
  basis.multiplyMatrices(mesh.bindMatrixInverse,bones[joint].matrixWorld)
   .multiply(boneInverses[joint]).multiply(mesh.bindMatrix)
  point.copy(centre).applyMatrix4(basis)
  const m=basis.elements
  const dx=abs(m[0])*half.x+abs(m[4])*half.y+abs(m[8])*half.z
  const dy=abs(m[1])*half.x+abs(m[5])*half.y+abs(m[9])*half.z
  const dz=abs(m[2])*half.x+abs(m[6])*half.y+abs(m[10])*half.z
  x=min(x,point.x-dx);X=max(X,point.x+dx)
  y=min(y,point.y-dy);Y=max(Y,point.y+dy)
  z=min(z,point.z-dz);Z=max(Z,point.z+dz)
 }
 const scale=mesh.matrixWorld.getMaxScaleOnAxis()
 if(scale<1e-8)return false
 sphere.center.set(.5*(x+X),.5*(y+Y),.5*(z+Z))
 const radius=.5*Math.hypot(X-x,Y-y,Z-z)
 // A little slack for packed weights. Leave space for the hair tip
 // simulation and the fine strand ribbons expanded by the vertex shader.
 sphere.radius=radius+.00011*(sphere.center.length()+radius)+.095/scale
 return Number.isFinite(sphere.radius)
}

export function skinBounds(scene){
 const cache=new WeakMap(),draws=[],deferred=[],basis=new Matrix4(),point=new Vector3()
 scene.traverse(m=>{
  if(!m.isSkinnedMesh||m.frustumCulled)return
  const g=m.geometry
  if(m.deformation){
   // A single rigid attachment with a proven bind-space envelope.
   // Animated multi-joint meshes still use the version checks below.
   const {box,joint}=m.deformation
   const pieces=[{joint,centre:box.getCenter(new Vector3()),half:box.getSize(new Vector3()).multiplyScalar(.5)}]
   draws.push({m,g,pieces,attributes:[],sphere:new Sphere()})
   m.deformation.deferred=true
   deferred.push(m)
   return
  }
  if(!cache.has(g))cache.set(g,inBindPose(g))
  const pieces=cache.get(g)
  if(!pieces?.length||pieces.some(p=>!m.skeleton.bones[p.joint]))return
  const attributes=[g.attributes.position,g.attributes.skinIndex,g.attributes.skinWeight,...(g.morphAttributes.position||[])]
  draws.push({m,g,pieces,attributes,versions:attributes.map(a=>a.version),sphere:new Sphere()})
 })
 // Three uploads attributes before mesh.onBeforeRender. Test the same
 // frustum at scene entry instead, for every shadow, mirror and lens.
 // The first pass that can see a pending pose materialises it once.
 if(deferred.length){
  const frustum=new Frustum(),clip=new Matrix4(),before=scene.onBeforeRender
  scene.onBeforeRender=function(renderer,world,camera,target){
   before.call(this,renderer,world,camera,target)
   let ready=false
   next:for(const m of deferred){
    if(!m.layers.test(camera.layers))continue
    for(let p=m;p;p=p.parent)if(!p.visible)continue next
    if(!ready){
     clip.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse)
     frustum.setFromProjectionMatrix(clip,camera.coordinateSystem,camera.reversedDepth)
     ready=true
    }
    if(!m.frustumCulled||frustum.intersectsObject(m))m.deformation.flush()
   }
  }
 }
 // Call after updating world matrices. The main lens, shadow camera and
 // the river mirror all see this exact pose within the same frame.
 return function update(){
  outer:for(const {m,g,pieces,attributes,versions,sphere} of draws){
   for(let p=m;p;p=p.parent)if(!p.visible)continue outer
   m.frustumCulled=false
   if(m.geometry!==g)continue
   for(let i=0;i<attributes.length;i++)if(attributes[i].version!==versions[i])continue outer
   const w=m.morphTargetInfluences
   if(w)for(let i=0;i<w.length;i++)if(!(abs(w[i])<=1))continue outer
   if(pose(m,pieces,sphere,basis,point)){
    m.boundingSphere=sphere
    m.frustumCulled=true
   }
  }
 }
}
