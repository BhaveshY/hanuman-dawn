// Compact the trees separately for each eye and the light. The original
// stands remain responsible for distance, visibility and level of detail.
// Positions, pigments and the active indices travel together.
import {Box3,DynamicDrawUsage,Frustum,InstancedBufferAttribute,InstancedMesh,Matrix4} from 'three'
import {extent} from './garden-view.js'

export function standView(scene,sources){
 const clip=new Matrix4(),f=new Frustum(),check=new Box3()
 const rows=[],batches=[],hidden=[]
 function add(entries){
  const groups=new Map()
  function groupFor(source,g,leaves){
   let group=groups.get(g)
   if(!group){
    group={source,g,count:0,measure:leaves?extent(g):null}
    groups.set(g,group)
    if(!g.boundingBox)g.computeBoundingBox()
   }
   group.count+=source.count
   return group
  }
  for(const entry of entries){
   const source=entry.mesh||entry,variant=entry.variant
   const tips=!!variant,leaves=tips||source.material.name==='canopy'
   const g=tips?variant.fine:source.geometry,group=groupFor(source,g,leaves)
   const far=tips?groupFor(source,variant.coarse,leaves):null
   const cells=[]
   for(let i=0;i<source.count;i++){
    source.getMatrixAt(i,clip)
    // The alternate index uses a subset of the fine vertices. Every
    // shifted point stays between its original position and the middle
    // of an edge. Both endpoints are inside the same source box.
    const box=g.boundingBox.clone().applyMatrix4(clip)
    const s=group.measure
    // Include both the common wind and the extra beat of a leaf tip.
    const sway=tips?.116*s.flex+.014:s?s.flex*(.156+.013*s.span*clip.getMaxScaleOnAxis()):0
    cells.push({box,sway})
   }
   rows.push({source,group,far,cells})
  }
  for(const group of groups.values()){
   const {source,g,count}=group
   const mesh=group.mesh=new InstancedMesh(g,source.material,count)
   mesh.name='Within view · '+source.name
   mesh.count=0;mesh.visible=false
   mesh.instanceMatrix.setUsage(DynamicDrawUsage)
   if(source.instanceColor)mesh.instanceColor=new InstancedBufferAttribute(new Float32Array(count*3),3).setUsage(DynamicDrawUsage)
   mesh.matrixAutoUpdate=false;mesh.frustumCulled=false
   group.layers=[]
   scene.add(mesh);batches.push(group)
  }
 }
 add(sources)
 function update(a,n){
  a.clearUpdateRanges();a.addUpdateRange(0,n*a.itemSize);a.needsUpdate=true
 }
 // Positions and pigments are baked with the cell bounds. Keep a
 // separate ordered selection per pass so the river and the sun never
 // overwrite a buffer already being consumed by the eye.
 function select(group,layer){
  const {mesh,layers}=group
  if(!layers[layer]){
   const used=layers.length>0
   layers[layer]={
    cells:[],dirty:false,
    matrix:used?mesh.instanceMatrix.clone():mesh.instanceMatrix,
    colour:used?mesh.instanceColor?.clone():mesh.instanceColor
   }
  }
  return layers[layer]
 }
 function prepare(camera,light,layer=0){
  f.setFromProjectionMatrix(clip.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse))
  const breeze=Math.abs(light.u.breeze.value)
  const eye=camera.position
  const margin=layer===0?(1.1*eye.distanceTo(light.u.hero.value)+1.85)**2:0
  for(const {mesh} of batches)mesh.count=0
  for(const {source,group,far,cells} of rows){
   if(!source.visible||!source.layers.isEnabled(layer))continue
   source.visible=false
   hidden.push(source)
   if(!f.intersectsObject(source))continue
   const target=far&&source.geometry===far.g?far:group
   const {mesh}=target
   const slot=select(target,layer)
   const from=source.instanceMatrix.array,to=slot.matrix.array
   const shades=source.instanceColor?.array,colours=slot.colour?.array
   for(let i=0,j=0;i<cells.length;i++,j+=16){
    const {box,sway}=cells[i]
    if(far||!sway||!margin||(from[j+12]-eye.x)**2+(from[j+14]-eye.z)**2>margin){
     if(!f.intersectsBox(check.copy(box).expandByScalar(.012+sway*breeze)))continue
    }
    const n=mesh.count++
    if(slot.cells[n]===cells[i])continue
    slot.cells[n]=cells[i]
    slot.dirty=true
    if(colours){
     const x=n*3,y=i*3
     colours[x]=shades[y];colours[x+1]=shades[y+1];colours[x+2]=shades[y+2]
    }
    for(let k=0;k<16;k++)to[n*16+k]=from[j+k]
   }
  }
  for(const {mesh,layers} of batches){
   if(!mesh.count)continue
   const slot=layers[layer]
   mesh.layers.set(layer);mesh.visible=true
   mesh.instanceMatrix=slot.matrix
   mesh.instanceColor=slot.colour??null
   if(!slot.dirty)continue
   slot.dirty=false
   update(mesh.instanceMatrix,mesh.count)
   if(mesh.instanceColor)update(mesh.instanceColor,mesh.count)
  }
 }
 function restore(){
  for(const m of hidden)m.visible=true
  hidden.length=0
  for(const {mesh} of batches)mesh.visible=false
 }
 return {prepare,restore,add}
}
