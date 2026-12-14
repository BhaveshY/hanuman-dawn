// The per-run checkpoint is replaceable. Collected stories form a separate
// library so that a new game can be played normally with a full album.
export const leafOrder=[0,1,2,3,4,7,5,6]
export const cleanLeaves=list=>Array.isArray(list)?Array.from(new Set(list.filter(id=>leafOrder.includes(id)))):[]
const remember='dawn.path.v1'
export const record=state=>{try{localStorage.setItem(remember,JSON.stringify(state))}catch{}}
export function unpack(item,land){
 if(item?.version!==1||!Number.isInteger(item.idx)||!land.route[item.idx])return null
 const {p,idx}=item
 if(!Array.isArray(p)||p.length!==3||!p.every(Number.isFinite))return null
 // A corrupt anchor must not place the child miles from his objective.
 // The three lengthy chases include their own room to turn around.
 const place=land.route[idx]
 if(Math.hypot(place.p.x-p[0],place.p.y-p[1],place.p.z-p[2])>124)return null
 const stars=cleanLeaves(item.stars)
 const route={version:1,idx,p:p.slice(),stars,keepsake:stars.includes(item.keepsake)?item.keepsake:null,
  yaw:Number.isFinite(item.yaw)&&Math.abs(item.yaw)<1e6?item.yaw:Math.PI-.43,
  total:Number.isFinite(item.total)&&item.total>=0?Math.min(item.total,Number.MAX_SAFE_INTEGER):0,
  friends:Number.isInteger(item.friends)?item.friends&3:0,
  pilu:item.pilu===true,listen:item.listen===true,
  peace:Number.isInteger(item.peace)?item.peace&7:0}
 if(place.kind==='tag'&&place.lane>0&&Number.isFinite(item.relay))route.relay=item.relay
 if(Number.isInteger(item.windSeed))route.windSeed=item.windSeed>>>0
 // Optional limbs are populated once the forest is built. Keep legitimate
 // negative addresses. Motor.reset samples support again if no room exists.
 if(Number.isInteger(item.room))route.room=item.room
 return route
}
export function load(land){
 try{return unpack(JSON.parse(localStorage.getItem(remember)),land)}catch{return null}
}

