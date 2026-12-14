import * as T from 'three'
import {texture} from '../form.js'

// Attribute planes are laid out column by column. Nearby positions
// and consecutive indices are stored as differences modulo 65536.
export function readSculpt(bytes){
 const eol=bytes.indexOf(10)
 if(eol<0||eol>80000)throw Error('Missing actor header')
 const spec=JSON.parse(new TextDecoder().decode(bytes.subarray(0,eol)))
 if(spec.version!==1||spec.bones.length!==95||spec.bind.length!==143)throw Error('Unrecognised skeleton')
 let cursor=eol+1
 function shorts(n,d,delta,scale){
  const values=scale?new Float32Array(n*d):new Uint16Array(n*d)
  for(let k=0;k<d;k++){
   let last=0
   for(let q=0,i=k;q<n;q++,i+=d){
    const raw=bytes[cursor+q]|(bytes[cursor+n+q]<<8)
    last=(raw+(delta?last:0))&65535
    values[i]=scale?((last<<16)>>16)/scale:last
   }
   cursor+=n*2
  }
  return new T.BufferAttribute(values,d)
 }
 function octets(n,d,normalized=true,gamma=false){
  const a=gamma?new Float32Array(n*d):new Uint8Array(n*d)
  for(let k=0;k<d;k++)for(let q=k;q<n*d;q+=d){
   const b=bytes[cursor++]
   a[q]=gamma?(b/255)**2:b
  }
  return new T.BufferAttribute(a,d,normalized&&!gamma)
 }
 for(const s of spec.surfaces){
  const {n,blend}=s
  const g=s.geometry=new T.BufferGeometry()
  const p=shorts(n,3,true,32000)
  for(let j=1;j<n*3;j+=3)p.array[j]+=1
  g.setAttribute('position',p)
  g.setAttribute('normal',shorts(n,3,true,2048))
  g.setAttribute('uv',s.uv?shorts(n,2,true,s.uv):new T.BufferAttribute(new Float32Array(n*2),2))
  g.setAttribute('color',octets(n,3,false,true))
  g.setAttribute('skinIndex',octets(n,4,false))
  g.setAttribute('skinWeight',octets(n,4))
  g.setAttribute('accent',octets(n,4))
  g.setIndex(shorts(s.i,1,true,0))
  if(blend.length){
   g.morphTargetsRelative=true
   const positions=g.morphAttributes.position=[],normals=g.morphAttributes.normal=[]
   for(const name of blend){
    const p=shorts(n,3,false,160000),normal=shorts(n,3,false,1024)
    p.name=normal.name=name
    positions.push(p);normals.push(normal)
   }
  }
 }
 if(cursor!==bytes.length)throw Error('Truncated sculpt')
 return spec
}
let cached
async function decode(){
 const response=await fetch('art/cast/hanuman.silk')
 if(!response.ok)throw Error('Missing sculpt')
 const buffer=await new Response(response.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()
 const spec=readSculpt(new Uint8Array(buffer))
 const maps=spec.dye={}
 if(typeof window!=='undefined')await Promise.all(Object.entries(spec.textures).map(async([name,path])=>{
  const t=await texture('cast/'+path)
  t.flipY=false
  maps[name]=t
 }))
 return spec
}
export function supply(){return cached??=decode()}

