import {V,mix,clamp} from '../math.js'

export const W=2048,H=448
const N=W*H*2
// A single texture contains the two solutions. Sampling twice at the
// same world coordinate also works when the river is still rising.
export function unpackCurrent(bytes){
 if(bytes.length!==N*4)throw Error('Incorrect stream survey length')
 const data=new Uint8Array(N*4)
 for(let row=0;row<2*H;row++){
  let a=0,b=0,c=0,d=0
  for(let k=row*W,end=k+W;k<end;k++){
   data[4*k]=a+=bytes[k];data[4*k+1]=b+=bytes[k+N]
   data[4*k+2]=c+=bytes[k+2*N];data[4*k+3]=d+=bytes[k+3*N]
  }
 }
 return data
}
function bilinear(a,k,x,z){
 return mix(mix(a[k],a[k+4],x),mix(a[k+W*4],a[k+W*4+4],x),z)
}
export class Stream {
 constructor(data){this.data=data}
 at(x,z,rise,out=V(),shore=null){
  const a=this.data
  const i=clamp((x-54)*8-.5,0,W-1.001),j=clamp((z+28)*8-.5,0,H-1.001)
  const k=4*((i|0)+(j|0)*W),u=i-(i|0),v=j-(j|0),m=k+4*W*H
  const high=clamp(rise)
  const X=mix(bilinear(a,k,u,v),bilinear(a,m,u,v),high)
  const Z=mix(bilinear(a,k+1,u,v),bilinear(a,m+1,u,v),high)
  const foam=mix(bilinear(a,k+2,u,v),bilinear(a,m+2,u,v),high)
  if(shore)shore.gap=mix(bilinear(a,k+3,u,v),bilinear(a,m+3,u,v),high)*.01
  // Middle component is the concentration of entrained air.
  return out.set(X*(8/255)-4,foam/255,Z*(8/255)-4)
 }
}
export async function feedStream(land){
 const src=await fetch('art/light/stream.silk')
 if(!src.ok)throw Error('Missing stream survey')
 const bytes=await new Response(src.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()
 land.stream=new Stream(unpackCurrent(new Uint8Array(bytes)))
}

