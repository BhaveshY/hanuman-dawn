import {FrameSample} from './frame-sample.js'
// Local callback timing. No pixel readbacks or per-frame allocations.
// A callback interval includes browser scheduling. Time in step() includes
// submitting the frame and any driver stalls, not asynchronous GPU work.
export class Pacing{
 constructor(gl){
  this.gpu=gl?new FrameSample(gl):null
  this.times=new Float64Array(1024)
  this.work=new Float32Array(this.times.length)
  this.update=new Float32Array(this.times.length)
  this.touch=new Uint8Array(this.times.length)
  this.reset()
 }
 reset(){
  this.gpu?.reset()
  this.count=0
  this.firstRate=0
 }
 add(now,work,update=null,touch=false){
  const n=this.count++,slot=n%this.times.length
  if(n&&update!=null)this.gpu?.step(now,now-this.times[(n-1)%this.times.length])
  this.times[slot]=now;this.work[slot]=work
  this.touch[slot]=+touch
  this.update[slot]=update??-1
  if(!n)this.start=now
  const elapsed=now-this.start
  if(!this.firstRate&&elapsed>=3000)this.firstRate=Math.round(n*1000/elapsed)
 }
 details(){
  if(!this.count)return ''
  const {count,times,touch}=this,end=count-1,size=times.length,last=times[end%size]
  const frames=[0,0],elapsed=[0,0],lines=[]
  for(let i=end;i>Math.max(0,count-size);i--){
   const prev=(i-1)%size
   if(last-times[prev]>12000)break
   const k=touch[prev]
   if(k!==touch[i%size])continue
   frames[k]++
   elapsed[k]+=times[i%size]-times[prev]
  }
  const fps=k=>Math.round(frames[k]*1000/elapsed[k])
  if(elapsed[1]>=1000&&elapsed[0]>=1000)
   lines.push('Touch held · '+fps(1)+' fps · released · '+fps(0)+' fps')
  const result=this.gpu?.summary(last)
  if(result)lines.push(result)
  return lines.length?'\n'+lines.join('\n'):''
 }
 report(){
  const {count,times,work}=this
  if(count<2)return null
  const end=count-1,size=times.length,last=times[end%size]
  const gaps=[],cost=[],updates=[],submits=[]
  for(let i=end;i>Math.max(0,count-size);i--){
   const previous=times[(i-1)%size]
   if(last-previous>5000)break
   gaps.push(times[i%size]-previous)
   const slot=(i-1)%size,update=this.update[slot]
   cost.push(work[slot])
   if(update>=0){
    updates.push(update)
    submits.push(Math.max(0,work[slot]-update))
   }
  }
  const span=last-times[(end-gaps.length)%size]
  if(span<1000)return null
  const order=(a,b)=>a-b
  gaps.sort(order);cost.sort(order)
  const p95=Math.ceil(.95*gaps.length)-1
  // Never subtract percentiles. The slowest animation frames may
  // be different from the frames that wait longest for the driver.
  const stages=updates.length===cost.length?
   {update:updates.sort(order)[p95],submit:submits.sort(order)[p95]}:{}
  return {...stages,fps:Math.round(1000*gaps.length/span),first:this.firstRate,
   seconds:Math.round((last-this.start)/1000),span:Math.round(span/1000),
   gap:gaps[p95],work:cost[p95]}
 }
}
