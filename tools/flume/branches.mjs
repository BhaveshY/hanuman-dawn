// Check intersections in the actual instanced grove. A tree can be on
// apparently dry land and still project a branch into the falling sheet.
import * as T from 'three'
import {MeshBVH} from 'three-mesh-bvh'
import {world} from '../radiance/stage.mjs'
for(const {mesh:m} of world.sectors){
 if(!['fall','spring'].includes(m.material.name))continue
 const bvh=new MeshBVH(m.geometry,{maxLeafSize:8})
 const bounds=bvh.getBoundingBox(new T.Box3())
 const hits=[]
 for(const {mesh:v} of world.sectors){
  const n=v.material.name
  if(!['bark','canopy','newLeaf','bamboo','sapling','root'].includes(n))continue
  const g=v.geometry
  if(!g.boundingBox)g.computeBoundingBox()
  for(let i=0;i<(v.isInstancedMesh?v.count:1);i++){
   const mx=new T.Matrix4()
   if(v.isInstancedMesh)v.getMatrixAt(i,mx)
   mx.premultiply(v.matrixWorld)
   const box=g.boundingBox.clone().applyMatrix4(mx)
   if(!box.intersectsBox(bounds))continue
   if(!g.boundsTree)g.boundsTree=new MeshBVH(g,{maxLeafSize:8})
   if(!bvh.intersectsGeometry(g,mx))continue
   const pos=new T.Vector3().setFromMatrixPosition(mx)
   const clump=new T.Box3()
   if(!v.isInstancedMesh)bvh.bvhcast(g.boundsTree,mx,{intersectsTriangles:(a,b)=>{
    if(a.intersectsTriangle(b))for(const p of [b.a,b.b,b.c])clump.expandByPoint(p)
    return false
   }})
   hits.push([n,v.isInstancedMesh?pos.toArray().map(x=>+x.toFixed(2)):v.name+' '+[...clump.min.toArray(),...clump.max.toArray()].map(q=>q.toFixed(2))])
  }
 }
 console.log(m.material.name,bounds.getCenter(new T.Vector3()).toArray().map(Math.round),hits)
}
