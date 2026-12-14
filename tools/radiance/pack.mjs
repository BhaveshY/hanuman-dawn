// Store each shared lattice corner once. The browser builds a compact
// 3D atlas with borders, so hardware interpolation agrees at every seam.
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs'
import {gzipSync} from 'node:zlib'
const path='.cache/radiance/'
const read=(file,Type)=>{
 const b=readFileSync(path+file)
 return new Type(b.buffer,b.byteOffset,b.byteLength/Type.BYTES_PER_ELEMENT)
}
const {cells,sites,block,min,size,width,depth,texel,left,near,step}=JSON.parse(readFileSync(path+'domain.json'))
const volume=read('space.transfer',Float32Array),earth=read('floor.transfer',Float32Array)
const corners=read('corners.bin',Uint32Array)
if(volume.length!==12*sites||earth.length!==12*width*depth)throw Error('Different receiver counts')
const bytes=Buffer.alloc(12*sites),field=Buffer.alloc(4*width*depth)
const addresses=Buffer.alloc(3*cells.length)
const stride=size[0]*block+1,pitch=stride*(1+size[1]*block)
const map=new Int32Array(pitch*(size[2]*block+1)).fill(-1)
const order=new Uint32Array(sites)
let offset=0
for(const [a,cell] of cells.entries()){
 const [x,y,z]=cell.map((q,j)=>q-min[j])
 addresses.set([x,y,z],3*a)
 const base=block*(x+stride*y+pitch*z)
 for(let w=0;w<=block;w++)for(let v=0;v<=block;v++)for(let u=0;u<=block;u++){
  const lattice=base+w*pitch+v*stride+u
  const site=corners[offset++]
  order[site]=lattice;map[lattice]=site
 }
}
// Extrapolate buried values vertically. No probes under the water or
// under the terrain can add an artificial black line on the bank.
for(let i=map.length-1;i>=0;i--){
 const site=map[i]
 if(site<0||volume[12*site+11]>=0)continue
 const above=i+stride<map.length&&Math.floor(i/pitch)===Math.floor((i+stride)/pitch)?map[i+stride]:-1
 if(above>=0)volume.copyWithin(site*12,above*12,above*12+12)
}
function smooth(data,n,from,cols,row,layer){
 const out=data.slice()
 const total=data.length/12
 const axes=layer?[1,row,layer]:[1,row]
 const add=new Float64Array(12)
 const trip=(i,at)=>{
  let w=1
  const a=12*i
  if(data[a+11]<0)return
  add.fill(0)
  for(const s of axes){
   if(s===1&&(at%cols===0||at%cols===cols-1))continue
   if(s===row&&layer&&(at%layer<row||at%layer>=layer-row))continue
   for(const d of [-s,s]){
    const j=from?map[at+d]:i+d
    if(!(j>=0&&j<total)||data[j*12+11]<0)continue
    const b=j*12
    const visibility=Math.abs(data[a]-data[b])
    const ao=Math.abs(data[a+11]-data[b+11])
    const importance=(layer?.248:.52)/(1+(layer?15:6)*visibility**2+12*ao**2)
    w+=importance
    for(let k=0;k<12;k++)add[k]+=importance*data[b+k]
   }
  }
  for(let k=0;k<12;k++){
   const hold=k===11?.78:k<4?.45:.06
   out[a+k]=data[a+k]*hold+(1-hold)*(data[a+k]+add[k])/w
  }
 }
 for(let i=0;i<n;i++)trip(i,from?from[i]:i)
 return out
}
const denoise=(...args)=>smooth(smooth(...args),...args.slice(1))
const soft=denoise(volume,sites,order,stride,stride,pitch)
const floor=denoise(earth,width*depth,null,width,width,0)
const q=(v,levels=127)=>Math.round(Math.min(1,Math.max(0,v))*levels)*Math.floor(255/levels)
const lum=(f,j)=>.27*f[j]+.63*f[j+1]+.10*f[j+2]
for(let i=0;i<sites;i++){
 const j=12*i
 if(soft[j+11]<0)continue
 bytes[i]=q(soft[j]*2)
 for(let k=0;k<3;k++){
  bytes[(1+k)*sites+i]=q(.5+soft[j+1+k]*1.795)
  bytes[(4+k)*sites+i]=q(Math.sqrt(soft[j+4+k]*2.33),63)
  bytes[(8+k)*sites+i]=q(Math.sqrt(soft[j+8+k]*7.73),63)
 }
 bytes[7*sites+i]=q(.5+.5*soft[j+7],63)
 bytes[11*sites+i]=q(soft[j+11],63)
}
const n=width*depth
for(let i=0;i<n;i++){
 const j=i*12
 if(floor[j+11]<0)continue
 field[i]=q(floor[j])
 field[n+i]=q(Math.sqrt(lum(floor,j+4)*3.93),63)
 field[2*n+i]=q(Math.sqrt(lum(floor,j+8)*11.41),63)
 field[3*n+i]=q(floor[j+11],63)
}
const meta={format:1,bricks:cells.length,sites,block,min,size,width,depth,texel,left,near,step}
const header=Buffer.from(JSON.stringify(meta)+'\n')
const packed=Buffer.concat([header,addresses,bytes,field])
const gz=gzipSync(packed,{level:9})
mkdirSync('art/light',{recursive:true})
writeFileSync('art/light/valley.silk',gz)
console.log(meta,packed.length,'raw bytes',gz.length,'shipped')

