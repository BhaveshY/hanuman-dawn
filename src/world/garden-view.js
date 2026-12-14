import {DynamicDrawUsage,Frustum,InstancedMesh,Matrix4,Sphere,Vector3} from 'three'

// Wind moves the tip most. The contact spring and the camera both turn
// stems around their roots. A sphere around that root remains conservative
// when a branch is laid flat, unlike a bound around the original crown.
export function extent(geometry){
 const {position,accent}=geometry.attributes
 let r2=0,flex=0
 const v=new Vector3()
 for(let i=0;i<position.count;i++){
  r2=Math.max(r2,v.fromBufferAttribute(position,i).lengthSq())
  flex=Math.max(flex,Math.abs(accent.getX(i)))
 }
 return {span:Math.sqrt(r2),flex}
}
function display(scene,source,capacity){
 const mesh=new InstancedMesh(source.geometry,source.material,capacity)
 mesh.name=source.name
 mesh.matrixAutoUpdate=false;mesh.frustumCulled=false;mesh.visible=false
 mesh.count=0;mesh.instanceMatrix.setUsage(DynamicDrawUsage)
 scene.add(mesh)
 return {mesh,dirty:false,...extent(source.geometry)}
}
// Keep the light's list intact. Only layer zero uses the per-view batches.
// No density or distance setting changes, and unseen plants continue to
// move when a child brushes past or the wind front passes through.
export function gardenView(scene,groups,close){
 const near=close.map(o=>display(scene,o,o.instanceMatrix.count))
 const far=[],counts=close.map(()=>0)
 for(const {kind,mats} of groups)counts[kind]+=mats.length
 for(const m of close)m.layers.disable(0)
 for(const {kind:k,tile:{mesh}} of groups){
  mesh.layers.disable(0)
  far[k]??=display(scene,mesh,counts[k])
 }
 const out=[...near,...far.filter(Boolean)]
 const f=new Frustum(),clip=new Matrix4(),sphere=new Sphere()
 function take(batch,m,breeze){
  if(!m.visible||!m.count)return
  const {mesh,span,flex}=batch
  const a=m.instanceMatrix.array,b=mesh.instanceMatrix.array
  const sway=flex*breeze
  let k=mesh.count*16
  for(let i=0,n=m.count*16;i<n;i+=16){
   sphere.center.fromArray(a,i+12)
   const r=span*Math.sqrt(Math.max(a[i]**2+a[i+1]**2+a[i+2]**2,
    a[i+4]**2+a[i+5]**2+a[i+6]**2,a[i+8]**2+a[i+9]**2+a[i+10]**2))
   // Bound the wind terms of leaf-surface.js, including vertical sway.
   sphere.radius=r+.004+(.156+.013*r)*sway
   if(!f.intersectsSphere(sphere))continue
   // Culling can move one stem to another slot even with no change
   // in count. Compare the selected transform, including spring motion.
   if(!batch.dirty){
    for(let j=0;j<16;j++)if(b[k+j]!==a[i+j]){batch.dirty=true;break}
   }
   if(batch.dirty)for(let j=0;j<16;j++)b[k+j]=a[i+j]
   k+=16
  }
  mesh.count=k/16
 }
 return function prepare(camera,wind){
  f.setFromProjectionMatrix(clip.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse))
  const breeze=Math.abs(wind)
  for(const a of out)a.mesh.count=0
  for(const {kind,tile} of groups)take(far[kind],tile.mesh,breeze)
  for(let k=0;k<close.length;k++)take(near[k],close[k],breeze)
  for(const batch of out){
   const m=batch.mesh
   m.visible=m.count>0
   if(!batch.dirty)continue
   batch.dirty=false
   const attr=m.instanceMatrix
   // If a draw was skipped, earlier pending slots still need uploading.
   const end=Math.max(m.count*16,attr.updateRanges[0]?.count||0)
   attr.clearUpdateRanges()
   attr.addUpdateRange(0,end)
   attr.needsUpdate=true
  }
 }
}

