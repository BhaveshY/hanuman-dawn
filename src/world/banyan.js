import * as T from 'three'
import {V,UP,PI,TAU,sin,cos,min,max,abs,rand,ramp,mix,scaled,forward,direction,flat,vec,deltaAngle} from '../math.js'
import {bed,terrain,TREE,offset} from '../play/land.js'
import {side,breakFrame} from './set.js'
import {sleepingWings} from './roost.js'
import {upperGarden} from './upper-garden.js'
import {growScions} from './regrowth.js'
import {sideFigs} from './fig-sprays.js'
import {figRoots,suspended} from './fig-roots.js'
import {velvet} from './velvet.js'
import {maidenhair} from './maidenhair.js'
import {Bark,BarkSurface,Trunk,attachTree} from '../play/bark.js'
import {RootSupport,Sapwood} from '../play/sapwood.js'
import {splitBark,vines} from './wood.js'
import {cloudlet,whorl} from './leaf.js'

const point=(angle,y,d)=>V(335+d*sin(angle),y,6+d*cos(angle))
const core=(y)=>V(335,y,6)
const wood=[0xd9c8b7,0xeca875,0xf2bc87,0xbca996,0xd4bbaa,0xccb398]
const blues=[0x4d958c,0x579273,0x7b965d,0x648f81,0x578065,0x88af79]
const pos=(p,h)=>offset(p,0,h,0)

// Each arch bends away from the hollow and back again. Index the whole
// curve, then use the same height slice for running, climbing and camera.
function solidStem(land,p,shape,r,top,kind){
 const stem=new Trunk(land,shape,p,r,top,kind)
 const bounds=new T.Box3().setFromArray(shape.xyz)
 const center=bounds.getCenter(V()),half=bounds.getSize(V()).multiplyScalar(.5)
 const block={p:center.setY(shape.bottom),top:shape.top,r,tree:true,taper:true,stem,bounds}
 land.put('blocks',block,center.x,center.z,half.x,half.z)
 return stem
}

function rootBed(land,{xyz,idx}){
 // Only the flared feet are ground. A high braid directly above a foothold
 // would otherwise obscure the walkable face in the height query.
 const faces=[]
 let span=0
 for(let i=0;i<idx.length;i+=3){
  const a=idx[i],b=idx[i+1],c=idx[i+2]
  if(min(xyz[a*3+1],xyz[b*3+1],xyz[c*3+1])>12)continue
  faces.push(a,b,c)
  for(let k=i;k<i+3;k++){
   const j=idx[k]*3
   span=max(span,abs(xyz[j]-TREE.x),abs(xyz[j+2]-TREE.z))
  }
 }
 const bed=new RootSupport({xyz,idx:new Uint16Array(faces)},TREE.x,TREE.z,span)
 land.put('beds',bed,TREE.x,TREE.z,span)
}

function stalactites(set,p,r,n,span,height,reach=1){
 const f=set.form('root',p,81,false)
 for(let i=0;i<n;i++){
  const t=r(-span,span),d=r(-.2,.26)
  const k=height*r(.34,1.05),w=r(.016,.054)*reach
  const shade=scaled(r.pick([0xbd763e,0x8e622b,0x9d6943,0x6a4830,0x976937]),r(.61,1.27))
  const end=offset(p,t+d,-k,r(-.23,.25))
  const mid=offset(p,t-d,-k*r(.24,.68),r(-.19,.25))
  // Keep the landing and approach to a swinging root open. Aerial
  // roots that meet a well travelled crossing have shorter free ends.
  for(const s of set.land.swings){
   const landing=flat(s.land,mid)<2.33,launch=flat(s.take,mid)<2.81
   if(!landing&&!launch)continue
   const high=(launch?s.take:s.land).y+3.035
   if(end.y>high||p.y<high-2.78)continue
   const cut=min(high,p.y-.169)
   mid.y=mix(p.y,cut,.438)
   end.y=cut
  }
  f.sweep([offset(p,t*.81,.05,d),mid,end],v=>mix(w,.003,v),shade,{sides:4,rows:6,tile:k})
  if(i%4===0)whorl(set.form('newLeaf',p,53,false),mid,V(d,-.57,.14),r,.61,blues,4)
 }
}
// Sheets of warm light on the lower lip of a shelf fungus. The same ripples
// run through the cap and gills at different frequencies.
function shelves(set,p,axis,r,wide=1,blue=false){
 const f=set.form('phosphor',p,55,false),dx=side(axis)
 const y0=r(-.15,.17),n=r.int(4,9)
 for(let k=0;k<n;k++){
  const off=r(-.68,.7)*wide
  const foot=offset(p,0,y0+off*.27+r(-.48,.44)*wide,0).addScaledVector(dx,off)
  const len=wide*(k===0?.73:r(.11,.43)),radius=len*r(1.02,1.47)
  const tone=blue?r.pick([0x50cbb9,0x99dbba,0x97e2b9]):r.pick([0xffb835,0xf47125,0xf78620,0xffcb43])
  const phase=r(0,TAU)
  for(const s of [-1,1]){
   f.grid(11,4,(u,v)=>{
    const a=PI*(u-.5)*1.13,scallop=.97+.059*cos(8*a+phase)
    const q=foot.clone().addScaledVector(axis,len*(v*cos(a)*scallop-.21)).addScaledVector(dx,v*sin(a)*radius)
    q.y+=len*(s*(1.-v*v)*.23+v*(.14+.088*cos(4*a+phase))+.055*v**3*cos(a*7))
    return {p:q,c:scaled(tone,s<0?.46:.67),uv:[u,v],a:[s<0?.68:.15,phase,.35*(1.-v),1]}
   },s===1)
  }
 }
}
function heart(set,r){
 // Hollow centre. Seen from both inside and outside, with an arch opening
 // south at the foot and another one to the west high in the crown.
 const m=19
 const collar=[48,56,60,65,68,76,85,91,96,101,105,110]
 for(let i=0;i<m;i++){
  const a=i*TAU/m,foot=point(a,47,5.1)
  const f=set.form('bark',foot,194,true,35),tone=r.pick(wood)
  const path=collar.map((y,j)=>{
   const w=ramp(48,60,y)*ramp(109,99,y)
   const low=ramp(54,58,y)*ramp(69,64,y)
   const high=ramp(91,94,y)*ramp(104,100,y)
   let phi=a+.094*sin(.17*y+1)
   const around=(target,gap,k)=>{
    const b=deltaAngle(target,phi)
    phi+=Math.sign(b||1)*max(0,gap-abs(b))*k
   }
   around(.21,.57,low)
   around(-1.09,.68,high)
   const width=mix(y<76?5.4:3.26,9.91,w)
   return point(phi,y,width+r(-.52,.47))
  })
  const width=[2.5,2.4,1.91,1.76,1.89,1.91,1.87,1.68,1.82,1.72,1.55,1.28]
  const first=f.f.length,vertex=f.count
  splitBark(f,path,width,tone,{sides:19,rows:65,moss:.82,amp:.134,seed:r(),shade:.34})
  // Fine, looping vascular lines wrap each column.
  for(let j=0;j<3;j++){
   const outer=j===2
   const c=path.map((p,k)=>p.clone().addScaledVector(forward(a+sin(k*1.14+j)*.38+(j?-.43:.37)),(outer?1:-1)*width[k]*.93))
   splitBark(f,c,v=>.31+.156*sin(v*PI*9+i),r.pick(wood),{sides:8,rows:52,amp:.22,seed:r(),moss:.6})
   const curve=new T.CatmullRomCurve3(c)
   if(outer)continue
   const gold=set.form('phosphor',foot,79,false)
   const w=r(.007,.027)
   gold.sweep(curve,v=>w*(.8+.46*sin(v*14+a)),j?0xe5a344:0xf9bc45,{sides:4,rows:52,
    modify:(q,u,v)=>q.addScaledVector(forward(a),-.25-.156*sin(v*PI*9+i)),
    attr:(u,v)=>[.31,a,0,0]})
  }
  solidStem(set.land,path[0],new Bark(f,vertex,first,65,19),2.52,path.at(-1).y-.33,'arch')
  for(const j of [3,5,6,8,9]){
   const axis=forward(a,-1),q=path[j].clone().addScaledVector(axis,width[j])
   q.y+=r(-1.42,1.19)
   if(r()<.71)shelves(set,q,axis,r,r(.29,1.31),r()<.32)
   if(r()<.37)stalactites(set,q,r,r.int(5,9),.48,r(3.63,9.21))
   const leaf=set.form('newLeaf',q,53,false)
   whorl(leaf,q,axis,r,r(.58,1.44),blues,8)
   if(r()<.67)whorl(leaf,q,axis,r,r(.34,.61),[0xd77a46,0xf8a65a,0xe68839],6)
  }
 }
}
// A fig sends roots down from its branches. Several have reached the earth
// and grown thick enough to carry the outer groves as separate trunks.
function pillars(set,r){
 const l=set.land
 for(const [x,z,height,span] of [[321,18,29,1.54],[326,-15,21,1.14],[316,28,44,1.87],[355,25,46,2.46],[370,6,40,1.91],[316,-31,30,1.63],[334,-28,39,1.27],[364,-17,53,1.77],[342,42,37,2.27],[303,-19,20,1.48]]){
  const base=bed(x,z),axis=direction(TREE,base)
  const a=offset(base,.45,-2.36,-.56)
  const b=offset(base,r(-1.41,1.29),height*.33,r(-1.21,.89))
  const c=offset(base,r(-1.33,1.28),height*.71,r(-1.21,1.19))
  const tip=offset(base,r(-1.41,1.29),height,r(-1.21,.89))
  const join=tip.clone().lerp(core(tip.y-6),.58);join.y+=1.17
  const f=set.form('bark',base,177,true)
  const path=[a,b,c,tip,join,core(tip.y-6)]
  const open=path.some((p,i)=>i>0&&i!==5&&near(l,p,2.5))
  if(open||near(l,tip.clone().lerp(join,.48),2.95)||near(l,c.clone().lerp(tip,.5),1.98))continue
  const first=f.f.length,vertex=f.count
  splitBark(f,path,[2*span,.87*span,.73*span,span*.93,span*1.14,span*1.44],r.pick(wood),{sides:16,rows:38,amp:.17,shade:.51})
  l.wall(base,span*1.19,height*.68,{tree:true})
  attachTree(l,base,new Bark(f,vertex,first,22,16),span,tip.y-1.42,'pillar')
  for(let j=0;j<9;j++){
   const k=j/9*TAU
   const points=[a,b,c,tip].map((p,i)=>p.clone().addScaledVector(forward(k+i*.65),span*[1.8,.89,.76,.53][i]))
   splitBark(f,points,[span*.55,span*.22,span*.15,.12],r.pick(wood),{sides:6,rows:22})
  }
  cloudlet(set.form('canopy',tip,146,3),pos(tip,1.3),V(4.77,3.54,5.32),r,2,2.12,r.pick(blues))
  stalactites(set,tip.clone().lerp(join,.39),r,22,1.27,min(height*.84,17.4),1.65)
  shelves(set,pos(base,1.4),forward(axis,-1),r,1.44,true)
 }
}
function near(l,p,r=2.4){
 for(const o of l.get(p.x,p.z).rooms){
  const h=l.platform(o,p.x,p.z,r)
  if(h>p.y-3.1-r&&h<p.y+r*.68)return true
 }
 for(const s of l.swings)if(p.y>s.take.y-6&&p.y<s.pivot.y+.11&&flat(p,s.pivot)<r+3.46)return true
 for(const a of l.grips)if(p.y>a.foot.y-1&&p.y<a.top.y+1&&flat(p,a.top)<r+1)return true
 return false
}
function arcade(set,r){
 const f=set.form('bark',TREE,244,true)
 const first=f.f.length,vertex=f.count
 splitBark(f,[[335,2,6],[336,11,6],[334,21.5,7],[335,34,6],[333.5,46,5.5],[335,53,6],[335,57,6]],
  [13,9.42,7.44,6.53,6.38,7.68,7.2],0xccb6ab,{rows:54,sides:54,amp:.132,seed:r(),shade:.41})
 f.oval(core(55),[6.5,3.39,6.63],0xc89671,{cols:27,rows:12})
 const baseHull=new Bark(f,vertex,first,54,54)
 baseHull.sections(baseHull.bottom,58.39,.34)
 const trunk=solidStem(set.land,TREE,baseHull,9.1,54.1,'ancient')
 const second=f.f.length,high=f.count
 splitBark(f,[[335,102,6],[333.84,107,6.21],[336.1,113,7.2],[336.3,118,9.27],[335.9,122,7.18],[337,123.51,5.2]],
  [5.93,5.81,4.23,2.84,2.18,1.91],0xcab091,{rows:24,sides:32,amp:.171,seed:r()})
 solidStem(set.land,V(335,102,6),new Bark(f,high,second,24,32),5.93,122.4,'ancient')
 const rootVertex=f.count,rootFace=f.f.length
 for(let i=0;i<24;i++){
  const a=TAU*(i+r(-.24,.24))/24,spread=r(17.92,35.81)
  const start=point(a,0,spread);start.y=terrain(start.x,start.z)-.49
  const toe=point(a+.12,0,spread*.68);toe.y=terrain(toe.x,toe.z)+.38
  const path=[start,toe,point(a-.07,8.19,13.7),point(a,13.18,9.01),point(a+.21,23,6.71),point(a+.37,35,6.22),point(a+.25,44,5.7),point(a-.13,52,5.6)]
  if(start.x<318||toe.x<319){start.lerp(core(6),.52);toe.lerp(core(7),.38)}
  const tone=r.pick(wood)
  splitBark(f,path,[.19,.92,1.61,2.02,1.61,1.41,1.38,1.64],tone,{rows:48,sides:14,amp:.21,seed:r(),shade:.44})
  for(let j=0;j<2;j++){
   const vein=path.map((p,k)=>p.clone().addScaledVector(forward(a+(j===0?-.44:.74)+sin(k*1.2)*.34),[.055,.79,1.21,1.86,1.42,1.28,1.15,1.19][k]))
   splitBark(f,vein,[.09,.31,.52,.76,.56,.47,.29,.12],r.pick(wood),{rows:32,sides:8,amp:.16,seed:r()})
  }
  const q=point(a,8.28,15.1)
  whorl(set.form('newLeaf',q,48,false),q,forward(a),r,1.26,blues,8)
  if(r()<.69)shelves(set,q,forward(a),r,r(.48,1.33),true)
 }
 const roots=new BarkSurface(f,rootVertex,rootFace)
 rootBed(set.land,roots)
 roots.sections(10.5,53,.28)
 trunk.root=roots
 // Connect the engineered climbing path to its living parent wood. All
 // collars are set below the walkable surface and flare into the bole.
 const {arch,crownlet,backArm,swingArm,ring,longArm,highSeat,haunt,perch,lip,hollowA,hollowB,hollowC,flight,roost,seat,finalArc,eastArm}=set.land.banyan
 const P=(limb,k,dy=-1.676)=>pos(limb.at(k),dy)
 const collars=set.land.collars=[]
 const tie=(pts,widths)=>{
  const path=pts.map(vec)
  const g=set.form('bark',path[1],161,true)
  const origin=g.count,start=g.f.length
  splitBark(g,path,widths,r.pick(wood),{rows:7*path.length,sides:16,moss:.95,seed:r(),shade:.29})
  collars.push(new Sapwood(g,start,g.f.length))
  if(path[0].y<12)rootBed(set.land,new BarkSurface(g,origin,start))
  suspended(set,g,origin,7*path.length,16)
  const q=path.at(-2),axis=forward(direction(TREE,q))
  if(!near(set.land,q,1.41)){
   whorl(set.form('newLeaf',q,47,false),q,axis,r,.84,blues,11)
   if(q.y>9)stalactites(set,q,r,11,.67,r(3.3,10.8))
  }
 }
 tie([core(7),[324,6.4,6],[319.2,6.8,4],P(arch,2),[313,6,-5]], [3.7,2.94,1.63,1.02,.35])
 tie([core(17),[330,17,-3],P(crownlet,-1),P(crownlet,-2)],[3.3,2.24,1.57,.96])
 tie([P(crownlet,3),[321,17.91,-11],P(backArm,0),P(backArm,1)],[1.24,1.12,1.05,.74])
 tie([core(19),[335,21.31,-2],P(swingArm,-1),P(swingArm,-2)],[3.6,2.45,1.25,1.12])
 tie([core(29),[333,30.21,-.51],P(ring,0),P(ring,1)],[3.17,2.21,1.54,1.07])
 tie([core(32),[341,33,1],P(longArm,0),P(longArm,1)],[3.18,2.01,1.71,.89])
 tie([core(42),[342,45.1,6],P(highSeat,-1),P(highSeat,-2)],[2.67,2.56,1.4,.77])
 tie([P(highSeat,3),[355.14,44.86,7.87],P(haunt,0),P(haunt,1)],[1.08,1.02,.89,.72])
 tie([core(45),[338,47.34,11],P(perch,-1),P(perch,-2)],[2.82,2.13,1.22,.96])
 tie([core(53),[335,57.4,11],P(lip,2),P(lip,1)],[2.93,1.94,1.34,.81])
 tie([[326.5,67.1,2.3],[328,69.3,3.7],P(hollowA,0),P(hollowA,1)],[2.41,1.97,1.37,.93])
 tie([[343.14,78,3.5],[341,80,4.17],P(hollowB,0),P(hollowB,1)],[2.41,1.68,1.23,.88])
 tie([[327.73,93,4.11],[328.42,94.46,6],P(hollowC,1),P(hollowC,0)],[2.14,1.42,1.19,.87])
 tie([[328,92,12.76],P(hollowC,3,-2.71),P(hollowC,-1),[315.7,95.3,18.19]],[2.84,1.87,1.06,.53])
 tie([[329,90,10],[318,91.34,11.31],[311,94.8,16.3],P(flight,1),P(flight,0)],[2.87,2.24,1.73,1.04,.81])
 tie([[334,100.9,3.41],[326,99.84,3.7],P(roost,4),P(roost,3)],[3.27,2.67,1.87,1.01])
 tie([core(105),[330,106.27,-1.45],P(seat,2),P(seat,1)],[3.12,2.04,1.12,.93])
 tie([core(110),[338,114,.47],P(finalArc,-2),P(finalArc,-3)],[2.78,1.72,1.21,.85])
 tie([[336,119.7,8.68],[337,123.13,5.66],P(eastArm,1,-1.98),P(eastArm,2,-1.72)],[2.83,2.06,1.74,1.37])
}
function terraces(set,r){
 const l=set.land
 let j=0
 // Long spaces between the layers reveal the full drop to the valley.
 for(const [level,n,reach] of [[14,6,26],[28,9,38],[42,8,45],[55,7,30],[71,9,47],[83,12,56],[96,10,44],[106,9,46],[115,9,36],[121,5,26]]){
  for(let i=0;i<n;i++){
   const a=j++*2.399963,span=reach*r(.69,1.31)
   const y=level+r(-3.41,1.42)
   if(level===71&&abs(deltaAngle(a,.31))<.76)continue
   const trunk=point(a,y-6.41,level>=60&&level<106?9.53:3.86)
   if(level===106&&abs(deltaAngle(a,-.42))<.64)trunk.y+=5.76
   const k=r(-.19,.21)
   const b=point(a+k,y-3.61,span*.43),c=point(a-k*.61,y-1.36,span*.71),d=point(a+k*.38,y+r(.35,3.1),span)
   if([b,c,d,b.clone().lerp(c,.5),c.clone().lerp(d,.5),trunk.clone().lerp(b,.5)].some(p=>near(l,p,3.66)))continue
   const f=set.form('bark',b,206,true,37),leaves=set.form('canopy',b,208,3,39),s=span*.047
   const hue=r.pick(blues),style=r()<.18?3:2
   // In the hollow a bough takes root in a single buttress instead
   // of crossing the hollow axis with a full-width open cylinder.
   const crown=level===106&&trunk.y<102.42
   if(crown)trunk.copy(point(a,max(99.48,trunk.y),8.941))
   const inside=crown||level>=71&&level<=96
   const collar=inside?min(s*1.92,crown?1.943:1.326):s*1.92
   const origin=f.count
   splitBark(f,[trunk,b,c,d],[collar,s*(inside?1.18:1.43),s*.92,.082],r.pick(wood),{sides:10,rows:18,amp:.18,seed:r()})
   suspended(set,f,origin,18,10)
   const axis=forward(a),along=side(axis)
   for(let h=-2;h<=2;h++){
    const start=h%2===0?c:b
    const tip=h===0?d:d.clone().addScaledVector(along,h*span*r(.13,.21)).addScaledVector(axis,r(-.44,.19)*span).addScaledVector(UP,r(-3.5,3.21))
    if(near(l,tip,5.64)||near(l,start.clone().lerp(tip,.48),3.22))continue
    if(h!==0){
     const u=start.clone().lerp(tip,.58);u.y-=r(.88,2.6)
     splitBark(f,[start,u,tip],[.49*s,.31*s,.079],r.pick(wood),{sides:6,rows:8,amp:.19})
    }
    const wide=r(4.14,7.93)
    cloudlet(leaves,tip,V(wide,wide*r(.46,.79),wide*1.13),r,style,1.27,hue)
    if(r()<.31){
     stalactites(set,tip,r,r.int(5,18),1.21,r(3.51,16.3),1.71)
     vines(set,tip,true,r(1.89,6.14),r)
    }
   }
  }
 }
}
function gardens(set,r){
 for(const [index,piece] of set.land.pieces.entries()){
  if(!piece.tree)continue
  for(let i=1;i<piece.path.length;i++){
   const a=piece.path[i-1],b=piece.path[i]
   const width=piece.parts[i-1].r
   const d=b.clone().sub(a).normalize()
   for(const k of [-1,1]){
    if(r()<.26)continue
    const axis=side(d,k)
    const p=a.clone().lerp(b,r(.19,.89)).addScaledVector(axis,.88*width)
    p.y-=width*.53
    const leaf=set.form('newLeaf',p,47,false,21)
    whorl(leaf,p,axis,r,r(.24,.71),r()<.21?[0xeb945a,0xe37b55,0xf89838]:blues,r.int(5,10))
    if(r()<.36&&index<32)shelves(set,p,axis,r,r(.21,.54),index%2)
    if(r()<.52)stalactites(set,p,r,r.int(3,8),.29,r(1.56,6.32))
   }
  }
 }
}
export async function banyan(set){
 const r=rand(71983)
 set.mat('phosphor',{double:true,
 surface:`
  float ridge=sin(uv.y*26.+vA.y+sin(uv.x*19.+vA.y))*.5+.5;
  float gills=.5+.5*sin(uv.x*119.+vA.y);
  float lip=smoothstep(.86,.99,uv.y)*vA.w;
  float pulse=.82+.17*sin(seconds*1.7-p.y*.98+vA.y);
  base*=.69+.38*ridge;
  glow=base*(pulse*(vA.x*(.72+.21*gills)+lip*1.45))*(night*4.4+.12);
  wrap=.46;velvet=.14;gloss=.18;shine=56.;
 `})
 arcade(set,r);pillars(set,r);set.flush();await breakFrame()
 heart(set,r);set.flush();await breakFrame()
 terraces(set,r);gardens(set,r);figRoots(set);sideFigs(set);growScions(set);upperGarden(set);sleepingWings(set);maidenhair(set);velvet(set);set.flush()
}
