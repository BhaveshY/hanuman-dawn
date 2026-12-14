import {V,flat,clamp,sin,ramp,max,min,sqrt} from '../math.js'

// The waterline supports his chest once he loses the bottom. Keep the
// actual bed in Land for fish, footing and the transition back to wading.
export function buoyancy(m,bed,water,dt){
 const depth=water-bed.y
 if(depth<.53)return bed
 const afloat=ramp(.53,.81,depth)
 const pace=clamp(m.speed*.53)
 const stroke=m.stroke+dt*(3.25+2.86*pace)
 // In a glide the chest planes higher. The shoulders clear the crest
 // just as a hand recovers. Entry briefly carries him below that trim.
 const dive=m.ground?.062*ramp(0,.17,m.justLanded):0
 const draft=.739-.062*pace+sin(stroke*2-.5)*(.012+.009*pace)+dive
 const y=max(bed.y,water-draft)
 if(m.p.y>y+.44)return bed
 if(m.ground||m.p.y<=y+.14)m.stroke=stroke
 return {y,depth:water-y,mat:'water',room:null,afloat}
}

// A kick towards the nearest reachable rim. Steering elsewhere, or
// jumping straight up, must never pull him back to the last stone.
export function kickOff(m,input){
 const {land,p}=m
 const heading=input.move.clone().normalize()
 let best=3.35,rise=0
 for(const rock of land.get(p.x,p.z).rooms){
  if(rock.type!=='rock')continue
  const gap=flat(p,rock.p)
  if(gap<.01||gap>5)continue
  const to=V(rock.p.x-p.x,0,rock.p.z-p.z).normalize()
  const aim=heading.dot(to)
  if(aim<.57)continue
  const h=rock.p.y+(rock.dy||0)-p.y
  if(h>3.32||h<.29)continue
  const edge=land.edge(rock,p.x,p.z)+(1-aim)*2
  if(edge>=best)continue
  best=edge;rise=h
 }
 m.v.copy(heading).multiplyScalar(input.run?4.7:3.58)
 m.v.y=rise?sqrt(2*m.gravity*max(1.33,rise+.38)):7.15
 m.magnet=null
}

// Treading retains a vertical chest. A travelling pull rolls the shoulder
// forward while the chin stays clear and the feet trail behind the hips.
export function paddle(m,state){
 const k=state.paddle=m.foot.afloat*ramp(.19,.012,m.justLanded)
 state.stroke=m.stroke
 const pace=state.pace=clamp(m.speed*.53)
 state.leanIn=(.065+.443*pace+.023*sin(m.stroke*2))*k
 state.roll=.121*k*pace*sin(m.stroke-.35)
 state.wade=1
 state.speed*=1-k
 state.crouch*=1-k
 state.supportAt=null
 state.groundAt=()=>m.p.y
 state.lookY=-(.081+.195*pace)*k
 state.joy=.52
}
