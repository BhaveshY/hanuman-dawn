import * as T from 'three'
import {V,Q} from '../math.js'

// A knot belongs on a patch of skin even when several joints influence
// each corner differently. Interpolate the *posed corners* of the face.
// Deform the cord between seats, keeping each bead rigid on its own seat.
// A compact bone texture lets the colour and depth passes use one solution.
export function seatOnSkin(trim,source,data){
 const {position,skinWeight,skinIndex}=source.geometry.attributes
 const cloud=new Map(),sample=i=>{
  if(!cloud.has(i))cloud.set(i,V().fromBufferAttribute(position,i))
  return cloud.get(i)
 }
 const map=trim.geometry.attributes.skinIndex
 for(const [first,end,k] of data.seats){
  for(let i=first;i<end;i++)map.setX(i,k)
 }
 const axes=new Map()
 const seats=data.points.map(([i,j,k,x,y])=>{
  const u=x/65535,v=y/65535,blend=new Map()
  for(const [index,contribution] of [[i,u],[j,v],[k,1-u-v]])for(let slot=0;slot<4;slot++){
   const id=skinIndex.getComponent(index,slot)
   const w=skinWeight.getComponent(index,slot)*contribution
   if(w<.0001)continue
   if(!axes.has(id))axes.set(id,Q())
   const q=axes.get(id)
   blend.set(q,(blend.get(q)||0)+w)
  }
  const weights=[...blend].sort((a,b)=>b[1]-a[1])
  return {a:sample(i),b:sample(j),c:sample(k),u,v,weights,matrixWorld:new T.Matrix4()}
 })
 // Use a weighted joint orientation for the seat. A very narrow
 // triangle at the elbow can fold through its own plane as it twists.
 // Its vertices still locate the knot, but its normal would flip it.
 const p=V(),rotation=Q(),joint=new T.Matrix4()
 function pose(world){
  if(world){
   const {bones,boneInverses}=source.skeleton
   for(const [id,q] of axes){
    joint.multiplyMatrices(bones[id].matrixWorld,boneInverses[id]).premultiply(source.bindMatrixInverse)
    q.setFromRotationMatrix(joint).normalize()
   }
  }
  for(const seat of seats){
   const {a,b,c,u,v,weights,matrixWorld:M}=seat
   p.copy(a).multiplyScalar(u).addScaledVector(b,v).addScaledVector(c,1-u-v)
   const first=weights[0][0]
   let x=0,y=0,z=0,w=0
   for(const [q,weight] of weights){
    const t=q.dot(first)<0?-weight:weight
    x+=q.x*t;y+=q.y*t;z+=q.z*t;w+=q.w*t
   }
   rotation.set(x,y,z,w).normalize()
   M.makeRotationFromQuaternion(rotation).setPosition(p)
   if(world)M.premultiply(world)
  }
 }
 pose(null)
 trim.bind(new T.Skeleton(seats),new T.Matrix4())
 const update=trim.updateMatrixWorld
 const last=new T.Matrix4()
 trim.changed=true
 trim.updateMatrixWorld=function(force){
  update.call(this,force)
  // The sleeve is appended after the skinned body and the bones. Their
  // world matrices have already been refreshed in this traversal.
  if(!this.parent.visible||!this.changed&&last.equals(this.matrixWorld))return
  for(const [index,tmp] of cloud)source.getVertexPosition(index,tmp)
  pose(this.matrixWorld)
  this.changed=false
  last.copy(this.matrixWorld)
 }
 return trim
}
