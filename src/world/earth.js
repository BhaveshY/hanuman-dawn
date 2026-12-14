import * as T from 'three'
import {V,UP,PI,TAU,sin,cos,min,max,abs,hypot,floor,rand,mix,clamp,tint,scaled,noise,ramp,bell} from '../math.js'
import {Outcrop} from '../play/outcrop.js'
import {cliff} from './ledge-wood.js'
import {spray} from './leaf.js'
import {escarpment,mineral} from './scarp.js'
import {outline,crown,rings as capRings,terrain,shallows,channel,width,bank,pond,pathDistance,bed,offset} from '../play/land.js'
import {Form} from '../form.js'
import {breakFrame} from './set.js'
import {common} from '../film/light.js'
import {printUniforms,prints,imprint} from './prints.js'

const ground=`
 vec2 cut=vec2(uv.x,-uv.y);
 vec2 soil=turnUV(cut)*.413;
 vec2 moss=cut*.363+turnUV(cut)*.036;
 vec2 gravel=cut*.83;
 vec3 n=field(p.xz*.87);
 float macro=cloud(p.xz*.17);
 float trail=1.-smoothstep(.72,1.49,vA.x+(n.g-.5)*.49+(macro-.5)*1.8+.21*(noise2(p.xz*4.2)-.5));
 float coast=1.-smoothstep(-.4,1.92,vA.y+(macro-.47)*3.2);
 float waterline=mix(-1.45,tide,step(54.,p.x));
 float riparian=1.-smoothstep(.26,1.88,p.y-waterline+(macro-.42)*2.+.16*n.b);
 coast=max(coast,riparian*(1.-smoothstep(3.2,5.3,vA.y)));
 vec3 loam=texture2D(grass,moss).rgb;
 vec3 earth=texture2D(clay,soil).rgb;
 vec3 stone=texture2D(sand,gravel).rgb;
 float ink=dot(earth,vec3(.39,.46,.15));
 vec3 red=earth*vec3(1.71,2.18,2.61)+ink*vec3(.65,.46,.25);
 red*=.62+.75*macro+.15*n.b;
 vec3 shade=mix(vec3(.135,.41,.29),vec3(.81,1.27,.38),smoothstep(.29,.76,macro+.16*n.b));
 vec3 grassC=loam*shade*(.74+n.r*.63);

 float scatter=smoothstep(.19,.62,ink*1.9+(n.g-.5)*.43)*.45;
 red=mix(red,stone*vec3(1.18,.87,.61),scatter*.44);
 base*=mix(mix(grassC,red,trail),stone*vec3(.82,.93,.91),coast);
 vec3 normal=texture2D(grassN,moss).xyz;
 normal=mix(normal,texture2D(clayN,soil).xyz,trail);
 normal=mix(normal,texture2D(sandN,gravel).xyz,coast);
 normal=normal*2.-1.;normal.xy*=.68;
 N=perturb(N,p,moss,normalize(normal));
 float wet=coast*(1.-smoothstep(waterline-.05,waterline+.61,p.y+.12*(n.y-.5)));
 base*=mix(vec3(1.),vec3(.46,.51,.55),max(wet*.87,weather*.58));
 float lens=distance(hero.xz,p.xz);
 ao*=.97-.48*(1.-smoothstep(.08,.51,lens))*(1.-smoothstep(0.,.72,abs(hero.y-p.y)));
 ao*=.79+.21*trail;
 gloss=.022+.23*wet+.08*weather;
 shine=34.+wet*36.;
`
const rock=`
 // Local bedding and mineral veins travel with a rock. The high water
 // mark comes from the river in world space. Angle is shared along
 // each cluster but the broke faces catch the light independently.
 vec3 rockP=vec3(p.x,uv.y,p.z);
 vec3 n=abs(N);
 vec3 w=n*n*n*n;
 w/=max(.001,w.x+w.y+w.z);
 float riverFace=step(.51,vA.x)*step(60.,p.x);
 float edge=clamp(vA.y,0.,1.);
 vec2 groundUV=p.xz*vec2(1.,-1.);
 vec2 soilUV=turnUV(groundUV)*.397;
 vec2 a=rockP.zy*vec2(.34,.38),b=soilUV,c=rockP.xy*vec2(.34,.38);
 vec3 grainF=field((rockP.xz+vec2(.17,.61)*rockP.y)*2.6);
 vec3 mossF=texture2D(grain,((rockP.xz+vec2(.43,.11)*rockP.y)*vec2(17.,21.)+.5)/256.).rgb;
 float spot=mossF.r;
 float dirt=cloud(rockP.xz*.78+rockP.y*.47);
 float layer=rockP.y*.79+rockP.z*.072-rockP.x*.077+.17*dirt+.023*grainF.r;
 vec2 bed=vec2(dot(rockP.xz,vec2(.78,.63))*.231,layer*.438);
 vec3 stratum=texture2D(bands,bed).rgb;
 vec3 seams=texture2D(bandsN,bed).rgb;
 vec3 capStone=texture2D(cap,b).rgb;
 vec3 stone=texture2D(scab,a).rgb*w.x+capStone*w.y+texture2D(scab,c).rgb*w.z;
 vec3 grad=texture2D(scabN,a).rgb*w.x+texture2D(capN,b).rgb*w.y+texture2D(scabN,c).rgb*w.z;
 float side=smoothstep(.22,.96,1.-max(0.,N.y));
 float streak=side*(.29+(.34+.23*edge)*riverFace);
 stone=mix(stone,stratum*vec3(.69,.98,1.29),streak);
 grad=mix(grad,seams,streak*.97);
 float light=dot(stone,vec3(.35,.47,.18));
 vec3 body=mix(light*vec3(.67,.81,1.05),stone,.62-.37*riverFace*vA.w)*1.58;
 float fissure=1.-smoothstep(.0,.043+.027*spot,abs(fract(layer+.37)-.5));
 body*=1.-side*(.31*fissure+.14*(.5-sin(layer*6.28)));
 float shelf=smoothstep(.32,.68,N.y+.17*grainF.r);
 float terrace=smoothstep(.24,.97,edge);
 float soil=dirt+.26*N.y+.18*spot+.084*grainF.b;
 // Keep a worn landing on top of each stepping stone. The bedding
 // and scattered crystals cut across its boundary. Moss clings to
 // the outer lip where feet, water and loose grit disturb it less.
 float lowland=riverFace*(1.-smoothstep(3.,7.,p.y));
 float wearZone=1.-smoothstep(.143,.893,edge+.44*(dirt-.5)+.188*(grainF.g-.5));
 float cover=.839+.198*vA.w+riverFace*(.217*(vA.w-.44)+.107-.271*terrace+.227*side);
 cover+=lowland*(.381*wearZone+.044-.042*grainF.g);
 float alive=smoothstep(cover-.169,cover+.009,soil);
 float quilt=smoothstep(cover-.213,cover+.167,soil+.033*(mossF.b-.5));
 vec3 lichen=mix(vec3(.032,.086,.041),vec3(.172,.307,.041),satur(spot*.67+.23*dirt+.24*grainF.r))+.091*light;
 float mat=(.72*alive+.28*quilt)*(1.-.41*side);
 float waterline=mix(-1.45,tide,step(54.,p.x));
 float above=p.y-waterline+.19*(grainF.g-.5)+.28*(dirt-.5);
 float wet=1.-smoothstep(.068,.437,above);
 mat*=mix(1.,smoothstep(.081,.618,above),side);
 vec2 seamP=turnUV(groundUV)*vec2(.781,1.3)+.038*grainF.xy;
 vec3 quartz=texture2D(bands,seamP).rgb;
 float banding=smoothstep(.096,.431,quartz.r)*(.43+.57*grainF.g);
 vec3 basalt=mix(body,vec3(.409,.511,.611)*light*2.14,.568);
 basalt*=.741+.269*grainF.g+.102*spot+.427*banding;
 body=mix(body,basalt,lowland*shelf);
 vec3 felt=mix(lichen,lichen*vec3(.917,.858,.932),lowland);
 float seedling=dot(grainF,vec3(.37,.191,.439))+.126*(mossF.b-.5);
 float specks=smoothstep(.613,.776,seedling)*smoothstep(.1,.42,mat);
 felt*=.833+.322*mossF.g+.23*specks;
 body=mix(body,felt*(.65+stone*2.83),mat*(.633+.312*shelf));
 body+=vec3(.24,.20,.139)*smoothstep(.796,.938,spot)*grainF.g*.4;
 float splash=riverFace*(1.-smoothstep(.46,2.1,above))*(.29+.41*terrace);
 float filmLevel=cloud(groundUV*1.674+rockP.y*.36)+.17*spot+.071*grainF.g-.123;
 float puddle=smoothstep(.489,.543,filmLevel+.082*(quartz.r-.13)+.061*weather);
 float pool=smoothstep(.926,.999,N.y)*puddle*(1.-mat);
 float wash=lowland*(1.-smoothstep(.632,2.52,above));
 wet=max(max(wet,weather*.68),splash+.69*pool*max(weather,wash)+wash*.19);
 wet=satur(wet);
 float dampLine=1.-smoothstep(.027,.134,abs(above-.288));
 base*=body*(1.-.495*wet)*(1.-.173*dampLine);
 vec3 bump=vec3(grad.x-.5,grad.y-.5,0.);
 vec2 top=mat2(.8,-.6,.6,.8)*bump.xy;
 vec3 detail=vec3(0.,bump.y,bump.x)*w.x+vec3(top.x,0.,-top.y)*w.y+bump*w.z;
 vec3 grains=vec3(mossF.r-.5,0.,mossF.b-.5)*mat*.283;
 N=normalize(N+(detail*(1.056+.31*side)+grains)*(1.-.7*pool*wet));
 gloss=(.028+.184*wet+.028*dampLine+.293*wet*pool)*(1.-.61*mat);
 shine=21.+wet*(63.+89.*pool);
`
export async function stoneCoats(set){
 Object.assign(set.light.u,printUniforms())
 await set.load('ground-grass ground-grass-n ground-laterite ground-laterite-n ground-pebbles ground-pebbles-n ground-mossrock ground-mossrock-n ground-rock ground-rock-n ground-strata ground-strata-n')
 const tex=set.textures
 function maps(dict){
  const values={}
  let decl='uniform float tide;'
  for(const [key,value] of Object.entries(dict)){
   values[key]=tex['ground-'+value];values[key+'N']=tex['ground-'+value+'-n']
   decl+='uniform sampler2D '+key+', '+key+'N;'
  }
  return {declarations:decl+prints,values}
 }
 set.mat('earth',{surface:ground+imprint('0.'),...maps({grass:'grass',clay:'laterite',sand:'pebbles'})})
 const puddles='if(inMirror<.5)gl_FragColor.a+=lowland*max(pool*wet,patchWet*.824)*(1.-smoothstep(12.,26.,d));'
 set.mat('stone',{surface:rock+imprint('vA.x'),output:puddles,...maps({scab:'mossrock',cap:'rock',bands:'strata'}),double:true})
 set.mat('basalt',{double:true,...maps({scab:'strata'}),surface:mineral})
}
function moundHeight(x,z){
 const t=terrain(x,z)
 const dw=max(0,abs(z+27)-116,abs(x-154)-235)
 const far=ramp(0,82,dw)
 const hills=noise(x*.015,z*.013)*47+noise(x*.04,z*.057)*18+noise(x*.154,z*.119)*4
 return mix(t,max(6,t*.28)+hills+dw*.15,far)
}
// Both sides of a tile use the coarse side's straight edge. In particular
// the denser gravel bed must not open a crack across the waterline.
export function gridSize(ix,iz){
 const x=ix*32+16,z=iz*32+16
 if(ix===2&&iz===-1)return 144
 return (x<78&&x>-62&&z>-113&&z<32)||(x>62&&x<370&&abs(z)<48)?48:16
}
export function tileHeight(ix,iz,i,j,n=gridSize(ix,iz)){
 const x=32*(ix+i/n),z=32*(iz+j/n)
 const h=(coord,m,cross)=>{
  if(n<=m||coord*m%n===0)return moundHeight(x,z)
  const k=coord*m/n,a=floor(k)
  return mix(cross(a/m),cross((a+1)/m),k-a)
 }
 if(!i||i===n)return h(j,gridSize(ix+(i?1:-1),iz),v=>moundHeight(x,32*(iz+v)))
 if(!j||j===n)return h(i,gridSize(ix,iz+(j?1:-1)),u=>moundHeight(32*(ix+u),z))
 return moundHeight(x,z)
}
export async function groundMesh(set){
 const {land}=set
 const start=performance.now()
 let count=0
 const cell=32
 for(let ix=-3;ix<13;ix++){
  for(let iz=-4;iz<3;iz++){
   const x0=ix*cell,z0=iz*cell
   if((ix>=2&&ix<=8)&&iz<-2||ix>9&&iz<-2)continue
   const f=new Form(),n=gridSize(ix,iz)
   f.grid(n,n,(u,v,i,j)=>{
    const x=x0+u*cell,z=z0+(1-v)*cell,p=V(x,tileHeight(ix,iz,i,n-j,n),z)
    const lane=pathDistance(x,z),water=min(bank(x,z),pond(x,z))
    const {blocks,rooms}=land.get(x,z)
    let cavity=0
    for(const o of blocks){
     const u=max(0,abs(o.p.x-x)-(o.w||0)),v=max(0,abs(o.p.z-z)-(o.d||0))
     const gap=hypot(u,v)-o.r
     if(gap<2.66)cavity=max(cavity,ramp(1.58,-.34,gap)*.77)
    }
    for(const o of rooms){
     const top=o.p||o.a
     if(abs(top.y-p.y)>3.2)continue
     const edge=land.edge(o,x,z)
     cavity=max(cavity,ramp(.94,-.24,edge)*.73)
    }
    const a=clamp(1.04-.28*ramp(.68,1.64,lane)+.27*(noise(x*.24,z*.24)-.5),.44,1.29)
    const c=scaled(0xffffff,a)
    const coast=shallows(x,z)*ramp(-1.07,-2.13,p.y)
    return {p,c,uv:[x,z],a:[min(4.3,lane),mix(water,min(water,-1.16),coast),cavity,0]}
   })
   const m=f.mesh(set.material.earth)
   land.groundTiles.set(2048*iz+ix,{p:m.geometry.attributes.position.array,n})
   m.name='Ground'
   set.add(m,212,false)
   count+=2*n*n
  }
  if(ix%3===0)await breakFrame()
 }
 set.metrics.terrain={ms:performance.now()-start,count}
}
// Detached rock. Work from a broken, tilted upper plane down into a
// wider apron. A ledge and a pair of opposed shear planes, cut once per
// stone, give the crystals a shared direction even at a distance.
export function boulder(f,p,rx,rz,h,seed,tone=0xb9bec6,{sides=13,rows=9,hard=0,zone=0}={}){
 const r=rand(seed),phase=r(0,TAU),tilt=r(-.24,.26),rot=r(0,TAU)
 const head=r(.46,.79),rise=r(.86,1.34)
 const k=min(rx,rz),bevel=min(h*.38,k*rise)
 const plane=Array.from({length:5},(_,i)=>[phase+(i+r(-.23,.23))*TAU/5,r(.69,.96)])
 const sweep=r(-.27,.23),long=r(.101,.47)
 const shelves=rows>=9
 const ring=shelves?[[h,1.05],[max(bevel*1.14,h*.57),1.09],[bevel,.98],[bevel*.74,1.062],
   [bevel*.705,1.023],[bevel*.55,.939],[bevel*.49,.97],[bevel*.22,.852],
   [bevel*.086,head],[bevel*.036,head*.89],[0,.265],[0,.0001]]:
   [[h,1.02],[max(bevel*1.17,h*.49),1],[bevel*.726,.96],[bevel*.454,1.079],[bevel*.18,.839],[bevel*.05,head],[0,.24],[0,.0001]]
 f.grid(sides,ring.length-1,(u,v,i,j)=>{
  const t=u*TAU+phase
  const [depth,rr]=ring[j]
  const atTop=1-ramp(0,bevel,depth),y=1-depth/h
  const x=sin(t),z=cos(t)
  let split=1.097
  for(const [a,d] of plane)split=min(split,d/max(.095,cos(t-a)+.018*sin(3*t+phase+v)))
  const escarp=.13*sin(3*t+phase+v*1.3)+.09*sin(2*t-rot-v)+.048*sin(6*t+phase-v*2)
  const offsetR=rr*(mix(1+escarp,split,.47+.19*hard)+.27*escarp)
  const dx=x*offsetR+tilt*(1.-y)+long*atTop*sin(rot)
  const dz=z*offsetR+sweep*(1.-y)+long*atTop*cos(rot)
  const fall=abs(dx*cos(rot)+dz*sin(rot))
  const height=-depth+k*(.22*(dx*cos(phase)+dz*sin(phase))+.13*escarp*offsetR-.21*fall**2-.045*atTop)
  const pos=offset(p,rx*dx,height,rz*dz)
  const ledge=shelves&&j===4
  const shade=(.76+.24*y)*(1+.09*sin(t*4+phase)*rr)*(ledge?.83:1)
  const c=scaled(tone,shade)
  return {p:pos,c,uv:[u*rx*2,pos.y],a:[0,0,(1-ramp(0,.39,y))*.62+(ledge?.23:0),zone]}
 },false,true)
}
// The long axes of the exposed rock follow cracks in the bed. The top
// is a survey of the playable surface, down to the bevel at the edge.
// Farther down, a pressure fault cuts a lip out of one side. The bottom
// flares back into the bank under the water, with rubble along the seam.
export function sillShape(o,h){
 const {az,weight}=o.bedding
 const rng=rand((o.id+5)*142613),r=min(o.rx,o.rz)
 const height=max(.37,min(h,o.p.y+2.69))
 const high=ramp(1.37,5.64,height),base=ramp(.22,1.31,height)
 const damp=rng(.062,.916),tilt=rng(-.116,.123),toe=rng(.082,.27)
 const cut=(.143+.181*high)*(.73+.38*weight)
 const cove=rng(-.082,.139)*high
 const depth=min(.59*r,1.26,h*.367),rings=[]
 for(const rho of capRings)rings.push([rho||.00001])
 const ledge=rng(1.04,1.117)
 rings.push([0,depth*.061,1.024],[0,depth*.147,ledge],[0,depth*.396,ledge+rng(-.116,.026)])
 const shelves=1+Math.floor((height+.29)/rng(2.28,3.98))
 for(let i=0;i<shelves;i++){
  const depth1=mix(depth*.62,max(.94*height,depth*1.6),(i+rng(.047,.55))/shelves)
  const span=min(rng(.046,.131)*r,depth1*.21)
  const extra=rng(-.107,.11)+toe*ramp(.36,.98,depth1/height)
  const bevel=rng(.032,.114)
  rings.push([0,depth1-span*.67,1+extra+bevel,.91],[0,depth1,1+extra+bevel*.87,.87],
             [0,depth1+span*.43,1+extra-bevel*.49,.59],[0,depth1+span,1+extra-bevel*.37,.81])
 }
 rings.push([0,h+.84,1+toe,.73])
 rings.reverse()
 const sample=(u,v,i,j)=>{
  const t=u*TAU,x=sin(t),z=cos(t),edge=outline(o,t)
  const [cap,drop,factor,occlusion=1]=rings[j]
  let d,y,shade=1,sweep=0
  if(cap){
   d=cap*edge;y=crown(o,cap,t)
   shade=.94+.059*cos(4*t+az)*cap
  }else{
   const deep=ramp(0,depth*1.71,drop)
   // Asymmetry above and below the waterline. Hold the facets down to
   // the fault, then break them into smaller flutes where the flow hits.
   const scar=sin(t*3+az+drop*.464),back=cos(t-az-drop*.266)
   const top=.49*scar+.38*cos(t*5+az-.13*drop)+.23*sin(9*t-az+drop*.4)
   const heel=sin(drop/(height+.061)*3.54)
   const undercut=cut*ramp(-.74,.65,back)*heel
   // A sediment layer seldom survives intact around a boulder. On
   // the worn side, the cut dies away into a rough fluted face.
   const plum=.5+.5*cos(t*2+az+.573*drop+.24*sin(t*4.))
   const face=ramp(-.13,.91,plum)*.66+.043
   const rough=top*(.052+.139*deep)*(.62+.43*weight)
   const mass=mix(1.+toe*ramp(.28,.99,drop/height),factor,face)
   d=edge*(mass+rough+deep*(cove*heel-undercut))
   if(drop<.61)d=mix(d,min(d,edge*1.096),ramp(.68,.21,drop))
   sweep=base*tilt*drop/(r+.32)
   y=crown(o,1,t)-drop*(1.+.117*sin(t+az)+.065*cos(3*t-.42*az))+.079*top*deep
   shade=mix(1.,occlusion,face)*(.919+.163*top+.081*back)
  }
  let dx=x*d+sweep*cos(az),dz=z*d+sweep*sin(az)
  if(!cap&&y>-.94){
   const ratio=hypot(dx,dz)/outline(o,Math.atan2(dx,dz))
   const limit=1.062+.069*ramp(.0,.63,-y)
   const k=mix(1,min(1,limit/ratio),ramp(.94,.62,-y))
   dx*=k;dz*=k
  }
  const px=o.rx*dx,pz=o.rz*dz
  if(j===0)y=min(y,terrain(o.p.x+px,o.p.z+pz)-o.p.y-.61-(o.amp||0)-(o.buoy||0))
  return {x:px,y,z:pz,shade,rho:cap||1}
 }
 return {cols:o.bedding.n,rows:rings.length-1,damp,sample}
}
function shelf(f,origin,o,h,tone){
 const shape=sillShape(o,h)
 f.grid(shape.cols,shape.rows,(u,v,i,j)=>{
  const {x,y,z,shade,rho}=shape.sample(u,v,i,j)
  return {p:offset(origin,x,y,z),c:scaled(tone,shade),uv:[u,y+o.p.y],a:[o.id+1,rho,0,shape.damp]}
 },false,true)
 if(o.amp)return
 const seed=rand(39019+o.id*706),height=o.p.y+2.33,r=min(o.rx,o.rz)
 const tall=ramp(2.6,5.73,height)
 const count=tall>.18?seed.int(7,11):seed.int(2,5)
 const angle=o.bedding.az,spread=seed(2.67,4.76)
 for(let i=0;i<count;i++){
  const side=i>count*.61?PI:0
  const t=angle+side+seed(-.24,.19)+spread*(i/count-.34)
  const size=r*seed(.151,.42)*(.91+.72*tall)
  const breadth=outline(o,t)*seed(.78,1.217)
  const p=offset(origin,o.rx*sin(t)*breadth,0,o.rz*cos(t)*breadth)
  p.y=min(o.p.y-1.42,-2.36+height*seed(.203,.84)*tall)-size*.077
  const ground=terrain(p.x,p.z)
  if(ground>p.y+size*.15)continue
  boulder(f,p,size*seed(.94,1.32),size*seed(.79,1.6),max(size*2.7,p.y-ground+.83),seed.int(1,15999),scaled(tone,seed(.64,1.11)),{sides:tall>.42?13:9,rows:tall>.42?9:7,zone:1,hard:1})
 }
}
function slab(f,origin,o,h,tone){
 if(o.bedding)return shelf(f,origin,o,h,tone)
 const rng=rand(13171+o.id*569),r=min(o.rx,o.rz)
 const grain=rng(0,TAU),tilt=rng(-.24,.21)
 const inland=ramp(2.4,.15,o.p.y-terrain(o.p.x,o.p.z))
 const radius=rng(1.13,1.24),depth=min(h*.42,r*.7)
 const cuts=[]
 const visible=min(h,max(.74,o.p.y+2.7))
 const shelves=max(1,Math.ceil((visible-depth)/1.68))
 cuts.push([h+.5,radius*.98])
 for(let i=shelves;i>0;i--){
  const start=mix(depth,visible,(i-.76)/shelves),du=min(.13,(visible-depth)*.12)
  const scale=mix(1.056,radius,i/shelves)+rng(-.035,.087)
  if(du>.04)cuts.push([start+du,scale+.024],[start,scale-.034],[start-du*.53,scale-.053])
 }
 const bow=rng(-.124,.083),shoulder=rng(1.076,1.173)
 cuts.push([depth,1.065+bow],[depth*.69,shoulder-.071],[depth*.39,shoulder],[depth*.18,1.066])
 const lip=cuts.length,cols=o.rx>1.87?39:31
 f.grid(cols,lip+5,(u,v,i,j)=>{
  const t=u*TAU,x=sin(t),z=cos(t),edge=outline(o,t)
  const cap=j>=lip
  const soft=.53+.47*sin(3*t+o.id)
  let d,y,shade=1,sweep=0
  if(cap){
   const rho=[1,.94,.76,.55,.31,.0001][j-lip]
   d=rho*edge
   y=crown(o,rho,t)
   shade=.92+.07*soft
  }else{
   const [drop,out]=cuts[j]
   const depthR=ramp(.0,depth*1.6,drop)
   const fracture=.12*sin(2*t+grain+drop*.44)+.073*cos(4*t-grain+drop*.8)+.064*cos(7*t+grain-drop*.74)
   const radial=fracture*(.18+.91*depthR)-depthR*.13*max(0,sin(t*4.-grain+drop*.52))
   d=edge*out+radial
   sweep=tilt*drop/(r+.32)
   y=crown(o,1,t)-drop*(1.+.179*sin(t+grain+.31*drop))+.11*r*fracture
   shade=(j%3===0?.91:j%3===1?1.09:.934)*(.81+.26*soft)
  }
  if(!cap&&!o.amp)d=mix(d,min(d,edge*.994),inland)
  const pos=offset(origin,o.rx*(x*d+sweep*cos(grain)),y,o.rz*(z*d+sweep*sin(grain)))
  const hue=scaled(tone,shade*(1.+.06*sin(3*t+grain)+.043*sin(8*t+1.9*grain)))
  return {p:pos,c:hue,uv:[u*o.rx*2,y+o.p.y],a:[o.id+1,0,cap?0:.14+.12*sin(j*2.7),.24+.16*sin(grain)]}
 },false,true)
 if(o.amp)return
 // Low broken fins at the waterline give the current a broad shelf
 // to break over. None reaches a standable height above the water.
 const river=o.p.x>56,heads=river?(visible>3.74?8:4):2
 const low=river?-2.42:terrain(o.p.x,o.p.z)-.24
 for(let i=0;i<heads;i++){
  const t=grain+TAU*(i+rng(-.32,.32))/heads
  const wing=outline(o,t)*rng(.81,1.16)
  const size=r*rng(.19,.46)
  const p=offset(origin,o.rx*sin(t)*wing,0,o.rz*cos(t)*wing)
  p.y=min(low,origin.y-.52)-size*.24
  if(river&&visible>4.21)p.y+=rng(.13,.41)*visible
  boulder(f,p,size*rng(.94,1.48),size*rng(.78,1.47),max(size*2.9,p.y-terrain(p.x,p.z)+.39),rng.int(1,9999),scaled(tone,rng(.64,.97)),{sides:10,rows:7,zone:1})
 }
}
// Spray-fed creeping figs and ferns. A runner starts on a sampled cap,
// grows over its own lip and then hangs under gravity. Nodes, tendrils
// and leaves share the same stem, including at the broken end.
function stoneFig(set,o){
 if(o.amp||!o.bedding||o.p.y<.46||min(o.rx,o.rz)<1.9)return
 const g=rand(o.id*7297+21273),wet=ramp(1.3,4.1,o.p.y)
 const hi=g.int(2,4)+Math.floor(wet*3.1)
 const leaf=set.form('newLeaf',o.p,58,false),twig=set.form('root',o.p,71,false)
 const seed=g(0,TAU)
 const direction=t=>V(sin(t),0,cos(t))
 for(let i=0;i<hi;i++){
  const t=seed+(i+g(-.32,.37))*TAU/hi
  const spread=g(.071,.23)
  const followers=g.int(2,5)
  const reach=min(.42+wet*1.52,o.p.y+1.63)*g(.43,1.31)
  for(let k=0;k<followers;k++){
   const a=t+g(-spread,spread)
   const edge=outline(o,a),rad=V(sin(a)*o.rx,0,cos(a)*o.rz).multiplyScalar(edge)
   const out=rad.clone().normalize(),side=V(out.z,0,-out.x)
   const length=reach*g(.41,1.22),away=g(-.25,.25)
   const start=o.p.clone().addScaledVector(rad,.893)
   start.y+=crown(o,.893,a)-.039
   const lip=o.p.clone().addScaledVector(rad,.997)
   lip.y+=crown(o,1,a)+.046
   const turn=lip.clone().addScaledVector(rad,.083).addScaledVector(side,away*.23)
   turn.y-=.101
   const tip=turn.clone().addScaledVector(out,.037).addScaledVector(side,away)
   tip.y-=length
   const half=turn.clone().lerp(tip,.42).addScaledVector(out,g(.039,.145)).addScaledVector(side,g(-.086,.092))
   const root=new T.CatmullRomCurve3([start,lip,turn,half,tip])
   const width=g(.005,.015)
   twig.sweep(root,v=>width*(1-.83*v),g.pick([0x4c6126,0x765629,0x416230]),{rows:10,sides:4})
   const n=Math.ceil(length/.134)+3
   const ton=g.pick([0x4f861f,0x729227,0x80a438,0xadac42,0x507039])
   for(let j=0;j<n;j++){
    const u=(j+g(.16,.91))/n
    const base=root.getPoint(u)
    const s=j%2===0?1:-1
    const ray=out.clone().multiplyScalar(g(.21,.56)).addScaledVector(side,g(.19,.97)*s)
    ray.y=g(-.47,.31)+.54*(1-ramp(.0,.48,u))
    const len=g(.069,.188)*(1.-.39*u)
    spray(leaf,base,ray,len,len*g(.23,.41),scaled(ton,g(.71,1.18)),g(-.56,.74),g,.26,2,4)
   }
   if(k===0)for(let f=0;f<3;f++){
    const axis=direction(a+g(-1.43,1.53)),ray=axis.clone().multiplyScalar(g(.23,.48))
    const path=new T.CatmullRomCurve3([start,start.clone().addScaledVector(UP,.235).addScaledVector(ray,.37),start.clone().add(ray).addScaledVector(UP,g(.04,.21))])
    twig.sweep(path,v=>.004*(1.-.74*v),0x6a892b,{rows:6,sides:3})
    for(let j=0;j<10;j++){
     const v=j*.076+.26,mid=path.getPoint(v)
     const len=(.049+.062*bell((v-.14)/.87))*g(.76,1.27)
     for(const side of [-1,1]){
      const aim=axis.clone().applyAxisAngle(UP,side*g(.76,1.25));aim.y=g(-.27,.53)
      spray(leaf,mid,aim,len,len*.216,scaled(ton,1.+v*.41),side*.37,g,.18,2,3)
     }
    }
   }
  }
 }
}
function gardenOnStone(set,o){
 stoneFig(set,o)
 if(o.amp||o.p.x<66||o.rx<1.38)return
 const seed=rand(7351+o.id)
 const count=o.rx>2.36?seed.int(4,8):seed.int(1,4)
 let bearing=seed(0,TAU)
 const f=set.form('newLeaf',o.p,38,false),twig=set.form('root',o.p,44,false)
 for(let i=0;i<count;i++){
  const t=bearing+seed(-.6,.47),rho=seed(.83,.979),k=outline(o,t)*rho
  const p=offset(o.p,sin(t)*o.rx*k,crown(o,rho,t)-.028,cos(t)*o.rz*k)
  const h=seed(.107,.357)
  for(let j=0;j<seed(5,11);j++){
   const a=t+seed(-2.06,2.29),axis=V(sin(a),seed(.36,1.71),cos(a))
   const length=h*seed(.69,1.73)
   spray(f,p,axis,length,length*seed(.026,.12),seed.pick([0xbdc548,0x68a84e,0x93bd32,0xddb234,0x42936a]),a*.4,seed,seed(.2,.8),2,6)
  }
  if(h>.27){
   const head=offset(p,sin(t)*h*.71,h*1.16,cos(t)*h*.6)
   twig.sweep([p,offset(p,.016,h*.64,.016),head],v=>.009*(1.-v*.73),0x92662c,{rows:4,sides:4})
   for(let j=0;j<7;j++){
    const a=TAU*j/7
    spray(f,head,V(sin(a),.33,cos(a)),.05,.023,i%2?0xffbe38:0xffe6c1,0,seed,.096,2,3)
   }
  }
  if(i%3===2)bearing+=2.34
 }
}
export function platforms(set){
 const {land,material,scene}=set
 for(const o of land.rooms){
  if(o.type!=='rock'||o.stump)continue
  const p=o.p,t=terrain(p.x,p.z)
  const high=p.y-t
  const deep=max(1.67,high+.61)
  const tone=p.x>50?tint(0xa6c2c4,0xe6ddc2,.5+.48*sin(o.id*3.79)):0xf9d1a2
  if(o.amp){
   const f=new Form()
   slab(f,V(),o,deep,tone)
   const m=f.mesh(material.stone,scene);m.name='Shifting stone'
   m.position.copy(p);m.layers.enable(1)
   set.moving.push({mesh:m,o})
  }else{
   const f=set.form('stone',p,109,true)
   slab(f,p,o,deep,tone)
   gardenOnStone(set,o)
  }
 }
}
// Scatter by actual height along cross-sections of the river rather than
// by distance from its centre. Rivulets, deep talus and the dry shelf can
// be metres apart on a shallow bank and almost on top of one another here.
export function riverBanks(set){
 const r=rand(80831)
 const stone=[0xd5c8ac,0x899f9c,0xa18b69,0xb7bdab,0xeccfad,0x988875]
 const reed=[0xa9913e,0xd1bb59,0x6a9129,0x87a426,0x4f851f,0x519059,0x738937]
 for(const sign of [-1,1]){
  const over=(x,z)=>bed(x,channel(x)+sign*z)
  for(let x=67;x<300;x+=r(.56,1.81)){
   const aim=r(-2.87,-1.34)
   let a=max(0,width(x)-6),b=width(x)+9
   for(let i=0;i<8;i++){
    const m=(a+b)*.5
    if(over(x,m).y>aim)b=m;else a=m
   }
   const edge=over(x,(a+b)*.5)
   if(abs(edge.y-aim)>.62||x>179&&x<200&&sign>0)continue
   if(shallows(edge.x,edge.z)>.51)continue
   const density=noise(x*.317,edge.z*.69)
   const f=set.form('stone',edge,59,false)
   const count=1+Math.floor(density*4)
   for(let i=0;i<count;i++){
    const size=r(.055,.41)*(.82+.61*density)
    const p=bed(x+r(-.55,.55),edge.z+sign*r(-.34,.73))
    if(p.y< -3.27||p.y>-.49)continue
    p.y+=size*r(.49,.86)
    boulder(f,p,size*r(.81,1.73),size*r(.76,1.27),size*2.7,r.int(1,41389),r.pick(stone),{sides:size>.32?8:6,rows:6,zone:1})
   }
   if(density<.39||r()<.21)continue
   const count2=r.int(1,4)
   for(let k=0;k<count2;k++){
    const p=bed(x+r(-.52,.52),edge.z+sign*r(.11,1.29))
    if(p.y< -2.44||p.y>.093)continue
    const tall=r(.36,1.25),fallen=r()<.17
    // Consume the same seed sequence on buried beds. A stalk under
    // a stepping stone must never grow up through the landing surface.
    const capped=set.land.get(p.x,p.z).rooms.some(o=>o.type==='rock'&&set.land.platform(o,p.x,p.z,.131)>p.y)
    const leaf=capped?new Form():set.form('newLeaf',p,46,false)
    const flowers=r()<.29,dir=r(0,TAU)
    p.y-=.116
    for(let i=0;i<(fallen?5:10);i++){
     const a=dir+i*2.399963,reach=r(.6,1.13)
     const vec=V(sin(a)*.56,fallen?r(.15,.43):r(.49,3.3),cos(a)*.56-sign*.31)
     spray(leaf,p,vec,reach*tall,tall*r(.018,fallen?.12:.044),r.pick(reed),a,r,r(.29,.83),1,4)
    }
    if(!flowers)continue
    if(capped){r();continue}
    const f=set.form('root',p,46,false),tip=offset(p,tall*.34,tall*1.3,-sign*.17*tall)
    const bud=p.clone().lerp(tip,.86)
    f.sweep([p,offset(p,.02,tall*.59,0),tip],.0066,0xc0ad68,{sides:4,rows:5})
    f.sweep([bud,tip],v=>.016+.011*bell(v),r()<.57?0xbc8048:0xffe6a3,{sides:5,rows:3})
   }
  }
 }
}
export function bluffs(set){
 const r=rand(233)
 const sites=[]
 for(let i=0;i<124;i++){
  const direction=i*TAU/124
  const x=16+sin(direction)*r(79,106),z=-31+cos(direction)*r(85,101)
  if(x>57&&abs(z)<53)continue
  sites.push([x,z])
 }
 for(let x=69;x<=400;x+=r(4.7,11.86)){
  for(const s of [-1,1])sites.push([x,s*r(49,62)])
 }
 for(let z=-67;z<76;z+=r(5.4,12.4))sites.push([r(390,412),z])
 for(let i=0;i<sites.length;i++){
  const [x,z]=sites[i],big=noise(x*.036+2.7,z*.035)+.21*noise(x*.14,z*.13)
  const y=7+big*22+r(0,8.35),p=V(x,y,z),rx=r(4.7,14.4),rz=r(4,10.5)
  const f=set.form('basalt',p,192,false,48)
  cliff(set,f,p,rx,rz,y+11,339+i,r.pick([0xbec5ce,0xeee0bf,0xabb7bb,0xbcc9c1]))
  if(i%4===0)cliff(set,f,offset(p,rx*.83,r(2.4,9),-rz),rx*.84,rz*1.5,y+22,7894+i,0x8e9ba8)
  set.trees.push({p:offset(p,0,-.24,0),size:r(6,11),sky:true})
 }
 // Outcrops by the pool, ridge and the two cataracts.
 const rocks=[[-34.34,.57,-56,2.14],[-29.33,.63,-66.38,1.73],[-32,1.1,-43,1.41],[13,1.96,-58,3.8],[34,8.26,-76,4.71,-3.47],
 [50,4.31,-34,5.51],[51,3.4,-3,3.88],[69,2.6,-7.11,2.41],[72,4.33,10.2,3.92],[109,1.49,14.1,3.44],[126,1.62,15,3.1],
 [128,4.4,-18,4.36],[151,3.21,21.39,3.4],[157,4.1,-24.76,3.3],[178.8,2.13,13.3,4.64],[202,3.4,9.3,4.36],[228,4.25,18.16,4.38],
 [270,4.5,-25.1,5.2],[289,5.08,-20.3,5.62],[304,7.31,7.5,4.1],[310,6.64,24.3,3.1]]
 // Keep canopy spacing independent of the detail in the rock face.
 set.land.groves=rocks.map(([x,y,z,size])=>({x,z,r:size*.82+2.2}))
 for(const [x,y,grove,size,retreat=0] of rocks){
  // The race turns below the ridge. Set its projecting shoulder back
  // from the bend, leaving room on either side for a moving camera.
  const z=grove+retreat
  const p=V(x,y,z),f=set.form('stone',p,117,true)
  let first=f.f.length
  boulder(f,p,size,size*r(.74,1.26),max(3.1,p.y-terrain(x,z)+3),r.int(0,998),0xd3c3a9,{sides:17,rows:11,zone:1})
  new Outcrop(set.land,f,first)
  for(let i=0;i<7;i++){
   const a=r(0,TAU),d=r(.68,1.09)*size,k=r(.16,.42)*size
   const q=bed(x+sin(a)*d,z+cos(a)*d)
   q.y+=k*r(.87,1.47)
   first=f.f.length
   boulder(f,q,k,k*r(.84,1.3),k*2.73,r.int(0,819),0xabaca2,{sides:9,rows:7,zone:1})
   new Outcrop(set.land,f,first)
  }
 }
 for(const [x,y,z,sz] of [[189,25.9,19.1,13.2],[292,33.16,-5.7,14.4],[36,9.1,-89.7,6.3]]){
  const f=set.form('basalt',V(x,y,z),158,true,38)
  const front=x>240?V(-.98,0,.2):V(0,0,-1)
  if(x<40)front.set(0,0,1)
  const across=V(-front.z,0,front.x)
  const origin=V(x,y,z)
  const site={p:origin,front,across,sz}
  set.waterfalls.push(site)
  if(x>54)escarpment(set,site)
  // Give the cataracts a real rock lip and a scalloped overhang. Its
  // undercut is open at the foot so the plunge pool is visible.
  if(x>54){
   f.grid(48,15,(u,v,i,j)=>{
    const k=2*u-1,span=k*sz*.705
    const top=j>=12,t=min(1,j/12)
    const contour=1.06*sin(11*k+v)+.42*cos(29*k+v*8)+.189*sin(66*k+v*3)
    const shift=top?-(j-12)*2.09:-.49-(1-t)*.94+(.29+.78*(1.-t))*contour
    const q=origin.clone().addScaledVector(across,span).addScaledVector(front,shift)
    q.y+=top?.061*sin(23*k)+.044*cos(11*k):(t-1)*(y+6)+.32*sin(28*k+t*1.31)
    return {p:q,c:scaled(0xb7bdad,.69+.13*contour+.26*t),a:[0,0,.3*(1-t),1]}
   },true)
  }
  for(let i=-5;i<=5;i++){
   const p=origin.clone().addScaledVector(across,i*sz*(x>240?.187:.29)).addScaledVector(front,-sz*.36)
   if(x>240)p.z=min(6.7,p.z)
   p.y+=r(-.84,.39)+ramp(1,3,abs(i))*r(1.8,8.93)
   if(x>54&&abs(i)<=(x>240?3:2)){
    p.y-=sz*(.27+.11*sin(4*i))
    p.addScaledVector(front,-sz*.24)
   }
   cliff(set,f,p,sz*.45,sz*.39,y+8,r.int(1,7002),0xeeeeff)
  }
 }
}
export function range(set){
 const n=456
 const geo=new Form(),r=rand(33)
 for(let layer=0;layer<3;layer++){
  const distances=Array.from({length:n},(_,i)=>r(0,2.5))
  const heights=Array.from({length:n},(_,i)=>{
   const a=TAU*i/n
   const base=noise(4.4*sin(a)+7,4.4*cos(a)+layer*14)
   return 18+layer*21+base*61+noise(17*sin(a),17*cos(a)+layer*28)*28+distances[i]*1.73
  })
  geo.grid(n,12,(u,v,i,j)=>{
   const a=u*TAU,x=sin(a),z=cos(a)
   const d=173+layer*69+47*v+distances[i%n]*1.3+6*noise(x*32+v,z*34+.86*v)
   const y=mix(-230,heights[i%n],v)
   const pos=V(x*d,y,z*d)
   return {p:pos,c:scaled(0x7793a9,.52+v*.63+.051*layer),a:[layer,0,0,0]}
  },true,true)
 }
 const shader=new T.ShaderMaterial({vertexColors:true,uniforms:set.light.u,side:T.DoubleSide,
  vertexShader:`attribute vec4 accent;varying vec3 rgb,dir,n;varying float layer;void main(){rgb=color;n=normal;layer=accent.x;dir=position;dir.y-=cameraPosition.y*.74;gl_Position=projectionMatrix*vec4(mat3(viewMatrix)*dir,1.);}`,
  fragmentShader:common+`varying vec3 rgb,dir,n;varying float layer;uniform float altitude;void main(){
    if(altitude>.42&&rnd(floor(gl_FragCoord.xy))<smoothstep(.42,.82,altitude))discard;
    vec3 ray=normalize(dir);float l=dot(normalize(n),sunlight);
    vec3 tint=mix(airColor,horizon,.27+.17*layer);
    vec3 rocky=rgb*(.31*skyLight+noon*(.094+.24*max(0.,l)));
    float fade=smoothstep(.013,.39,ray.y);
    vec3 outC=mix(tint,rocky,(.39-.075*layer)*(.56+.44*fade));
    outC+=ember*(.46+.76*dawn)*pow(max(0.,dot(ray,sunlight)),7.);
    gl_FragColor=vec4(outC,1.);
  }`})
 const rim=geo.mesh(shader,set.scene);rim.frustumCulled=false;rim.renderOrder=48
}
export {cliff}
