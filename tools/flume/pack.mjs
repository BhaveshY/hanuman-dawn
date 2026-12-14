import {gzipSync} from 'node:zlib'
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs'
const w=2048,h=448,n=w*h
const source=Buffer.concat(['low','high'].map(l=>readFileSync('.cache/flume/'+l+'.rgba')))
if(source.length!==8*n)throw Error('Incorrect flume dimensions')
// Run-lengths are long outside the active river. Isolate components
// and use a first difference inside each row to compress the gradient.
const bytes=Buffer.alloc(source.length)
for(let j=0;j<4;j++)for(let i=0;i<2*n;i++){
 const a=source[i*4+j],b=i%w?source[i*4+j-4]:0
 bytes[j*2*n+i]=(a-b)&255
}
const data=gzipSync(bytes,{level:9})
console.log('Stream map',source.length,'->',data.length)
mkdirSync('art/light',{recursive:true})
writeFileSync('art/light/stream.silk',data)
