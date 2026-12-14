// Offline inspection of the same skinned animal assets and animation clips.
import * as T from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {readFileSync} from 'node:fs'
import draco from 'draco3dgltf'
import {Light} from '../src/film/light.js'
import {Animal} from '../src/cast/wildlife.js'
import {chapter} from '../src/play/story.js'
import {Journey} from '../src/play/journey.js'
import {V} from '../src/math.js'
import {namesOf} from './posed.mjs'
import {terrain} from '../src/play/land.js'

const D=await draco.createDecoderModule()
function decode(source,resolve,attributes){
 const buffer=new D.DecoderBuffer(),reader=new D.Decoder(),mesh=new D.Mesh()
 buffer.Init(new Int8Array(source),source.byteLength)
 const status=reader.DecodeBufferToMesh(buffer,mesh)
 if(!status.ok())throw Error(status.error_msg())
 const g=new T.BufferGeometry(),n=mesh.num_points()
 for(const [key,idx] of Object.entries(attributes)){
  const a=reader.GetAttributeByUniqueId(mesh,idx),v=new D.DracoFloat32Array()
  reader.GetAttributeFloatForAllPoints(mesh,a,v)
  const w=a.num_components()
  const data=Float32Array.from({length:n*w},(_,i)=>v.GetValue(i))
  g.setAttribute(key,new T.BufferAttribute(data,w))
  D.destroy(v)
 }
 const v=new D.DracoInt32Array(),index=[]
 for(let i=0;i<mesh.num_faces();i++){
  reader.GetFaceFromMesh(mesh,i,v)
  index.push(v.GetValue(0),v.GetValue(1),v.GetValue(2))
 }
 g.setIndex(index)
 for(const x of [v,reader,mesh,buffer])D.destroy(x)
 resolve(g)
}
export async function make(kind,set,scale=1){
 const bytes=readFileSync('art/cast/'+kind+'.glb')
 const end=20+bytes.readUInt32LE(12),d=JSON.parse(bytes.subarray(20,end))
 for(const m of d.materials)delete m.pbrMetallicRoughness.baseColorTexture
 d.textures=[];d.images=[]
 const json=JSON.stringify(d)
 bytes.write(json.padEnd(end-20),20)
 const model=await new GLTFLoader().setDRACOLoader({preload(){},decodeDracoFile:decode}).parseAsync(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength),'')
 return new Animal(set,model,kind,scale)
}
export async function stage(){
 const land=chapter(),j=new Journey(land),set={land,scene:new T.Scene(),light:new Light()}
 const doe=await make('doe',set),fawn=await make('fawn',set,.869)
 j.hero.copy(land.doe)
 return {land,j,doe,fawn}
}
export const round=v=>v.toArray().map(x=>+x.toFixed(4))
export function features(a,world){
 const m=a.mesh[0],root=a.root
 root.updateMatrixWorld(true)
 const jaw=a.rig.Head,who=namesOf(m)
 const hoof=Object.entries(a.rig).flatMap(([name,b])=>name.endsWith('Hoof')?[{name,b,p:b.getWorldPosition(V()),v:V(0,100,0)}]:[])
 const front=V(0,0,-12),roof=V(0,-12,0),nose=[],pad=[],verts=[]
 for(let i=0;i<m.geometry.attributes.position.count;i++){
  const p=m.getVertexPosition(i,V()).applyMatrix4(m.matrixWorld)
  const r=root.worldToLocal(p.clone())
  if(r.z>front.z)front.copy(r)
  if(r.y>roof.y&&Math.abs(r.x)<.036)roof.copy(r)
  if(r.y<.2)for(const h of hoof)if(h.name===who[i]&&p.y<h.v.y)h.v.copy(p)
  verts.push([r,p])
 }
 for(const [r,p] of verts){
  if(r.z>front.z-.012)nose.push(p)
  if(r.y>roof.y-.027&&Math.abs(r.x)<.036)pad.push(p)
 }
 const local=(b,v)=>round(b.worldToLocal(v.clone()))
 const average=(list,b)=>{const m=V();for(const v of list)m.add(v);return local(b,m.divideScalar(list.length||1))}
 const feet=hoof.map(h=>({key:h.name,root:local(root,h.v),hoof:local(h.b,h.v),delta:Math.round((h.v.y-(world?world.ground(h.v.x,h.v.z,h.p.y+.35,.04):terrain(h.v.x,h.v.z)))*1000)}))
 return {feet,nose:average(nose,jaw),crown:average(pad,jaw),tip:round(front),roof:round(roof),offset:local(root,jaw.getWorldPosition(V()))}
}
if(process.argv[1]?.endsWith('/animal-stage.mjs')){
 const {j,fawn,doe}=await stage()
 for(const a of [fawn,doe]){
  for(let i=0;i<30;i++)a.show(j.hero,0,'stand',1/60,j)
  console.log(a.kind,features(a))
 }
}

