// End-to-end test: all actions go through Playwright keyboard events. The
// laboratory build advances the same loop in fixed ticks for reproducibility.
import {run,frames,gpu} from './browser.mjs'
import {mkdirSync,writeFileSync} from 'node:fs'
import {readFeathers} from './discover.mjs'
import {Keys} from './keys.mjs'
import {fields} from './travel.mjs'
const name=process.argv[2]||'keys'
const out='evidence/'+name
mkdirSync(out,{recursive:true})
const keys=process.env.FEATHERS?readFeathers({slow:3.71}):new Keys({slow:3.71}),record={start:new Date().toISOString(),method:'Playwright keyboard, fixed physics at 60 Hz. No checkpoint loads.',shots:{},stops:[],keys:[]}
const speed=Number(process.env.BATCH)||6
const limit=Number(process.env.STOP)||999
const trace=()=>writeFileSync(out+'/record.json',JSON.stringify(record,null,1))
const shots={
 0:[.73,1.58],1:[.67],2:[.51,1.81],3:[.93],4:[1.21],6:[.71],8:[1.65],11:[1.29],12:[1.13],
 13:[.45,3.54,6.42],14:[3.11],15:[3.92],16:[.66],17:[.57],20:[.67],21:[1.33],22:[1.19],
 27:[.29],30:[.08],32:[.41],36:[.21],40:[2.47],46:[.48],55:[2.61,3.33],57:[.58],59:[.96],
 61:[2.04],67:[.4],71:[.72,1.34],72:[.14],76:[.33],83:[1.16],84:[.26],88:[2.79],90:[.74],92:[1.13],
 94:[2.23],97:[2.11],101:[.72],104:[2.91],109:[1.56],113:[.66],116:[2.41],118:[2.05],121:[.97],124:[1.31],
 127:[1.68],130:[.22],132:[1.54],134:[2.61],137:[2.26],138:[.39],139:[1.41],140:[.7,2.52,4.92,6.77,9.6]
}
// Matched views are timed from the start of the corresponding objective.
if(process.env.PAIRS==='1'){
 shots[1]=[.35,.75,1.05]
 shots[30]=[.067]
 shots[140]=[.033,.633,1.33,1.83,2.63,3.53,4.43,5.63,7.73,9.63]
}
const select=process.env.SHOTS?JSON.parse(process.env.SHOTS):shots
const mode=process.env.RENDER||'capture'
const continuous=mode==='all'||mode==='steady'
record.renders=mode
record.source=process.env.PRIOR_SRC||'workspace'
await run(async (page,errors)=>{
 await page.goto('/?studio=step')
 await page.waitForFunction(()=>window.studio||!document.querySelector('#error').hidden,null,{timeout:49000})
 if(!await page.evaluate(()=>!!window.studio))throw Error(await page.locator('#error').textContent())
 record.device=await gpu(page)
 if(process.env.CONTINUITY)await page.evaluate((await import('./bench/continuity.mjs')).beginContinuity,Number(process.env.ENCOUNTER_SEED??6173))
 const source=process.env.FRAMES_FROM
 if(source&&(!process.env.CONTINUITY||mode!=='all'))throw Error('Colour checks need CONTINUITY=1 RENDER=all')
 const finish=source&&await (await import('./bench/route-samples.mjs')).collectFrames(page,out,source)
 const state=()=>page.evaluate(()=>window.studio.report())
 const capture=async (key,s,redraw=!continuous)=>{
  if(redraw&&s.scene!=='end')s=await page.evaluate(()=>window.studio.render())
  await frames(page,2)
  await page.screenshot({path:out+'/'+key+'.png'})
  record.shots[key]=s
 }
 await page.waitForTimeout(900)
 await capture('title',await state(),false)
 await page.locator('#start').click()
 const idle=async n=>page.evaluate(([n,draw])=>window.studio.step(n,draw),[n,continuous?'all':true])
 await capture('face',await idle(24),false)
 if(process.env.PORTRAIT){
  // The comparison in baseline.mjs used 33 degrees and distances in
  // multiples of standing height. The new rig looks along positive Z.
  // Change only the lens for one render, then restore it on the same tick.
  await page.evaluate(()=>{
   const {cast,film,elapsed,j}=game,h=cast.hero,cam=film.camera
   const point=(x,y,z)=>j.hero.clone().set(x,y,z).multiplyScalar(h.height).applyQuaternion(h.root.quaternion).add(h.root.position)
   const keep=cam.clone(),focus=film.post.focus.value
   const target=point(0,.804,.053)
   cam.position.copy(point(.104,.83,.64))
   cam.lookAt(target);cam.fov=33
   cam.updateProjectionMatrix();cam.updateMatrixWorld(true)
   film.post.focus.value=cam.position.distanceTo(target)
   film.draw(elapsed,j.hero,false)
   window.restorePortrait=()=>{cam.copy(keep);film.post.focus.value=focus;delete window.restorePortrait}
  })
  await capture('portrait',await state(),false)
  await page.evaluate(()=>window.restorePortrait())
  record.portrait='Inspection camera on a gameplay frame, 33 degrees, 0.64 standing heights forward.'
 }
 await capture('mother',await idle(79),false)
 await capture('home',await idle(134),false)
 let s=await state(),last=-1,fall=0,finds=0,note=-1
 for(let k=0;k<7100&&s.scene==='play';k++){
  if(s.i!==last){
   record.stops.push({i:s.i,t:s.chapterTime,label:s.name,p:s.p,misses:s.misses})
   if(last<0||s.i%10===0||s.kind==='tag'||s.kind==='swing')console.log(s.i,s.name,s.chapterTime.toFixed(2),s.misses,fields(s.p))
   last=s.i
   if(s.i>=limit)break
  }
  if(s.stars.length>finds){finds=s.stars.length;note=s.chapterTime+.458}
  if(note>0&&s.chapterTime>=note){await capture('feather-'+s.stars.at(-1),s);note=-1}
  if(s.misses>fall){fall=s.misses;await capture('miss-'+fall,s)}
  for(const [i,t] of (select[s.i]||[]).entries()){
   const key='scene-'+String(s.i).padStart(3,'0')+'-'+i
   if(s.age>=t&&!record.shots[key])await capture(key,s)
  }
  if(s.age>(s.trial?68:s.kind==='tag'||process.env.FEATHERS?49:24)||errors.length||fall>16){
   await capture('issue',s);break
  }
  const [up,down]=await keys.send(page,s,speed/60)
  if(down.length+up.length)record.keys.push([+s.chapterTime.toFixed(3),up.join(','),down.join(',')])
  // A capture from the moving game needs subpixel history. Render the
  // approach and every frame during the shot without resetting the lens.
  const approach=mode==='steady'&&(
   (select[s.i]||[]).some(t=>t>s.age&&t-s.age<.61)||
   (select[s.i+1]||[]).some(t=>t<.53)||
   s.i===140||s.i===0)
  const draw=mode==='all'||approach?'all':mode==='batch'||k%17===0
  s=await page.evaluate(([n,render])=>window.studio.step(n,render),[speed,draw])
 }
 await keys.release(page)
 record.stop=new Date().toISOString()
 record.final=await state();record.errors=errors
 if(process.env.CONTINUITY)writeFileSync(out+'/continuity.json',await page.evaluate(()=>JSON.stringify(window.continuity)))
 if(finish)await finish()
 record.audio=await page.evaluate(()=>({peak:game.sound.peaks,events:game.sound.events.slice(-28),shots:game.sound.shots}))
 await capture(s.scene==='end'?'ending':'last',s,false)
 trace()
 console.log('Final',s.scene,s.i,s.chapterTime.toFixed(2),'misses',s.misses,'jumps',s.jumps,'swings',s.grabs,'notes',s.notes)
 if(limit>140&&(s.scene!=='end'||s.picked!==8||s.gathered!==15||s.grabs<10))throw Error('Incomplete at '+JSON.stringify(s))
})
