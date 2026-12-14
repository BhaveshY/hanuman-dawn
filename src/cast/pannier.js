import * as T from 'three'
import {V,X,UP,Z,PI,TAU,sin,cos,max,abs,rand,ramp,mix,ease,clamp,tint,scaled,deltaAngle,forward,direction,flat,bell,Q} from '../math.js'
import {group,Form} from '../form.js'
import {casts,CAST} from '../film/light.js'
import {plait} from './wicker.js'

// A small crescent creel. The straighter side is the inside of the belt.
// All local measurements here are in metres, independent of character scale.
const woven=(a,n)=>Math.sign(a)*Math.pow(Math.abs(a),n)
export function reed(theta,h,thickness=0){
 const k=ramp(-.21,1.05,h)
 const x=woven(sin(theta),.771)*(.121+.019*k+thickness)
 const flat=woven(cos(theta),.788)
 const z=flat*((flat>0?.069:.054)+.016*k+thickness)-.026*(x/.14)**2
 return V(x,-.072+.146*h+.003*sin(theta*2)*h,z)
}
import {pannierAngle} from '../scale.js'
const pinPoint=V(0,.098,-.075)
const ear=.046
const initialTilt=-.119
export function pinFrame(hero){
 const hips=hero.b.hips
 const bone=hero.root.quaternion.clone().multiply(hips.net)
 const q=bone.clone().multiply(Q().setFromAxisAngle(UP,pannierAngle))
 const origin=hips.here.clone().multiplyScalar(hero.scale).applyQuaternion(hero.root.quaternion).add(hero.root.position)
 const centre=origin.add(V(-.003,.055,.114).applyQuaternion(q))
 return {p:centre,q}
}
const joint=(p,q,local)=>local.clone().applyQuaternion(q).add(p)
function basketArt(set){
 const model=group(set.scene),pins=group(set.scene),sole=new Form(),sides=new Form(),rim=new Form(),ornaments=new Form()
 const rng=rand(11077)
 const stitch=0xa35033
 // The ground of the weave is closed, including the floor and inner wall.
 // Woven ribs are actually interlaced, so the narrow shadow lines persist
 // under the moving key light without a large normal map.
 const backing=[[-.025,-.009,.02],[-.018,-.003,.92],[.02,-.002,1],[.96,-.002,1],[1,.001,1],[.989,-.007,1],[.12,-.008,1],[.047,-.013,.94],[.045,-.013,.01]]
 sole.grid(48,backing.length-1,(u,v,i,j)=>{
  const [h,o,s]=backing[j],p=reed(u*TAU,h,o)
  p.x*=s;p.z*=s
  const side=j>=5
  return {p,c:tint(0x482618,side?0xa66633:0xd29146,ramp(.1,1.06,h)*.82+.14)}
 },false,true)
 const uprights=32,rows=13
 for(let r=0;r<rows;r++){
  const h=(r+.47)/rows
  const tint1=[1,2,10,11].includes(r)?stitch:r%3===0?0xc68a46:0xdfa457
  const tone=scaled(tint1,rng(.77,1.1))
  sides.grid(uprights*4,2,(u,v)=>{
   const a=TAU*u,bend=cos(u*PI*uprights+r*PI)
   const thick=.0016+.00165*bend+.0009*bell(v)
   const p=reed(a,h+(v-.5)*.069+.0021*sin(a*8+r),thick)
   const speck=rng(.976,1.019)*(.54+.46*bell(v))*(.87+.13*bend)
   return {p,c:scaled(tone,speck),uv:[u*5,v]}
  },false,true)
 }
 for(let i=0;i<uprights;i++){
  const a=i*TAU/uprights
  const paint=scaled(i%4?0xd89a53:0xefba71,rng(.68,1.04))
  sides.grid(2,rows*3,(u,v)=>{
   const off=.00176-.00194*cos((i+v*rows-.47)*PI)+.00086*bell(u)
   return {p:reed(a+(u-.5)*.067,v,off),c:scaled(paint,.62+.35*bell(u)),uv:[u,v*3]}
  })
 }
 const around=(y,rise,off=0)=>new T.CatmullRomCurve3(Array.from({length:48},(_,i)=>{
  const t=TAU*i/48
  return reed(t,y,off).addScaledVector(UP,rise)
 }),true)
 for(const [h,y,w,c] of [[.013,0,.0056,0x90542a],[.023,.005,.0028,0xe6a051],[1,-.0052,.0048,0x77391f],[1,.001,.0067,0xdda15a]]){
  rim.sweep(around(h,y),w,c,{rows:76,sides:7,closed:true})
 }
 // Lashings wrap the lip and close the roots of the two handles.
 for(let i=0;i<60;i++){
  const a=i*TAU/60
  const tone=i%10<=2?0xa6351c:0xedb568
  const points=Array.from({length:7},(_,k)=>{
   const w=TAU*k/7
   return reed(a,1,.0079*cos(w)).addScaledVector(UP,.0096*sin(w)-.002)
  })
  rim.sweep(points,.00135,tone,{rows:8,sides:4,closed:true})
 }
 // A pair of short braided ears. Flat against the rim, they can be
 // caught between thumb and fingers without snagging on his elbow.
 for(const s of [-1,1]){
  const ends=[[-.058,.061,.118],[-.034,.083,.139],[-.005,.091,.143],[.024,.084,.137],[.041,.063,.12]]
  const arch=new T.CatmullRomCurve3(ends.map(([z,y,x])=>V(x*s,y,z-.015)))
  rim.sweep(arch,.0055,0x854020,{rows:18,sides:6})
  for(let n=0;n<2;n++){
   const line=new T.CatmullRomCurve3(Array.from({length:39},(_,i)=>{
    const a=TAU*5*i/38+n*PI
    return arch.getPoint(i/38).add(V(s*.0036*sin(a),.004*cos(a),0))
   }))
   rim.sweep(line,.0032,n?0xd88133:0xe9b86d,{rows:40,sides:5})
  }
  // Cotton loops over two short brass buttons sewn to the sash.
  const path=[]
  for(let i=0;i<17;i++){
   const a=PI*i/16
   path.push(V(s*ear+.0142*cos(a),.096+.014*sin(a),-.075-.0015*sin(a)))
  }
  path.unshift(V(s*ear+.014,.049,-.076))
  path.push(V(s*ear-.014,.049,-.074))
  rim.sweep(path,[.004,.003],0xc0461e,{rows:19,sides:6})
  for(const z of [-1,1]){
   const x=s*ear+z*.014
   rim.sweep([[x,.036,-.074],[x,.061,-.076],[x,.075,-.077]],.0048,0xe3aa45,{rows:5,sides:6})
  }
 }
 // Small brass rosette and a folded end of red braid on the outer face.
 const o=V(0,.043,.089)
 for(let i=0;i<8;i++){
  const a=TAU*i/8
  const p=o.clone().add(V(.011*sin(a),.011*cos(a),.0014))
  ornaments.oval(p,[.0048,.009,.0023],0xf6bd52,{cols:8,rows:5,rotate:Q().setFromAxisAngle(Z,-a)})
 }
 ornaments.oval(o.clone().add(V(0,0,.004)),.0068,0xe29d3c,{cols:9,rows:6})
 for(const dx of [-.024,.024]){
  rim.sweep([[dx,.069,.083],[dx*.97,.033,.087],[dx*.88,.007,.084],[dx*.83,-.016,.083]],[.0045,.0029],stitch,{rows:6,sides:5})
  ornaments.oval([dx*.835,-.018,.083],.0042,0xf6b541)
 }
 const fastening=new Form(),lining=new Form()
 for(const s of [-1,1]){
  const x=ear*s
  // The waist is rounded and tapers sharply above the dhoti folds.
  // The inner end of each tape is caught under the top pleat, turns
  // out over the stud and returns into the heavier lower fold.
  const inside=-.043-.32*x-2.38*x*x
  const path=[
   [x-s*.007,.003,inside-.024],[x-s*.004,.009,inside-.001],
   [x,.013,inside*.51],[x,.011,-.01],[x,.003,-.0056],
   [x,-.009,-.005],[x+s*.003,-.022,inside*.313],
   [x+s*.006,-.031,inside*.537],[x+s*.009,-.041,inside-.003]
  ]
  const tape=new T.CatmullRomCurve3(path.map(q=>V(...q)))
  const weave=(u,v)=>{
   const at=tape.getPoint(v),T=tape.getTangent(v)
   const thick=.0046*cos(PI*u)
   at.x+=u*(.0174+.0029*bell(v))
   at.y+=thick*T.z
   at.z-=thick*T.y+(.0039+.0044*s)*u*(1-bell(v))
   return at
  }
  lining.grid(12,34,(u,v)=>{
   const p=weave((u-.5)*2,v)
   const c=scaled(tint(0x9a2614,0xe1420e,.54+.38*bell(v)),.78+.22*bell(u))
   return {p,c,uv:[u*.4,v]}
  },true)
  for(const a of [-1,1]){
   const edge=u=>Array.from({length:27},(_,k)=>weave(a*u,k/26))
   lining.sweep(edge(.97),.0023,0x972511,{rows:28,sides:5})
   lining.sweep(edge(.775),.00104,0xf5a639,{rows:32,sides:4})
  }
  fastening.sweep([[x,0,-.021],[x,0,0],[x,.002,.013]],.0083,0xe3a632,{sides:11,rows:5})
  fastening.oval([x,.002,.014],[.0144,.0148,.0055],0xf5c15b,{cols:13,rows:8})
  fastening.oval([x,.002,.018],[.006,.006,.003],0x974930,{cols:8,rows:4})
 }
 const cane=set.mat('wovenPicker',{character:'cane',surface:`
  float grass=field(uv*vec2(52.,19.)).r;
  base*=.91+.16*grass; velvet=.16; wrap=.24;
  actor=.82; gloss=.094;shine=37.;
 `,double:true})
 const linen=set.mat('pickerTape',{character:true,surface:'base=fabric(base,uv*vec2(1.7,2.1));actor=.92;velvet=.24;',double:true})
 casts(sole.mesh(cane,model),CAST);sides.mesh(cane,model);rim.mesh(cane,model)
 ornaments.mesh(set.material.brass,model)
 casts(fastening.mesh(set.material.brass,pins),CAST)
 casts(lining.mesh(linen,pins),CAST)
 model.name='Anjana’s gathering basket';pins.name='Waist sash fastenings'
 return {model,pins}
}


const aroundY=a=>Q().setFromAxisAngle(UP,a)
const tilting=x=>Q().setFromAxisAngle(X,x)
function blend(a,b,t){
 a.p.lerp(b.p,t)
 a.q.slerp(b.q,t)
 return a
}
function asFrame(model){return {p:model.position.clone(),q:model.quaternion.clone()}}
function lay(mesh,frame){mesh.position.copy(frame.p);mesh.quaternion.copy(frame.q)}
function basis(front,across){
 const z=front.clone().normalize(),y=across.clone().addScaledVector(z,-z.dot(across)).normalize()
 const x=V().crossVectors(y,z).normalize()
 return Q().setFromRotationMatrix(new T.Matrix4().makeBasis(x,y,z))
}
// In the authored neutral hand the long axis does not run along a principal
// bone axis. Build the palm frame from the metacarpals and the thumb side.
const palmBases=[-1,1].map(s=>basis(V(.027*s,-.031,.051),V(-.017*s,.018,.034)).invert())
export function palmBind(key){
 return palmBases[key==='L'?1:0].clone()
}
// Undo the sculpt's bind orientation to get the true knuckle and thumb axes.
export function palmFrame(hand,key){
 return hand.getWorldQuaternion(Q()).multiply(palmBind(key).invert())
}
export function grip(basket,side,key,point,tangent,thumb,strength,curl=.39){
 const s=key==='L'?1:-1
 const p=joint(basket.p,basket.q,point)
 const rotation=basket.q.clone().multiply(basis(tangent,thumb)).multiply(palmBases[s===1?1:0])
 const at=V(s*.023,-.027,.058)
 return {p,rotation,at,strength,curl,side,key}
}
export function hold(frame,owner,away,weight,{rear=0,shift=0,drop=0,sling=false,fit=true}={}){
 // Grip coordinates come from the posed fingers, not the wrist pivot.
 // The hollow points away from the child throughout the handoff so the
 // same little ear stays under his left fingers as he turns it round.
 const result={}
 for(const s of [-1,1]){
  const key=s>0?'L':'R'
  const w=typeof weight==='number'?weight:weight[key]
  if(w<.001)continue
  let finger=.46
  const p=V(-s*.137,.049,.0755)
  const tangent=V(-s*.711,-.133,-.69)
  const thumb=V(-s*.132,.99,-.054)
  if(away<0){
   // Ma cups the base. The child has the end grips and can move clear
   // of both her wrists even when they are holding it together.
   p.set(s*.10446,-.1138,-.06411)
   tangent.set(s*.207,-.275,.939)
   thumb.set(s*.964,.22,-.148)
   finger=.22
  }else if(owner!=='hero'){
   const small=+owner.at(-1)
   p.set(-s*(.1618-small*.00138),.03958,.0299)
   tangent.set(-s*.264,.214,-.94)
   thumb.set(-s*.191,.944,.268)
  }else if(!sling){
   p.set(-s*.17141,.03608,.03132)
   tangent.set(-s*.288,.226,-.93)
   thumb.set(-s*.129,.954,.272)
  }else if(rear>0){
   const f=s===1?rear:0
   p.lerp(V(-s*.1548,.1101,.0129),f)
   p.x-=s*.008*bell(f)
   p.y+=.004*bell(f)
   tangent.lerp(V(-s*.653,-.613,-.444),f)
   thumb.lerp(V(s*.087,.522,-.848),f)
  }
  if(away>0&&w<1){
   const withdraw=bell(1-w)
   p.x-=s*(owner==='hero'?.026:.048)*withdraw
   p.z+=(owner==='hero'?.026:.039)*withdraw
   p.y+=.028*withdraw*rear
  }
  p.y-=drop
  result[key]=grip(frame,owner,key,p,tangent,thumb,w,finger)
  if(away>0&&!sling){
   const palm=result[key]
   palm.pole=V(.593*s,-.946,-.619)
   const pad=fit&&plait[owner]?.[key]
   if(pad){
    // Fit each hand to its own side of the asymmetric weave. The
    // transform is relative to the shell, so it travels with the rim.
    palm.p.add(pad.shift.clone().applyQuaternion(frame.q))
    const turn=frame.q.clone().multiply(pad.tilt).multiply(frame.q.clone().invert())
    palm.rotation.premultiply(turn)
    palm.fingers=pad.fingers
    palm.fingerWeight=ramp(.21,.984,w)
   }
  }
 }
 return result
}
function chestFrame(p,yaw,height,scale,t,speed,vy){
 const move=clamp(speed/5.6)
 const walk=sin(t*12.2)
 const q=aroundY(yaw+PI).multiply(tilting(.068*move*walk-.013*clamp(vy,-3,3)))
 const pos=p.clone().addScaledVector(forward(yaw),scale*(.456+.028*move))
 pos.y+=height-scale*(.153+(.029+.024*walk)*move)
 return {p:pos,q}
}
// Each seating is fitted to the preceding fruit and to the inner
// curvature of the woven shell (tools/fruit-stack.py, metres and radians).
const pockets=[
 [-.071,-.02263,-.009,.20944,-.45493,-.50735],
 [.069,-.02229,-.009,-.59341,.05099,.74325],
 [0,-.02005,.03,.29671,-.45395,.26466],
 [-.03815,.04334,-.03113,.29343,-.11406,.7337],
 [.0376,.05098,-.02892,-.19229,.41392,-.51532],
 [.05525,.0411,.03747,.40312,.09026,-.4189],
 [-.0637,.05056,.03494,.18063,-.36442,.29775],
 [-.00343,.08297,.02767,1.38269,.08952,.63692]
]
export function fruitRoom(i){
 const [x,y,z,ry,rx,rz]=pockets[i]
 return {p:V(x,y,z),q:aroundY(ry).multiply(tilting(rx)).multiply(Q().setFromAxisAngle(Z,rz))}
}
export class Pannier{
 constructor(set,food){
  const {model,pins}=basketArt(set)
  this.model=model;this.pins=pins
  this.inside=food;this.scene=set.scene
  this.seats=food.map((_,i)=>fruitRoom(i))
  this.reset()
 }
 reset(){
  for(const f of this.inside)if(f.parent===this.model)this.scene.add(f)
  this.vel=V();this.last=null;this.ride=null;this.pitchAt=null;this.bucket=false;this.fill=0
  this.oldYaw=null;this.spin=0;this.side=0;this.swing=0;this.rise=0;this.twist=0;this.up=0
  this.lastGround=false;this.impact=0;this.click=false;this.land=null;this.snatch=null;this.grips={}
 }
 dynamics(j,frame,dt,hero){
  const m=j.m,pivot=frame.p,base=frame.q,delta=m.v.clone().sub(this.vel).applyQuaternion(base.clone().invert())
  const yaw=m.yaw,turn=this.oldYaw===null?0:deltaAngle(this.oldYaw,yaw)
  const arrived=m.ground&&!this.lastGround
  const load=j.picked.size/8
  if(!this.last||dt>.12||dt<.0001){delta.set(0,0,0)}
  this.oldYaw=yaw;this.vel.copy(m.v);this.lastGround=m.ground
  const kick=clamp(delta.z,-4.,4.)
  const hit=clamp(delta.y,-11,11)
  const landing=arrived?clamp(hit*.129):0
  this.impact=max(landing,this.impact-4.1*dt)
  if(this.fill!==j.picked.size){
   if(this.last){this.spin+=.58;this.up-=.063}
   this.fill=j.picked.size
  }
  // Two cloth loops form a hinge, with a sprung stop where cane meets
  // the folded dhoti. A load damps high frequency movement. Acceleration
  // and a change of heading, rather than a gait timer, disturb the load.
  this.spin+=clamp(kick*1.04+hit*.174-landing*3.2,-4.9,4.9)
  this.side+=clamp(-delta.x*.016+turn*.047,-.093,.093)
  this.up-=hit*.028
  const stance=clamp(m.speed*.16)
  const folded=ramp(.22,1.31,hero.squat)
  const rest=initialTilt-.227*stance-.136*(m.ground?0:1)-.087*this.impact-.33*folded
  const n=Math.max(1,Math.ceil(dt*120)),h=dt/n
  for(let i=0;i<n;i++){
   this.spin+=h*(326*(rest-this.swing)-(11.2+load*8.1)*this.spin)
   this.swing+=this.spin*h
   // The trailing left fold sweeps furthest back on the first step
   // after a stop. Start rotating before it catches the lower rim.
   const heel=ramp(.041,.277,hero.phase)*ramp(.82,.51,hero.phase)*hero.running
   const edge=-.085-.431*stance-.262*heel-.263*(hero.air||0)-.548*folded
   if(this.swing>edge){this.swing=edge;this.spin=-abs(this.spin)*.24}
   const stop=-.552-.378*folded
   if(this.swing<stop){this.swing=stop;this.spin=max(0,-this.spin*.24)}
   this.side-=h*(510*this.twist+20*this.side)
   this.twist=clamp(this.twist+h*this.side,-.0052,.0052)
   this.up-=h*(489*(this.rise+.0017*load)+17*this.up)
   this.rise+=h*this.up
   if(this.rise<-.004){this.rise=-.004;this.up=abs(this.up)*.42}
   if(this.rise>.012){this.rise=.012;this.up=-abs(this.up)*.24}
  }
  const q=base.clone()
  if(m.mode==='branch'&&m.attach.roll){
   // The belt pin rolls with his hips, but the loaded creel pivots
   // below it. Keep the rim facing up and swing past the centre line.
   const {roll,sway}=m.attach
   const out=aroundY(yaw).multiply(Q().setFromAxisAngle(Z,-.12*sin(roll)+.51*sway))
   out.multiply(aroundY(PI+(pannierAngle-PI)*cos(roll)))
   q.slerp(out,ramp(0,.61,abs(roll)))
  }
  q.multiply(tilting(this.swing))
  const p=joint(pivot,base,V(this.twist,this.rise,0)).sub(pinPoint.clone().applyQuaternion(q))
  return {p,q}
 }
 handover(j,hero,pin,back,t){
  const u=j.intro,p=j.hero,ma=j.mother.p
  const yaw=direction(V(),ma)
  const angle0=hero.root.quaternion
  const give=ramp(1.11,1.97,u),take=ramp(2.07,2.52,u)
  const weight=ramp(1.318,1.974,u)
  const shift=ramp(2.25,2.64,u)
  const arc=ramp(2.421,3.535,u)
  const down=ramp(3.399,3.799,u)
  const lock=ramp(3.36,3.804,u)
  const from=ma.clone().addScaledVector(forward(yaw),-mix(.361,.6538,give))
  from.y=.698+.021*give+.024*bell(give)+.004*sin(t*3.16)
  const rest={p:from,q:aroundY(yaw+PI).multiply(tilting(-.047*bell(give)))}
  const angle=arc*pannierAngle
  const hook=V(sin(angle),0,cos(angle)).multiplyScalar(mix(.276,.211,arc)+.027*bell(arc))
  hook.y=.708-.119*arc-.079*down+.019*bell(take)-.023*bell(arc)
  const tuck={p:hook.applyQuaternion(angle0).add(p),q:angle0.clone().multiply(aroundY(mix(PI,pannierAngle,arc))).multiply(tilting(-.03*bell(arc)))}
  const swing=blend(rest,tuck,take)
  const caught=blend(swing,back,lock)
  const toBelt=ramp(2.51,3.472,u)
  const hands=hold(caught,'hero',1,{L:weight*ramp(4.08,3.762,u),R:weight*ramp(2.911,2.533,u)},{shift,rear:toBelt,sling:true})
  // As the rim crosses his ribs, the released palm travels forward
  // around the knot before falling to his side. This path is in rig
  // space, so it remains clear of the sash as his whole body turns.
  const parting=ramp(2.55,2.899,u)
  const clear=bell(parting)
  if(hands.R&&parting>0&&parting<1)hands.R.curve=V(-.043*clear,.012*clear,.089*clear)
  const relax=ramp(2.093,2.338,u)
  const parent=hold(caught,'ma',-1,1-relax,{drop:.119*bell(relax)})
  this.grips={hero:hands,ma:parent}
  this.belt=arc;this.elbow=ramp(2.424,2.811,u)*ramp(4.083,3.713,u)
  this.offering={son:hands,parent,center:caught.p,angle:angle+yaw,lift:arc}
  return caught
 }


 share(j,hero,t,front){
  const a=j.animation
  const active=a?.item?.kind==='give'
  const k=active?clamp((j.time-a.when)/a.duration):1
  const dir=j.mother.yaw+PI
  const turn=dir+deltaAngle(dir,direction(j.hero,j.mother.p))*ramp(.82,.52,k)
  const weight=ramp(.23,.531,k),take=ramp(.566,.975,k)
  const rise=ramp(1.22,3.43,flat(j.hero,j.mother.p))
  const meet=j.mother.p.clone().addScaledVector(forward(turn),-.572)
  meet.y=.722+.025*bell(k)
  const later=j.mother.p.clone().addScaledVector(forward(turn),-.371)
  later.y=.68+.361*rise+.008*sin(t*2.35)
  const item=blend(front,{p:meet,q:aroundY(turn+PI)},ramp(.047,.425,k))
  item.p.lerp(later,take)
  const child=hold(item,'hero',1,ramp(.79,.542,k))
  const parent=hold(item,'ma',-1,weight)
  this.grips={hero:child.L||child.R?child:undefined,ma:parent}
  this.receipt={center:item.p,angle:turn,k,son:child,parent}
  return item
 }
 step(j,cast,t,dt,opening){
  const {hero,troop}=cast
  this.offering=null;this.receipt=null;this.belt=0;this.elbow=0;this.grips={}
  this.pins.visible=!opening
  if(j.time<this.tick)this.reset()
  const sampled=Number.isFinite(this.tick)?this.tick:j.time
  this.tick=j.time
  const p=j.hero,ma=j.mother.p,part=j.part
  const visible=!opening&&(part==='home'||part==='tag'||part==='return'||p.distanceToSquared(ma)<31*31)
  this.model.visible=visible
  if(opening)return
  const pin=pinFrame(hero)
  // After the gathering basket comes off, the empty loops lie flat
  // against the sash. Keep the two small brass ends on the cloth.
  const unhooked=part==='home'||part==='tag'&&j.lane===0&&j.timeIn<.561?0:part==='tag'&&j.lane===0?ramp(.561,.983,j.timeIn):1
  this.pins.scale.z=1-.614*unhooked
  lay(this.pins,pin)
  this.pins.position.addScaledVector(V(0,-.17,1).applyQuaternion(pin.q),-.0287*unhooked)
  if(!visible){this.last=null;return}
  const back=this.dynamics(j,pin,dt,hero)
  let frame=back,owner='belt'
  const a=j.animation
  const hips=hero.b.hips.here.y*hero.scale
  const front=chestFrame(p,hero.root.rotation.y,hips+.275,hero.scale,t,j.m.speed,j.m.v.y)
  if(part==='home'){
   if(!j.idx&&j.intro<4.09){
    frame=this.handover(j,hero,pin,back,t)
    if(!this.click&&j.intro>=3.744){
     this.click=true;cast.emit('fasten',frame.p)
    }
   }else this.belt=1
  }else if(part==='tag'){
   const i=j.lane,leader=j.troop[i],delta=j.timeIn
   owner='runner'+i
   const player=troop[i]
   const take=chestFrame(leader.p,leader.yaw,player.scale*(1.168-player.squat*.157),player.scale,t,leader.speed,leader.vy)
   if(a?.tag===i){
    const u=clamp((j.time-a.when)/(a.duration*a.mark))
    const dip=bell(u),lift=clamp((u-.803)/.197)**2
    const light=i===2
    take.p.y+=-.049*dip+(light?.061:.043)*lift
    take.p.addScaledVector(forward(leader.yaw),.014*lift-.022*dip)
    take.q.multiply(tilting(-.088*dip+.037*lift))
   }
   if(i===0&&j.race?.swipe&&delta<.894){
    const touch=ramp(.231,.469,delta)
    const lift=ramp(.539,.684,delta)
    const away=ramp(.601,.882,delta)
    this.belt=1-lift
    if(delta>=.545&&!this.snatch)this.snatch=back
    const saved=this.snatch||back
    frame=blend({p:saved.p.clone(),q:saved.q.clone()},take,away)
    frame.p.y+=.043*lift*(1.-away)+.029*bell(away)
    frame.p.addScaledVector(j.race.axis,.062*ramp(.579,.73,delta)*(1-away))
    this.grips[owner]=hold(frame,owner,1,touch,{shift:1-away})
   }else frame=take
  }else if(part==='breeze'||a?.item?.kind==='give'||j.idx>21&&visible){
   owner='ma'
   frame=this.share(j,hero,t,front)
  }else if(part==='return'){
   owner='hero';frame=front
   if(this.pitchAt!=null){
    // The impact first reaches his arms, then his knees. Move the
    // fruit with its seat. The first derivative matches the descent.
    const impact=max(0,j.time-this.pitchAt-.472)
    const take=impact*Math.exp(-16.42*impact)
    frame.p.y-=1.918*take
    frame.p.addScaledVector(forward(hero.root.rotation.y),-.666*take)
    frame.q.multiply(tilting(2.84*take))
   }
  }else{
   owner='ground'
   frame={p:j.land.basket.clone().addScaledVector(UP,.079),q:aroundY(-.74)}
  }
  if(owner!==this.last){
   this.ride=null
   if(this.last?.startsWith('runner')&&(owner==='hero'||owner.startsWith('runner'))&&frame.p.distanceTo(this.model.position)<14){
    const across=owner!=='hero'
    const duration=across?clamp(this.model.position.distanceTo(frame.p)/9.3,.5,.56):.472
    // The departure transform belongs to the last sample. Starting
    // the arc now would freeze the load for one frame at release.
    const start=max(j.time-.063,sampled)
    if(!across)this.pitchAt=start
    this.ride={from:asFrame(this.model),start,duration,across,prev:this.last}
   }
   this.last=owner
  }
  if(this.ride){
   const {from,start,duration,across,prev}=this.ride
   const s=clamp((j.time-start)/duration)
   // Each child's arms finish the throw and meet the catch independently.
   // Their palms never follow the fruit across empty space.
   const landing={p:frame.p.clone(),q:frame.q.clone()}
   frame.p.lerp(from.p,1-s)
   frame.q.slerp(from.q,1-ease(s))
   frame.p.y+=4.906*duration*duration*s*(1-s)
   frame.q.multiply(tilting(-.114*sin(s*TAU)))
   const anticipate=ramp(.031,.824,s)
   const letGo=ramp(.141,0,s)
   const release=hold(from,prev,1,1)
   for(const g of Object.values(release)){g.strength=letGo;g.fingerWeight=letGo}
   this.grips[prev]=release
   const catchHands=this.grips[owner]=hold(landing,owner,1,anticipate)
   for(const [k,g] of Object.entries(catchHands)){
    const open=1.-ramp(.76,.995,s)
    g.p.addScaledVector(V(k==='L'?-1:1,0,0).applyQuaternion(landing.q),open*(across?.029:.036))
    g.p.y+=open*ramp(.156,.679,s)*(across?.028:.041)
    g.curl=mix(g.curl,.119,open)
    g.fingerWeight*=1-open
   }
   if(s>=1){
    this.ride=null
    cast.emit('fasten',frame.p)
   }
  }
  if(!this.grips[owner]&&(owner==='hero'||owner.startsWith('runner')))this.grips[owner]=hold(frame,owner,1,1)
  lay(this.model,frame)
 }
 load(j,t,emit){
  for(const [i,fruit] of this.inside.entries()){
   const picked=j.picked.has(i)
   if(!picked){
    if(fruit.parent===this.model)this.scene.add(fruit)
    continue
   }
   if(fruit.parent!==this.model){
    this.model.add(fruit)
    this.seats[i].entered=j.animation?.item?.fruit?.id===i?t:-9
    if(this.seats[i].entered===t)emit('inBasket',this.model.position,{n:i})
   }
   fruit.visible=true
   const {p,q,entered}=this.seats[i]
   const age=t-entered
   const bump=bell(age/.087)*.0085+bell((age-.087)/.048)*.0027
   const energy=this.impact*bell(this.impact)
   const shift=sin(i*7.2)
   fruit.position.copy(p)
   fruit.position.y+=bump+energy*(.003+.0071*abs(shift))
   fruit.position.x+=shift*this.twist*.36
   fruit.quaternion.copy(q).multiply(tilting((bump*5+energy*.079)*sin(i*3.1)))
  }
 }
}

