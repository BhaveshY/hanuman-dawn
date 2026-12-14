import {max,ramp} from '../math.js'

// A film left by the river persists above the actual waterline. The
// stone shader uses the same limits with more variation within a slab.
// Flooded surfaces use the submerged gait and the river's own wakes.
export function wash(floor){
 if(floor.room?.type!=='rock'||floor.room.p.x<60||floor.depth< -2.52||floor.depth>=0)return 0
 return ramp(-2.52,-.632,floor.depth)*(1-ramp(3,7,floor.y))
}
export function dampness(floor,rain){
 return max(rain||0,.596*wash(floor))
}

