import { chromium } from 'playwright'
import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { mkdirSync } from 'node:fs'
import { resolve,sep,extname } from 'node:path'
import { fileURLToPath } from 'node:url'

// Only the optional comparison tools read from the separate campaign.
export const original=fileURLToPath(new URL('../../hanuman-heart-of-the-wind',import.meta.url))
export const viewport={width:1440,height:810}
const published=process.env.RELEASE_URL
export const url=published||'http://127.0.0.1:4466/'
export async function run(body,{old=false,production=false,size=viewport,touch=false,pixelRatio=1}={}){
 if(published&&(!production||old||process.env.PRIOR_SRC||!/^https:\/\/(?:[a-z0-9]+--)?hanuman-child-of-the-wind\.netlify\.app\/$/.test(url)))
  throw Error('A public test requires the unmodified Chapter I production page')
 const shared=!!published||process.env.DAWN_SHARED==='1'
 const proc=shared?null:spawn(process.execPath,[old?original+'/tools/server.mjs':'tools/server.mjs',...(production?['dist']:[])],{env:{...process.env,PORT:'4466'},stdio:['ignore','pipe','inherit']})
 let browser,errors=[]
 try {
  if(proc)await Promise.race([once(proc.stdout,'data'),once(proc,'exit').then(()=>{throw Error('Local server exited')})])
  mkdirSync('.cache/browser',{recursive:true})
  browser=await chromium.launch({channel:'chromium',headless:true,args:['--use-angle=metal','--enable-gpu','--ignore-gpu-blocklist','--no-default-browser-check','--mute-audio'],env:{...process.env,TMPDIR:resolve('.cache/browser')}})
  const page=await browser.newPage({baseURL:url,viewport:size,hasTouch:touch,isMobile:touch,deviceScaleFactor:pixelRatio,reducedMotion:'no-preference'})
  if(shared&&old)await stillsFromDisk(page)
  else if(shared&&!production)await page.setExtraHTTPHeaders({'X-Dawn-Entry':'rehearsal'})
  // A read-only local code capture can be compared on the same poses
  // with the same assets. The release and legacy runs always stand alone.
  if(process.env.PRIOR_SRC&&!old&&!production){
   const code=resolve(process.env.PRIOR_SRC,'src')
   await page.route(url+'src/**',async route=>{
    const loc=new URL(route.request().url()),mod=resolve(code,decodeURIComponent(loc.pathname.slice(5)))
    if(!mod.startsWith(code+sep)||!mod.endsWith('.js'))return route.abort()
    await route.fulfill({path:mod,contentType:'text/javascript'})
   })
  }
  page.on('pageerror',err=>{errors.push(err.stack);console.warn(err.stack)})
  page.on('console',m=>{if(m.type()==='error'){errors.push(m.text());console.warn(m.text().slice(0,3200))}else if(process.env.VERBOSE||['warning','info'].includes(m.type()))console.log(m.text().slice(0,900))})
  page.on('response',r=>{if(r.status()>=400){errors.push([r.status(),r.url()]);console.error(errors.at(-1))}})
  await body(page,errors)
  if(errors.length)throw Error(errors.length+' browser errors')
 } finally {await browser?.close();proc?.kill()}
}
export const frames=(page,n)=>page.evaluate(n=>new Promise(r=>{const step=()=>--n?requestAnimationFrame(step):r();requestAnimationFrame(step)}),n)
export async function gpu(page){
 const info=await page.evaluate(()=>{
  let g=[...document.querySelectorAll('canvas')].map(e=>e.getContext('webgl2')).find(Boolean)
  const e=g?.getExtension('WEBGL_debug_renderer_info')
  return {renderer:e&&g.getParameter(e.UNMASKED_RENDERER_WEBGL), size:[g?.drawingBufferWidth,g?.drawingBufferHeight]}
 })
 if(!/metal/i.test(info.renderer))throw Error('Wrong renderer '+JSON.stringify(info))
 return info
}
export function summary(data){
 const ms=data.slice().sort((a,b)=>a-b), pct=p=>+ms[Math.floor(ms.length*p)].toFixed(2)
 return {n:ms.length,fps:+(1000*ms.length/ms.reduce((a,b)=>a+b,0)).toFixed(2),p50:pct(.50),p95:pct(.95),p99:pct(.99),over25:ms.filter(t=>t>25).length,max:+ms.at(-1).toFixed(2)}
}

// For stills only, while a player may be using the chapter on port 4466.
// Read the public campaign assets without writing to that project or
// opening a second port. Only this test tab sees the older workspace.
async function stillsFromDisk(page){
 const mime={'.glb':'model/gltf-binary','.hdr':'application/octet-stream','.ktx2':'image/ktx2','.mjs':'text/javascript'}
 await page.route(url+'**',async route=>{
  const u=new URL(route.request().url()),resource=decodeURIComponent(u.pathname)
  if(!/^\/(?:$|(?:index|campaign)\.html$|(?:styles|game)\.css$|(?:art|fonts|labs|src|node_modules\/three(?:-mesh-bvh)?)\/)/.test(resource))return route.abort()
  const root=/^\/(?:art|fonts)\//.test(resource)?resolve(original,'public'):resolve(original)
  const file=resolve(root,'.'+resource+(resource.endsWith('/')?'index.html':''))
  if(!file.startsWith(root+sep))return route.abort()
  try{
   await route.fulfill({path:file,contentType:mime[extname(file)],headers:{'Cache-Control':'no-store'}})
  }catch{await route.abort().catch(()=>{})}
 })
}

