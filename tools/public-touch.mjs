// Anonymous touch smoke test at two browser sizes. It runs in a single tab.
import assert from 'node:assert/strict'
import {mkdir,writeFile} from 'node:fs/promises'
import {run,gpu,frames,url} from './browser.mjs'

const dir='evidence/'+(process.argv[2]||'mobileRelease')
await mkdir(dir,{recursive:true})
const portrait={width:393,height:852},landscape={width:844,height:390}
const report={url,views:[],actions:[]}
await run(async(page,errors)=>{
 const tap=id=>page.locator(id).tap({timeout:60000})
 const snap=id=>page.screenshot({path:dir+'/'+id+'.png'})
 const client=await page.context().newCDPSession(page)
 const state=(state,tale=false)=>page.waitForFunction(([s,t])=>document.body.dataset.state===s&&
  document.body.classList.contains('telling')===t,[state,tale],{timeout:80000})
 try{
  assert.deepEqual(await page.context().cookies(),[])
  const response=await page.goto('/')
  assert.equal(response.status(),200)
  await state('title')
  await frames(page,88)
  report.views.push(await gpu(page))
  await snap('portrait')
  await tap('#start')
  await page.waitForTimeout(300)
  await snap('notice')
  await tap('#phoneNotice .back')
  await state('title')
  await tap('#options')
  assert.equal(await page.locator('#resolution').inputValue(),'0.84')
  await tap('#mixMenu .back')
  await tap('#start')
  await tap('#playOnPhone')
  report.actions.push('Dismiss desktop recommendation, check phone default and play')
  await state('play',true)
  // Let the first line begin. The game ignores a second press in the
  // first 218 ms to keep a double tap on Begin from skipping the story.
  await frames(page,76)
  await tap('#omit')
  await page.waitForFunction(()=>document.body.dataset.state==='play'&&
   !document.body.classList.contains('telling'),null,{timeout:8000})
  await page.setViewportSize(landscape)
  await frames(page,300)
  report.views.push(await gpu(page))
  assert.deepEqual(report.views.map(v=>v.size),[[822,1781],[1779,822]])
  report.actions.push('Start and skip in portrait, rotate into the grove')
  await page.locator('[data-pad="jump"]').waitFor({state:'visible'})
  const gesture=(type,points)=>client.send('Input.dispatchTouchEvent',{type,touchPoints:points})
  const point={x:124,y:261,id:1,radiusX:4,radiusY:4,force:.67}
  await gesture('touchStart',[point])
  await gesture('touchMove',[{...point,y:191}])
  await page.locator('#stick.moving.running').waitFor({state:'visible',timeout:4000})
  await frames(page,26)
  await snap('moving')
  await gesture('touchEnd',[])
  await page.locator('#stick.moving').waitFor({state:'detached',timeout:4000})
  await tap('[data-pad="jump"]')
  await frames(page,13)
  await snap('jump')
  await tap('#stop')
  await state('pause')
  await tap('#resume')
  await state('play')
  report.actions.push('Run by touch, release, jump, pause and resume')
  await frames(page,36)
  await snap('resumed')
  report.ok=errors.length===0
 }finally{
  report.errors=errors
  await writeFile(dir+'/report.json',JSON.stringify(report,null,1))
  await client.detach()
 }
},{production:true,touch:true,size:portrait,pixelRatio:3})
