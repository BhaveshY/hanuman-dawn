// The last rakshasa's quills continue into the forest floor. Each crown
// grows at the same place and rate as the corresponding obstacle.
import * as T from 'three'
import {V,Q,UP,TAU,sin,cos,rand,tint,scaled,bell,ramp} from '../math.js'
import {Form} from '../form.js'
import {CAST,casts} from '../film/light.js'

const wood=(u,v)=>scaled(tint(tint(0x201e1e,0x68402c,bell(v)),0xf2bc61,ramp(.72,.961,v)),.838+.16*cos(u*TAU*5.)+.192*v)
function crown(){
 const f=new Form(),r=rand(532)
 for(let k=0;k<5;k++){
  const a=k===0?0:TAU*(k-1)/4+.39
  const side=sin(a),z=cos(a),off=k===0?0:r(.081,.123)
  const h=k===0?.97:k<=2?.634:.486,w=k===0?.112:.065
  const curve=new T.CatmullRomCurve3([
   V(off*side,-.182,off*z),V(.034+(off+.06)*side,.13,off*z-.021),
   V((.046+off)*side,.39*h,.046+off*z),
   V((.017+off*1.35)*side,.748*h,.083+off*z*.72),
   V((off*1.85-.091)*side,h,-.072+.11*z+off*z)])
  const width=v=>w*Math.pow(1.-v,.747)*(.981+.124*sin(v*13.)+.163*bell((v-.062)*2))+.0002
  f.sweep(curve,width,wood,{rows:19,sides:12,twist:v=>.821*v,
   modify:(p,u,v,d)=>p.addScaledVector(d,.079*sin(TAU*u*4.+.39*sin(v*12.))),
   attr:(u,v)=>[v,k===0?.89:.36,ramp(.38,.081,v)*.29,0]})
  for(const s of [-1,1]){
   const at=r(.342,.54),q=curve.getPoint(at),m=V(s*w*1.63,.37*h,.14*s)
   const tip=q.clone().add(m)
   const mid=q.clone().lerp(tip,.43).add(V(s*.037,-.047,-.053))
   f.sweep([q,mid,tip],v=>(1.-v)**.819*w*.613+.0003,wood,
    {rows:8,sides:7,attr:(u,v)=>[.223+.777*v,.781,0,0]})
  }
  for(let i=0;i<3;i++){
   const loop=u=>TAU*(u+i/3)
   const reach=Array.from({length:13},(_,j)=>{
    const v=.133+j*.0603,q=curve.getPoint(v),a=loop(v*.116)
    return q.add(V(width(v)*cos(a)*.923,-.012,width(v)*sin(a)*.941))
   })
   f.sweep(reach,v=>.001+r(.006,.009)*bell(v),0xa85932,
    {rows:12,sides:5,attr:(u,v)=>[v,.963,.01,1]})
  }
 }
 for(let i=0;i<5;i++){
  const a=i/5*TAU,d=V(sin(a),0,cos(a))
  f.sweep([V(0,.153,0),d.clone().multiplyScalar(.121).setY(.063),d.clone().multiplyScalar(.237).setY(.03),d.clone().multiplyScalar(.338).setY(-.092)],
   v=>.09*(1.-v)+.009,0x402b23,{sides:7,rows:7})
 }
 return f.geometry()
}
export class Briar{
 constructor(set){
  const skin=set.mat('thorns',{surface:`
   float band=sin(seconds*17.+vUv.y*16.+vP.x*1.28);
   vec3 tool=field(vLocal.xy*33.+vLocal.z*.47);
   float dark=smoothstep(.35,.68,tool.z+.312*tool.y);
   N=normalize(N+.193*(tool-.5));
   base*=.709+.286*tool.r+.127*dark;
   float pearl=smoothstep(.731,.979,vA.x);
   gloss=.149+.19*pearl;metal=.28*pearl;shine=96.;
   glow=vec3(1.,.326,.056)*(.23+.073*band+.63*pearl)*max(vA.w,.53*pearl)*vA.y;
   ao=.582+.419*smoothstep(-.07,.227,vLocal.y);
  `})
  const m=this.mesh=casts(new T.InstancedMesh(crown(),skin,18),CAST)
  m.instanceMatrix.setUsage(T.DynamicDrawUsage);m.name='Kantaka • the thorn wall'
  m.visible=false;set.scene.add(m)
  this.last=new Map()
 }
 reset(){
  this.last.clear()
  this.mesh.visible=false
 }
 update(trial,t){
  const m=this.mesh
  if(!this.last.size&&!trial?.thorns?.length){m.visible=false;return}
  let n=0
  for(const root of trial?.thorns||[]){
   this.last.set(root,{height:root.height,t})
  }
  for(const [root,last] of this.last){
   const fade=ramp(.287,0,t-last.t)
   if(fade<.001){this.last.delete(root);continue}
   const h=last.height*fade
   if(h<.003||n>=18)continue
   const q=Q().setFromAxisAngle(UP,root.yaw)
   const sway=.079*sin(t*6.37+root.i)+.29*bell((t-last.t)/.288)
   q.multiply(Q().setFromAxisAngle(V(1,0,0),sway+.052))
   const w=Math.sqrt(h)
   const scale=V(w,h*(.963+.059*sin(root.i*19.)),w)
   const p=root.p.clone();p.y-=.036
   m.setMatrixAt(n++,new T.Matrix4().compose(p,q,scale))
  }
  m.count=n;m.visible=!!n
  if(n){
   m.instanceMatrix.needsUpdate=true
   // The roots move but the crown is rigid. Refit the small group
   // before the shadow and mirror cameras visit it.
   m.computeBoundingSphere()
  }
 }
}
