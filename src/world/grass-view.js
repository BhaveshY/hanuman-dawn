// The blades inhabit a world-aligned field. Send only rows of clumps
// whose roots can pass the vertex shader's own view-space test. Bounds
// include the full jitter interval and the four height-map samples used
// in each interpolation. No blade is individually culled by distance.
import {DataUtils,DynamicDrawUsage,InstancedBufferAttribute} from 'three'

const {min,max,abs,floor,ceil}=Math
function groundTable(hills){
 const {data,width,height}=hills.image
 const values=new Float32Array(width*height)
 for(let i=0;i<values.length;i++)values[i]=DataUtils.fromHalfFloat(data[i*4])
 return {values,w:width,h:height}
}
function ground(block,table,x,z){
 const {w,h,values}=table
 const x0=min(w-1,max(0,floor((x+block.x0+72)*2)-1)),x1=min(w-1,max(0,ceil((x+block.x1+72)*2)+1))
 const z0=min(h-1,max(0,floor((z+block.z0+116)*2)-1)),z1=min(h-1,max(0,ceil((z+block.z1+116)*2)+1))
 let lo=Infinity,hi=-Infinity
 for(let row=z0;row<=z1;row++){
  const t=row*w
  for(let col=x0;col<=x1;col++){
   const y=values[t+col]
   lo=min(lo,y);hi=max(hi,y)
  }
 }
 block.cy=(lo+hi)*.5
 block.ry=(hi-lo)*.5+.013
}
function blocksOf(seeds,step){
 const blocks=new Map()
 const group=step<.15?6:5
 for(let i=0;i<seeds.length;i+=4){
  const x=seeds[i],z=seeds[i+1],key=floor(x/group)*1024+floor(z/group)
  let b=blocks.get(key)
  if(!b){
   b={x0:Infinity,x1:-Infinity,z0:Infinity,z1:-Infinity,visible:true,rows:[]}
   blocks.set(key,b)
  }
  b.x0=min(b.x0,(x-.55)*step);b.x1=max(b.x1,(x+.55)*step)
  b.z0=min(b.z0,(z-.55)*step);b.z1=max(b.z1,(z+.55)*step)
  b.rows.push(x,z,0,step)
 }
 for(const b of blocks.values()){
  b.rx=(b.x1-b.x0)*.5;b.rz=(b.z1-b.z0)*.5
  b.cx=b.x0+b.rx;b.cz=b.z0+b.rz
  b.rows=new Float32Array(b.rows)
 }
 return [...blocks.values()]
}
export function grassView(hills){
 const table=groundTable(hills)
 const gates=[]
 const add=(geometry,seeds)=>{
  const step=Math.fround(seeds[3]),blocks=blocksOf(seeds,step)
  const attr=new InstancedBufferAttribute(new Float32Array(seeds),4)
  attr.setUsage(DynamicDrawUsage)
  geometry.setAttribute('seed',attr)
  geometry.instanceCount=seeds.length/4
  let col=NaN,row=NaN,low,high,resident=geometry.instanceCount
  gates.push(camera=>{
   const e=camera.position,p=camera.projectionMatrix.elements,v=camera.matrixWorldInverse.elements
   const c=floor(Math.fround(e.x)/step),r=floor(Math.fround(e.z)/step)
   const shift=col!==c||row!==r
   col=c;row=r
   const atX=c*step,atZ=r*step
   if(shift){
    low=Infinity;high=-Infinity
    for(const b of blocks){
     ground(b,table,atX,atZ)
     low=min(low,b.cy-b.ry);high=max(high,b.cy+b.ry)
    }
   }
   // The blade shader rejects roots more than 22 m above or below the
   // eye. Skip a whole field only when even the nearest possible height
   // is outside that interval. Keep the original instance order otherwise.
   if(e.y>high+22.125||e.y<low-22.125){
    geometry.instanceCount=0
    return
   }
   geometry.instanceCount=resident
   const ox=atX-e.x,oz=atZ-e.z
   let moved=false
   for(const b of blocks){
    const x=ox+b.cx,y=b.cy-e.y,z=oz+b.cz
    const px=x*v[0]+y*v[4]+z*v[8],py=x*v[1]+y*v[5]+z*v[9]
    const depth=x*v[2]+y*v[6]+z*v[10]-(b.rx*abs(v[2])+b.ry*abs(v[6])+b.rz*abs(v[10]))
    const dx=b.rx*abs(v[0])+b.ry*abs(v[4])+b.rz*abs(v[8])
    const dy=b.rx*abs(v[1])+b.ry*abs(v[5])+b.rz*abs(v[9])
    const visible=(abs(px)-dx)*p[0]+depth<1.46&&(abs(py)-dy)*p[5]+depth<1.94
    if(visible!==b.visible){moved=true;b.visible=visible}
   }
   if(!moved)return
   // A slight sway can change one block near the edge. Keep all
   // surviving slots in order and upload only the displaced span.
   let offset=0,start=Infinity,end=0
   for(const b of blocks){
    if(!b.visible){b.offset=-1;continue}
    if(b.offset!==offset){
     attr.array.set(b.rows,offset)
     start=min(start,offset)
     end=offset+b.rows.length
     b.offset=offset
    }
    offset+=b.rows.length
   }
   resident=geometry.instanceCount=offset/4
   if(end>start){
    const pending=attr.updateRanges[0]
    if(pending){
     start=min(start,pending.start)
     end=max(end,pending.start+pending.count)
     attr.clearUpdateRanges()
    }
    attr.addUpdateRange(start,end-start)
    attr.needsUpdate=true
   }
  })
 }
 return {add,prepare(camera){for(const gate of gates)gate(camera)}}
}
