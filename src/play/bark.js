import {V,PI,sin,cos,min,max,sqrt,abs,hypot,floor,mix,clamp,forward,direction,flat,ramp} from '../math.js'

// Horizontal slices of the exact triangles used to draw a trunk. The
// radii, twist, buttresses and seams come from the bark geometry itself.
// Instances share the local section and carry their own world transform.
export class BarkSurface{
 constructor(form,first,start){
  this.xyz=new Float32Array(form.p.slice(first*3))
  const idx=this.idx=new Uint16Array(form.f.length-start)
  const n=this.xyz.length/3
  for(let i=0;i<idx.length;i++){
   const j=form.f[start+i]-first
   if(j<0||j>=n||j>65535)throw Error('Trunk outside mesh')
   idx[i]=j
  }
 }
 sections(low,high,step=.192){
  const p=this.xyz,idx=this.idx
  this.bottom=low;this.top=high;this.layer=step
  const buckets=Array.from({length:Math.ceil((this.top-this.bottom)/this.layer)+2},()=>[])
  for(let i=0;i<idx.length;i+=3){
   const a=idx[i],b=idx[i+1],c=idx[i+2]
   const u=p[3*a+1],v=p[3*b+1],w=p[3*c+1]
   const from=max(0,floor((min(u,v,w)-this.bottom)/this.layer)),to=min(buckets.length-1,floor((max(u,v,w)-this.bottom)/this.layer))
   for(let j=from;j<=to;j++)buckets[j].push(i)
  }
  this.bands=buckets.map(g=>new Uint32Array(g))
 }
 // Intersect a horizontal ray with the double-sided triangle soup. The
 // supplied centre may be offset tangentially to place fingers side by side.
 cut(p,dx,dz,maxDepth=1e3,bary=null){
  const xyz=this.xyz,idx=this.idx,y=p.y,x=p.x,z=p.z
  const group=this.bands[floor((y-this.bottom)/this.layer)]
  let d=-1
  if(!group)return d
  for(let k=0;k<group.length;k++){
   const i=group[k],a=3*idx[i],b=3*idx[i+1],c=3*idx[i+2]
   const ay=xyz[a+1]-y,by=xyz[b+1]-y,cy=xyz[c+1]-y
   if((ay>0&&by>0&&cy>0)||(ay<0&&by<0&&cy<0))continue
   const ax=xyz[a]-x,az=xyz[a+2]-z,bx=xyz[b]-x,bz=xyz[b+2]-z,cx=xyz[c]-x,cz=xyz[c+2]-z
   const u=dz*ax-dx*az,v=dz*bx-dx*bz,w=dz*cx-dx*cz
   const l=v*cy-w*by,m=w*ay-u*cy,n=u*by-v*ay
   if((l<-.0000007||m<-.0000007||n<-.0000007)&&(l>.0000007||m>.0000007||n>.0000007))continue
   const det=l+m+n
   if(abs(det)<1e-8)continue
   const t=(dx*(l*ax+m*bx+n*cx)+dz*(l*az+m*bz+n*cz))/det
   if(t>d&&t<=maxDepth){
    d=t
    if(bary){bary.i=i;bary.x=l/det;bary.y=m/det;bary.z=n/det}
   }
  }
  return d
 }
}
export class Bark extends BarkSurface{
 constructor(form,first,start,rows,sides){
  super(form,first,start)
  this.forks=[]
  const centers=this.axis=new Float32Array((rows+1)*3)
  const p=this.xyz
  for(let j=0;j<=rows;j++){
   let x=0,y=0,z=0
   for(let i=0;i<sides;i++){
    const k=3*((sides+1)*j+i)
    x+=p[k];y+=p[k+1];z+=p[k+2]
   }
   centers[3*j]=x/sides;centers[3*j+1]=y/sides;centers[3*j+2]=z/sides
  }
  this.bottom=centers[1];this.top=centers.at(-2)
  this.rows=rows
  this.sections(this.bottom,this.top,max(.192,(this.top-this.bottom)/(rows*3)))
 }
 center(h,p){
  const q=this.axis
  let a=0,b=this.rows
  while(b-a>1){
   const m=(a+b)>>1
   if(q[m*3+1]<=h)a=m;else b=m
  }
  a*=3;b*=3
  const k=clamp((h-q[a+1])/max(.001,q[b+1]-q[a+1]))
  return p.set(mix(q[a],q[b],k),h,mix(q[a+2],q[b+2],k))
 }
}
export class Trunk{
 constructor(land,hull,p,r,top,kind='tree',instance=null){
  this.shape=hull;this.p=p;this.r=r;this.kind=kind
  const {yaw=0,width=1,height=1}=instance||{}
  this.yaw=yaw;this.width=width;this.height=height
  this.offset=instance?p:V()
  this.s=sin(yaw);this.c=cos(yaw)
  this.minY=max(p.y,hull.bottom*height+this.offset.y+.028)
  this.top=min(top,hull.top*height+this.offset.y-.22)
  this.id=land?.trunks.length??-1;this.boughs=[];this.overhang=[]
  if(!land)return
  this.bottom=p.y
  const seek=r*2.08+(kind==='pillar'?4.47:kind==='ancient'?12:3.37)
  land.put('trunks',this,p.x,p.z,seek)
 }
 world(p){
  const x=p.x,z=p.z
  p.x=(x*this.c+z*this.s)*this.width+this.offset.x
  p.z=(z*this.c-x*this.s)*this.width+this.offset.z
  p.y=p.y*this.height+this.offset.y
  return p
 }
 center(y,q=V()){
  return this.world(this.shape.center((y-this.offset.y)/this.height,q))
 }
 bark(theta,y,across=0,limit=1e3,q=V(),bary=null){
  const a=theta-this.yaw,dx=sin(a),dz=cos(a)
  this.shape.center((y-this.offset.y)/this.height,q)
  q.x-=dz*across/this.width;q.z+=dx*across/this.width
  const depth=this.shape.cut(q,dx,dz,limit/this.width,bary)
  if(this.root&&y<=this.root.top&&y>=this.root.bottom){
   // The trunk repeats in its own local frame. The roots grow
   // individually against the real hillside, in world coordinates.
   this.world(q)
   const x=dx*this.c+dz*this.s,z=dz*this.c-dx*this.s
   const near=max(this.root.cut(q,x,z,limit),depth*this.width)
   if(near<.012)return null
   q.x+=near*x;q.z+=near*z
   return q
  }
  if(depth<.012)return null
  q.x+=depth*dx;q.z+=depth*dz
  return this.world(q)
 }
 anchor(angle,y,side=0){
  const center=this.center(y),base=this.bark(angle,y)
  const radius=base?max(.073,flat(center,base)):this.r
  if(!side&&base)return base
  // Follow the circumference, including small palms that a child can hug.
  const phi=angle-clamp(side/radius,-1.03,1.03)
  const p=this.bark(phi,y,0,radius+.179)
  return p||this.bark(phi,y)||center.add(forward(phi,radius))
 }
 // Resolve the tangent plane over the pad, not a single facet normal.
 // Fingers straddle grooves and bare toes meet the bark on the near ridge.
 fit(contact,isHand){
  const {p,angle}=contact,side=forward(angle-PI*.5),out=forward(angle)
  const width=isHand?.049:.044
  const height=isHand?.055:.031
  const taps=[]
  function d(tree,x,y){
   const c=tree.center(p.y+y)
   const offset=(p.x-c.x)*side.x+(p.z-c.z)*side.z+x
   const reach=(p.x-c.x)*out.x+(p.z-c.z)*out.z
   const q=tree.bark(angle,p.y+y,offset,reach+.107)
   if(!q)return -.027
   const z=(q.x-p.x)*out.x+(q.z-p.z)*out.z
   taps.push([x,y,z])
   return z
  }
  const left=d(this,width,0),right=d(this,-width,0)
  const up=d(this,0,height),down=d(this,0,-height)
  const u=clamp((left-right)/width*.5,-1.27,1.27)
  const v=clamp((up-down)/height*.5,-1.26,1.26)
  if(isHand){
   d(this,.033,.036)
   d(this,-.033,.036)
   // Include the heel of the hand. A binding just below the five
   // central taps can otherwise pass through the base of the wrist
   // as the elbow opens. The wrist narrows towards the forearm.
   if(this.kind==='braid'){
    for(const x of [-.023,0,.023]){
     d(this,x,.062)
     d(this,x,-.059)
     d(this,x,-.073)
    }
   }
  }
  let ridge=0
  for(const [x,y,z] of taps)ridge=max(ridge,z-u*x-v*y)
  const n=out.clone().addScaledVector(side,-u).setY(-v).normalize()
  contact.p.addScaledVector(out,min(.06,ridge*.891))
  contact.n=n
  return contact
 }
 radius(angle,y){
  const q=this.bark(angle,y)
  return q?flat(this.center(y),q):this.r
 }
}
export function attachTree(land,origin,preset,r,height,type='tree',instance){
 const tree=new Trunk(land,preset,origin,r,height,type,instance)
 // Use the nearest stem only. Multiple giants can share a grid cell.
 for(const b of land.get(origin.x,origin.z).blocks){
  if(b.tree&&flat(b.p,origin)<.065&&abs(b.p.y-origin.y)<.22&&!b.stem){
   b.stem=tree
   if(type==='tree'||type==='palm'||type==='pillar'){
    b.taper=true
    b.top=tree.top+.41
   }
  }
 }
 return tree
}
export function trunkAt(land,p,move=null,reach=.47){
 let best=null,score=-Infinity
 for(const tree of land.get(p.x,p.z).trunks){
  if(p.y<tree.minY-.62||p.y>tree.top-.19)continue
  const y=p.y+.74
  const ctr=tree.center(y),range=flat(ctr,p)
  if(range<.03||range>tree.r*2.54+reach+.83)continue
  const angle=direction(ctr,p),surface=tree.bark(angle,y)
  if(!surface)continue
  const gap=range-flat(surface,ctr)
  if(gap>reach||gap<-.52)continue
  const alignment=move?-move.dot(forward(angle)):0
  const priority=-abs(gap-.23)+.28*alignment
  if(priority>score){
   score=priority;best={tree,angle,gap,surface,alignment}
  }
 }
 return best
}

// The last hand to meet the trunk in flight can immediately carry
// weight. Use precisely the same patch for a brace and the first hold.
export function catchPalm(near,y,yaw,ground,sign){
 const {tree,angle,gap,alignment}=near
 const side=sin(angle+PI-yaw)*sign
 // Give a runner time to lift an arm. Passing sideways needs much
 // less preparation than coming at a trunk with a full head of steam.
 const start=(ground?.771:.882)-.052*sign+.126*(near.closing||0)
 const k=ramp(start,.461,gap)*ramp(.079,.657,alignment+.543*side)*ramp(-.233,.392,alignment)
 if(k<.002)return
 const h=y+.781+.041*sign+(ground?-.01:.033)
 const point=tree.bark(angle,h,.144*sign)||tree.anchor(angle,h,.142*sign)
 const at=tree.fit({angle,p:point},true)
 at.arrival=k
 return at
}

// A branch shares the draw mesh with all instances of its species.
// Keep a small broad phase per tree. Only test actual upper faces when
// the query lies inside the possible landing strip.
export function saveFork(shape,f,first,tri,rows,sides,spray=false){
 const points=new Float32Array(f.p.slice(first*3))
 const indices=Uint16Array.from(f.f.slice(tri),i=>i-first)
 const rings=[]
 for(let j=0;j<=rows;j++){
  const p=V()
  for(let i=0;i<sides;i++){
   const k=3*((sides+1)*j+i)
   p.x+=points[k];p.y+=points[k+1];p.z+=points[k+2]
  }
  p.multiplyScalar(1/sides)
  let r=0
  for(let i=0;i<sides;i++){
   const k=3*((sides+1)*j+i)
   r+=Math.hypot(p.x-points[k],p.y-points[k+1],p.z-points[k+2])
  }
  rings.push({p,r:r/sides})
 }
 shape.forks.push({points:spray?null:points,indices:spray?null:indices,rings,spray})
}
export function topOfFork(tree,shape,x,z,cap,base,side=1){
 const X=(x-tree.offset.x)/tree.width,Z=(z-tree.offset.z)/tree.width
 const u=X*tree.c-Z*tree.s,v=X*tree.s+Z*tree.c
 const {points:q,indices}=shape
 let high=-Infinity
 for(let k=0;k<indices.length;k+=3){
  const ia=indices[k]*3,ib=indices[k+1]*3,ic=indices[k+2]*3
  const x0=q[ia]-u,x1=q[ib]-u,x2=q[ic]-u
  if(x0>0&&x1>0&&x2>0||x0<0&&x1<0&&x2<0)continue
  const z0=q[ia+2]-v,z1=q[ib+2]-v,z2=q[ic+2]-v
  const a=x1*z2-x2*z1,b=x2*z0-x0*z2,c=x0*z1-x1*z0
  if((a<0||b<0||c<0)&&(a>0||b>0||c>0))continue
  const d=a+b+c
  if(abs(d)<1.e-9)continue
  const y=(q[ia+1]*a+q[ib+1]*b+q[ic+1]*c)/d
  if(y*side>high)high=y*side
 }
 const h=high*tree.height*side+tree.offset.y
 if(side<0)return h
 return h>base&&h<=cap?h:-Infinity
}
export function growBoughs(land){
 for(const tree of land.trunks)for(const shape of tree.shape.forks){
  const path=shape.rings.map(({p,r})=>({p:tree.world(p.clone()),r:r*tree.width}))
  const rails=[],mask=[]
  let low=Infinity,hi=-Infinity,minX=Infinity,maxX=-Infinity,minZ=Infinity,maxZ=-Infinity
  let a=path[0].p,b=a
  for(let i=1;i<path.length;i++){
   const last=path[i-1],next=path[i]
   if(last.r<.039)break
   const p=last.p,q=next.p,dx=q.x-p.x,dz=q.z-p.z,d2=max(.000001,dx*dx+dz*dz)
   const r=max(last.r,next.r)*1.13
   const rail={p,q,dx,dz,d2,r}
   mask.push(rail)
   if(!shape.spray&&last.r>=.117&&next.r>=.083&&d2>.0004&&abs(q.y-p.y)<=1.59*sqrt(d2)){
    if(!rails.length)a=p
    b=q
    rails.push(rail)
   }
   low=min(low,p.y-r,q.y-r);hi=max(hi,p.y+r,q.y+r)
   minX=min(minX,p.x-r,q.x-r);maxX=max(maxX,p.x+r,q.x+r)
   minZ=min(minZ,p.z-r,q.z-r);maxZ=max(maxZ,p.z+r,q.z+r)
  }
  if(mask.length)tree.overhang.push({rails:mask,low,hi,minX,maxX,minZ,maxZ})
  if(!rails.length||flat(a,b)<.61)continue
  const o={a,b,tree,shape,rails,low,hi,minX,maxX,minZ,maxZ,fork:true,
   tailGrip:tree.r>=.55&&tree.top-tree.minY>=5&&rails[0].r>=.22,
   type:'limb',mat:'bark',r:rails[0].r,id:-(1+land.boughs.length)}
  tree.boughs.push(o)
  land.put('boughs',o,(minX+maxX)*.5,(minZ+maxZ)*.5,(maxX-minX)*.5,(maxZ-minZ)*.5)
 }
}
export function nearestBough(o,x,z){
 let closest=Infinity,u=0,rail
 for(const q of o.rails){
  const a=x-q.p.x,b=z-q.p.z
  const dist=clamp((a*q.dx+b*q.dz)/q.d2)
  const dx=a-dist*q.dx,dz=b-dist*q.dz,d=dx*dx+dz*dz
  if(d<closest){closest=d;u=dist;rail=q}
 }
 const gap=sqrt(closest),p=rail.p.clone().lerp(rail.q,u)
 return {p,gap,edge:gap-rail.r*.8,r:rail.r,rail,u}
}
export function foothold(o,x,z,cap=Infinity,pad=0,base=-Infinity){
 if(cap<o.low||base>=o.hi||x<o.minX-pad||x>o.maxX+pad||z<o.minZ-pad||z>o.maxZ+pad)return -Infinity
 const {p,gap,edge,r}=nearestBough(o,x,z)
 if(edge>pad)return -Infinity
 let h=topOfFork(o.tree,o.shape,x,z,cap,base)
 if(h===-Infinity&&pad>0&&gap>r*.38){
  const k=clamp((gap-pad)/gap,.0,.74)
  h=topOfFork(o.tree,o.shape,mix(p.x,x,k),mix(p.z,z,k),cap,base)
 }
 return h
}
// Distance to the timber, with a short vertical capsule for the body.
// The rails are taken from the centres and radii of the actual bark rings.
export function branchGap(branch,x,y,z,height=0){
 if(y>branch.hi+.81||y+height<branch.low-.81||x<branch.minX-.81||x>branch.maxX+.81||z<branch.minZ-.81||z>branch.maxZ+.81)return Infinity
 let nearest=Infinity
 for(const q of branch.rails){
  const u=x-q.p.x,v=z-q.p.z,w=y-q.p.y
  let k=clamp((u*q.dx+v*q.dz)/q.d2)
  const dy=q.q.y-q.p.y
  const lift=k*dy-w
  if(lift<0||lift>height)k=clamp((u*q.dx+v*q.dz+(w+(lift>0?height:0))*dy)/(q.d2+dy*dy))
  const h=k*dy-w
  const gap=hypot(u-k*q.dx,v-k*q.dz,h-clamp(h,0,height))-q.r*.87
  if(gap<nearest)nearest=gap
 }
 return nearest
}

export function amongForks(tree,p,h=0){
 let gap=Infinity
 for(const b of tree.overhang)gap=min(gap,branchGap(b,p.x,p.y,p.z,h))
 return gap
}
