// Fit decorations against the real, unposed surface. Work in a small
// cylinder around an arm, a shin or waist section. Carry interpolated
// skin weights into every new vertex, so they flex with the skin at bends.
import * as T from 'three'
import {V,min,max} from '../math.js'

const skins=new WeakMap()
function bindSurface(skin){
 if(skins.has(skin))return skins.get(skin)
 const position=skin.attributes.position,index=skin.index.array,pts=[]
 for(let i=0;i<position.count;i++)pts.push(V().fromBufferAttribute(position,i).multiplyScalar(1000))
 const triangles=[]
 for(let i=0;i<index.length;i+=3){
  const k=[index[i],index[i+1],index[i+2]]
  const a=pts[k[0]],b=pts[k[1]],c=pts[k[2]]
  triangles.push({k,a,b,c})
 }
 skins.set(skin,triangles)
 return triangles
}
export function crossSection(skin,centre,axis,r,h){
 const normal=axis.clone().normalize(),ray=new T.Ray(),hit=V(),weights=V()
 const {skinIndex:joints,skinWeight:strength}=skin.attributes
 const mid=centre.dot(normal),limit=(r*1.72)**2+h*h
 const nearby=[],reach=Math.sqrt(limit)
 for(const tri of bindSurface(skin)){
  const {a,b,c}=tri
  if(a.distanceToSquared(centre)>limit&&b.distanceToSquared(centre)>limit&&c.distanceToSquared(centre)>limit)continue
  const p=a.dot(normal)-mid,q=b.dot(normal)-mid,s=c.dot(normal)-mid
  const lo=min(p,q,s),hi=max(p,q,s)
  if(lo<h+1&&hi>-h-1)nearby.push({tri,lo,hi})
 }
 return (v,offset)=>{
  const y=v.dot(normal)-mid
  ray.origin.copy(centre).addScaledVector(normal,y)
  ray.direction.copy(v).sub(ray.origin).normalize()
  let target=Infinity,face
  // A radial ray stays in one slice of the limb. Include any axial
  // drift over its full reach and preserve face order at shared edges.
  const drift=Math.abs(ray.direction.dot(normal))*reach+.00001
  for(const {tri,lo,hi} of nearby){
   if(y+drift<lo||y-drift>hi)continue
   if(ray.intersectTriangle(tri.a,tri.b,tri.c,false,hit)){
    const d=hit.distanceToSquared(ray.origin)
    if(d<target){target=d;face=tri}
   }
  }
  if(!face||target>limit)return null
  ray.at(Math.sqrt(target),v)
  T.Triangle.getBarycoord(v,face.a,face.b,face.c,weights)
  v.addScaledVector(ray.direction,offset)
  const map=new Map()
  for(let i=0;i<3;i++)for(let j=0;j<4;j++){
   const k=face.k[i]*4+j,weight=strength.array[k]*weights.getComponent(i)
   if(weight<.00001)continue
   const bone=joints.array[k]
   map.set(bone,(map.get(bone)||0)+weight)
  }
  if(!map.size)return null
  const sorted=[...map.entries()].sort((a,b)=>b[1]-a[1]).slice(0,4)
  const total=sorted.reduce((t,v)=>t+v[1],0)
  return [Array.from({length:4},(_,j)=>sorted[j]?.[0]??0),Array.from({length:4},(_,j)=>(sorted[j]?.[1]??0)/total)]
 }
}

