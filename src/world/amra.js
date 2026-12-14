import {V,X,UP,forward,TAU,sin,cos,abs,mix,rand,tint} from '../math.js'
import {spray} from './leaf.js'

// Small cream-to-copper flower sprays make the landing legible against
// the dark timber. The flower, its pedicel and their common axis use
// the same displacement at the join. The open blossoms are exaggerated
// slightly for legibility in a moving shot.
const young=[0xb77735,0xc57228,0x923d22,0xc06d35,0x785428]
const grown=[0x3e782a,0x397141,0x677e19,0x8e9f2d,0x739239]
function flower(f,p,n,r,scale,stem,end,bud){
 const a=n.clone().normalize(),x=a.clone().cross(abs(a.y)>.94?X:UP).normalize(),y=a.clone().cross(x)
 const rot=r(0,TAU),w=scale*r(.0046,.00753),raised=p.clone().addScaledVector(a,w)
 const cream=tint(0xfffbda,0xffca64,r())
 const red=tint(0xd4350f,0xee8633,r())
 const uv=[.5,.4],h=[stem],lift=[end]
 const back=f.point(p,red,uv,null,h)
 const tip=f.point(raised,bud?0xffdb78:0xff9726,uv,null,lift)
 const ring=[]
 for(let i=0;i<5;i++){
  const t=rot+TAU*i/5
  const side=x.clone().multiplyScalar(cos(t)).addScaledVector(y,sin(t))
  const edge=a.clone().cross(side)
  const base=p.clone().addScaledVector(side,w*.64).addScaledVector(a,w*.31)
  const id=f.point(base,red,[.42,.51],null,lift)
  if(!bud){
   const out=p.clone().addScaledVector(side,w*1.48).addScaledVector(a,w*r(.58,1.1))
   const b=f.point(out.clone().addScaledVector(edge,-w*.501),cream,[.1,.68],null,lift)
   const c=f.point(out.clone().addScaledVector(edge,w*.501),cream,[.91,.73],null,lift)
   f.f.push(tip,b,c,back,b,id,id,b,tip)
  }
  ring.push(id)
 }
 for(let i=0;i<ring.length;i++)f.f.push(back,ring[(i+1)%5],ring[i],ring[i],ring[(i+1)%5],tip)
}
function sprout(f,p,axis,r,scale){
 const h=scale*r(.238,.345),dir=axis.clone().normalize()
 const x=dir.clone().cross(abs(dir.y)>.95?X:UP).normalize(),z=dir.clone().cross(x)
 const q=p.clone().addScaledVector(dir,h)
 f.sweep([p,q],v=>scale*mix(.0036,.0011,v),0xdb723c,{sides:4,rows:4,attr:(u,v)=>[v*.187]})
 const n=r.int(7,10)
 for(let i=0;i<n;i++){
  const t=.054+.931*(i+.33)/n,a=i*2.39
  const outside=x.clone().multiplyScalar(cos(a)).addScaledVector(z,sin(a))
  const o=p.clone().lerp(q,t),d=outside.clone().addScaledVector(dir,r(.61,1.52)).normalize()
  const b=o.clone().addScaledVector(d,(1.13-t)*h*r(.19,.46))
  const start=t*.187,end=start+.047*(1.-t)
  f.sweep([o,b],v=>mix(.00184,.0009,v),0xd88737,{sides:3,rows:2,attr:(u,v)=>[mix(start,end,v)]})
  for(let k=0;k<6;k++){
   const h=(k+.27)/6.17,w=mix(start,end,h)
   const pos=o.clone().lerp(b,h)
   const aim=dir.clone().multiplyScalar(r(-.4,.93)).addScaledVector(x,sin(k*2.39)).addScaledVector(z,cos(k*2.39))
   const vv=pos.clone().addScaledVector(aim,r(.005,.016)*scale)
   f.sweep([pos,vv],.00081,0xdd8c36,{sides:3,rows:1,attr:(u,v)=>[w]})
   flower(f,vv,aim,r,scale,w,w+.008,r()<.43)
  }
 }
}
export function flourish(set,anchor,dir,r,many){
 const f=set.form('newLeaf',anchor,18,false,21)
 const tip=anchor.clone().addScaledVector(dir,.294)
 const crown=tip.clone().addScaledVector(dir,.145).addScaledVector(UP,r(.143,.298))
 const stem=tip.clone().lerp(anchor,.54).addScaledVector(UP,.157)
 f.sweep([anchor,stem,tip,crown],v=>mix(.017,.0034,v),0x83532a,{sides:6,rows:9})
 const fan=dir.clone().cross(UP).normalize()
 for(let i=0;i<15;i++){
  const stem=i>10?crown:tip
  const turn=i*2.4+r(-.18,.18)
  const axis=forward(turn).addScaledVector(dir,.52).addScaledVector(UP,r(-.147,.527))
  const length=r(.19,.381)
  spray(f,stem,axis,length,length*r(.118,.167),r.pick(i>10?young:grown),r(-.88,.97),r,r(.11,.61),3,6)
 }
 for(let i=0;i<many;i++){
  const v=dir.clone().multiplyScalar(r(.09,.6)).addScaledVector(fan,(i-.5*(many-1))*.719)
  v.y=r(.59,.989)
  sprout(f,crown,v,r,r(.727,1.14))
 }
}
export function amra(set){
 const l=set.land,r=rand(9186),start=l.route.find(w=>w.fruit?.golden)
 if(!start)return
 const target=l.route[start.id+1],b=target.p
 const tree=l.route[target.id+1].fruit
 const bloom=(p,s,many=3)=>{
  const o=V(...p).add(b),aim=forward(s)
  const h=l.ground(o.x,o.z,o.y+.61,.03)
  if(abs(o.y-h)>.562)throw Error('Missing mango bough at '+o.toArray())
  o.y=h-.13
  flourish(set,o,aim,r,many)
 }
 bloom([.133,0,.62],-.19)
 bloom([.21,0,-.669],-2.89)
 bloom([1.37,.35,.357],.618,2)
 bloom([2.27,.37,-1.061],-2.94,3)
 bloom([3.61,.39,-.236],.676,2)
 // Smaller clusters hang among the harvest, close enough to inspect.
 for(const fruit of [start.fruit,tree]){
  const dir=fruit===start.fruit?-.36:2.86
  const outward=forward(dir)
  outward.y=.18
  flourish(set,fruit.twig,outward,r,2)
 }
}

