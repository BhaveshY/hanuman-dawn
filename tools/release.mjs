// Treat dist as a black box. The player reads the same labels and on-screen
// leaf as a keyboard player. This test never loads or calls the studio bridge.
import {run,gpu,summary,frames,url} from './browser.mjs'
import {OverlayKeys} from './ui-reader.mjs'
import {mkdir,readFile,writeFile,readdir,stat} from 'node:fs/promises'
import {createHash} from 'node:crypto'
import assert from 'node:assert/strict'

const folder='evidence/'+(process.argv[2]||'release')
await mkdir(folder,{recursive:true})
const manifestBytes=await readFile('.cache/manifest.json')
const manifest=JSON.parse(manifestBytes)
const meta={url,bytes:manifest.total,seen:[],external:[],actions:[],times:[],keys:[]}
const seen=new Set(),sizes={}
for(const path of await readdir('dist',{recursive:true})){
 const key='dist/'+path
 if(!(await stat(key)).isFile())continue
 const b=await readFile(key)
 assert.deepEqual(manifest.assets[path],{bytes:b.length,sha256:createHash('sha256').update(b).digest('hex')},path)
 sizes[path]=b.length
}
assert.equal(Object.keys(sizes).length,Object.keys(manifest.assets).length)
await writeFile(folder+'/manifest.json',manifestBytes)
assert.equal(Object.values(sizes).reduce((a,b)=>a+b),manifest.total)
const save=async()=>{
 meta.seen=Array.from(seen).sort()
 meta.requestedBytes=meta.seen.reduce((a,f)=>a+(sizes[f]||0),0)
 await writeFile(folder+'/report.json',JSON.stringify(meta))
}
const full=!!process.env.FULL,watch=!!process.env.WATCH
const limit=+(process.env.SECONDS||(full?1080:19))
const pad=n=>String(n).padStart(3,'0')
await run(async(page,errors)=>{
 const mark=key=>{console.log(key);meta.actions.push(key)}
 const snap=key=>page.screenshot({path:folder+'/'+key+'.png'})
 const click=key=>page.locator('#'+key).click()
 const show=key=>page.locator('#'+key).waitFor({state:'visible',timeout:60000})
 const state=(key,telling=false,timeout=60000)=>page.waitForFunction(([key,telling])=>document.body.dataset.state===key&&document.body.classList.contains('telling')===telling,[key,telling],{timeout})
 page.on('request',req=>{
  const u=new URL(req.url())
  if(u.protocol==='data:'||u.protocol==='blob:')return
  if(u.origin!==new URL(url).origin){meta.external.push(u.href);return}
  seen.add(u.pathname.slice(1)||'index.html')
 })
 try{
  const remote=new URL(url).protocol==='https:'
  if(remote)assert.deepEqual(await page.context().cookies(),[])
  const response=await page.goto(remote&&full?'/':'/?studio=step')
  assert.equal(response.status(),200)
  if(remote){
   assert.equal(new URL(response.url()).origin,new URL(url).origin)
   const headers=await response.request().allHeaders()
   assert.ok(!headers.cookie&&!headers.authorization)
   meta.anonymous=true
  }
  await show('start')
  meta.device=await gpu(page)
  assert.deepEqual(meta.device.size,[1440,810])
  meta.ready=await page.evaluate(()=>performance.now())
  assert.equal(await page.evaluate(()=>!!(window.studio||window.game||window.failed)),false)
  mark('Title in release mode')
  await frames(page,24)
  await snap('title')
  await click('options')
  await show('mixMenu')
  const subtitles=page.locator('#subtitles')
  assert.equal(await subtitles.isChecked(),false)
  await subtitles.check()
  await page.locator('#mixMenu .back').click()
  await click('start')
  await state('play',true)
  await frames(page,84)
  await page.keyboard.press('Escape')
  await state('pause',true)
  await show('resume')
  await click('settings')
  assert.ok(await subtitles.isChecked())
  await page.keyboard.press('Escape')
  await show('resume')
  await page.keyboard.press('Escape')
  await state('play',true)
  mark('Settings and shadow play pause')
  if(!watch)await page.keyboard.press('Space')
  await state('play',false,120000)
  mark(watch?'Origin through first contact':'Skip to the grove')
  const keys=new OverlayKeys(meta)
  if(!full){await frames(page,52);await snap('grove')}
  await page.evaluate(()=>{
   const times=window.releaseFrames=[]
   window.releaseSampling=true
   const frame=t=>{times.push(t);if(window.releaseSampling)requestAnimationFrame(frame)}
   requestAnimationFrame(frame)
  })
  const throughGrove=!full&&!!process.env.THROUGH_GROVE
  const start=Date.now(),rest=throughGrove?12:7.15
  let next=start,prev='',photo=0,lastChange=0
  while(!errors.length&&Date.now()-start<limit*1000){
   const time=(Date.now()-start)*.001
   if(await page.evaluate(()=>document.body.dataset.state==='end')){meta.end=true;break}
   if(time>=rest){
    const [up,down]=await keys.send(page,time)
    if(up.length+down.length)meta.keys.push([+time.toFixed(3),up.join(),down.join()])
    const title=meta.sight.at(-1)?.[1]
    if(title&&prev!==title){
     prev=title
     lastChange=time
     meta.times.push([+time.toFixed(2),title]);console.log(time.toFixed(2),title)
     if(process.env.SHOTS)await snap(pad(photo++))
     if(full&&meta.times.length%8===0)await save()
     if(throughGrove&&title==='Follow the breeze')break
    }else if(full&&time-lastChange>52){
     await snap('stalled-'+pad(photo++))
     await save()
     console.log('Same goal for 52s',prev,meta.sight.at(-1))
     lastChange=time
    }
   }
   next+=250
   if(Date.now()>next+165)next=Date.now()
   if(next>Date.now())await page.waitForTimeout(next-Date.now())
  }
  await keys.release(page)
  const stamps=await page.evaluate(()=>{window.releaseSampling=false;return window.releaseFrames})
  await writeFile(folder+'/raf.json',JSON.stringify(stamps))
  assert.ok(!errors.length,JSON.stringify(errors))
  assert.ok(stamps.length>1,'Play ended before any frame interval was recorded')
  meta.rates=summary(stamps.slice(1).map((t,i)=>t-stamps[i]))
  assert.ok(meta.keys.some(([, ,keys])=>keys.split(',').includes('w')),'Expected forward motion')
  assert.ok(meta.times.length,'No visible goal')
  if(throughGrove){
   assert.deepEqual(meta.times.map(([,title])=>title),[
    'Mangoes for Ma','Catch the basket','Bring the basket home','Listen to the wind','Follow the breeze'
   ])
   mark('Finished the chase, returned home and heard the wind')
  }
  console.log(meta.rates)
  await snap('last')
  if(full){
   assert.equal(meta.end,true,'The final leap was not reached')
   await show('titleEnd')
   await click('titleEnd')
   await show('start')
   mark('Reached ending and returned to title')
   await click('restart')
   await show('fresh')
   await click('fresh')
   await state('play',true)
   await frames(page,65)
   assert.ok(await page.locator('#speech').isVisible())
   const visible=await page.locator('#hud').evaluate(el=>+getComputedStyle(el).opacity)
   assert.equal(visible,1,'The final leap hid the opening captions')
   await snap('restart')
   mark('A fresh journey restores captions')
  }else{
   await page.keyboard.press('Escape')
   await show('mainMenu')
   await click('how')
   await show('controls')
   await page.keyboard.press('Escape')
   await click('resume')
   await state('play')
   mark('Walk, pause, controls, resume')
  }
  assert.deepEqual(meta.external,[])
  assert.deepEqual(Array.from(seen).filter(path=>!sizes[path]),[])
  meta.ok=!errors.length
 }finally{
  meta.errors=errors
  await save()
  console.log(meta.seen.length,'requests for different files in dist,',meta.requestedBytes,'bytes')
 }
},{production:true})
