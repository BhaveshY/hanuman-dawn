import * as T from 'three'
import {V,X,Z,UP,PI,TAU,sin,cos,min,max,abs,sqrt,floor,rand,mix,clamp,scaled,h2,projectXZ} from '../math.js'
import {cluster,shiftUniforms,shiftTips} from './leaf-tips.js'
import {offset} from '../play/land.js'

// The local relief includes the rolls and raised ribs of individual blades.
// tools/canopy builds colour and normal sheets with matching silhouettes.
const leafMotion=`
 float beat=seconds*1.9+windPhase*.38+vP.x*.49+vP.z*.34;
 float wind=sin(beat)*.51+.35*sin(beat*.27+vP.y*.36)+.18*cos(beat*2.7+vP.y*3.);
 vP+=vA.x*breeze*wind*vec3(.11,.053,.066);
`
export function leaves(set){
 const map=set.textures['leaf-grove'],coat=set.textures['leaf-grove-n']
 const light=set.light
 set.mat('canopy',{values:{foliage:map,bladeFold:coat},declarations:'uniform sampler2D foliage,bladeFold;',double:true,motion:leafMotion,
 surface:`
  vec4 leaf=texture2D(foliage,uv);
  vec3 fold=texture2D(bladeFold,uv).rgb*2.-1.;
  float nearby=1.-smoothstep(.004,.019,length(fwidth(uv)));
  vec3 plane=normalize(vN+.28*vec3(0.,1.,0.));
  N=perturb(plane,p,uv,normalize(vec3(fold.xy*nearby*.914,max(.36,fold.z))));
  if(leaf.a<.33)discard;
  vec3 hue=leaf.rgb;
  if(hue.r>hue.g*1.37)base=hue*vec3(1.68,1.36,.71);
  else base*=hue*vec3(.91,1.12,1.3);
  wrap=.41;velvet=.18;gloss=.031+.048*nearby;shine=42.;translucency=.91;
  ao=mix(.63,1.08,vA.y);
 `,
 finish:`
  vec3 rimLight=noon*(.16+.91*pow(max(0.,dot(-V,sunlight)),4.));
  rgb+=rimLight*base*(.32+.41*vA.y)*sunVis.x;
 `})
 light.leaves=new T.ShaderMaterial({uniforms:{foliage:{value:map},tipEye:{value:set.film.camera?.position||V()},seconds:light.u.seconds,breeze:light.u.breeze,windPhase:light.u.windPhase},side:T.DoubleSide,colorWrite:false,vertexShader:`
  ${shiftUniforms}
  uniform float seconds,breeze,windPhase;attribute vec4 accent;
  varying vec2 tc;void main(){tc=uv;vec4 p=vec4(position,1.);
  #ifdef USE_INSTANCING
   p=instanceMatrix*p;
  #endif
  vec3 vP=(modelMatrix*p).xyz;
  vec4 vA=accent;
  float beatTip=0.;
  if(vA.z>.0){
   ${shiftTips}
   float tip=step(.51,vA.z)*uv.y;
   beatTip=tip*tip*sin(seconds*4.83+vA.y+vP.z*1.38);
  }
  ${leafMotion}
  if(vA.z>.0){
   float beat=beatTip;
   vP+=breeze*beat*vec3(.007,.013,.008);
   tc.x=-1.;
  }
  gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);}`,
 fragmentShader:`varying vec2 tc;uniform sampler2D foliage;
  void main(){if(tc.x>=0.&&texture2D(foliage,tc).a<.33)discard;gl_FragColor=vec4(0.);}`})
 set.mat('newLeaf',{double:true,motion:leafMotion,surface:`
  float edge=smoothstep(.04,.31,abs(uv.x-.5));
  float rib=abs(fract((uv.y-.36*abs(uv.x-.5))*15.)-.5);
  base*=.88+.20*edge+.27*(1.-smoothstep(.015,.081,abs(uv.x-.5)))+.11*smoothstep(.32,.43,rib);
  base*=.89+.19*noise2(uv*vec2(23.,68.));gloss=.069;shine=27.;velvet=.17;translucency=.82;wrap=.27;
 `})
}
export function tuft(f,base,ray,right,r,h,tone,id,shade=1,sway=.71,bend=0,arched=false){
 const dir=ray.clone().normalize(),side=right.clone().normalize()
 let full=false,front=false
 // A clear path for the full leap and not just the standing silhouette.
 // Prune entire tufts here, so the crown stays solid as the lens orbits.
 if(f.clearance){
  const q=base.clone().addScaledVector(dir,.47*h)
  q.y-=bend*.22
  // Leave the plunging line from the highest fruit to the lily pool open.
  // Prune entire boughs, including growth behind a turning chase camera.
  const pathX=(q.x+4.4)*.69,pathZ=q.z+45.74
  const spread=.46*max(h,r)
  if(f.clearance.brooks&&q.y>19&&q.y<43&&q.x>167&&q.x<315){
   const radius=.56*h+.53*r+.78*abs(bend)
   for(const touches of f.clearance.brooks)if(touches(q,radius))return
  }
  // Keep the great tree's low canopy out of the falling sheet and
  // the source pool. Clip a whole spray so individual leaves stay intact.
  if(q.y>9-spread&&q.y<34.81+spread&&q.x>279-spread&&q.x<294+spread&&q.z> -14.4-spread&&q.z<6.01+spread)return
  if(q.x>341.-spread&&q.x<373.+spread&&q.y>122.-spread&&q.y<134.+spread&&abs(q.z-5.8)<5.4+spread)return
  if(q.y>1.82-spread&&q.y<14.62+spread&&pathX*pathX+pathZ*pathZ<(4.94+spread)**2)return
  for(const branch of f.clearance.get(q.x,q.z).rooms){
   if(branch.type!=='limb')continue
   const y=f.clearance.platform(branch,q.x,q.z,1.21+min(2.4,r*.36))
   if(y!==-Infinity&&q.y>y-h*.37&&q.y<y+2.72+h*.39)return
   if(abs(q.y-branch.a.y)>11+spread)continue
   const t=projectXZ(q,branch.a,branch.b)
   const gap=(q.x-mix(branch.a.x,branch.b.x,t))**2+(q.z-mix(branch.a.z,branch.b.z,t))**2
    +(q.y-mix(branch.a.y,branch.b.y,t)-1.04)**2
   if(gap<(6.8+spread)**2)full=true
   if(gap<(3.79+spread)**2)front=true
  }
 }
 if(front&&id<12&&f.nursery){
  cluster(f.nursery,base,dir,side,r,h,tone,id,shade,bend)
  return
 }
 let normal=V().crossVectors(side,dir)
 if(normal.y<0)normal.negate()
 normal.y+=.31
 normal.addScaledVector(dir,.45).normalize()
 const ix=id%4,iy=3-floor(id/4)
 const k=height=>scaled(tone,shade*(.57+.66*height))
 const start=f.count
 // Nearby sprays curve in two directions. An edge-on view sees
 // the roll of the surface as the branch turns away from the stem.
 const n=front?4:full?3:arched?2:1,m=front?4:full?2:arched?2:1
 const axis=V().crossVectors(side,dir)
 if(full)axis.normalize().multiplyScalar(axis.y<0?-1:1)
 const bow=full?.177+.034*cos(id*1.377):0
 const leafScale=min(r,h)
 for(let j=0;j<=m;j++){
  const v=j/m
  const centre=base.clone().addScaledVector(dir,h*v)
  centre.y-=v*v*bend
  const c=k(v)
  for(let i=0;i<=n;i++){
   const u=i/n,y=1-abs(u-.5)*2
   const p=centre.clone().addScaledVector(side,(u-.5)*r)
   if(full){
    const across=u-.5
    p.addScaledVector(axis,bow*leafScale*(.872-3.49*across*across+.63*sin(v*PI)-.481+.89*across*sin(v*4.11+id)))
    p.addScaledVector(dir,leafScale*.066*across*cos(v*3.1+id))
   }else p.y+=y*leafScale*.077
   const N=normal.clone().addScaledVector(side,(u-.5)*1.1).addScaledVector(dir,.64*(v-.5)).normalize()
   f.point(p,c,[(ix+.003+.994*u)*.25,(iy+.003+.994*v)*.25],N,[v*sway,clamp(shade*.69+.22*v),0,front?2:full?1:0])
   const a=start+j*(n+1)+i
   if(i&&j)f.quad(a-n-2,a-n-1,a,a-1)
  }
 }
}
export const palettes=[0x86b261,0x679758,0x559361,0x8db45b,0x66966a,0xadc251]
export function spray(f,p,axis,length,w,tone=0x9dbc47,k=0,r=rand(1),drape=.29,cols=2,rows=5){
 const dir=axis.clone().normalize()
 const side=V().crossVectors(dir,abs(dir.y)<.96?UP:Z).normalize().applyAxisAngle(dir,k)
 const top=V().crossVectors(side,dir).normalize()
 const tint=r(.81,1.14)
 f.grid(cols,rows,(u,v)=>{
  const w0=(u-.5)*2,wide=w*Math.pow(max(.002,sin(v*PI)),.8)*(.74+.54*v)
  const pos=p.clone().addScaledVector(dir,v*length).addScaledVector(side,w0*wide)
  pos.y-=drape*length*v*v
  pos.addScaledVector(top,(1-abs(w0))*.29*wide)
  return {p:pos,c:scaled(tone,tint*(.51+.62*v+.05*w0)),a:[v*.58,0,0,0]}
 })
}
export function whorl(f,p,axis,r,span,tone,n=7,upright=.4){
 const d=axis.clone().normalize()
 const side=V().crossVectors(d,abs(d.y)>.9?X:UP).normalize()
 const normal=V().crossVectors(d,side)
 for(let i=0;i<n;i++){
  const a=TAU*(i+r(-.32,.32))/n
  const m=side.clone().multiplyScalar(cos(a)).addScaledVector(normal,sin(a))
  m.y+=r(-.36,.38)
  const dir=m.addScaledVector(d,r(.26,1.12)).addScaledVector(UP,upright).normalize()
  const size=span*r(.64,1.2)
  spray(f,p,dir,size,size*r(.091,.186),Array.isArray(tone)?r.pick(tone):tone,r(-.67,.67),r,r(.24,.81))
 }
}
// The banyan's largest branches are visible at eye level. Break a broad
// spray into paired laterals and a leader. Keep the original radius and
// shadow coverage while shortening the individual blades.
function bough(f,base,ray,s,r,h,tone,id,shade,curl,phi){
 const count=h>8?4:h>5.6?3:2
 const mass=(h>8?.343:h>5.6?.391:.464)
 const normal=V().crossVectors(ray,s).normalize()
 if(normal.y<0)normal.negate()
 const lift=.112*sin(phi)
 const cell=floor(id/4)*4
 for(let k=0;k<count;k++){
  const u=(k+.39)/count
  const spread=.366+.54*sin(PI*u)
  for(const sign of [-1,1]){
   const hash=h2(k*7+sign,floor(355*phi)),phase=k*2.13+phi+sign*1.63
   const x0=sign*r*spread*(.059+.16*(1-u))
   const v=u*.793+.047*hash
   const pt=base.clone().addScaledVector(ray,h*v).addScaledVector(s,x0)
   pt.y-=v*v*curl
   const dir=ray.clone().multiplyScalar(.49+.69*u)
    .addScaledVector(s,sign*spread*(.75+.39*hash))
    .addScaledVector(normal,.247*sin(phase)+lift).normalize()
   const side=V().crossVectors(normal,dir).normalize().applyAxisAngle(dir,.63*sin(phase*.756))
   const size=mass*(.85+.22*hash+.16*sin(phase*.91))
   const tile=cell+(id-cell+k+(sign<0?2:0))%4
   tuft(f,pt,dir,side,r*size,h*size*1.133,tone,tile,shade*(.69+.49*u),.79,curl*size*(.83+.47*u),false)
  }
 }
 const pt=base.clone().addScaledVector(ray,h*.678)
 pt.y-=.53*curl
 tuft(f,pt,ray,s,r*mass,h*.381,tone,id,shade*1.087,.97,curl*.431,true)
}
export function cloudlet(f,centre,size,r,style=0,detail=1,palette=null,orchard=false){
 const scaleCrown=orchard?.806:1
 const sx=size.x*scaleCrown,sy=size.y*scaleCrown,sz=size.z*scaleCrown
 const tone=palette||r.pick(palettes)
 const full=detail>1.3
 const count=Math.floor(28*detail)
 const phi=r(0,TAU)
 for(let i=0;i<count;i++){
  const a=i*2.399963+phi,k=r(.16,.88)
  const y=1.84*(i+.54)/count-.85
  const rad=sqrt(max(.01,1-y*y))
  const base=offset(centre,cos(a)*sx*rad*k,y*sy*k,sin(a)*sz*rad*k)
  const dir=V(cos(a)*rad,y*.88-.04+r(-.29,.29),sin(a)*rad).normalize()
  const side=V(-sin(a),0,cos(a)).applyAxisAngle(dir,r(-1.41,1.41))
  const spread=(sx+sz)*.54*(1.19-.53*k)*r(.84,1.41)
  const scale=clamp(.65+.31*y+.23*k,.32,1.12)
  const variant=style===3&&r()<.42?0:style
  const h=spread*r(.86,1.26)
  // Keep the seed stream independent of the pruning. Every remaining
  // spray grows on the same trunk and fans out from its branch tip.
  const pigment=scaled(tone,r(.83,1.16)*1.23),cell=variant*4+r.int(0,3),curl=spread*r(.02,.23)
  if(orchard&&h2(i,floor(phi*1031))<(full?.61:.367))continue
  const frond=orchard?.532:1
  if(!orchard&&f.clearance&&h>3.41&&base.x>296.)
   bough(f,base,dir,side,spread*1.21,h,pigment,cell,scale,curl,phi+i*.731)
  else tuft(f,base,dir,side,spread*1.21*frond,h*frond,pigment,cell,scale,.73,curl*frond,full&&i%3===0)
 }
}
