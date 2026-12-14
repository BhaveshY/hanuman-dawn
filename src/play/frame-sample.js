// Device preview only. A WebGL fence marks completion of earlier commands,
// including any queued frames. It does not measure presentation time.
// Only sample after consecutive slow callbacks. Never wait for the GPU.
export class FrameSample{
 constructor(gl){
  this.gl=gl
  this.samples=[]
  this.reset()
 }
 cancel(){
  if(this.sync){
   clearTimeout(this.timer)
   this.gl.deleteSync(this.sync)
   this.sync=null
  }
  if(this.previous)this.gl.deleteSync(this.previous)
  if(this.world)this.gl.deleteSync(this.world)
  this.world=this.previous=null
 }
 reset(){
  this.cancel()
  this.slow=0
  this.next=0
  this.samples.length=0
 }
 // Mark phase boundaries only on a frame due to be sampled. These
 // markers share a deadline so an older backlog cannot be assigned
 // to the current frame's image processing.
 begin(now,gap){
  if(gap<=24||this.slow<2||now<this.next||this.sync||this.previous)return
  this.previous=this.gl.fenceSync(this.gl.SYNC_GPU_COMMANDS_COMPLETE,0)
 }
 scene(wet){
  if(!this.previous||this.world||this.sync)return
  this.wet=!!wet
  this.world=this.gl.fenceSync(this.gl.SYNC_GPU_COMMANDS_COMPLETE,0)
 }
 step(now,gap){
  this.slow=gap>24?this.slow+1:0
  if(this.slow<3||now<this.next||this.sync)return
  const gl=this.gl
  this.next=now+650
  const sync=this.sync=gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE,0)
  if(!sync){this.cancel();return}
  const start=performance.now()
  this.timer=setTimeout(()=>{
   if(this.sync!==sync)return
   const age=performance.now()-start
   const status=gl.clientWaitSync(sync,0,0)
   const pending=status===gl.TIMEOUT_EXPIRED
   let stage=null
   if(this.world&&pending){
    const world=gl.clientWaitSync(this.world,0,0)
    if(world===gl.TIMEOUT_EXPIRED){
     const old=gl.clientWaitSync(this.previous,0,0)
     if(old!==gl.WAIT_FAILED)stage=old===gl.TIMEOUT_EXPIRED?'previous':'scene'
    }else if(world!==gl.WAIT_FAILED)stage='finish'
   }
   const wet=this.world?this.wet:null
   this.cancel()
   if(status===gl.WAIT_FAILED)return
   this.samples.push({now,age,pending,stage,wet})
   if(this.samples.length>16)this.samples.shift()
  },20)
 }
 summary(now){
  const recent=this.samples.filter(s=>now-s.now<=10000)
  if(!recent.length)return ''
  const ages=recent.map(s=>s.age).sort((a,b)=>a-b)
  const delay=Math.round(ages[Math.floor(ages.length/2)])
  const pending=recent.filter(s=>s.pending).length
  const result='GPU pending · '+pending+'/'+recent.length+' checks · median check delay '+delay+' ms'
  const marked=recent.filter(s=>s.wet!=null)
  if(!marked.length)return result
  const hits=key=>marked.filter(s=>s.stage===key).length
  return result+'\nEarlier frames '+hits('previous')+' · scene '+hits('scene')+' · finish '+hits('finish')+
   '\nWater pass · '+marked.filter(s=>s.wet).length+'/'+marked.length+' samples'
 }
}
