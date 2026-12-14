import * as T from 'three'
import {V,vec,UP,X,TAU,PI,sin,cos,min,mix,color} from './math.js'

const packed=a=>a?.itemSize===3&&!a.isInterleavedBufferAttribute&&a.array instanceof Float32Array

// Rebuild the normals of a Form in its packed arrays.
// Keep the original index order and round after each face contribution.
// Non-Form geometry follows Three's own attribute path.
export function updateNormals(geometry){
 const {position}=geometry.attributes
 const faces=geometry.index?.array
 let normal=geometry.attributes.normal
 if(!faces||!packed(position)||normal&&!packed(normal)){
  geometry.computeVertexNormals()
  return
 }
 if(!normal||normal.count!==position.count){
  normal=new T.BufferAttribute(new Float32Array(position.count*3),3)
  geometry.setAttribute('normal',normal)
 }else normal.array.fill(0)
 const p=position.array,n=normal.array
 for(let i=0;i<faces.length;i+=3){
  const a=3*faces[i],b=3*faces[i+1],c=3*faces[i+2]
  const ux=p[c]-p[b],uy=p[c+1]-p[b+1],uz=p[c+2]-p[b+2]
  const vx=p[a]-p[b],vy=p[a+1]-p[b+1],vz=p[a+2]-p[b+2]
  const x=uy*vz-uz*vy,y=uz*vx-ux*vz,z=ux*vy-uy*vx
  n[a]+=x;n[a+1]+=y;n[a+2]+=z
  n[b]+=x;n[b+1]+=y;n[b+2]+=z
  n[c]+=x;n[c+1]+=y;n[c+2]+=z
 }
 for(let i=0;i<n.length;i+=3){
  const x=n[i],y=n[i+1],z=n[i+2]
  const k=1/(Math.sqrt(x*x+y*y+z*z)||1)
  n[i]=x*k;n[i+1]=y*k;n[i+2]=z*k
 }
 normal.needsUpdate=true
}

// A paint number denotes one fixed sRGB pigment. Positions have their
// own output slots, so the shared colour is only ever read here.
const pigments=new Map(),plain=[0,0,0,0]
function pigment(value){
 if(typeof value!=='number')return color(value)
 let c=pigments.get(value)
 if(!c){c=color(value);pigments.set(value,c)}
 return c
}

// Construction mesh. Coordinates are metres, +Y up, +Z toward the viewer.
export class Form {
 constructor(){this.p=[];this.uv=[];this.rgb=[];this.f=[];this.normals=[];this.a=[];this.seams=[]}
 get count(){return this.p.length/3}
 point(p,c=0xffffff,uv=plain,n=null,a=plain){
  const id=this.count
  this.p.push(p.x,p.y,p.z);this.uv.push(uv[0],uv[1])
  if(!c.isColor)c=pigment(c)
  this.rgb.push(c.r,c.g,c.b)
  this.a.push(a[0]||0,a[1]||0,a[2]||0,a[3]||0)
  if(n&&(n.x||n.y||n.z))this.normals.push(id,n.x||0,n.y||0,n.z||0)
  return id
 }
 quad(a,b,c,d,reverse=false){
  if(reverse)this.f.push(a,d,b,b,d,c)
  else this.f.push(a,b,d,b,c,d)
 }
 grid(cols,rows,sample,reverse=false,wrap=false){
  const first=this.count,stride=cols+1
  for(let j=0;j<=rows;j++){
   for(let i=0;i<=cols;i++){
    const u=i/cols,v=j/rows
    const {p,c,uv,n,a}=sample(u,v,i,j)
    this.point(p,c,uv||[u,v],n,a)
    const k=first+j*stride+i
    if(i>0&&j>0)this.quad(k-stride-1,k-stride,k,k-1,reverse)
   }
   if(wrap)this.seams.push(first+j*stride,first+j*stride+cols)
  }
  return this
 }
 // A swept path with a parallel-transport frame. Width can be elliptical.
 sweep(path,width,paint,{rows=12,sides=8,up,twist,modify,tile=1,attr,closed=false}={}){
  const curve=path.getPoint?path:new T.CatmullRomCurve3(path.map(vec),closed)
  let t=curve.getTangent(0),b=(up|| (Math.abs(t.y)<.8?UP:X)).clone()
  b.addScaledVector(t,-t.dot(b)).normalize()
  let r,n,center,w
  return this.grid(sides,rows,(u,v,i,j)=>{
   if(!i){
    const t2=curve.getTangent(v)
    b.applyQuaternion(new T.Quaternion().setFromUnitVectors(t,t2))
    t=t2
    r=b.clone().applyAxisAngle(t,twist?twist(v):0)
    n=V().crossVectors(t,r).normalize()
    center=curve.getPoint(v)
    w=typeof width==='function'?width(v):width
   }
   const theta=u*TAU
   const radial=r.clone().multiplyScalar(cos(theta)*(w.x??w[0]??w)).addScaledVector(n,sin(theta)*(w.y??w[1]??w))
   const p=center.clone().add(radial)
   if(modify)modify(p,u,v,radial,center,r,n)
   return {p,c:typeof paint==='function'?paint(u,v,p,radial):paint,uv:[u,v*tile],a:attr?.(u,v,p)}
  },false,true)
 }
 oval(center,radius,c,{cols=12,rows=8,rotate,warp,attr}={}){
  center=vec(center);radius=typeof radius==='number'?V(radius,radius,radius):vec(radius)
  return this.grid(cols,rows,(u,v)=>{
   const a=TAU*u,t=(v-.5)*PI
   const d=V(sin(a)*cos(t),sin(t),cos(a)*cos(t))
   const p=d.clone().multiply(radius)
   if(warp)warp(p,d,u,v)
   if(rotate)p.applyQuaternion(rotate)
   p.add(center)
   return {p,c:typeof c==='function'?c(u,v,p,d):c,a:attr?.(u,v,p,d)}
  },false,true)
 }
 // A finely divided border can share the coarser ring's position
 // and normal while carrying separate texture coordinates. Apply
 // positions after deforming the support and normals after welding.
 sewRing(first,coarse,count,steps){
  const joins=this.joins??=[]
  for(let i=0;i<=count*steps;i++){
   const j=first+i,a=coarse+min(count-1,Math.floor(i/steps)),s=i/steps+coarse-a
   joins.push(j,a,s)
   for(const data of [this.p,this.rgb]){
    for(let n=0;n<3;n++)data[3*j+n]=mix(data[3*a+n],data[3*a+n+3],s)
   }
  }
 }
 geometry(){
  const g=new T.BufferGeometry()
  const attr=(name,data,size)=>g.setAttribute(name,new T.Float32BufferAttribute(data,size))
  attr('position',this.p,3);attr('uv',this.uv,2);attr('color',this.rgb,3);attr('accent',this.a,4)
  g.setIndex(this.f)
  updateNormals(g)
  const ns=g.attributes.normal
  for(let i=0;i<this.seams.length;i+=2){
   const ia=this.seams[i],ib=this.seams[i+1],n=V().fromBufferAttribute(ns,ia).add(V().fromBufferAttribute(ns,ib)).normalize()
   ns.setXYZ(ia,n.x,n.y,n.z);ns.setXYZ(ib,n.x,n.y,n.z)
  }
  if(this.joins){
   const u=V(),v=V()
   for(let i=0;i<this.joins.length;i+=3){
    const j=this.joins[i],a=this.joins[i+1],s=this.joins[i+2]
    u.fromBufferAttribute(ns,a).lerp(v.fromBufferAttribute(ns,a+1),s)
    ns.setXYZ(j,u.x,u.y,u.z)
   }
  }
  const a=this.normals
  for(let i=0;i<a.length;i+=4)ns.setXYZ(a[i],a[i+1],a[i+2],a[i+3])
  return g
 }
 mesh(mat,parent){const m=new T.Mesh(this.geometry(),mat);if(parent)parent.add(m);return m}
}
export function group(parent,at){const g=new T.Group();if(parent)parent.add(g);if(at)g.position.copy(vec(at));return g}
export const texture=async(name,{repeat=true,srgb=true,aniso=4}={})=>{
 const t=await new T.TextureLoader().loadAsync('art/'+name)
 t.colorSpace=srgb?T.SRGBColorSpace:T.NoColorSpace
 if(repeat)t.wrapS=t.wrapT=T.RepeatWrapping
 t.anisotropy=aniso
 return t
}
