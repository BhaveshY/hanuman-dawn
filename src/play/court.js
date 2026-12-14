import {V,PI,sin,cos,abs} from '../math.js'

// All clearances in metres. The processional road, the upper terrace and
// the two door jambs have separate bearings. The hill rises into the back
// of the sanctum. Its short flight of granite steps faces down that slope.
const yaw=-.245,nx=sin(yaw),nz=cos(yaw)
const at=(u,h,v)=>V(246.4+nz*u+nx*v,h,-39.8+v*nz-u*nx)
const base=.218,rise=.112,count=11,floor=base+rise*count,front=3.704,spacing=.337,edge=front+spacing*count
const awning=3.206
const treads=Array.from({length:count},(_,i)=>({
 v:edge-spacing*(i+.5),h:base+(i+1)*rise,w:3.659-.057*i,d:spacing
}))
export const shrine={yaw,nx,nz,at,floor,front,edge,spacing,treads,awning}
export function localCourt(x,z){
 const dx=x-246.4,dz=z+39.8
 return {u:nz*dx-nx*dz,v:nx*dx+nz*dz}
}
export function oldShrine(land){
 const wall=(u,v,w,d,h,y=-.15)=>land.wall(at(u,y,v),.006,h-y,{house:h>floor,nx,nz,w:w/2,d:d/2,sanctuary:true})
 const post=(p,r,h)=>land.wall(p,r,h,{post:true,sanctuary:true})
 const upper=(u,v,h,w,d,stair=null)=>{
  const p=at(u,h,v)
  land.put('steps',{p,r:0,w:w*.5,d:d*.5,nx,nz,stair},p.x,p.z,.5*(w*nz+d*abs(nx)),.5*(d*nz+w*abs(nx)))
 }
 const centres=treads.map(({v,h,w})=>[v-edge,h-base,w/2])
 const stair={edge:at(0,base,edge),nx,nz,centres,spacing,high:floor}
 for(const {v,h,w,d} of treads)upper(0,v,h,w,d,stair)
 // The risers can also be encountered sideways. Give each a recessed
 // back. The collision margin then leaves the toes free to approach a lip.
 for(const {v,h,w,d} of treads)wall(0,v-.094,w-.093,d-.169,h-.192)
 upper(0,front-1.773,floor,6.69,3.546)
 wall(0,front-1.962,6.472,3.514,floor-.2)
 wall(0,-2.14,6.07,5.911,12.99)
 wall(0,1.245,1.968,.522,floor+.156)
 wall(0,.539,1.456,.742,floor+2.724)
 const holders=[],arches=[]
 for(const s of [-1,1]){
  wall(s*1.428,1.017,.704,.811,floor+2.845)
  post(at(s*2.568,floor,2.797),.341,awning)
  wall(s*2.568,2.797,.817,.817,floor+.71,floor)
  const p=at(s*1.942,0,5.229)
  const ground=land.soil(p.x,p.z)
  p.y=ground-.145
  post(p,.343,1.212)
  holders.push({p,h:.974,scale:.873})
  post(at(s*2.114,floor,1.754),.271,.578)
  const q=at(s*.839,floor,2.142)
  post(q,.276,.817)
  holders.push({p:q,h:.639,scale:.685})
  for(const u of [1.972,2.421])land.wall(at(u*s,floor,3.377),.131,.182,{pot:true,sanctuary:true})
 }
 for(const [u,v,bearing,w,height] of [[-6.419,8.15,0,2.486,3.911],[6.691,9.42,-.401,2.551,3.682],[0,6.734,PI/2,2.359,3.791]]){
  const turn=yaw-PI/2+bearing
  const p=at(u,height,v)
  const project=(x,y,z=0)=>V(p.x+x*cos(turn)+z*sin(turn),y,p.z+z*cos(turn)-x*sin(turn))
  const arc={yaw:turn,p,project,w,height,pillars:[]}
  for(const s of [-1,1]){
   const q=project(w*s,0)
   q.y=land.soil(q.x,q.z)-.36
   if(bearing<0){
    post(q,.536,.778*4.593+.239)
    post(q,.611,.357)
   }else{
    post(q,.482,height-q.y+.171)
    land.wall(q,.076,height-2.684-q.y,{sanctuary:true,nx:sin(turn),nz:cos(turn),w:.614,d:.614})
   }
   arc.pillars.push(q)
  }
  arches.push(arc)
 }
 land.court={arches,holders,centre:at(0,floor,2.675),eyes:at(0,floor+1.964,.736)}
}
