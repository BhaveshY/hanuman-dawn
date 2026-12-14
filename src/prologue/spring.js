import {V,clamp} from '../math.js'
import {breach,letGo,contact} from './cues.js'

// The seam gives under the load of the hanging child. A little forward
// momentum from the last pull carries him clear. The very first free
// frame is already moving down. No vertical impulse or midair stop.
export const release=letGo-breach,duration=contact-letGo
export const lip=V(.149,1.342,1.188)
export const gravity=9.81
const start=-.958
export const span=(Math.sqrt(start*start+2*gravity*lip.y)+start)/gravity
export function jumpTime(u){
 const x=clamp((u-release)/duration)
 // Ease out of slow motion as his feet open to accept the ground.
 return span*x*(.915+.085*x)
}
export function momentum(u){
 return V(-lip.x/span,start-gravity*jumpTime(u),-lip.z/span)
}
export function leap(u){
 const time=jumpTime(u)
 const p=lip.clone().multiplyScalar(1-time/span)
 p.y+=.5*gravity*time*(span-time)
 return p
}
