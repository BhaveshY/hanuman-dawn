import {V,abs,min,max,hypot,floor,mix,clamp,sqrt} from '../math.js'
import {cottages,porch} from '../scale.js'

// Signed distance in the local axes of a rectangle with round corners.
// A disk uses the same query. Supply 'out' for a horizontal contact normal.
const centre=V(),edge=V()
export function wallGap(o,x,z,out,y){
 if(o.outcrop)return o.outcrop.gap(x,z,out,y)
 // Follow the centre of a leaning stem and its actual taper. The same
 // horizontal slice determines where a child can rest a palm later.
 if(o.taper){
  if(o.bounds){
   const {min:lo,max:hi}=o.bounds
   if(y<o.p.y||y>o.top||x<lo.x-1||x>hi.x+1||z<lo.z-1||z>hi.z+1)return Infinity
  }
  const tree=o.stem,c=tree.center(y,centre)
  const dx=x-c.x,dz=z-c.z
  const gap=hypot(dx,dz)
  if(gap>tree.r*2.7+.716)return gap-2.7*tree.r
  if(out)out.set(gap>1e-6?dx/gap:1,0,gap>1e-6?dz/gap:0)
  const at=tree.bark(Math.atan2(dx,dz),y,0,1e3,edge)
  if(!at&&o.bounds)return Infinity
  const r=at?hypot(at.x-c.x,at.z-c.z):tree.r
  return gap-r
 }
 let dx=x-o.p.x,dz=z-o.p.z
 if(o.leanX!==undefined){
  const k=clamp((y-o.p.y)/(o.top-o.p.y))
  dx-=o.leanX*k;dz-=o.leanZ*k
 }
 if(!o.w){
  const d=hypot(dx,dz)
  if(out)out.set(d>1e-5?dx/d:1,0,d>1e-5?dz/d:0)
  return d-o.r
 }
 const a=o.nx||0,b=o.nz??1
 const u=dx*b-dz*a,v=dz*b+dx*a
 const p=abs(u)-o.w,q=abs(v)-o.d
 const du=max(p,0),dv=max(q,0),d=sqrt(du*du+dv*dv)
 if(out){
  const i=(u<0?-1:1)*(d>1e-6?du/d:+(p>=q))
  const j=(v<0?-1:1)*(d>1e-6?dv/d:+(p<q))
  out.set(i*b+j*a,0,j*b-i*a)
 }
 return d+min(0,max(p,q))-o.r
}
export function foundations(land,bed){
 for(const home of cottages){
  const {x,z,w,d,nx,nz,eaves}=home,p=bed(x,z)
  const at=(u,v,h=0)=>V(x+nx*v+nz*u,p.y+h,z+nz*v-nx*u)
  const front=d-porch.depth+.153,back=-d-.11
  land.wall(at(0,(front+back)*.5),.045,eaves+.33,{house:true,nx,nz,w:w+.043,d:(front-back)*.5})
  for(const s of [-1,1]){
   land.wall(at(s*(w-.161),d+.049),.178,eaves,{post:true})
   land.wall(at(s*(porch.half+.072),front+.073),.091,porch.floor+porch.door,{post:true})
  }
  const centres=porch.stair.map(([h,v,width,depth])=>[v+depth*.5,h,width*.5])
  centres.push([porch.lip,porch.floor,w+.235])
  const stair={edge:at(0,d),nx,nz,centres,spacing:centres[0][0]-centres[1][0]}
  const floor=(v,h,a,b)=>land.put('steps',{p:at(0,v,h),w:a*.5,d:b*.5,nx,nz,r:0,stair},x+nx*v,z+nz*v,a*.5*abs(nz)+b*.5*abs(nx),a*.5*abs(nx)+b*.5*abs(nz))
  floor(-.043,porch.floor,2*w+.53,2*(d+porch.lip+.043)).porch=true
  for(const [h,v,a,b] of porch.stair)floor(d+v,h,a,b)
 }
}

// Express the cottage steps in the coordinates of the approach. The
// kinematic body uses a continuous rise between the treads while the
// soles remain fixed to the real, discrete stones.
export function staircase(land,p){
 const items=land.get(p.x,p.z).steps
 if(!items.length)return null
 for(const {stair} of items){
  if(!stair)continue
  const {edge,nx,nz,centres,spacing}=stair
  const dx=p.x-edge.x,dz=p.z-edge.z
  const u=abs(dx*nz-dz*nx),v=dx*nx+dz*nz
  const first=centres[0],last=centres.at(-1)
  if(u>first[2]+.143||v>first[0]+1.038||v<last[0]-.876||p.y<edge.y-.614||p.y>(stair.high??edge.y)+.614)continue
  const gap=max(v-first[0],last[0]-v)
  const weight=clamp((.973-gap)/.728)*clamp((first[2]+.163-u)/.264)
  let y=edge.y,h=0
  for(const [x,rise] of centres){
   y+=(rise-h)*clamp(.5+(x-v)/spacing)
   h=rise
  }
  return {weight,spacing,nx,nz,y,approach:v}
 }
 return null
}

// Sample the upper skin of the actual knotted roots where the walk meets
// the trunk. Keep the samples local to each tree, away from moving boughs.
export class RootBed{
 constructor(p,r,form,first){
  const n=this.n=Math.ceil(2*r/.046)+2
  this.x=p.x-.5*(n-1)*.046;this.z=p.z-.5*(n-1)*.046
  const samples=this.buf=new Float32Array(n*n)
  samples.fill(-1000)
  const {p:v,f}=form
  for(let i=first;i<f.length;i+=3){
   const a=f[i]*3,b=f[i+1]*3,c=f[i+2]*3
   const x=(v[a]-this.x)/.046,z=(v[a+2]-this.z)/.046
   const ax=(v[b]-this.x)/.046,az=(v[b+2]-this.z)/.046
   const bx=(v[c]-this.x)/.046,bz=(v[c+2]-this.z)/.046
   const dx=ax-x,dz=az-z,ex=bx-x,ez=bz-z
   const area=dx*ez-dz*ex
   if(abs(area)<.00001||min(v[a+1],v[b+1],v[c+1])>p.y+2.25)continue
   const left=max(0,Math.ceil(min(x,ax,bx))),right=min(n-1,floor(max(x,ax,bx)))
   const start=max(0,Math.ceil(min(z,az,bz))),end=min(n-1,floor(max(z,az,bz)))
   for(let j=start;j<=end;j++)for(let k=left;k<=right;k++){
    const u=((k-x)*ez-(j-z)*ex)/area,t=((j-z)*dx-(k-x)*dz)/area
    if(u>=0&&t>=0&&u+t<=1){
     const y=(1-u-t)*v[a+1]+u*v[b+1]+t*v[c+1]
     samples[j*n+k]=max(samples[j*n+k],y)
    }
   }
  }
 }
 top(x,z,base){
  const u=(x-this.x)/.046,v=(z-this.z)/.046
  if(u<0||v<0||u>=this.n-1||v>=this.n-1)return base
  const a=floor(u),b=floor(v),i=b*this.n+a,n=this.n,q=this.buf
  return mix(mix(max(base,q[i]),max(base,q[i+1]),u-a),mix(max(base,q[i+n]),max(base,q[i+n+1]),u-a),v-b)
 }
}

const norm=V(),axes=Array.from({length:12},(_,k)=>[Math.cos(k*Math.PI/6),Math.sin(k*Math.PI/6)])
function respond(p,v,x,z,d){
 p.x+=x*d;p.z+=z*d
 const dot=min(0,v.x*x+v.z*z)
 v.x-=dot*x;v.z-=dot*z
}
export function collide(cell,p,v,r,ground,dt=0){
 for(const block of cell.blocks){
  if(p.y>block.top-.04||p.y+1.16<block.p.y-.5)continue
  if(block.outcrop){
   const foot=p.y+(ground?.243:v.y>0?.043:.174)
   if(foot>=block.top)continue
   const gap=wallGap(block,p.x,p.z,norm,foot)
   if(gap<r)respond(p,v,norm.x,norm.z,r-gap)
   continue
  }
  const d=wallGap(block,p.x,p.z,norm,p.y+.577)
  if(!block.taper){
   if(d<r)respond(p,v,norm.x,norm.z,r-d)
  }else if(d<r+.682){
   // During a fast downward catch the feet can meet a wider part of
   // the trunk in a single frame. Include the approaching vertical slice.
   const end=p.y+(ground?0:v.y*dt)
   const pad=ground?r+.107:r+.163
   if(d<pad)respond(p,v,norm.x,norm.z,pad-d)
   const head=wallGap(block,p.x,p.z,norm,end+.969)
   if(head<pad-.015)respond(p,v,norm.x,norm.z,pad-.015-head)
   const thigh=wallGap(block,p.x,p.z,norm,end+.329)
   if(thigh<pad)respond(p,v,norm.x,norm.z,pad-thigh)
   const foot=wallGap(block,p.x,p.z,norm,end+.127)
   if(foot<pad-.008)respond(p,v,norm.x,norm.z,pad-.008-foot)
  }
 }
 // Step onto a low root. Push the legs tangent to a higher buttress.
 for(const patch of cell.beds){
  const h=p.y+(ground?.243:v.y>0?.041:.17)
  const pad=.129
  for(const [dx,dz] of axes){
   if(patch.top(p.x+dx*pad,p.z+dz*pad,p.y)<h)continue
   let start=0,end=pad
   for(let t=0;t<4;t++){
    const d=(start+end)*.5
    if(patch.top(p.x+dx*d,p.z+dz*d,p.y)<h)start=d
    else end=d
   }
   respond(p,v,-dx,-dz,pad-start)
  }
 }
}

