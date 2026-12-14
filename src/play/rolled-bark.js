// The last handhold rounds from a vertical trunk onto a horizontal
// branch. A vertical height test has no answer just before the lip.
// Look down at 45 degrees from the climber's side instead. Rasterise
// only the handspan of wood needed by the loose front of the dhoti.
import {V,min,max,floor,mix,abs} from '../math.js'

const k=Math.SQRT1_2,step=.006,nx=73,nz=151,x0=(nx-1)/2,z0=103
export class RolledBark{
 constructor(o){
  const {root,dir,cross}=o,{xyz,idx}=o.stem.shape
  this.origin=root
  this.side=cross
  this.up=V(dir.x*k,k,dir.z*k)
  this.out=V(-dir.x*k,k,-dir.z*k)
  const points=new Float32Array(xyz.length)
  for(let i=0;i<xyz.length;i+=3){
   const x=xyz[i]-root.x,z=xyz[i+2]-root.z,h=xyz[i+1]-root.y
   const reach=x*dir.x+z*dir.z
   points[i]=x0+(x*cross.x+z*cross.z)/step
   points[i+1]=(h-reach)*k
   points[i+2]=z0+(h+reach)*k/step
  }
  const cover=this.cover=new Float32Array(nx*nz).fill(-1)
  for(let i=0;i<idx.length;i+=3){
   const a=3*idx[i],b=3*idx[i+1],c=3*idx[i+2]
   const x=points[a],u=points[b],v=points[c]
   const z=points[a+2],p=points[b+2],q=points[c+2]
   const lo=max(0,Math.ceil(min(z,p,q))),hi=min(nz-1,floor(max(z,p,q)))
   if(lo>hi)continue
   const left=max(0,Math.ceil(min(x,u,v))),right=min(nx-1,floor(max(x,u,v)))
   const det=(u-x)*(q-z)-(v-x)*(p-z)
   if(left>right||abs(det)<1e-8)continue
   const y=points[a+1],dy=points[b+1]-y,ey=points[c+1]-y
   for(let j=lo;j<=hi;j++)for(let m=left;m<=right;m++){
    const s=((m-x)*(q-z)-(j-z)*(v-x))/det
    const t=((j-z)*(u-x)-(m-x)*(p-z))/det
    if(s<-.00001||t<-.00001||s+t>1.00001)continue
    const index=j*nx+m
    cover[index]=max(cover[index],y+dy*s+ey*t)
   }
  }
  // Silk spans the gaps between strands. Carry high points across
  // narrow grooves, limiting the slope in both directions. A single
  // thread must never be driven deep into a seam by the next frame.
  const along=step*1.07,side=step*.69
  for(let j=0;j<nz;j++){
   const r=j*nx
   for(let i=r+1;i<r+nx;i++)cover[i]=max(cover[i],cover[i-1]-side)
   for(let i=r+nx-2;i>=r;i--)cover[i]=max(cover[i],cover[i+1]-side)
  }
  for(let i=nx;i<cover.length;i++)cover[i]=max(cover[i],cover[i-nx]-along)
  for(let i=cover.length-nx-1;i>=0;i--)cover[i]=max(cover[i],cover[i+nx]-along)
  const tmp=cover.slice()
  for(let j=0;j<2;j++){
   for(let i=1;i<cover.length-1;i++)tmp[i]=.25*(cover[i-1]+cover[i+1])+.5*cover[i]
   for(let i=nx;i<cover.length-nx;i++)cover[i]=.25*(tmp[i-nx]+tmp[i+nx])+.5*tmp[i]
  }
 }
 at(across,up){
  const x=x0+across/step,z=z0+up/step
  if(x<0||x>=nx-1||z<0||z>=nz-1)return -1
  const i=floor(x),j=floor(z),f=this.cover,n=j*nx+i
  return mix(mix(f[n],f[n+1],x-i),mix(f[n+nx],f[n+nx+1],x-i),z-j)
 }
}
