// The second shoulders have their own scapular line and wrist trajectories.
// Both pairs use the same deformation and finger joints as the original arms.
import * as T from 'three'
import {V,Q,TAU,sin,cos,abs,clamp,damp} from '../math.js'
import {casts,CAST} from '../film/light.js'
import {fk,rotate,half,reach} from './kinematics.js'
import {loom,armlets} from './regalia.js'

function isolate(skin,arms){
 const fields=skin.attributes,{position,skinWeight,skinIndex}=fields
 const remap=new Map(),index=[],source=skin.index.array
 const valid=new Uint8Array(position.count),weights=[]
 for(let i=0;i<position.count;i++){
  const factors=[]
  let total=0
  for(let j=0;j<4;j++){
   const k=i*4+j,index=skinIndex.array[k],a=arms[index]
   const w=a?skinWeight.array[k]:0
   total+=w;factors.push(w)
  }
  if(total>=.382&&abs(position.getX(i))>.137){
   valid[i]=1;weights[i]=factors.map(w=>w/total)
  }
 }
 const cut=[]
 for(let j=0;j<source.length;j+=3){
  if(!valid[source[j]]||!valid[source[j+1]]||!valid[source[j+2]]){
   for(let p=0;p<3;p++){
    const a=source[j+p],b=source[j+(p+1)%3]
    if(valid[a]&&valid[b])cut.push([a,b])
   }
  }
  if(!valid[source[j]]||!valid[source[j+1]]||!valid[source[j+2]])continue
  for(let k=j;k<j+3;k++){
   const original=source[k]
   if(!remap.has(original))remap.set(original,remap.size)
   index.push(remap.get(original))
  }
 }
 // Each boundary follows the new shoulder blade. Taper the original
 // topology beneath the trapezius with two rings of progressively
 // increasing clavicle weight. Even at full extension the skin is closed.
 const rings=new Map(),add=[],stops={}
 const point=(idx,s,k)=>{
  const n=idx*3+k
  if(rings.has(n))return rings.get(n)
  const q=remap.size+add.length
  const bone=arms.findIndex(b=>b?.name==='shoulder'+(s===1?'L':'R'))
  const blend=[.394,.726,1][k],v=V().fromBufferAttribute(position,idx),p=v.clone().lerp(V(s*.089,1.346,.151),blend)
  p.z-=[.081,.059,0][k]
  p.y+=(v.y-1.304)*[.243,.211,0][k]
  const normal=V().fromBufferAttribute(fields.normal,idx).lerp(V(-s*.266,.086,-1),blend).normalize()
  const uv=[fields.uv.getX(idx),fields.uv.getY(idx)]
  const i=idx*4,j=skinIndex.array,w=weights[idx],total=w[0]+w[1]+w[2]||1
  add.push({position:p.toArray(),normal:normal.toArray(),uv,color:[1,1,1],accent:[1,0,0,0],skinIndex:[bone,j[i],j[i+1],j[i+2]],skinWeight:[blend,...w.slice(0,3).map(u=>u*(1-blend)/total)]})
  rings.set(n,q)
  return q
 }
 for(const [a,b] of cut){
  if(!remap.has(a)||!remap.has(b))continue
  const s=Math.sign(position.getX(a))
  let first=remap.get(a),next=remap.get(b)
  for(let k=0;k<2;k++){
   const x=point(a,s,k),y=point(b,s,k)
   index.push(first,next,x,x,next,y);first=x;next=y
  }
  index.push(first,next,stops[s]??=point(a,s,2))
 }
 const geo=new T.BufferGeometry()
 for(const [name,attr] of Object.entries(fields)){
  const w=attr.itemSize,packed=new attr.array.constructor((remap.size+add.length)*w)
  for(const [i,p] of add.entries())packed.set(p[name],(remap.size+i)*w)
  for(const [i,n] of remap)packed.set(name==='skinWeight'?weights[i]:attr.array.subarray(i*w,(i+1)*w),n*w)
  geo.setAttribute(name,new T.BufferAttribute(packed,w))
 }
 geo.setIndex(index)
 return geo
}
function orientation(fingers,thumb){
 const z=fingers.clone().normalize(),y=thumb.clone().addScaledVector(z,-z.dot(thumb)).normalize()
 return Q().setFromRotationMatrix(new T.Matrix4().makeBasis(V().crossVectors(y,z),y,z))
}
export function sleight(actor,shape,material,rig,trim){
 const map={}
 const arms=rig.bones.map(b=>{
  if(!b.isBone)return null
  let root=b
  while(root&&root.name!=='shoulderL'&&root.name!=='shoulderR')root=root.parent
  if(!root)return null
  const bone=map[b.name]=new T.Bone()
  bone.name=b.name;bone.net=Q();bone.here=V()
  bone.position.copy(b.home);bone.home=b.home.clone()
  return bone
 })
 for(const [i,b] of arms.entries())if(b){
  const parent=rig.bones[i].parent
  ;(map[parent.name]||parent).add(b)
 }
 const shade=new T.Skeleton(arms.map((b,i)=>b||rig.bones[i]),rig.boneInverses.slice())
 const geo=isolate(shape.body,arms)
 const performer=casts(new T.SkinnedMesh(geo,material),CAST)
 performer.name='Mirage arms'
 performer.frustumCulled=false;performer.bind(shade,new T.Matrix4())
 actor.root.add(performer)
 const {f,stitch,finish}=loom(actor,shade,trim,null,shape.body)
 const limbs=[]
 for(const s of [-1,1]){
  const k=s===1?'L':'R'
  const sh=map['shoulder'+k],arm=map['upperArm'+k],elbow=map['foreArm'+k],hand=map['hand'+k]
  sh.position.add(V(s*.013,-.012,-.194))
  armlets(f,shape,s,k,stitch)
  const fore=map['middle1'+k].home.clone(),side=map['index1'+k].home.clone().sub(map['pinky1'+k].home)
  const wrist=orientation(fore,side).invert()
  limbs.push({s,k,sh,arm,elbow,hand,wrist})
 }
 finish()
 actor.second=map
 let flourish=0
 return (t,dt,state)=>{
  const run=actor.running,magic=actor.magic||0
  const flick=state.weave??magic
  flourish=damp(flourish,flick,16,dt)
  for(const {s,k,sh,arm,elbow,hand,wrist} of limbs){
   const u=actor.phase*TAU+s*.74
   const pulse=sin(t*3.661+s*.61),move=sin(u)*run
   const sway=sin(t*1.76+s*.51)
   rotate(sh,.121*move,-s*(.035*sway+.14*move),s*(.124+.046*pulse+.18*flourish))
   fk(arm)
   // Reach up and out in anticipation, then fold the fingers into the
   // centre of the trail. The two sides are a small beat apart.
   const circle=state.spellBeat??(t*3.62)
   const f=flourish,scan=circle+s*.451
   const x=.452+.055*sway-.047*move+f*(.081+.166*sin(scan))
   const y=.287+.056*pulse+.033*move+.047*run+f*(.021+.153*cos(scan))
   const z=.127+.053*sway+.077*move+.201*f-.182*run
   const sag=state.stagger||0,tilt=(state.tiltAway||0)*s
   const end=V(s*(x-.149*sag),y-.416*sag+.201*tilt,z-.272*tilt).applyQuaternion(actor.b.chest.net).add(arm.here)
   const pole=V(s*.49,-.904,-.58).applyQuaternion(actor.b.chest.net)
   reach(arm,elbow,hand,end,pole,dt)
   const fingers=V(s*(.611+.118*move-.511*f),.673+.178*sway-.395*f,.142+.681*f)
   const edge=V(-s,.481+.334*f,.278-.642*f)
   const q=orientation(fingers,edge).multiply(wrist)
   hand.quaternion.copy(elbow.net).invert().multiply(actor.b.chest.net).multiply(q);fk(hand)
   half(map['shoulderHalf'+k],arm);half(map['elbow'+k],elbow)
   half(map['foreArmTwistA'+k],hand,.34);half(map['foreArmTwistB'+k],hand,.69)
   for(const [j,d] of ['index','middle','ring','pinky','thumb'].entries()){
    const reach=clamp(.321+.112*run+.093*j+.059*pulse+f*(.42*sin(scan+.594*j)-.138))
    for(let i=1;i<=3;i++){
     const ph=map[d+i+k]
     if(!ph)continue
     if(d==='thumb')ph.rotation.set(.26*reach+.059,s*.39*reach,-s*.304)
     else ph.rotation.set(.33*reach,-s*reach*(i===1?.59:1.04),-s*reach*.52+s*(1.71-j)*.104*(i===1))
    }
   }
  }
 }
}

