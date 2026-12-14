import {sin,cos,max,ramp,mix,bell,TAU} from '../math.js'
import {figure,lord,armMix,address,blink} from './players.js'
import {stars,petals,beads,lit,ridge,flash,wisps,boughs,circle,skyFloor,drawCurve,bend,mandala} from './scenery.js'

function spark(theatre,s,[x,y],size,t,power){
 if(size<.001)return
 theatre.shine('star',x,y,power)
 s.shine(x,y,221*size,0xff842a,.463)
 s.shine(x,y,128*size,0xffdf56,.89)
 s.shine(x,y,53*size,0xffffee,1)
 s.oval(x,y,13*size,13*size,0xfffde3)
 for(let i=0;i<3;i++)s.put('star',x,y,size*(i+1)*.612,t*33+29*i,.612)
 s.shine(x,y,249*size,0xfffad6,.93,.039)
}
function carry(s,t,[x,y],width,lean,gleam,bite=0){
 s.push(x,y,width,lean)
 if(gleam>0){
  s.shine(0,0,142,0xffaf55,gleam*.746)
  s.shine(0,0,88,0xfff595,gleam)
 }
 s.put(bite>.5?'tasted':'piluFruit',0,0,1-.042*bite,6*sin(t*4.312),1)
 s.shine(-14,-8,26+7*sin(t*5.31),0xfffbc3,gleam*.82)
 s.pop()
}
// A single bank of clouds moves up the cloth. Both shadow scenes meet at
// its densest point, with the same lamp, the same ink and the same spark.
const crossing=53.79
const mist=t=>ramp(52.978,crossing,t)*ramp(54.747,crossing,t)
function lamps(theatre,s,t,sky,lamp,other){
 const a=mist(t)
 if(!a){
  theatre.light(...sky)
  theatre.shine('lamp',...lamp)
  theatre.shine('other',...other)
  return
 }
 const x=900-178*s.fit
 const blend=(v,to)=>v.map((q,i)=>mix(q,to[i],a))
 theatre.light(...blend(sky,[.8,.221,1.42,.172]))
 theatre.shine('lamp',...blend(lamp,[x,281,1.111]))
 theatre.shine('other',...blend(other,[900+217*s.fit,633,.79]))
}
function crossKailash(theatre,s,t,at,size,power){
 const veil=mist(t)
 if(veil){
  const k=t-crossing,top=131-921*k+146*k*k
  s.box(s.edge-20,-20,s.width+40,1052,0xa28fb0,veil)
  s.shine(at[0],at[1],1162,0xffddb4,veil*.926)
  wisps(s,t*.61,top+73,veil*.752,1.97,0xc1acbf)
  wisps(s,t,top+392,veil*.992,2.25,0x806595)
  wisps(s,t*.77,top+752+122*k,veil,2.84,0x4e3f78)
  stars(s,t,veil*.763,.092*k)
  s.shine(at[0],at[1]+35,450,0xffc478,.446*veil)
 }
 spark(theatre,s,at,mix(size,1.396,veil),t,mix(power,1.501,veil))
}
function gift(theatre,s,t,taste){
 const fit=s.fit
 const approach=taste?1:ramp(25.71,28.687,t)
 const asItLands=flash(t,28.42,.243)
 const change=taste?1:ramp(29.294,30.864,t)
 const still=taste?0:ramp(31.13,32.332,t)
 const ascent=taste?0:ramp(32.466,35.907,t)
 const flow=taste?t-21.811:t-(t-31.166)*ramp(30.57,31.76,t)
 const light=taste?ramp(55.657,56.166,t):0
 const approachFace=taste?ramp(56.435,58.56,t):0
 const bite=taste?flash(t,58.254,.488):0
 const lift=taste?ramp(57.315,58.294,t)-.48*ramp(58.384,59.15,t):0
 const angle=7-12*approach+9*change+9*still+11*light+8*bite
 const z=(1.563+.73*(1-approach)+.402*change-.871*still-.72*ascent+
  1.341*approachFace)*(.504+.496*fit)
 const x=900-fit*(295+138*(1-approach)+125*change+119*still+422*ascent-167*lift)-(987-702*s.narrow)*(1-approach)-98*approachFace*s.narrow
 const y=743+127*(z-1.42)+318*ascent+176*approachFace+126*still
 lamps(theatre,s,t,[.672+.32*still,.117+.073*approach+.284*light-.171*still,1.3-.26*still+.213*light,.214*(1-still)],
  [x+154*z,y-203*z,.816-.514*still+.52*light],[1329-137*approach,329,.622-.069*still])
 s.box(s.edge-20,-20,s.width+40,1052,0xa77f9b,.51+.134*still)
 const mountX=900+(405+110*(1-approach)-367*ascent)*fit
 const mountY=632+49*(1-approach)-99*ascent
 s.shine(mountX,mountY-236,500,0xffe6ad,.676)
 stars(s,flow,.722+.125*still)
 s.put('kailash',mountX,mountY,1.21+.903*ascent,0,.934,1.21+.549*ascent,0xcccee5)
 wisps(s,flow*.681,762+82*ascent,.827,1.59,0xf3cbcf)
 ridge(s,t,813+115*ascent,114*approach,0x552c4f)
 skyFloor(s,y+z*181+51)
 s.shine(x,y+z*176,z*317,0x15101c,.756,.1)
 const start=s.edge-27-366*approach
 boughs(s,flow,start,227,1.87,.39,0x68351f)
 boughs(s,flow,1800-s.edge+126+262*approach,319,-1.69,.55,0x713647)
 const flex=2.2*sin(flow*3.688)
 const lowering=asItLands*14
 const high=-90-23*change+flex+lowering-34*light
 const reach=138+7*change-7*light
 const near=armMix(address(false,reach,high,-85,'cup'),address(false,62,-171,-84,'cup'),lift)
 const far=armMix(address(true,177,high-7,-114,'cup'),address(true,197,-66,-119,'cup'),lift)
 s.push(x,y,z)
 const q=figure(s,flow,{seat:1,tail:true,slope:2+asItLands*3+4*bite,
  sash:11+14*sin(.91*flow),head:angle,look:5-12*(1-approach)+7*light,near,far,
  lid:taste?blink(t,55.823,56.593,57.018)*(1-.927*flash(t,58.3,.428)):blink(t,26.986,28.435,29.418,31.234)})
 s.pop()
 const target=[q.near[0]+2*z,q.near[1]-36*z]
 const flying=bend([900+s.width*.58,412],[834-143*fit,68],[1389,911],target,approach)
 const at=[mix(flying[0],q.mouth[0]+28*z,lift),mix(flying[1],q.mouth[1]+3*z,lift)]
 const arrive=1-approach
 // The back hand receives the leaves while the front hand carries
 // the fruit. The plate stays with that wrist as she takes a bite.
 const give=taste?ramp(56.929,57.517,t):0
 const leafX=mix(at[0],q.rear[0]-26*z,give)
 const leafY=mix(at[1]+18*z,q.rear[1]-23*z,give)
 const size=z*.802+.687*arrive
 const roll=arrive*32*cos(3.76*flow)+6*cos(flow*4.7)+15*lift
 if(!taste){
  for(let i=0;i<4;i++){
   const a=[900+.61*s.width,254+53*i]
   const b=[1170+61*i,912-14*i],c=[1552,88+45*i]
   drawCurve(s,a,b,c,at,1,1.723+1.52*(i%2),i%2?0xa9dce6:0xfff3c1,
    (1-.69*approach)*(1-still)*.871,129)
  }
 }
 s.put('leafDish',leafX,leafY,.572*size,roll*.52,1-.23*lift)
 const tasted=taste?ramp(58.273,58.311,t):0
 carry(s,flow,at,size,roll,light*(1-.632*tasted),tasted)
 if(!taste){
  theatre.shine('star',at[0],at[1],.169-.076*still)
  petals(s,flow,.05,.68,-91*approach)
  lit(s,flow,x+382*z,979,.86*z)
  if(still){
   s.shine(mountX,mountY-246,872,0x2d1f6b,.52*still)
   wisps(s,flow+ascent*7,1381-ascent*1074,ascent*1.41,2.77,0x161637)
  }
  return
 }
 const from=[900-178*fit,101]
 const u=ramp(crossing,55.867,t)
 const a=[1352,-16],b=[694,513]
 const pos=bend(from,a,b,at,u)
 if(u<1)drawCurve(s,from,a,b,at,u,5.693,0xffedb6,.817,97)
 const bloom=flash(t,55.83,.56)
 const embers=flash(t,58.868,.639)
 petals(s,t,.07,.27+bloom*1.047,52*approachFace)
 crossKailash(theatre,s,t,pos,(1.31+1.42*bloom)*(1-.89*light)+3.71*embers,1.4*(1-.921*light)+bloom*1.27+.646*embers)
 if(embers)s.shine(at[0],at[1],2567*embers,0xffdba8,embers)
}

function stillness(theatre,s,t){
 const lower=ramp(34.388,36.876,t)
 const reveal=ramp(35.509,40.417,t)
 const scale=ramp(38.614,44.747,t)
 const crescent=flash(t,42.514,1.68)
 const whole=ramp(42.548,47.059,t)
 const prayer=ramp(46.202,51.123,t)
 const light=ramp(48.31,50.967,t)
 const draw=ramp(51.048,52.61,t)
 const flight=ramp(52.37,crossing,t)
 const f=s.fit
 const k=(2.91-.809*reveal-.345*scale-.847*whole+.37*prayer+1.926*draw)*(.31+.69*f)
 const x=900+f*(-251+336*reveal+148*scale-228*whole-138*prayer+138*draw)
 const y=445+k*(-327+252*reveal+164*scale-104*whole+31*prayer+37*draw)
 const shiver=flash(t,35.888,.387)
 lamps(theatre,s,t,[.981-.414*reveal+.296*scale-.19*prayer,.074*reveal+.084*whole+.13*light,1.03+.266*reveal+.292*whole-.213*prayer,.13+.432*shiver],
  [x,y+82*k,.582+.276*whole+.361*light],[x-11*k,y-105*k,.579+.219*scale])
 s.box(s.edge-20,-20,s.width+40,1052,0x554576,.821-.28*reveal+.155*prayer)
 stars(s,t,.82,0,.035*draw)
 for(let i=0;i<10;i++){
  const r=(t*.081+i*.1)%1
  circle(s,x,y,115+1861*r,1,2+1.62*(i%3),0xfff4b4,.612*bell(r))
 }
 s.shine(x,y,1136,0xffbe4d,.791*reveal)
 for(const dir of [-1,1]){
  const bx=900+dir*(523+446*(1-whole)+126*prayer)
  s.put('kailash',bx,790,dir*1.41,0,.71,1.55,0x967ea7)
 }
 wisps(s,t*.711,791+77*reveal,.85,1.48,0xb195a5)
 s.push(x,y,k)
 mandala(s,t,.956+.044*whole,ramp(36.234,43.904,t))
 s.shine(0,-51,267,0xfffcf6,.347)
 const eye=lord(s,t,1-flight)
 s.pop()
 const cover=1-ramp(35.976,39.527,t)
 s.push(900,891+(1-cover)*732,1.147+.536*lower)
 s.put('kailash',0,-32,1.613,0,1,1.613,0xe2ceed)
 s.pop()
 if(lower<1){
  const u=1-lower
  s.shine(900,249,617,0x151432,.517*u)
  s.box(s.edge-20,-20,s.width+40,1052,0x14203f,u*.673)
  stars(s,t,.913*u)
  wisps(s,t,331+588*lower,.868*u,2.948,0x241938)
 }
 wisps(s,t*.696,592+518*lower+113*prayer+132*draw,.94,1.59,0xa18cae)
 for(const side of [-1,1]){
  const bx=900+side*(371+221*lower+133*scale+87*whole)*f
  const by=978+65*reveal
  s.put('padma',bx,by,.91+.241*whole,side*13,.959)
  lit(s,t,bx-174*side,by-62,-side*.657)
 }
 if(crescent>0){
  const u=x-130*k,v=y-212*k
  s.shine(u,v,88*k,0xffecc8,.772*crescent)
  theatre.shine('star',u,v,1.215*crescent)
 }
 if(light){
  const start=[eye[0],eye[1]],end=[900-178*f,101]
  const a=[900-357*f,624],b=[900-506*f,256]
  const at=bend(start,a,b,end,flight)
  if(flight>0)drawCurve(s,start,a,b,end,flight,6.17,0xffdd97,.845)
  sphere(s,t,at,(1+light)*.697,light*.59)
  crossKailash(theatre,s,t,at,.371*light+draw*(2.27-1.436*flight),light*.297+draw*1.739)
 }
}
function sphere(s,t,[x,y],k,a){
 s.push(x,y,k)
 for(let j=0;j<68;j++){
  const phi=j/68*TAU
  const r=(t*.496+j*.631)%1
  const d=23+67*r
  const size=2.81*bell(r)
  s.oval(cos(phi)*d,sin(phi)*d,size,size,0xffffdd,a)
 }
 s.pop()
}

function arms(theatre,s,t){
 const tell=ramp(58.926,59.678,t)
 const cave=ramp(59.46,62.481,t)
 const mama=ramp(61.394,65.72,t)
 const breathe=ramp(63.18,65.861,t)
 const kiss=flash(t,67.67,1.18)
 const child=ramp(68.351,70.846,t)
 const air=ramp(69.762,72.136,t)
 const f=s.fit
 const z=(.46+1.047*cave+1.23*mama+1.57*child)*(.372+.628*f)
 const x=900-(72+103*cave+36*mama+83*child)*f+z*4.361*sin(t*2.365)-s.narrow*(26*mama+23*cave)
 const y=748+(z-1.42)*165-79*(1-cave)-34*child
 theatre.light(.953-.24*cave+.18*breathe,.126*cave+.034*breathe,1.494-.313*cave+.413*breathe,.104)
 theatre.shine('lamp',x+73*z,y-176*z,.726+.171*mama)
 theatre.shine('other',1146-83*mama,332,.68-.326*kiss)
 s.box(s.edge-20,-20,s.width+40,1052,0x665281,.73)
 s.shine(962,503,917,0xffca99,.844)
 stars(s,t,.897,0,.11*child)
 for(const side of [-1,1]){
  s.put('kailash',900+739*side,814,-side*1.487,0,1,1.481,0xab9cb5)
  s.put('cavern',900+side*(s.width*.509+166*cave),-33-97*mama,-side*2.679,0,1,2.432,0xa15a68)
 }
 const mirror=2.384*sin(t*2.136)
 s.push(x,y,z,mirror-1.8*kiss)
 const q=figure(s,t,{seat:1,tail:true,head:15+6*breathe+6.6*kiss+1.244*sin(t*2.172),look:8,
  cradle:max(.001,breathe-.71*kiss),slope:1+3.16*kiss,
  lid:blink(t,61.73,63.346,65.092,69.871)*(1-.94*flash(t,67.852,.327)),
  far:[-32,-41,-163,'cup'],near:[-10,-77,-19,'cup']})
 s.pop()
 const [xp,yp]=q.child
 const litY=y+176*z
 skyFloor(s,litY+64,0x281321)
 s.shine(x,litY+9,316*z,0x170e28,.67,.092)
 for(const side of [-1,1]){
  lit(s,t,900+side*(316+218*cave+254*mama)*f,litY-81*(.83+.73*cave),-side*(.83+.73*cave))
  s.put('bower',900+side*(s.width*.48+129*cave),922+67*cave,-side*1.648,-13*side,1,1.746)
 }
 if(cave<1){
  const k=1-cave
  const approach=ramp(59.18,61.06,t),cross=ramp(60.551,61.373,t)
  const slope=1.814+.53*approach+2.436*approach**5
  const open=1-cross
  if(open>0){
   const centre=612-129*approach
   s.box(s.edge-20,-20,s.width+40,1052,0x52466f,open)
   s.shine(900,218,1019,0xffaf7b,.728*open)
   stars(s,t+.635,open)
   s.put('kailash',900,centre+82*slope,slope,0,open,slope,0xffe2ce)
   s.push(900,centre,slope)
   s.put('hollow',0,0,1,0,open)
   s.shine(0,5,71,0xff7740,open*.726)
   s.shine(-2,6,25,0xffdc87,open)
   s.put('star',-2,6,.233,t*19,open)
   s.pop()
   wisps(s,t,948+403*approach,.927*open,1.728,0x846697)
   theatre.shine('star',900-8*slope,centre,.57+1.14*approach)
  }
  s.shine(866,473,1181,0xffedc4,.85*bell(cross))
  if(k<.09)s.shine(x,y-93*z,460,0xffdc93,.89*k)
 }
 if(tell<1)s.box(s.edge-20,-20,s.width+40,1052,0xffdba8,1-tell)
 if(t>61.373)theatre.shine('star',xp-7*z,yp+13*z,.386*(1-cave)+.092*mama)
 if(child){
  const size=child*(.133+air*2.89)
  spark(theatre,s,q.child,size,t,.295+.869*air)
  s.shine(xp,yp,1911*air**2,0xffe8b6,air)
 }
 if(air>0){
  const a=ramp(70.797,71.8,t)
  const bloom=ramp(70.674,73.922,t)
  s.box(s.edge-20,-20,s.width+40,1052,0xffe6ba,a)
  s.alpha=a
  s.push(mix(xp,900,a),mix(yp,506,a),.463+1.438*bloom,24*bloom)
  mandala(s,t,1,air)
  s.shine(0,0,418,0xfffccb,.793)
  beads(s,497,99,5.39,t*.038)
  s.pop()
  s.alpha=1
  stars(s,t,a,0,bloom*.083)
  theatre.shine('star',900,503,1.036+1.314*air)
  theatre.shine('lamp',900,508,.667+.63*a)
  theatre.shine('other',900,508,.537)
  theatre.light(.546-.53*air,.217*.66,.971+.517*(1-bloom),.12+.762*air)
 }
}
export function onTheWind(theatre,s,t){
 if(t<34.617)gift(theatre,s,t,false)
 else if(t<crossing)stillness(theatre,s,t)
 else if(t<58.946)gift(theatre,s,t,true)
 else arms(theatre,s,t)
}
