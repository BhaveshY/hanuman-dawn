import {BufferGeometry,BufferAttribute,Triangle} from 'three'
import {MeshBVH} from 'three-mesh-bvh'
import {V} from '../src/math.js'
const mm=n=>Math.round(n*1000)
// Use a shortest-distance check to tell a finger in a groove from a
// finger under the wood. Nearest surface normals can be ambiguous where
// two meshes overlap. All close calls are candidates for a side view.
const index=new Map(),best={point:V()},normal=V(),face=new Triangle(),gap=V()
export function closest(tr,p,detail){
 if(!index.has(tr)){
  const g=new BufferGeometry()
  const stem=tr.shape.xyz,flared=tr.root
  const xyz=new Float32Array(stem.length+(flared?.xyz.length||0))
  xyz.set(stem)
  // Bare trunks are authored in metres. The repeated orchard trees are
  // stored in their local space and can have different vertical scales.
  if(tr.world)for(let i=0;i<stem.length;i+=3)tr.world(gap.fromArray(xyz,i)).toArray(xyz,i)
  const ids=new Uint32Array(tr.shape.idx.length+(flared?.idx.length||0))
  ids.set(tr.shape.idx)
  if(flared){
   xyz.set(flared.xyz,stem.length)
   for(let i=0;i<flared.idx.length;i++)ids[i+tr.shape.idx.length]=flared.idx[i]+stem.length/3
  }
  g.setAttribute('position',new BufferAttribute(xyz,3))
  g.setIndex(new BufferAttribute(ids,1))
  const bvh=new MeshBVH(g)
  index.set(tr,{g,bvh})
 }
 const {g,bvh}=index.get(tr)
 if(!bvh.closestPointToPoint(p,best,.00019,.135)||best.distance>.135)return Infinity
 const i=best.faceIndex*3
 face.setFromAttributeAndIndices(g.attributes.position,...g.index.array.subarray(i,i+3)).getNormal(normal)
 if(detail){
  detail.surface=g.index.array[i]*3>=tr.shape.xyz.length?'root':'trunk'
  detail.hit=best.point.toArray().map(mm)
  detail.normal=normal.toArray().map(mm)
 }
 return mm(best.distance*(gap.copy(p).sub(best.point).dot(normal)<0?-1:1))
}
