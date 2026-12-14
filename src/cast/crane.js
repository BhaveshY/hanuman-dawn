// The takeoff clip crouches and tucks both feet but has no root travel.
// The curve follows the measured toes until they release the bank.
import {rustle} from '../play/wind-art.js'
import {V,TAU,cos,min,max,ramp,spline,forward} from '../math.js'

const distance=[[0,0],[.28,.001],[.474,.005],[.559,.008],[.607,.019],[.652,.046],[.704,.094],[.757,.165],[.817,.259],[.976,.584],[1.231,1.37],[1.6,2.786],[2,4.36]]
const lift=[[0,0],[.49,0],[.602,.002],[.693,.003],[.754,.021],[.847,.123],[1.043,.472],[1.176,.675],[1.407,.933],[1.6,1.117],[2,1.51]]
export const landingPlaces=[[84,6.78,-1.312],[-21.89,-67.292,.125]]
const speed=1.432
export function launchPoint(q,size,i,u,a=landingPlaces[i][2]){
 const f=max(0,u-1.6)
 const r=(f*3.911+spline(distance,min(1.6,u)))*size
 const flutter=ramp(.003,.71,f)
 const phase=f*TAU/1.4
 const h=(spline(lift,min(1.6,u))+.977*f+.090*flutter*(1.-cos(phase))+.99*ramp(1.4,6,f))*size
 // Bank gently north as the bird clears the shallows.
 const x=i?1:-1
 const bend=.26*ramp(2,7,f)
 const p=q.clone().add(forward(a+x*bend,r))
 p.y+=h
 return {p,yaw:a+x*bend*(1+1.91*ramp(6.7,3.8,f)),roll:x*.221*ramp(1.63,3.98,f)*ramp(7.44,4.87,f)}
}
export function approachCrane(bird,i,j,t,dt,emit){
 const [x,z,facing]=landingPlaces[i],p=j.hero
 const q=bird.rest??=V(x,j.land.ground(x,z,-.69,.019)+.0049,z)
 const gap=p.distanceTo(q)
 const close=gap<(i?7.413:6.96)||rustle(j,q)>.073
 if(close&&bird.began==null){bird.began=t;bird.nextFlap=.571;bird.feet=false}
 const u=(t-(bird.began??1e6))*speed
 if(u<0){
  bird.show(q,facing,gap<10?'alert':i?'feed':'stand',dt,j)
  return
 }
 const {p:air,yaw,roll}=launchPoint(q,bird.size,i,u)
 if(air.y-q.y>32){bird.root.visible=false;return}
 // One soft ring as the bird pulls free and one rush of air with
 // each downbeat. Neither depends on the viewer's render rate.
 if(i&&!bird.feet&&u>.72&&q.y+bird.size*spline([ [.72,0],[.81,.087],[.895,.276],[.957,.438],[1.028,.469] ],u)>-1.45){
  bird.feet=true
  const p=q.clone().add(forward(yaw,-.084))
  emit('plip',p.setY(-1.45),{energy:.562})
 }
 if(u>=bird.nextFlap&&u<7.31){
  if(gap<21)emit('crane',air,{energy:u<1.6?1:.73})
  bird.nextFlap=u<1.6?1.942:bird.nextFlap+1.4
 }
 if(u>=1.6){
  if(bird.active==='takeoff')bird.play('flight',.073)
  bird.show(air,yaw,u<7.33?'flight':'glide',dt,j,speed,roll)
 }else{
  bird.play('takeoff',.117)
  bird.actions.takeoff.setEffectiveTimeScale(0).time=u
  bird.show(air,yaw,'takeoff',dt,j,speed,roll)
 }
}
