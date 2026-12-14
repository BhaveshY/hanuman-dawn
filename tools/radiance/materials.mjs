// Export the same painted leaf mask and mean linear reflectances the game
// uses. A true alpha hit matters in this very dense tropical canopy.
import {run,gpu} from '../browser.mjs'
import {mkdirSync,writeFileSync} from 'node:fs'
const root='.cache/radiance/'
mkdirSync(root,{recursive:true})
await run(async page=>{
 await page.goto('/workshop.html?land')
 await page.waitForFunction(()=>window.ready||window.failed,null,{timeout:49000})
 console.log(await gpu(page))
 const {side,mask,palette,textureUnits}=await page.evaluate(()=>{
  const {set,film}=station
  const screen=film.gl.getContext()
  const palette={},linear=x=>x<=.04045?x/12.92:((x+.055)/1.055)**2.4
  const tex=set.material.canopy.uniforms.foliage.value
  const img=tex.image,side=img.width,canvas=document.createElement('canvas')
  canvas.width=canvas.height=side
  const ctx=canvas.getContext('2d');ctx.drawImage(img,0,0)
  const raw=ctx.getImageData(0,0,side,side).data
  let mask=''
  for(let y=0;y<side;y++){
   let ptr=((tex.flipY?side-1-y:y)*side*4)+3
   const row=new Uint8Array(side)
   for(let x=0;x<side;x++,ptr+=4)row[x]=raw[ptr]
   mask+=String.fromCharCode(...row)
  }
  for(const [name,map] of Object.entries({...set.textures,canopy:tex})){
   if(!map.image||name.endsWith('-n'))continue
   const c=document.createElement('canvas'),s=map===tex?side:384
   c.width=c.height=s
   const ctx=c.getContext('2d')
   ctx.drawImage(map.image,0,0,s,s)
   const {data}=ctx.getImageData(0,0,s,s)
   const sum=[0,0,0]
   let hits=0
   for(let i=0;i<data.length;i+=4){
    if(data[i+3]<82)continue
    for(let k=0;k<3;k++)sum[k]+=linear(data[i+k]/255)
    hits++
   }
   palette[name]=sum.map(q=>+(q/Math.max(1,hits)).toFixed(5))
  }
  return {side,mask:btoa(mask),palette,textureUnits:[screen.getParameter(screen.MAX_TEXTURE_IMAGE_UNITS),screen.getParameter(screen.MAX_3D_TEXTURE_SIZE)]}
 })
 const buf=Buffer.from(mask,'base64')
 const coverage=buf.reduce((a,n)=>a+(n>=82),0)/buf.length
 if(buf.length!==side**2||coverage<.01||coverage>.88)throw Error('Missing leaf alpha')
 console.log({side,coverage,textureUnits,palette})
 writeFileSync(root+'leaf.mask',buf)
 writeFileSync(root+'palette.json',JSON.stringify({side,coverage,palette},null,1))
})
