import {V,UP,PI,TAU,sin,cos,min,max,abs,rand,mix,clamp,scaled} from '../math.js'

// Intersect the actual bough with a plane running through the winding.
// Pulling a thread tight bridges furrows and bends at the raised ribs,
// including the secondary woody ribs that cross the main sweep.
function section(f,start,p,t,u,v,extent){
 const all=[],half=f.f.length
 const d0=p.dot(t),h=p.dot(u),k=p.dot(v)
 const end=V(),a=V(),b=V()
 for(let j=start;j<half;j+=3){
  a.fromArray(f.p,3*f.f[j+2])
  let dz=a.dot(t)-d0
  for(let i=0;i<3;i++){
   b.fromArray(f.p,3*f.f[j+i])
   const dy=b.dot(t)-d0
   if((dy<0)!==(dz<0)){
    end.lerpVectors(a,b,dz/(dz-dy))
    const x=end.dot(u)-h,y=end.dot(v)-k
    if(x*x+y*y<extent*extent*2.83)all.push({x,y})
   }
   dz=dy;a.copy(b)
  }
 }
 const turn=(a,b,c)=>(b.x-a.x)*(c.y-a.y)-(b.y-a.y)*(c.x-a.x)
 function halfHull(nodes){
  const hull=[]
  for(const p of nodes){
   while(hull.length>1&&turn(hull.at(-2),hull.at(-1),p)<1e-7)hull.pop()
   hull.push(p)
  }
  hull.pop()
  return hull
 }
 all.sort((a,b)=>a.x-b.x||a.y-b.y)
 const hull=halfHull(all).concat(halfHull(all.reverse()))
 if(hull.length<3)throw new Error('Empty winding section')
 const planes=hull.map((a,i)=>{
  const b=hull[(i+1)%hull.length],x=b.y-a.y,y=a.x-b.x
  const d=x*a.x+y*a.y
  return {x:x/d,y:y/d}
 })
 return {hull,distance:a=>{
  const x=cos(a),y=sin(a)
  let n=0
  for(const b of planes)n=max(n,x*b.x+y*b.y)
  return 1/n
 }}
}
export function windThread(f,wood,start,curve,rad,id){
 const r=rand(64548+id*71593)
 const t=curve.getTangent(1),v=V().crossVectors(t,UP).normalize(),u=V().crossVectors(v,t).normalize()
 const end=curve.getPoint(1).addScaledVector(t,-min(.31,rad*r(.11,.34)))
 const sections=[-.096,0,.096].map(d=>section(wood,start,end.clone().addScaledVector(t,d),t,u,v,rad))
 const angles=[0,TAU]
 for(const {hull} of sections)for(const {x,y} of hull){
  const theta=Math.atan2(y,x)
  angles.push(theta<0?theta+TAU:theta)
 }
 for(let i=1;i<32;i++)angles.push(i*TAU/32)
 angles.sort((a,b)=>a-b)
 const knots=angles.filter((a,i)=>!i||a-angles[i-1]>.005)
 if(TAU-knots.at(-1)<.008)knots.pop()
 knots.push(TAU)
 const wave=r(0,TAU),skew=r(.011,.029)
 const size=r(.015,.021),qty=r()<.467?4:3
 const palette=r.pick([[0xd44318,0xed9e29,0xffd25c,0xbd3719],[0xf0af45,0xc5331b,0xe8891a,0xffbd3c],[0xffc749,0xcf3a14,0xbf3416,0xffbb29]])
 function tie(a,turn,x=.5){
  const twist=sin(a+wave)*skew+.013*sin(2*a-wave)+.005*cos(6*a+turn*.42)
  return twist+(turn-(qty-1)*.5+(x-.5)*1.13)*size
 }
 function reach(a,d,extra){
  const index=d<=0?0:1,ratio=clamp(1+d/.096-index)
  const width=mix(sections[index].distance(a),sections[index+1].distance(a),ratio)+extra
  return end.clone().addScaledVector(t,d).addScaledVector(u,width*cos(a)).addScaledVector(v,width*sin(a))
 }
 const wraps=Math.round(rad*TAU*1.17)
 for(let i=0;i<qty;i++){
  f.grid(knots.length-1,5,(_x,y,j)=>{
   const a=knots[j],depth=sin(PI*y)
   const d=tie(a,i,y),reachY=.0036+size*.384*depth+.0009*sin(a*13+i)
   const p=reach(a,d,reachY)
   const shade=(.583+.43*depth)*(.913+.106*cos(a*8+wave+i*.14))*(.921+.079*cos(a))
   return {p,c:scaled(palette[i],shade),uv:[a*wraps/TAU,y],a:[0,0,0,1]}
  },false,true)
 }
 const side=r.sign()*([20,28].includes(id)?-1:1),a=side*r(1.33,1.695),d=tie(a,(qty-1)*.5)
 const anchor=reach(a,d,.019),out=u.clone().multiplyScalar(cos(a)).addScaledVector(v,sin(a))
 const facing=Math.atan2(out.x,out.z)
 const lift=u.clone().multiplyScalar(abs(sin(a))).addScaledVector(v,-side*cos(a))
 const at=(x,y,z)=>{
  const p=anchor.clone().addScaledVector(t,x).addScaledVector(lift,y).addScaledVector(out,z)
  if(y<-.048)return p
  const support=reach(a-side*y/rad,x+d,.0155)
  const gap=support.sub(p).dot(out)
  return gap>0?p.addScaledVector(out,gap):p
 }
 const knot=(line,tone,w,closed=false)=>f.sweep(line,v=>w*(1.-.093*cos(6.283*v)),
  (s,v)=>scaled(tone,.847+.193*sin(s*TAU+v*34)),{rows:line.length*2,sides:7,closed})
 // Two turns through the bight. The loop hides both starts, then the
 // strands flatten, twist and fray independently under their own weight.
 knot([at(-.048,.033,-.019),at(-.024,.016,.004),at(.021,-.006,.013),at(.043,-.021,-.017)],palette[0],.013)
 knot([at(-.023,-.01,-.015),at(-.019,-.011,.023),at(.014,.019,.016),at(.014,.012,-.015)],0xea6818,.011,true)
 knot([at(.012,-.003,.009),at(.066,.008,.036),at(.085,-.037,.048),at(.049,-.04,.032),at(-.014,.016,.01)],palette[2],.009)
 for(const dir of [-1,1]){
  const len=r(.153,.343),phase=r(0,TAU),colour=palette[dir===1?2:0]
  const shoulder=reach(a+side*.35,d,0).sub(anchor).dot(out)
  const flare=max(.04,shoulder+.056)
  function thread(x,v){
   const b=v*3.49+phase,dx=.0094*x
   const c=sin(.71*PI*v)
   return at(.007*dir+dir*len*(.151*v+.139*c)+cos(b)*dx,
    -.001-len*v,.011+flare*c+sin(b)*dx+.011*sin(v*8.6))
  }
  f.grid(4,11,(x,v)=>({p:thread(x*2-1,v),c:scaled(colour,.787+.262*sin(PI*x)),
   uv:[x,v*3],a:[v,phase,facing,1]}))
  const tip=thread(0,.969)
  f.oval(tip,[.013,.014,.013],0xe9a42c,{cols:8,rows:6,attr:()=>[.969,phase,facing,0]})
  for(let j=-2;j<=2;j++){
   const h=r(.023,.061),off=r(.006,.013)*j
   f.grid(1,4,(_x,v)=>{
    const p=tip.clone().addScaledVector(lift,-v*h).addScaledVector(out,v*.008)
    p.addScaledVector(t,mix(.003*j,off,v)+(_x-.5)*(.0057-.0044*v))
    return {p,c:j%2?colour:0xf9ae2f,a:[.969+.18*v,phase,facing,0]}
   })
  }
 }
}
