// Ink the static part of the survey once, after the world is built.
// The contour marks, the flooded channels, the trail network and the
// courtyards are all taken from the playable terrain in world metres.
import {TAU,min,max,sin,cos,clamp,rand,ramp} from './math.js'
import {paths,floorWater} from './play/land.js'

const left=-88,top=-143,width=512,height=240,resolution=5
function paper(w,h){
 const canvas=document.createElement('canvas')
 canvas.width=w;canvas.height=h
 return canvas.getContext('2d',{alpha:true})
}
function disc(g,x,y,r,colour){
 g.fillStyle=colour;g.beginPath();g.arc(x,y,r,0,TAU);g.fill()
}
function roads(g){
 const ink=new Path2D()
 for(const path of paths){
  ink.moveTo(...path[0])
  for(let i=1;i<path.length-1;i++){
   const [x,z]=path[i],[u,v]=path[i+1]
   const [a,b]=path[i-1]
   ink.lineTo(.782*x+.218*a,.782*z+.218*b)
   ink.quadraticCurveTo(x,z,.782*x+.218*u,.782*z+.218*v)
  }
  ink.lineTo(...path.at(-1))
 }
 g.lineCap='round';g.lineJoin='round'
 for(const [w,c] of [[2.37,'#173332'],[1.97,'#758676'],[1.56,'#acb19d']]){
  g.strokeStyle=c;g.lineWidth=w;g.stroke(ink)
 }
}
function village(g,l){
 for(const a of l.blocks){
  if(!a.house||!a.w||!a.d)continue
  g.save();g.translate(a.p.x,a.p.z);g.rotate(-Math.atan2(a.nx,a.nz))
  const {w,d}=a
  g.fillStyle='#153332';g.fillRect(-w-.2,-d-.22,2*w+.73,2*d+1.01)
  g.fillStyle='#b9ac8c';g.fillRect(-w,-d,2*w,2*d)
  g.fillStyle='#837969';g.fillRect(-w,0,2*w,d)
  g.fillStyle='#d5c9a9';g.fillRect(-w,-.095,2*w,.19)
  g.restore()
 }
 for(const a of l.steps)if(a.stair){
  g.save();g.translate(a.p.x,a.p.z);g.rotate(-Math.atan2(a.nx,a.nz))
  g.fillStyle='#e2d4b8';g.fillRect(-a.w,-.15,2*a.w,.344)
  g.fillStyle='#776e60';g.fillRect(-a.w,-.14,2*a.w,.147)
  g.restore()
 }
}
// Half-metre samples are enough to draw the water's edge. The drawn
// roads and roofs are sharper so they remain legible as the map turns.
function relief(l){
 const w=2*width,h=2*height,land=paper(w,h),high=paper(w,h)
 const ground=land.createImageData(w,h),flood=high.createImageData(w,h)
 const d=ground.data,a=flood.data
 const z0=new Float32Array(w*h),depth=new Float32Array(w*h)
 for(let row=0;row<h;row++)for(let col=0;col<w;col++){
  const i=row*w+col,x=left+col*.5,z=top+row*.5
  const tile=l.groundTiles.get(2048*Math.floor(z/32)+Math.floor(x/32))
  const y=z0[i]=tile?l.soil(x,z):8
  depth[i]=z> -82&&z<41&&x> -47&&x<304?floorWater(x,z,.04)-y:-99
 }
 for(let i=0;i<z0.length;i++){
  const j=4*i,y=z0[i],t=depth[i],u=z0[i-1]??y,v=z0[i-w]??y
  const relief=clamp(16*(y-u+y-v),-12,9)
  const x=i%w,z=Math.floor(i/w)
  const tone=relief+4.3*sin(.039*x+.061*z)*sin(z*.033)+2.4*sin(y*1.17+.015*x)*cos(y*.319+z*.098)
  if(t>0){
   const f=ramp(.57,.0,t)
   d[j]=28+34*f;d[j+1]=75+47*f;d[j+2]=92+43*f
   if(depth[i-1]<0||depth[i-w]<0||depth[i+1]<0||depth[i+w]<0){
    d[j]=120;d[j+1]=163;d[j+2]=156
   }
  }else{
   d[j]=50+tone;d[j+1]=78+tone;d[j+2]=65+tone*.8
   if(t> -1.32&&left+(i%w)*.5>48){
    a[j]=55;a[j+1]=113;a[j+2]=130;a[j+3]=221
   }
  }
  d[j+3]=255
 }
 land.putImageData(ground,0,0);high.putImageData(flood,0,0)
 return {base:land.canvas,rise:high.canvas,z0,depth}
}
// Interpolate the elevation crossing on each edge. At map scale these
// fine rings let a player see which side of a trail is uphill.
function contours(g,z0,depth){
 const w=2*width,h=2*height,lines=new Path2D(),current=new Path2D()
 for(let row=1;row<h;row++)for(let col=1;col<w;col++){
  const i=row*w+col,wet=depth[i]>.14
  const p=wet?depth:z0,gap=wet?.66:2.1
  const a=p[i-w-1],b=p[i-w],c=p[i],d=p[i-1]
  const z=Math.ceil(min(a,b,c,d)/gap)*gap
  if(z>=max(a,b,c,d)||max(a,b,c,d)-min(a,b,c,d)>2.23)continue
  const line=wet?current:lines
  const x0=left+(col-1)*.5,z1=top+(row-1)*.5
  let next=false
  const point=(u,v)=>{
   if(next)line.lineTo(x0+.5*u,z1+.5*v)
   else line.moveTo(x0+.5*u,z1+.5*v)
   next=!next
  }
  if((a>z)!==(b>z))point((z-a)/(b-a),0)
  if((b>z)!==(c>z))point(1,(z-b)/(c-b))
  if((d>z)!==(c>z))point((z-d)/(c-d),1)
  if((a>z)!==(d>z))point(0,(z-a)/(d-a))
 }
 g.lineWidth=.117;g.strokeStyle='#cbe0ae36';g.stroke(lines)
 g.lineWidth=.099;g.strokeStyle='#c9f9e555';g.stroke(current)
}
export function groundMap(l){
 const g=paper(width*resolution,height*resolution)
 const {base,rise,z0,depth}=relief(l)
 g.drawImage(base,0,0,g.canvas.width,g.canvas.height)
 g.scale(resolution,resolution);g.translate(-left,-top)
 contours(g,z0,depth)
 const r=rand(481)
 for(const tree of l.trunks){
  const {p,r:radius}=tree
  const size=clamp(radius*1.72,.47,3.54)
  disc(g,p.x+.43,p.z+.59,size*1.061,'#102e2e77')
  disc(g,p.x,p.z,size,'#193d35d1')
  for(let j=0;j<5;j++){
   const t=TAU*j/5+r(-.32,.32),arm=.55*size
   disc(g,p.x+cos(t)*arm,p.z+sin(t)*arm,size*r(.49,.67),j>1?'#42604e95':'#274c4094')
  }
  disc(g,p.x-.08,p.z-.166,size*.394,'#5272549e')
 }
 roads(g)
 for(const {p,r} of l.trunks)disc(g,p.x,p.z,clamp(r,.181,1.52),'#142d29c4')
 // A sunken courtyard and a small, raised ring are visible from the path.
 disc(g,l.home.x,l.home.z,2.035,'#c1b893')
 disc(g,l.home.x,l.home.z,1.3,'#8e9076')
 disc(g,l.home.x,l.home.z,1.06,'#cac19d')
 village(g,l)
 return {draw(ctx,x,z,r,water){
  const sx=x-left-r,sy=z-top-r,d=r*2
  ctx.drawImage(g.canvas,sx*resolution,sy*resolution,d*resolution,d*resolution,-r,-r,d,d)
  if(water>.071&&x+r>62&&x-r<310){
   ctx.globalAlpha=ramp(.042,.944,water)
   ctx.drawImage(rise,2*sx,2*sy,2*d,2*d,-r,-r,d,d)
   ctx.globalAlpha=1
  }
 }}
}

