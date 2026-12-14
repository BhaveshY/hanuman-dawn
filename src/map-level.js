// A shelf is inked once, even when it is made of several overlapping
// pieces. This is important as the branch fades on a vertical crossing.
import {TAU,min,max,sin,cos,ramp,clamp} from './math.js'
import {outline} from './play/land.js'
import {floorWeight} from './play/bearings.js'

function bough(parts,extra){
 const path=new Path2D()
 for(const {a,b,r} of parts){
  const dx=b.x-a.x,dz=b.z-a.z,u=r+extra
  const w=u/Math.max(.00001,Math.hypot(dx,dz)),x=dz*w,z=-dx*w
  // Use one winding for all the subpaths so that the overlap fills.
  path.moveTo(a.x+x,a.z+z);path.lineTo(b.x+x,b.z+z)
  path.lineTo(b.x-x,b.z-z);path.lineTo(a.x-x,a.z-z);path.closePath()
  for(const p of [a,b]){
   path.moveTo(p.x+u,p.z);path.arc(p.x,p.z,u,0,TAU);path.closePath()
  }
 }
 return path
}
function limb(parts){
 const nodes=[parts[0].a,...parts.map(w=>w.b)],x=nodes.map(p=>p.x),z=nodes.map(p=>p.z),h=nodes.map(p=>p.y)
 const width=max(...parts.map(w=>w.r))+.36
 return {x0:min(...x)-width,x1:max(...x)+width,z0:min(...z)-width,z1:max(...z)+width,
  bottom:min(...h),top:max(...h),edge:bough(parts,.232),shape:bough(parts,0)}
}
function stone(w){
 const edge=new Path2D(),{p,rx,rz}=w
 for(let n=0;n<36;n++){
  const t=TAU*n/36,scale=outline(w,t)
  edge.lineTo(p.x+sin(t)*scale*rx,p.z+cos(t)*scale*rz)
 }
 edge.closePath()
 return {x0:p.x-rx,x1:p.x+rx,z0:p.z-rz,z1:p.z+rz,rock:w,shape:edge}
}

// A section through a root should shift with its actual lean. Sample
// the same bark surface the climbing fingers follow, then interpolate
// between adjacent sections instead of re-cutting the mesh per frame.
function sections(tree){
 const step=1.5,n=Math.ceil((tree.top-tree.minY)/step)
 const slices=[]
 for(let i=0;i<=n;i++){
  const y=min(tree.top,tree.minY+i*step)
  const points=[]
  for(let k=0;k<24;k++)points.push(tree.anchor(TAU*k/24,y))
  slices.push(points)
 }
 return function draw(c,p,y,r){
  const h=clamp((y-tree.minY)/step,0,n),i=Math.floor(h),a=slices[i],b=slices[min(i+1,n)],f=h-i
  const d=max(0,y-tree.top,tree.minY-y)
  if(d>3||Math.abs(a[0].x-p.x)>r+tree.r*2||Math.abs(a[0].z-p.z)>r+tree.r*2)return
  const centre=tree.center(clamp(y,tree.minY,tree.top))
  const weight=ramp(3,0,d)*ramp(5,13,y)
  if(weight<.003)return
  c.save()
  c.globalAlpha=weight
  c.translate(centre.x,centre.z)
  const path=new Path2D()
  for(let k=0;k<a.length;k++){
   path.lineTo(a[k].x+(b[k].x-a[k].x)*f-centre.x,a[k].z+(b[k].z-a[k].z)*f-centre.z)
  }
  path.closePath()
  c.fillStyle='#243332';c.fill(path)
  c.strokeStyle='#756344';c.lineWidth=.21;c.stroke(path)
  c.strokeStyle='#9f8c6247'
  for(let i=0;i<3;i++){c.scale(.736,.736);c.stroke(path)}
  c.restore()
 }
}

export function mapLevels(land){
 const limbs=new Set(),surfaces=[],forks=new WeakMap()
 for(const item of land.pieces)if(item.parts?.length){
  for(const o of item.parts)limbs.add(o)
  surfaces.push(limb(item.parts))
 }
 for(const o of land.rooms)if(!limbs.has(o))surfaces.push(o.a?limb([o]):stone(o))
 const trunks=land.trunks.filter(t=>t.kind==='ancient'||t.kind==='arch'||t.kind==='pillar').map(sections)
 return function decks(c,j,y,r){
  const p=j.hero
  if(y>5)for(const trunk of trunks)trunk(c,p,y,r)
  const list=[]
  function add(w,scale=1){
   if(w.x0>p.x+r||w.x1<p.x-r||w.z0>p.z+r||w.z1<p.z-r)return
   const gap=w.rock?Math.abs(w.rock.p.y-y):max(0,w.bottom-y,y-w.top)
   const weight=ramp(.12,.77,floorWeight(gap*scale,0))
   if(weight>.031)list.push({w,weight})
  }
  for(const w of surfaces)add(w)
  // Only ink footholds on a tree the child is exploring. The many
  // incidental twigs above the walking trail can never obscure a path.
  const tree=j.m.mode==='tree'?j.m.attach.o:j.m.foot?.room?.tree
  if(tree?.boughs?.length){
   if(!forks.has(tree)){
    forks.set(tree,tree.boughs.map(o=>limb(o.rails.map(({p,q,r})=>({a:p,b:q,r:max(r,.226)})))))
   }
   for(const w of forks.get(tree))add(w,2.1)
  }
  list.sort((a,b)=>a.weight-b.weight)
  for(const {w,weight} of list){
   c.globalAlpha=clamp(weight*1.35)
   if(w.edge){
    c.fillStyle='#162d2c';c.fill(w.edge)
    c.fillStyle='#be9a6e';c.fill(w.shape)
   }else{
    c.strokeStyle='#192c2b';c.lineWidth=.45;c.stroke(w.shape)
    c.fillStyle=w.rock.mat==='stone'?'#c5c6aa':'#be9a6e';c.fill(w.shape)
    c.strokeStyle='#e2d9ad';c.lineWidth=.136;c.stroke(w.shape)
   }
  }
  c.globalAlpha=1
 }
}

