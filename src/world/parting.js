import * as T from 'three'
import {V,Q,M,UP,min,max,abs,sqrt,ramp,sin,cos} from '../math.js'
import {pressure,windRise,windArrival,ringSpeed} from '../play/wind-art.js'
import {casts} from '../film/light.js'
import {plantSample,plantKinds} from './understory.js'

// A quiet field keeps its regional batches and takes no contact work. Pull
// only the nearest plants out into a detailed moving batch per species. The
// original instance matrices are also the rest poses used by the springs.
const reach=[6.35,8.35,6.45,5.63,2.24,2.24,4.21,4.21,4.21,4.21,4.21,7.36,5.48,3.825]
const tilt=M(),turn=Q(),normal=V()
export function plantFrame(matrix,q){
 turn.setFromUnitVectors(UP,normal.set(q.x,1,q.z).normalize())
 return tilt.makeRotationFromQuaternion(turn).multiply(matrix).copyPosition(matrix)
}
function push(q,p,width,force){
 const dx=q.p.x-p.x,dz=q.p.z-p.z,dy=q.p.y-p.y,d2=dx*dx+dz*dz
 const rr=width+q.span
 if(dy>.713||dy< -q.height||d2>rr*rr)return
 const d=sqrt(max(.0021,d2))
 const k=force*ramp(rr,.067,d)*ramp(-q.height,-q.height*.27,dy)*ramp(.713,.296,dy)/d
 q.tx+=dx*k;q.tz+=dz*k
}
function ripple(q,front,radius,strength,age){
 const arc=age!==undefined
 if(!front||radius<=0)return
 const dx=q.p.x-front.p.x,dz=q.p.z-front.p.z,d=sqrt(dx*dx+dz*dz)||.1
 const delta=d-radius
 if(delta>.71||!arc&&delta< -1.08||d>front.gap)return
 const along=arc?dx*sin(front.angle)+dz*cos(front.angle):0
 if(abs(front.p.y+windRise(front,along)-q.p.y)>1.65)return
 const cone=arc?ramp(.225,.871,along/d):1
 // Sample in seconds, so fast fronts still impart a full impulse when
 // they cross an entire bed of flowers in a single frame.
 const wake=arc?age-windArrival(front,d):-delta/ringSpeed
 const k=strength*ramp(.71,-.026,delta)*ramp(.146,.039,wake)*cone/d
 q.tx+=dx*k;q.tz+=dz*k
}
export function flex(q,dt,party,wave,ring){
 q.tx=q.tz=0
 for(let b of party)push(q,b.p,b.r,b.force)
 if(wave)ripple(q,wave.front,wave.radius,wave.front.charged?1.13:.77,wave.age??0)
 if(ring&&ring.age>.22)ripple(q,ring,ring.radius,.82)
 // Tilt at the root and conserve blade length. The returning spring can
 // briefly pass its rest angle, especially in the wake of a running child.
 if(!q.tx&&!q.tz&&!q.x&&!q.z&&!q.vx&&!q.vz)return false
 const force=q.freq,drag=force*1.07
 const n=max(1,Math.ceil(dt*120)),h=min(dt,.083)/n
 for(let i=0;i<n;i++){
  q.vx+=h*((q.tx-q.x)*force*force-drag*q.vx)
  q.vz+=h*((q.tz-q.z)*force*force-drag*q.vz)
  q.x+=q.vx*h;q.z+=q.vz*h
 }
 if(q.x*q.x+q.z*q.z+q.vx*q.vx+q.vz*q.vz<1e-8)q.x=q.z=q.vx=q.vz=0
 return !!(q.x||q.z)
}
function rooted(m,k,index){
 const p=V().setFromMatrixPosition(m)
 const height=m.elements[5]*[.63,1.42,.97,1.27,0,0,.61,.61,.61,.61,.61,1.22,.813,.148][k]
 const width=k===0?.34:k===3?.21:k===2?.41:k===1||k===11?.291:k===12?.164:.09
 return {p,index,k,m,x:0,z:0,vx:0,vz:0,tx:0,tz:0,freq:(k>5&&k<11?26:19)+3.79*sin(p.x*8+p.z),height,span:width*sqrt(m.elements[5])}
}
function select(batch,eye){
 const {tile,mats,entries,kind,near}=batch,far=tile.mesh
 const d=reach[kind]+tile.r+.737
 const test=eye.distanceToSquared(tile.p)<d*d
 if(!test&&!near.length)return
 const limit=reach[kind]**2
 let burn=false,i=0
 if(test)for(let k=0;k<mats.length;k++){
  const e=mats[k].elements,x=e[12]-eye.x,y=e[13]-eye.y,z=e[14]-eye.z
  const touch=x*x+z*z+y*y<limit
  if(!touch)continue
  if(near[i]?.index!==k)burn=true
  near[i++]=entries[k]??=rooted(mats[k],kind,k)
 }
 if(!burn&&near.length===i)return
 near.length=i
 let f=0,h=0
 for(let k=0;k<mats.length;k++){
  if(near[h]?.index===k)h++
  else far.setMatrixAt(f++,mats[k])
 }
 far.count=f;far.instanceMatrix.needsUpdate=true
}
// Use the close range as the cell width. If a plant can be selected,
// its cell is the eye cell or one of its eight neighbours, even across a
// tile boundary. Ignore height here so the allocation is an upper bound.
function capacity(groups){
 const cells=Array.from({length:plantKinds},()=>new Map())
 for(const {kind,mats} of groups){
  const grid=cells[kind],size=reach[kind]
  for(const {elements:m} of mats){
   const x=Math.floor(m[12]/size),z=Math.floor(m[14]/size)
   const id=x+','+z
   let cell=grid.get(id)
   if(!cell)grid.set(id,cell={x,z,count:0})
   cell.count++
  }
 }
 return cells.map(grid=>{
  const totals=new Map()
  let peak=0
  for(const {x,z,count} of grid.values()){
   for(let a=x-1;a<=x+1;a++)for(let b=z-1;b<=z+1;b++){
    const id=a+','+b,n=(totals.get(id)||0)+count
    totals.set(id,n);peak=max(peak,n)
   }
  }
  return peak
 })
}

export class GroundPlants{
 constructor(scene,material,groups){
  this.groups=groups
  this.duelA=material.uniforms?.duelA?.value
  this.duelB=material.uniforms?.duelB?.value
  this.buffers=capacity(groups).map((n,k)=>{
   const m=new T.InstancedMesh(plantSample(k,true),material,n)
   m.name='Close foliage '+k;m.frustumCulled=false
   m.instanceMatrix.setUsage(T.DynamicDrawUsage)
   m.matrixAutoUpdate=false;m.visible=false;m.count=0
   if(k<3||k===11)casts(m)
   scene.add(m)
   return m
  })
  this.last=V(0,1e4,0);this.live=[];this.time=0
 }
 step(camera,j,dt=0){
  const eye=camera.position
  const teleport=this.last.distanceToSquared(eye)>25||j&&j.time<this.time-.1
  if(j)this.time=j.time
  const reseed=teleport||eye.distanceToSquared(this.last)>.031
  if(reseed){
   this.last.copy(eye)
   this.live.length=0
   for(const g of this.groups){
    select(g,eye)
    if(g.near.length)for(const e of g.near){
     if(teleport)e.x=e.z=e.vx=e.vz=0
     this.live.push(e)
    }
   }
  }
  if(this.duelA&&this.duelB){
   const b=j?.trial,a=this.duelA,f=this.duelB
   const aim=b?.live?ramp(9.73,5.77,b.distance)*ramp(0,.41,b.time)*(b.done?ramp(1.711,.622,b.age):1):0
   const strength=teleport||!b?aim:aim+(a.w-aim)*Math.exp(-dt*(aim>a.w?14.1:6.37))
   a.w=f.w=strength
   if(b&&strength>.0001){
    const p=j.hero,q=b.p
    a.set(p.x,min(p.y,j.land.soil(p.x,p.z)+.06)+.25,p.z,strength)
    f.set(q.x,min(q.y,j.land.soil(q.x,q.z)+.07)+.328,q.z,strength)
   }
  }
  const party=[]
  let wave=null
  if(j){
   const fighting=j.trial?.live&&j.trial.distance<5.412
   const gap=fighting?ramp(5.41,2.77,j.trial.distance):0
   party.push({p:j.hero,r:.403+.586*gap,force:1.074+.98*gap})
   if(j.trial)party.push({p:j.trial.p,r:.61+.495*gap,force:1.48+.718*gap})
   const fall=j.arts?.moment
   if(fall?.special&&j.time-fall.now<.741){
    const t=j.time-fall.now
    const wake=ramp(.004,.269,t)*ramp(.741,.369,t)
    if(wake>0)party.push({p:V(fall.at.x,j.trial?.p.y??j.hero.y,fall.at.z),r:.34+1.83*wake,force:1.926*wake})
   }
   if(j.companion)party.push({p:j.companion.p,r:.438,force:1.36})
   if(j.race||j.part==='return')for(const v of j.troop)party.push({p:v.p,r:.344,force:.93})
   if(j.baby)party.push({p:j.baby.p,r:.26,force:.7})
   const front=j.arts?.wave
   if(front&&j.time>=front.start&&j.time-front.start<.431)wave={front,radius:pressure(front,j.time-front.start),age:j.time-front.start}
  }
  for(const b of this.buffers){b.count=0;b.dirty=reseed}
  for(const e of this.live){
   const b=this.buffers[e.k]
   const bent=e.x||e.z
   const active=e.height>0&&flex(e,dt,party,wave,j?.trial?.ring)
   // Include the last frame of a spring so the upright transform wins.
   if(reseed||active||bent){
    b.setMatrixAt(b.count,active?plantFrame(e.m,e):e.m)
    b.dirty=true
   }
   b.count++
  }
  for(const b of this.buffers){
   b.visible=b.count>0
   if(!b.visible||!b.dirty)continue
   b.instanceMatrix.clearUpdateRanges()
   b.instanceMatrix.addUpdateRange(0,b.count*16)
   b.instanceMatrix.needsUpdate=true
  }
 }
}

