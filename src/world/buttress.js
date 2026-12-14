// Forest trunks repeat, their feet do not. Draw broad tapering fins from
// the actual bark out onto each triangle of the local hillside. The same
// faces support a bare foot from above and a climbing palm from the side.
import {V,PI,TAU,rand,sin,cos,min,max,abs,hypot,ramp,mix,scaled,forward} from '../math.js'
import {BarkSurface} from '../play/bark.js'
import {RootSupport} from '../play/sapwood.js'
import {pathDistance,bank} from '../play/land.js'
import {breakFrame} from './set.js'

function channel(b,indices,a,k){
 const {i,x,y,z}=b,buf=a.array,n=a.itemSize
 return x*buf[indices[i]*n+k]+y*buf[indices[i+1]*n+k]+z*buf[indices[i+2]*n+k]
}
// Cross the join in the same texture coordinates as the bark. The seam
// on a trunk can fall inside a fin, so unwrap it around the centre line.
function rib(land,form,stem,a,length,height,width,near,r){
 const {p,shape}=stem
 const front=forward(a),across=V(-front.z,0,front.x)
 const bend=r(-.333,.333)*length
 const curve=r(.02,.14)*length,phase=r(0,TAU)
 const cols=near?8:4,rows=near?10:6
 const lip=stem.bark(a,p.y+.077)
 if(!lip)return
 // On a sheer drop the downhill face can lie below the bottom
 // of the instanced trunk. Grow the ribs on the supported side.
 if(land.soil(lip.x,lip.z)<stem.minY-.41)return
 const toe=min(.321,height*.283)
 const {idx,surface,turns}=shape
 const pin={},tex=surface.uv,read=(a,k)=>channel(pin,idx,a,k)
 stem.bark(a,p.y+.13,0,1e3,V(),pin)
 const seed=read(tex,0),first=form.count
 let base
 form.grid(cols,rows,(u,v,i)=>{
  if(!i){
   const rise=(height-toe)*(1-v)**4.12+toe*(1-v)
   const run=v**1.59*length
   const drift=bend*v*v+curve*sin(PI*v)*sin(phase+v*3.1)
   const w=width*max(.098,.793+.299*sin(1.197*PI*v)-.359*v+.117*sin(phase+v*6.46))
   base={run,rise,w,drift}
  }
  const {run,rise,w,drift}=base
  const side=2*u-1
  const arch=(1-side*side)**.664
  const notch=sin(phase+u*13.72+v*2.7)*.108+.062*cos(phase+u*16.96+v*5)
  const fan=ramp(.047,.368,v)
  const crest=mix(1-.268*side*side,arch,fan)
  const push=run*mix(arch,1.,ramp(.38,.724,v))*(1+.348*notch)
  const seat=.041*(1-ramp(0,.134,v))+.066*(1-arch)
  const sideways=side*w+drift
  const q=lip.clone().addScaledVector(across,sideways).addScaledVector(front,push-seat)
  const depth=crest*rise*(1+notch*.72)-.029-(.08*abs(side)**5+.068*ramp(.739,1,v))*fan
  const hill=land.soil(q.x,q.z)
  const y=hill+depth
  const sample=stem.bark(a,max(y,p.y+.002),sideways,1e3,V(),pin)
  if(sample){
   sample.addScaledVector(front,push-seat)
   q.lerp(sample,1-ramp(.271,.783,v))
  }
  q.y=land.soil(q.x,q.z)+depth
  const value=sample?read(tex,0):seed-sideways*.384
  const x=value-turns*Math.round((value-seed)/turns)
  const z=sample?read(tex,1):.368
  const exposure=ramp(-.012,.154,push-seat)
  const vein=scaled(shape.tone,.814+.137*arch+.068*notch)
  if(sample){
   const bark=surface.color
   const trunk=vein.clone().setRGB(read(bark,0),read(bark,1),read(bark,2))
   vein.lerp(trunk,1-exposure)
  }
  const shade=.643+.357*ramp(-.064,.152,depth)
  const c=vein.multiplyScalar(mix(1,shade,exposure))
  return {p:q,c,uv:[x,z-push*exposure*.411],a:[.51+.297*exposure,0,.136*(1-v),0]}
 })
 // Continue the grain with arc length along and across the ridge once
 // the root turns away from the stem. Projecting the trunk all the way
 // down to the soil would stretch one row of bark over a whole fan.
 const {p:xyz,uv}=form
 const step=(i,j)=>{
  const x=i*3,y=j*3
  return hypot(xyz[y]-xyz[x],xyz[y+1]-xyz[x+1],xyz[y+2]-xyz[x+2])
 }
 const stride=cols+1,mid=first+cols/2
 const order=uv[2*(mid-1)]<uv[2*(mid+1)]?1:-1
 let along=uv[2*mid+1]
 for(let j=1;j<=rows;j++){
  const m=mid+j*stride
  along-=step(m-stride,m)*.496
  const k=ramp(.114,.571,j/rows)
  for(const s of [-1,1]){
   let x=seed
   for(let h=0;h<=cols/2;h++){
    const i=m+h*s
    if(h)x+=s*order*step(i-s,i)*.565
    if(!h&&s>0)continue
    uv[2*i]=mix(uv[2*i],x,k)
    uv[i*2+1]=mix(uv[i*2+1],along,k)
   }
  }
 }
}
function grow(set,tree,near){
 const {land}=set,{p,r:rad,yaw}=tree
 const r=rand((yaw*112179+xHash(p))|0)
 const n=near?r.int(5,7):r.int(4,5),start=r(0,TAU)
 const f=set.form('bark',p,32,1,16),first=f.count,from=f.f.length
 for(let k=0;k<n;k++){
  const a=start+TAU*(k+r(-.193,.193))/n
  const foot=tree.bark(a,p.y+.077)
  if(!foot)continue
  const height=min(2.07,(.47+rad)*r(.856,1.72))
  let reach=min(2.383,(.36+rad)*r(.836,1.94))
  const end=foot.clone().addScaledVector(forward(a),reach)
  // Leave the main line, crossing and stone terraces clear.
  const room=min(pathDistance(end.x,end.z)-1.48,bank(end.x,end.z)-1.05)
  if(room<0)reach=max(.38,reach+room)
  const width=min(.438,(rad+.092)*r(.297,.527),.407*reach)
  rib(land,f,tree,a,reach,height,width,near,r)
 }
 if(first===f.count)return
 const skin=new BarkSurface(f,first,from)
 let lo=Infinity,hi=-Infinity,span=0
 for(let i=0;i<skin.xyz.length;i+=3){
  const v=skin.xyz
  lo=min(lo,v[i+1]);hi=max(hi,v[i+1])
  span=max(span,abs(v[i]-p.x),abs(v[i+2]-p.z))
 }
 skin.sections(lo,hi)
 tree.root=skin
 land.put('beds',new RootSupport(skin,p.x,p.z,span),p.x,p.z,span)
}
const xHash=p=>Math.imul(Math.floor(p.x*128),13091)^Math.imul(Math.floor(p.z*128),6353)
export async function spreadRoots(set){
 let i=0
 // The high silhouettes belong to outcrops, well above the soil.
 for(const {stem,solid,sky} of set.trees){
  if(!stem||sky||abs(stem.p.y-set.land.soil(stem.p.x,stem.p.z))>.45)continue
  grow(set,stem,solid)
  if(++i%95===0)await breakFrame()
 }
}

