import {Matrix4} from 'three'
import {V,Q,X,UP,PI,TAU,sin,cos,max,ramp,mix,pow,scaled,forward,bell} from '../math.js'
import {Form,group} from '../form.js'

// A small visitor. The origin lies on the contact plane, between the
// middle feet. Only the six tarsi touch the fingertip. Both transparent
// hindwings tuck forward under the hard covers when she comes to rest.
const ink=0x291f19,copper=0xcd6031,amber=0xffd351
function shell(f,z0,z1,r,h,up,hue,data=0){
 f.grid(14,11,(u,v)=>{
  const t=u*TAU,w=pow(max(.0002,sin(PI*v)),.613)
  const p=V(w*r*sin(t),up+w*h*cos(t),mix(z0,z1,v))
  const c=typeof hue==='function'?hue(v):hue
  return {p,c,a:[data,v,0,0]}
 },true,true)
}
// The last pads of the middle and index fingers have different
// curvatures. Coordinates measured in the shared landing plane, in mm.
// Re-sample with tools/firefly-fit.mjs after changing the hand sculpt.
const heights=[-.49,.05,.80,-.46,-1.59,-.04]
export function fireflyFoot(s,z){
 const h=heights[(s<0?1:4)+z]
 return V((9.32+z*.37)*s,h+.089,z*7.6+.59).multiplyScalar(.001)
}
function make(set){
 const light=set.mat('Forest lantern',{double:true,values:{lanternPower:0},declarations:'uniform float lanternPower;',surface:`
  float abdomen=step(.51,vA.x)*(1.-step(1.5,vA.x));
  float shell=step(1.5,vA.x);
  float segment=smoothstep(.22,.47,abs(fract(uv.y*6.)-.5));
  base*=1.-abdomen*.41*segment;
  glow=vec3(3.44,1.256,.089)*abdomen*lanternPower*(1.-segment*.312);
  base+=shell*vec3(.039,.071,.071)*pow(1.-abs(dot(N,V)),2.);
  wrap=.31;gloss=.23+.17*shell;shine=63.;velvet=.131;
 `})
 const root=group(set.scene),wings=[],body=new Form()
 root.name='Night visitor'
 shell(body,-.0167,-.0031,.0049,.0038,.0066,amber,1)
 shell(body,-.0079,.008,.0058,.0044,.0071,ink)
 shell(body,.0029,.0121,.0062,.0048,.0076,v=>v<.23||v>.81?ink:copper)
 shell(body,.0096,.0152,.0042,.0033,.0075,ink)
 for(const s of [-1,1]){
  shellEye(body,s)
  const a=V(.00184*s,.0083,.01361)
  body.sweep([a,[s*.00351,.01131,.017],[s*.007,.01324,.021],[s*.0095,.0133,.0221]],
   v=>.00031+.00049*ramp(.832,1,v),ink,{rows:8,sides:5})
  for(const z of [-1,0,1]){
   const hip=V(s*.0033,.0061,z*.00378+.001)
   const toe=fireflyFoot(s,z)
   const fold=V(s*.00818,.0064,z*.00579+.0013)
   const heel=toe.clone().add(V(-s*.00086,.00191,-.00126))
   body.sweep([hip,fold,heel,toe,toe.clone().add(V(s*.00016,.00017,.00057))],
    v=>.00057-.00031*v,ink,{rows:10,sides:5})
  }
  const cover=new Form(),sail=new Form()
  cover.grid(6,11,(u,v)=>{
   const w=.99*pow(max(.0002,sin(PI*v)),.483)
   const z=-v*.021,y=.0039*cos(1.467*u)*w-.0026*v*v
   const c=scaled(u>.91?0x9b5631:0x281e17,.71+.32*v)
   return {p:V(s*(.00019+u*.0067*w),y,z),c,a:[2,0,0,0]}
  },s===1)
  sail.grid(5,9,(u,v)=>{
   const x=s*(.0011+(.0081*u)*sin(v*PI))
   const c=scaled(0xdfae64,u<.12||u>.86?.414:.943)
   return {p:V(x,-.001+u*v*.0018,-v*.0224),c,a:[2,0,0,0]}
  },s===1)
  const hinge=V(0,.0097,.0049)
  const lid=cover.mesh(light,root),wing=sail.mesh(light,root)
  lid.position.copy(hinge);wing.position.copy(hinge)
  wings.push({lid,wing,s})
 }
 body.mesh(light,root)
 root.visible=false
 return {root,wings,power:light.uniforms.lanternPower}
}
function shellEye(f,s){
 f.oval([s*.00307,.00781,.01263],[.00169,.00237,.00178],0x100c0c,{cols:8,rows:6})
 f.oval([s*.00386,.00864,.01386],.00047,0xffefb8,{cols:5,rows:3})
}

const M=new Matrix4()
export function fingerPlane(hero){
 const base=hero.local('middle2R'),near=hero.local('index2R')
 const fore=hero.local('middle3R').sub(base).normalize()
 const normal=V().crossVectors(fore,near.clone().sub(base)).normalize()
 if(normal.y<0)normal.negate()
 const x=V().crossVectors(normal,fore).normalize()
 const q=Q().setFromRotationMatrix(M.makeBasis(x,normal,fore))
 // The middle and index finger pads bridge the two rows of feet.
 const p=base.lerp(near,.497).addScaledVector(fore,.00183).addScaledVector(normal,.01062)
 q.multiply(Q().setFromAxisAngle(X,.273)).multiply(Q().setFromAxisAngle(V(0,0,1),.111))
 return {p,q,normal}
}
const halo=scaled(0xffcb45,3.8)
export class NightVisitor{
 constructor(set){
  Object.assign(this,make(set))
  this.source=V()
 }
 step(air,j,t,brightness){
  const v=j.firefly,hero=air.charms.cast?.hero,bug=this.root
  bug.visible=!!(hero&&v?.active&&brightness>.01)
  if(!bug.visible){this.depart=null;return}
  const age=v.age,out=v.away,side=v.yaw
  if(v.start!==this.id){this.id=v.start;this.depart=null}
  const rested=fingerPlane(hero)
  const near=v.near,settle=ramp(.689,1.136,age)
  const flutter=sin(age*6.37)
  const wild=V(-.958-.627*cos(age*3.47),1.416+.193*flutter,.569+.317*sin(age*4.44))
    .applyAxisAngle(UP,side).add(v.anchor)
  const free=Q().setFromAxisAngle(UP,side+1.339+flutter*.478)
  free.multiply(Q().setFromAxisAngle(X,.23+.267*sin(age*7.89)))
  const land=near*ramp(.37,.892,hero.unfurl)
  if(!this.depart){
   bug.position.copy(wild).lerp(rested.p,land)
   bug.position.addScaledVector(UP,.097*bell(land))
   bug.quaternion.copy(free).slerp(rested.q,ramp(.544,1.09,age))
   if(v.leave!=null){
    const flight=bug.position.clone().sub(v.anchor).setY(0).normalize()
    this.depart={p:bug.position.clone(),q:bug.quaternion.clone(),flight,normal:rested.normal}
   }
  }
  const release=ramp(0,1.86,out)
  if(this.depart){
   const swept=V(-.28*sin(release*TAU),.53+.233*sin(release*4.67),.008)
     .applyAxisAngle(UP,side).multiplyScalar(bell(release))
   const aim=v.anchor.clone().add(v.direction)
   aim.y+=.49
   bug.position.copy(this.depart.p).lerp(aim,release).add(swept)
   bug.position.y+=.576*ramp(0,.435,out)
   // Let the legs push clear of the pad before the upward snap of
   // a leap. Flare out past the fingers, then rejoin the column of light.
   const lift=(1.-Math.exp(-out*27.4))*ramp(.655,.177,out)
   const flare=(1.-Math.exp(-out*14.77))*ramp(.768,.205,out)
   bug.position.addScaledVector(this.depart.normal,lift*(v.startled?.183:.041))
   bug.position.addScaledVector(this.depart.flight,flare*(v.startled?.353:.046))
   if(v.startled)bug.position.addScaledVector(forward(side-PI*.5),.107*flare)
   free.setFromAxisAngle(UP,Math.atan2(v.direction.x,v.direction.z))
   bug.quaternion.copy(this.depart.q).slerp(free,ramp(.0,.38,out))
  }
  hero.fidelity?.attend(bug.position,ramp(.559,.995,age)*ramp(.523,.157,out))
  const visible=brightness*ramp(.211,.483,age)*ramp(1.972,1.551,out)
  const open=1.-settle*ramp(.148,0,out)
  const pulse=.574+.322*sin(age*5.79)+.161*sin(3.12*age+.572)
  this.power.value=visible*(.768+pulse+.339*land)
  const source=this.source.set(0,.0073,-.01143).applyQuaternion(bug.quaternion).add(bug.position)
  bug.scale.setScalar(ramp(.001,.117,visible))
  for(const {lid,wing,s} of this.wings){
   lid.rotation.set(open*.914,-s*open*.497,s*open*.551,'YXZ')
   wing.visible=open>.03
   wing.rotation.set(open*(.26+.78*sin(t*121.3)),s*(-1.34*open),s*.39*open,'YXZ')
  }
  air.specks.put(source,0,.097,.097,0,halo,visible*(.226+.313*pulse))
  air.charms.light(source,visible*(.123+.107*pulse+.078*land))
 }
}

