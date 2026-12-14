import {V,Q,UP,clamp,sin,cos,sqrt,max,min,abs} from '../math.js'

// Sample the convex part of the forehead or nose from the actual mesh.
// Keep an index, not its rest position. The forehead also carries a little
// weight from the neck and the expression changes the shape in world space.
const samples=new WeakMap()
function cap(animal){
 const m=animal.mesh[0],g=m.geometry
 if(samples.has(g))return samples.get(g)
 const young=animal.kind==='fawn'
 const {skinIndex:ix,skinWeight:w,position:p}=g.attributes
 const candidates=[]
 for(let i=0;i<p.count;i++){
  if(ix.getX(i)!==10||w.getX(i)<.72)continue
  const point=V().fromBufferAttribute(p,i).applyMatrix4(m.skeleton.boneInverses[10])
  if(young?point.y>.04:point.z>.135)candidates.push({i,point})
 }
 const ids=new Set()
 for(let x=-13;x<=13;x++)for(let y=-12;y<=10;y++){
  const n=young?V(x/14,1,y/13):V(x/14,y/10,1)
  let score=-Infinity,winner
  for(const entry of candidates){
   const value=n.dot(entry.point)
   if(value>score){winner=entry.i;score=value}
  }
  if(winner!=null)ids.add(winner)
 }
 const result=[...ids]
 samples.set(g,result)
 return result
}
function points(animal){
 const indices=cap(animal)
 animal.root.updateMatrixWorld(true)
 const mesh=animal.mesh[0]
 const all=animal.contactCap??=indices.map(()=>V())
 for(let i=0;i<indices.length;i++)mesh.getVertexPosition(indices[i],all[i]).applyMatrix4(mesh.matrixWorld)
 return all
}
// Find the tightest supporting plane between two curved surfaces. A normal
// with y=1 gives the clearance directly in metres along the vertical axis.
function separation(top,bottom){
 function height(x,z){
  let base=Infinity,peak=-Infinity
  for(const p of top)base=min(base,p.x*x+p.y+p.z*z)
  for(const p of bottom)peak=max(peak,p.x*x+p.y+p.z*z)
  return peak-base
 }
 let x=0,z=0,overlap=height(x,z)
 for(let step=.489;step>.009;step*=.43){
  const u=x,v=z
  for(let i=-1;i<2;i++)for(let j=-1;j<2;j++)if(i||j){
   const a=u+i*step,b=v+j*step,gap=height(a,b)
   if(gap<overlap){x=a;z=b;overlap=gap}
  }
 }
 return overlap
}
function aim(bone,rest,to,f){
 to.normalize().applyQuaternion(bone.parent.getWorldQuaternion(Q()).invert())
 const from=rest.clone().normalize().applyQuaternion(bone.quaternion)
 bone.quaternion.slerp(Q().setFromUnitVectors(from,to).multiply(bone.quaternion),f)
}
export function lowerHead(a,child,amount,time){
 const b=a.rig
 // One arc as she leans forward, then a short rub between the ears.
 const goal=child.rig.Head.localToWorld(V(.003+.0072*sin(time*2.71),.093,.031+.008*cos(time*3.23)))
 const axis=V(.0001,.021,.206)
 const neck=b.Neck.getWorldPosition(V()),head=b.Head.getWorldPosition(V())
 const lower=neck.distanceTo(head),upper=axis.length()*a.size
 const original=b.Neck.quaternion.clone(),face=b.Head.quaternion.clone()
 function bend(weight){
  b.Neck.quaternion.copy(original);b.Head.quaternion.copy(face)
  const dir=goal.clone().sub(neck),span=clamp(dir.length(),lower-upper+.001,lower+upper-.0001)
  dir.normalize()
  const lift=UP.clone().addScaledVector(dir,-dir.y).normalize()
  const reach=(lower*lower-upper*upper+span*span)/(2*span)
  aim(b.Neck,UP,dir.multiplyScalar(reach).addScaledVector(lift,sqrt(max(0,lower*lower-reach*reach))),weight)
  aim(b.Head,axis,goal.clone().sub(b.Head.getWorldPosition(V())),weight)
 }
 if(amount<.48||child.root.position.distanceToSquared(a.root.position)>2.25){bend(amount);return}
 const crown=points(child)
 for(let k=0;k<2;k++){
  bend(1)
  const dy=separation(points(a),crown)+.00092
  goal.y+=clamp(dy,-.042,.042)
  if(abs(dy)<.00025)break
 }
 bend(amount)
}

