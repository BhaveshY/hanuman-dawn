// A repeatable test of the paused view, with local results only. The
// active quest, player, physics, audio clock and saves stay paused.
const passes=[
 ['Scene + controls',5],['Look around',5],['Scene only',3],['Scene + controls',3],
 ['Still frame',3],['Browser only',3],['Scene + controls',4]
]
const duration=passes.reduce((sum,p)=>sum+p[1],0)
export function sceneCheck(game,done){
 const {film}=game,{gl,history,flat}=film
 const hud=document.getElementById('hud'),menu=document.getElementById('menu')
 const stop=document.getElementById('stopCheck')
 const {width,height}=gl.domElement
 const portrait=innerHeight>=innerWidth
 let resized=false
 const report=[width+' × '+height+' · Mean time in game code']
 const {camera}=film
 const orientation=camera.quaternion.clone(),up=camera.up.clone().set(0,1,0)
 let start,phase=0,since,first,count=0,work=0,closed=false
 menu.hidden=true
 stop.hidden=false
 stop.focus({preventScroll:true})
 const water=film.water
 const current=water.u.downstream.value,last=water.lastT
 function end(cancel=false){
  if(closed)return
  closed=true
  stop.hidden=true
  hud.hidden=true
  menu.hidden=false
  water.u.downstream.value=current
  water.lastT=last
  film.history.clear()
  stop.removeEventListener('click',cancelCheck)
  document.removeEventListener('visibilitychange',cancelCheck)
  window.removeEventListener('resize',resize)
  if(cancel)report.push('Check stopped. Only completed steps are shown.')
  done({resized,text:report.join('\n')})
 }
 const cancelCheck=()=>end(true)
 stop.addEventListener('click',cancelCheck)
 document.addEventListener('visibilitychange',cancelCheck)
 // Browser bars can slide while the check is running. Keep the same
 // backing size until the end. A real rotation ends the comparison.
 function resize(){
  resized=true
  if(portrait!==(innerHeight>=innerWidth))cancelCheck()
 }
 window.addEventListener('resize',resize)
 function frame(now){
  if(closed)return
  start??=now
  since??=now
  const [name,seconds]=passes[phase]
  const age=(now-since)*.001,elapsed=(now-start)*.001
  if(age>=seconds&&count){
   const fps=Math.round(count*1000/(now-first))
   report.push(name+' · '+fps+' fps · '+(work/count).toFixed(1)+' ms')
   if(++phase===passes.length){end();return}
   since=now;count=work=0
   return
  }
  const label='Stop check · '+Math.max(1,Math.ceil(duration-elapsed))+' s'
  if(stop.textContent!==label)stop.textContent=label
  const turn=name==='Look around'
  const overlay=name==='Scene + controls'||turn
  if(hud.hidden===overlay)hud.hidden=!overlay
  const before=performance.now()
  if(name==='Still frame'){
   gl.setRenderTarget(null)
   gl.render(history.show,flat)
  }else if(name!=='Browser only'){
   if(turn){
    const t=age/seconds
    const angle=Math.sin(t*2*Math.PI)*Math.sin(t*Math.PI)*1.32
    camera.rotateOnWorldAxis(up,angle)
   }
   try{film.draw(game.elapsed+elapsed,game.j.hero)}
   finally{
    if(turn){camera.quaternion.copy(orientation);camera.updateMatrixWorld()}
   }
  }
  if(age<.4)return
  if(!count)first=now
  count++
  work+=performance.now()-before
 }
 return {frame,cancel:cancelCheck}
}
