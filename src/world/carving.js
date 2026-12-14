import * as T from 'three'
// Undo the per-channel delta encoding without retaining a second scene graph.
export function unfold(buffer){
 const bytes=new Uint8Array(buffer)
 const size=new DataView(buffer).getUint32(0,true)
 let cursor=4+size
 const {name,vertices,indices,batches}=JSON.parse(new TextDecoder().decode(bytes.subarray(4,cursor)))
 const p=new Float32Array(3*vertices),n=new Float32Array(p.length),uv=new Float32Array(2*vertices)
 const rgb=new Float32Array(p.length),a=new Float32Array(4*vertices)
 const f=vertices>=65536?new Uint32Array(indices):new Uint16Array(indices)
 let first=0,idx=0
 for(const b of batches){
  const length=b.n
  const field=(out,stride,k,j)=>{
   const low=b.origin[j],unit=b.pitch[j]
   let last=0
   for(let i=0,t=first*stride+k;i<length;i++,t+=stride){
    last=(last+bytes[cursor+i]+(bytes[cursor+i+length]<<8))&65535
    out[t]=low+unit*last
   }
   cursor+=2*length
  }
  for(let i=0;i<3;i++)field(p,3,i,i)
  for(let i=0;i<2;i++)field(n,3,i,i+3)
  for(let i=0;i<2;i++)field(uv,2,i,i+5)
  for(let i=0;i<length;i++){
   const j=i+first,k=3*j
   let x=n[k],y=n[k+1]
   const z=1-Math.abs(x)-Math.abs(y)
   if(z<0){
    const u=x
    x=(1-Math.abs(y))*(x<0?-1:1);y=(1-Math.abs(u))*(y<0?-1:1)
   }
   const inv=1/Math.sqrt(x*x+y*y+z*z)
   n[k]=x*inv;n[k+1]=y*inv;n[k+2]=z*inv
   const r=bytes[cursor+i]/255,g=bytes[cursor+i+length]/255,bl=bytes[cursor+i+2*length]/255
   rgb[k]=b.c[0]*r;rgb[k+1]=b.c[1]*g;rgb[k+2]=b.c[2]*bl
   a[4*j]=b.metal;a[4*j+1]=b.rough
   a[4*j+3]=(r+g+bl)/3
  }
  cursor+=3*length
  let prev=0
  for(let i=0;i<b.m;i++){
   let shift=0,d=0,next
   do{
    next=bytes[cursor++]
    d|=(next&127)<<shift;shift+=7
   }while(next&128)
   prev+=(d>>>1)^-(d&1)
   f[idx++]=first+prev
  }
  first+=length
 }
 if(cursor!==buffer.byteLength||idx!==indices||first!==vertices)throw Error('Incomplete mandir '+name)
 return {name,p,n,f,rgb,a,uv}
}


export async function readArt(set,name){
 let buffer=set.marble?.[name]
 if(!buffer&&set.film.gl){
  const packed=await fetch('art/props/'+name+'.silk')
  if(!packed.ok)throw Error('Missing artwork '+name)
  buffer=await new Response(packed.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()
 }
 return buffer?unfold(buffer):null
}
export function carve(data){
 const {p,n,f,rgb,a,uv}=data
 const g=new T.BufferGeometry()
 for(const [key,values,k] of [['position',p,3],['normal',n,3],['uv',uv,2],['color',rgb,3],['accent',a,4]])g.setAttribute(key,new T.BufferAttribute(values,k))
 g.setIndex(new T.BufferAttribute(f,1))
 return g
}
