// Make a closed static publication from the release manifest. Neither the
// local test server nor the repository is part of the upload.
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {lstat,mkdir,readFile,readdir,writeFile} from 'node:fs/promises'
import {dirname,join} from 'node:path'

const {assets,total}=JSON.parse(await readFile('.cache/manifest.json'))
const publicDir='.cache/release/web'
const sha=data=>createHash('sha256').update(data).digest('hex')
const files=Object.keys(assets)
const code=files.filter(path=>/^chapter-[\w-]+\.(js|css)$/.test(path))
assert.equal(code.length,2)
const allowed=/^(?:index\.html|CREDITS\.md|chapter-[\w-]+\.(?:js|css)|art\/(?:draco\/draco_(?:decoder\.wasm|wasm_wrapper\.js)|(?:fonts|licences)\/[\w.-]+\.(?:txt|woff2)|(?:cast|ground|katha|leaves|light|props|stage)\/[\w-]+\.(?:glb|webp|silk|shade|mp3)|sound\/(?:hands\.json|[\w-]+\.mp3)))$/
const sensitive=/-----BEGIN [\w ]*PRIVATE KEY-----|(?:gh[pousr]_|github_pat_|AKIA|ASIA|sk-[A-Za-z0-9_-]+-|xox[bp]-|nfp_)[a-zA-Z0-9_-]{16,}|sourceMappingURL|(?:\/Users\/|\/Volumes\/|\/private\/var\/|\/var\/folders\/|file:\/\/\/|127\.0\.0\.1|localhost:)|window\.(?:game|studio|failed)\b|studio-tools\.js|__VITE_|\.env\b/
const manifest={}
let bytes=0
for(const name of files){
 assert.ok(allowed.test(name)&&!name.includes('..'),name)
 const src=join('dist',name)
 assert.ok((await lstat(src)).isFile(),name)
 const data=await readFile(src)
 assert.deepEqual({bytes:data.length,sha256:sha(data)},assets[name],name)
 assert.ok(!sensitive.test(data.toString('latin1')),'Review before publishing '+name)
 manifest[name]=sha(data)
 bytes+=data.length
}
assert.equal(bytes,total)
const page=await readFile('dist/index.html','utf8')
assert.ok(code.every(name=>page.includes('"'+name+'"')))
assert.equal((page.match(/<script\b/g)||[]).length,1)
assert.ok(!/https?:\/\/(?!www\.w3\.org)|\son\w+=|<iframe\b|<form\b/i.test(page))
const rules=[
 '/*',
 "  Content-Security-Policy: default-src 'none'; script-src 'self' 'wasm-unsafe-eval'; worker-src blob:; style-src 'self'; connect-src 'self' data: blob:; img-src 'self' data: blob:; media-src 'self' blob:; font-src 'self'; frame-ancestors 'none'; object-src 'none'; base-uri 'none'; form-action 'none'; upgrade-insecure-requests",
 '  Strict-Transport-Security: max-age=31536000',
 '  Referrer-Policy: no-referrer',
 '  X-Content-Type-Options: nosniff',
 '  X-Frame-Options: DENY',
 '  Cross-Origin-Opener-Policy: same-origin',
 '  Cross-Origin-Resource-Policy: same-origin',
 '  Permissions-Policy: camera=(), microphone=(), geolocation=(), payment=(), usb=(), accelerometer=(), gyroscope=(), magnetometer=(), gamepad=(self), fullscreen=(self), autoplay=(self)',
 '  X-Robots-Tag: noindex',
 ...['/','/index.html','/art/*','/CREDITS.md'].flatMap(p=>[p,'  Cache-Control: public, max-age=0, must-revalidate']),
 ...code.flatMap(p=>['/'+p,'  Cache-Control: public, max-age=31536000, immutable']),
 ''
].join('\n')
await mkdir(publicDir,{recursive:true})
const list=async()=>{const paths=[];for(const p of await readdir(publicDir,{recursive:true})){
 const entry=await lstat(join(publicDir,p))
 assert.ok(!entry.isSymbolicLink(),p)
 if(!entry.isDirectory())paths.push(p)
}return paths.sort()}
const permitted=[...files,'_headers'].sort()
for(const path of await list())assert.ok(permitted.includes(path),'Unexpected file in static upload '+path)
for(const name of files){
 const dest=join(publicDir,name)
 await mkdir(dirname(dest),{recursive:true})
 const data=await readFile(join('dist',name))
 assert.equal(sha(data),manifest[name])
 await writeFile(dest,data)
}
await writeFile(publicDir+'/_headers',rules)
assert.deepEqual(await list(),permitted)
for(const name of files)assert.equal(sha(await readFile(join(publicDir,name))),manifest[name])
const report={bytes,files:files.length,assets:manifest,headers:sha(rules),digest:sha(JSON.stringify(manifest)+rules)}
await mkdir('evidence/release',{recursive:true})
await writeFile('evidence/release/approved.json',JSON.stringify(report,null,1)+'\n')
console.log('Verified',files.length,'files,',bytes,'bytes plus host headers.',report.digest)
