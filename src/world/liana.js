import {V,UP,PI,TAU,sin,cos,rand,scaled} from '../math.js'
import {Form} from '../form.js'
import {band} from './set.js'
import {casts,CAST} from '../film/light.js'

// Keep the strand that bears the child's weight visible. Camera cutaway
// applies to bushes, trunks and foreground rocks outside the interaction.
export function makeLiana(set,o,group){
 const L=o.cord,rope=new Form(),tie=new Form(),r=rand(371+o.id*67)
 const mat=set.mat('vineLead',{double:true,surface:`
  vec2 tex=vec2(uv.x+uv.y*.121+.018*sin(uv.y*17.),uv.y);
  float thread=noise2(tex*vec2(65.,24.))*.39+.21*noise2(tex*vec2(19.,7.));
  float t=tex.x*106.81+1.93*thread;
  float wave=sin(t);
  float crossLight=1.-smoothstep(.006,.048,length(fwidth(tex)));
  float coarse=noise2(uv*vec2(6.7,13.4));
  base*=.554+thread+.21*coarse+.192*wave*crossLight;
  base*=mix(vec3(1.),vec3(1.37,1.08,.697),smoothstep(.57,.86,coarse));
  N=perturb(N,p,uv,normalize(vec3(cos(t)*.23*crossLight,.073*(thread-.33),1.)));
  velvet=.143;gloss=.062;shine=31.;wrap=.119;castBias=.36;
 `})
 const silk=set.mat('vineKnot',{double:true,surface:`
  base=fabric(base,uv)*(.819+.237*noise2(uv*43.));
  gloss=.071;velvet=.227;shine=39.;
  glow=base*(.035+night*.338);wrap=.137;
 `})
 const n=Math.ceil(L*9.52)
 const colors=[0xc4a151,0x47632e,0x936237,0x98a047]
 // Orient the seam above the lower binding the same way relative
 // to the swing axis regardless of the total length of a given braid.
 const seam=Math.atan2(o.dir.x,o.dir.z)+.119
 const fibre=(x,k,off=0)=>{
  const t=seam+k*PI*.5+(x-L)*6.37+.155*sin((x-L)*2.188)
  const d=.0361+.0013*cos(x*8.01+k)+off
  return V(sin(t)*d,-x,cos(t)*d)
 }
 for(let k=0;k<4;k++){
  const points=Array.from({length:n+1},(_,i)=>fibre((L+.31)*i/n,k))
  const c=colors[k]
  rope.sweep(points,v=>.0295+.00122*sin(v*95.4+k),
   (u,v,p,radial)=>{
    const facing=(radial.x*p.x+radial.z*p.z)/.00184
    const light=Math.max(.194,.603+.357*facing+.203*sin(u*TAU*3+v*63)+.104*sin(v*46.4+k)+.171*r())
    return scaled(c,light)
   },{sides:10,rows:n*2,tile:L})
  // Fine fibrils along the outside of each twist in the part seen up close.
  for(let j=0;j<3;j++){
   const q=Array.from({length:34},(_,i)=>{
    const x=L+.294-i*.057,a=TAU*(j/3+.772*x)
    return fibre(x,k).add(V(sin(a)*.0281,0,cos(a)*.0281))
   })
   rope.sweep(q,.00182,scaled(c,j===0?1.54:.557),{sides:4,rows:42})
  }
  for(let j=0;j<7;j++){
   const height=L-r(.193,2.24),length=r(.023,.126)
   const open=r(.001,.009),curve=Array.from({length:6},(_,i)=>{
    const u=i*.2
    return fibre(height+length*u,k,.028+.0025*sin(height*23+u*5)+open*u*u)
   })
   rope.sweep(curve,v=>.00197-.00183*v,scaled(c,r(.69,1.6)),{rows:7,sides:4})
  }
  // Mould the cut into a stop so no open tube faces the camera.
  rope.oval(fibre(L+.299,k),[.0287,.0222,.0287],scaled(c,.81),{rows:5,cols:10})
 }
 // A deep red crossing under a pair of small turmeric-coloured ties.
 // The lower end gives the player a landmark for the tail clasp.
 for(const [at,n] of [[.592,11],[-.273,4]]){
  const level=-L+at
  const gap=n>4?.012:.009
  for(let i=0;i<n;i++){
   const p=V(0,level+(i-(n-1)*.5)*gap,0)
   const ink=i===0||i===n-1?0x702c1b:i===1||i===n-2?0xf9c459:i%3===0?0xc5531e:0xb8411b
   band(tie,p,.067+.0016*sin(i*2),gap*.745,ink,UP,26,6)
  }
  if(n>4){
   const line=(flip,theta)=>Array.from({length:23},(_,i)=>{
    const a=theta+i*TAU/22
    return V(.074*sin(a),level+flip*.052*sin(a+.476),.074*cos(a))
   })
   for(const flip of [-1,1])tie.sweep(line(flip,.217),.0053,0xe29d3e,{rows:38,sides:5})
   for(const side of [-1,1]){
    const p=line(side,.217)[0]
    tie.sweep([p,p.clone().add(V(.014*side,-.066,.022)),p.clone().add(V(.059*side,-.126,.034)),p.clone().add(V(.049*side,-.218,.041))],v=>[.0086-.0031*v,.0032],0xcc5520,{sides:5,rows:12})
   }
  }else{
   for(let j=0;j<22;j++){
    const a=TAU*j/22,b=r(.029,.059)
    const p=V(sin(a)*b,-L-.284,cos(a)*b)
    const tip=p.clone().add(V(r(-.011,.011),-r(.03,.065),r(-.011,.011)))
    rope.sweep([p,tip],v=>.0024-.0019*v,r.pick(colors),{rows:2,sides:4})
   }
  }
 }
 casts(rope.mesh(mat,group),CAST)
 casts(tie.mesh(silk,group),CAST)
}
