// Runtime meshes with all instance transforms applied. Ground tint,
// bark, plaster, woven cloth and foliage are reduced to diffuse colour
// for indirect transport only. Fine relief stays in the live materials.
import {openSync,closeSync,writeSync,readFileSync,writeFileSync,mkdirSync} from 'node:fs'
import {Matrix4,Vector3,Color} from 'three'
import {world} from './stage.mjs'
import {ramp,clamp,mix} from '../../src/math.js'
import {floorWater} from '../../src/play/land.js'

const base='.cache/radiance/'
mkdirSync(base,{recursive:true})
const {palette:tones,side}=JSON.parse(readFileSync(base+'palette.json'))
const fd=openSync(base+'triangles.bin','w')
const bucket=Buffer.alloc(64*8192),identity=new Matrix4()
let n=0,written=0
function flush(){
 if(n)writeSync(fd,bucket,0,n)
 n=0
}
function add(A,B,C,R,G,Blu,kind,uv,a,b,c){
 const ax=B.x-A.x,ay=B.y-A.y,az=B.z-A.z,bx=C.x-A.x,by=C.y-A.y,bz=C.z-A.z
 const u=ay*bz-az*by,v=az*bx-ax*bz,w=ax*by-ay*bx
 if(u*u+v*v+w*w<1e-14)return
 if(Math.max(A.x,B.x,C.x)<-103||Math.min(A.x,B.x,C.x)>424||Math.min(A.z,B.z,C.z)>74||Math.max(A.z,B.z,C.z)<-144)return
 for(const value of [A.x,A.y,A.z,ax,ay,az,bx,by,bz,R,G,Blu]){
  bucket.writeFloatLE(value,n);n+=4
 }
 for(const i of [a,b,c]){
  bucket.writeUInt16LE(uv?Math.round(clamp(uv[2*i])*65535):0,n)
  bucket.writeUInt16LE(uv?Math.round(clamp(uv[2*i+1])*65535):0,n+2);n+=4
 }
 bucket.writeUInt32LE(kind,n);n+=4
 written++
 if(n>=bucket.length)flush()
}
const recorded={},constant=()=>[1,1,1],p=new Vector3(),q=new Vector3(),w=new Vector3()
const samples={
 bark:['bark-rugged',1.68,1.58,1.14],
 sapling:['bark-smooth',1.37,1.29,1.09],
 canopy:['canopy',.91,1.12,1.3],
 terrace:['weathered'],beams:['wood'],lattice:['wicker'],limewash:['plaster'],roof:['rooftile'],clay:['weathered'],thatch:['thatch']
}
const bright={
 ClayDiya:[.289,.099,.034],Urn:[.264,.122,.066],Flower:[.91,.37,.056],Bell:[.441,.201,.077],
 surya:[.49,.424,.33],deula:[.765,.618,.51],sandstone:[.67,.556,.416],
 spring:[.084,.156,.198],stone:[.207,.206,.122],basalt:[.138,.118,.098],brass:[.44,.43,.38]
}
const skipped=new Set(['mossBed','garden','hearth','lampOil','flame','fall','jet','kolam','petals','Incense','coal'])
const leaflets=new Set(['leafTips','newLeaf','figLeaves','orchardLeaves'])
// The same far mesh is used for light transport and for distant trees.
 // It preserves leaf area and petal silhouettes. Local folds, raised veins
 // and their moving shadows are supplied by the live renderer.
for(const {mesh:m,variant,detail} of world.sectors){
 const name=m.material.name
 if(skipped.has(name))continue
 const id=name==='canopy'?1:leaflets.has(name)?2:name==='earth'?3:name==='phosphor'?5:0
 const g=variant?.coarse||m.geometry,chart=g.attributes.uv?.array,index=(detail?.coarse||g.index)?.array
 const positions=g.attributes.position.array,rgb=g.attributes.color?.array,tag=g.attributes.accent?.array
 const trans=new Matrix4(),tint=new Color(0xffffff)
 const [scan,r=1,green=1,b=1]=samples[name]||[]
 const map=scan?tones[scan]:bright[name]||constant()
 const before=written
 for(let k=0;k<(m.isInstancedMesh?m.count:1);k++){
  if(m.isInstancedMesh){
   m.getMatrixAt(k,trans)
   if(m.instanceColor)m.getColorAt(k,tint)
  }else trans.copy(identity)
  trans.premultiply(m.matrixWorld)
  const length=index?.length??positions.length/3
  for(let i=0;i<length;i+=3){
   const a=index?.[i]??i,c=index?.[i+1]??i+1,d=index?.[i+2]??i+2
   p.fromArray(positions,3*a).applyMatrix4(trans)
   q.fromArray(positions,3*c).applyMatrix4(trans)
   w.fromArray(positions,3*d).applyMatrix4(trans)
   const avg=j=>rgb?(rgb[3*a+j]+rgb[3*c+j]+rgb[3*d+j])/3:1
   let red=r*map[0]*avg(0)*tint.r,gr=green*map[1]*avg(1)*tint.g,bl=b*map[2]*avg(2)*tint.b
   if(id===3){
    const tagAt=j=>(tag[4*a+j]+tag[4*c+j]+tag[4*d+j])/3
    const path=ramp(1.59,.43,tagAt(0)),shore=ramp(2.06,-.35,tagAt(1))
    red*=mix(mix(.128,.309,path),.207,shore)
    gr*=mix(mix(.245,.148,path),.193,shore)
    bl*=mix(mix(.066,.099,path),.157,shore)
   }else if(name==='bark'){
    const pad=ramp(.43,.88,(tag[4*a]+tag[4*c]+tag[4*d])/3)
    red=mix(red,.131,pad*.41);gr=mix(gr,.199,pad*.37)
   }else if(name==='limewash'&&chart[2*a+1]<.41){red=.418;gr=.103;bl=.036}
   add(p,q,w,clamp(red,.012,.81),clamp(gr,.013,.82),clamp(bl,.011,.81),id,id===1?chart:null,a,c,d)
  }
 }
 recorded[name]=(recorded[name]||0)+(written-before)
}
// The playable water is a depth-composited surface. Give it a diffuse
// proxy at its real elevation. The moving ripples are shaded at runtime.
let water=0
for(let x=-42;x<304;x++)for(let z=-77;z<33;z++){
 const h=floorWater(x+.5,z+.5)
 if(h< -8)continue
 p.set(x,h,z);q.set(x,h,z+1);w.set(x+1,h,z+1)
 add(p,q,w,.04,.247,.302,4)
 q.set(x+1,h,z)
 add(p,w,q,.04,.247,.302,4)
 water+=2
}
flush();closeSync(fd)
const info={triangles:written,water,side,recorded}
writeFileSync(base+'objects.json',JSON.stringify(info,null,2))
console.log(info)

