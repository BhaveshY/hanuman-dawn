import {V,UP,PI,TAU,sin,cos,min,max,rand,clamp,tint,scaled,mix,ramp} from '../math.js'
import {RolledBark} from '../play/rolled-bark.js'
import {Sapwood} from '../play/sapwood.js'
import {Bark} from '../play/bark.js'
import {whorl} from './leaf.js'
import {splitBark} from './wood.js'

// A strangler root has a woody core, spiralling aerial roots, new
// growth and a fan of tendrils over the branch. Each of the eight
// approaches uses its own height, inclination and measured edge.
export function braids(set){
 const r=rand(1237)
 for(const o of set.land.grips){
  const {foot,height:h,dir,cross,center,root,branch}=o
  const bark=set.form('sapling',foot,86,true),cord=set.form('bindings',foot,56,false)
  const base=bark.count,index=bark.f.length,start=cord.count,begin=cord.f.length
  const point=(u,x=0,z=0)=>center(foot.y+u).addScaledVector(cross,x).addScaledVector(dir,z)
  const rings=Math.ceil((h+.71)*10),rows=rings*2,sides=13
  const profile=Array.from({length:rings+1},(_,i)=>point(mix(-.67,h-.058,i/rings)))
  const hue=r.pick([0xe5bc87,0xdead7b,0xf5c797,0xe3b784])
  splitBark(bark,profile,v=>.127+.022*cos(v*5.438)+.056*ramp(.207,.036,v),hue,{rows,sides,amp:.067,moss:.31,seed:r(),tile:1.37})
  // Radial ridges merge into a broad knuckle just before the lip.
  const twist=r(0,TAU),tones=[0xd9a777,0xf7cf8e,0xc89b6d,0xedc290,0xf7d5a5,0xd1a87e]
  for(let i=0;i<6;i++){
   const phase=twist+i*TAU/6
   const shoot=[]
   for(let j=0;j<=rings;j++){
    const u=mix(-.58,h-.093,j/rings)
    const a=phase+u*1.52+.17*sin(2.78*u+i)
    const size=.139+.013*sin(2.3*u+i)+.061*ramp(.25,-.54,u)
    const v=point(u,size*cos(a),size*sin(a))
    if(u>h-.33)v.addScaledVector(dir,.061*ramp(h-.33,h-.091,u))
    shoot.push(v)
   }
   const width=r(.041,.062)
   splitBark(bark,shoot,v=>width*(1+.176*sin(v*13+i)+.157*ramp(.9,1,v)),tones[i],{sides:8,rows,moss:.31,tile:1.68,amp:.064,seed:phase,shade:.31})
  }
  // A continuous roll of bark turns up from the stem over the lip.
  // Sink each end *inside* its host and feather the far end into the wood.
  const roll=(u,v)=>{
   const a=TAU*u,t=cos(a),wrap=ramp(.125,0,v)
   const z=mix(-.22,o.depth,max(0,(v-.125)/.875))
   const rim=o.radiusAt(z)
   const width=rim*(1-.236*ramp(.174,-1,t))
   const p=o.seat(z,sin(a)*width)
   const fall=t>0?.021*(1-t)**4:.021-t*.298
   const rough=.0044*sin(u*TAU*7.0+v*3.13)+.0023*cos(u*TAU*11.0-v*5.2)
   p.y+=rough-fall
   p.addScaledVector(dir,.091*ramp(.06,-.222,z)*(1-t))
   if(wrap>0)p.lerp(point(h-.277,.107*sin(a),-.068*t),wrap)
   if(v>.944)p.y-=.107*ramp(.944,1,v)
   const groove=.34+.35*sin(a*8+v*4)+.213*cos(a*14-v*3)
   const tone=tint(0xe4c590,0xb18761,ramp(.03,.32,fall))
   return {p,c:tone.multiplyScalar(.827+.149*groove+.115*v),
    a:[.36+.19*groove,.68,0,0],uv:[u*1.35,v*1.14]}
  }
  const cusp=bark.f.length
  bark.grid(32,Math.ceil(24+o.depth*23),roll,true,true)
  branch.sapwood=new Sapwood(bark,cusp,bark.f.length)
  for(const s of [-1,1]){
   const fan=[
    point(h-.737,s*.126,-.034),point(h-.322,s*.149,-.072),
    o.seat(-.108,s*.139),o.seat(.152,s*.241),o.seat(.474,s*.269),o.seat(.841,s*.312)
   ]
   for(let j=2;j<fan.length;j++)fan[j].y-=j<4?.061:.079+(j-4)*.111
   splitBark(bark,fan,[.032,.059,.069,.083,.045,.02],0xb6966a,{sides:8,rows:24,moss:.75,seed:r()})
   // Fingers of wood hug the shoulder and carry the grain onto the host.
   for(const [a,w] of [[.186,.027],[.218,.041],[.271,.052],[.343,.037]]){
    const path=Array.from({length:17},(_,j)=>{
     const v=j/16
     const {p}=roll(.001+s*(a+.028*sin(6.11*v+a*30)),v)
     return p.addScaledVector(cross,-s*w*(.742+.32*cos(v*5.3+a)))
      .addScaledVector(UP,-.724*w-.077*ramp(.68,1,v))
    })
    splitBark(bark,path,v=>w*(.809+.248*sin(4.21*v)),s===1?0xe1b789:0xcfaa80,{sides:6,rows:24,moss:.54,notch:.616,seed:r()})
   }
  }
  // The last step bears on the smaller ridges too. Keep this surface
  // separate so a protruding fibre never steers basic locomotion.
  const ledge=new Sapwood(bark,cusp,bark.f.length)
  const pad=(z,x)=>{
   const p=o.seat(z,x)
   return ledge.top(p.x,p.z,root.y+.203)-root.y
  }
  // Match the pad at the last two fingers and the ball of the foot
  // to the loaded ridge. Store just the offsets after growing the tree.
  o.press={
   L:clamp(Math.max(pad(-.078,.145)-.047,pad(-.078,.153)-.048,
    pad(-.029,.210)-.052,pad(-.042,.227)-.045),-.012,.021),
   R:clamp(pad(-.093,-.139)-.038,-.006,.021),
   step:clamp(Math.max(pad(.01,-.184),pad(.024,-.186))-.058,-.006,.018)
  }
  // Wind each cord around the convex hull of the local bark. Fibres
  // bridge cracks under tension and turn tightly over a raised rib.
  const wood=new Bark(bark,base,index,rows,sides)
  const n=max(1,Math.round((h-.51)/1.07))
  for(let i=0;i<n;i++){
   const u=mix(.41,h-.57,n===1?.488:i/(n-1))
   const side=i%2?-1:1,phi=PI-side*1.097
   const count=36,ring=Array.from({length:count},(_,k)=>{
    const a=phi+TAU*k/count
    return cross.clone().multiplyScalar(sin(a)).addScaledVector(dir,cos(a))
   })
   const at=(k,level,d)=>point(level).addScaledVector(ring[k%count],d)
   const fitAt=y=>{
    const p=point(y)
    const cut=ring.map(q=>max(.128,wood.cut(p,q.x,q.z,.315)))
    const plane=ring.map(q=>max(...ring.map((r,j)=>r.dot(q)*cut[j]))+.0075)
    return ring.map(q=>min(...ring.map((r,j)=>plane[j]/max(.001,r.dot(q)))))
   }
   const dims=[fitAt(u-.033),fitAt(u),fitAt(u+.033)]
   const loop=(v,k)=>{
    const h=(v-1)*.021+.007*sin(2*TAU*k/count+v*.49)+.004*sin(TAU*k/count+u)*side
    const f=clamp(1+h/.033,.001,1.999),a=Math.floor(f)
    return at(k,u+h,mix(dims[a][k],dims[a+1][k],f-a)+.003*cos(TAU*k/count*3+u))
   }
   for(let turn=0;turn<3;turn++){
    const line=ring.map((q,k)=>loop(turn,k))
    const bright=[0xb4471f,0xeb7926,0xffbd3d][turn]
    cord.sweep(line,v=>.0108+.001*sin(v*37), (a,v)=>scaled(bright,.814+.193*cos(TAU*2*a+v*64)),
      {sides:7,rows:count,tile:4,closed:true})
   }
   const knot=loop(1,0).addScaledVector(ring[0],.014)
   const left=V().crossVectors(UP,ring[0])
   cord.oval(knot,[.025,.032,.024],0xd35a17,{cols:8,rows:6})
   for(const j of [1,-1]){
    const anchor=knot.clone().addScaledVector(left,j*.009)
    const t=anchor.clone().addScaledVector(ring[0],.025).addScaledVector(left,j*.029)
    t.y-=.093+j*.025
    const color=j>0?0xf59925:0xe4581b
    cord.sweep([anchor,t.clone().lerp(anchor,.54).addScaledVector(ring[0],.022),t],v=>.009-.005*v,color,{rows:6,sides:5})
    cord.oval(t,[.009,.013,.009],color,{cols:5,rows:4})
   }
   const tip=loop(2,Math.floor(count*.71))
   whorl(set.form('newLeaf',tip,46,false),tip,ring[Math.floor(count*.71)].clone(),r,.258,[0x97ba28,0x6da132,0xe8c948],5,.76)
  }
  // Include all the exposed cellulose, ties and knots in the horizontal
  // intersection, retaining their individual material batches for drawing.
  const v=bark.count-base
  const soup={p:bark.p.slice(3*base).concat(cord.p.slice(3*start)),
   f:bark.f.slice(index).map(k=>k-base).concat(cord.f.slice(begin).map(k=>k-start+v))}
  soup.count=soup.p.length/3
  const shape=new Bark(soup,0,0,rows,sides)
  shape.center=center
  o.stem.shape=shape
  o.roll=new RolledBark(o)
 }
}
