// Rasterize bathymetry from the actual bank, step meshes, tree roots and
// vertical impact of falling sheets. A boulder overhang clears the water
// when the first face above the surface is an underside. Units are metres.
import {mkdirSync,writeFileSync} from 'node:fs'
import {Matrix4,Vector3} from 'three'
import {world} from '../radiance/stage.mjs'
import {floorWater,terrain} from '../../src/play/land.js'

const folder='.cache/flume/'
mkdirSync(folder,{recursive:true})
const W=2048,H=448,N=W*H,S=8,X=54,Z=-28
for(const flood of [0,1]){
 const level=-2.33+flood*1.38
 const depth=new Float32Array(N).fill(52),type=new Uint8Array(N)
 const above=new Float32Array(N).fill(610),down=new Uint8Array(N)
 const falls=new Float32Array(N)
 let triangles=0
 const {floor,ceil,max,min,abs}=Math
 function raster(a,b,c,kind){
  const u=b.x-a.x,v=b.z-a.z,w=c.x-a.x,q=c.z-a.z
  const area=u*q-v*w
  if(abs(area)<1e-8)return
  const x0=max(0,ceil((min(a.x,b.x,c.x)-X)*S-.5)),x1=min(W-1,floor((max(a.x,b.x,c.x)-X)*S-.5))
  const z0=max(0,ceil((min(a.z,b.z,c.z)-Z)*S-.5)),z1=min(H-1,floor((max(a.z,b.z,c.z)-Z)*S-.5))
  if(x1<x0||z1<z0)return
  triangles++
  for(let j=z0;j<=z1;j++)for(let i=x0;i<=x1;i++){
   const k=j*W+i,x=X+(i+.5)/S-a.x,z=Z+(j+.5)/S-a.z
   const r=(x*q-z*w)/area,t=(z*u-x*v)/area
   if(r< -1e-6||t< -1e-6||r+t>1.000001)continue
   const d=level-(a.y+r*(b.y-a.y)+t*(c.y-a.y))
   if(kind===3){
    if(abs(d)<2.57)falls[k]+=max(0,1-abs(d)/2.57)
   }else if(d>=0){
    if(d<depth[k]){depth[k]=d;type[k]=kind}
   }else if(-d<above[k]){
    above[k]=-d;down[k]=area<0?kind:0
   }
  }
 }
 const mx=new Matrix4(),a=new Vector3(),b=new Vector3(),c=new Vector3()
 function stamp(m,kind,rise=0){
  const {geometry:g}=m,ind=g.index?.array,vertices=g.attributes.position
  const size=ind?.length||vertices.count
  if(!g.boundingBox)g.computeBoundingBox()
  for(let i=0;i<(m.isInstancedMesh?m.count:1);i++){
   mx.identity()
   if(m.isInstancedMesh)m.getMatrixAt(i,mx)
   mx.premultiply(m.matrixWorld);mx.elements[13]+=rise
   const bb=g.boundingBox.clone().applyMatrix4(mx)
   if(bb.min.y>level+1.5||bb.max.x<X||bb.min.x>X+W/S||bb.max.z<Z||bb.min.z>Z+H/S)continue
   for(let j=0;j<size;j+=3){
    a.fromBufferAttribute(vertices,ind?.[j]??j).applyMatrix4(mx)
    b.fromBufferAttribute(vertices,ind?.[j+1]??j+1).applyMatrix4(mx)
    c.fromBufferAttribute(vertices,ind?.[j+2]??j+2).applyMatrix4(mx)
    raster(a,b,c,kind)
   }
  }
 }
 for(const {mesh:m} of world.sectors){
  const kind={earth:1,stone:2,basalt:2,fall:3,bark:4,sapling:4}[m.material.name]
  if(kind)stamp(m,kind)
 }
 for(const {mesh,o} of world.moving)stamp(mesh,2,(o.buoy||0)*flood)
 let wet=0,impact=0,mismatch=0
 for(let k=0;k<N;k++){
  const x=X+((k%W)+.5)/S,z=Z+(floor(k/W)+.5)/S
  if(down[k]){depth[k]=0;type[k]=down[k]}
  if(depth[k]===52)depth[k]=max(0,level-terrain(x,z))
  if(floorWater(x,z,flood)<-8){
   if(depth[k]>.067)mismatch++
   depth[k]=0;type[k]=1
  }
  if(depth[k]>.027)wet++
  if(falls[k]>.01)impact++
 }
 console.log({level,triangles,wet,impact,mismatch})
 const prefix=folder+(flood?'high':'low')
 writeFileSync(prefix+'.bin',Buffer.concat([Buffer.from(depth.buffer),Buffer.from(falls.buffer),Buffer.from(type)]))
}
