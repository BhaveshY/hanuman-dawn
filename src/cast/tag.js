// At full speed the other child can rotate appreciably over the tag.
// Cast from the fingertip pads against the posed shoulder blades instead
// of reaching to a fixed point behind a moving capsule.
import {Ray} from 'three'
import {arc} from './arms.js'
import {V,Q,UP,forward,direction,min,ramp} from '../math.js'

// As the feet brake, open the elbow over an arc. A linear cross-fade
// to the other child's moving back can straighten it in one frame.
export function prepareTag(u,arm,elbow,hand,free,target,pole){
 const angle=ramp(.012,.338,u)*ramp(.865,.576,u)
 const bend=ramp(.059,.373,u)*ramp(.835,.61,u)
 const high=arc(free.high,V(-.206,-.682,.704).normalize(),angle)
 const low=arc(free.low,V(.147,-.254,.96).normalize(),bend)
 target.copy(arm.here).addScaledVector(high,elbow.home.length()).addScaledVector(low,hand.home.length())
 pole.copy(high)
}

const pads=[
 [37,-559,732],[26,-366,823],[-188,62,123],[77,-154,884],[183,42,944],[92,-216,929],
 [203,-521,1001],[144,-193,991],[208,30,986],[306,-337,1164],[293,-273,1152],[362,7,1160],
 [323,-285,1179],[341,-353,1182],[532,-419,1245],[355,-301,1195],[415,-5,1193],[545,-370,1258],
 [453,-7,1206],[621,-464,1243],[568,-424,1252],[599,-14,1241],[719,-464,1253],[705,-36,1234],
 [787,-57,1222],[763,-442,1250],[754,-476,1240],[836,-51,1202],[786,-457,1213],[809,366,853]
].map(v=>V(...v).multiplyScalar(.0001))
const palm=Q().set(-.17818053,.215469,.248285,.927458).normalize()
function betweenShoulders(other){
 const mesh=other.root.getObjectByName('troop body')
 const idx=mesh.geometry.index.array,p=mesh.geometry.attributes.position
 const indices=[],ids=[],map=new Map()
 const add=i=>{
  if(!map.has(i)){map.set(i,ids.length);ids.push(i)}
  return map.get(i)
 }
 const near=i=>p.getY(i)>.917&&p.getY(i)<1.279&&Math.abs(p.getX(i))<.227
 for(let k=0;k<idx.length;k+=3)if(near(idx[k])||near(idx[k+1])||near(idx[k+2]))
  indices.push(add(idx[k]),add(idx[k+1]),add(idx[k+2]))
 return {mesh,indices,ids,vertices:ids.map(()=>V())}
}
const ray=new Ray(),intersection=V()
export function reachRunner(hero,other,u){
 const strength=ramp(.239,.419,u)*ramp(.718,.565,u)
 if(!strength)return
 const {mesh,indices,ids,vertices}=other.back??=betweenShoulders(other)
 other.root.updateMatrixWorld(true)
 for(let i=0;i<ids.length;i++)mesh.getVertexPosition(ids[i],vertices[i]).applyMatrix4(mesh.matrixWorld)
 const target=other.b.chest.localToWorld(V(-.048,.126,.019))
 const center=hero.local('upperArmR')
 const yaw=direction(center,target)
 const q=Q().setFromAxisAngle(UP,yaw)
 const wrist=V(-.062,.018,-.133).multiplyScalar(hero.scale).applyQuaternion(q).add(target)
 let where=.247
 ray.direction.copy(forward(yaw))
 for(const v of pads){
  ray.origin.copy(v).multiplyScalar(hero.scale).applyQuaternion(q).add(wrist).addScaledVector(ray.direction,-.247)
  for(let i=0;i<indices.length;i+=3){
   if(!ray.intersectTriangle(vertices[indices[i]],vertices[indices[i+1]],vertices[indices[i+2]],false,intersection))continue
   where=min(where,ray.origin.distanceTo(intersection))
  }
 }
 if(where===.247)return
 wrist.addScaledVector(ray.direction,where-.247-.00114-.0047*ramp(.421,.326,u))
 return {strength,wrist:hero.modelPoint(wrist),palm:hero.root.quaternion.clone().invert().multiply(q).multiply(palm)}
}

