import * as T from 'three'
import {Form} from '../form.js'
import {V,PI,TAU,UP,forward,sin,cos,ramp,rand,scaled,tint} from '../math.js'
import {spray,whorl} from './leaf.js'
import {casts,CAST} from '../film/light.js'

// Fern fans obscure the crouching actor. Each turns about its own root.
// Stems, leaflets and berries share the same transform in shadow and colour.
function nest(set,h,seed){
 const fans=[],r=rand(seed)
 const heading=h.look,site=h.p
 const colours=h.i?[0x549334,0x53752e,0x9bad36,0x6a9c31]:[0x437a3d,0x81a93c,0x648f39,0x9ca847]
 const offsets=[.979,-.974,.527,-.462,.151,-.137,1.583,-1.546]
 for(const [k,a] of offsets.entries()){
  const s=a<0?-1:1,back=k>=6
  const p=site.clone().add(forward(heading+a,back?.272:.333))
  // A fan at the outside curve must grow from the branch. Walk it
  // towards the crown of the cross-section before burying its roots.
  for(let n=0;n<=12;n++){
   p.y=set.land.ground(p.x,p.z,site.y+.34,.016)
   if(p.y>=site.y-.212&&p.y<site.y+.197)break
   p.lerp(site,n===11?1:.092)
  }
  p.y-=.036
  const f=new Form()
  const size=back?.374:k>3?.418:r(.558,.713)
  for(let branch=0;branch<3;branch++){
   const h1=size*(branch===0?1:branch===1?.59:.754)
   const fwd=branch===0?0:branch===1?.109:.143
   const x=(branch===0?-.086:branch===1?-.166:.176)*s
   const q=V(0,-.03,0)
   const top=V(x,h1,.034+fwd)
   const stalk=new T.CatmullRomCurve3([q,V(x*.48,h1*.44,-.061),V(.914*x,h1*.85,top.z*.46),top])
   f.sweep(stalk,t=>.0098*(1-.886*t),0x92a042,{rows:8,sides:5})
   for(let leaf=0;leaf<9;leaf++){
    const u=.299+.0773*leaf,side=leaf%2?1:-1
    const base=stalk.getPoint(u),d=stalk.getTangent(u)
    d.x+=side*r(.672,1.225);d.z+=r(.32,.888)
    const length=h1*(.162+.226*sin(PI*u))*r(.88,1.237)
    spray(f,base,d,length,.286*length,r.pick(colours),r(-.674,.625),r,r(.24,.591),4,5)
   }
   const hat=stalk.getTangent(1)
   whorl(f,top,hat,r,h1*.213,colours,4,.219)
   if(!branch&&k%3===0){
    for(let b=0;b<7;b++){
     const v=forward(2.399*b,.024)
     v.y=.009*b-.047
     const j=top.clone().add(v)
     f.grid(7,6,(u,w)=>{
      const dir=forward(TAU*u,sin(PI*w))
      dir.y=cos(PI*w)
      return {p:j.clone().addScaledVector(dir,.014+.003*sin(b)),c:tint(0xbe4318,0xfdab29,1-w)}
     },false,true)
    }
   }
  }
  const mesh=casts(f.mesh(set.material.orchardLeaves,set.scene),CAST)
  mesh.name='Maidenhair • '+(h.i?'Tindu':'Jambu')
  mesh.visible=false
  mesh.position.copy(p)
  fans.push({mesh,a,k,s,back,phase:r(0,TAU)})
 }
 return w=>{
  const {open,peep,awake}=w
  for(const {mesh,a,k,s,back,phase} of fans){
   mesh.visible=awake
   if(!awake)continue
   const free=(back?.375:.983)*open
   const sway=.047*sin(phase+2.928*w.clock)+.113*peep*sin(k+21*w.clock)
   mesh.rotation.set(.027+.186*free+.046*sin(phase-w.clock*3.13),heading+a*.573+s*(free*.218+sway*.5),
    -s*(.038-.05*Number(k===0)+free*1.12)+sway,'YXZ')
  }
 }
}
export function hidingLeaves(set){
 const fans=set.land.hideouts.map((h,i)=>nest(set,h,29813+i*3977))
 return j=>j.canopy.hiding.spots.forEach((h,i)=>fans[i](h))
}

const spot=scaled(0xffcb61,2.447)
const green=[scaled(0x739f52,.891),scaled(0x98b344,.918),scaled(0xfaa528,.961)]
export function rustle(fx,j,t){
 const game=j.canopy.hiding
 if(!game.around)return
 for(const h of game.spots){
  if(!h.awake||h.distance>11)continue
  const recent=ramp(2.988,1.29,h.time)
  const alert=h.peep*.764+recent
  if(alert<=.001)continue
  const p=h.p.clone().addScaledVector(UP,.669).addScaledVector(forward(h.look),.321)
  fx.light(p,.176*alert)
  const fly=h.found?ramp(.012,1.274,h.time):.126*h.peep
  for(let k=0;k<19;k++){
   const theta=k*2.39+fly*.87+.28*t
   const out=p.clone().add(forward(theta,.266+fly*(.725+.476*sin(7*k))))
   const leaf=k%3===1
   const w=leaf?.052:.047+.023*sin(3.14*t+k)
   out.y+=.21*sin(k*2.003)-.114+fly*(.791+.34*cos(k*4.68))-(leaf?1.296:.337)*fly*fly
   fx.gust.put(out,leaf?2:0,w,leaf?w*.63:w,theta+fly*7.54,leaf?green[Math.floor(k/3)%3]:spot,alert*(1.-ramp(.637,.986,fly))*.576)
  }
 }
}
