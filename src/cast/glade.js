import {V,PI,TAU,sin,cos,min,max,abs,hypot,ramp,mix,clamp,damp,deltaAngle,atan2,forward,direction,flat,bell} from '../math.js'
import {rustle} from '../play/wind-art.js'
import {wallGap} from '../play/footing.js'
import {bed,terrain,pathDistance,pond} from '../play/land.js'

// The two grazing deer and the peafowl are independent of the family
// at the ford. Plan a short flight or series of bounds into open cover.
// Front, feet and train all have to pass the gap.
const places=[
 [-5.28,-21.95,.27],[13.2,-11.19,.92],
 [-33,-70.6,.91],[29.3,-43.1,-.48]
]
const scratch=V(),lateral=V()
export function passers(j){
 const a=[j.m,j.companion]
 if(j.part==='tag'||j.part==='return'||j.part==='home'&&j.idx>6)a.push(...j.troop)
 return a
}
function forecast(source,to,q){
 const v=source.v
 if(v&&source.mode==='free')return q.copy(source.p).addScaledVector(v,to)
 const d=source.speed*to
 return q.set(source.p.x+d*sin(source.yaw),source.p.y,source.p.z+d*cos(source.yaw))
}
function detect(people,g){
 const p=g.p
 let nearest=99,hurry=0
 const train=g.bird?1.13:.37
 const dx=sin(g.yaw),dz=cos(g.yaw)
 for(const a of people){
  const u=a.p.x-p.x,v=a.p.z-p.z,dy=a.p.y-p.y
  const gap=hypot(u,v)
  if(gap>9.6||dy< -2.13||dy>2.56)continue
  nearest=min(nearest,gap)
  const speed=a.speed||0
  forecast(a,.589,scratch)
  const rx=scratch.x-a.p.x,rz=scratch.z-a.p.z
  const ahead=clamp(-(u*rx+v*rz)/max(.01,rx*rx+rz*rz))
  const x=u+rx*ahead,z=v+rz*ahead
  const along=clamp(x*dx+z*dz,-train,.37)
  const predicted=hypot(x-along*dx,z-along*dz)
  const closing=(u*rx+v*rz)<.01
  const now=ramp(g.bird?2.54:3.1,.92,gap)
  const early=ramp(2.31,.576,predicted)*ramp(.3,4.71,speed)*+closing
  hurry=max(hurry,now,early)
 }
 g.near=nearest
 return hurry
}
function clearance(l,p,yaw,range,people,bird,scale){
 const step=forward(yaw,range)
 const aim=p.clone().add(step)
 const sidelong=lateral.set(cos(yaw),0,-sin(yaw))
 const x=aim.x,z=aim.z
 const end=terrain(x,z)
 if(pond(x,z)<.71||abs(end-p.y)>.302*range+.154)return -200
 let most=4,terrainCost=0
 const test=scratch
 for(let k=1;k<=10;k++){
  const t=k*.1
  test.copy(p).addScaledVector(step,t)
  const y=terrain(test.x,test.z)
  const walk=l.ground(test.x,test.z,y+1.39,.018)
  const peak=bird?.79*bell(t):.12
  const rise=walk-(mix(p.y,end,t)+peak)
  if(rise>.193||walk-y>.41+peak)return -200
  terrainCost+=max(0,rise)
  const cell=l.get(test.x,test.z)
  for(const s of cell.blocks){
   if(s.top<y+.076||s.p.y>y+1.15+peak)continue
   const gap=wallGap(s,test.x,test.z,null,y+.51+peak)
   if(gap<.262*scale)return -200
   // Leave the entire swept disk clear in the middle of a wingbeat.
   // Tall stalks lean into that disk even if the takeoff point is clear.
   if(bird&&s.top>y+.38+peak){
    const high=wallGap(s,test.x,test.z,null,y+1.04+peak)
    const allowance=scale*(.44+.647*bell(t))
    const margin=min(gap,high)-allowance
    if(margin<0)return -200
    terrainCost+=max(0,.27-margin)
   }
   if(gap<.77)terrainCost+=(.77-gap)*.51
  }
  for(const person of people){
   if(flat(person.p,p)>12)continue
   const delay=bird?.13+t*.912:.112+t*1.206
   const at=forecast(person,delay,aim)
   const dx=at.x-test.x,dz=at.z-test.z
   const along=dx*step.x/range+dz*step.z/range
   const across=dx*sidelong.x+dz*sidelong.z
   const d=hypot(across,along-clamp(along,bird?-1.26:-.43,.44))
   most=min(most,d)
  }
 }
 const cover=min(3,pathDistance(x,z))
 return min(2.9,most)*1.46-4.7*max(0,1.14-most)+cover*.367-terrainCost-.94*abs(p.y-end)
}
function refuge(g,l,people,t){
 let winning=-Infinity,best
 const bird=g.bird
 for(let index=0;index<24;index++){
  const yaw=g.yaw+PI*index/12
  for(const distance of (bird?[3.764,2.528]:[4.537,3.257])){
   const score=clearance(l,g.p,yaw,distance,people,bird,g.size)
   if(score< -190)continue
   const angle=deltaAngle(g.yaw,yaw)
   const merit=score-.558*abs(angle)+.086*distance-.137*max(0,flat(g.home,g.p)-6.)
   if(merit<=winning)continue
   const to=g.p.clone().addScaledVector(forward(yaw),distance)
   to.y=terrain(to.x,to.z)
   winning=merit
   const cycle=bird?1.106:.453
   const duration=bird?cycle:cycle*(distance>4?3:2)
   best={from:g.p.clone(),to,yaw:g.yaw+angle,turn:g.yaw,begin:t,duration,cycle,index:-1}
  }
 }
 return best
}
// Reduce a hoof or a bird's spread toes to their support points.
 // Select the extrema in the bind pose once, then use the deformed
 // vertices after the clip blend so the same logic works on landing.
function supports(mesh,bird){
 const points=new Map(),vertices=mesh.geometry.attributes.position
 const direction=[[0,0],[.38,0],[-.38,0],[0,.49],[0,-.49],[.29,.29],[.29,-.29],[-.29,.29],[-.29,-.29]]
 for(let i=0;i<vertices.count;i++){
  const y=vertices.getY(i)
  if(y>.092)continue
  const x=vertices.getX(i),z=vertices.getZ(i)
  const group=(x>0?1:0)+(bird?(z<-.44?2:0):(z>0?2:0))
  for(let k=0;k<direction.length;k++){
   const h=y+direction[k][0]*x+direction[k][1]*z
   const id=9*group+k
   if((points.get(id)?.height??1e3)>h)points.set(id,{i,height:h})
  }
 }
 return [...new Set([...points.values()].map(q=>q.i))]
}
function settle(a,g,dt){
 const mesh=a.mesh[0],root=a.root
 const pads=a.pads??=supports(mesh,g.bird)
 root.updateMatrixWorld(true)
 let low=1,plume=1
 for(const i of pads){
  const q=mesh.getVertexPosition(i,scratch).applyMatrix4(mesh.matrixWorld)
  const d=q.y-terrain(q.x,q.z)
  if(g.bird&&mesh.geometry.attributes.position.getZ(i)<-.44)plume=min(plume,d)
  else low=min(low,d)
 }
 if(g.bird&&plume<.003)root.rotation.x+=min(.14,(.003-plume)*1.13)
 const desired=clamp(.0015-low,g.path?0:-.012,.084)
 g.support=max(desired,damp(g.support??desired,desired,19,dt))
 root.position.y+=g.support
}
function stroll(g,l,t){
 const to=g.p.clone().add(forward(g.yaw,.642*g.size))
 to.y=terrain(to.x,to.z)
 if(abs(g.p.y-to.y)>.094||pathDistance(to.x,to.z)<1.17)return
 if(l.ground(to.x,to.z,to.y+.55,.072)>to.y+.075)return
 for(const s of l.get(to.x,to.z).blocks)if(wallGap(s,to.x,to.z,null,to.y+.45)<.69)return
 g.stroll={t,from:g.p.clone(),to}
}
export function attend(a,i,people,j,t,dt,emit){
 const bird=i<2,[x,z,facing]=places[i]
 let g=a.visitor
 if(!g||g.time>t){
  const home=bed(x,z)
  g=a.visitor={home,p:home.clone(),yaw:facing,bird,near:99,size:a.size,listen:0,incline:0,bank:0,time:t,again:0}
 }
 g.time=t
 const away=flat(g.p,j.hero)
 if(away>72){
  a.root.visible=false
  if(away>86)a.visitor=null
  return
 }
 const hurry=max(detect(people,g),rustle(j,g.p))
 if(t>g.again&&!g.path&&hurry>.243){
  g.path=refuge(g,j.land,people,t)
  if(g.path)g.stroll=null
  g.again=t+.586
 }
 const path=g.path
 let tilt=0,roll=0
 let move=bird?(g.near<6?'call':sin(.76*t+i)>0?'stand':'shake'):g.near<7?'alert':sin(t*.72+i)>.51?'stand':'graze'
 let speed=1
 if(path){
  const elapsed=t-path.begin,u=clamp(elapsed/path.duration)
  const w=ramp(0,bird?.43:.37,u)
  g.yaw=mix(path.turn,path.yaw,w)
  if(bird){
   const v=ramp(.047,.906,u)
   g.p.lerpVectors(path.from,path.to,v)
   g.p.y+=.386*bell((u-.086)/.827)
   roll=-clamp(path.yaw-path.turn,-1,1)*.172*bell(u/.66)
   tilt=-.146*bell(u/.57)+.162*bell((u-.482)/.536)
   const beat=u<.498?0:1
   move=beat?'flutter-down':'flutter-up'
   speed=.95/(path.duration*.5)
   if(path.index!==beat){
    path.index=beat
    emit?.('wings',g.p,{energy:beat?.42:.72})
   }
  }else{
   const n=Math.floor(elapsed/path.cycle)
   const phase=elapsed/path.cycle-n
   const step=clamp((n+phase-.075*sin(phase*TAU))*path.cycle/path.duration)
   g.p.lerpVectors(path.from,path.to,step)
   g.p.y=terrain(g.p.x,g.p.z)
   move='run';speed=.6333333/path.cycle
   if(n!==path.index&&u<.983){
    path.index=n
    emit?.('hooves',g.p,{energy:n?.43:.54})
   }
  }
  if(u>=1){
   g.path=null;g.p.copy(path.to)
   g.again=t+.128
   if(bird)g.settle=t+.224
   move=bird?'stand':'alert'
  }
 }else if(bird){
  if(g.settle&&t>g.settle){
   g.settle=0;stroll(g,j.land,t)
  }
  if(g.stroll){
   const {from,to,t:at}=g.stroll
   speed=1.179
   const u=clamp((t-at)*speed/2.3)
   g.p.lerpVectors(from,to,u);g.p.y=terrain(g.p.x,g.p.z)
   move='walk'
   if(u===1)g.stroll=null
  }
 }
 // Let the train skim the slope rather than cutting through the grass.
 const dx=sin(g.yaw),dz=cos(g.yaw),p=g.p
 if(bird){
  const low=terrain(p.x-1.11*dx,p.z-1.11*dz)
  const front=terrain(p.x+.27*dx,p.z+.27*dz)
  tilt+=clamp(atan2(low-front,1.38),-.235,.328)*(path?.53:1)
  roll+=clamp(atan2(terrain(p.x+.15*dz,p.z-.15*dx)-terrain(p.x-.15*dz,p.z+.15*dx),.3),-.216,.216)
 }
 g.incline=damp(g.incline,tilt,19,dt);g.bank=damp(g.bank,roll,18,dt)
 if(a.show(g.p,g.yaw,move,dt,j,speed,g.bank,g.incline)){
  if(!bird)a.standOn(j.land)
  else a.root.position.y-=.0055
  const watch=!path&&g.near<6.625?clamp(deltaAngle(g.yaw,direction(g.p,j.hero)),-.71,.71):0
  g.listen=damp(g.listen,watch,path?11.2:5.7,dt)
  if(bird)a.plumes.step(a,g,t)
  else{
   if(a.rig.Neck)a.rig.Neck.rotateY(g.listen*.56)
   if(a.rig.Head)a.rig.Head.rotateY(g.listen*.39)
  }
  if(away<19.3||g.near<13.7)settle(a,g,dt)
 }
}

