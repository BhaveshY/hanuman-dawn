// Capture incident radiance in the actual game with the sculpture removed.
// Convolve off-line in linear light. No extra scene pass is required at play.
import {run,gpu} from '../browser.mjs'
import {mkdirSync,writeFileSync} from 'node:fs'
import {gzipSync} from 'node:zlib'
import {DataUtils} from 'three'
import {shrine} from '../../src/play/court.js'
const count=160,w=160,h=w/2,heights=[.493,1.37,2.127],widths=[.159,.332,.569]
const keep=[]
mkdirSync('.cache/studio',{recursive:true})
await run(async(page,errors)=>{
 await page.goto('/workshop.html?land')
 await page.waitForFunction(()=>window.ready||window.failed,null,{timeout:49000})
 console.log(await gpu(page))
 const focus=shrine.at(0,shrine.floor,2.71).toArray()
 await page.evaluate(f=>{
  snap({id:86,at:f,eye:[245.42,3.319,-36.29],aim:[246.32,3.176,-39.32],time:27,actor:false})
 },focus)
 for(const high of heights){
  const origin=shrine.at(0,shrine.floor+high,.755).toArray()
  const shots=await page.evaluate(async({n,origin})=>{
   const T=await import('three')
   const {set,film}=station
   const {gl,scene}=film
   const v=(x=0,y=0,z=0)=>new T.Vector3(x,y,z),start=v().fromArray(origin)
   const target=new T.WebGLRenderTarget(n,n,{type:T.HalfFloatType})
   const camera=new T.PerspectiveCamera(90,1,.012,460)
   camera.position.copy(start)
   const array=new Uint16Array(n*n*4)
   set.cull(camera)
   scene.traverse(m=>{if(m.name==='surya'||m.material?.name==='surya')m.visible=false})
   const out=[]
   for(const axis of [[0,0,1],[0,0,-1],[1,0,0],[-1,0,0],[0,1,0],[0,-1,0]]){
    const toward=v(...axis)
    camera.up.set(0,1,0)
    if(axis[1])camera.up.set(0,0,-axis[1])
    camera.lookAt(start.clone().add(toward))
    camera.updateMatrixWorld(true)
    film.gardenView?.(camera,film.light.u.breeze.value)
    gl.setRenderTarget(target);gl.render(scene,camera)
    gl.readRenderTargetPixels(target,0,0,n,n,array)
    const raw=new Uint8Array(array.buffer)
    let encoded=''
    for(let i=0;i<raw.length;i+=16384)encoded+=String.fromCharCode(...raw.subarray(i,i+16384))
    out.push({axis,right:v(1,0,0).applyQuaternion(camera.quaternion).toArray(),up:camera.up.toArray(),raw:btoa(encoded)})
   }
   gl.setRenderTarget(null);target.dispose()
   return out
  },{origin,n:count})
  keep.push(shots.map(({axis,right,up,raw})=>{
   const b=Buffer.from(raw,'base64'),f=new Uint16Array(b.buffer,b.byteOffset,b.byteLength/2)
   return {axis,right,up,colors:Float32Array.from(f,x=>Math.min(16,Math.max(0,DataUtils.fromHalfFloat(x))))}
  }))
 }
 if(errors.length)throw Error(errors.join('\n'))
})
const {sin,cos,sqrt,PI,abs,max,min}=Math
const TAU=2*PI
function add(scene,x,y,z,k,sum){
 const ax=abs(x),ay=abs(y),az=abs(z)
 const id=ax>=ay&&ax>=az?(x>0?2:3):ay>az?(y>0?4:5):(z>0?0:1)
 const {right:r,up:u,colors:map}=scene[id]
 const length=max(ax,ay,az)
 const a=min(count-1,max(0,Math.floor(count*.5*(1+(x*r[0]+y*r[1]+z*r[2])/length))))
 const b=min(count-1,max(0,Math.floor(count*.5*(1+(x*u[0]+y*u[1]+z*u[2])/length))))
 const f=(a+b*count)*4
 for(let c=0;c<3;c++)sum[c]+=map[f+c]*k
}
function samples(roughness){
 const alpha=roughness**2
 const n=176
 const l=[]
 for(let i=0;i<n;i++){
  const x=(i+.5)/n
  const p=2*(1-x)/(1+(alpha*alpha-1)*x)-1
  if(p<=0)continue
  const angle=i*2.39996323,r=sqrt(1-p*p)
  l.push([r*cos(angle),r*sin(angle),p])
 }
 return l
}
const all=Buffer.alloc(w*h*heights.length*widths.length*3)
const curve=x=>Math.round(min(1,Math.log2(1+max(x,0)*48)/9.6)*255)
let index=0,peak=0,total=0
for(const scene of keep)for(const width of widths){
 const points=samples(width)
 for(let row=0;row<h;row++){
  const t=(row+.5)*PI/h,y=-cos(t),l=sin(t)
  for(let col=0;col<w;col++){
   const theta=((col+.5)/w-.5)*TAU
   const x=sin(theta),z=cos(theta)
   const c=[0,0,0]
   let weight=0
   for(const [a,b,p] of points){
    const f=l*p-y*b
    add(scene,x*f+z*a,y*p+l*b,z*f-x*a,p,c)
    weight+=p
   }
   for(let j=0;j<3;j++){
    const s=c[j]/weight
    if(!Number.isFinite(s))throw Error('Nonfinite radiance')
    peak=max(peak,s);total+=s
    all[index++]=curve(s)
   }
  }
 }
}
const data=gzipSync(all,{level:9})
console.log('bytes',data.length,'peak',peak,'mean',total/all.length)
writeFileSync('art/light/sanctum.silk',data)
writeFileSync('.cache/studio/altar.rgb',all)

