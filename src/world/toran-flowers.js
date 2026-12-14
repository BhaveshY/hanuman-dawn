import * as T from 'three'
import {V,Q,UP,PI,TAU,sin,cos,scaled,rand,color} from '../math.js'
import {Form} from '../form.js'

// A small marigold has darker curled inner petals and a skirt of
// reflexed outer petals. All the flowers on a strand share this mesh.
function bloom(){
 const f=new Form(),r=rand(903),distant=new Form()
 f.oval([0,-.071,0],[.862,.777,.854],(u,v)=>scaled(0xffebcc,.516+.243*sin(v*PI)),{rows:6,cols:10})
 // Preserve the shaded centre and every petal at distance. Only the
 // small internal folds of a petal fall below the size of one pixel.
 for(let j=0;j<6;j+=2)for(let i=0;i<10;i+=2){
  const k=j*11+i
  distant.quad(k,k+2,k+24,k+22)
 }
 for(const [count,h,d,az] of [[12,-.246,.899,0],[11,.19,.852,.39],[9,.453,.668,.143],[7,.714,.407,.71]]){
  for(let i=0;i<count;i++){
   const a=az+(i+r(-.06,.06))*TAU/count,s=r(.96,1.083),l=r(.927,1.22)
   const cant=r(-.129,.129)
   const b=f.count
   for(const col of [0,2])distant.quad(b+col,b+col+2,b+col+17,b+col+15)
   f.grid(4,3,(u,v)=>{
    const x=u*2.-1.,k=Math.pow(v,.64)
    const phase=a+(.646+.872*k)*x*PI/count+.13*v
    const radius=d*(.396+.654*k+.074*x*x)+cant*v
    const fold=.65+.22*sin(PI*u)+.13*cos(TAU*2.*u+1.04)
    const y=h-.46*(1.-v)+.134*l*fold+.105*sin(v*2.7)+.067*cos(9.*u+i)*k
    const p=V(s*radius*sin(phase),y*l,s*radius*cos(phase))
    return {p,c:scaled(0xfffbef,.534+.305*v+.274*fold*v),uv:[u,v],a:[.5+v*.5,0,0,0]}
   })
  }
 }
 const fine=f.geometry(),coarse=new T.BufferGeometry()
 for(const [key,a] of Object.entries(fine.attributes))coarse.setAttribute(key,a)
 coarse.setIndex(distant.f)
 return {fine,coarse}
}
function thread(set){
 return set.mat('garlands',{double:true,values:{flourish:0},vertexDeclarations:'uniform float flourish;',motion:`
  float a=vP.x*1.1+vP.z*.7;
  float air=sin(a+seconds*2.731)+.42*sin(4.713*seconds+a*.52);
  float near=1.-smoothstep(1.71,7.36,distance(hero,vP));
  vP+=vec3(.65,.12,.43)*(.009*breeze*air+flourish*near*.054*(1.+.21*air));
  vP+=vN*.0022*air*vA.x;
 `,surface:`
  float pollen=field(uv*16.+vLocal.y).y;
  float vein=.41+.59*sin(uv.x*43.2+uv.y);
  float fidelity=1.-smoothstep(2.56,6.6,d);
  base*=.941+.11*pollen+.067*fidelity*vein;
  velvet=.147;gloss=.038;wrap=.44;translucency=.34;ao=.77+.23*vA.x;
  glow=base*(.13+.176*night);
 `})
}
export function blossoms(set,anchor,points){
 const geometry=set.marigold??=bloom()
 const m=new T.InstancedMesh(geometry.fine,thread(set),points.length)
 m.position.copy(anchor)
 m.name='Garland'
 const matrix=new T.Matrix4(),r=new T.Quaternion(),k=V()
 for(const [i,{q,tone,size,dir}] of points.entries()){
  const spin=i*2.39996323
  const forward=V(.526*sin(spin),.423*cos(spin*.63),.586*cos(spin)).addScaledVector(dir,.65).normalize()
  r.setFromUnitVectors(UP,forward).multiply(Q().setFromAxisAngle(UP,spin))
  matrix.compose(q.clone().sub(anchor),r,k.setScalar(size))
  m.setMatrixAt(i,matrix);m.setColorAt(i,color(tone))
 }
 m.computeBoundingSphere()
 set.add(m,43)
 const zone=set.sectors.at(-1)
 zone.p=m.boundingSphere.center.clone().add(m.position)
 zone.r=m.boundingSphere.radius+.12
 zone.variant={...geometry,near:true,reach:10.4}
}

