import * as T from 'three'
import {Film} from './film/lens.js'
import {V,PI,sin,cos,forward,direction} from './math.js'
import {Valley} from './world/set-up.js'
import {Actor} from './cast/actor.js'
import {chapter} from './play/story.js'
import {Journey} from './play/journey.js'
import {terrain} from './play/land.js'

const samples=Number(new URLSearchParams(location.search).get('samples')??0)
const film=new Film(document.querySelector('canvas'),samples),l=chapter(),j=new Journey(l)
const set=new Valley(film,l)
window.addEventListener('unhandledrejection',e=>window.failed=e.reason?.stack)
console.info('Valley')
await set.build((k,name)=>console.info(name+' '+performance.now().toFixed(0)))
console.info(JSON.stringify(set.metrics))
const hero=await Actor.make('bal',film.light,film.scene)
const ma=await Actor.make('anjana',film.light,film.scene)
const camera=film.camera
import {Glider} from './cast/glider.js'
const shades=[]
let glider
window.station={set,film,l,j,hero,ma}
window.snap=async(opts={})=>{
 let {at=[0,0,0],target=[2.5,1,-7],time=3,id=0,yaw,range=3.78,h=2.27,look=.93,reach=.47,offsetX=.22,fov=48,actor=true,eye,aim,pose={},iris=0,focus=3.6,force=true,hide=[]}=opts
 const p=V(...at),to=V(...target)
 if(at[1]==null)p.y=terrain(p.x,p.z)
 j.init({p:p.toArray(),idx:id,yaw:yaw??direction(p,to)})
 j.time=time;j.timePart=time;j.m.p.copy(p);j.world(0,true);l.advance(time,0,j.rain)
 if(opts.support){
  const floor=l.surface(p.x,p.z,p.y+.69)
  j.m.p.y=p.y=floor.y
 }
 const shade=opts.shade
 if(shade!=null)shades[shade]??=await Actor.make('rakshasa',film.light,film.scene,shade)
 shades.forEach((v,i)=>{v.root.visible=i===shade})
 hero.root.visible=actor&&shade==null
 film.light.u.clearBoom.value=+actor
 const heading=yaw??direction(p,to)
 if(opts.glider){
  glider??=new Glider(set);glider.root.visible=true;glider.root.position.copy(p);glider.root.rotation.y=heading;glider.pose(time,pose)
  window.station.glider=glider
 }else if(glider)glider.root.visible=false
 hero.place(p,heading)
 for(let i=0;i<8;i++)hero.pose(time,.046,{...pose})
 if(shade!=null){
  const foe=shades[shade].place(p,heading)
  foe.magic=opts.magic??.312
  for(let i=0;i<8;i++)foe.pose(time,.046,{...pose})
 }
 ma.root.visible=p.distanceTo(l.ma)<29
 if(ma.root.visible){
  ma.place(l.ma,direction(l.ma,p))
  for(let i=0;i<4;i++)ma.pose(time,.07,{gesture:'ask',kneel:.73,joy:.56,lookY:.14})
 }
 const dir=direction(p,to)
 camera.fov=fov;camera.updateProjectionMatrix()
 const centre=eye?V(...eye):p.clone().add(forward(dir,-range)).add(V(0,h,0)).add(forward(dir-PI/2,offsetX))
 camera.position.copy(centre);camera.lookAt(aim?V(...aim):p.clone().add(V(0,look,0)).add(forward(dir,reach)))
 set.river.mirror.power=opts.mirror??1
 set.river.mirror.quality=opts.quality??.44
 film.post.occlusion.value=opts.ao??.92
 film.post.iris.value=iris;film.post.focus.value=focus
 film.light.contacts([hero,ma,...shades.filter(s=>s.root.visible)]);set.update(j,1/60)
 if(opts.sun){
  const [height,az]=opts.sun.map(a=>a*PI/180)
  film.light.u.sunlight.value.set(sin(az)*cos(height),sin(height),-cos(az)*cos(height))
 }
 if(opts.shaft!=null)film.post.shafts.value=opts.shaft
 if(opts.bounce!=null&&film.light.u.gi)film.light.u.gi.value=opts.bounce
 if(hide.length)film.scene.traverse(m=>{if(m.isMesh&&hide.includes(m.material.name))m.visible=false})
 film.draw(time,p,force);film.draw(time,p)
 if(opts.glass){
  const g=film.output.geometry
  const mat=new T.ShaderMaterial({uniforms:{colour:{value:set.river.mirror.layer.texture}},
   vertexShader:`varying vec2 t;void main(){t=position.xy*.5+.5;gl_Position=vec4(position.xy,0.,1.);}`,
   fragmentShader:`varying vec2 t;uniform sampler2D colour;void main(){vec3 c=texture2D(colour,t).rgb;gl_FragColor=vec4(pow(c/(c+.75),vec3(.4545)),1.);}`})
  const obj=new T.Mesh(g,mat);obj.frustumCulled=false
  film.gl.setRenderTarget(null);film.gl.render(obj,film.flat);mat.dispose()
 }
 return {triangles:film.gl.info.render.triangles,calls:film.gl.info.render.calls,heap:Math.round((performance.memory?.usedJSHeapSize||0)/1e6)}
}
window.burst=async(n=85)=>{
 const times=[],cpu=[]
 for(let i=0;i<=n;i++){
  const t=await new Promise(r=>requestAnimationFrame(r)),start=performance.now()
  times.push(t)
  hero.pose(t*.001,1/60,{speed:4.71});set.update(j,1/60);film.draw(t*.001,j.hero)
  cpu.push(performance.now()-start)
 }
 return {interval:times.slice(1).map((t,i)=>t-times[i]),cpu}
}
console.info(JSON.stringify(window.snap({})))
window.ready=true
