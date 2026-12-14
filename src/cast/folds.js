// The outer folds move with both thighs and the half rotations at the
// hip. Build a small height field in waist coordinates from that same
// skin. Only the area immediately under the loose tie participates.
import {V,max,min,floor,mix,clamp} from '../math.js'

const width=41,height=43,cell=.01
const point=V(),arm=V()

export function pleats(b,bones,g){
 const fields=new Float32Array(width*height)
 const {skinIndex:ids,position:p,skinWeight:w}=g.attributes
 const candidates=new Map(),rest=V()
 for(let i=0;i<p.count;i++){
  rest.fromBufferAttribute(p,i).sub(b.hips.home)
  if(rest.z<.063||Math.abs(rest.x)>.208||rest.y>.065)continue
  const address=floor(rest.x/.014)+64*floor(rest.y/.012)+4096*floor(rest.z/.026)
  const prior=candidates.get(address)
  if(prior&&prior.rest.z>=rest.z)continue
  const influences=[]
  for(let k=0;k<4;k++){
   const j=bones[ids.getComponent(i,k)]
   const power=w.getComponent(i,k)
   if(power>0&&j!==b.hips)influences.push({joint:j,weight:power,local:rest.clone().sub(j.home)})
  }
  candidates.set(address,{rest:rest.clone(),influences})
 }
 // Points bound only to the hips stay fixed in this coordinate frame.
 // The field stores the maximum depth, so those points can be stamped
 // once while thighs and half-joints still deform the cloth every pose.
 const base=new Float32Array(fields.length),moving=[]
 function stamp(field,p){
  if(p.z<.127||Math.abs(p.x)>.201)return
  const x=p.x/cell+20,y=p.y/cell+33
  const ix=floor(x),iy=floor(y)
  const left=max(0,ix-2),right=min(width-1,ix+3),bottom=min(height-1,iy+3)
  for(let v=max(0,iy-2);v<=bottom;v++){
   const line=v*width,dy=(v-y)**2
   for(let u=left;u<=right;u++){
    const d=(u-x)**2+dy
    if(d>7.93)continue
    const z=p.z+.0127-.0034*d
    if(z>field[line+u])field[line+u]=z
   }
  }
 }
 for(const s of candidates.values()){
  if(s.influences.length)moving.push(s)
  else stamp(base,s.rest)
 }
 return {
  update(){
   fields.set(base)
   for(let i=0;i<moving.length;i++){
    const {rest:r,influences:list}=moving[i]
    point.copy(r)
    for(let k=0;k<list.length;k++){
     const {joint,local,weight}=list[k]
     arm.copy(local).applyQuaternion(joint.quaternion).add(joint.position).sub(r)
     point.addScaledVector(arm,weight)
    }
    stamp(fields,point)
   }
  },
  at(p){
   const x=clamp(p.x/cell+20,0,width-1.0001),y=clamp(p.y/cell+33,0,height-1.0001)
   const ix=floor(x),iy=floor(y),i=ix+iy*width
   return mix(mix(fields[i],fields[i+1],x-ix),
    mix(fields[i+width],fields[i+width+1],x-ix),y-iy)
  }
 }
}

