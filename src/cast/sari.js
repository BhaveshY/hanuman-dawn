import {Box3,DynamicDrawUsage} from 'three'
import {V,M,sin,cos,abs,TAU,PI,pow,ramp,bell,mix,spline,tint,scaled} from '../math.js'
import {Form,updateNormals} from '../form.js'
import {casts,CAST} from '../film/light.js'

// Long silk does not follow a bent shin. These cross-sections span both
// knees, then fall under gravity to a hem which gathers on the floor.
// Measured against five intermediate skeletal poses, in model millimetres.
// Each row has height fraction, half-width, back and front extent.
const poses=[
 [[0,251,-149,203],[.20,245,-143,180],[.46,219,-112,169],[.68,222,-112,175],[.81,223,-139,172],[.91,193,-109,173],[1,156,-84,155]],
 [[0,253,-169,249],[.17,248,-145,277],[.38,240,-119,343],[.51,233,-122,339],[.73,224,-149,257],[.88,205,-145,179],[1,157,-112,139]],
 [[0,249,-218,269],[.21,242,-194,328],[.43,242,-166,379],[.57,232,-154,344],[.74,227,-173,266],[.87,209,-161,159],[1,159,-127,122]],
 [[0,270,-323,300],[.15,257,-292,330],[.33,249,-260,337],[.49,233,-209,301],[.72,222,-187,226],[.87,207,-180,134],[1,162,-151,106]],
 [[0,302,-396,343],[.093,279,-359,328],[.21,254,-316,305],[.4,238,-243,267],[.58,227,-217,209],[.78,211,-210,115],[1,162,-171,87]]
]
const silk=`
  float a=uv.x*6.2831853;
  float v=uv.y;
  float grainy=noise2(uv*vec2(276.,149.));
  float width=max(.001,fwidth(v));
  float warp=(1.-smoothstep(.006,.025,width));
  float stripe=1.-smoothstep(.003,.004+width,abs(v-.116));
  float braid=1.-smoothstep(.005,.007+width,abs(v-.032));
  float knot=abs(fract(uv.x*43.)-.5)+9.8*abs(v-.074);
  float brocade=1.-smoothstep(.042,.073+width*9.,abs(knot-.31));
  float seam=1.-smoothstep(.003,.0045+width,abs(v-.934-.009*sin(a)));
  seam+=.69*(1.-smoothstep(.0012,.0027+width,abs(v-.954-.006*sin(a))));
  float band=1.-smoothstep(.094,.128,v);
  float top=smoothstep(.86,.95,v-.025*sin(a));
  float g=max(stripe+.73*braid+seam,.71*brocade*warp);
  vec2 scattered=vec2(uv.x*30.+.5*floor(v*16.),v*16.);
  vec2 bead=abs(fract(scattered)-.5);
  float seed=(1.-smoothstep(.05,.12,bead.x+bead.y))*(1.-smoothstep(.026,.046,width));
  g=min(1.,g+seed*.5*(1.-band));
  base=fabric(base,uv*vec2(2.,2.));
  base=mix(base,vec3(.185,.008,.025),.72*band+.66*top);
  base=mix(base,vec3(.86,.415,.081)*(.87+grainy*.26),g);
  actor=1.;gloss=.072+g*.19;shine=52.;castBias=.2;
  velvet=.36;metal=g*.51;translucency=.08;
`
const form=x=>Math.sign(x)*pow(abs(x),.719)
// The last rows follow each stitch's actual blend of body joints. A
// rolled edge turns back towards the skin so a view from above the waist
// has fabric across the opening even in a deep forward bend.
function waistband(root,cols){
 const m=root.getObjectByName('anjana body'),tuck=m.userData.tuck
 const {bones,boneInverses}=m.skeleton
 if(!tuck||tuck.length!==5*(cols+1))throw Error('Re-fit Anjana’s waist with tools/loom.mjs')
 const joints=new Map(),one=V(1,1,1),v=V(),tmp=V()
 function pose(i){
  if(joints.has(i))return joints.get(i)
  const b=bones[i],par=b.parent.isBone?pose(bones.indexOf(b.parent)):null
  const p={b,par,frame:M(),net:M(),inverse:boneInverses[i]}
  joints.set(i,p)
  return p
 }
 const stitches=tuck.map(row=>{
  const weights=[]
  let total=0
  for(let i=3;i<row.length;i+=2){
   const w=row[i+1]
   weights.push({net:pose(row[i]).net,w});total+=w
  }
  for(const a of weights)a.w/=total
  return {at:V(...row.slice(0,3)).multiplyScalar(.0001),weights}
 })
 return {
  update(){
   for(const {b,par,frame,net,inverse} of joints.values()){
    frame.compose(b.position,b.quaternion,one)
    if(par)frame.premultiply(par.frame)
    net.multiplyMatrices(frame,inverse)
   }
  },
  point(i){
   const {at,weights}=stitches[i]
   v.setScalar(0)
   for(const r of weights)v.addScaledVector(tmp.copy(at).applyMatrix4(r.net),r.w)
   return v
  }
 }
}
export function sari(root,light){
 const f=new Form()
 const profiles=poses.map(data=>[1,2,3].map(k=>data.map(t=>[t[0],t[k]*.001])))
 const n=104,m=28,targets=poses.map(()=>new Float32Array((n+1)*(m+1)*3))
 const band=waistband(root,n)
 const line=[]
 const heights=[.887,.765,.643,.521,.399]
 for(const k of profiles.keys()){
  line.push(Array.from({length:m+1},(_,j)=>profiles[k].map(curve=>spline(curve,j/m))))
 }
 const loose=[]
 f.grid(n,m,(u,v,i,j)=>{
  const t=(u-.5)*TAU
  const x=form(sin(t)),z=form(cos(t)),front=ramp(.1,.8,z)
  const fan=ramp(.39,.04,abs(t))
  const ribs=sin(t*16.+sin(v*3.+t))*.56+sin(t*9.-v*2.)*.32+cos(t*6.+7*v)*.27
  const gather=sin(t*38.+v*1.3)*fan
  const crease=(.0094*ribs+.010*gather)*(1.-.52*v)
  const edge=(.005+.005*cos(t*4.))*(1.-v)**4
  const folds=bell(v)*(.014*sin(PI*v*4-2*x)+.016*ribs)
  const tone=scaled(tint(0x22624e,0x235444,.5+.49*cos(t*2.)),.93+ribs*.085+gather*.142)
  const p=V()
  for(let k=0;k<poses.length;k++){
   const [w,b,a]=line[k][j]
   // A diagonal fan passes over the bent knees. Bias the deeper fold
   // towards the knee bearing her weight, and carry the looseness down
   // with it as the fabric drops from standing to kneeling.
   const contact=.562-.354*k*.25
   const over=Math.exp(-(((v-contact)/.196)**2+((abs(t)-.701)/.473)**2))
   const release=(.0189+.0044*ramp(2,4,k)+.0035*sin(t*16.))*over
   const hem=mix(.064+edge,.006+edge,ramp(0,4,k))
   const y=mix(hem,heights[k]+.165,v)
   p.set(x*(w+crease+release),y+folds+.027*front*x*ramp(.69,1,v),mix(b,a,.5+.5*z)+z*(crease+release)+fan*front*(.009+.013*v))
   p.toArray(targets[k],3*f.count)
  }
  loose.push((1-v)**3*(.5+.5*front))
  return {p:p.fromArray(targets[0],3*f.count),c:tone}
 },false,true)
 const mesh=casts(f.mesh(light.mat('Kanchipuram silk',{character:'silk',surface:silk,double:true}),root),CAST)
 mesh.name='sari'
 const g=mesh.geometry,attr=g.attributes.position,bounds=new Box3()
 g.computeBoundingSphere()
 attr.setUsage(DynamicDrawUsage)
 g.attributes.normal.setUsage(DynamicDrawUsage)
 const n0=V(),n1=V()
 return (sit,b,t)=>{
  const hip=b.hips.here,spine=b.spine.net
  const u=Math.min(3.99999,sit*4),k=u|0,s=u-k
  const a=targets[k],d=targets[k+1]
  const height=hip.y-mix(heights[k],heights[k+1],s)
  const top=b.spine.here
  const wind=.0038*sin(t*1.74)*(1-sit)
  mesh.position.x=hip.x
  band.update()
  bounds.makeEmpty()
  for(let j=0,i=0;j<=m;j++){
   const v=j/m,gather=ramp(.74,1,v),fall=ramp(.02,.85,v)
   for(let c=0;c<=n;c++,i++){
    const q=i*3
    const x=mix(a[q],d[q],s),y=mix(a[q+1],d[q+1],s)+height*fall,z=mix(a[q+2],d[q+2],s)
    n0.set(x+wind*loose[i],y,z+wind*loose[i])
    if(gather>0){
     n1.set(x,y-top.y,z-top.z).applyQuaternion(spine)
     n1.y+=top.y;n1.z+=top.z
     n0.lerp(n1,gather)
    }
    if(j>=m-4){
     const top=band.point(i-(m-4)*(n+1))
     top.x-=hip.x
     n0.lerp(top,j===m-4?.39:j===m-3?.82:1)
    }
    attr.setXYZ(i,n0.x,n0.y,n0.z)
    bounds.expandByPoint(n0)
   }
  }
  bounds.expandByScalar(.001).getBoundingSphere(g.boundingSphere)
  attr.needsUpdate=true
  updateNormals(g)
  const nn=g.attributes.normal
  for(let j=0;j<=m;j++){
   const i=j*(n+1)
   n0.fromBufferAttribute(nn,i).add(n1.fromBufferAttribute(nn,i+n)).normalize()
   nn.setXYZ(i,n0.x,n0.y,n0.z);nn.setXYZ(i+n,n0.x,n0.y,n0.z)
  }
 }
}
