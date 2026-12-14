// Query the posed surfaces using the weights shipped in the game.
import {MeshBVH} from 'three-mesh-bvh'
import {Triangle,Matrix4,Float32BufferAttribute,BufferGeometry,Box3} from 'three'
import {V} from '../src/math.js'
export function namesOf(m){
 const {skinIndex:ix,skinWeight:w,position:raw}=m.geometry.attributes
 return Array.from({length:raw.count},(_,i)=>{
  let v=0,id=0
  for(let k=0;k<4;k++)if(w.getComponent(i,k)>v){v=w.getComponent(i,k);id=ix.getComponent(i,k)}
  return m.skeleton.bones[id].name
 })
}
const temp=V(),mm=n=>Math.round(n*1000)
export function posed(m){
 const source=m.geometry,g=new BufferGeometry()
 const vertices=new Float32BufferAttribute(source.attributes.position.array.slice(),3)
 const faces=Array.from(source.index.array)
 g.setIndex(faces);g.setAttribute('position',vertices)
 const bvh=new MeshBVH(g,{indirect:true})
 g.boundsTree=bvh
 const tri=new Triangle(),normal=V(),diff=V(),box=new Box3(),who=namesOf(m),r={}
 function update(){
  m.parent.updateMatrixWorld(true)
  for(let i=0;i<vertices.count;i++){
   m.getVertexPosition(i,temp).applyMatrix4(m.matrixWorld)
   vertices.setXYZ(i,temp.x,temp.y,temp.z)
  }
  bvh.refit()
  bvh.getBoundingBox(box)
  g.boundingBox.copy(box)
  box.expandByScalar(.082)
 }
 function scan(d,p,label,src,index,range=.078){
  if(!box.containsPoint(p))return
  const closest=bvh.closestPointToPoint(p,r,0,range)
  if(!closest)return
  const k=3*closest.faceIndex
  tri.setFromAttributeAndIndices(vertices,faces[k],faces[k+1],faces[k+2]).getNormal(normal)
  const signed=mm(closest.distance*(diff.copy(p).sub(closest.point).dot(normal)<0?-1:1))
  if(d[label]==null||mm(signed)<mm(d[label])){
   d[label]=signed
   d[label+'By']=src+'@'+who[faces[k]]
   d[label+'Index']=index
  }
  if(signed<0)d[label+'Inside']=(d[label+'Inside']||0)+1
 }
 function intersects(m){return bvh.intersectsGeometry(m,new Matrix4())}
 return {update,scan,intersects,vertices,box,who,g,bvh}
}
