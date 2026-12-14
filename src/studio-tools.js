import {V,direction} from './math.js'
import {blank} from './play/motor.js'
export function attach(g){
 const args=new URLSearchParams(location.search)
 g.manual=args.get('studio')==='step'
 g.prove=!g.manual
 g.history=[]
 const s=()=>({
  ...g.j.traces,tale:g.origin.active?g.origin.time:null,clock:g.elapsed,scene:g.state,device:g.input.active,heading:g.camera.heading,pitch:g.camera.pitch,
  monitor:g.film.camera.position.toArray(),fps:g.film.presentations,news:g.j.news,button:g.input.downState,
  screen:[g.film.gl.domElement.width,g.film.gl.domElement.height],
  calls:g.film.gl.info.render.calls,triangles:g.film.gl.info.render.triangles,
  sound:g.sound.current?.cue,peak:g.sound.peaks,notes:g.sound.shots
 })
 window.game=g
 window.studio={
  report:s,
  render:()=>{g.draw(.000001,blank(),true,true);return s()},
  step(n=1,frames=true,dt=1/60){
   if(!g.manual)throw Error('Real-time mode')
   for(let i=0;i<n;i++)g.step(dt,frames&&(frames==='all'||i===n-1))
   return s()
  },
  pose(opts){
   const {i,p,dir,age=3,loiter=18}=opts
   const ref=g.land.route[i]
   const q=p||ref.p.toArray()
   g.play({idx:i,p:q,yaw:dir??direction(V(...q),ref.p),version:1,windSeed:opts.windSeed??6173,peace:opts.peace??0,stars:opts.stars||[],keepsake:opts.keepsake??null,pilu:opts.pilu??false})
   if(opts.resume){g.elapsed=g.j.time;return s()}
   g.j.timePart=g.j.timeIn=g.j.time=g.elapsed=age;g.j.intro=11;g.j.leaving=9
   g.j.world(0,true);g.land.advance(g.j.time,0,g.j.rain)
   g.camera.yaw=dir??g.camera.yaw
   for(let k=0;k<loiter;k++)g.draw(1/60,blank(),false)
   g.draw(1/60,blank(),true,true)
   return s()
  }
 }
 console.info(JSON.stringify({boot:g.start,manual:g.manual}))
}
