// Recompute lighting when architecture, foliage, river or terrain changes.
// Each step releases the shared Mac between jobs. Only the two WebGL
// sampling steps use Chromium, in the same slot as the gameplay tests.
import {spawnSync} from 'node:child_process'
import {mkdirSync} from 'node:fs'
import {resolve} from 'node:path'

const js=process.execPath,root=resolve('.cache')
for(const d of ['clang','radiance','flume'])mkdirSync(resolve(root,d),{recursive:true})
const env={...process.env,TMPDIR:resolve(root,'clang'),VECLIB_MAXIMUM_THREADS:'1',OMP_NUM_THREADS:'1',OPENBLAS_NUM_THREADS:'1'}
const job=(browser,...args)=>{
 const flags=browser?['--browser']:[]
 const {error,status,signal}=spawnSync('python3',['tools/dawn-seat.py',...flags,'nice','-n','10',...args],{env,stdio:'inherit'})
 if(error)throw error
 if(status!==0)throw Error(args.join(' ')+' failed ('+(signal||status)+')')
}
const cpu=(...args)=>job(false,...args)
const metal=file=>job(true,js,'tools/radiance/'+file+'.mjs')
const compile=(folder,name)=>cpu('clang++','-O3','-std=c++20','-ffp-contract=fast','-mcpu=native','-Wall','-Wextra','-pthread','tools/'+folder+'/'+name+'.cpp','-o','.cache/'+folder+'/'+name)
const jobs={
 water(){
  cpu(js,'tools/flume/survey.mjs')
  compile('flume','current')
  for(const height of ['low','high']){
   cpu('.cache/flume/current',height)
   cpu('python3','tools/flume/plate.py',height)
  }
  cpu(js,'tools/flume/pack.mjs')
 },
 materials(){metal('materials')},
 geometry(){
  cpu(js,'tools/radiance/geometry.mjs')
  cpu(js,'tools/radiance/samples.mjs')
 },
 trace(){
  compile('radiance','bounce')
  cpu('.cache/radiance/bounce','192','96','2','3')
 },
 pack(){cpu(js,'tools/radiance/pack.mjs')},
 temple(){metal('sanctum')}
}
const which=process.argv.slice(2)
for(const name of which)if(!Object.hasOwn(jobs,name))throw Error('Unknown phase '+name)
for(const name of which.length?which:Object.keys(jobs)){
 console.log('Lighting · '+name)
 console.time(name)
 jobs[name]()
 console.timeEnd(name)
}

