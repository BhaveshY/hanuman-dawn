import * as T from 'three'
import {Film} from './film/lens.js'
import {V,sin,cos} from './math.js'
import {head} from './cast/head.js'
const art=new Film(document.querySelector('canvas'))
const {scene,camera,light}=art
scene.background=new T.Color(0x466579)
const root=new T.Group();scene.add(root)
const id=new URLSearchParams(location.search).get('role')||'bal'
const variant=Number(id.match(/^troop([12])$/)?.[1])||0
const role=variant?'troop':id
let actor=null,face
if(new URLSearchParams(location.search).has('body')){
 const {Actor}=await import('./cast/actor.js')
 actor=await Actor.make(role,light,root,variant)
 face=actor.face
}else face=head(root,role,light,role==='troop',variant)
window.model={art,face,root,actor}
const pose=(opts={})=>{
 let {angle=0,pitch=.04,zoom=1,joy=.31,blink=0,wide=0,open=0,gx=0,gy=0,ask=0,time=.1,key=0,follow=0}=opts
 const size=actor?actor.scale:face.root.scale.x*1000
 const f=actor?.height||.64
 let centre=V(0,actor?f*.48:.152*size,actor?0:.068*size)
 if(actor){
  for(let i=0;i<20;i++)actor.pose(time,1/50,{speed:0,turn:0,pose:'idle',...opts})
  if(follow){centre=actor.face.root.localToWorld(V(0,128,64));zoom*=2.6}
  if(opts.joint){centre=actor.local(opts.joint,V(...(opts.at||[0,0,0])))}
 }
 Object.assign(face,{joy,blink,wide,open,gx,gy,ask})
 face.pose(time,0)
 const r=f*1.94/zoom
 camera.position.copy(centre).add(V(sin(angle)*cos(pitch),sin(pitch),cos(angle)*cos(pitch)).multiplyScalar(r))
 camera.fov=34;camera.lookAt(centre);camera.updateProjectionMatrix()
 light.u.sunlight.value.set(-.65,.64,key===1?.54:-.56).normalize()
 art.post.occlusion.value=opts.ao??.92
 light.u.softness.value.y=(opts.filter??1.08)/light.cast.size
 light.cast.view.zoom=opts.density??1;light.cast.view.updateProjectionMatrix()
 if(opts.noCast)root.traverse(m=>{if(m.layers.isEnabled(2)){m.userData.shadow=true;m.layers.disable(2)}})
 art.draw(time,centre,true)
 if(opts.noCast)root.traverse(m=>{if(m.userData.shadow)m.layers.enable(2)})
 return {triangles:art.gl.info.render.triangles,calls:art.gl.info.render.calls}
}
window.snap=pose
console.info(JSON.stringify(pose({})))
window.ready=true
let last
window.addEventListener('pointermove',ev=>{if(ev.buttons){last=last||{angle:0,pitch:0};last.angle+=ev.movementX*.01;last.pitch+=ev.movementY*.01;pose(last)}})
