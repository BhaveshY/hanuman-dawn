// Index the upper triangles while the cross-sections are still in
// memory. Keep the coefficients of the surface, not the construction
// meshes. This also handles a skirt of wound roots above the old wood.
import {SupportPlanes} from './support-planes.js'

const cell=(x,z)=>Math.floor(x*1.6)+4096*Math.floor(z*1.6)
const {min,max,abs,floor}=Math
export class Sapwood{
 constructor(f,begin,end){
  const grid=this.grid=new Map(),vertices=f.p,index=f.f
  const planes=this.planes=new SupportPlanes((end-begin)/3)
  for(let k=begin;k<end;k+=3){
   const ia=3*index[k],ib=3*index[k+1],ic=3*index[k+2]
   const x=vertices[ia],z=vertices[ia+2],h=vertices[ia+1]
   const ax=vertices[ib]-x,az=vertices[ib+2]-z,ah=vertices[ib+1]-h
   const bx=vertices[ic]-x,bz=vertices[ic+2]-z,bh=vertices[ic+1]-h
   const det=ax*bz-az*bx
   if(abs(det)<1e-8)continue
   const plane=planes.add(x,h,z,bz/det,-bx/det,-az/det,ax/det,ah,bh)
   const x0=floor((x+min(0,ax,bx))*1.6),x1=floor((x+max(0,ax,bx))*1.6)
   const z0=floor((z+min(0,az,bz))*1.6),z1=floor((z+max(0,az,bz))*1.6)
   for(let j=z0;j<=z1;j++)for(let i=x0;i<=x1;i++){
    const slot=i+4096*j
    let list=grid.get(slot)
    if(!list)grid.set(slot,list=[])
    list.push(plane)
   }
  }
 }
 // Both the sole above the bough and a root growing downwards
 // sample the same triangles. Thin open rims have just one crossing.
 bottom(x,z){
  return -this.surface(x,z,Infinity,-1)
 }
 top(x,z,cap=Infinity){
  return this.surface(x,z,cap,1)
 }
 surface(x,z,cap,sign){
  const list=this.grid.get(cell(x,z))
  return list?this.planes.height(list,x,z,-Infinity,cap,sign,.00001):-Infinity
 }
}

// For the hundreds of individual trees the horizontal slices already
// retain the geometry. Keep only the indices of overlapping faces per
// half-metre tile. Evaluate the support plane just under a moving foot.
export class RootSupport{
 constructor(wood,x,z,span){
  const pos=wood.xyz,ids=wood.idx
  this.xyz=pos;this.idx=ids
  const n=this.n=Math.ceil(4*span)+1,stride=n*n
  const x0=this.x=x-n*.25,z0=this.z=z-n*.25
  const slots=new Uint32Array(stride+1)
  const cells=new Int16Array(4*(ids.length/3))
  let total=0
  for(let i=0,k=0;i<ids.length;i+=3,k+=4){
   const a=3*ids[i],b=3*ids[i+1],c=3*ids[i+2]
   const left=cells[k]=floor(2*(min(pos[a],pos[b],pos[c])-x0))
   const right=cells[k+1]=floor(2*(max(pos[a],pos[b],pos[c])-x0))
   const low=cells[k+2]=floor(2*(min(pos[a+2],pos[b+2],pos[c+2])-z0))
   const high=cells[k+3]=floor(2*(max(pos[a+2],pos[b+2],pos[c+2])-z0))
   for(let j=low;j<=high;j++)for(let v=left;v<=right;v++)slots[j*n+v]++
  }
  for(let i=0;i<stride;i++)slots[i]=total+=slots[i]
  slots[stride]=total
  const items=this.triangles=ids.length<=65535?new Uint16Array(total):new Uint32Array(total)
  for(let i=0,k=0;i<ids.length;i+=3,k+=4){
   for(let j=cells[k+2];j<=cells[k+3];j++)for(let v=cells[k];v<=cells[k+1];v++){
    items[--slots[j*n+v]]=i
   }
  }
  this.first=slots
 }
 top(x,z,base){
  const i=floor((x-this.x)*2),j=floor((z-this.z)*2),n=this.n
  if(i<0||j<0||i>=n||j>=n)return base
  const place=i+j*n,end=this.first[place+1],ids=this.idx,p=this.xyz
  let height=base
  for(let k=this.first[place];k<end;k++){
   const h=this.triangles[k],a=3*ids[h],b=3*ids[h+1],c=3*ids[h+2]
   const ax=p[a],az=p[a+2],dx=x-ax,dz=z-az
   const ux=p[b]-ax,uz=p[b+2]-az,vx=p[c]-ax,vz=p[c+2]-az
   const den=ux*vz-uz*vx
   if(abs(den)<1e-10)continue
   const u=(dx*vz-dz*vx)/den
   if(u<-.00001||u>1.00001)continue
   const v=(ux*dz-uz*dx)/den
   if(v<-.00001||u+v>1.00001)continue
   height=max(height,(1-u-v)*p[a+1]+u*p[b+1]+v*p[c+1])
  }
  return height
 }
}

