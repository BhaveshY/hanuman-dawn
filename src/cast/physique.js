// Fit each set of rest vertices as a whole, before applying joint motion.
// The same mapping takes the cloth pattern and jewellery to the new body.
// It is the identity at the feet, wrists and around the shoulder pivots.
import {V,ramp,abs} from '../math.js'

export function pattern(i){
 const bulk=[.72,.915,1.067][i],cheek=[1.11,1.16,1.367][i]
 const snout=[.067,.039,.023][i]
 function alter(v){
  const {x,y,z}=v,dx=abs(x)
  const lean=(1-bulk)*ramp(.44,.759,y)*ramp(1.48,1.181,y)*ramp(.441,.227,dx)
  const face=ramp(1.397,1.549,y)*ramp(.341,.195,dx)
  const profile=face*ramp(1.65,1.615,y)*ramp(.135,.249,z)
  const ear=ramp(.105,.132,dx)*ramp(.187,.143,dx)*ramp(.172,.08,z)*ramp(1.574,1.647,y)*ramp(1.735,1.673,y)
  const tooth=profile*ramp(1.608,1.552,y)
  const nose=profile*ramp(1.566,1.591,y)
  v.x=x*(1-lean*.74+(cheek-1)*face+.372*ear+.14*nose)
  v.y=y+.054*ear-.005*tooth+.005*nose
  v.z=z-(z-.018)*lean*(.792+.428*ramp(.002,.197,z))-.022*ear-snout*tooth-.017*nose
  return v
 }
 return alter
}
const shapes=new WeakMap()
export function formOf(geo,alter,variant){
 let shapesByKind=shapes.get(geo)
 if(!shapesByKind)shapes.set(geo,shapesByKind=[])
 if(shapesByKind[variant])return shapesByKind[variant]
 const g=geo.clone(),v=V(),base=V(),fitted=V(),d=V(),n=V(),w=V()
 const {position,normal}=g.attributes,h=.00002,x=V(),y=V(),z=V(),a=V(),b=V(),c=V()
 for(let j=0;j<position.count;j++){
  base.fromBufferAttribute(position,j)
  fitted.copy(base);alter(fitted)
  const changed=base.distanceToSquared(fitted)>1e-14
  if(!changed)continue
  position.setXYZ(j,fitted.x,fitted.y,fitted.z)
  // Cofactors of the deformation gradient transform the original normals.
  v.copy(base);v.x+=h;x.copy(alter(v)).sub(fitted)
  v.copy(base);v.y+=h;y.copy(alter(v)).sub(fitted)
  v.copy(base);v.z+=h;z.copy(alter(v)).sub(fitted)
  a.crossVectors(y,z);b.crossVectors(z,x);c.crossVectors(x,y)
  n.fromBufferAttribute(normal,j)
  w.copy(a).multiplyScalar(n.x).addScaledVector(b,n.y).addScaledVector(c,n.z).normalize()
  normal.setXYZ(j,w.x,w.y,w.z)
  if(g.morphAttributes.position)for(let k=0;k<g.morphAttributes.position.length;k++){
   const morph=g.morphAttributes.position[k]
   d.fromBufferAttribute(morph,j)
   if(d.lengthSq()<1e-15)continue
   v.copy(base).add(d)
   d.copy(alter(v)).sub(fitted)
   morph.setXYZ(j,d.x,d.y,d.z)
   const change=g.morphAttributes.normal[k]
   d.fromBufferAttribute(change,j).add(n)
   v.copy(a).multiplyScalar(d.x).addScaledVector(b,d.y).addScaledVector(c,d.z).normalize().sub(w)
   change.setXYZ(j,v.x,v.y,v.z)
  }
 }
 return shapesByKind[variant]=g
}
