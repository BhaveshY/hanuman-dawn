// The embroidered tie is a short live strip of the artist's mesh. The
// underlying joints guide the overall movement. A tiny cloth simulation
// fits the drape to the two moving thighs, preserving edge lengths,
// lateral corrugation, and a welded seam at the change of UV pattern.
import {pleats} from './folds.js'
import {DynamicDrawUsage} from 'three'
import {V,Q,min,max,sqrt,clamp,ramp} from '../math.js'

const aux=V(),push=V(),delta=V(),tmp=V(),uw=V(),vw=V()
const inverse=Q()

function joint(b,home){
 return {b,home,q:Q(),t:V()}
}
function contact(){
 return {hip:V(),dir:V(),inv:0}
}
function setCapsule(hit,b,k){
 hit.hip.copy(b['thigh'+k].position)
 hit.dir.subVectors(b['shin'+k].here,b['thigh'+k].here).applyQuaternion(inverse)
 hit.inv=1/max(.001,hit.dir.lengthSq())
 const calf=hit.calf??=contact()
 calf.hip.copy(hit.hip).add(hit.dir)
 calf.dir.subVectors(b['foot'+k].here,b['shin'+k].here).applyQuaternion(inverse)
 calf.inv=1/max(.001,calf.dir.lengthSq())
}
function unload(fold,leg,calf=false){
 const v=fold.p,axis=leg.dir
 delta.subVectors(v,leg.hip)
 const u=clamp(delta.dot(axis)*leg.inv,calf?0:.086,calf?.791:.956)
 delta.addScaledVector(axis,-u)
 // Convex sections of the two cloth-covered thighs. Keep loose silk
 // out of the hollow beneath the folded knee on the next step.
 const r=calf?.091-.026*ramp(.22,.8,u):.161-.032*ramp(.28,.612,u)-.036*ramp(.602,.92,u)
 const d=delta.lengthSq()
 if(d>=r*r)return
 push.copy(delta)
 push.z=max(.022,push.z+.035)
 push.y=max(-.045,push.y)
 push.normalize()
 const along=push.dot(delta)
 const step=sqrt(max(0,along*along+r*r-d))-along
 v.addScaledVector(push,min(.047,step*fold.free))
}
function tension(m){
 const delta=aux.subVectors(m.p,m.pinned.p)
 const distance=delta.length()
 if(distance>m.length)m.p.copy(m.pinned.p).addScaledVector(delta,m.length/distance)
}
function seam(a,b,w){
 const d=delta.subVectors(b.p,a.p)
 const len=d.length()
 if(len<.00001)return
 const f=(len-w)/len*.88/max(.001,a.free+b.free)
 a.p.addScaledVector(d,f*a.free)
 b.p.addScaledVector(d,-f*b.free)
}
export function fitTassel(b,g,body,wrap){
 const cloth=pleats(b,body,wrap)
 const {position,normal,skinIndex,skinWeight,uv}=g.attributes
 const joints={
  0:joint(b.hips,V()),1:joint(b.spine,b.spine.home),
  93:joint(b.fan0,b.fan0.home),94:joint(b.fan1,b.fan0.home.clone().add(b.fan1.home))
 }
 const transforms=Object.values(joints)
 const nodes=[],edges=[],weld=new Map()
 const hip=b.hips.home
 let lo=position.count,hi=0
 const by=[]
 for(let i=0;i<position.count;i++){
  const influences=[]
  let active=false
  for(let k=0;k<4;k++){
   const j=skinIndex.getComponent(i,k),w=skinWeight.getComponent(i,k)
   if(w>0){
    active||=j===93||j===94
    influences.push([joints[j],w])
   }
  }
  if(!active)continue
  const rest=V().fromBufferAttribute(position,i).sub(hip)
  const key=rest.toArray().map(x=>Math.round(x*32000)).join('/')
  let node=weld.get(key)
  if(!node){
   const free=ramp(.047,-.019,rest.y)
   node={rest,free,uv:uv.getX(i),v:uv.getY(i),pins:[],weights:influences,
    p:rest.clone(),n:V().fromBufferAttribute(normal,i),goal:V(),drift:V(),last:V(),speed:V()}
   weld.set(key,node);nodes.push(node)
  }
  node.pins.push(i)
  by[i]=node
  skinIndex.setXYZW(i,0,0,0,0)
  skinWeight.setXYZW(i,1,0,0,0)
  lo=min(i,lo);hi=max(i,hi)
 }
 if(!nodes.length)return null
 const sewn=new Set()
 const ids=g.index.array
 for(let i=0;i<ids.length;i+=3){
  for(let j=0;j<3;j++){
   const m=by[ids[i+j]],n=by[ids[i+(j+1)%3]]
   if(!m||!n||m===n||m.free+n.free<.001)continue
   const x=m.pins[0],y=n.pins[0],k=min(x,y)*hi+max(x,y)
   if(sewn.has(k))continue
   sewn.add(k)
   edges.push([m,n,m.rest.distanceTo(n.rest)])
  }
 }
 const rows=[]
 for(const m of nodes){
  const k=m.v<0?m.v< -1.5?9:8:Math.round(m.v*5)-1
  ;(rows[k]??=[]).push(m)
 }
 for(const row of rows)row.sort((a,b)=>a.rest.x-b.rest.x)
 if(rows.length!==10||rows.some(l=>l.length!==21))throw Error('Missing seam in the front pleat')
 for(let j=0;j<rows.length;j++)for(let i=0;i<21;i++){
  const m=rows[j][i]
  // Long attachments transmit a sudden load toward the seam in a
  // single step, even when the number of local iterations is small.
  m.pinned=rows[0][i]
  m.length=0
  for(let k=1;k<=j;k++)m.length+=rows[k][i].rest.distanceTo(rows[k-1][i].rest)*1.047
  m.left=rows[j][max(0,i-1)];m.right=rows[j][min(20,i+1)]
  m.span=m.rest.distanceTo(m.right.rest)
  m.top=rows[max(0,j-1)][i];m.bottom=rows[min(rows.length-1,j+1)][i]
  m.sense=uw.subVectors(m.right.rest,m.left.rest)
   .cross(vw.subVectors(m.top.rest,m.bottom.rest)).dot(m.n)<0?-1:1
 }
 position.setUsage(DynamicDrawUsage);normal.setUsage(DynamicDrawUsage)
 const L=contact(),R=contact()
 return {nodes,step(dt,reset,gravity,rim){
  inverse.copy(b.hips.net).invert()
  for(const t of transforms){
   t.q.copy(inverse).multiply(t.b.net)
   t.t.copy(t.b.here).sub(b.hips.here).applyQuaternion(inverse)
    .sub(aux.copy(t.home).applyQuaternion(t.q))
  }
  cloth.update()
  setCapsule(L,b,'L');setCapsule(R,b,'R')
  const h=clamp(dt,.001,.04),stiff=Math.exp(-21*h)
  for(const m of nodes){
   m.goal.set(0,0,0)
   for(const [x,w] of m.weights)m.goal.addScaledVector(aux.copy(m.rest).applyQuaternion(x.q).add(x.t),w)
   if(reset){m.drift.set(0,0,0);m.speed.set(0,0,0)}
   m.last.copy(m.drift)
   m.drift.addScaledVector(m.speed,h).multiplyScalar(stiff)
   m.p.copy(m.goal).add(m.drift)
  }
  // The hero origin sits on his support. In a deep crouch the free
  // end starts to buckle before it reaches that plane. Solve in waist
  // coordinates so the embroidery folds forward even on a rolled hip.
  const floor=b.hips.here.y-.0033
  const touch=gravity&&floor<.443
  if(touch){
   const ahead=push.set(0,0,1).addScaledVector(gravity,-gravity.z).normalize()
   for(const node of nodes)if(node.free>.001){
    const d=node.p.dot(gravity)-floor
    if(d>-.048)node.p.addScaledVector(ahead,node.free*(.013*ramp(-.048,.001,d)+max(d,0)*.734))
   }
  }
  const passes=rim?12:6
  for(let j=0;j<passes;j++){
   for(let i=0;i<edges.length;i++){
    const [a,c,l]=edges[j%2?edges.length-1-i:i]
    seam(a,c,l)
   }
   for(const m of nodes)if(m.free>.001){
    if(j<6||rim?.early){
     unload(m,L);unload(m,R)
     unload(m,L.calf,true);unload(m,R.calf,true)
    }
    // Keep the descending fold outside the raised inner border at
    // the centre, allowing its tips to fall back toward the legs.
    const clearance=cloth.at(m.p)-m.p.z
    if(clearance>0)m.p.z+=min(.043,clearance)*m.free
    tension(m)
    if(rim){
     const x=rim.across+rim.scale*m.p.dot(rim.side)
     const s=rim.s+rim.scale*m.p.dot(rim.up)
     const through=(rim.o.at(x,s)+.006-rim.height)/rim.scale-m.p.dot(rim.normal)
     if(through>0)m.p.addScaledVector(rim.slide,through*m.free)
    }
    if(touch){
     const through=m.p.dot(gravity)-floor
     if(through>0)m.p.addScaledVector(gravity,-through)
    }
   }
  }
  if(rim){
   // Share any remaining load across neighbouring pleats before
   // updating the velocities. Iterate from both selvages so a deep
   // groove cannot pull one isolated thread out of the pattern.
   for(let j=0;j<14;j++){
    let taut=false
    for(const row of rows)for(let i=0;i<20;i++){
     const c=j%2?19-i:i,a=row[c],b=row[c+1],len=a.span
     if(a.p.distanceToSquared(b.p)<=1.1664*len*len)continue
     seam(a,b,len*1.04)
     taut=true
    }
    if(!taut)break
   }
  }
  for(const m of nodes){
   m.drift.subVectors(m.p,m.goal)
   m.speed.subVectors(m.drift,m.last).multiplyScalar(.69/h).clampLength(0,1.81)
   uw.subVectors(m.right.p,m.left.p)
   vw.subVectors(m.top.p,m.bottom.p)
   const n=uw.cross(vw).normalize().multiplyScalar(m.sense)
   tmp.copy(m.p).add(hip)
   for(const i of m.pins){
    position.setXYZ(i,tmp.x,tmp.y,tmp.z)
    normal.setXYZ(i,n.x,n.y,n.z)
   }
  }
  // Restrict writes to the small subrange before the waist panels.
  for(const att of [position,normal]){
   att.clearUpdateRanges()
   att.addUpdateRange(lo*3,(hi-lo+1)*3)
   att.needsUpdate=true
  }
 }}
}

