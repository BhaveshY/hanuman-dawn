import {localCourt,shrine} from './court.js'
import {wallGap} from './footing.js'
import {cottages} from '../scale.js'
import {V,TAU,sin,cos,min,max,sqrt,abs,hypot,atan2,mix,clamp,gauss,ramp,rand,noise,flat,projectXZ,vec} from '../math.js'

export const HOME=V(0,0,0), TREE=V(335,6,6), GATE=V(21,0,-12)
export const POND={x:-19,z:-58,rx:14,rz:10,water:-1.45}
export const channel=x=>1.5+sin((x-86)*.046)*3.1+sin(x*.093)*1.62
export const width=x=>9.6+3.3*sin(x*.057)+5*ramp(164,193,x)+1.4*cos(x*.17)
export function bank(x,z){
 const a=abs(z-channel(x))-width(x)
 return max(a,66-x,x-301)
}
// The outer reserve keeps the forest clear of the old basin. Inside
// it two shallow spits and the lip of the folded bank shape the water.
export function basin(x,z){return (hypot((x-POND.x)/POND.rx,(z-POND.z)/POND.rz)-1)*11}
export function pond(x,z){
 const d=basin(x,z)
 if(d>8.5||d< -9)return d
 const edge=.74*sin(x*.53+z*.27)+.86*cos(z*.59-x*.16)+2.42*(noise(x*.215+23,z*.227-6)-.5)
 const rough=.97*(noise(x*.56,z*.58)-.5)
 const flats=3.68*hill(x,z,-11.86,-51.18,3.55,3.86)+1.98*hill(x,z,-25,-63,3.11,4.23)
 const cove=1.647*hill(x,z,-28.3,-53,3.96,4.41)+1.57*hill(x,z,-9.6,-62,3.46,4.48)
 return d+(edge+rough+flats-cove+.468)*ramp(8.5,2.1,d)*ramp(-9,-5,d)
}
const hill=(x,z,a,b,w,h)=>gauss((x-a)/w,(z-b)/h)
// Bars of fine gravel in the lee of the first outcrop. The channel cut is
// oblique, so the first crossing starts well before the line of stones.
export function shallows(x,z){
 if(x<57||x>82||z< -24||z> -1)return 0
 const u=(x-68)*.837+(z+13)*.547
 const v=(z+13)*.837-(x-68)*.547
 return ramp(-9,-5,u)*ramp(10.47,6.83,u)*ramp(6.6,2.13,abs(v+.41*sin(.84*u)))
}
function shoal(x,z,y,mask){
 const u=(x-68)*.837+(z+13)*.547
 const v=(z+13)*.837-(x-68)*.547
 const flow=u+.43*sin(v*1.65)+.39*sin(x*.64+z*.51)
 const shelf=-.33-2.057*ramp(-8.57,.79,flow)-.203*ramp(.36,3.54,flow)+.199*ramp(4.41,7.88,flow)
 const gravel=(noise(x*.83,z*.64)-.5)*.083+.024*sin(v*3.1+u*.88)
 return mix(y,shelf+gravel+clamp(abs(v)/3)*.033,mask)
}
export function terrain(x,z){
 // No transition walls. The ridge, riverbed and root shelf are one height field.
 const wrinkle=noise(x*.19+27,z*.19+5)-.5
 const roll=noise(x*.048+61,z*.048+11)-.5
 const ruffle=.18*wrinkle+.81*roll
 if(x>303){
  const d=hypot(x-TREE.x,z-TREE.z)
  const rise=6.3+2.35*ramp(26,52,d)+ruffle
  const atRoot=mix(6,rise,ramp(16,30,d))
  return mix(4.6+ruffle,atRoot,ramp(303,320,x))
 }
 let y=0
 if(x<68){
  const distance=hypot(x*.75,z)
  const groves=.16*sin(x*.25+z*.13)+.18*sin(z*.213)+ruffle+.45*hill(x,z,-11,-26,13,9)
  y=groves*ramp(6.5,15,distance)
  const ridge=8.35*hill(x,z,34,-65,22,32)+3.6*hill(x,z,2,-86,34,11)
  const base=y+ridge+1.9*hill(x,z,-36,-57,8,18)
  const rim=pond(x,z)+roll*1.886
  y=mix(-3.64+ruffle*.58,base,ramp(-4.4,4.6,rim))
  if(rim<3.65&&rim> -3.2){
   const shelf=-1.674+.178*rim+.19*wrinkle
   const cove=hill(x,z,-29.4,-51.34,4.4,3.54)+hill(x,z,-7,-56,3.9,6.6)
   y=mix(y,shelf,.824*clamp(cove)*ramp(-3.2,-1.23,rim)*ramp(3.65,1.66,rim))
  }
  // A fan of silt at the edge of the reed bed. Both toes of the
  // wading crane need a nearly level shelf just below the surface.
  if(x> -25&&x< -19&&z< -65&&z> -70){
   const beach=hypot((x+21.89)*.693,z+67.292)
   y=mix(y,-1.69+.006*wrinkle,ramp(1.462,.574,beach))
  }
  y+=1.36*hill(x,z,41,-14,9,16)
  y+=ramp(52,70,-x)*7.3+ramp(97,118,-z)*7.3+ramp(12,44,z)*8.3
  // A low bank of laterite supports the broken end of the fallen tree.
  // Leave enough bark exposed for a jump, with a walkable slope on both
  // sides so a missed approach can be recovered from the orchard floor.
  if(x> -15&&x< -3&&z> -30&&z< -17){
   const along=clamp(((-x-6.19)*3.53+(-z-20.28)*3.84)/27.21)
   const edge=hypot(x+6.19+along*3.53,z+20.28+along*3.84)
   const bank=1.179+.854*ramp(0,1.01,along)+.14*wrinkle
   y+=max(0,bank-y)*ramp(4.35,1.09,edge+.44*roll)
  }
  y*=ramp(6,9,distance)
  if(z> -6.5&&x<26&&x> -28){
   for(const a of cottages){
    const dx=x-a.x,dz=z-a.z
    const gap=max(abs(dx*a.nz-dz*a.nx)-a.w,abs(dx*a.nx+dz*a.nz)-a.d)
    if(gap<2.8)y*=ramp(.82,2.8,gap)
   }
  }
 }
 if(x>43){
  const edge=bank(x,z)+.82*wrinkle
  // Dry banks sit above the flood crest. The western gorge overlooks both.
  const table=-.17+1.34*ruffle+1.12*hill(x,z,110,24,16,10)+4.78*hill(x,z,177,-24,24,19)+
     2.64*hill(x,z,211,-28,13,20)+.126*clamp(x-250,0,41)
  const bottom=-6.66+ruffle-.92*hill(x,z,207,-3,27,15)
  const bankHeight=mix(bottom,table,ramp(-4.6,5.9,edge))
  let ford=bankHeight+.13*max(0,abs(z)-33)**1.39
  ford-=5.87*hill(x,z,189,12.3,12.1,7.41)
  ford=mix(ford,4.6+ruffle,ramp(293,303,x))
  y=mix(y,ford,ramp(43,67,x))
  const bar=shallows(x,z)
  if(bar)y=shoal(x,z,y,bar)
  // Fine gravel banks up against the landward face of the first
  // launch stone. The near side makes a ramp and the far side is
  // still a drop into the wind channel.
  if(x>111&&x<119&&z>16&&z<26){
   const d=hypot((x-115.94)*.85,z-20.87)
   const top=.643+.029*wrinkle+.047*clamp(x-115.62,-1.7,1.3)
   const weight=ramp(4.41,1.457,d)*ramp(118.96,117.35,x)
   y+=max(0,top-y)*weight
  }
  // A cut into the slope under the stone stair leaves the lowest
  // tread flush with the road and lets wet earth bank against the sides.
  if(x>238&&x<253&&z< -29&&z> -44){
   const {u,v}=localCourt(x,z)
   const mask=ramp(4.772,3.319,abs(u))*ramp(-2,.749,v)*ramp(8.97,7.931,v)
   const terrace=min(.914,.218+max(0,shrine.edge-v-.94)*.312)
   y=mix(y,min(y,terrace),mask)
   y=mix(y,.218,mask*ramp(6.593,7.132,v)*ramp(3.233,1.951,abs(u)))
  }
  // The grazing hollow has a gently level patch, wide enough to kneel
  // with the fawn from any point on the bank.
  if(x>211&&x<221&&z< -21&&z> -31){
   const hollow=ramp(4.62,1.959,hypot(x-216.34,z+25.72))
   y=mix(y,2.66985+.019*wrinkle,hollow)
  }
 }
 return y
}
export const bed=(x,z)=>V(x,terrain(x,z),z)
export const cols=(p)=>[p.x,p.z]
export const floorWater=(x,z,rise=0)=>x<48?(pond(x,z)<4?POND.water:-99):(x>61&&x<304&&(bank(x,z)<5||shallows(x,z)>.03||hypot(x-189,z-13)<9)?-2.33+rise*1.38:-99)
export const groveRoad=[
 [0,0],[1.3,-4.8],[2.5,-8.4],[5.3,-13],[-1,-17],[-6,-19.2],[-7,-23],[-11,-26],[-8,-29],[1,-31],[7,-35],[4,-42],[0,-46],
]
export const raceRoad=[
 [1,-45],[-7,-44.3],[-16,-42],[-24,-44.2],[-31,-46.8],[-36.5,-52.7],[-39,-61],[-36,-67],[-28,-71],[-18,-71],[-10,-75.1],[-4,-78],[3,-76],[11,-69],[20,-66],[27,-70],[34,-65]
]
export const returnRoad=[[34,-65],[39,-61],[42,-55],[39,-49],[31,-42],[27,-37],[26,-26],[21,-16],[12,-12],[4,-7],[0,-2.5]]
export const breezeRoad=[[0,-2.5],[7,-5],[14,-6],[21,-12],[28,-15],[35,-14],[42,-11],[51,-11],[58,-17],[70,-16]]
export const southRoad=[[96,16],[100,21],[114,22],[121,19],[132,18],[139,18]]
export const northRoad=[[161,-16],[168,-18],[174,-21],[181,-23],[188,-22]]
export const rescueRoad=[[209,-24],[216,-26],[226,-27],[238,-23],[247,-20]]
export const fireRoad=[[214,-26],[222,-32],[236,-34],[248,-31],[256,-25],[262,-21]]
export const rootRoad=[[295,17],[304,19],[309,16],[313,9],[314,1],[311,-4],[310,-12]]
export const paths=[groveRoad,raceRoad,returnRoad,breezeRoad,southRoad,northRoad,rescueRoad,fireRoad,rootRoad,
 [[-14,4],[-8,2],[-3,1],[0,0],[4,2],[9,0]],[[1,-7],[-5,-10],[-12,-11],[-16,-16],[-13,-22],[-7,-23]],
 [[9,-14],[13,-20],[14,-26],[11,-30],[6,-34]],[[9,-18],[20,-19],[26,-26]],[[5,-43],[12,-46],[19,-48],[31,-42]]]
const segments=[]
for(const line of paths)for(let i=1;i<line.length;i++){
 const [x,z]=line[i-1],[x1,z1]=line[i],dx=x1-x,dz=z1-z
 segments.push({x,z,dx,dz,inv:1/(dx*dx+dz*dz),left:min(x,x1)-6,right:max(x,x1)+6,top:min(z,z1)-6,bottom:max(z,z1)+6})
}
export function pathDistance(x,z){
 let d=99
 for(const a of segments){
  if(x<a.left||x>a.right||z<a.top||z>a.bottom)continue
  const u=x-a.x,v=z-a.z,k=clamp((u*a.dx+v*a.dz)*a.inv)
  d=min(d,(u-a.dx*k)**2+(v-a.dz*k)**2)
 }
 return min(sqrt(d),hypot(x*.8,z*.95)-3.4)
}
export const photoAngle=Math.PI
const offset=(p,x,y,z)=>V(p.x+x,p.y+y,p.z+z)
function closest(a,b,x,z){
 const dx=b.x-a.x,dz=b.z-a.z,t=clamp(((x-a.x)*dx+(z-a.z)*dz)/(dx*dx+dz*dz||1))
 return {gap:hypot(x-a.x-dx*t,z-a.z-dz*t),t}
}
import {foothold,nearestBough} from './bark.js'
const cell=(x,z)=>Math.floor(x/9)+2048*Math.floor(z/9)
// Radial support and surface height are shared with the river mesh. Broad
// facets make each ledge recognisable from upstream as well as overhead.
export const rings=[0,.24,.46,.64,.749,.814,.88,.94,.98,1]
// Bedding planes give each river rock a few long edges, chipped corners,
// and a small pitch. These are shared with collision, footholds and wake.
function splitPlanes(o){
 const r=rand((o.id+7)*1439129)
 const az=r(0,TAU),count=r.int(4,7)
 const cuts=[]
 for(let i=0;i<count;i++){
  const t=az+(i+r(-.17,.17))*TAU/count
  cuts.push([sin(t),cos(t),r(.798,1.026)])
 }
 const n=min(o.rx,o.rz)>2?60:48
 const b=o.bedding={cuts,az,weight:r(.58,.93),wear:r(.08,.97),pitch:r(-.053,.052),n,step:TAU/n,s:sin(TAU/n)}
 const samples=[]
 for(let i=0;i<n;i++){
  const t=i*b.step
  samples.push({radius:outline(o,t),height:rings.map(rho=>crown(o,rho,t))})
 }
 samples.push(samples[0])
 b.samples=samples
 return b
}
// Intersect the ray with a straight segment of the actual cut edge.
// Interpolation in polar angle alone rounds over sharp chips in the rim.
function cutEdge(b,t){
 const a=t-TAU*Math.floor(t/TAU),i=min(b.n-1,Math.floor(a/b.step)),q=a-i*b.step
 return b.s/(sin(b.step-q)/b.samples[i].radius+sin(q)/b.samples[i+1].radius)
}
function capSurface(b,t,r){
 const a=t-TAU*Math.floor(t/TAU),i=min(b.n-1,Math.floor(a/b.step)),q=a-i*b.step
 const l=b.samples[i],h=b.samples[i+1]
 const w0=sin(b.step-q)/l.radius,w1=sin(q)/h.radius
 const right=r*w1/(w0+w1)
 let j=1
 while(j<rings.length-1&&r>rings[j])j++
 const outer=rings[j],inner=rings[j-1]
 const up=(r-inner)/(outer-inner)
 // Keep the diagonal used by Form.grid. Both triangles share the line
 // from the leading outside vertex to the trailing inside vertex.
 const outRight=min(up,right/outer)
 const inRight=inner?max(0,right-outRight*outer)/inner:0
 return l.height[j]*(up-outRight)+h.height[j]*outRight+l.height[j-1]*(1-up-inRight)+h.height[j-1]*inRight
}
export function outline(o,t){
 if(o.bedding?.samples)return cutEdge(o.bedding,t)
 if(o.stump||o.flat)return 1
 const a=t+o.id*2.399963
 const scallop=.067*sin(3*a+.76)+.051*cos(2*t-o.id*.37)+.032*sin(5*t+o.id*.73)+.024*cos(8*a+.27)
 if(!o.bedding)return 1+scallop
 const x=sin(t),z=cos(t),b=o.bedding
 let edge=1.137
 for(const [nx,nz,d] of b.cuts)edge=min(edge,d/max(.2,x*nx+z*nz))
 return mix(1,edge,b.weight)+scallop*.74+.017*sin(11*t-b.az)
}
export function crown(o,r,t){
 if(o.flat)return 0
 if(o.bedding?.samples)return capSurface(o.bedding,t,r)
 const edge=min(.162,min(o.rx,o.rz)*.11)
 if(o.bedding){
  const b=o.bedding,lip=ramp(.74,1,r)
  const tilt=b.pitch*sin(t+b.az)*r
  const crown=.044*r*r*(.88+b.wear)+edge*lip*(.37+.39*b.wear)
  return tilt-crown+r*(.024*sin(t*3-b.az)+.012*cos(5*t+.371*o.id))+.016*lip*sin(t*7+b.az)
 }
 return -edge*r*r+.023*r*sin(2*t+.67*o.id)+.021*r*cos(t*3-o.id*.43)
}
export function stoneFactor(o,x,z,pad=0){
 const a=(x-o.p.x)/(o.rx+pad),b=(z-o.p.z)/(o.rz+pad)
 return hypot(a,b)/outline(o,atan2(a,b))
}
export function stoneHeight(o,t,rise=0){
 return (o.amp??.24)*sin(t*TAU/(o.period||4)+o.phase)+(o.buoy??0)*rise
}
export class Land {
 constructor(){
  this.groundTiles=new Map();this.grid=new Map();this.rooms=[];this.steps=[];this.beds=[];this.trunks=[];this.boughs=[];this.blocks=[];this.grips=[];this.swings=[];this.streams=[];this.pieces=[];this.route=[];this.figs=[];this.mangoes=[];this.memories=[]
  this.rise=0;this.pulse=0;this.weather=0
  this.last=0;this.worldTime=0
 }
 get(x,z){return this.grid.get(cell(x,z))||empty}
 put(k,o,x,z,sx,sz=sx){
  this[k].push(o)
  const a=Math.floor((x-sx-1)/9),b=Math.floor((z-sz-1)/9)
  const hi=Math.floor((x+sx+1)/9),hj=Math.floor((z+sz+1)/9)
  for(let i=a;i<=hi;i++)for(let j=b;j<=hj;j++){
   const id=i+2048*j
   if(!this.grid.has(id))this.grid.set(id,{rooms:[],steps:[],beds:[],trunks:[],boughs:[],blocks:[],grips:[],swings:[],streams:[]})
   this.grid.get(id)[k].push(o)
  }
  return o
 }
 rock(point,rx=1,rz=rx,extra={}){
  const p=vec(point),o={p,rx,rz,type:'rock',mat:'stone',id:this.rooms.length,...extra}
  if(p.x>62&&!o.stump&&!o.flat)o.bedding=splitPlanes(o)
  return this.put('rooms',o,p.x,p.z,rx*1.24+.55,rz*1.24+.55)
 }
 log(a,b,r=.7,extra={}){
  a=vec(a);b=vec(b)
  const x=(a.x+b.x)*.5,z=(a.z+b.z)*.5
  return this.put('rooms',{a,b,r,type:'limb',mat:'bark',id:this.rooms.length,...extra},x,z,abs(a.x-b.x)*.5+r,abs(a.z-b.z)*.5+r)
 }
 timber(points,r=.84,extra={}){
  const path=points.map(vec)
  const parts=[]
  for(let i=1;i<path.length;i++)parts.push(this.log(path[i-1],path[i],typeof r==='number'?r:r[i-1],{...extra,hidden:true}))
  for(let i=0;i<parts.length;i++){
   // Adjacent caps share one slope. Extrapolate toward the next chord
   // through the overlap so a rising bough never creates a vertical step.
   parts[i].before=path[i-1]
   parts[i].after=path[i+2]
  }
  this.pieces.push({type:'limb',path,r,parts,...extra})
  return path
 }
 wall(point,r,h,opts={}){
  const p=vec(point)
  const nx=abs(opts.nx||0),nz=abs(opts.nz??1),w=opts.w||0,d=opts.d||0
  return this.put('blocks',{p,r,top:p.y+h,...opts},p.x,p.z,r+nz*w+nx*d+abs(opts.leanX||0),r+nz*d+nx*w+abs(opts.leanZ||0))
 }
 grip(foot,top,end,opts={}){
  foot=vec(foot);top=vec(top);end=vec(end)
  const g={type:'root',foot,top,end,rad:.14,id:this.grips.length,...opts}
  return this.put('grips',g,foot.x,foot.z,3.8)
 }
 swing(take,land,opts={}){
  take=vec(take);land=vec(land)
  const distance=flat(take,land),len=opts.len??Math.max(4.91,distance*.68)
  const dir=land.clone().sub(take);dir.y=0;dir.normalize()
  const pivot=take.clone().lerp(land,.5);pivot.y=Math.max(take.y,land.y)+len+1.12
  const v={type:'swing',take,land,pivot,dir,len,distance,id:this.swings.length,angle:0,...opts}
  return this.put('swings',v,pivot.x,pivot.z,len+5)
 }
 wind(p,end,r=2.24,extra={}){
  p=vec(p);end=vec(end)
  return this.put('streams',{p,end,r,id:this.streams.length,type:'wind',...extra},p.x,p.z,r+2)
 }
 fruit(point,foot,extra={}){
  const p=vec(point)
  const item={p,foot:vec(foot),type:'mango',id:this.mangoes.length,...extra}
  this.mangoes.push(item);return item
 }
 // Push against the exposed side of a slab. The foot may step on a lip
 // it can reach. Higher caps have to be cleared by a real jump. The wall
 // relaxes as the ankle rises past the bevel.
 constrainRocks(p,vel,margin,step){
  for(const o of this.get(p.x,p.z).rooms){
   if(o.banked){
    const t=projectXZ(p,o.a,o.b)
    const height=mix(o.a.y,o.b.y,t)-.127-p.y
    if(height<=step||height>2*o.r+1.11)continue
    const x=p.x-mix(o.a.x,o.b.x,t),z=p.z-mix(o.a.z,o.b.z,t),d=hypot(x,z)
    const reach=margin+(o.r+.046)*ramp(step-.17,step+.151,height)
    if(d>=reach||d<1e-5)continue
    const nx=x/d,nz=z/d
    p.x+=nx*(reach-d);p.z+=nz*(reach-d)
    const push=min(0,vel.x*nx+vel.z*nz)
    vel.x-=nx*push;vel.z-=nz*push
    continue
   }
   if(o.type!=='rock')continue
   const x=p.x-o.p.x,z=p.z-o.p.z
   if(abs(x)>o.rx*1.48+margin||abs(z)>o.rz*1.48+margin)continue
   const u=x/o.rx,v=z/o.rz,len=hypot(u,v)
   const theta=atan2(u,v)
   const height=o.p.y+(o.dy||0)+crown(o,1,theta)-p.y
   if(height<=step||len<.0001)continue
   const edge=outline(o,theta)
   const shoulder=ramp(step,step+.38,height)
   const limit=edge*(1+.139*shoulder)+(margin+.041)/min(o.rx,o.rz)
   if(len>=limit)continue
   const m=limit/len-1
   p.x+=x*m;p.z+=z*m
   const nx=u/o.rx,nz=v/o.rz
   const push=min(0,(vel.x*nx+vel.z*nz)/(nx*nx+nz*nz))
   vel.x-=nx*push;vel.z-=nz*push
  }
 }
 edge(o,x,z){
  if(o.fork)return nearestBough(o,x,z).edge
  if(o.type==='rock')return (stoneFactor(o,x,z)-1)*min(o.rx,o.rz)
  return closest(o.a,o.b,x,z).gap-o.r
 }
 platform(o,x,z,pad=0){
  if(o.sill)return o.height(x,z,pad)
  if(o.fork)return foothold(o,x,z,Infinity,pad)
  if(o.type==='rock'){
   const u=(x-o.p.x)/o.rx,v=(z-o.p.z)/o.rz,d=u*u+v*v
   if(d>(1.21+pad/min(o.rx,o.rz))**2)return -Infinity
   const t=atan2(u,v),r=sqrt(d)/outline(o,t)
   return r<=1+pad/min(o.rx,o.rz)?o.p.y+crown(o,min(1,r),t)+(o.dy||0):-Infinity
  }
  const {t,gap}=closest(o.a,o.b,x,z)
  if(gap>o.r+pad)return -Infinity
  const h=t===0&&o.before?mix(o.before.y,o.a.y,projectXZ({x,z},o.before,o.a)):
   t===1&&o.after?mix(o.b.y,o.after.y,projectXZ({x,z},o.b,o.after)):mix(o.a.y,o.b.y,t)
  return h-min(o.r*.23,.13)*(gap/o.r)**2
 }
 footing(x,z,y,cap,pad){
  const cell=this.get(x,z)
  for(const o of cell.steps){
   if(o.p.y>cap||o.p.y<=y)continue
   if(wallGap(o,x,z)<min(.033,pad))y=o.p.y
  }
  for(const o of cell.blocks){
   if(!o.outcrop||o.top<y)continue
   const h=o.outcrop.top(x,z,y)
   if(h<=cap)y=h
  }
  for(const b of cell.beds){
   const h=b.top(x,z,y)
   if(h<=cap)y=h
  }
  return y
 }
 // Read the two actual faces of the same quad seen in WebGL. At
 // seams the high resolution tile already carries the coarse side's
 // interpolation. Retain the analytic surface for offline layout.
 soil(x,z){
  const ix=Math.floor(x/32),iz=Math.floor(z/32)
  const tile=this.groundTiles.get(2048*iz+ix)
  if(!tile)return terrain(x,z)
  const {p,n}=tile,u=n*(x/32-ix),v=n*(iz+1-z/32)
  const i=min(n-1,Math.floor(u)),j=min(n-1,Math.floor(v))
  const row=3*(n+1),k=3*i+row*j+1
  const dx=u-i,dz=v-j
  const b=p[k+3],d=p[k+row]
  if(dx+dz<=1)return (1-dx-dz)*p[k]+dx*b+dz*d
  return (dx+dz-1)*p[k+row+3]+(1-dx)*d+(1-dz)*b
 }
 // The rounded support is a broad estimate. At a cut end, around
 // neighbouring stems or under a heel, ask the actual wood. Carry the
 // same surface through consecutive pieces, including their overlap.
 timberTop(o,x,z,pad=0){
  const ideal=this.platform(o,x,z,pad)
  if(ideal===-Infinity||!o.sapwood)return ideal
  const support=o.sapwood.top(x,z,ideal+.227)
  if(support<ideal-.182)return -Infinity
  return support
 }
 surface(x,z,ceiling=999,pad=0){
  const base=this.soil(x,z)
  let y=this.footing(x,z,base,ceiling,pad),room=null
  for(const o of this.get(x,z).rooms){
   const h=this.timberTop(o,x,z,pad)
   if(h>ceiling||h<y)continue
   if(h===y){
    if(!o.sapwood||o.sapwood!==room?.sapwood)continue
    if(closest(o.a,o.b,x,z).gap>=closest(room.a,room.b,x,z).gap)continue
   }
   room=o;y=h
  }
  for(const o of this.get(x,z).boughs){
   const h=foothold(o,x,z,ceiling,pad,y)
   if(h>y){room=o;y=h}
  }
  const depth=floorWater(x,z,this.rise)-y
  const mat=depth>.025?'water':room?room.mat:y>base+.012?(this.get(x,z).steps.some(s=>s.p.y===y)||this.get(x,z).blocks.some(o=>o.outcrop&&o.outcrop.top(x,z)===y)?'stone':'bark'):pathDistance(x,z)<1.17?'dirt':'grass'
  return {y,mat,room,depth}
 }
 ground(x,z,cap=999,pad=0){
  let y=this.footing(x,z,this.soil(x,z),cap,pad)
  for(const o of this.get(x,z).rooms){
   const h=this.timberTop(o,x,z,pad)
   if(h<=cap&&h>y)y=h
  }
  for(const o of this.get(x,z).boughs){
   const h=foothold(o,x,z,cap,pad,y)
   if(h>y)y=h
  }
  return y
 }
 // Check each step along the actual approach. A curved log or a rise
 // in the trail can gain a metre without ever needing a jump.
 canWalk(a,b,depthLimit=.541){
  const n=max(1,Math.ceil(flat(a,b)/.147))
  let y=a.y
  for(let i=1;i<=n;i++){
   const x=mix(a.x,b.x,i/n),z=mix(a.z,b.z,i/n)
   const top=this.ground(x,z,y+.221,.046)
   if(top>y+.221||top<y-.27||floorWater(x,z,this.rise)>top+depthLimit)return false
   for(const o of this.get(x,z).blocks){
    if(o.top>top+.232&&o.p.y<top+1.12&&wallGap(o,x,z,null,top+.543)<.126)return false
   }
   y=top
  }
  return abs(y-b.y)<.234
 }
 advance(t,dt,rain=0){
  this.worldTime=t
  this.weather=rain
  for(const o of this.moving||[]){
   o.dy=stoneHeight(o,t,this.rise)
  }
 }
}
const empty={rooms:[],steps:[],beds:[],trunks:[],boughs:[],blocks:[],grips:[],swings:[],streams:[]}
export {offset}
