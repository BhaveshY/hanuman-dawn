// Pose in metres, with each toe rail fixed before the nearest limb
// is solved. Positive Z faces the animal's nose. Zero is the bough.
import * as T from 'three'
import {V,Q,M,UP,X,Z,PI,min,max,sin,cos,sqrt,abs,ramp,clamp,bell,scaled,tint,mix} from '../math.js'
import {Form,updateNormals} from '../form.js'
import {casts,CAST} from '../film/light.js'
import {flyingCoat,hip,chest,neck,eye,ear,jaw,tips,limbs,limbStations,brushRoot,seg,brushN} from './flying-coat.js'
const rot=(axis,yaw)=>Q().setFromAxisAngle(axis,yaw)
const between=(p,a,q)=>p.clone().sub(a).applyQuaternion(q)
function place(b,origin,point,frame,scale){
 b.quaternion.copy(frame);if(scale)b.scale.copy(scale)
 b.position.copy(origin).multiply(b.scale).applyQuaternion(frame).negate().add(point)
}
const basis=(z,x=X)=>{
 const up=V().crossVectors(z,x).normalize()
 return Q().setFromRotationMatrix(M().makeBasis(V().crossVectors(up,z).normalize(),up,z))
}
function wristBend(a,b,pole,h,k){
 const n=b.clone().sub(a)
 const l=clamp(n.length(),abs(k-h)+1e-4,h+k-1e-5)
 n.normalize()
 const along=.5*(l+(h*h-k*k)/l)
 pole.addScaledVector(n,-n.dot(pole)).normalize()
 return a.clone().addScaledVector(n,along).addScaledVector(pole,sqrt(max(0,h*h-along*along)))
}
// A ruled surface between the moving wrists, ankles, shoulders and
// haunches. In a crouch it collapses into two soft folds. Under load it
// opens into a shallow aerofoil held just behind the extended forelimb.
class Sail{
 constructor(root,m){
  const f=new Form()
  this.sides=10;this.span=16
  for(const s of [-1,1]){
   f.grid(this.sides,this.span,(u,v)=>{
    const c=tint(0x65312a,0xd66b39,.247+.693*u**1.53)
    if(u>.812)c.lerp(tint(0x773833,0x331e24,ramp(.928,1,u)),ramp(.818,1,u))
    return {p:V(s*u,.051*bell(u),v),c:scaled(c,.866+.133*bell(v)),a:[1]}
   },s===1)
  }
  this.mesh=casts(f.mesh(m,root),CAST);this.mesh.name='Wrist and ankle folds'
  this.mesh.frustumCulled=false
  this.geo=this.mesh.geometry
  this.geo.attributes.position.setUsage(T.DynamicDrawUsage)
  this.geo.attributes.normal.setUsage(T.DynamicDrawUsage)
 }
 drape(legs,open,feed,angle){
  const p=this.geo.attributes.position
  let i=0
  for(const s of [-1,1]){
   const [shoulder,elbow,wrist]=legs['fore'+s]
   const [seat,knee,ankle]=legs['hind'+s]
   for(let j=0;j<=this.span;j++){
    const v=j/this.span
    const inside=seat.clone().lerp(shoulder,v)
    inside.x+=s*.006
    const arch=bell(v),back=1-v
    const outer=ankle.clone().lerp(wrist,v)
    outer.x+=s*open*.038*arch
    const tuck=arch**.57*(1-open)
    const outerEdge=inside.clone()
    outerEdge.x=s*(.096+.0076*arch)
    outerEdge.y-=.031+.021*arch+.017*feed
    outerEdge.z-=.022*feed
    outer.lerp(outerEdge,min(1,tuck*1.35))
    for(let k=0;k<=this.sides;k++){
     const u=k/this.sides
     const w=inside.clone().lerp(outer,u)
     // A small extension at each elbow anchors the very end of
     // the membrane. The shoulder stays free of the ribcage.
     const q=bell(u)*.93
     w.addScaledVector(knee.clone().addScaledVector(seat,-.5).addScaledVector(ankle,-.5),q*back**6)
     w.addScaledVector(elbow.clone().addScaledVector(shoulder,-.5).addScaledVector(wrist,-.5),q*v**6)
     w.y+=arch*q*(.024*open+(.014*sin(PI*u*2.7)-.033)*(1-open))
     w.y+=open*arch*u*u*.0033*sin(angle+4.8*v)
     w.x+=s*(1.-open)*arch*q*.0076
     p.setXYZ(i++,w.x,w.y,w.z)
    }
   }
  }
  p.needsUpdate=true
  updateNormals(this.geo)
 }
}
const idle=(s,rear)=>rear?V(.055*s,.0107,-.115):V(.052*s,.0098,.109)
const wide=(s,rear)=>rear?V(s*.201,.108,-.19):V(.179*s,.127,.148)
function poseLeg(bones,o,s,a,b,foot,open,sit){
 const id=o.key+s,rear=o.toes===5
 const pole=V(s*mix(.575,.187,open),rear?.747:.041-1.446*sit,rear?1:-1)
 const elbow=wristBend(a,b,pole,o.a,o.b)
 const u=elbow.clone().sub(a).normalize(),v=b.clone().sub(elbow).normalize()
 // Use the bending plane for roll even near full extension.
 const x=V().crossVectors(u,pole).normalize()
 const frames=[basis(u,x),basis(u.clone().add(v).normalize(),x),basis(v,x)]
 const z=limbStations(o)
 const positions=[a.clone().addScaledVector(u,-.018),a,a.clone().lerp(elbow,.52),elbow,elbow.clone().lerp(b,.48),b,b.clone().addScaledVector(v,.004)]
 for(const [k,p] of positions.entries())place(bones[id+k],V(0,0,z[k]),p,frames[k<3?0:k===3?1:2])
 place(bones['paw'+id],V(),b,foot)
 return [a,elbow,b]
}
export class Glider{
 constructor(set){
  Object.assign(this,flyingCoat(set))
  this.sail=new Sail(this.root,this.skin.material)
  this.legs={};this.pads={};this.head=V();this.fruit=V();this.mouth=V()
  this.tail=[];this.root.visible=false
 }
 pose(t,st={}){
  const {bones:b}=this
  const {open=0,sit=0,feed=0,sniff=0,bank=0,load=0,lean=0,press=0,peek=0,seek=0}=st
  const body=rot(X,-.864*sit+.061*load+lean).multiply(rot(Z,bank))
  const breath=.0031*sin(4.794*t+.26)*(1-open)
  const seat=hip.clone().add(V(0,breath-.012*sit-.021*load-.016*press+.027*sniff,.018*sit))
  const mid=between(chest,hip,body).add(seat)
  mid.y+=.017*peek-.011*press-.004*load+.017*sniff
  const tilt=body.clone().multiply(rot(X,-.089*peek+.129*press+.049*load))
  const pivot=between(neck,chest,tilt).add(mid)
  const face=rot(UP,seek).multiply(rot(X,.298*feed+.41*press-.191*peek-.24*sniff+.023*sin(t*4.12)+.048*open))
   .multiply(rot(Z,.068*peek+.084*sin(t*2.32)*sniff+.24*bank))
  this.head.copy(pivot)
  this.look=face
  const point=v=>between(v,neck,face).add(pivot)
  const chew=feed*(.5+.5*cos(t*26.7))
  const bite=.026+.143*chew
  const mouth=point(jaw)
  this.mouth.copy(point(tips))
  this.fruit.copy(point(tips.clone().add(V(0,-.0135-.0049*chew,.0128))))
  place(b.hip,hip,seat,body);place(b.chest,chest,mid,tilt);place(b.head,neck,pivot,face)
  place(b.jaw,jaw,mouth,face.clone().multiply(rot(X,bite)))
  const blink=st.blink??ramp(.054,0,abs((t+1.79)%3.796-1.42))
  for(const s of [-1,1]){
   const attune=.12*sin(t*3.771+s)*sniff+.37*bell(((t+4.1*s+9)%2.964)/.223)
   const tip=face.clone().multiply(rot(X,-.336*open-.211*load+attune)).multiply(rot(Z,-s*(.083+attune*.636)))
   place(b['ear'+s],ear(s),point(ear(s)),tip)
   place(b['eye'+s],eye(s),point(eye(s)),face,V(1,1-.963*blink,1))
   for(const o of limbs){
    const rear=o.toes===5,id=o.key+s
    const a=V(s*o.x,o.y,o.z).applyQuaternion(rear?body:tilt).add(rear?seat:mid)
    const pad=idle(s,rear)
    if(rear)pad.z+=.038*sit
    else pad.z+=.022*press
    const axis=rot(UP,s*(rear?.214:.109)).multiply(rot(X,.059))
    if(!rear)pad.z+=min(.015,.011*peek+.008*sniff)
    if(st.foot)st.foot(pad,axis,s,rear)
    const rake=rear?2.135:1.027
    const flying=rot(UP,s*rake).multiply(rot(X,.12-.11*open))
    const pose=axis.slerp(flying,open)
    pad.lerp(wide(s,rear),open)
    if(!rear&&sit>0){
     const reach=V(.046*s,.165,.141).lerp(V(.054*s,-.015,-.029).applyQuaternion(face).add(this.fruit),feed)
     pad.lerp(reach,sit)
     const grip=face.clone().multiply(rot(UP,-s*(.458+.486*feed))).multiply(rot(X,.777-1.236*feed))
     pose.slerp(grip,sit)
    }
    const contact=V(0,-.00662,o.foot*.934).applyQuaternion(pose).add(pad)
    this.pads[id]=contact
    this.legs[id]=poseLeg(b,o,s,a,pad,pose,open,sit)
   }
  }
  this.sail.drape(this.legs,open,feed,t*11.877)
  this.brush(t,seat,body,st)
 }
 brush(t,seat,body,st){
  const {sit=0,open=0,fan=0,tailYaw=0,trail=0}=st
  const {tail,bones}=this
  const p=between(brushRoot,hip,body).add(seat)
  let right=X
  for(let i=0;i<=brushN;i++){
   const k=i/brushN,flow=t*3.526-k*4.148
   const high=-.46+.851*bell(k)+.895*(sit*.65+fan*.53)-.394*sit*bell(k)
   const rise=mix(high,trail+.042*sin(flow),open)+(.082+.244*sit)*k*sin(flow)
   const yaw=tailYaw+(1-open)*(.341*sin(k*PI*1.83-.31)+.146*k*cos(flow*.73))+.25*fan*k
   const back=V(-cos(rise)*sin(yaw),sin(rise),-cos(rise)*cos(yaw))
   const frame=basis(back.clone().negate(),right)
   right=X.clone().applyQuaternion(frame)
   place(bones['tail'+i],V(0,0,-seg*i),p,frame)
   ;(tail[i]??=V()).copy(p)
   p.addScaledVector(back,seg)
  }
 }
}

