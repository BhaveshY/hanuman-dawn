// Sample the surface of each animated figure once in its bind pose. Keep
// references to the original vertices. Skinning weights, accessories and
// joint transforms are shared with the visible mesh. No ray from the
// camera and no distance-to-enemy test can award a hit.
import {Matrix4} from 'three'
import {plant} from './monsoon.js'
import {V,UP,clamp,sqrt,max,min,flat,ramp} from '../math.js'

const point=V()
// Transform fixed local positions into the skeleton's bind space once.
// Each retained sample needs up to four blend weights. Static trim has
// just one matrix. A future morphable body falls back to the full sampler.
function paletteOf(m,verts){
 if(m.morphTargetInfluences?.length)return null
 const {position,skinWeight,skinIndex}=m.geometry.attributes
 const total=verts.length
 const local=new Float32Array(total*3)
 const joints=m.isSkinnedMesh?new Uint16Array(total*4):null
 const weights=m.isSkinnedMesh?new Float32Array(total*4):null
 for(let k=0;k<total;k++){
  const i=verts[k]
  point.fromBufferAttribute(position,i)
  if(joints){
   point.applyMatrix4(m.bindMatrix)
   for(let h=0;h<4;h++){
    joints[4*k+h]=skinIndex.getComponent(i,h)*16
    weights[4*k+h]=skinWeight.getComponent(i,h)
   }
  }
  point.toArray(local,k*3)
 }
 return {local,joints,weights,bones:joints?new Float64Array(m.skeleton.bones.length*16):null}
}
const binding=new Matrix4(),matrix=new Matrix4()
function transform(group,buffer){
 const {mesh:m,verts,palette,offset}=group
 let j=offset*3
 if(!palette){
  for(const i of verts){
   m.getVertexPosition(i,point).applyMatrix4(m.matrixWorld).toArray(buffer,j)
   j+=3
  }
  return
 }
 const {local,joints,weights,bones}=palette
 if(!joints){
  const e=m.matrixWorld.elements
  for(let k=0;k<local.length;k+=3){
   const x=local[k],y=local[k+1],z=local[k+2]
   buffer[j++]=e[0]*x+e[4]*y+e[8]*z+e[12]
   buffer[j++]=e[1]*x+e[5]*y+e[9]*z+e[13]
   buffer[j++]=e[2]*x+e[6]*y+e[10]*z+e[14]
  }
  return
 }
 binding.multiplyMatrices(m.matrixWorld,m.bindMatrixInverse)
 const rig=m.skeleton
 for(let i=0;i<rig.bones.length;i++){
  matrix.multiplyMatrices(binding,rig.bones[i].matrixWorld).multiply(rig.boneInverses[i])
  matrix.toArray(bones,i*16)
 }
 for(let k=0,i=0;k<local.length;k+=3,i+=4){
  const x=local[k],y=local[k+1],z=local[k+2]
  let X=0,Y=0,Z=0
  for(let h=i;h<i+4;h++){
   const w=weights[h]
   if(!w)continue
   const o=joints[h]
   X+=w*(x*bones[o]+y*bones[o+4]+z*bones[o+8]+bones[o+12])
   Y+=w*(x*bones[o+1]+y*bones[o+5]+z*bones[o+9]+bones[o+13])
   Z+=w*(x*bones[o+2]+y*bones[o+6]+z*bones[o+10]+bones[o+14])
  }
  buffer[j++]=X;buffer[j++]=Y;buffer[j++]=Z
 }
}
export function samplesOf(actor){
 const groups=[]
 let count=0
 actor.root.updateMatrixWorld(true)
 actor.root.traverse(m=>{
  if(!m.isMesh||!m.geometry?.attributes.position)return
  const attrib=m.geometry.attributes,xyz=attrib.position
  const scale=m.getWorldScale(V())
  const cells=new Set(),which=[],joints=[]
  const stride=.027
  // Keep different pieces independently. A brass pendant and the cloth
  // behind it can part company as the torso turns.
  for(let i=0;i<xyz.count;i++){
   point.fromBufferAttribute(xyz,i)
   const x=Math.floor(point.x*scale.x/stride)
   const y=Math.floor(point.y*scale.y/stride)
   const z=Math.floor(point.z*scale.z/stride)
   const code=x*1048576+y*1024+z
   if(cells.has(code))continue
   cells.add(code);which.push(i)
   if(m.isSkinnedMesh){
    let best=0
    for(let k=1;k<4;k++)if(attrib.skinWeight.getComponent(i,k)>attrib.skinWeight.getComponent(i,best))best=k
    joints.push(m.skeleton.bones[attrib.skinIndex.getComponent(i,best)].name)
   }
  }
  groups.push({mesh:m,verts:new Uint32Array(which),joints,offset:count,palette:paletteOf(m,which)})
  count+=which.length
 })
 return {groups,count,buffers:[new Float32Array(count*3),new Float32Array(count*3)]}
}
export function samplePose(skin,actor){
 actor.root.updateMatrixWorld(true)
 const [prior,fresh]=skin.buffers
 for(const group of skin.groups)transform(group,fresh)
 skin.buffers[0]=fresh;skin.buffers[1]=prior
 return fresh
}

// Both surfaces can move by more than their thickness between samples.
// Subtract the motion of the rounded end, then intersect each remaining
// segment with its local ellipsoid. Earliest time of contact wins.
export const radial=.131,axial=.121,centreHeight=.411
const stretch=1/(axial*axial)-1/(radial*radial),base=1/(radial*radial)
export function intersectCloud(from,to,axis,prior,now){
 let first=2,found=-1
 const ax=axis.x,ay=axis.y,az=axis.z
 for(let k=0;k<now.length;k+=3){
  const px=prior[k]-from.x,py=prior[k+1]-from.y,pz=prior[k+2]-from.z
  const x=now[k]-to.x,y=now[k+1]-to.y,z=now[k+2]-to.z
  if(x>radial&&px>radial||x< -radial&&px< -radial||
     y>radial&&py>radial||y< -radial&&py< -radial||
     z>radial&&pz>radial||z< -radial&&pz< -radial)continue
  const dx=x-px,dy=y-py,dz=z-pz
  const h=px*ax+py*ay+pz*az,l=dx*ax+dy*ay+dz*az
  const c=(px*px+py*py+pz*pz)*base+stretch*h*h-1
  const b=(dx*px+dy*py+dz*pz)*base+stretch*l*h
  if(c>0&&b>=0)continue
  const a=(dx*dx+dy*dy+dz*dz)*base+stretch*l*l
  const disc=b*b-a*c
  if(!(disc>=0&&a>=1.e-9))continue
  const time=c>0?(-b-sqrt(disc))/a:0
  if(time<first&&time<=1){first=time;found=k}
 }
 if(found<0)return null
 const impact=V().fromArray(prior,found).lerp(V().fromArray(now,found),first)
 const centre=from.clone().lerp(to,first)
 const normal=impact.clone().sub(centre).normalize()
 // Keep the contact on the moving body at the end of the physics tick.
 const follow=V().fromArray(now,found)
 centre.add(follow).sub(impact)
 return {first,index:found/3,at:follow,centre,normal}
}

// Constrain the rounded relief to the moving surface through the recoil.
// An incoming frame may cross the whole silhouette, especially in the
// airborne arc. Orient the correction by the side it first touched.
const templeRoom=.287
function outside(p,axis,cloud,d,face=null){
 const away=face&&V()
 const escape=d.clone()
 for(let pass=0;pass<6;pass++){
  let move=0,deepest=0
  for(let i=0;i<cloud.length;i+=3){
   const x=p.x-cloud[i],y=p.y-cloud[i+1],z=p.z-cloud[i+2]
   if(x>radial||x< -radial||y>radial||y< -radial||z>radial||z< -radial)continue
   const h=x*axis.x+y*axis.y+z*axis.z
   const q=(x*x+y*y+z*z)*base+stretch*h*h-1
   if(q>=0)continue
   const w=axis.dot(d)
   const k=base+stretch*w*w
   const m=(x*d.x+y*d.y+z*d.z)*base+stretch*h*w
   if(q<deepest){
    deepest=q
    escape.set(x*base+axis.x*stretch*h,y*base+axis.y*stretch*h,z*base+axis.z*stretch*h)
    const length=escape.length()
    // Slide across the nearest face instead of sliding through an
    // adjacent finger or crest that's crossing the old recoil line.
    if(length>17&&escape.dot(d)>-length*.21){
     escape.multiplyScalar(1/length).lerp(d,.132).normalize()
     move=-q/(length*(1+sqrt(q+1)))
    }else{
     escape.copy(d);move=(-m+sqrt(m*m-k*q))/k
    }
   }
  }
  if(move<.000073)break
  p.addScaledVector(escape,min(.103,move+.00031))
  // When squeezed between two surfaces, glide round his hair as
  // the closest point on the moving creature changes.
  if(away&&away.copy(p).sub(face).lengthSq()<templeRoom*templeRoom)
   p.copy(face).add(away.setLength(templeRoom))
 }
}
function deflect(cast,j,s,cloud,axis,c,dt){
 const g=cast.marut,hit=s.contact
 const t=j.time-hit.now-hit.hold
 const backward=hit.normal.clone().negate()
 const point=V().fromArray(cloud,3*hit.index)
 const track=point.sub(hit.at).clampLength(0,.098)
 const hold=hit.centre.clone().add(track)
 if(hit.special){
  const fold=ramp(-.041,.079,t)
  // Slide out toward the child's side of the crown as it goes down.
  // This keeps the arms bent while the shoulders take the weight.
  hold.addScaledVector(hit.push,-.21*fold)
  hold.y-=.143*fold
 }
 const pressure=clamp((t+.017)/.101)
 hold.addScaledVector(backward,.048*pressure)
 const fade=ramp(hit.special?.127:hit.heavy?.084:.057,hit.special?.022:-.007,t)
 const end=c.clone().lerp(hold,fade)
 const normal=backward.lerp(g.p.clone().sub(c).normalize(),ramp(.015,.074,t)*.814).normalize()
 const prior=hit.returning
 if(prior&&hit.special){
  const budget=dt*(4.48+10.82*ramp(.003,.101,t))
  end.sub(prior).clampLength(0,budget).add(prior)
 }
 // A deflection can be close to the temple when the shoulder is
 // carrying the arc back. Let the wrist roll the light around the hair
 // before resolving its outer edge against the moving creature again.
 const face=hit.special?null:cast.hero.local('head',V(0,.141,.029))
 if(face&&end.distanceToSquared(face)<templeRoom*templeRoom)end.sub(face).setLength(templeRoom).add(face)
 outside(end,axis,cloud,normal,face)
 if(c.distanceToSquared(end)>=.0000014){
  plant(cast.hero,g,end,centreHeight)
  g.place(cast.hero,j,g.motion.t)
 }
 if(hit.special){
  hit.returning??=V()
  hit.returning.copy(UP).applyQuaternion(g.q).multiplyScalar(centreHeight).add(g.p)
 }
}

export function meetStroke(j,cast,dt){
 const b=j.trial,g=cast.marut,foe=cast.forest?.live,s=j.arts.stroke
 if(!s||s.phase!=='arc'||!b?.live||!foe||!g.visible||g.model?.scale.x<.49||
    flat(j.hero,b.p)>3.26)return
 if(s.contact){
  if(s.u>.975||b.done&&j.time-s.contact.now>.327)return
 }else if(s.u<.061||s.u>(s.special?.829:.734)||b.done||b.mist<.81)return
 const skin=foe.skin
 const cloud=samplePose(skin,foe)
 const axis=UP.clone().applyQuaternion(g.q)
 const c=g.p.clone().addScaledVector(axis,centreHeight)
 if(s.contact){deflect(cast,j,s,cloud,axis,c,dt);return}
 // During collection and on the way up, clear the body without
 // scoring. Only the downstroke can finish the sequence.
 if(s.u<(s.special?.519:.127)){
  const end=c.clone()
  outside(end,axis,cloud,g.p.clone().sub(c).normalize())
  if(end.distanceToSquared(c)>.000002){
   plant(cast.hero,g,end,centreHeight)
   g.place(cast.hero,j,g.motion.t)
   axis.copy(UP).applyQuaternion(g.q)
   c.copy(g.p).addScaledVector(axis,centreHeight)
  }
 }
 const past=skin.previous
 skin.previous={c,u:s.u,stroke:s,t:j.time}
 if(!past||past.stroke!==s||past.u>=s.u||s.u<(s.special?.552:.163)||j.time-past.t>.09)return
 const item=intersectCloud(past.c,c,axis,skin.buffers[1],cloud)
 if(!item)return
 const group=skin.groups.find(o=>item.index<o.offset+o.verts.length)
 item.joint=group.joints[item.index-group.offset]||group.mesh.parent?.name||'chest'
 item.change=c.clone().sub(past.c)
 item.speed=item.change.length()/max(.003,j.time-past.t)
 item.u=clamp(past.u+(s.u-past.u)*item.first)
 item.now=j.time
 if(!(item.speed>=1.084)||!b.struck(s,item))return
 deflect(cast,j,s,cloud,axis,c,dt)
}

