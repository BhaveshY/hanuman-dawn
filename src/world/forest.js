import {standView} from './stand-view.js'
import {bamboo} from './bamboo.js'
import {Bark,attachTree,saveFork} from '../play/bark.js'
import {RootBed,wallGap} from '../play/footing.js'
import * as T from 'three'
import {V,UP,PI,TAU,sin,min,max,abs,hypot,floor,rand,mix,scaled,flat,forward,projectXZ} from '../math.js'
import {Form} from '../form.js'
import {bed,terrain,offset,pathDistance,basin,bank,TREE,returnRoad} from '../play/land.js'
import {palettes,spray,cloudlet} from './leaf.js'
import {splitBark,vines} from './wood.js'
import {side,breakFrame} from './set.js'

function roots(f,p,w,r,axis,scale=1){
 const phase=r(0,TAU)
 const n=r.int(6,9)
 for(let i=0;i<n;i++){
  const t=phase+i*TAU/n,dir=forward(t)
  const length=r(2.69,5.64)*w*scale
  // Return each buttress inside the *curving* stem. Starting all roots
  // from the seed point leaves open cut ends when the trunk leans.
  const height=p.y+w*r(1.71,3.8)
  const crown=axis.center(height,V()).addScaledVector(dir,w*.33)
  const p1=axis.center(mix(p.y,height,.716),V()).addScaledVector(dir,w*.825)
  const p2=axis.center(p.y+w*.67,V()).addScaledVector(dir,w*1.126)
  const p3=p.clone().addScaledVector(dir,length*.57).addScaledVector(side(dir),r(-.6,.6)*w)
  const p4=p.clone().addScaledVector(dir,length)
  p3.y=terrain(p3.x,p3.z)+w*.138;p4.y=terrain(p4.x,p4.z)-w*.118
  splitBark(f,[crown,p1,p2,p3,p4],[w*.19,w*.379,w*.54,w*.28,w*.037],0xd6c6ab,{rows:15,sides:8,amp:.144,seed:t,shade:.18})
 }
}
function tree(set,f,leaves,p,rad,h,r,style,quality,lean=0){
 const axis=forward(r(0,TAU))
 const n=quality===2?8:quality===1?6:4,sz=h/(quality===2?11.2:13.9)
 const hue=r.pick(style===2?[0x659759,0x679f6e,0x7eb465]:style===1?[0x86b245,0x73ac4f,0x5ca86d]:[0x87b257,0x629558,0x599568,0x558755])
 const trunk=scaled(r.pick([0xe3ccbe,0xd3c3a9,0xc0ad9c,0xdbcdb1]),r(.83,1.26))
 const point=(k,w=0)=>offset(p,k*k*lean,h*k,0).addScaledVector(axis,w)
 const trim=q=>{
  if(quality===0||p.x>50)return q
  for(const o of set.land.get(q.x,q.z).rooms){
   if(o.type!=='limb')continue
   const y=set.land.platform(o,q.x,q.z,3.88)
   if(y!==-Infinity)q.y=max(q.y,y+4.86)
  }
  return q
 }
 const top=trim(point(1,r(-.65,.85)*sz))
 const forks=[point(-.01),point(.27,r(-.34,.34)*sz),point(.53,r(-.78,.78)*sz),point(.73,r(-1.11,1.11)*sz),top]
 forks[0].y-=rad*.87
 trim(forks[2]);trim(forks[3]);forks[3].y=max(forks[2].y+1.7,forks[3].y)
 top.y=max(forks[3].y+1.74,top.y)
 const first=f.f.length,vertex=f.count
 const rows=quality===2?28:quality?15:6,sides=quality===2?17:quality?9:6
 splitBark(f,forks,[rad*1.71,rad,rad*.81,rad*.42,rad*.073],trunk,
  {rows,sides,seed:r(),amp:.133,shade:.45})
 if(quality===2){
  roots(f,p,rad,r,new Bark(f,vertex,first,rows,sides))
  const radius=rad*5.96
  for(let j=0;j<4;j++){
   const angle=r(0,TAU)
   const start=forks[0].clone().addScaledVector(forward(angle),rad*1.033)
   const along=forks[1].clone().addScaledVector(forward(angle+.34),rad*.89)
   const end=forks[2].clone().addScaledVector(forward(angle+.65),rad*.67)
   splitBark(f,[start,along,end],[rad*.42,rad*.23,rad*.11],trunk,{rows:17,sides:7})
  }
  set.land.put('beds',new RootBed(p,radius,f,first),p.x,p.z,radius)
 }
 const shape=new Bark(f,vertex,first,rows,sides)
 shape.tone=trunk
 shape.turns=f.uv[(vertex+sides)*2]
 if(quality===2)attachTree(set.land,p,shape,rad,forks[3].y+.38)
 const count=quality===2?1.46:quality?.83:.44
 const expansion=style===1?.83:1
 cloudlet(leaves,top,V(3.43*expansion,1.75,3.39*expansion).multiplyScalar(sz),r,style,count,hue,true)
 let angle=r(0,TAU)
 const foot=quality===2?.51:.43
 for(let i=0;i<n;i++){
  angle+=2.3999+r(-.42,.42)
  const extent=r(2.51,5.72)*sz*expansion
  const fraction=i/(n-1)
  const dir=forward(angle),other=side(dir)
  const p0=forks[2].clone().lerp(forks[3],fraction)
  p0.y-=h*.046
  const p1=p0.clone().addScaledVector(dir,extent*.29).addScaledVector(other,sz*r(-.64,.64))
  p1.y+=sz*r(.45,1.43)
  const p2=p0.clone().addScaledVector(dir,extent*.69).addScaledVector(other,sz*r(-.86,.93))
  p2.y+=sz*r(1.14,2.1)
  const p3=p0.clone().addScaledVector(dir,extent);p3.y=p.y+h*min(1.02,foot+.18+fraction*.27+r(-.08,.086))
  trim(p0);trim(p1);trim(p2);trim(p3)
  const wide=rad*r(.29,.64)
  const start=f.count,tri=f.f.length
  splitBark(f,[p0,p1,p2,p3],[wide,wide*.72,wide*.49,.027],trunk,
   {sides:quality===2?9:quality?7:4,rows:quality===2?13:quality?8:4,moss:.79,seed:r()})
  saveFork(shape,f,start,tri,quality===2?13:quality?8:4,quality===2?9:quality?7:4)
  cloudlet(leaves,p3,V(r(2.02,3.26),r(1.18,1.75),r(2.03,3.62)).multiplyScalar(sz),r,style,count,hue,true)
  if(quality>0){
   const b=p2.clone().addScaledVector(other,sz*r(1.4,2.63))
   b.y+=r(.64,2.32)*sz;trim(b)
   const v=f.count,k=f.f.length
   splitBark(f,[p1,p2,b],[wide*.49,wide*.36,.02],trunk,{rows:7,sides:5})
   if(wide>.155)saveFork(shape,f,v,k,7,5,true)
   cloudlet(leaves,b,V(2.23,1.41,2.31).multiplyScalar(sz),r,r()<.25?2:style,count*.63,hue,true)
   if(quality===2&&r()<.36)vines(set,p2,false,sz*r(1.66,4.35),r,2)
  }
 }
 return shape
}
function palms(set,p,h,r){
 const bark=set.form('sapling',p,94,true),frond=set.form('newLeaf',p,96,true)
 const w=h*.0175,c=offset(p,r(-1,1)*h*.16,h,r(-1,1)*h*.17)
 set.land.wall(p,w*1.35,h*.36,{leanX:-.64,leanZ:-.43,tree:true})
 const vertex=bark.count,first=bark.f.length
 splitBark(bark,[offset(p,0,-.44,0),offset(p,-.64,h*.36,-.43),offset(c,-.81,-h*.21,0),c],[w*1.37,w,w*.81,w*.68],0xefd2a1,{rows:17,amp:.037})
 attachTree(set.land,p,new Bark(bark,vertex,first,17,12),w,p.y+h-.55,'palm')
 for(let i=0;i<13;i++){
  const t=r(0,TAU),d=forward(t),s=side(d),z=r(.74,1.88)
  const reach=r(2.76,4.81),curl=r(2.13,4.28)
  const point=u=>c.clone().addScaledVector(d,reach*u).addScaledVector(UP,z*2.7*u-curl*u*u)
  const tone=scaled(r.pick(palettes),.68+r(.05,.56))
  bark.sweep([point(0),point(.5),point(1)],v=>.06*(1-v)+.006,0xaab071,{sides:4,rows:6})
  for(let j=0;j<17;j++){
   const k=.029+j/19
   const len=.82*(.54+.71*sin(PI*k))
   for(const sign of [-1,1]){
    const axis=s.clone().multiplyScalar(sign).addScaledVector(d,.34+.61*k)
    axis.y=r(.03,.46)-k*.52
    spray(frond,point(k),axis,len,.102*sin(PI*k)+.042,tone,sign*.15,r,.68,1,3)
   }
  }
 }
}
function instanceForest(set,points,r){
 const prototypes=Array.from({length:10},(_,i)=>{
  const bark=new Form(),leaves=new Form()
  const style=[2,2,0,1,0,3,3,1,2,0][i]
  const radius=r(.39,.73)
  const shape=tree(set,bark,leaves,V(),radius,12,r,style,i<3?1:0,r(-1.75,1.9))
  const skin=bark.geometry()
  shape.surface=skin.attributes
  return [skin,leaves.geometry(),radius,shape]
 })
 const batches=new Map()
 const quaternion=new T.Quaternion(),v=V()
 for(const point of points){
  const {p,size,style,high=false}=point
  const i=style??(high?r.int(0,2):r.int(3,9))
  const key=i+':'+floor(p.x/62)+':'+floor(p.z/54)
  if(!batches.has(key))batches.set(key,{i,list:[]})
  const width=r(.76,1.31)*size/12,yaw=r(0,TAU)
  if(point.solid||p.x>=-61&&p.x<=385&&p.z>=-105&&p.z<=40){
   const radius=prototypes[i][2]*width
   set.land.wall(p,radius*1.467,size*.57,{tree:true})
   point.stem=attachTree(set.land,p,prototypes[i][3],radius,p.y+size*.77,'tree',{yaw,width,height:size/12})
  }
  const matrix=new T.Matrix4().compose(p,quaternion.setFromAxisAngle(UP,yaw),v.set(width,size/12,width))
  batches.get(key).list.push(matrix)
 }
 const stands=[]
 for(const {list,i} of batches.values()){
  for(const [k,name] of ['bark','canopy'].entries()){
   const mesh=new T.InstancedMesh(prototypes[i][k],set.material[name],list.length)
   list.forEach((m,j)=>mesh.setMatrixAt(j,m))
   mesh.computeBoundingSphere()
   mesh.name=name+' stand'
   stands.push(mesh)
   set.add(mesh,113,k===0?1:3)
   const e=set.sectors.at(-1);e.p=mesh.boundingSphere.center;e.r=mesh.boundingSphere.radius
  }
 }
 if(set.film.gl)set.film.standView=standView(set.scene,stands)
}
const groveTrees=[
 [-12.87,-3.58,.68,12.41,2],[-8.37,-14.44,.69,12.56,0],[12.89,-2.16,.47,10.48,3],
 [9.647,-1.691,.53,12.39,2],[3.936,10.686,.77,14.18,3],[-1.28,7.63,.67,12.7,1],
 [-5.66,9.538,.97,14.89,0],[.09,-18.95,.49,9.96,3],[-13.53,-20.3,.73,14.72,2],[-4.73,-35.32,.48,11.52,0],
 [12.42,-27.35,.86,13.4,1],[-19.71,-37.72,.87,13.47,2],[18.54,-39.55,.96,15.78,1],
 [19.21,-14.17,.61,12.74,2],[18.48,-23.84,.65,13.43,3],[28.73,-19.83,.56,11.65,0],
 [-11.46,-51.38,.47,10.48,3],[-28.33,-39.92,.74,12.07,0],[-38.86,-47.33,.75,12.36,0],
 [-32.28,-63.72,.43,11.3,3],[-15.04,-77.49,.77,14.83,0],[2.98,-74.08,.91,12.36,1],
 [18.4,-71.96,.68,13.11,3],[28.31,-61.61,.89,12.98,2],[35.29,-70.76,.65,14.33,1],
 [61.22,-12.02,.82,13.4,2],[70.01,-20.32,.68,12.41,3],[95.86,23.89,.63,11.89,0]
]
export async function forest(set){
 const {land:l}=set,r=rand(453)
 const occupied=[]
 for(const o of l.orchard)occupied.push({...o,quality:2,style:1})
 for(const [x,z,rad,h,style] of groveTrees){
  const p=bed(x,z)
  l.wall(p,rad*1.24,h*.54,{tree:true})
  occupied.push({p,r:rad,h,style,quality:2,lean:r(-1.12,1.18)})
 }
 for(const [i,t] of occupied.entries()){
  const {p,r:rad,h,style,quality,lean}=t
  tree(set,set.form('bark',p,109,true),set.form('canopy',p,119,3),p,rad,h,r,style,quality,lean)
  if(i%9===8){set.flush();await breakFrame()}
 }
 set.flush()
 // Keep the chase, the crossing and the player's sightline to the tree open.
 const shortcuts=returnRoad.filter((q,i)=>i%2===0).map(([x,z])=>bed(x,z))
 function scatter(p,wide,h){
  const x=p.x,z=p.z
  if(pathDistance(x,z)<2.79||basin(x,z)<1.9||bank(x,z)<3.6)return
  if(x>303&&flat(p,TREE)<42||x>42&&abs(z)<17||hypot(x,z)<14)return
  if(occupied.some(t=>flat(p,t.p)<4.39))return
  const cell=l.get(x,z)
  if(l.groves?.some(o=>hypot(x-o.x,z-o.z)<o.r))return
  if(cell.rooms.some(o=>l.edge(o,x,z)<1.89)||cell.blocks.some(o=>!o.outcrop&&!o.sanctuary&&flat(p,o.p)<o.r+2.2))return
  const near=pathDistance(x,z)<7.52||x<35&&z>-93&&z<10
  const high=near&&r()<.43
  if(hypot(.72*(x+4.1),z+45.5)<9.36)return
  if(near&&x>13&&x<46&&z< -16&&z> -70){
   for(let j=1;j<shortcuts.length;j++){
    const a=shortcuts[j-1],b=shortcuts[j]
    const q=a.clone().lerp(b,projectXZ(p,a,b))
    const d=flat(p,q)
    if(d>.01&&d<4.64){
     p.x=q.x+(p.x-q.x)*4.64/d;p.z=q.z+(p.z-q.z)*4.64/d
     p.y=terrain(p.x,p.z)
    }
   }
  }
  // Keep the airborne arc as clear as the takeoff ledges. These trees
  // are rendered as instances and their flared roots are wider than
  // the trunk at head height.
  if(near){
   for(const g of l.streams){
    if(g.chimney||g.p.x>305)continue
    const q=g.p.clone().lerp(g.end,projectXZ(p,g.p,g.end))
    const d=flat(p,q)
    const room=g.p.x>255&&g.p.x<272?5.59:3.94
    if(d<room-.14&&d>.01){
     p.x=q.x+(p.x-q.x)*room/d;p.z=q.z+(p.z-q.z)*room/d
    }
   }
   // The direct landing line crosses the bend of the visible path.
   // Preserve clear ground between both lines and the bamboo roots.
   if(x>102.3&&x<104.7&&z>17&&z<18.6){
    p.set(105.41,0,26.714)
   }
   if(x>214&&x<236&&z< -20){
    const road=z> -26?-18.39:-37.98
    if(z> -24.44&&z< -20||z< -27.37&&z> -33.2){
     p.z=road
     if(road> -19&&x<223)p.x+=3.14
    }
   }
   p.y=terrain(p.x,p.z)
  }
  // A diagonal run through the first clearing needs space on both
  // shoulders. Keep the larger pair together along the back slope.
  if(p.x>34.2&&p.x<45&&p.z< -15.96&&p.z> -23.2){
   if(p.x<37)p.set(35.91,0,-23.86)
   else if(p.x<42)p.set(39.314,0,-24.24)
   else p.set(45.073,0,-20.636)
   p.y=terrain(p.x,p.z)
  }
  if(p.x>31.8&&p.x<33.1&&p.z> -8&&p.z< -6){
   p.set(31.18,terrain(31.18,-6.84),-6.84)
  }
  // Keep the outside of the bend open towards the mother deer.
  // Three riverside stems frame the clearing on the dry lip. Keep
  // their scale, yaw and branch families when spacing them apart.
  if(p.x>221&&p.x<235&&p.z> -20.12&&p.z< -18){
   if(p.x<225)p.set(220.12,0,-18.942)
   else if(p.x<230)p.set(227.127,0,-17.738)
   else p.set(234.618,0,-17.567)
   p.y=terrain(p.x,p.z)
  }
  // This dip lies behind the overhang at the first cataract. Seat the
  // tree on the uphill shoulder, above the spray line and out of the lip.
  if(x>182&&x<188&&z>17&&z<20)p.set(180.83,28.27,21.88)
  // Three established trees flank the terrace and its tower. Keep
  // their scale, yaw and branch families while clearing the stonework.
  if(x>241&&x<250&&z< -34.51&&z> -44.26){
   if(z<-39)p.set(240.408,0,-43.743)
   else if(x<245)p.set(239.293,0,-37.863)
   else p.set(252.079,0,-40.64)
   p.y=terrain(p.x,p.z)
  }
  // Clear the edge of a cottage, including its eaves, instead of just
  // clearing the centre of its floor plan. Preserve the seed order.
  for(const deck of l.get(p.x,p.z).steps){
   if(!deck.porch)continue
   const normal=V(),gap=wallGap(deck,p.x,p.z,normal)
   const space=1.32+.054*h
   if(gap<space){
    p.addScaledVector(normal,space-gap)
    p.y=terrain(p.x,p.z)
   }
  }
  set.trees.push({p,size:h,high,solid:near})
 }
 for(let z=-111;z<54;z+=5.84)for(let x=-67;x<388;x+=5.74){
  if(x>75&&z<-56||x>320&&z>51||r()<.19)continue
  scatter(bed(x+r(-2,2),z+r(-2,2)),2,r(8.7,19.94))
 }
 instanceForest(set,set.trees,r)
 for(const [x,z] of [[-17,-14],[17,-3],[31,-28],[67,-26],[82,-18],[101.424,24.073],[127,26],[166,24],[219,29],[264,-27],[297,26]]){
  palms(set,bed(x,z),r(8,14),r)
 }
 for(const [x,z] of [[-9.57,-6.76],[11.46,-8.51],[-15,-24],[-21.46,-46.94],[11.3,-53],[24.33,-4.45],[42,-17.35],[63.68,-13.34],[90,-20.31],
 [100.589,14.114],[104.52,12.737],[108.4,29.957],[113.85,27.28],[112,13.775],[116,16.54],[132,13.73],[142,26.51],[163,-20.39],[187,-18.46],[231.97,-30.45],[252.21,-23.95],[282,19.47],[302,23]]){
  bamboo(set,bed(x,z),r(5.42,11.25),r.int(1,317))
 }
 set.flush()
}
