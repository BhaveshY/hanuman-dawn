import * as T from 'three'
import {V,vec,UP,forward,rand,min,cos,sin,PI,TAU,mix,scaled} from '../math.js'
import {splitBark,sampleWidth} from './wood.js'
import {whorl,spray} from './leaf.js'
// Parallel to the landing, a second fork has broken and regrown on
// either side. From below, pick two contacts on the irregular underside
// of the very triangles that will be drawn. A flat radius approximation
// can leave one of the tiny claws hanging in the air.
function toes(f,start,branch,u,yaw,size){
 const hit=V(),a=V(),b=V(),c=V()
 const ray=new T.Ray(V(),UP)
 const base=branch.getPoint(u)
 function seat(s){
  const pos=base.clone().add(forward(yaw+Math.PI*.5,.023*s*size))
  ray.origin.copy(pos).addScaledVector(UP,-.65)
  let y=base.y
  for(let i=start;i<f.f.length;i+=3){
   a.fromArray(f.p,3*f.f[i]);b.fromArray(f.p,3*f.f[i+1]);c.fromArray(f.p,3*f.f[i+2])
   if(ray.intersectTriangle(a,b,c,false,hit))y=min(y,hit.y)
  }
  pos.y=y
  return pos
 }
 const L=seat(-1),R=seat(1)
 return {p:L.clone().lerp(R,.5),tilt:Math.atan2(R.y-L.y,.046*size)}
}
// Silhouette, pitch and light are different on the broken limb, the
// exposed little shelf fungi and the crown of the fern on the sunny side.
function epiphytes(set,bark,branch,radii,group,tones){
 const r=rand(7218+group*51)
 const leaves=set.form('figLeaves',branch.getPoint(.411),46,false)
 const caps=set.form('phosphor',branch.getPoint(.411),55,false)
 const twig=set.form('root',branch.getPoint(.411),45,true)
 function socket(u,angle){
  const pos=branch.getPoint(u),dir=branch.getTangent(u)
  const n=V().crossVectors(dir,UP).normalize()
  n.applyAxisAngle(dir,angle)
  const radius=sampleWidth(radii,u)
  return [pos.clone().addScaledVector(n,radius*.782),dir,n]
 }
 // Small primary fronds unroll along a single stalk with successively
 // smaller pairs of bowed leaflets. Vary their plane around the stem.
 function fringe(u,angle,len){
  const [base,d,n]=socket(u,angle)
  const stem=n.clone().addScaledVector(UP,.54).addScaledVector(d,r(-.48,.61)).normalize()
  const across=V().crossVectors(stem,UP).normalize().applyAxisAngle(stem,r(-.66,.47))
  const line=new T.CatmullRomCurve3([base,base.clone().addScaledVector(stem,len*.46).addScaledVector(UP,len*.077),base.clone().addScaledVector(stem,len*.92).addScaledVector(UP,-len*.33)])
  const c=r.pick(tones)
  twig.sweep(line,v=>mix(.0049,.0019,v),0xafd359,{sides:4,rows:8})
  for(let i=0;i<8;i++)for(const s of [-1,1]){
   const k=(i+.979+.12*s)/9.36
   const spread=line.getTangent(k).multiplyScalar(.28+.62*k).addScaledVector(across,s).normalize()
   const h=len*(.149+.085*sin(PI*k))*(1-.59*k)
   spray(leaves,line.getPoint(k),spread,h,.18*h,scaled(c,.72+.69*k),s*.26,r,.41,2,4)
  }
  spray(leaves,line.getPoint(.93),line.getTangent(.933),len*.173,len*.028,c,.22,r,.06,2,4)
 }
 function shelf(u,a,len,hue){
  const [base,,n]=socket(u,a)
  const flat=n.clone().setY(0).normalize(),perp=V().crossVectors(flat,UP),phase=r(0,TAU)
  for(const s of [1,-1])caps.grid(10,4,(u,v)=>{
   const angle=(u-.5)*PI*1.12
   const h=len*v*(1+.061*sin(angle*7+phase))
   const pos=base.clone().addScaledVector(flat,h*(.45+.86*cos(angle))).addScaledVector(perp,h*sin(angle))
   pos.y+=len*(s*.19*(1-v*v)+v*(.14+.09*cos(angle*4+phase)))
   return {p:pos,c:scaled(hue,s<0?.69:.94),uv:[u,v],a:[s<0?.66:.15,phase,.35*(1.-v),1]}
  },s===1)
 }
 const facing=group?0:PI
 const colony=group?.38:.241
 for(let k=0;k<8;k++)shelf(colony+k*.0096,facing+r(-.48,.35),r(.048,.18),group?0xca6125:0x60bba1)
 for(const u of (group?[.198,.309,.338,.352,.397,.91]:[.166,.216,.269,.282,.294,.335,.396,.88])){
  fringe(u,facing+r(-.76,.36),r(.269,.676))
 }
 // A new leader twists around the old wood and drops aerial rootlets,
 // on the back of the fork so it cannot meet the bats as they open.
 const steps=[]
 for(let i=0;i<=31;i++){
  const u=.19+.0178*i
  const d=branch.getTangent(u)
  const e=V().crossVectors(d,UP).normalize()
  const a=group?2.45+.47*sin(11*u):.14+.49*sin(11*u)
  steps.push(branch.getPoint(u).addScaledVector(e.applyAxisAngle(d,a),sampleWidth(radii,u)*.987))
 }
 const leader=new T.CatmullRomCurve3(steps)
 twig.sweep(leader,v=>.018+.005*sin(TAU*v),0xb08256,{rows:32,sides:6,tile:2})
 for(let i=0;i<6;i++){
  const u=.11+.048*i
  const p=leader.getPoint(u),len=r(.36,1.52)
  const end=p.clone().add(V(r(-.13,.13),-len,r(-.13,.13)))
  const mid=p.clone().lerp(end,.58).add(V(r(-.061,.061),0,r(-.046,.046)))
  twig.sweep([p,mid,end],v=>mix(.009,.001,v),0xbe8054,{rows:9,sides:4})
  if(i%2===0)whorl(leaves,p,forward(1.7),r,.21,tones,7,.13)
 }
}
export function sleepingWings(set){
 const r=rand(7326),roost=set.land.roost=[]
 const bark=set.form('bark',[351,35,-18],87,true)
 const leaves=set.form('newLeaf',[351,35,-18],45,false)
 const tones=[0x639450,0x68a474,0x3c895f,0x4ea583,0xa9a949]
 function limb(path,radii,slots,group){
  const before=bark.f.length
  const branch=splitBark(bark,path.map(vec),radii,0xe9c69e,{rough:true,amp:.074,moss:.83,shade:.22,rows:43,seed:r(),sides:12})
  for(const [i,t] of slots.entries()){
   const size=r(1.21,1.59)
   const yaw=(group?.941:2.92)+r(-.036,.046)-i*(group?.101:.166)
   const {p,tilt}=toes(bark,before,branch,t,yaw,size)
   roost.push({p,size,yaw,roll:tilt,group,i,wait:r(.016,.039)+.136*(slots.length-i-1),rate:r(1.234,1.47),span:r(4.14,5.91),rise:r(.82,1.64),bank:r(.39,1.12),phase:r(0,6.28)})
  }
  // Swept air corridors measured against the crossing banyan and the
  // next tier of the climb (tools/bat-air.mjs). Descend under the
  // first limb, then split to go over or behind the far one.
  if(group){
   const lane=[[-.6,0],[0,0],[.16,0],[.16,0],[0,-.17],[0,.33],[.16,.46]]
   for(const q of roost.filter(q=>q.group)){
    q.bank+=lane[q.i][0]
    q.rise+=lane[q.i][1]
   }
  }
  epiphytes(set,bark,branch,radii,group,tones)
  for(const u of [.31,.739,.88,.945,.98]){
   const at=branch.getPoint(u),dir=branch.getTangent(u)
   dir.y+=1.38
   const end=at.clone().addScaledVector(dir,r(.18,.37))
   const mid=at.clone().lerp(end,.6)
   mid.x+=r(-.13,.13)
   splitBark(bark,[at,mid,end],[.038,.017,.004],0xe8c5a6,{sides:6,rows:5,seed:r()})
   whorl(leaves,end,dir,r,r(.29,.57),tones,r.int(6,13),.18)
   if(u>.84)whorl(leaves,mid,dir,r,.49,tones,7,.096)
  }
 }
 limb([[349.28,33.62,-15.73],[348.22,34.03,-16.37],[348.07,35.21,-17.27],[349.01,35.63,-18.31],[349.96,35.49,-19.33],[350.52,35.87,-20.77],[351.24,36.36,-21.38]],
  [.32,.25,.164,.114,.081,.043,.005],[.427,.492,.563,.645,.72,.789],0)
 limb([[351.05,33.82,-18.31],[352.77,33.66,-18.94],[353.85,34.34,-18.27],[354.11,35.28,-17.95],[354.34,35.67,-16.46],[354.24,35.91,-14.34],[355.07,36.05,-13.11]],
  [.31,.248,.18,.123,.094,.051,.003],[.553,.607,.659,.708,.769,.818,.882],1)
}

