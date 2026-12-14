import * as T from 'three'
import {V,X,Z,Q,UP,PI,TAU,sin,cos,abs,max,pow,clamp,rand,mix,ramp,tint,scaled,forward} from '../math.js'
import {Form} from '../form.js'

// The two resolutions share control curves and a single sequence of random
// choices. Moving the focus never re-rolls a flower, the bend or the leaf tips.
const greens=[0x487839,0x337442,0x6a8f3c,0x568b37,0x3c7c40,0x81a84a]
const leaf=1,fern=2,petal=3,litter=4,pollen=5,lance=6
// Positive accent.z is reserved for baked crevice occlusion.
const bud=(type,n,seed)=>[0,type,-n,seed]
const at=(p,dir,len,rise=0)=>p.clone().addScaledVector(dir,len).addScaledVector(UP,rise)
const curve=points=>new T.CatmullRomCurve3(points)
function leaflet(f,start,axis,len,w,ink,lean,drape,seed,kind=leaf,detail=1){
 const upright=axis.clone().normalize(),side=V().crossVectors(upright,abs(upright.y)>.995?Z:UP).normalize().applyAxisAngle(upright,lean)
 const top=V().crossVectors(side,upright).normalize()
 const small=kind===fern,reed=kind===lance,wild=kind===litter
 const cols=f.close?small?2:wild?3:4:small||detail<.9?1:2
 const rows=f.close?small?6:wild?6:detail<.9?7:12:small?3:detail<.9?3:5
 const a=bud(kind,small?11:wild?7:reed?21:15,seed)
 const bend=(.044+.061*seed)*len
 const tone=scaled(ink,.98+.134*sin(51.6*seed))
 let tip
 f.grid(cols,rows,(u,v,i,j)=>{
  const k=2*u-1,b=sin(PI*v),end=v*v
  const area=pow(max(.004,b),small?.73:reed?.65:.78)*(.76+.57*sin((v+.13)*PI*.84))
  const edge=sin(15.7*v+seed*11+k)*b
  const rippling=sin(36*v+seed*12+3.1*k)*b
  const wrap=1+.031*edge+.031*rippling
  const width=w*area*wrap
  const p=at(start,upright,len*v,-drape*len*v*v)
  p.addScaledVector(side,k*width+(end-.23*v)*bend*(seed*2-1))
  const fold=width*((wild?.28:-.24)*abs(k)+.19*k*(v-.58)+.094*edge*abs(k)+.049*rippling*k*k)
  p.addScaledVector(top,(.031*len+.13*w)*b+fold)
  if(j===rows&&!i)tip=p.clone()
  return {p,c:scaled(tone,(wild?.88:.51)+.504*v+.11*b-.065*k*k+.068*edge),a}
 })
 return tip
}
function rosette(f,r,big){
 const n=big?10:14
 for(let j=0;j<n;j++){
  const d=forward(2.4*j+r(-.17,.17)),t=j/(n-1)
  d.y=mix(.59,big?3.96:2.52,t)+r(-.19,.18)
  const seed=r(),len=r(.89,1.15)*(big?1.18:.711)*(.843+.3*t)
  const p=at(V(0,-.025,0),d,.032)
  const ink=r.pick(greens),turn=r(-.374,.47),fall=mix(.39,.21,t)+r(-.032,.053)
  leaflet(f,p,d,len,len*r(.103,.163),ink,turn,fall,seed,big?lance:leaf)
 }
}
function bracken(f,r){
 for(let j=0;j<7;j++){
  const dir=forward(j*2.4),side=V().crossVectors(dir,UP),height=r(.34,.81),span=r(.61,1.04)
  const spot=t=>at(V(),dir,span*(t*.9+.1*t*t),1.33*height*sin(t*PI*.74))
  const rachis=curve([V(0,-.017,0),spot(.34),spot(.71),spot(1)])
  f.sweep(rachis,t=>.012-.009*t,(u,v)=>tint(0x48722b,0xb3ba52,v),{rows:f.close?12:5,sides:f.close?5:3})
  const tinting=r.pick(greens)
  for(let i=0;i<11;i++)for(const d of [1,-1]){
   const k=.127+i*.0772+(d===1?0:.027)
   const axis=side.clone().multiplyScalar(d).addScaledVector(dir,.52+.34*k)
   axis.y=.39-.61*k+.239*sin(i*1.41)
   const size=pow(1-k,.56)*(.221+.071*sin(PI*k))+.043
   const c=tint(tinting,r.pick(greens),.433)
   leaflet(f,rachis.getPoint(k),axis,size,size*(.216-.045*sin(3.21*k)),c,d*(.221-.461*k)+r(-.23,.23),.235,r(),fern)
  }
  const last=rachis.getTangent(1)
  leaflet(f,rachis.getPoint(.949),last,.142,.024,0x89b750,.12,.143,r(),fern)
 }
 if(!f.close)return
 // New fronds unfurl from a spiral at the centre.
 for(let j=0;j<2;j++){
  const h=.756-.237*j,dir=forward(1.03+j*2.29)
  const points=[V(),at(V(),dir,.093,h*.47),at(V(),dir,.163,h*.82)]
  for(let i=0;i<23;i++){
   const a=i*.458,rad=.084*Math.exp(-a*.16)
   points.push(at(V(),dir,.264-rad*cos(a),h+rad*sin(a)))
  }
  f.sweep(points,t=>.008+.0032*sin(PI*t),(u,v)=>tint(0x618b30,0xc0be52,ramp(.07,.88,v)),{rows:32,sides:5})
 }
}
function reeds(f,r){
 for(let j=0;j<13;j++){
  const dir=forward(j*2.4);dir.y=r(.77,3.54)
  const start=forward(r(0,TAU),r(.013,.18))
  leaflet(f,start,dir,r(.46,1.42),r(.014,.032),r.pick([0xa59940,0x658536,0x899f52]),r(-.41,.4),r(.27,.58),r(),lance,.83)
 }
 for(let j=0;j<3;j++){
  const d=forward(j*2.36),h=r(.68,1.17),p=at(V(),d,r(.14,.37),h),end=at(p,d,.04,.16)
  const mid=at(V(),d,.096,.61*h)
  f.sweep([V(0,-.023,0),mid,p,end],t=>.0066-.003*t,0x88923f,{rows:f.close?6:3,sides:f.close?4:3})
  f.sweep([p,end],t=>.002+(f.close?.012:.017)*sin(PI*t),0xd6ac6c,{rows:f.close?7:3,sides:f.close?5:3})
  if(f.close)for(let k=0;k<29;k++){
   const w=k/29,dir=forward(k*2.399);dir.y=1.3+w
   leaflet(f,p.clone().lerp(end,w),dir,.041-.019*w,.003,0xeed184,.4,.132,k*.12,fern)
  }
 }
}


// A flame lily hangs from a recurved pedicel. The six waved tepals turn
// upwards while the stamens fan out beneath them from the same ovary.
function flame(f,p,angle,scale,phase){
 for(let i=0;i<6;i++){
  const t=angle+TAU*i/6
  const d=forward(t),s=V().crossVectors(d,UP)
  const length=scale*(.966+.11*sin(i*1.77+phase))
  const a=bud(petal,8,phase+i*.517)
  const warm=i%2?0xdf3420:0xf44721
  f.grid(f.close?3:1,f.close?32:5,(u,v)=>{
   const k=2*u-1,roll=sin(v*PI),h=v*v*(2.9-1.95*v)
   const wave=sin(v*TAU*3.96+i*.83+phase*6.)*roll
   const edge=pow(k*k,1.3)
   const span=(.0023+.023*pow(max(0,roll),.736))*(1+.188*wave)
   const point=at(p,d,(.078*roll+.055*v+.0051*k*wave+.005*edge*roll+.021*v*sin(i*3.7))*length,(.19*h-.027*roll-.0058*k*wave)*length)
   point.addScaledVector(s,length*(span*k+.0061*roll*wave+.013*roll*sin(4*v+phase)))
   const c=tint(0xffe052,warm,ramp(.166,.593,v-.088*edge-.093*wave))
   c.lerp(tint(0xf23112,0xffd341,.95*edge),ramp(.438,.94,v)*.764)
   return {p:point,c:scaled(c,.981-.085*wave+.152*edge),a}
  })
  const axis=forward(t+.47),end=at(p,axis,.147*scale,.022*scale)
  if(f.close){
   f.sweep([p,at(p,axis,.089*scale,-.014*scale),end],.00176*scale,0xf6c84f,{rows:4,sides:4})
   f.oval(end,[.017*scale,.00365*scale,.0045*scale],0xbd6315,{cols:8,rows:4,rotate:Q().setFromAxisAngle(UP,t+.47),attr:()=>bud(pollen,1,1)})
  }
 }
 if(f.close){
  const end=at(p,forward(angle),.12*scale,-.083*scale)
  f.sweep([p,at(p,forward(angle),.037*scale,-.071*scale),end],.0021*scale,0xf8ce4e,{rows:5,sides:5})
  f.oval(p,[.011,.023,.011],0xadc935,{cols:7,rows:5})
 }
}
function gloriosa(f,r){
 for(let j=0;j<3;j++){
  const theta=2.4*j+r(-.06,.21),dir=forward(theta)
  const high=[1.11,.767,.934][j],spread=r(.219,.36)
  const foot=at(V(0,-.041,0),dir,.041)
  const limb=curve([foot,at(foot,dir,spread*.68,high*.54),at(foot,dir,spread*.91,high*.766),at(foot,dir,spread,high)])
  f.sweep(limb,t=>.0098-.006*t,(u,v)=>tint(0x5a7829,0xaab93d,v),{rows:f.close?11:4,sides:f.close?7:4})
  for(let i=0;i<8;i++){
   const k=.061+i*.115,axis=forward(theta+2.6179*i)
   axis.y=r(.385,1.7)
   const size=mix(.47,.279,k)
   const end=leaflet(f,limb.getPoint(k),axis,size,size*r(.104,.159),r.pick(greens),r(-.62,.36),.29,r(),lance)
   if(f.close&&i>4){
    const pts=[end]
    const normal=axis.clone().normalize();normal.y-=.53;normal.normalize()
    const cross=V().crossVectors(UP,normal).normalize()
    for(let n=0;n<11;n++){
     const a=n*.608,arc=.024-.00136*n
     const offset=normal.clone().multiplyScalar(.049+.023*sin(a)).addScaledVector(cross,.013*sin(.53*a))
     pts.push(end.clone().add(offset).addScaledVector(UP,arc*cos(a)-.024))
    }
    f.sweep(pts,t=>.00261-.0016*t,0x8cad37,{rows:13,sides:4})
   }
  }
  const main=limb.getPoint(1),p=at(main,dir,.211,.075)
  f.sweep([main,at(main,dir,.072,-.009),at(main,dir,.164,-.009),p],.00417,0x97a530,{rows:f.close?10:4,sides:f.close?6:3})
  flame(f,p,theta,r(.8,1.08),r())
  if(j===0||j===2){
   const b=limb.getPoint(.81),d=forward(theta+2.12),q=at(b,d,.183,.081)
   f.sweep([b,at(b,d,.064,.117),q],.0035,0xaeb446,{rows:f.close?6:3,sides:f.close?4:3})
   f.sweep([q,at(q,d,.043,-.063),at(q,d,.044,-.124)],v=>.002+.027*pow(max(.002,sin(v*PI)),.651),(u,v)=>tint(0xb4bd47,0xf19018,v),{rows:f.close?7:3,sides:f.close?7:3})
  }
 }
}
// A lower spike of overlapping green cups, separated from the upper
// rose-coloured coma bracts. Small yellow flowers open in the lower cups.
function turmeric(f,r){
 rosette(f,r,true)
 for(let j=0;j<3;j++){
  const angle=2.48*j,d=forward(angle),p=at(V(),d,j?.291:.164,[.745,.553,.618][j])
  f.sweep([V(0,-.053,0),at(p,d,-.164,-.34),p],.019,0x7d9c46,{rows:f.close?7:3,sides:f.close?7:3})
  f.sweep([p,at(p,UP,.323)],t=>.033-.021*t,(u,v)=>tint(0x57812b,0xef5598,v),{rows:4,sides:f.close?9:4})
  const last=j?16:21
  for(let i=0;i<last;i++){
   const k=i/(last-1),t=i*2.399+angle,dir=forward(t),s=V().crossVectors(dir,UP)
   const start=at(p,UP,k*.293)
   const rosy=ramp(.25,.563,k),w=mix(.053,.033,k)
   const roll=bud(petal,11,r())
   const body=tint(0x76a43c,0xcf286e,rosy)
   const brim=tint(0xc9d571,0xff88bb,rosy)
   f.grid(f.close?4:2,f.close?6:3,(u,v)=>{
    const x=2*u-1,span=.041*v+.741*pow(max(.0001,sin(PI*v)),.645)
    const q=at(start,dir,(.143-.077*k)*v+(.058-.071*k)*span-.043*x*x*span,(.052+.124*k)*v-.012*x*x*span)
    q.addScaledVector(s,x*w*span*1.47+.0041*v*sin(5.1*v+i))
    const color=tint(body,brim,ramp(.166,.994,.88*v+.239*x*x))
    return {p:q,c:scaled(color,.65+.49*v),a:roll}
   })
   if(f.close&&i%3===0&&k<.475){
    const lip=at(start,dir,.112,.049+.092*k)
    const cup=curve([at(start,dir,.031,.023),lip,at(lip,dir,.03,.021)])
    f.sweep(cup,v=>.008+.015*v,(u,v)=>tint(0xe58424,0xffdb29,v),{rows:5,sides:7})
    for(let g=-1;g<=1;g++){
     const axis=forward(t+.514*g),other=V().crossVectors(axis,UP)
     const roll=bud(petal,8,k*3.13)
     f.grid(4,7,(u,v)=>{
      const x=u*2-1,w=(.009+.021*sin(v*1.793))*(g?.822:1)
      const q=at(lip,axis,.021+(.072-.013*x*x)*v,.009+.067*v-.098*v*v+.036*v*abs(g)+.009*x*x)
      q.addScaledVector(other,w*x)
      const fold=cos(x*8.28+v*1.88)
      q.y+=v*fold*.0024
      return {p:q,c:scaled(tint(0xe47a16,0xffdf26,ramp(.031,.48,v+.083*x)),.977+.051*fold),a:roll}
     })
    }
   }
  }
 }
}


const colors=[0xffd24d,0xfff8ee,0xff8126,0xf76479,0xdbacf4]
function blossom(f,p,axis,r,petals,size,kind){
 const x=V().crossVectors(X,axis).normalize(),z=V().crossVectors(axis,x).normalize()
 const color=colors[kind-6],pinwheel=kind===7
 const change=r(-.22,.22)
 for(let i=0;i<petals;i++){
  const t=TAU*(i+r(-.072,.072))/petals
  const dir=x.clone().multiplyScalar(sin(t)).addScaledVector(z,cos(t))
  const across=V().crossVectors(dir,axis)
  const base=tint(kind===10?0xd04691:kind===7?0xffae23:0xc6440c,color,.3)
  const a=bud(petal,7,r()),turn=r(.171,.384),span=r(.839,1.14)*size,phase=t*2.7
  f.grid(f.close?4:1,f.close?8:3,(u,v)=>{
   const k=u*2-1,w=(.23+1.36/petals)*span
   const x0=pow(max(.00014,sin(v*PI)),.472)*(.39+.843*v)*w
   const depth=span*(turn*v+change*v*v+.059*v*v*v+.091*k*k*v+.038*k*sin(phase)*v)
   const point=p.clone().addScaledVector(dir,span*(v-.054*v*v*k*k))
   point.addScaledVector(axis,depth).addScaledVector(across,k*x0+(pinwheel?.296:.14)*span*v*v)
   return {p:point,c:scaled(tint(base,color,ramp(.034,.65,v)),.96+.094*k+.074*v),a}
  })
 }
 const center=p.clone().addScaledVector(axis,.103*size),m=pinwheel?.164:.257
 const radius=size*m
 if(f.close){
  const axisFrame=Q().setFromUnitVectors(UP,axis)
  f.oval(p.clone().addScaledVector(axis,-.089*size),[.187*size,.149*size,.187*size],0x639032,{cols:8,rows:4,rotate:axisFrame})
  for(let k=0;k<6;k++){
   const angle=TAU*k/6
   const dir=x.clone().multiplyScalar(sin(angle)).addScaledVector(z,cos(angle))
   const edge=V().crossVectors(dir,axis)
   f.grid(2,3,(u,v)=>{
    const point=p.clone().addScaledVector(axis,size*(.21*v-.17)).addScaledVector(dir,.45*v*size)
    point.addScaledVector(edge,size*.113*(2*u-1)*sin(PI*v))
    return {p:point,c:tint(0x56722e,0xacc549,v),a:bud(leaf,5,k)}
   })
  }
 }
 f.oval(center,[radius,radius*.861,radius],kind===6?0xbe581a:0xeb911e,{cols:f.close?8:4,rows:f.close?5:2,attr:()=>bud(pollen,1,1)})
 if(f.close)for(let k=0;k<8;k++){
  const a=k*TAU/8
  const q=center.clone().addScaledVector(axis,radius*.65).addScaledVector(x,radius*.73*sin(a)).addScaledVector(z,radius*.73*cos(a))
  f.oval(q,radius*.263,0xffd343,{cols:4,rows:2,attr:()=>bud(pollen,1,1)})
 }
}
function fieldFlower(f,r,i){
 const n=i===7?4:3,size=i===6?.067:.053
 for(let j=0;j<n;j++){
  const b=forward(r(0,TAU),r(.02,.18)),tip=b.clone().add(forward(r(0,TAU),r(.03,.16)))
  tip.y=r(.225,.52);b.y=-.065
  const mid=b.clone().lerp(tip,.5);mid.x+=.028
  const stem=curve([b,mid,tip])
  f.sweep(stem,t=>.0058-.0026*t,0x679236,{rows:f.close?5:2,sides:f.close?4:3})
  for(let k=0;k<4;k++){
   const t=forward(k*2.4+j);t.y=r(.36,.79)
   leaflet(f,stem.getPoint(.275+k*.149),t,r(.094,.159),r(.021,.036),r.pick(greens),r(-.413,.3),.31,r(),leaf,.76)
  }
  const axis=forward(r(0,TAU),r(.2,.8));axis.y=r(.42,.91)
  blossom(f,tip,axis.normalize(),r,i===7||i>8?5:r.int(7,10),size*r(.84,1.14),i)
 }
}
function fallen(f,r,i){
 for(let j=0;j<(i===4?8:13);j++){
  const p=forward(j*2.4,r(.04,.44)),tip=forward(r(0,TAU))
  tip.y=r(.041,.15);p.y=.013
  const ink=r.pick(i===4?[0x843d18,0xab6726,0xe29d3c,0xa88a35,0x68934a]:[0xff9f28,0xff790e,0xffb52c,0xe65d26])
  leaflet(f,p,tip,r(.056,.157)*(i===4?1:.44),r(.021,.048)*(i===4?1:.54),ink,r(-.442,.448),.095,r(),litter,.7)
 }
}
// Ripening grasses. Every axis comes off a tapered node. The spikelets
// are narrow folded ribbons around the same curving stalk at both LODs.
function plumes(f,r){
 const straw=[0xb29b4d,0xaf9354,0xb7af62,0xcca866]
 const silk=[0xe8c98c,0xdcbd72,0xffe6ab,0xf2dda3]
 for(let j=0;j<3;j++){
  const yaw=r(0,.71)+j*2.39,dir=forward(yaw),side=forward(yaw+PI/2)
  const base=forward(yaw,r(.022,.102));base.y=-.062
  const h=r(.416,.705),bow=r(.189,.389),size=r(.138,.217),weight=r(.16,.71)
  const start=at(base,dir,bow*.119,h*.48)
  const neck=at(base,dir,bow*.382,h*.789)
  const tip=at(base,dir,bow*.63,h)
  const stalk=curve([base,start,neck,tip])
  const plume=curve([tip,at(tip,dir,size*weight*.17,size*.379),at(tip,dir,size*weight*.54,size*.716),at(tip,dir,size*weight,size*.93)])
  const stem=r.pick(straw),colour=r.pick(silk)
  f.sweep(stalk,t=>mix(.0042,.0023,t),stem,{sides:f.close?6:3,rows:f.close?12:5})
  const sideShoot=forward(yaw+r(.6,1.3));sideShoot.y=.91
  for(let i=0;i<4;i++){
   const lean=sideShoot.clone().applyAxisAngle(UP,i*2.7)
   const damp=.71-i*.121
   leaflet(f,stalk.getPoint(.122+i*.157),lean,r(.204,.353)*damp+.076,r(.007,.012),r.pick(greens),r(-.41,.4),damp,r(),lance,.47)
  }
  f.sweep(plume,v=>size*(.009+.028*sin(PI*v)),0xc89446,{sides:5,rows:f.close?12:5,attr:()=>bud(7,11,.34)})
  const n=19
  for(let i=0;i<n;i++){
   const t=(i+.13)/n,a=i*2.399+sin(i+weight)*.193
   const ray=dir.clone().multiplyScalar(cos(a)).addScaledVector(side,sin(a))
   const cross=forward(yaw+a+PI/2)
   const p=plume.getPoint(t),axis=plume.getTangent(t)
   const len=size*r(.163,.342)*(1.-.516*t)
   const spread=size*r(.079,.156)*(.43+.62*sin(PI*t))
   const width=r(.002,.004),hue=r(),turn=r(-.21,.23)
   const center=v=>p.clone().addScaledVector(axis,len*v).addScaledVector(ray,spread*v*(1.71-.71*v))
   if(f.close||i%2===0)f.grid(f.close?2:1,f.close?4:2,(u,v)=>{
    const x=(u-.5)*2
    const w=width*(.074+pow(max(.0001,sin(PI*v)),.651))*(f.close?1.:1.76)
    const b=center(v).addScaledVector(cross,w*x).addScaledVector(ray,w*(.43*(1.-abs(x))+turn*x))
    return {p:b,c:tint(stem,colour,ramp(.09,.66,v)),a:bud(7,7,hue)}
   })
   if(f.close){
    for(let s=-1;s<2;s++){
     const x=center(.326+s*.09)
     const b=center(1.37+.17*cos(a+5.1*s)).addScaledVector(cross,s*.0091)
     const edge=cross.clone().addScaledVector(ray,s*.714)
     f.grid(1,2,(u,v)=>{
      const p=x.clone().lerp(b,v).addScaledVector(edge,(u-.5)*mix(.00154,.000127,v)).addScaledVector(ray,.0027*sin(PI*v))
      return {p,c:scaled(colour,.798+.24*v),a:bud(7,4,hue)}
     })
    }
   }
  }
 }
}

// A patch of three-lobed leaves at ground level. Each leaflet cups
// about the midline, with a heart-shaped cleft dividing its outer lip.
function trefoils(f,r){
 const lead=r(0,TAU)
 for(let j=0;j<9;j++){
  const theta=lead+2.39*j,dir=forward(theta)
  const root=forward(theta,r(.018,.125));root.y=-.052
  const node=at(root,dir,r(.043,.124),r(.112,.213))
  const v=at(root,dir,.064,.08)
  f.sweep(curve([root,v,node]),t=>.00261-.00127*t,0x789036,{rows:f.close?5:2,sides:3})
  const shade=r.pick([0x539631,0x669939,0x7cad49,0x81a94c])
  for(let k=0;k<3;k++){
   const angle=theta+k*TAU/3,rise=r(.004,.033),span=r(.037,.063)
   const dir=forward(angle),side=forward(angle+PI/2),lean=r(-.26,.28)
   const phase=r()
   f.grid(f.close?6:2,f.close?5:2,(u,v)=>{
    const s=2*u-1,w=sin(pow(v,.91)*PI*.927)
    const end=span*(1.-.233*pow(max(0.,1.-abs(s)*2.),3.)*v*v)
    const x=end*v,z=span*s*(.071+.511*w+.192*v)
    const p=at(node,dir,x,rise*v+abs(z)*.25-.014*v*v+lean*z).addScaledVector(side,z)
    const variegated=.235*pow(max(.0,cos((v-.471+abs(s)*.22)*6.)),5.)
    return {p,c:scaled(shade,.7+variegated+.347*v),a:bud(1,6,phase)}
   })
  }
 }
}
export const plantKinds=14
export function plantSample(i,close=false){
 const r=rand(9693+i),f=new Form()
 f.close=close
 if(i===0)rosette(f,r,false)
 if(i===1)gloriosa(f,r)
 if(i===2)bracken(f,r)
 if(i===3)reeds(f,r)
 if(i===4||i===5)fallen(f,r,i)
 if(i>=6&&i<11)fieldFlower(f,r,i)
 if(i===11)turmeric(f,r)
 if(i===12)plumes(f,r)
 if(i===13)trefoils(f,r)
 // A slender flowering plant bends as a unit about its root. Only
 // the broad blades and fern fronds should spread radially on the soil.
 const fronds=i===0||i===2||i===11
 for(let j=0;j<f.count;j++){
  const wind=clamp(max(f.p[j*3+1],0)**2,0,1.086)
  f.a[j*4]=fronds?wind:-wind-1
 }
 return f.geometry()
}

