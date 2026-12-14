// Validate the generated river banks without a GL context. Test the actual
// tessellation at vertices, triangle centroids and all shelf joins.
import {V,min,max,abs} from '../src/math.js'
import {chapter} from '../src/play/story.js'
import {terrain,stoneFactor,crown} from '../src/play/land.js'
import {sillShape,gridSize,tileHeight} from '../src/world/earth.js'

export function edges(){
 let samples=0,worst=0
 for(let ix=-3;ix<13;ix++)for(let iz=-4;iz<3;iz++)for(let axis=0;axis<2;axis++){
  const n=gridSize(ix,iz),m=gridSize(ix+1-axis,iz+axis)
  if(n===m)continue
  const side=(k,b)=>{
   const a=axis?ix:ix+b,z=axis?iz+b:iz
   const j=k*(b?m:n),t=Math.floor(j)
   const f=i=>axis?tileHeight(a,z,i,b?0:n):tileHeight(a,z,b?0:n,i)
   return f(t)+(j===t?0:(f(t+1)-f(t))*(j-t))
  }
  for(let i=0;i<=max(n,m);i++){
   const k=i/max(n,m)
   worst=max(worst,abs(side(k,0)-side(k,1)));samples++
  }
 }
 return {samples,worst}
}
export function bodies(l=chapter()){
 let samples=0,under=0,steps=0,peak=0,hole=0,fold=0,bad=0,outline=0,support=0,surfaces=0
 const details=[]
 for(const o of l.rooms){
  if(!o.bedding)continue
  const survey=sillShape(o,max(1.67,o.p.y-terrain(o.p.x,o.p.z)+.61))
  const {cols,rows,sample}=survey
  const points=[]
  for(let j=0;j<=rows;j++){
   const row=[]
   for(let i=0;i<=cols;i++){
    const p=sample(i/cols,j/rows,i,j),world=V(p.x,p.y,p.z).add(o.p)
    const fo=stoneFactor(o,world.x,world.z)
    const q={p,world,fo}
    row.push(q)
    if(i===cols){
     if(world.distanceTo(row[0].world)>1e-7)hole++
     continue
    }
    if(!j)under=max(under,world.y-terrain(world.x,world.z))
    else{
     const below=points[j-1][i]
     const drop=world.y-below.world.y
     if(drop<-.009&&p.rho>=1){
      fold++
      if(drop<-.05)details.push({id:o.id,i,j,drop})
     }
     if(j<=rows-9){
      const diff=fo-1
      if(world.y>o.p.y-.62&&diff>.155)bad++
     }
    }
   }
   points.push(row)
   if(j<=rows-9)continue
   for(let i=1;i<=cols;i++){
    const low=points[j-1]
    for(const [a,b,c] of [[low[i-1],low[i],row[i-1]],[low[i],row[i-1],row[i]]]){
     const p=a.world.clone().add(b.world).add(c.world).multiplyScalar(1/3)
     const f=stoneFactor(o,p.x,p.z)
     const err=p.y-(o.p.y+crown(o,min(1,f),Math.atan2((p.x-o.p.x)/o.rx,(p.z-o.p.z)/o.rz)))
     outline=max(outline,(f-1)*min(o.rx,o.rz))
     if(f<.84)support=max(support,abs(err))
     if(abs(err)>.012)steps++
     peak=max(peak,abs(err));samples++
    }
   }
  }
  surfaces++
 }
 return {surfaces,samples,peak,steps,outline,support,under,hole,fold,bad,details:details.slice(0,5)}
}
if(process.argv[1]?.endsWith('/sill.mjs'))console.log(edges(),bodies())
