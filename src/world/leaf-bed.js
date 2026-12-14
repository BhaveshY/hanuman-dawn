import * as T from 'three'
import {TAU,sin,cos,min,max,abs,clamp,hypot,floor,rand,noise,scaled,h2,ramp,damp} from '../math.js'
import {floorWater,pathDistance} from '../play/land.js'
import {wallGap} from '../play/footing.js'
import {common} from '../film/light.js'
import {pressure,windRise} from '../play/wind-art.js'
import {litter,commonBlade} from './blade.js'

const vert=common+commonBlade+`
 attribute vec4 seat;
 void main(){
  vec3 p=leaf();
  // Roll around the midrib, then pitch the tip and spin in the plane.
  vec2 rot=petiole.yz;
  p.xy=mat2(cos(seat.z),sin(seat.z),-sin(seat.z),cos(seat.z))*p.xy;
  p.yz=mat2(cos(seat.w),sin(seat.w),-sin(seat.w),cos(seat.w))*p.yz;
  p.xz=mat2(rot.y,-rot.x,rot.x,rot.y)*p.xz;
  p.y+=dot(seat.xy,p.xz);
  vP=origin.xyz+p;
  gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);
 }
`
const colors=[0xd5a652,0xae6a25,0x96612f,0xc17a36,0xdaa13f,0xb7471e,0x808130,0x996232,0x7d6027,0x9a9333]
const side=4,capacity=536
// Dry leaves are fixtures of the valley until a foot or gust moves
// them. Store the new position across turns and trips back up the path.
export class LeafBed{
 constructor(set,drift){
  this.land=set.land;this.river=drift
  this.drawing=litter(set.scene,capacity,set.light.u,vert)
  this.seat=new T.InstancedBufferAttribute(new Float32Array(4*capacity),4)
  this.seat.setUsage(T.DynamicDrawUsage)
  this.drawing.geo.setAttribute('seat',this.seat)
  this.reset()
 }
 reset(){
  this.patch=new Map();this.active=[];this.visible=[]
  this.count=0;this.kicked=0;this.still=0;this.crossed=0
  this.x=this.z=Infinity;this.floor=-900;this.wind=0;this.played=-10
 }
 // Lie on three or more points of a triangle or a curved piece of wood.
 // Reject a starting position on a lip or over empty air.
 support(e,room,y,initial=false){
  const {land}=this
  const get=room?.sapwood?((x,z)=>room.sapwood.top(x,z,y+.12)):room?((x,z)=>land.platform(room,x,z,.002)):
   !initial&&abs(land.soil(e.x,e.z)-y)>.006?((x,z)=>land.ground(x,z,y+.057,.001)):
   ((x,z)=>land.soil(x,z))
  const d=e.size*.379,c=cos(e.a),s=sin(e.a),x=e.x,z=e.z
  const h=get(x,z),front=get(x+d*s,z+d*c),back=get(x-d*s,z-d*c)
  const w=d*.345*e.width,left=get(x+w*c,z-w*s),right=get(x-w*c,z+w*s)
  if(!Number.isFinite(front+back+left+right+h)||abs(h-y)>(room?.sapwood?.11:.038))return false
  const f=(front-back)/(d*2),r=(left-right)/(w*2)
  if(f*f+r*r>(initial?.32:.794))return false
  e.dx=f*s+r*c;e.dz=f*c-r*s
  // Raise the curled corners just clear of a ridge, never the whole
  // blade to the height of its uphill tip.
  e.h=max(h,(front+back)*.5,(left+right)*.5)+.0032
  e.owner=room
  return true
 }
 scatter(ix,iz,deck){
  const l=this.land,rest=[],seed=(h2(ix,iz)*2147483647)^Math.imul(deck+6,137687)
  const r=rand(seed),wood=deck>=0
  const picks=wood?deck>1?92:39:19
  for(let i=0;i<picks;i++){
   const x=(ix+r())*side,z=(iz+r())*side,density=noise(x*1.38,z*1.38)
   const size=r(.078,.181)*(.9+.21*density)
   const e={x,z,a:r(0,TAU),size,width:r(.861,1.42),curl:r(.61,1.285),seed:r(0,TAU),
    dx:0,dz:0,turn:0,tilt:0,air:0,tint:scaled(r.pick(colors),r(.62,.943))}
   const chance=r(),where=l.get(x,z)
   let surface,y
   if(wood){
    if(chance>density*.78+.11)continue
    for(const o of where.rooms){
     if(o.type!=='limb'||o.sill||o.amp||o.banked)continue
     const h=l.platform(o,x,z,-min(o.r*.23,.177))
     if(!Number.isFinite(h)||floor(h/side)!==deck)continue
     if(y==null||h>y){y=h;surface=o}
    }
    if(!surface||l.soil(x,z)>y-.11)continue
   }else{
    const lane=pathDistance(x,z)
    if(chance>density*.697+.036+.22*ramp(.41,1.69,lane)||lane>5.47&&density<.62)continue
    y=l.soil(x,z)
    if(y<floorWater(x,z,0)+.079||y< -2.29)continue
    if(l.ground(x,z,y+.27,.04)>y+.003)continue
    if(where.blocks.some(o=>o.p.y<y+.2&&o.top>y&&wallGap(o,x,z,null,y)<.043))continue
   }
   if(!this.support(e,surface,y,true))continue
   if(wood){
    const w=ramp(12,21,y)
    e.tint.multiplyScalar(1+.722*w)
   }
   e.y=e.h
   rest.push(e)
  }
  return rest
 }
 refresh(p){
  const x=floor(p.x/side),z=floor(p.z/side),y=floor(p.y/side)
  if(this.x===x&&this.z===z&&this.floor===y)return
  this.x=x;this.z=z;this.floor=y
  this.active.length=0
  const load=(i,k,d)=>{
   const key=i+256*k+65536*(d+1)
   let leaves=this.patch.get(key)
   if(!leaves){leaves=this.scatter(i,k,d);this.patch.set(key,leaves)}
   for(const e of leaves)if(e.size)this.active.push(e)
  }
  for(let i=x-3;i<=x+3;i++)for(let k=z-3;k<=z+3;k++){
   const mx=side*i+side*.5,mz=side*k+side*.5
   if(p.y<17.5)load(i,k,-1)
   if(!this.land.get(mx,mz).rooms.some(q=>q.type==='limb'))continue
   for(let j=max(0,y-1);j<=y+1;j++)load(i,k,j)
  }
 }
 touch(key,p,data,j,t){
  if(!p||data.climbing||data.mat==='water'||data.mat==='stone')return 0
  const fall=key==='land'||key==='top'||key==='alight',overhead=key==='airStep',wind=key==='wind'||key==='lift'||overhead
  if(!fall&&!wind&&key!=='jump'&&key!=='step')return 0
  const energy=clamp(data.energy??.68,.17,1)
  const radius=wind?2.135:fall?.589+.511*energy:key==='jump'?.69:.252+.202*energy
  const wet=j.rain,v=j.m.v,reach=ramp(.15,2.1,j.m.speed)
  let force=0
  for(const e of this.visible){
   if(!e.size||e.air>.26)continue
   const height=p.y-e.y
   if(overhead?height<-.12||height>2.65:abs(height)>.23)continue
   const x=e.x-p.x,z=e.z-p.z,L=hypot(x,z)||.01
   if(L>=radius)continue
   const direct=ramp(radius,.031,L)
   const drive=(.32+.68*direct)*energy*(wind?1.27:fall?1.09:.37+.43*reach)
   const push=drive*(1-.685*wet)*(.83+.29*sin(e.seed+t))*(overhead?ramp(2.93,0,height):1)
   const phase=cos(e.seed*3.1)
   e.vx=x/L*push*1.99+push*(.146*v.x+.18*phase)
   e.vz=z/L*push*1.99+push*(.146*v.z-.16*phase)
   e.vy=push*(wind?3.18:fall?2.63:1.885)*(.838+.32*phase)
   e.spin=push*(phase*12+sin(e.seed)*7)
   e.roll=push*(4.7+6.78*phase)
   e.air=.001;e.rest=0;e.bump=0
   force+=push;this.kicked++
  }
  if(force>.137&&t-this.played>.212){
   this.played=t
   return clamp(.07+force*.126,0,.51)
  }
  return 0
 }
 float(e,j){
  if(!this.river.float(e,j))return false
  e.size=0;this.crossed++
  return true
 }
 fly(e,dt,j,t){
  const k=sin(t*10.8+e.seed)
  e.air+=dt
  const vx=.187+.264*k+.71*j.windCall,vz=.083+.123*cos(t*6.79+e.seed)
  e.vx=damp(e.vx,vx,1.937,dt);e.vz=damp(e.vz,vz,1.937,dt)
  e.vy-=dt*(5.866+3.1*j.rain+.991*k)
  e.vy*=Math.exp(-dt*(.73+.45*k))
  e.spin*=Math.exp(-dt*1.73);e.roll*=Math.exp(-dt*1.496)
  e.x+=e.vx*dt;e.z+=e.vz*dt
  e.a+=e.spin*dt
  e.turn+=e.roll*dt
  e.tilt=damp(e.tilt,k*.683,11.46,dt)
  const l=this.land,near=l.surface(e.x,e.z,e.y+.056,0)
  const water=floorWater(e.x,e.z,j.water)
  const y=near.y,old=e.y
  e.y+=dt*e.vy
  const d=e.y-y
  if(e.y<=water+.007&&water>y&&this.float(e,j))return
  if(e.y<j.hero.y-7.5||e.air>4.5){e.size=0;return}
  if(d>.15){e.dx=damp(e.dx,0,9,dt);e.dz=damp(e.dz,0,9,dt)}
  else{
   const f=ramp(.118,.014,d)
   e.turn-=Math.round(e.turn/TAU)*TAU
   e.turn*=1-.75*f;e.tilt*=1-.81*f
  }
  if(e.y>y+.004||e.vy>0)return
  if(!this.support(e,near.room,y)){
   // Carry momentum over the rim of a narrow branch.
   // A deposit must not simply disappear if the leaf straddles
   // the rim. Slide towards the lower side until it can rest again.
   const drop=(x,z)=>l.ground(x,z,y+.051,0)
   const d=e.size*.58
   const x=drop(e.x-d,e.z)-drop(e.x+d,e.z),z=drop(e.x,e.z-d)-drop(e.x,e.z+d)
   const scale=hypot(x,z)||.01
   e.bump++;e.vy=.119;e.y=max(old,y+.005)
   e.vx=.91*e.vx+.28*x/scale;e.vz=.91*e.vz+.28*z/scale
   return
  }
  e.y=e.h
  if(e.bump<1&&e.vy<-.95){
   e.bump++;e.vy*=-.134;e.vx*=.43;e.vz*=.43;e.spin*=.48;e.roll*=.26
  }else{
   e.air=0;e.turn=0;e.tilt=0;this.still++
  }
 }
 // A travelling front can touch a leaf once. Its wake outlives the light.
 pressure(j,t,front,radius,force,arc=false){
  if(!front||radius<=0)return
  const p=front.p
  const prev=front===this.lastWave?this.was:front===this.lastRipple?this.past:0
  if(arc){this.lastWave=front;this.was=radius}
  else {this.lastRipple=front;this.past=radius}
  const dx=arc?sin(front.angle):0,dz=arc?cos(front.angle):0
  for(const e of this.visible){
   if(!e.size||e.air>.26||e.gust===front)continue
   const x=e.x-p.x,z=e.z-p.z,L=hypot(x,z)||.01
   if(L<prev-.283||L>radius+.187)continue
   const toward=(x*dx+z*dz)/L
   if(arc&&toward<.226||abs(e.y-p.y-windRise(front,toward*L))>1.21)continue
   e.gust=front
   const fade=arc?ramp(.179,.858,toward):1
   const jump=force*(1-.676*j.rain)*(.83+.29*sin(e.seed+t))*fade
   const side=sin(e.seed*3.1)
   e.vx=jump*(x/L*1.41+dx+.37*side)
   e.vz=jump*(z/L*1.41+dz-.37*side)
   e.vy=jump*(1.71+.839*cos(e.seed))
   e.spin=jump*(side*12+sin(e.seed)*7)
   e.roll=jump*(4.7+6.78*side)
   e.air=.001;e.rest=0;e.bump=0;this.kicked++
  }
 }
 step(j,dt,t){
  const w=j.arts?.wave,r=j.trial?.ring
  if(w&&j.time-w.start<.431)this.pressure(j,t,w,pressure(w,j.time-w.start),w.charged?1.39:.863,true)
  if(r&&r.age>.22)this.pressure(j,t,r,r.radius,1.036)
  const {drawing,seat}=this,[place,vein,petiole]=drawing.fields
  this.refresh(j.hero)
  this.visible.length=0
  let i=0
  for(const e of this.active){
   if(!e.size)continue
   if(e.air>0&&dt>0)this.fly(e,min(.05,dt),j,t)
   if(!e.size)continue
   const dx=e.x-j.hero.x,dz=e.z-j.hero.z,dy=(e.y-j.hero.y)*1.58
   const distance=dx*dx+dz*dz+dy*dy
   if(distance>9.6**2)continue
   if(!e.air&&e.y<-.31&&e.y<floorWater(e.x,e.z,j.water)+.005&&this.float(e,j))continue
   if(i>=capacity)break
   const size=e.size*ramp(9.6**2,6.42**2,distance)
   if(size<.01)continue
   const tint=e.tint,shade=e.air?.939:.674-.172*j.rain
   this.visible.push(e)
   place.setXYZW(i,e.x,e.y,e.z,size)
   vein.setXYZW(i,tint.r,tint.g,tint.b,e.width)
   petiole.setXYZW(i,e.curl,sin(e.a),cos(e.a),shade)
   seat.setXYZW(i,e.dx,e.dz,e.turn,e.tilt);i++
  }
  this.count=i
  seat.clearUpdateRanges();seat.addUpdateRange(0,i*4);seat.needsUpdate=!!i
  drawing.show(i)
 }
}
