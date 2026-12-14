import * as T from 'three'
import {V,TAU,UP,X,Z,vec,sin,cos,abs,floor,scaled} from '../math.js'
import {Form,texture} from '../form.js'
import {casts} from '../film/light.js'

function matches(attr,ref){
 const a=attr.array,b=ref.array,n=a.length
 if(ref.constructor!==attr.constructor||a.constructor!==b.constructor||attr.itemSize!==ref.itemSize||
    attr.normalized!==ref.normalized||attr.gpuType!==ref.gpuType||
    a[n-1]!==b[n-1]||a[n-4]!==b[n-4]||a[n>>1]!==b[n>>1])return false
 // Compare storage, including the sign of zero. Odd-length 16-bit index
 // lists need the byte path. A view never copies the source storage.
 const Type=(a.byteOffset|b.byteOffset|a.byteLength)&3?Uint8Array:Uint32Array
 const size=a.byteLength/Type.BYTES_PER_ELEMENT
 const left=new Type(a.buffer,a.byteOffset,size),right=new Type(b.buffer,b.byteOffset,size)
 for(let i=0;i<size;i++)if(left[i]!==right[i])return false
 return true
}

// Sectors are broken up by material, height and viewing distance. The children
// remain in world space, so wind, light and wetness have no tile discontinuities.
export class SetBuilder {
 constructor(film,land){
  this.film=film;this.scene=film.scene;this.light=film.light;this.land=land
  this.material={};this.textures={};this.batch=new Map();this.sectors=[];this.trees=[];this.waterfalls=[]
  this.lights=[];this.moving=[];this.homes=[];this.metrics={made:0,triangles:0}
  this.clearing={duelA:new T.Vector4(0,0,0,0),duelB:new T.Vector4(0,0,0,0)}
 }
 async load(ids){
  await Promise.all(ids.split(' ').map(async id=>{
   const name=id.startsWith('bark-')||id.startsWith('ground-')?('ground/'+id):id.startsWith('leaf-')?'leaves/'+id:('props/'+id+'_c')
   this.textures[id]=await texture(name+'.webp',{srgb:!id.endsWith('-n'),aniso:2})
  }))
 }
 mat(name,options){
  return this.material[name]??=this.light.mat(name,options)
 }
 form(name,p,range=119,cast=true,size=28){
  const pt=vec(p)
  const key=name+'|'+range+'|'+cast+'|'+floor(pt.x/size)+'|'+floor(pt.y/size)+'|'+floor(pt.z/size)
  let entry=this.batch.get(key)
  if(!entry){
   entry={form:new Form(),name,range,cast}
   if(name==='canopy'){entry.form.clearance=this.land;entry.form.nursery=this}
   this.batch.set(key,entry)
  }
  return entry.form
 }
 add(mesh,range,cast=false,meta={}){
  if(cast)casts(mesh,cast===true?1:cast)
  if(!mesh.parent)this.scene.add(mesh)
  mesh.matrixAutoUpdate=false;mesh.updateMatrix()
  mesh.geometry.computeBoundingSphere()
  const b=mesh.geometry.boundingSphere.clone().applyMatrix4(mesh.matrix)
  this.metrics.made++;this.metrics.triangles+=(mesh.geometry.index?.count||mesh.geometry.attributes.position.count)/3*(mesh.count||1)
  this.sectors.push({mesh,p:b.center,r:b.radius,range,...meta})
  return mesh
 }
 flush(filter=null){
  for(const [key,entry] of this.batch){
   let {form,name,range,cast}=entry
   if(filter&&!filter(name))continue
   this.batch.delete(key)
   if(!form.count)continue
   const mat=this.material[name]
   if(!mat)throw Error('Missing pigment '+name)
   const obj=form.mesh(mat);obj.name=name
   if(this.inspect)this.inspect(obj,form)
   if(form.farIndex){
    const g=obj.geometry
    const fine=g.index
    g.setIndex(form.farIndex)
    const coarse=g.index
    g.setIndex(fine)
    this.add(obj,range,cast,{detail:{fine,coarse,near:true,reach:16}})
   }else this.add(obj,range,cast)
  }
 }
 // Fixed grids, pigments and UVs live as long as the valley. Share exact
 // attributes with WebGL. Shorter matching runs keep their own draw length
 // but use a view into the same immutable array. Positions, normals,
 // instances and swappable detail indices are private to each surface.
 shareSurfaces(){
  const seen=new Set(),fixed=[]
  function add(g,name,attr){
   if(attr?.isBufferAttribute&&!attr.isInstancedBufferAttribute&&
      attr.usage===T.StaticDrawUsage&&attr.array.length>=256)fixed.push({g,name,attr})
  }
  for(const {mesh,detail} of this.sectors){
   const g=mesh.geometry
   if(seen.has(g))continue
   seen.add(g)
   if(!detail)add(g,'index',g.index)
   for(const name of ['uv','color','accent'])add(g,name,g.getAttribute(name))
  }
  const pool=new Map()
  fixed.sort((a,b)=>b.attr.array.length-a.attr.array.length)
  for(const {g,name,attr} of fixed){
   const a=attr.array
   // Only group plausible matches. Check the full stream, including
   // signed zeros, before sharing. Prefer the shortest matching array.
   const key=name+' '+a[0]+' '+a[3]+' '+a[7]+' '+a[11]+' '+a[63]
   const list=pool.get(key)
   if(!list){pool.set(key,[attr]);continue}
   const same=list.findLast(ref=>matches(attr,ref))
   if(same===attr)continue
   if(same&&same.array.length===a.length){
    if(name==='index')g.setIndex(same)
    else g.setAttribute(name,same)
   }else{
    if(same)attr.array=same.array.subarray(0,a.length)
    list.push(attr)
   }
  }
 }
 // Linking the shaders does not build every Metal pipeline. The court
 // and river warm their own materials. Pre-draw the understory and
 // shrine as well, including the transparent smoke and bell fittings.
 // A turn towards the sanctum can reveal all of them at once.
 warmSurfaces(){
  const {gl,camera,sceneTarget}=this.film
  const needed=new Set(['mossBed','deula','surya','ghanta','Incense','powder','coal','petals'])
  const pass=new T.Scene(),ranges=[],before=gl.getRenderTarget()
  try{
   for(const {mesh} of this.sectors){
    if(!needed.delete(mesh.material.name))continue
    // Reuse the exact vertex layout and attachments. A single triangle
    // is enough to load the buffers and establish the draw pipeline.
    const {geometry,material}=mesh
    const {start,count}=geometry.drawRange
    const draw=new T.Mesh(geometry,material)
    draw.matrix.copy(mesh.matrix);draw.matrixAutoUpdate=false
    draw.frustumCulled=false
    pass.add(draw)
    ranges.push([geometry,start,count])
    geometry.setDrawRange(start,Math.min(3,count))
    if(!needed.size)break
   }
   gl.setRenderTarget(sceneTarget)
   gl.render(pass,camera)
  }finally{
   for(const [g,start,count] of ranges)g.setDrawRange(start,count)
   gl.setRenderTarget(before)
  }
 }
 cull(camera,scale=1){
  const eye=camera.position
  for(const e of this.sectors){
   let limit=e.r+e.range*(e.range<195?scale:1)
   const d2=eye.distanceToSquared(e.p)
   e.mesh.visible=d2<limit*limit
   if(e.variant&&e.mesh.visible){
    const v=e.variant,near=d2<(e.r+v.reach+(v.near?1.31:-1.31))**2
    if(near!==v.near){
     e.mesh.geometry=near?v.fine:v.coarse
     v.near=near
    }
   }
   const detail=e.detail
   if(detail&&e.mesh.visible){
    const near=d2<(e.r+detail.reach+(detail.near?1.31:-1.31))**2
    if(near!==detail.near){
     e.mesh.geometry.setIndex(near?detail.fine:detail.coarse)
     detail.near=near
    }
   }
  }
 }
}
export function side(d,scale=1){return V(-d.z,0,d.x).normalize().multiplyScalar(scale)}
export function plane(form,a,b,c,d,ink,rev=false,size=[1,1],accent){
 const start=form.count
 const list=[a,b,c,d]
 list.forEach((p,i)=>form.point(p,Array.isArray(ink)?ink[i]:ink,[i===1||i===2?size[0]:0,i>1?size[1]:0],null,accent?.(i,p)))
 form.quad(start,start+1,start+2,start+3,rev)
}
export function beam(f,a,b,r,c,ry=r,{up=UP,tile=1,mitre=false,flare=0}={}){
 const axis=b.clone().sub(a).normalize()
 if(abs(axis.dot(up))>.97)up=Z
 const side=V().crossVectors(up,axis).normalize()
 const normal=V().crossVectors(axis,side).normalize()
 const dist=a.distanceTo(b)
 const corners=[]
 for(const [dx,dy] of [[-1,-1],[1,-1],[1,1],[-1,1]]){
  const p=V().addScaledVector(side,dx*r).addScaledVector(normal,dy*ry)
  // A continuous cornice meets its neighbour on the diagonal. A
  // masonry ring widens the outer edge of each wedge to match the arc.
  const lo=a.clone().add(p),hi=b.clone().add(p)
  if(mitre){lo.addScaledVector(axis,-dx*r);hi.addScaledVector(axis,dx*r)}
  if(flare){lo.addScaledVector(side,-dx*flare);hi.addScaledVector(side,dx*flare)}
  corners.push([lo,hi])
 }
 for(let i=0;i<4;i++){
  const j=(i+1)%4
  plane(f,corners[i][0],corners[j][0],corners[j][1],corners[i][1],c,false,[tile*((i%2)?ry:r)*2,tile*dist])
 }
 if(!mitre)for(let k=0;k<2;k++)plane(f,...corners.map(v=>v[k]),c,!k,[tile*r*2,tile*ry*2])
}
export function box(f,p,w,h,d,c,rot=0,tile=1){
 const start=V(sin(rot)*d*.5,0,cos(rot)*d*.5)
 beam(f,p.clone().sub(start),p.clone().add(start),w*.5,c,h*.5,{tile})
}
export function turned(f,p,profile,c,cols=16,flute=null){
 for(let i=1;i<profile.length;i++){
  const [y0,r0,t0=1]=profile[i-1],[y1,r1,t1=1]=profile[i]
  f.grid(cols,1,(u,v)=>{
   const y=v?y1:y0,r=(v?r1:r0)*(flute?flute(u,y):1)
   return {p:p.clone().add(V(r*sin(u*TAU),y,r*cos(u*TAU))),uv:[u,y],c:scaled(c,v?t1:t0)}
  },false,true)
 }
}
export function band(f,center,radius,rad,ink,up=UP,n=14,sides=5){
 const x=V().crossVectors(up,abs(up.x)>.91?Z:X).normalize(),z=V().crossVectors(x,up).normalize()
 f.grid(n,sides,(u,v)=>{
  const t=u*TAU,a=v*TAU,r=radius+cos(a)*rad
  return {p:center.clone().addScaledVector(x,sin(t)*r).addScaledVector(z,cos(t)*r).addScaledVector(up,sin(a)*rad),c:ink}
 },false,true)
}
export function simpleCoat(set,name,img,scale=1,extra=''){
 const values={scan:set.textures[img]}
 return set.mat(name,{values,declarations:'uniform sampler2D scan;',double:true,
 surface:'base*=texture2D(scan,uv).rgb*'+Number(scale).toFixed(3)+';gloss=.042;'+extra})
}
export const breakFrame=()=>new Promise(r=>setTimeout(r,0))
