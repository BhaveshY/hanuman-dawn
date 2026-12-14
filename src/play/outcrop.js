import {V,TAU,sin,cos,min,max,floor,abs} from '../math.js'

import {SupportPlanes} from './support-planes.js'

// The exact upper faces are used for landings. Horizontal contacts use
// a stack of support planes around each individual stone, including the
// smaller pieces that jut out beyond the parent boulder. The profile of
// each layer contains everything above it, avoiding traps under lips.
const axes=24
const nx=Float64Array.from({length:axes},(_,i)=>sin(i*TAU/axes))
const nz=Float64Array.from({length:axes},(_,i)=>cos(i*TAU/axes))
const bins=10
export class Outcrop {
 constructor(land,form,first,{cliff=false}={}){
  const vertices=form.p,indices=form.f
  let x0=Infinity,x1=-Infinity,y0=Infinity,y1=-Infinity,z0=Infinity,z1=-Infinity
  const visit=(i)=>{
   const x=vertices[i],y=vertices[i+1],z=vertices[i+2]
   x0=min(x0,x);y0=min(y0,y);z0=min(z0,z)
   x1=max(x1,x);y1=max(y1,y);z1=max(z1,z)
  }
  for(let i=first;i<indices.length;i++)visit(3*indices[i])
  // The outer ridge continues well beyond the walkable valley. Keep
  // only the individual masses which actually reach the playing area.
  if(cliff&&(x1< -61||x0>384||z1< -104||z0>47||x0>61&&z1< -47))return
  const thickness=this.thickness=cliff?.18:.078
  const p=this.p=V(.5*(x0+x1),y0,.5*(z0+z1))
  const high=this.high=y1
  const size=floor((high-y0)/thickness)+1
  const widths=this.widths=new Float32Array(size*axes).fill(-1e3)
  const planes=this.planes=new SupportPlanes((indices.length-first)/3)
  const rows=this.rows=Array.from({length:bins*bins},()=>[])
  this.x0=x0;this.z0=z0
  const ix=this.ix=(bins-.00001)/(x1-x0)
  const iz=this.iz=(bins-.00001)/(z1-z0)
  const gx=x=>floor((x-x0)*ix),gz=z=>floor((z-z0)*iz)
  let radius=0
  const point=(x,z,k)=>{
   const a=x-p.x,b=z-p.z
   radius=max(radius,a*a+b*b)
   for(let j=0,i=k*axes;j<axes;j++,i++){
    const d=a*nx[j]+b*nz[j]
    if(d>widths[i])widths[i]=d
   }
  }
  function edge(a,b){
   const low=vertices[a+1],top=vertices[b+1]
   if(top<low){edge(b,a);return}
   const x=vertices[a],z=vertices[a+2]
   const row=floor((low-y0)/thickness)
   point(x,z,row)
   point(vertices[b],vertices[b+2],floor((top-y0)/thickness))
   if(top===low)return
   for(let k=row+1;k<size;k++){
    const h=y0+k*thickness
    if(h>top)break
    const t=(h-low)/(top-low)
    point(x+t*(vertices[b]-x),z+t*(vertices[b+2]-z),k)
   }
  }
  for(let i=first;i<indices.length;i+=3){
   const a=3*indices[i],b=3*indices[i+1],c=3*indices[i+2]
   edge(a,b);edge(b,c);edge(c,a)
   const x=vertices[a],z=vertices[a+2],y=vertices[a+1]
   const u=vertices[b],v=vertices[b+2],s=vertices[c],w=vertices[c+2]
   const dx=u-x,dz=v-z,ex=s-x,ez=w-z
   const det=dx*ez-dz*ex
   if(abs(det)<1e-10)continue
   const face=planes.add(x,y,z,ez/det,-ex/det,-dz/det,dx/det,vertices[b+1]-y,vertices[c+1]-y)
   const endX=gx(max(x,u,s)),endZ=gz(max(z,v,w))
   for(let m=gz(min(z,v,w));m<=endZ;m++)
    for(let n=gx(min(x,u,s));n<=endX;n++)rows[n+m*bins].push(face)
  }
  // A distant shelf high above a cliff must not project an invisible
  // barrier onto the valley floor. Use just the child's vertical span.
  if(cliff){
   for(let i=0;i<widths.length;i++){
    const end=min(widths.length,i+7*axes)
    for(let j=i+axes;j<end;j+=axes)widths[i]=max(widths[i],widths[j])
   }
  }else for(let i=widths.length-axes-1;i>=0;i--)widths[i]=max(widths[i],widths[i+axes])
  this.r=radius=Math.sqrt(radius)
  land.wall(p,radius,high-y0,{outcrop:this})
 }
 top(x,z,base=-Infinity){
  const m=floor((x-this.x0)*this.ix),k=floor((z-this.z0)*this.iz)
  if(m<0||m>=bins||k<0||k>=bins)return base
  return this.planes.height(this.rows[m+k*bins],x,z,base)
 }
 gap(x,z,out,y){
  const {p,high,widths,r,thickness}=this,dx=x-p.x,dz=z-p.z
  const lower=max(abs(dx),abs(dz))-r
  if(lower>1.41)return lower
  const row=floor(max(0,min(high,y??p.y)-p.y)/thickness)
  let gap=-Infinity,index=0
  for(let j=0,i=row*axes;j<axes;j++,i++){
   const d=nx[j]*dx+nz[j]*dz-widths[i]
   if(d>gap){gap=d;index=j}
  }
  if(out)out.set(nx[index],0,nz[index])
  return gap
 }
}
