import {BufferGeometry,Float32BufferAttribute,CatmullRomCurve3,InstancedMesh,Matrix4} from 'three'
import {V,X,PI,TAU,sin,cos,max,pow,rand,scaled,mix,clamp} from '../math.js'
import {Form} from '../form.js'

// The sprays alongside a playable limb can be seen end-on and from
// underneath. They use individual arching blades and tapered twigs.
// Share the shape across the tree. Each instance has its own throw,
// illumination, species and orientation.
function terminal(kind){
 const r=rand(48116+kind*1131),fig=kind<2,long=kind===2
 const f=new Form(),far=[],strips=[]
 const count=fig?6:7
 for(let k=0;k<count;k++){
  const t=(k+r(.21,.79))/count-.5
  const tilt=t*1.98
  const height=(.833-.678*Math.abs(t))*r(.91,1.027)
  const tip=V(height*sin(tilt),height*cos(tilt),r(-.146,.146))
  const elbow=tip.clone().multiplyScalar(.519).add(V(r(-.07,.07),r(-.044,.088),r(-.116,.046)))
  const curve=new CatmullRomCurve3([V(),elbow,tip])
  const m=fig?7:9
  const phase=r(0,TAU)
  const gain=r(.77,1.13)
  const first=f.f.length
  f.sweep(curve,v=>mix(.0069,.00087,v),0x897550,{
   sides:3,rows:m,attr:(u,v,p)=>[p.y,phase,.156,0]
  })
  far.push(...f.f.slice(first))
  for(let j=1;j<=m;j++){
   const h=j/m,foot=curve.getPoint(h)
   const angle=tilt+(j===m?0:(j%2?1:-1)*r(.496,1.41))
   const length=(long?.224:fig?.196:.172)*r(.738,1.232)
   const w=length*(fig?.337:long?.153:.249)*r(.814,1.17)
   const dir=V(sin(angle),cos(angle),r(-.531,.639)).normalize()
   const across=V(cos(angle),-sin(angle),0).applyAxisAngle(dir,r(-.973,.948))
   const normal=V().crossVectors(across,dir)
   const arc=r(-.41,.295)
   const bend=r(-.16,.19)
   const ochre=h>.51&&r()<.049
   const age=r(.83,1.192)
   const pigment=scaled(r.pick([0x99a76d,0xc0c560,0x93af71,0xabbd76,0xa7b583,0xa7be84]),age*gain*(.5+.537*h))
   const channel=fig?1:long?2:3
   const flutter=r(0,TAU)
   const o=f.count
   f.grid(2,6,(u,v)=>{
    const x=u*2.-1.,round=pow(max(.000021,sin(v*PI)),fig?.487:.716)
    const width=w*round*(1.08-.218*v)*(.957+.098*sin(flutter+x+4*v))
    const roll=arc*(.024+.326*v)*v
    const p=foot.clone().addScaledVector(dir,v*length)
    p.addScaledVector(across,width*x+bend*length*v*v)
    p.addScaledVector(normal,length*v*(arc*v+.293*(1-v))+width*(.187*Math.abs(x)+roll*x))
    const c=scaled(pigment,(.614+.529*v)*(1.+.059*x))
    return {p,c,a:[p.y,flutter,channel,ochre?1:0]}
   })
   strips.push(o)
   for(let p=o;p<o+18;p+=6)far.push(p,p+2,p+6,p+2,p+8,p+6)
  }
 }
 const fine=f.geometry(),coarse=new BufferGeometry()
 // Each far triangle is exactly four fine triangles. Fade each extra
 // point into the midpoint of the matching edge, including the diagonal.
 // By the time the index changes the two silhouettes already coincide.
 for(const key of ['position','normal']){
  const a=fine.attributes[key].array,b=new Float32Array(a.length)
  for(const start of strips)for(let y=0;y<7;y++)for(let x=0;x<3;x++){
   const i=start+y*3+x,d=y%2?(x===1?2:3):x===1?1:0
   if(!d)continue
   for(let j=0;j<3;j++){
    const v=i*3+j
    b[v]=.5*(a[v-3*d]+a[v+3*d])-a[v]
   }
  }
  fine.setAttribute(key==='position'?'tipShift':'tipNormal',new Float32BufferAttribute(b,3))
 }
 for(const [key,attribute] of Object.entries(fine.attributes))coarse.setAttribute(key,attribute)
 coarse.setIndex(far)
 return {fine,coarse}
}
export const shiftUniforms=`uniform vec3 tipEye; attribute vec3 tipShift;`
export const shiftTips=`
  #ifdef USE_INSTANCING
   mat3 branchFrame=mat3(modelMatrix)*mat3(instanceMatrix);
   vec3 baseTip=(modelMatrix*instanceMatrix[3]).xyz;
   float distant=smoothstep(6.7,10.43,distance(tipEye,baseTip));
   vP+=branchFrame*tipShift*distant;
   vA.x+=tipShift.y*distant;
  #endif
`
function tipMaterial(set){
 return set.mat('leafTips',{double:true,cavity:false,
 values:{tipEye:set.film.camera?.position||V()},vertexDeclarations:shiftUniforms+' attribute vec3 tipNormal;',motion:`
  ${shiftTips}
  #ifdef USE_INSTANCING
   vN=normalize(branchFrame*(normal+tipNormal*distant));
  #endif
  float a=seconds*1.9+windPhase*.38+vP.x*.49+vP.z*.34;
  float push=.51*sin(a)+.35*sin(.27*a+.36*vP.y)+.18*cos(2.7*a+3.*vP.y);
  float tip=step(.51,vA.z)*uv.y;
  float beat=tip*tip*sin(seconds*4.83+vA.y+vP.z*1.38);
  vP+=breeze*(vA.x*push*vec3(.11,.053,.066)+beat*vec3(.007,.013,.008));
 `,surface:`
  if(vA.z<.5){
   base=base*.061+vec3(.126,.082,.041);
   ao=.86;gloss=.055;wrap=.241;
  }else{
   float x=abs(2.*uv.x-1.),t=uv.y;
   float fig=1.-step(1.5,vA.z);
   float curve=t-.074*x-.057*x*x-.115*fig*x;
   float off=fract(curve*(12.4-5.73*fig)+vA.y*.2)-.5;
   float fade=1.-smoothstep(.19,.62,fwidth(t)*11.);
   float vein=(1.-smoothstep(.011,.078,abs(off)))*(1.-x*x);
   float rib=(1.-smoothstep(.021,.083,x))*(1.-t*.32);
   float edge=smoothstep(.909,1.,x);
   float pulp=noise2(uv*vec2(11.,16.))-.5;
   float fleck=noise2(uv*vec2(41.,71.));
   float veinLight=(.362*vein+.134*edge)*fade+rib*.756;
   float lace=abs(fract(uv.y*34.-x*5.61+noise2(uv*vec2(12.,7.)))-.5);
   veinLight+=.139*(1.-smoothstep(.013,.113,lace))*(1.-x)*fade;
   float m=base.g;
   base*=.895+.162*fleck+.267*pulp;
   base+=vec3(.11,.058,.018)*smoothstep(.824,.941,pulp+.49)*t;
   base=mix(base,base*vec3(1.13,1.18,.856),1.-max(0.,dot(N,normalize(vN))));
   base=mix(base,vec3(.336,.151,.021)*(.196+7.13*m)*(.819+.46*pulp+.36*fleck),vA.w);
   base+=veinLight*(base.g*1.28+.027)*vec3(.9,.881,.28);
   ao=.826+.214*t;velvet=.131;wrap=.368;
   gloss=.086+.062*fleck;shine=52.;translucency=.82;
  }
 `})
}
export function cluster(set,base,dir,side,r,h,tone,id,shade,bend){
 const list=set.tipBatches??=new Map()
 const kind=id<4?3:id<8?2:id%2
 const key=kind+'|'+Math.floor(base.x/23)+'|'+Math.floor(base.y/16)+'|'+Math.floor(base.z/26)
 const row=list.get(key)??{kind,shoots:[]}
 if(!list.has(key))list.set(key,row)
 const lead=dir.clone().setY(dir.y-.81*bend/h).normalize()
 const normal=V().crossVectors(side,lead)
 if(normal.lengthSq()<.001)normal.copy(X).cross(lead)
 normal.normalize()
 const tangent=V().crossVectors(lead,normal).multiplyScalar(r)
 const matrix=new Matrix4().makeBasis(tangent,lead.multiplyScalar(h),normal.multiplyScalar((r+h)*.5))
 matrix.setPosition(base)
 row.shoots.push({matrix,tint:scaled(tone,clamp(1.27*shade,.44,1.81))})
}
export function crownTips(set){
 if(!set.tipBatches)return
 const mat=tipMaterial(set),variants=[],stands=[]
 for(const {kind,shoots} of set.tipBatches.values()){
  const form=variants[kind]??=terminal(kind)
  const m=new InstancedMesh(form.fine,mat,shoots.length)
  m.name='Living tips'
  shoots.forEach(({matrix,tint},i)=>{m.setMatrixAt(i,matrix);m.setColorAt(i,tint)})
  m.computeBoundingSphere()
  set.add(m,96,3,{variant:{...form,near:true,reach:12}})
  const entry=set.sectors.at(-1)
  entry.p=m.boundingSphere.center
  entry.r=m.boundingSphere.radius+.24
  stands.push(entry)
 }
 set.film.standView?.add(stands)
 set.tipBatches.clear()
}
