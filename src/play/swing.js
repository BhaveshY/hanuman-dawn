import {V,UP,clamp,sin,cos,max,sqrt,abs,atan2,smooth,damp,deltaAngle,bell,ramp,mix,ease,flat} from '../math.js'

// The braid hangs from one fixed peg. Use this same orientation on the
// idle rope, the incoming leap, the loaded swing and the recoil after it.
const radial=(o,angle,lean=0)=>o.dir.clone().multiplyScalar(sin(angle)).add(V(o.dir.z*lean,-cos(angle),-o.dir.x*lean)).normalize()
const across=o=>V(o.dir.z,0,-o.dir.x)
const resting=o=>-atan2(o.arc,o.len)
function breeze(o,t){return .041*sin(t*1.472+o.id*.963)}
export function looseVine(o,t){
 const idle=resting(o)+breeze(o,t)
 const f=o.after
 if(!f||t<f.when||t-f.when>9)return radial(o,idle)
 const u=t-f.when,w=sqrt(19.8/o.cord)
 const angle=mix(idle,f.angle*cos(u*w)+f.rate/w*sin(u*w),Math.exp(-u*.81))
 return radial(o,angle,cos(u*w)*f.lean*Math.exp(-u*1.23))
}
export const coilAt=(o,d)=>o.pivot.clone().addScaledVector(d,o.cord+.188)
function hangAt(a,d){
 const ready=a.o,coil=coilAt(ready,d)
 // Leave space for the whole head, including the knot and the cord,
 // on the side from which his tail will catch it.
 return coil.addScaledVector(ready.dir,.385)
   .addScaledVector(a.left,.263*a.wrap).addScaledVector(UP,-.896)
}
// Choose one take-off direction before the feet leave the ledge. A
// cubic from the approach velocity to the pendulum alone can cut the
// child's head, hands or waist through the braid on a diagonal entry.
// Test a family of jumping arcs against the actual inclined cord. The
// extra displacement and its derivative both vanish at the catch.
function windup(a,gravity){
 const {o,start,enter,initial,duration:h,dive,speed}=a
 const span=enter.clone().sub(start),side=span.dot(a.left)*a.wrap,along=span.dot(o.dir)
 const run=clamp(speed,0,max(0,along/h*1.13))
 const tip=o.pivot.clone().addScaledVector(radial(o,initial),o.cord+.31)
 const point=start.clone().sub(tip),dx=point.dot(o.dir),dy=point.y,dz=point.dot(a.left)*a.wrap
 const s=sin(initial),c=cos(initial)
 const samples=[]
 for(let i=1;i<=19;i++){
  const u=i/20,v=1-u,t=ease(u),rise=span.y*u+.5*gravity*h*h*u*v
  const forward=dx+along*t+h*u*v*(run*v-dive*u),height=dy+rise
  const b=6.75*u*v*v,f=16*u*u*v*v
  const sway=.416*b+.584*f,lean=.398*b+.602*f
  const shoulder=44.86*u**8*v*v
  const air=ramp(.0,.6,u)
  const tests=[]
  const volume=(x,y,z,r)=>{
   const lateral=dz+side*t+x*a.wrap+shoulder
   tests.push([lateral,(forward+z)*c+(height+y)*s,(forward+z)*s-(height+y)*c,r*r])
  }
  volume(0,1.003,.064,.338)
  volume(0,.676,0,.312)
  volume(0,.31,0,.241)
  volume(-.208,.615+.213*air,.09+.238*air,.202)
  volume(-.231,.736,.311,.172)
  // The leading hand opens well ahead of the chest.
  volume(-.218,.664,.412,.227)
  volume(-.147,.519,.372,.184)
  volume(.213,.533,-.14,.167)
  if(u<.706){
   volume(-.29,.638,-.305,.148)
   volume(-.464,.898,-.345,.136)
  }
  samples.push({tests,sway,lean,along:forward,across:dz+side*t+shoulder,h:height})
 }
 let best=Infinity,forward=0,left=0
 const reach=clamp(.19+.29*side,.224,1.149)
 for(const x of [reach,.34,.59,.873,1.198,1.55,1.892,.08,-.128]){
  for(const z of [0,-.331,.356,-.662,.69,-1.03,1.064,-1.46,1.41]){
   let cost=1.27*(x-reach)**2+z*z
   let lastX=dz,lastZ=dx,lastY=dy
   if(cost>=best)continue
   for(const row of samples){
    const {tests,sway,lean}=row
    const shift=x*sway,push=z*lean
    const vx=row.across+shift,vz=row.along+push
    const speed2=((lastX-vx)**2+(lastZ-vz)**2+(lastY-row.h)**2)*400/(h*h)
    lastX=vx;lastZ=vz;lastY=row.h
    cost+=max(0,speed2-119)*.002
    for(const [a,b,d,r] of tests){
     const depth=max(0,d+s*push)
     const gap=r-((a+shift)**2+(b+c*push)**2+depth*depth)
     if(gap>0)cost+=gap*318+gap*gap*530
    }
    if(cost>=best)break
   }
   if(cost<best){best=cost;forward=z;left=x}
  }
 }
 return {along,side,run,forward,left,dy:span.y}
}
export function reachVine(m,o){
 const was=m.ground
 m.begin('swing',o)
 const a=m.attach,heading=atan2(o.dir.x,o.dir.z)
 const d=looseVine(o,m.clock)
 const initial=clamp(atan2(d.dot(o.dir),-d.y),resting(o)-.062,resting(o)+.093)
 const speed=clamp(a.vel.dot(o.dir),0,8.5)
 // On a reversing approach, circle on the open side of the tree and wind
 // the tail in the other direction. Steering stays in world space.
 Object.assign(a,{dir:d,wrap:o.flank??1,left:across(o),angle:initial,initial,len:o.cord,rate:0,swoops:0,turn:heading,
   released:false,pushed:false,drift:0,lean:0,sideRate:0,out:0,charge:0,strain:0,lock:0,pump:0,
   takeoff:was?.083-.054*ramp(.4,5.2,speed):0,speed,age:0,clasp:0,flight:0,met:false})
 const spot=hangAt(a,radial(o,initial))
 const dist=flat(spot,m.p)
 a.flank=ramp(1.38,.483,spot.clone().sub(a.start).dot(o.dir))
 a.duration=clamp(.351+.113*a.flank+dist*.059+.038*abs(spot.y-m.p.y)-speed*.004,.384,.751)
 a.enter=spot
 a.dive=clamp(1.43+.195*speed+.439*dist,2.4,6.43)
 a.approach=windup(a,m.gravity)
 m.reaching=null;m.grabs++
 m.atVine=coilAt(o,d)
 return true
}
function approach(m,a,t,dt){
 const o=a.o
 const u=a.flight=clamp((t-a.takeoff)/a.duration)
 m.prep=a.takeoff?.53*bell(t/(a.takeoff+.066)):0
 if(!a.launched&&u>0){
  a.launched=true
  m.emit('jump',m.p,{energy:a.takeoff?.84:.19})
 }
 const d=a.dir.lerp(radial(o,a.initial),ramp(.016,.68,u)).normalize()
 m.atVine=coilAt(o,d)
 const {side,along,run,forward,left,dy}=a.approach
 const s=ease(u),h=a.duration,v=1-u
 const b=6.75*u*v*v,f=16*u*u*v*v
 const speed=along*s+h*u*v*(run*v-u*a.dive)+forward*(.398*b+.602*f)
 const out=side*s+left*(.416*b+.584*f)+44.86*u**8*v*v
 const rise=u*dy+.5*m.gravity*h*h*u*v
 m.p.copy(a.start).addScaledVector(o.dir,speed).addScaledVector(a.left,out*a.wrap).addScaledVector(UP,rise)
 a.clasp=ramp(.643,.947,u)
 if(u>=1){
  a.met=true
  // The cord takes up the child's downward and forward momentum.
  const down=dy/h-.5*m.gravity*h
  a.rate=clamp((a.dive*cos(a.angle)+down*sin(a.angle))/a.len,.35,.92)
  a.strain=0
  m.emit('catch',m.atVine,{o,energy:.88})
 }
}
function release(m,a,back){
 const o=a.o,pos=m.p
 const sign=back?-1:1,base=back?o.take:o.land
 const skill=ramp(-.027,.179,sign*a.angle)*ramp(.63,.316,sign*a.angle)
 const energy=clamp((abs(a.rate)*a.len-3.59)/4.3)
 const lift=clamp(.11*energy+.23*a.charge+(a.pushed?.61:.24)*skill)
 const steer=clamp(a.drift*.864+a.sideRate*.116,-.805,.805)
 const along=sign*(-.367+.311*energy+.47*skill+.418*lift)
 const target=base.clone().addScaledVector(o.dir,along).addScaledVector(a.left,steer)
 const gap=flat(pos,target)
 const g=m.gravity,dy=target.y-pos.y
 const ride=sign*a.rate*a.len*sin(sign*a.angle)
 const span=max(clamp(.667+.094*lift+.022*ride,.613,.944),gap/10.46,sqrt(max(0,dy)*2/g)+.36)
 // Solve the vertical component once. Subsequent steering is a change
 // to horizontal momentum. There is no midair vertical correction.
 const speed=gap/span,vy=.5*g*span+dy/span
 const dir=target.clone().sub(pos);dir.y=0;dir.normalize()
 o.after={when:m.clock,angle:a.angle,rate:a.rate,lean:a.lean}
 m.leavingVine=o
 m.mode='free';m.atVine=null;m.age=0;m.attach=null;m.sinceLeap=0;m.ground=false
 m.v.copy(dir).multiplyScalar(speed);m.v.y=vy
 m.magnet={target,rope:true,wrap:a.wrap,until:span+.067,base,across:a.left,axis:o.dir,along,steer,run:0,cross:0,sign,weight:.92}
 m.grace=0;m.buffer=0;m.kick=1;m.spin=0
 m.emit(back?'returnVine':'loose',pos,{o,power:lift,spring:a.pushed,angle:a.angle})
}
export function swing(m,dt,input){
 const a=m.attach,o=a.o,t=m.age
 const wish=input.move,drive=wish.dot(o.dir),side=wish.dot(a.left)
 const az=a.turn+.19*a.drift
 m.yaw+=clamp(deltaAngle(m.yaw,az)*smooth(12,dt),-9.26*dt,9.26*dt)
 if(input.tap||!input.grab&&t>.09)a.released=true
 if(input.tap)a.pushed=true
 if(!a.met){approach(m,a,t,dt);return}
 a.age+=dt
 const last=a.angle,w=a.rate
 const power=clamp(drive,-1,1)
 a.pump=damp(a.pump,power,9,dt)
 a.charge=damp(a.charge,clamp(a.pump*w*1.76),4.5,dt)
 a.strain=bell(a.age/.189)
 a.rate+=dt*(-m.gravity*sin(a.angle)/a.len-.113*w+a.pump*.53)
 a.rate=clamp(a.rate,-1.69,1.69)
 a.angle+=a.rate*dt
 if(abs(a.angle)>.87){a.angle=clamp(a.angle,-.87,.87);a.rate*=-.39}
 // The out-of-plane mode is a damped pendulum, so a change of direction
 // neither slides the cord over the peg nor lengthens the braid.
 a.sideRate+=dt*(22*(side*.872-a.drift)-6.66*a.sideRate)
 a.drift+=dt*a.sideRate
 a.lean=a.drift/(a.len+.188)
 const d=a.dir.copy(radial(o,a.angle,a.lean))
 m.atVine=coilAt(o,d)
 m.p.copy(hangAt(a,d));m.p.y+=-.071*a.strain+.04*abs(a.pump)
 m.lean=clamp(-a.drift*.75,-.8,.8)
 if(last<0&&a.angle>=0||last>0&&a.angle<=0){
  m.emit('swing',m.p,{o,energy:.65+.35*abs(a.rate)});a.swoops++
 }
 if(a.exit){
  a.exit.age+=dt
  if(a.exit.age>=.074)release(m,a,a.exit.back)
  return
 }
 if(!a.released)return
 const back=drive<-.58&&a.rate<-.09&&a.age>.4
 const going=a.rate>0
 if(back&&a.angle<.053)a.exit={age:0,back:true}
 else if(going&&a.angle>=-.063||a.swoops>0&&a.rate<=0&&a.angle>.081&&drive>=-.58)a.exit={age:0}
 else{
  // With the stick held against the motion, the pendulum can settle
  // on either side of vertical. A released grip must still let go.
  a.wait=(a.wait||0)+dt
  const stuck=abs(a.rate)<.24&&abs(a.angle)<.318&&a.age>.846
  if(stuck||a.wait>1.82)a.exit={age:0,back:drive<-.58}
 }
}
export function swingAim(m,request,dt){
 const a=m.magnet
 if(!a?.rope)return
 const cross=request.dot(a.across),run=request.dot(a.axis)*a.sign
 const time=ramp(a.until-.014,a.until-.206,m.sinceLeap)
 a.run+=clamp(run*.931-a.run,-2.14*dt,2.14*dt)*time
 a.cross+=clamp(cross*1.02-a.cross,-2.37*dt,2.37*dt)*time
 a.target.copy(a.base).addScaledVector(a.axis,a.along+a.sign*a.run*.416)
   .addScaledVector(a.across,a.steer+a.cross*.622)
}
