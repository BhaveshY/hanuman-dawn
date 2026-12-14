import {V,Q,ramp,sin,clamp} from '../math.js'
import {grip,palmFrame} from '../cast/pannier.js'
import {clothHands} from './fold.js'

// The screen has one plumb line, shared by both halves. Script the
// child's effort, then use his *solved* hands as constraints on the cloth.
export const centre=V(.193,2.31,1.255)
const world={p:V(),q:Q()}
export const handMark=s=>s<0?.009:-.036
export const sideName=s=>s===1?'L':'R'
export function pressure(u,s){
 const v=u+(s===1?-.036:.027)
 const through=ramp(-1.844,-1.538,v)
 const take=ramp(-1.538,-1.259,v)
 const tighten=ramp(-1.231,-.854,v)
 const heave=ramp(-.759,-.252,v)
 const run=ramp(-.224,.162,v)
 const release=ramp(.176,.423,v)
 const h=handMark(s)
 const effort=sin(39*v+s)*tighten*(1.-run)*.0023
 const x=.014+.01*through+.03*take+.043*tighten+.078*heave+.161*run+.041*release+effort
 const weight=ramp(-.847,-.157,v)*ramp(.412,.027,v)
 const y=h+(.136-.022*s)*weight-s*.017*(1.-take)-.046+.037*through+.022*tighten-.022*heave-.038*run+.049*s*run+.018*release+effort
 const z= -.118+.117*through+.013*take-.026*tighten+.069*heave+.067*run+.185*release
 const rasp=take*ramp(.341,.201,v)
 return {x,y,z,through,rasp,run,take,v,
  force:ramp(-2.223,-1.691,v)*ramp(.481,.217,v),
  lock:ramp(-1.809,-1.673,v)*ramp(.401,.305,v)}
}
export function attachCloth(state,u){
 if(u< -2.29||u>.711)return
 const hands={}
 for(const s of [-1,1]){
  const {x,y,z,force,rasp,run,take}=pressure(u,s)
  if(force<.0001)continue
  const key=sideName(s)
  const point=V(centre.x-s*x,centre.y+y,centre.z-z)
  // Start with the thumbs under the folded lip. Unwind at the ends
  // of the pull while the cloth still carries the tension.
  const wind=ramp(-.48,.204,u)
  const open=ramp(.09,.409,u)
  const axis=V(s*(.313*take-.112-.33*wind-open*(s<0?.824:.342)),.109+.196*take-.242*open,-1+.416*open)
  const thumb=V(-s*(.056+.237*run),-1,.014+.51*open)
  const hold=grip(world,'screen',key,point,axis,thumb,force,.013)
  const folded=clothHands[key]
  hold.at=folded.at
  hold.fingers=folded.fingers
  hold.fingerWeight=rasp
  const room=ramp(-.222,-.677,u)
  hold.pole=V(s*(.934+.318*room),-.638,-.273+.339*room)
  hold.extension=.992
  hands[key]=hold
 }
 const setup=state.attachment
 state.attachment=()=>{
  setup?.()
  state.gripPoints={...state.gripPoints,...hands}
 }
}
// Coordinates on the illuminated side of the cloth. Its positive X is
// the boy's left, positive Z toward the audience.
export function actual(known,hero,u,s){
 const {x,y,z,lock,through,rasp}=pressure(u,s)
 const key=sideName(s)
 const world=hero.local('hand'+key,clothHands[key].at.clone())
 const k=clamp(lock)
 known.ideal.set(x,y,z)
 known.grip.set((centre.x-world.x)*s,world.y-centre.y,centre.z-world.z)
 known.at.copy(known.ideal).lerp(known.grip,k)
 // The cloth turns with the hand. Its X and Z run opposite the world.
 if(known.out){
  const q=palmFrame(hero.b['hand'+key],key)
  const direct=v=>{v.applyQuaternion(q);v.x=-v.x;v.z=-v.z}
  direct(known.out.set(-s,0,0))
  direct(known.up.set(0,-1,0))
  direct(known.front.set(0,0,1))
 }
 known.lock=k
 known.through=through
 known.curl=rasp
 return known
}
