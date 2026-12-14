import * as T from 'three'
import {V,UP,TAU,sin,cos,min,max,abs,hypot,floor,rand,mix,clamp,noise,ramp,Q} from '../math.js'
import {shallows,bank,basin,pathDistance,bed} from '../play/land.js'
import {localCourt,shrine} from '../play/court.js'
import {plantSample,plantKinds} from './understory.js'
import {GroundPlants} from './parting.js'
import {gardenView} from './garden-view.js'
import {leafMotion,leafSurface,clearingWind} from './leaf-surface.js'
import {breakFrame} from './set.js'
import {meadowGrass} from './grass.js'

async function plantMap(land){
 const w=928,h=368,values=new Uint16Array(w*h*4)
 const half=T.DataUtils.toHalfFloat
 for(let j=0;j<h;j++){
  const z=j*.5-116
  for(let i=0;i<w;i++){
   const x=i*.5-72,k=(j*w+i)*4
   if((x>56&&z<-52)||x<-60||x>378)continue
   const y=land.soil(x,z),lane=pathDistance(x,z),a=noise(x*.218+7.13,z*.21),b=noise(x*.69,z*.69)
   const under=shallows(x,z)*ramp(-1.17,-2.03,y)
   const damp=mix(min(bank(x,z),basin(x,z)),-1.9,under)
   const fullness=clamp(.15+a*.56+b*.23+.48*(noise(x*.059,z*.059)-.44))
   values[k]=half(y)
   let stones=4
   if(x>238&&x<253&&z< -29&&z> -44){
    const c=localCourt(x,z)
    stones=min(max(abs(c.u)-1.944,c.v-shrine.front+1.155),max(abs(c.u)-.49,c.v-shrine.edge+1.193))
   }
   values[k+1]=half(min(4,lane,stones))
   values[k+2]=half(fullness)
   values[k+3]=half(ramp(-.65,2.53,damp)*mix(.33,1,ramp(.19,.62,a*.8+b*.2)))
  }
  if(j%63===0)await breakFrame()
 }
 const t=new T.DataTexture(values,w,h,T.RGBAFormat,T.HalfFloatType)
 t.minFilter=t.magFilter=T.LinearFilter;t.needsUpdate=true
 return t
}
function patch(set){
 const plants=Array.from({length:plantKinds},(_,i)=>plantSample(i))
 const mat=set.mat('garden',{motion:leafMotion,double:true,surface:leafSurface,
  vertexDeclarations:clearingWind,values:set.clearing})
 const r=rand(237117),clusters=new Map(),turn=Q(),scale=V()
 const scatter=(k,p,s)=>{
  p.y=set.land.soil(p.x,p.z)
  if(k===1&&noise(p.x*.081+12.83,p.z*.092-41.13)<.427)k=11
  const key=k+'|'+floor(p.x/24)+'|'+floor(p.z/24)
  if(!clusters.has(key))clusters.set(key,{k,mats:[]})
  turn.setFromAxisAngle(UP,r(0,TAU))
  const yard=ramp(19,5,hypot(p.x,p.z))
  const trim=k<4||k===11?mix(.887,.621,yard):k<6?1:mix(.893,.818,yard)
  const fit=s*trim
  scale.set(fit,fit*r(.84,1.19),fit)
  if(p.y< -1.644&&shallows(p.x,p.z)>.27)return
  // Leave the verandas clear. Keep the random stream intact so an
  // adjustment at one house never moves flowers elsewhere in the grove.
  if(p.x>238&&p.x<253&&p.z< -29&&p.z> -44){
   const {u,v}=localCourt(p.x,p.z)
   if(abs(u)<3.565&&v<shrine.front+.234||abs(u)<2.076&&v<shrine.edge+.13)return
  }
  if(set.land.get(p.x,p.z).blocks.some(o=>o.sanctuary&&o.p.distanceToSquared(p)<.29))return
  if(set.land.get(p.x,p.z).steps.length&&set.land.ground(p.x,p.z,p.y+.645,.029)>p.y+.043)return
  if(k===4||k===5){
   const tilt=V(set.land.soil(p.x-.18,p.z)-set.land.soil(p.x+.18,p.z),.36,set.land.soil(p.x,p.z-.18)-set.land.soil(p.x,p.z+.18)).normalize()
   turn.premultiply(Q().setFromUnitVectors(UP,tilt))
  }
  clusters.get(key).mats.push(new T.Matrix4().compose(p,turn,scale))
 }
 const choose=(x,z)=>{
  const path=pathDistance(x,z),edge=min(bank(x,z),basin(x,z))
  if(edge<-.72||path>7.5&&r()>.32)return
  const p=bed(x,z)
  if(path<1.26){
   if(path>.13&&r()<.21)scatter(r()<.37?5:4,p,r(.48,1))
   return
  }
  const seed=noise(x*.173+.5,z*.173)
  const clump=noise(x*.53,z*.53)
  if(edge<2.1){scatter(3,p,r(.79,1.64));return}
  if(path>2.42&&seed>.48||clump>.72&&path>1.99){
   scatter(r.pick([0,2,0,1,0,2]),p,r(.54,1.35)*ramp(1.2,3.14,path))
  }
  if(path>1.18&&path<4.64&&clump>.33&&r()<.43){
   const kind=seed<.24?9:seed<.41?7:seed<.67?6:seed>.81?10:8
   const count=r.int(3,10)
   for(let i=0;i<count;i++){
    const q=bed(x+r(-1.14,1.1),z+r(-1.05,1.12))
    if(pathDistance(q.x,q.z)>1.11)scatter(r()<.14?7:kind,q,r(.42,1.14))
   }
  }
  if(r()<.42)scatter(4,p,r(.66,1.28))
 }
 for(let z=-91;z<33;z+=1.17)for(let x=-46;x<331;x+=1.16){
  if(x>62&&z<-36||x>122&&z>27||x>294&&z<-21)continue
  choose(x+r(-.56,.56),z+r(-.51,.59))
 }
 for(let i=0;i<400;i++){
  const angle=r(0,TAU),v=r(4.31,14.33)
  choose(cos(angle)*v,sin(angle)*v)
 }
 for(const [x,z] of [[-2.67,-1.14],[-2.8,-1.18],[4.3,-1.13],[4.8,-1.03],[1.68,3.44],[2.5,-5.43],[-3.4,-5.19],[3.6,-7.12]]){
  for(let i=0;i<21;i++){
   const p=bed(x+r(-.73,.67),z+r(-.74,.81))
   scatter(r.pick([5,6,6,7,8]),p,r(.61,1.19))
  }
 }
 // Late summer seed heads favour the damp edge and light gaps in the
 // grove. Low wood sorrel fills worn verges between the taller flowers.
 const meadow=rand(48152)
 for(let z=-91;z<33;z+=1.325)for(let x=-46;x<331;x+=1.323){
  if(x>62&&z<-36||x>122&&z>27||x>294&&z<-21)continue
  const p=bed(x+meadow(-.54,.56),z+meadow(-.61,.64)),d=pathDistance(p.x,p.z)
  const edge=min(bank(p.x,p.z),basin(p.x,p.z))
  if(d<1.126||edge<-.163)continue
  const stand=noise(p.x*.229+8.743,p.z*.207-1.773)
  const banked=edge<3.92
  if(stand>(banked?.426:.583)&&meadow()<(banked?.46:d<6.41?.195:.036)){
   const n=meadow.int(2,banked?6:4)
   for(let j=0;j<n;j++){
    const q=bed(p.x+meadow(-.581,.581),p.z+meadow(-.621,.621))
    if(pathDistance(q.x,q.z)>1.519)scatter(12,q,meadow(.572,1.178)*(banked?1.34:.974))
   }
  }
  if(d>2.107||stand>.616||meadow()>.395)continue
  const n=meadow.int(3,8)
  for(let j=0;j<n;j++){
   const q=bed(p.x+meadow(-.454,.454),p.z+meadow(-.42,.42))
   if(pathDistance(q.x,q.z)>.912)scatter(13,q,meadow(.661,1.43))
  }
 }
 const groups=[]
 for(const {k,mats} of clusters.values()){
  if(!mats.length)continue
  const m=new T.InstancedMesh(plants[k],mat,mats.length);m.name='Field '+k
  mats.forEach((v,i)=>m.setMatrixAt(i,v))
  m.computeBoundingSphere()
  m.instanceMatrix.setUsage(T.DynamicDrawUsage)
  set.add(m,k<4||k===11?39:k===13?9.74:k<6?11:24,k<3||k===11)
  const e=set.sectors.at(-1);e.p=m.boundingSphere.center;e.r=m.boundingSphere.radius
  groups.push({kind:k,tile:e,mats,near:[],entries:[]})
 }
 if(set.film.gl){
  set.flowers=new GroundPlants(set.scene,mat,groups)
  set.film.gardenView=gardenView(set.scene,groups,set.flowers.buffers)
 }
}
export async function meadow(set){
 const hills=await plantMap(set.land)
 set.grass=meadowGrass(set,hills)
 patch(set)
}
