// Signed clearance from deformed skin to the actual radial section in mm.
// Include head, knees and thumb tips rather than testing only IK pivots.
import {V,flat,direction} from '../src/math.js'
export function inspectBark(hero,nearest=null){
 const sample=[]
 hero.root.traverse(m=>{
  if(!m.geometry)return
  const detail=m.userData.skin,head=['Face','Hair','Details','Iris'].includes(detail)||['face0','tresses','knot','earrings'].includes(m.material.name)
  const body=m.name==='bal body'
  if(!body&&!head)return
  const {skinIndex,skinWeight,position}=m.geometry.attributes
  const stride=body?1:24
  const points=[]
  for(let i=0;i<position.count;i+=stride){
   let part=head?(m.material.name==='face0'||detail==='Face'?'face':'head'):'torso'
   if(body){
    let hi=0,name
    for(let k=0;k<4;k++){
     const w=skinWeight.getComponent(i,k)
     if(w>hi){hi=w;name=m.skeleton.bones[skinIndex.getComponent(i,k)].name}
    }
    const s=name.slice(-1)
    if(name==='head')part='head'
    else if(/^(thumb|middle|index|pinky|ring|hand)/.test(name))part='palm'+s
    else if(/^(toe|foot)/.test(name))part='sole'+s
    else if(/^(thigh|shin|knee)/.test(name))part='leg'+s
    else if(/^(foreArm|upperArm|elbow)/.test(name))part='arm'+s
    if(i%(part.startsWith('palm')||part.startsWith('sole')?2:11)!==0)continue
   }
   points.push([i,part])
  }
  sample.push({m,points,position})
 })
 const q=V(),C=V(),S=V()
 return tr=>{
  hero.root.updateMatrixWorld(true)
  const result={},indices={}
  for(const {m,points,position} of sample)for(const [i,part] of points){
   if(m.isSkinnedMesh)m.getVertexPosition(i,q)
   else q.fromBufferAttribute(position,i)
   q.applyMatrix4(m.matrixWorld)
   let gap
   if(nearest){
    gap=nearest(tr,q)
    if(!Number.isFinite(gap))continue
   }else{
    tr.center(q.y,C)
    const hit=tr.bark(direction(C,q),q.y,0,1e3,S)
    if(!hit)continue
    gap=Math.round((flat(C,q)-flat(C,hit))*1000)
   }
   if(result[part]===undefined||gap<result[part]){
    result[part]=gap
    indices[part]=[i,...q.toArray().map(x=>Math.round(x*1000))]
   }
  }
  return {result,indices}
 }
}
