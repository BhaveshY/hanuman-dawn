// Drive the production body into a known round lip with glancing
// approaches from both sides. Retain the planted frames and changes
// in the speed of the pelvis and lower leg at the edge.
import {platform} from './rehearse.mjs'
import {Motor,blank} from '../src/play/motor.js'
import {Land} from '../src/play/land.js'
import {namesOf} from './posed.mjs'
import {V} from '../src/math.js'
import {writeFileSync} from 'node:fs'

const mm=x=>Math.round(x*1000)
export function mount(hero,height,across,mode,{phase=0,stop=Infinity,reverse=false,inspect=true,dt=1/60}={}){
 const land=new Land()
 land.soil=()=>0
 const edge=land.rock([0,height,0],2.08,2.08,{flat:true})
 const x=across*2.08,z=-Math.sqrt(2.08**2-x*x)
 const m=new Motor(land,()=>{})
 m.reset(V(x,0,z-2.14),0)
 const move=V(0,0,1)
 const body=hero.fidelity.list.find(item=>item.userData.skin==='Body')
 const points=inspect&&namesOf(body).map((name,i)=>({name,i})).filter(v=>/^(foot|toe)/.test(v.name))
 const past={L:hero.b.shinL.net.clone(),R:hero.b.shinR.net.clone()}
 const tip=V()
 const frames=[]
 let before=NaN,last=0,first=null,brake=null
 hero.phase=phase
 for(let k=0;k<263;k++){
  if(brake==null&&m.p.z-z>=stop){brake=k;move.z=reverse?-1:0}
  const keys={...blank(),move:move.clone(),walk:mode==='walk',run:mode==='sprint'}
  m.step(dt,keys,{kind:'guide'})
  if(!m.ground)break
  hero.place(m.p,0)
  const state=m.pose()
  hero.pose(k*dt,dt,state)
  const y=hero.b.hips.here.y*hero.scale+m.p.y
  const d=y-before,jerk=d-last
  before=y;last=d
  if(k>5&&m.foot.room===edge&&first==null)first=k
  const f={k,z:mm(m.p.z-z),y:mm(y),speed:mm(m.speed),base:mm(m.p.y),d:mm(d),jerk:mm(jerk),on:m.foot.room===edge,phase:mm(hero.phase),riser:m.riser&&mm(m.riser.t),side:hero.highStep?.first||'',contact:''}
  if(points)hero.root.updateMatrixWorld(true)
  for(const s of ['L','R']){
   if(hero.contact[s])f.contact+=s
   const q=hero.b['shin'+s].net
   f[s+'arc']=Math.round(q.angleTo(past[s])*180/Math.PI)
   past[s].copy(q)
   f[s+'pos']=hero.b['foot'+s].here.clone().multiplyScalar(hero.scale).add(m.p).sub(V(x,0,z)).toArray().map(mm)
   if(points){
    let gap=1
    for(const {name,i} of points){
     if(!name.endsWith(s))continue
     body.getVertexPosition(i,tip).applyMatrix4(body.matrixWorld)
     const h=land.ground(tip.x,tip.z,1,0)
     gap=Math.min(gap,tip.y-h)
    }
    f[s+'gap']=mm(gap)
   }
  }
  frames.push(f)
  if(brake!=null?k-brake>45:first!=null&&(k-first)*dt>.25)break
 }
 const start=first??brake??frames.length-1
 const recent=frames.filter(f=>f.k>=start-.32/dt&&f.k>9)
 const peak=key=>Math.max(0,...recent.map(f=>Math.abs(f[key])))
 const min=Math.min(...recent.map(f=>Math.min(f.Lgap??0,f.Rgap??0)))
 return {height,across,mode,phase,first,min,d:peak('d'),jerk:peak('jerk'),shin:Math.max(peak('Larc'),peak('Rarc')),trace:recent}
}
if(import.meta.main){
 const {cast:{hero}}=await platform()
 const out=[]
 for(const h of JSON.parse(process.env.HEIGHTS||'[0.2,0.38]')){
  for(const a of JSON.parse(process.env.ANGLES||'[-0.86,-0.48,0,0.46,0.82]')){
   for(const mode of ['walk','jog','sprint']){
    for(const phase of JSON.parse(process.env.PHASES||'[0]')){
     const q=mount(hero,h,a,mode,{phase,inspect:!process.env.FAST,stop:+(process.env.BRAKE??Infinity),reverse:!!process.env.REVERSE})
     out.push(q)
    }
   }
  }
 }
 writeFileSync(process.env.OUT||'.cache/curb.json',JSON.stringify(out))
 console.log(out.length,'approaches',out.filter(q=>q.first!=null).length,'mounted')
}

