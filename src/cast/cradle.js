import {V,PI,forward,clamp,mix,sin,bell,ramp,damp,deltaAngle} from '../math.js'
import {footholds} from './hooves.js'
import {grip} from './pannier.js'

// Two pads on the underside of the actual skinned coat, sampled between
// the four legs by tools/fawn-study.mjs. Follow the breathing ribcage
// instead of using the midpoint between two wrist joints as a parent.
const pads={
 L:[[6419,.019],[6420,.182],[6575,.799]],
 R:[[6579,.474],[6425,.224],[6580,.302]]
}
export function undercoat(mesh,k){
 const p=V(),tmp=V()
 for(const [i,w] of pads[k])p.addScaledVector(mesh.getVertexPosition(i,tmp),w)
 return p.applyMatrix4(mesh.matrixWorld)
}

// The fawn shifts her weight and advances the two forefeet as the
// child crouches. That opens a space between the legs for both palms.
function makeRoom(fawn,pick,down,k,fold){
 if(!(pick||down)||fold>.995)return
 const b=fawn.rig,steps={}
 for(const s of [-1,1]){
  const side=s<0?'R':'L'
  const start=(s>0?.027:.097)
  const hand=pick?ramp(start,start+.123,k):1-ramp(.767+start,.891+start,k)
  const raised=bell(hand)*.39
  const fore=b['Frontleg_'+side],shin=b['Frontleg_'+side+'_Shin']
  const step=steps[side]=hand*(1-fold)
  fore.rotateX(-.247*step-.216*raised)
  shin.rotateX(.189*step+.82*raised)
  b['Frontleg_'+side+'_Hoof'].rotateX(.054*step-.229*raised)
  b['Backleg_'+side].rotateX(.056*step)
  b['Backleg_'+side+'_Shin'].rotateX(-.041*step)
 }
 return steps
}

// Suspend from a point on the ribs, with just enough lag to let landing
// compress the arms. Preserve both sides of the carry on a short step.
export function cradle(life,j,h,state,t,dt){
 const fawn=life?.fawn
 const a=j.animation,kind=a?.item?.kind
 const pick=kind==='pickUp',down=kind==='release',held=j.carry==='fawn'
 if(!fawn?.rig||!(pick||down||held)){if(life){life.load=null;life.grips=null}return false}
 const k=a?clamp((j.time-a.when)/a.duration):0
 const weight=pick?ramp(.405,.794,k):down?1-ramp(.207,.573,k):1
 const fold=pick?ramp(.458,.746,k):down?1-ramp(.145,.483,k):1
 const under=pick?ramp(.072,.362,k):down?ramp(.762,.552,k):1
 const raise=pick?ramp(.344,.576,k):down?ramp(.578,.362,k):1
 const ground=down?a.setDown:j.land.fawn,root=fawn.root
 const m=j.m,p=m.p,yaw=m.yaw,high=h.b.chest.here.y*h.scale
 const load=life.load??={rate:0,z:0,velocity:m.v.y,wave:0,clutch:0,tuck:0}
 const dy=clamp((load.velocity-m.v.y)*1.8,-11,11)
 load.velocity=m.v.y
 load.rate+=clamp(dt,0,.033)*(-129*load.z-13.6*load.rate+dy)
 load.z=clamp(load.z+dt*load.rate,-.052,.048)
 load.wave=damp(load.wave,clamp(m.v.y*.126,-.75,.72),7.33,dt)
 load.tuck=damp(load.tuck,+(!m.ground),m.ground?17:19,dt)
 const tilt=clamp((state.turn||0)*.112,-.121,.121)
 const time=t*2.83
 const brace=state.landing||0
 load.clutch=damp(load.clutch,brace*.021+(m.ground?0:.019*ramp(.021,.162,m.sinceLeap)*(1-brace)),21,dt)
 const at=p.clone().add(forward(yaw,.264+.014*load.wave+load.clutch))
 at.y+=.391+clamp(high-.643,-.068,.06)*.81+load.z+.003*sin(time)+.014*load.tuck
 at.addScaledVector(forward(yaw+PI*.5),-.014+.023*tilt)
 const where=ground.clone().lerp(at,weight)
 const still=down?a.facing:j.baby.yaw
 const across=yaw+PI*.5
 const align=pick?ramp(.013,.372,k):down?1-ramp(.156,.556,k):1
 const facing=still+deltaAngle(still,across)*align
 const bank=weight*(.107+.043*load.wave+.026*sin(time*.78))
 fawn.show(where,facing,'stand',dt,j,1-.42*weight,bank,weight*(-.057-.36*tilt))
 fawn.standOn(j.land,1-weight)
 fawn.cuddle(fold,t,load.wave,load.tuck)
 const steps=makeRoom(fawn,pick,down,k,fold)
 footholds(fawn,j,dt,ramp(.123,.007,weight),steps)
 fawn.listen(j,t,1-fold)
 fawn.held=weight;life.carry=weight
 if(under<=.001){life.grips=null;return true}
 root.updateMatrixWorld(true)
 const mesh=fawn.mesh[0]
 const grips={}
 for(const s of [-1,1]){
  const key=s>0?'L':'R'
  const start=undercoat(mesh,key)
  const frame={p:start,q:root.quaternion}
  // Line the two thumbs up with the opening before sliding the palms
  // under the belly. Keep the wrists in that opening on the way out.
  const away=1.-ramp(.455,1,under)
  const scoop=bell((under-.437)/.563)
  const along=V(-1,.035-.149*fold-.129*scoop,-.016*s)
  const edge=V(-.031,mix(-.087,.119,fold),s)
  const strength=ramp(.016,.558,under)
  const floor=mix(s>0?-.02514:-.02482,s>0?-.02158:-.02452,fold)
  const contact=grip(frame,'fawn',key,V(-.004+.159*away,floor-.031*scoop+.046*away,s*(.0007-.0019*scoop)),along,edge,strength,.077+.052*raise)
  contact.pole=V(.884*s,-.94,-.437)
  contact.thumbIn=scoop*(s>0?1.12:1)
  contact.travel=1-away
  contact.pad=start
  grips[key]=contact
 }
 life.grips=state.gripPoints=grips
 return true
}
