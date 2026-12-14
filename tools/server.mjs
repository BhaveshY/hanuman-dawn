import {createServer} from 'node:http'
import {createReadStream} from 'node:fs'
import {stat} from 'node:fs/promises'
import {extname,resolve} from 'node:path'
import {fileURLToPath} from 'node:url'

const dist=process.argv[2]==='dist'
const workspace=fileURLToPath(new URL('../',import.meta.url))
const root=dist?fileURLToPath(new URL('../dist/',import.meta.url)):workspace
// The one-page test harness can share this loopback port with a local
// play session. Ordinary tabs always get the packaged chapter.
const checks=dist&&process.argv.includes('--checks')
const port=Number(process.env.PORT||4466)
const mime={html:'text/html; charset=utf-8',js:'text/javascript',mjs:'text/javascript',css:'text/css',json:'application/json',png:'image/png',jpg:'image/jpeg',webp:'image/webp',svg:'image/svg+xml',woff2:'font/woff2',glb:'model/gltf-binary',shade:'application/octet-stream',silk:'application/octet-stream',wasm:'application/wasm',mp3:'audio/mpeg',ogg:'audio/ogg',txt:'text/plain',md:'text/plain'}
createServer(async(req,res)=>{
 try{
  const key=decodeURIComponent(new URL(req.url,'http://127.0.0.1/').pathname.slice(1))||'index.html'
  // Bookmarks to the retired courtyard comparison now open the chapter.
  if(key==='grove.html')return res.writeHead(302,{Location:'/', 'Cache-Control':'no-store'}).end()
  const dev=!dist||checks&&req.headers['x-dawn-entry']==='rehearsal'
  if(dev&&!/^(index\.html|dawn\.css|src\/|art\/|node_modules\/three\/|CREDITS\.md|workshop\.html)/.test(key))throw 404
  const folder=dev?workspace:root
  const path=resolve(folder,key),type=mime[extname(path).slice(1)]
  if(!type||!path.startsWith(folder)||key.includes('..'))throw 404
  const f=await stat(path)
  if(!f.isFile())throw 404
  res.setHeader('Vary','X-Dawn-Entry')
  res.setHeader('Cache-Control',dev?'no-store':'no-cache')
  if(!dev&&!req.headers.range&&(req.method==='GET'||req.method==='HEAD')){
   // The portable server can stay up through a rebuild. Always revalidate
   // the installed file. A replacement changes its identity or write time.
   const tag=`W/"${f.ino}-${f.size}-${f.mtimeMs}-${f.ctimeMs}"`
   res.setHeader('ETag',tag)
   if(req.headers['if-none-match']?.split(/\s*,\s*/).includes(tag))
    return res.writeHead(304).end()
  }
  let start=0,end=f.size-1,status=200
  const m=/^bytes=(\d+)-(\d*)$/.exec(req.headers.range||'')
  if(m){
   start=Number(m[1]);end=Math.min(end,Number(m[2]||end))
   if(start>end)throw 416
   status=206
   res.setHeader('Content-Range',`bytes ${start}-${end}/${f.size}`)
  }
  res.writeHead(status,{'Content-Type':type,'Accept-Ranges':'bytes','Content-Length':end-start+1})
  if(req.method==='HEAD')return res.end()
  createReadStream(path,{start,end}).on('error',()=>res.destroy()).pipe(res)
 }catch(e){res.writeHead(e===416?416:404).end()}
}).listen(port,'127.0.0.1',()=>console.log('Child of the Wind · http://127.0.0.1:'+port+'/'))
