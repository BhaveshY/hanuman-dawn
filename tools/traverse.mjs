// Drive the production rig along measured pitches. Report vertical
// impulses, the fastest segment and skin contact at a fixed tick rate.
import {platform} from './rehearse.mjs'
import {V} from '../src/math.js'
import {namesOf} from './posed.mjs'
import {writeFileSync} from 'node:fs'

export function traverse(hero,grade,speed,{camber=0,dt=1/60,bough=true,seconds=1.27,skinCheck=false,record=false}={}){
 const b=hero.b,{scale}=hero
 const p=V(),groundAt=q=>grade*q.z+camber*q.x
 const ground={speed,ground:true,bough,groundAt,velocity:V(0,0,speed)}
 const trace=[],body=hero.fidelity.list.find(m=>m.userData.skin==='Body')
 const points=skinCheck&&namesOf(body).map((name,i)=>({name,i})).filter(v=>/^(foot|toe)/.test(v.name))
 const from=Math.round(.76/dt),to=from+Math.round(seconds/dt)
 const angles=['shin','thigh','foot'].flatMap(b=>[b+'R',b+'L'])
 const before=Object.fromEntries(angles.map(k=>[k,b[k].net.clone()]))
 const stats={grade,speed,cycle:0,hip:0,head:0,weight:0,hike:0,shift:0,skim:0,light:0,buried:0,shin:0,thigh:0,foot:0}
 hero.phase=0
 let y=0,d=0,h=0,dy=0,s=0
 const v=V()
 for(let n=0;n<to;n++){
  p.set(0,n*dt*grade*speed,n*dt*speed)
  hero.place(p,0)
  hero.pose(n*dt,dt,ground)
  const py=p.y+b.hips.here.y*scale,ph=p.y+b.head.here.y*scale
  const support=hero.support*scale,hike=(hero.liftOnWood||0)*scale
  const jerk=py-y-d,knock=ph-h-dy
  const t={n,phase:hero.phase,hip:py-p.y,jerk,head:ph-p.y,knock,support,hike,foot:'',gaps:[]}
  if(n>=from){
   stats.cycle=hero.rate
   stats.hip=Math.max(stats.hip,Math.abs(jerk))
   stats.head=Math.max(stats.head,Math.abs(knock))
   stats.shift=Math.max(stats.shift,Math.abs(support-s))
   stats.hike=Math.max(stats.hike,hike)
   if(points)hero.root.updateMatrixWorld(true)
   for(const side of ['L','R']){
    const touch=hero.contact[side]
    if(touch){stats.weight++;t.foot+=side}
    if(!points)continue
    let gap=1
    for(const {name,i} of points)if(name.endsWith(side)){
     const q=body.getVertexPosition(i,v).applyMatrix4(body.matrixWorld)
     gap=Math.min(gap,q.y-groundAt(q))
    }
    t.gaps.push(gap)
    if(touch){
     stats.light=Math.max(stats.light,gap)
     stats.buried=Math.min(stats.buried,gap)
    }else stats.skim=Math.min(stats.skim,gap)
   }
  }
  d=py-y;y=py;dy=ph-h;h=ph;s=support
  for(const k of angles){
   const key=k.slice(0,-1)
   t[k]=b[k].net.angleTo(before[k])*180/Math.PI
   if(n>=from)stats[key]=Math.max(stats[key],t[k])
   before[k].copy(b[k].net)
  }
  if(record&&n>=from){
   const limb=k=>b[k].here.toArray().map(x=>Math.round(x*scale*1000))
   for(const k of ['thighL','shinL','footL','toeL'])t[k+'p']=limb(k)
   t.bend=hero.stepPitch.L;t.s=hero.hill
   trace.push(t)
  }
 }
 stats.weight/=to-from
 for(const key of ['hip','head','shift','hike','skim','light','buried'])stats[key]=Math.round(stats[key]*10000)/10
 for(const key of ['cycle','weight','foot','thigh','shin'])stats[key]=Math.round(stats[key]*100)/100
 if(record)stats.trace=trace
 return stats
}
if(import.meta.main){
 const {cast:{hero}}=await platform()
 const grades=JSON.parse(process.env.GRADES||'[-0.38,-0.31,-0.2,-0.08,0,0.09,0.18,0.31,0.47]')
 const speeds=JSON.parse(process.env.SPEEDS||'[1.15,1.9,2.4,3.14,3.82,5.6,7.3]')
 const report=[]
 for(const speed of speeds)for(const grade of grades){
  report.push(traverse(hero,grade,speed,{bough:!process.env.GRASS,camber:+process.env.CROSS||0,skinCheck:!!process.env.SKIN,record:!!process.env.TRACE}))
 }
 writeFileSync(process.env.OUT||'.cache/tread.json',JSON.stringify(report))
 console.log(report.length,'pitch and speed combinations')
}

