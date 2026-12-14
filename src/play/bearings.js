// The arrow, map and camera share a ground bearing. North is -Z.
// Project only the horizontal component. Height selects the drawn floor.
import {V,PI,min,max,clamp,sin,cos,flat,mix,projectXZ,abs} from '../math.js'
import {paths} from './land.js'

export const mapWidth=216,mapHeight=142,mapX=108,mapY=81
export function projection(p,heading,scale){
 const c=-cos(heading)*scale,s=-sin(heading)*scale
 function project(q){
  const u=q.x-p.x,v=q.z-p.z
  return {x:mapX+c*u-s*v,y:mapY+s*u+c*v}
 }
 return {c,s,project,tilt:yaw=>heading-yaw}
}
// Project a distant marker onto the frame, leaving room for its outline
// at the rounded corners. Keep the ray from the child, even in a turn.
export function rim(q,pad=11){
 const dx=q.x-mapX,dy=q.y-mapY
 const ratio=max(1,abs(dx)/(mapX-pad),dy>0?dy/(mapHeight-mapY-pad):-dy/(mapY-pad))
 return {x:mapX+dx/ratio,y:mapY+dy/ratio,edge:ratio>1,angle:Math.atan2(dx,-dy)}
}
export function chartScale(j){
 if(j.trial?.live)return 7.72
 if(j.current.kind==='tag')return 4.27
 if(j.current.act===2&&j.hero.y>11)return 6.46
 if(j.current.kind==='land'||j.current.part==='ford')return 7.43
 if(j.current.part==='home')return 6.16
 return 4.81
}

function closest(list,p){
 let d=Infinity,s=0
 for(let i=1;i<list.length;i++){
  const a=list[i-1],b=list[i],t=projectXZ(p,a,b)
  const dx=mix(a.x,b.x,t)-p.x,dz=mix(a.z,b.z,t)-p.z
  const gap=dx*dx+dz*dz
  if(gap<d){s=i-1+t;d=gap}
 }
 return {gap:Math.sqrt(d),s}
}
const roads=paths.map(line=>line.map(([x,z])=>V(x,0,z)))
// Follow the centre of an authored path around a bend. A cut through
// the grove remains free. Never turn a crossing into a trip alongshore.
function byRoad(a,b,line){
 const gap=flat(a,b)
 if(gap<3.36)return []
 const first=closest(line,a),last=closest(line,b)
 if(first.gap>5.3||last.gap>3.9)return []
 const along=first.s<last.s
 const path=line.slice(Math.floor(min(first.s,last.s))+1,Math.ceil(max(first.s,last.s)))
 if(!along)path.reverse()
 return path.filter(q=>flat(a,q)>.91&&flat(q,b)>.79)
}
function chase(j){
 // A handoff can happen well before a lane boundary. Both runners
 // still occupy the previous section of the continuous course then.
 const road=j.race.path,lead=j.race.progress
 const {shortcut,cut,crossing}=j.relayLine()
 const points=[]
 let start=road.closest(j.hero).s
 if(crossing){
  // If the player overtakes the runner on the island, continue along
  // the exit log. Turning around here would send them into the water.
  const path=shortcut.route
  for(let s=cut.s+1.285;s<path.total-.51;s+=1.38)points.push(path.run(s))
  points.push(path.run(path.total))
  start=j.bounds[j.lane]+shortcut.b
 }
 const dir=lead>=start?1:-1
 for(let s=start+dir*1.28;(lead-s)*dir>.72&&points.length<72;s+=dir*1.41)points.push(road.run(s))
 return points
}
export function bearing(j){
 const {m,current:w,trial}=j,p=j.hero
 const legs=[p]
 // Let the last image of the creature fade. Its retreat is no longer
 // an objective, and the next journey marker is not yet active.
 if(trial?.live&&trial.done)return {legs}
 if(trial?.live){
  // Echoes are deliberately indistinguishable until the player calls
  // the wind. A hidden or unrevealed enemy never gets a free marker.
  if(!trial.shelter)return {legs,danger:[trial.p,...trial.echoes.map(e=>e.p)]}
  return {legs:[p,trial.field.centre],to:trial.field.centre}
 }
 if(m.mode==='swing'||m.mode==='lift'||m.mode==='root'){
  const to=m.mode==='swing'?m.attach.o.land:m.attach.o.end
  return {legs:[p,to],to,air:true}
 }
 const to=j.goal
 if(j.race&&w.kind==='tag'){
  if(flat(p,to)>3.4)legs.push(...chase(j))
 }else if(j.canopy.active)legs.push(...j.canopy.routeBack())
 else if(j.via){
  if(j.via===w.via?.[j.bend])legs.push(...w.via.slice(j.bend))
  else legs.push(j.via)
 }else if(w.part==='return'&&w.kind!=='greet')legs.push(...byRoad(p,to,roads[2]))
 else if(w.part==='breeze')legs.push(...byRoad(p,to,roads[3]))
 else if(w.part==='home'&&w.id<3)legs.push(...byRoad(p,to,roads[0]))
 else if(w.kind==='guide'&&p.x>90&&p.x<135)legs.push(...byRoad(p,to,roads[4]))
 else if(w.kind==='guide'&&p.x>198&&p.x<252)legs.push(...byRoad(p,to,roads[6]))
 legs.push(to)
 const preview=[]
 // Quiet landing dots show the next few footholds across a current.
 // Do not give away hiding places or the outcome of an encounter.
 if(!trial&&!j.canopy.active&&!j.race&&w.kind==='land'){
  for(let i=w.id+1;preview.length<4;i++){
   const stop=j.land.route[i]
   if(!stop||stop.part!==w.part||stop.kind!=='land'||flat(p,stop.p)>23)break
   preview.push(stop.p)
  }
 }
 // At a take-off, reveal the near end and the far end of this one
 // crossing. The landing takes over when the fingers catch the root.
 const departure=!j.canopy.active&&!trial&&w.p===to&&flat(p,to)<4.27
 const landing=departure&&(w.vine?.land||w.wind?.end||w.root?.end)
 return {legs,to,preview,landing}
}
export const northAngle=yaw=>yaw-PI
export const floorWeight=(height,y)=>clamp(1-abs(height-y)/8.4)

