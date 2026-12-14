import * as T from 'three'
import {V,Z,PI,TAU,sin,cos,ramp,mix,tint,color,bell,Q,gauss} from '../math.js'
import {Form} from '../form.js'
import {casts,CAST} from '../film/light.js'
import {Pannier} from './pannier.js'
import {Harvest} from './harvest.js'

const mangoPaint=`
 vec3 freckles=field(uv*vec2(136.,95.));
 float wax=noise2(uv*vec2(23.,17.));
 float blush=smoothstep(.23,.94,uv.y+.123*sin(uv.x*6.28)+.37*(wax-.48));
 base=mix(base,vec3(.85,.121,.012),blush*.62);
 base=mix(base,vec3(.104,.185,.017),smoothstep(.83,1.,uv.y)*.87);
 float dew=smoothstep(.832,.995,freckles.r);
 base*=.77+.22*freckles.g+.163*dew+.098*wax;
 base=mix(base,vec3(.286,.082,.016),smoothstep(.938,.989,freckles.b)*.61);
 skin=.61;actor=.35;gloss=.189;shine=43.;velvet=.087;wrap=.22;
 glow=base*(.054+.17*night);
`
function mango(f,p,size=1,angle=0,detail=true){
 const rot=Q().setFromAxisAngle(Z,angle)
 f.oval(p,[.109*size,.154*size,.102*size],(u,v,p,d)=>{
  const blush=ramp(.94,.47,v)
  const c=tint(0xee7730,0xffc01c,blush)
  c.lerp(color(0xb03727),gauss((v-.68)/.31,(u-.32)/.173)*.7)
  c.lerp(color(0x749d1a),ramp(.82,1,v)*.62)
  return c
 },{cols:detail?25:10,rows:detail?15:7,rotate:rot,warp:(p,d,u,v)=>{
  p.x+=size*(.018*sin(v*PI*1.6)+.012*v-.021*(1-v))
  p.x*=.8+.31*v+.1*sin(v*PI)
  p.y-=.027*size*gauss((v-1)/.124,0)
  p.z*=.83+.28*v+.091*sin(u*TAU)
 }})
}
import {FigGarden} from './figs.js'
import {plume,plumeSilk,settlePlume} from './plume.js'
export class Possessions {
 constructor(set){
  this.set=set;this.l=set.land
  const l=set.land
  set.mat('mango',{surface:mangoPaint})
  plumeSilk(set)
  const m=new Form()
  mango(m,V(),.32)
  m.sweep([[0,.032,0],[-.001,.041,.001],[-.0016,.045,.001]],.00235,0x87602e,{rows:4,sides:5})
  for(let k=0;k<5;k++)m.oval([.006*sin(k*TAU/5),.041,.006*cos(k*TAU/5)],[.005,.002,.003],0x76952a,{rows:4,cols:5})
  const geo=m.geometry()
  this.food=l.mangoes.map((item,i)=>{
   const mesh=new T.Mesh(geo,set.material.mango);set.scene.add(mesh)
   mesh.position.copy(item.p);mesh.rotation.set(.057*sin(i*7),i*3.47,.15*cos(i*4))
   mesh.name='Ripe mango '+(i+1);casts(mesh,CAST);return mesh
  })
  this.garden=new FigGarden(set)
  this.tokens=l.memories.map((s,i)=>plume(set,s.p,i))
  this.basket=new Pannier(set,this.food)
  this.harvest=new Harvest(set,this.food,this.basket)
  this.first=true;this.focus=null
 }
 update(j,cast,t,dt,opening){
  const l=this.l,dist=p=>p.distanceToSquared(j.hero)
  this.harvest.update(j,cast,t)
  this.handle=this.harvest.handle
  this.garden.update(j,cast,t,dt)
  this.tokens.forEach((g,i)=>{
   const q=l.memories[i].p
   if(l.memories[i].call){
    const age=j.time-j.ray
    g.visible=(!j.stars.has(i)||age<1.39)&&dist(q)<42*42
    if(!g.visible)return
    const moving=ramp(.117,.961,age)
    const p=cast.hero.local('middle1R')
    p.y+=.04
    const arc=bell(moving),roll=sin(t*3.1)
    const cord=this.set.votive
    const origin=cord?V(0,-1.082*cord.s,.119).applyQuaternion(cord.mesh.quaternion).add(cord.p):q
    g.position.lerpVectors(origin,p,moving)
    g.position.y+=arc*.263
    g.position.x+=arc*.176
    g.position.z+=arc*.365
    g.scale.setScalar((.871+.079*arc)*ramp(1.379,1.109,age))
    g.rotation.set(.208+.103*roll-.478*arc,-.245+.369*arc+TAU*moving,
     mix(-2.688+roll*.085-(cord?.angle||0)*.646,-.694,moving)+.411*arc,'YXZ')
    const contact=V(0,.214,.016).applyQuaternion(g.quaternion)
    g.position.addScaledVector(contact,g.scale.x*(1.-moving*.874))
    return
   }
   settlePlume(g,i,j,cast,t)
  })
 }
}
