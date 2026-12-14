import * as T from 'three'
import {V,PI,UP,cos,sin,abs,ramp,exp,clamp,max} from '../math.js'

// Refine the original skinned surfaces in their own bind space. Retain
// even the UV seam duplicates and vertex order for the rib and hoof pads.
const prepared=new WeakMap()
function details(young){
 const origin=young?V(.045,.65,.295):V(.055,1.057,.5)
 const axis=(young?V(.77,.084,.646):V(.757,.082,.657)).normalize()
 const right=UP.clone().cross(axis).normalize(),high=axis.clone().cross(right)
 return {origin,axis,right,high}
}
function shape(p,young){
 const x=p.x,y=p.y,z=p.z,ax=abs(x)
 const eye=young?.65:1.057
 const u=(y-eye)/(young?.037:.053)
 const near=ramp(young?.177:.321,young?.26:.456,z)
 if(near<=0)return
 const brow=near*exp(-u*u*1.082)
 const cheek=near*exp(-((u+1.033)**2)*1.053)
 const skull=near*exp(-((u-.765)**2)*2.39)
 const forehead=exp(-((x/(young?.036:.041))**2))
 const muzzle=exp(-((u+1.377)**2)*4.01)*ramp(young?.27:.507,young?.318:.599,z)
 p.x*=1.+(young?.028:.043)*cheek+(young?.149:.064)*muzzle-(young?.159:.113)*brow
 p.y+=skull*(young?.00847:.0081)*forehead+brow*(young?-.0021:-.0014)+.0016*muzzle
 p.z+=skull*forehead*(young?.0137:.0102)+cheek*forehead*.0029+muzzle*(young?.0021:.0007)
 const orbit=brow*ramp(young?.023:.033,young?.051:.064,ax)
 p.z-=(young?.0049:.0043)*orbit
 p.z+=muzzle*(young?.0064:.0012)
 if(young){
  p.y-=.0038*orbit*exp(-((u-.43)**2)*5.0)
  p.x*=1.-.053*orbit*exp(-((u-.51)**2)*6.32)
  p.z-=.0046*orbit*exp(-((u-.541)**2)*5.79)
  const muzzleEnd=ramp(.299,.324,z)*exp(-((ax/.023)**4)-(((y-.602)/.013)**4))
  p.z-=.00702*muzzleEnd+.0024*exp(-((ax-.009)**2)/.000052-((y-.599)**2)/.000038)*ramp(.305,.324,z)
  p.y-=.00102*muzzleEnd
  const side=ramp(.236,.282,z)*exp(-((ax-.048)**2)/.000146)
  p.x*=1.-.041*side*exp(-((u-.462)**2)*5.32)
  p.y-=.0014*side*skull
  p.z+=.0031*skull*forehead
  // Bring the orbital sockets forward beneath the rounded forehead.
  const temporal=exp(-((ax-.043)**2)/.00027-((y-.65)**2)/.000567)
  const pad=temporal*ramp(.251,.29,z)
  p.x-=Math.sign(x)*pad*(.00484+(z-.292)*.178)
  p.z+=pad*(.00372+(ax-.044)*.18)
 }
}
function organic(a,n){
 const set=new Map()
 for(const vertex of a){
  const key=vertex.p.toArray().map(q=>Math.round(q*1e5)).join(',')
  if(!set.has(key))set.set(key,V())
  vertex.average=set.get(key);vertex.average.add(vertex.n)
 }
 for(const v of set.values())v.normalize()
}
// The muzzle shares a geometric rim with two separate UV islands. Fair
// the rim in space and weld its shading normals without flattening the
// middle of the lip or altering the texture coordinates.
function fair(vertices,faces,young){
 const rim=new Map(),assign=[]
 for(let i=0;i<vertices.length;i++){
  const p=vertices[i].p
  if(p.z<(young?.277:.532)||p.y>(young?.626:1.034))continue
  const hash=p.toArray().map(q=>Math.round(q*1e5)).join(',')
  let a=rim.get(hash)
  if(!a){
   a={p:p.clone(),adj:new Set(),ids:[],w:0,normal:V()}
   rim.set(hash,a)
  }
  a.ids.push(i);assign[i]=a
 }
 for(let i=0;i<faces.length;i+=3)for(let k=0;k<3;k++){
  const a=assign[faces[i+k]],b=assign[faces[i+(k+1)%3]]
  if(!a||!b)continue
  a.adj.add(b);b.adj.add(a)
 }
 for(const v of rim.values()){
  const p=v.p
  const lip=ramp(young?.007:.017,young?.018:.026,abs(p.x))
  v.w=ramp(young?.299:.554,young?.321:.592,p.z)*ramp(young?.626:1.033,young?.619:1.018,p.y)*lip
  if(v.adj.size<4)v.w*=.387
 }
 for(let step=0;step<8;step++){
  for(const a of rim.values())if(a.w>0){
   const centre=V()
   for(const b of a.adj)centre.add(b.p)
   a.new=a.p.clone().lerp(centre.multiplyScalar(1/a.adj.size),.708*a.w)
  }
  for(const a of rim.values())if(a.new)a.p=a.new
 }
 for(const a of rim.values())for(const i of a.ids)vertices[i].p.copy(a.p)
 return rim
}
function refine(g,young,fine){
 if(prepared.has(g))return prepared.get(g)
 const a=g.attributes,face=g.index.array
 const {origin,right,high}=details(young)
 const vertices=[],faces=[],seen=new Map()
 for(let i=0;i<a.position.count;i++){
  const p=V().fromBufferAttribute(a.position,i)
  const n=V().fromBufferAttribute(a.normal,i)
  const uv=[a.uv.getX(i),a.uv.getY(i)]
  const look=abs(p.y-origin.y)<.024&&abs(p.z-origin.z)<.027&&uv[0]>.652&&uv[0]<.831&&uv[1]<.185
  const indices=[],weights=[]
  for(let k=0;k<4;k++){
   indices.push(a.skinIndex.getComponent(i,k))
   weights.push(a.skinWeight.getComponent(i,k))
  }
  vertices.push({p,n,uv,indices,weights,look})
 }
 // The muzzle, the ears and the orbital rim benefit from one curved
 // subdivision. Do this once per asset, shared by every animal.
 if(fine)organic(vertices)
 const midpoint=(i,j)=>{
  const key=i<j?i*65536+j:j*65536+i
  if(seen.has(key))return seen.get(key)
  const l=vertices[i],r=vertices[j]
  const p=l.p.clone().lerp(r.p,.5),n=l.n.clone().lerp(r.n,.5).normalize()
  const u=l.average||l.n,v=r.average||r.n
  const raise=r.p.clone().sub(l.p).dot(v.clone().sub(u))
  p.addScaledVector(u.clone().add(v).normalize(),clamp(raise*.116,-.0012,.0012))
  const uv=l.uv.map((v,k)=>(v+r.uv[k])*.5)
  const all={}
  for(const a of [l,r])for(let i=0;i<4;i++)if(a.weights[i]){
   all[a.indices[i]]=(all[a.indices[i]]||0)+a.weights[i]*.5
  }
  const both=Object.entries(all).sort((a,b)=>b[1]-a[1]).slice(0,4)
  while(both.length<4)both.push([0,0])
  const total=both.reduce((sum,w)=>sum+w[1],0)
  const added=vertices.push({p,n,uv,indices:both.map(q=>+q[0]),weights:both.map(q=>q[1]/total),look:l.look&&r.look})-1
  seen.set(key,added);return added
 }
 const limit=young?.525:.86
 for(let k=0;k<face.length;k+=3){
  const a=face[k],b=face[k+1],c=face[k+2]
  const hi=fine?[a,b,c].filter(i=>vertices[i].p.y>limit).length:0
  if(hi===3){
   const ab=midpoint(a,b),bc=midpoint(b,c),ca=midpoint(c,a)
   faces.push(a,ab,ca,ab,b,bc,bc,c,ca,ca,ab,bc)
  }else if(hi===2){
   const tri=[a,b,c],pivot=tri.findIndex(i=>vertices[i].p.y<=limit)
   const start=tri[pivot],l=tri[(pivot+1)%3],r=tri[(pivot+2)%3],m=midpoint(l,r)
   faces.push(start,l,m,start,m,r)
  }else faces.push(a,b,c)
 }
 const pos=[],ns=[],ws=[],ix=[],uvs=[],attr=[]
 const positions=vertices.map(({p})=>p.clone())
 for(const v of vertices){
  const {p,n,uv,weights,indices,look}=v
  const d=V(abs(p.x),p.y,p.z).sub(origin)
  const u=d.dot(right)*1000,f=d.dot(high)*1000
  if(look){
   // A slightly wider corneal dome. The limbus, tear film, lashes,
   // coloured iris and lids all use these local millimetre coordinates.
   const s=p.x<0?-1:1
   const spread=young?.082:.057
   p.x+=s*u*spread*right.x*.001
   p.z+=u*spread*right.z*.001
  }
  shape(p,young)
  attr.push(u,f,0,look?1:0)
  pos.push(p.x,p.y,p.z);ns.push(n.x,n.y,n.z)
  ws.push(...weights);ix.push(...indices);uvs.push(...uv)
 }
 const rim=fair(vertices,faces,young)
 for(const a of rim.values())for(const i of a.ids)a.p.toArray(pos,3*i)
 // Transport the source normals through the change in curvature. The
 // open boundaries across the UV islands retain their original smoothing.
 const old=vertices.map(()=>V()),now=vertices.map(()=>V())
 const cross=(a,b,c)=>b.clone().sub(a).cross(c.clone().sub(a))
 for(let i=0;i<faces.length;i+=3){
  const a=faces[i],b=faces[i+1],c=faces[i+2]
  if(vertices[a].p.y<limit-.02)continue
  const before=cross(positions[a],positions[b],positions[c])
  const after=cross(vertices[a].p,vertices[b].p,vertices[c].p)
  for(const n of [a,b,c]){old[n].add(before);now[n].add(after)}
 }
 const rotate=new T.Quaternion()
 for(let i=0;i<vertices.length;i++)if(old[i].lengthSq()>1e-18){
  const v=vertices[i]
  const dir=rotate.setFromUnitVectors(old[i].normalize(),now[i].normalize())
  v.n.applyQuaternion(dir).normalize().toArray(ns,3*i)
 }
 for(const a of rim.values())if(a.w>0){
  for(const i of a.ids)a.normal.add(vertices[i].n)
  a.normal.normalize()
 }
 for(const a of rim.values())if(a.w>0){
  const n=a.normal.clone().multiplyScalar(3)
  for(const b of a.adj)n.add(b.normal)
  n.normalize()
  for(const i of a.ids)vertices[i].n.lerp(n,a.w).normalize().toArray(ns,3*i)
 }
 muzzle(pos,ns,uvs,ix,ws,attr,faces,young)
 const out=new T.BufferGeometry()
 for(const [k,q,s] of [['position',pos,3],['normal',ns,3],['uv',uvs,2],['skinWeight',ws,4],['accent',attr,4]])out.setAttribute(k,new T.Float32BufferAttribute(q,s))
 out.setAttribute('skinIndex',new T.Uint16BufferAttribute(ix,4))
 out.setIndex(faces);out.computeBoundingSphere()
 prepared.set(g,out)
 return out
}
function muzzle(pos,ns,uvs,ix,ws,attr,faces,young){
 const begin=pos.length/3,rows=22,cols=48
 const c=young?V(0,.6082,.3312):V(0,1.004,.618)
 // The leather of the nose rolls under the bridge. The paired nostrils
 // are indentations in that surface, including the ridge between them.
 const centre=young?.01409:.0234
 function surface(i,j){
  const az=i/cols*PI*2,lat=(j/rows-.5)*PI
  const h=sin(lat),u=sin(az)*cos(lat),v=cos(az)*cos(lat)
  const nostril=exp(-(((abs(u)-.573)/.238)**2)-(((h-.072-.38*(abs(u)-.573))/.28)**2))*ramp(.12,.56,v)
  const hi=h*.61+.114*u*u-.088*(1.-abs(u))
  const p=V(u*(1.+.179*h),hi,v*(young?.495:.584)-.136*nostril-.102*h-.168*u*u).multiplyScalar(centre).add(c)
  return [p,u,h,nostril]
 }
 for(let j=0;j<=rows;j++)for(let i=0;i<cols;i++){
  const [p,u,h,w]=surface(i,j)
  const t=surface(i+.02,j)[0].sub(surface(i-.02,j)[0])
  const n=t.cross(surface(i,j+.02)[0].sub(surface(i,j-.02)[0])).normalize()
  if(j===0||j===rows)n.set(0,j===0?-1:1,0)
  pos.push(...p.toArray());ns.push(...n.toArray());uvs.push(0,0)
  ix.push(10,0,0,0);ws.push(1,0,0,0);attr.push(u,h,w,2)
  if(j===rows)continue
  const l=begin+j*cols+i,r=begin+j*cols+(i+1)%cols
  faces.push(l,r,l+cols,r,r+cols,l+cols)
 }
}

// Lids run over the cornea at the top and the bottom. Keep the orbital
// shadow on the coat when an eyelid moves. The catch lights come from
// the moving corneal normal and the same sky colour as the world.
const coat=`
 vec3 f=texture2D(fur,uv).rgb;
 vec3 q=vLocal;
 q.x=abs(q.x);
 vec3 airRay=reflect(-V,N);
 float rain=weather*smoothstep(-.4,.74,N.y);
 float kid=young;
 float cheek=mix(1.054,.65,kid);
 vec2 span=mix(vec2(.0122,.0123),vec2(.0087,.0107),kid);
 vec2 eye=(vA.xy*.001)/span;
 vec2 adj=eye+vec2(.014,-.02);
 float high=smoothstep(.058,.148,q.y);
 float dust=1.-smoothstep(.38,2.,d);
 vec2 flow=vec2(q.x*1667.+q.z*961.,q.y*348.-q.z*366.);
 float line=noise2(flow)-.5;
 float soft=1.-smoothstep(.44,1.35,max(fwidth(flow.x),fwidth(flow.y)));
 float layer=soft*(line*.258+.161*(noise2(flow*vec2(.47,.67))-.5));
 float fluff=high*(1.07+layer+.065*(noise2(flow*vec2(.172,.264))-.5))+(1.-high);
 float fore=smoothstep(mix(.37,.205,kid),mix(.451,.257,kid),q.z);
 float faceZone=fore*exp(-sq((q.y-cheek)/mix(.078,.055,kid)));
 float brow=exp(-sq((eye.x-.035)/1.23)-sq((eye.y-1.11)/.449))*faceZone;
 float lid=exp(-sq(eye.x/1.53)-sq((eye.y+.11)/1.21))*faceZone;
 float tear=exp(-sq((eye.x+.94)/.55)-sq((eye.y+.927)/.977))*faceZone;
 float jaw=exp(-sq((q.y-cheek+mix(.074,.042,kid))/mix(.031,.024,kid)))*smoothstep(mix(.534,.302,kid),mix(.601,.32,kid),q.z);
 float stripe=faceZone*exp(-sq(q.x/mix(.027,.017,kid)));
 vec3 ochre=vec3(.543,.173,.045),cream=vec3(.878,.663,.438);
 f=mix(f,ochre,.275*faceZone);
 f=mix(f,cream,.377*brow+.338*tear+.056*stripe);
 f*=1.-.315*lid;
 vec3 chin=mix(vec3(.54,.321,.158),cream,smoothstep(.09,.62,f.r));
 float pad=smoothstep(.291,.314,q.z)*(1.-smoothstep(.606,.623,q.y))*kid;
 f=mix(f,chin,.45*jaw);
 f=mix(f,vec3(.714,.512,.328)*(.949+.051*f.r),pad*.95);
 float lip=exp(-sq((q.y-cheek+mix(.082,.056,kid)-.142*q.x)/mix(.00173,.000721,kid)));
 f*=1.-.61*max(pad, jaw)*lip*exp(-sq(q.x/mix(.034,.024,kid)));
 float ears=smoothstep(mix(.072,.057,kid),mix(.089,.069,kid),q.x)*fore*smoothstep(cheek-.017,cheek+.017,q.y);
 float uEar=(q.x-mix(.055,.041,kid))/mix(.108,.070,kid);
 float hEar=(q.y-cheek-mix(.018,.012,kid)-uEar*mix(.082,.062,kid))/mix(.037,.022,kid);
 float wideEar=sqrt(max(0.,1.-sq(uEar*1.98-1.08)));
 float rimEar=smoothstep(wideEar*.58,wideEar*.84+.11,abs(hEar));
 vec3 earFuzz=mix(vec3(.423,.158,.104),cream,.763*rimEar);
 f=mix(f,earFuzz,ears*.471);
 f*=1.-.368*ears*smoothstep(.74,.988,uEar);
 base=f*fluff*vec3(1.074,1.08,1.096)*(1.-rain*.208);
 actor=.72;castBias=.138;wrap=.296;gloss=.038+rain*.139;
 shine=33.+41.*rain;velvet=.227+soft*.117;translucency=.18+.338*ears;
 if(vA.w>1.5){
  // Nose leather with indented nostrils, a fine central cleft and
  // a soft satin upper edge.
  float speck=noise2(vA.xy*39.4);
  float crease=(1.-smoothstep(.053,.42,vA.x*vA.x*89.))*(1.-smoothstep(-.35,.33,vA.y));
  base=mix(vec3(.023,.011,.009),vec3(.042,.023,.019),speck);
  base*=1.-.871*smoothstep(.18,.71,vA.z);
  base*=1.-.551*crease;
  gloss=(.119+.074*speck)*(1.-.78*vA.z);velvet=0.;shine=52.;
  glow+=vec3(.043,.051,.056)*smoothstep(.19,.89,airRay.y)*(1.-vA.z);
 }else if(vA.w>.95){
  float edge=min(.205,.63*fwidth(eye.y)+.015);
  float roundTop=sqrt(max(0.,1.-sq(adj.x*.978)));
  float center=.032+.119*adj.x;
  float curve=center-.17*roundTop;
  float upper=mix(center+.826*roundTop,curve,blink);
  float lower=mix(center-.839*roundTop,curve,blink);
  float gap=min(min(upper-eye.y,eye.y-lower),1.01-abs(adj.x));
  float open=smoothstep(-edge,edge,gap)*(1.-smoothstep(.846,.986,blink));
  vec2 look=eye+vec2(.224+.161*sign(vLocal.x)*glance.x,-.012+.103*glance.y);
  float iris=length(look*vec2(1.,1.021));
  float pupil=1.-smoothstep(.686-edge*.41,.764+edge*.33,length(look*vec2(.978,1.073)));
  float limbus=1.-smoothstep(.897-edge*.42,.986+edge*.3,iris);
  float spokes=noise2(normalize(look+.0001)*vec2(32.,29.));
  float fire=(.56-.361*look.y)*(.74+.47*spokes);
  vec3 wood=mix(vec3(.074,.023,.009),vec3(.204,.071,.016),fire);
  vec3 core=mix(mix(vec3(.031,.012,.008),wood,limbus),vec3(.006,.003,.003),pupil);
  float black=1.-smoothstep(.067,.199,abs(gap));
  float rim=(1.-smoothstep(.01,.201,abs(upper-eye.y)))*(1.-smoothstep(.927,1.14,abs(adj.x)));
  vec3 lidSkin=mix(ochre*.621,cream*.627,smoothstep(.24,1.22,-eye.y));
  base=mix(lidSkin,vec3(.034,.009,.004),max(rim,black*.75));
  base=mix(base,core*(.973-.685*smoothstep(.124,.83,eye.y)),open);
  gloss=.024+.189*open;shine=99.;velvet=.043*(1.-open);translucency=0.;
  float sky=smoothstep(.0,.76,airRay.y)*.676+.14*exp(-sq((airRay.y-.231)/.144));
  vec3 key=normalize(vec3(-.368,.806,.49)+sunlight*.11);
  float glint=pow(satur(dot(airRay,key)),126.);
  float other=pow(satur(dot(airRay,normalize(vec3(.65,.25,.72)))),171.);
  float tiny=exp(-sq((look.x+.283*sign(vLocal.x))/.124)-sq((look.y-.286)/.108));
  glow+=open*(vec3(.024,.038,.058)*sky+vec3(1.,.945,.84)*(.293*glint+1.656*tiny+.212*other))*(1.-.581*night);
 }
`
export function chital(a,m,light,fur,fine){
 const young=a.kind==='fawn'
 m.geometry=refine(m.geometry,young,fine)
 const values={young:1*young,blink:0,glance:new T.Vector2(),fur}
 m.material=light.mat(a.kind+' velvet '+a.seed,{character:'coat',values,surface:coat,double:true,
    declarations:'uniform sampler2D fur;uniform float young,blink;uniform vec2 glance;'})
 a.eyes=m.material.uniforms
}
export function attendEyes(a,t,close=0,look=0,pitch=0){
 const u=a.eyes
 if(!u)return
 const x=t+.71+a.seed*1.837+(a.kind==='doe'?1.44:0)
 const beat=x%4.716
 const blink=ramp(.0,.064,beat)*ramp(.191,.096,beat)
 const second=abs((x*1.93)%19.14-8.3)
 u.blink.value=max(close,blink,ramp(.19,.043,second))
 u.glance.value.set(clamp(look,-1,1),clamp(pitch,-1,1))
}
