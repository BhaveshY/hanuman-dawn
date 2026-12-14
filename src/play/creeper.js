import {PI,V,forward,direction,flat,clamp,sin,min,max,sqrt,mix,ramp} from '../math.js'
import {Trunk} from './bark.js'

// Grow the braid up the exposed edge of the actual support. At the top,
// its outer strands spread across the wood and make a shallow rounded lip
// shared by the rendered bark, hands and feet.
export function creeper(land,o){
 const axis=direction(o.foot,o.end),dir=forward(axis),cross=forward(axis+PI*.5)
 const distance=flat(o.end,o.foot)
 const host=land.surface(o.end.x,o.end.z,o.end.y+.16,.018).room
 const sample=s=>land.platform(host,o.foot.x+dir.x*s,o.foot.z+dir.z*s)
 let start=0,stop=distance
 for(let k=0;k<15;k++){
  const mid=(start+stop)/2
  if(sample(mid)>o.end.y-.55)stop=mid
  else start=mid
 }
 const reach=stop-.211
 const y=min(o.end.y-.054,sample(stop+.014)-.014)
 const root=o.foot.clone().addScaledVector(dir,reach).setY(y)
 const height=y-o.foot.y
 const base=min(.793,max(.196,.426+.347*(reach-.64)/height))
 const low=o.foot.clone().addScaledVector(dir,base)
 const radius=.195
 const center=(level,q=V())=>{
  const t=clamp((level-o.foot.y)/height)
  const bow=sin(PI*t),curl=sin(2.64*PI*t+o.id*2.7)
  const off=min(.095,height*.014)*bow
  return q.copy(low).lerp(root,mix(t,t*t*(3-2*t),.226))
   .addScaledVector(cross,curl*off).addScaledVector(dir,-.59*off).setY(level)
 }
 const shape={
  bottom:o.foot.y-.52,top:y+.35,center,
  cut(q,x,z){
   const c=center(q.y)
   const d=(q.x-c.x)*z-(q.z-c.z)*x
   return d*d<radius*radius?sqrt(radius*radius-d*d):-1
  }
 }
 const stem=new Trunk(null,shape,o.foot,radius,y+.084,'braid')
 const entry=center(o.foot.y+.67).addScaledVector(dir,-.512).setY(o.foot.y)
 const collar=(u,v)=>root.clone().addScaledVector(dir,u).addScaledVector(cross,v)
 const crown=sample(reach+.919)-.027
 // The near quarter supports both hands. The back fans out into
 // the host, whose rounded shoulder may start well below its centre.
 const run=distance-reach
 const spread=clamp(.412*run,.367,.938)
 const depth=clamp(.69*run+.511,1.284,2.506)
 const radiusAt=u=>.171+.191*ramp(-.196,.173,u)+spread*ramp(.203,.591,u)
 const branch=land.log(collar(-.219,0),collar(depth,0),radiusAt(depth),{sill:true,hidden:true})
 branch.height=(x,z,pad=0)=>{
  const dx=x-root.x,dz=z-root.z
  const u=dx*dir.x+dz*dir.z,v=dx*cross.x+dz*cross.z
  if(u<-.222-pad||u>depth+.002+pad)return -Infinity
  const radius=radiusAt(u)
  if(Math.abs(v)>radius+pad)return -Infinity
  const crest=ramp(-.249,-.082,u)
  const s=ramp(-.052,.911,u)
  const surface=mix(y-.056,y+.043,crest)+.093*s
  const h=mix(surface,crown,ramp(.47,.959,u))-.032*min(1.6,(v/radius)**2)
  if(u<.723)return h
  const support=land.platform(host,x,z,radius)
  const contact=Number.isFinite(support)?support+.003:h
  return mix(h,contact,ramp(.723,min(depth-.121,1.379),u))
 }
 const seat=(u,v)=>{
  const p=collar(u,v)
  p.y=branch.height(p.x,p.z)
  return p
 }
 // The left palm stays while the hip passes the lip. Give it a
 // separate bearing on the wider shoulder of the same wooden ridge.
 const brace={L:seat(-.088,.195),R:seat(-.14,-.11)}
 const landAt=seat(.231,0)
 landAt.y=max(landAt.y,land.ground(landAt.x,landAt.z,y+.274))
 Object.assign(o,{axis,dir,cross,low,root,height,center,stem,entry,branch,radiusAt,seat,brace,landAt,depth})
 const obstacle=land.wall(low,.197,height-.112,{root:true,leanX:root.x-low.x,leanZ:root.z-low.z})
 obstacle.stem=stem
 obstacle.taper=true
}
