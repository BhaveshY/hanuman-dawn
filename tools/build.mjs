// Build a small self-contained static folder. Never include a test bridge,
// private reference art, evidence, raw samples or the old campaign.
import {build} from 'esbuild'
import {cp,readFile,writeFile,mkdir,rename,rm,readdir,stat} from 'node:fs/promises'
import {createHash} from 'node:crypto'
import {basename,join} from 'node:path'
import {fileURLToPath} from 'node:url'

process.chdir(fileURLToPath(new URL('../',import.meta.url)))
const trial=process.argv[2]==='--trial'&&process.argv[3]
if(trial&&!/^[a-zA-Z0-9_-]+$/.test(trial))throw Error('Use a simple trial name')
if(process.argv[2]&&!trial)throw Error('Usage: node tools/build.mjs [--trial name]')
const dest=trial?'.cache/bench/'+trial:'.cache/build-'+process.pid
await mkdir(dest,{recursive:true})
const bundle=await build({
 entryPoints:['src/main.js'],bundle:true,format:'esm',target:['safari17','chrome122','firefox125'],
 outdir:dest,entryNames:'chapter-[hash]',minify:true,treeShaking:true,
 define:{STUDIO:'false'},metafile:true,legalComments:'eof'
})
const entries=Object.entries(bundle.metafile.outputs)
if(entries.length!==1)throw Error('Unexpected game bundles')
const [file,desc]=entries[0]
if(Object.keys(desc.inputs).some(path=>path.includes('studio')||path.includes('contact-sheet')||path.includes('grove-study')||path.includes('grove-bounce')||path.includes('grove-resolve')||path.includes('grove-demo')))throw Error('Studio module in release')
// Keep measured builds off the live page. Both go through the compiler
// above and the same checks for accidental inclusion of developer tools.
if(trial){
 const code=await readFile(file)
 const hash=createHash('sha256').update(code).digest('hex')
 await writeFile(join(dest,'trial.json'),JSON.stringify({file:basename(file),hash,bytes:code.length}))
 await cp('src',join(dest,'src'),{recursive:true})
 console.log(trial,basename(file),hash)
 process.exit(0)
}
const source=await readFile('index.html','utf8')
const style=await build({entryPoints:['dawn.css'],bundle:false,minify:true,write:false,logLevel:'error'})
const css=style.outputFiles[0].contents
const shortHash=b=>createHash('sha256').update(b).digest('hex').slice(0,10)
const cssName='chapter-'+shortHash(css)+'.css'
const html=source.replace(/<script type="importmap">.*?<\/script>\s*/,'').replace('src/main.js',basename(file)).replace('dawn.css',cssName)
if(/node_modules|src\/main/.test(html))throw Error('Dev path in index')
await writeFile(join(dest,'index.html'),html)
await writeFile(join(dest,cssName),css)
await cp('CREDITS.md',join(dest,'CREDITS.md'))
await cp('art',join(dest,'art'),{
 recursive:true,filter:f=>!/(bark-dark|ground-forest)(-n)?\.webp$/.test(f)&&!/(?:bal\.silk|bal\.shade|study\.glb)$/.test(f)&&!basename(f).startsWith('.')&&basename(f)!=='flora'
})
const lengths={},assets={}
for(const key of (await readdir(dest,{recursive:true})).sort()){
 const f=join(dest,key),info=await stat(f)
 if(!info.isFile())continue
 const group=key.startsWith('art/')?key.split('/')[1]:'game'
 lengths[group]=(lengths[group]||0)+info.size
 assets[key]={bytes:info.size,sha256:createHash('sha256').update(await readFile(f)).digest('hex')}
}
const total=Object.values(lengths).reduce((a,b)=>a+b,0)
const list={total,lengths,assets}
await writeFile('.cache/manifest.json',JSON.stringify(list,null,2))
await rm('dist',{recursive:true,force:true})
await rename(dest,'dist')
console.log(Object.keys(assets).length+' files, '+(total/1e6).toFixed(2)+' MB',lengths)

