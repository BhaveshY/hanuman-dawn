// Use a completed trip as a shot list. Sample the live colour buffer on
// those same ticks, before the browser discards it or draws its HTML layer.
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {mkdirSync,readFileSync,writeFileSync} from 'node:fs'

export function shotList(name){
 const read=file=>JSON.parse(readFileSync('evidence/'+name+'/'+file+'.json'))
 const {final,stops}=read('record'),{seed,events}=read('continuity')
 assert.equal(final.state,'end')
 const length=Math.round(final.chapterTime*60),marks=new Map()
 function mark(frame,label){
  const tick=Math.round(frame)
  if(tick>0&&tick<length)marks.set(tick,label)
 }
 mark(24,'The courtyard');mark(103,'The first basket')
 for(const [i,s] of stops.entries()){
  const end=stops[i+1]?.t??final.chapterTime
  mark((s.t*.55+end*.45)*60,s.i+' · '+s.label)
 }
 const eventsOfInterest=new Set(['swing','carry','catchHand','rain','secret','basket','fasten','dawn','splash','catch','lift'])
 const fight=new Set(['appear','parry','opening','lift','settle','free','evade','thunder','splinter','scuff'])
 for(const [i,key,,effect] of events){
  if(eventsOfInterest.has(key))mark(i+8,key)
  if(key==='spirit'&&fight.has(effect))mark(i+3,'Forest · '+effect)
  if(key==='leap')for(const dt of [0,8,24,44,86,170,310,480])mark(i+dt,'Leap +'+dt)
 }
 const frames=[...marks].sort((a,b)=>a[0]-b[0]).map(([tick,label])=>({tick,label,file:'frame-'+String(tick).padStart(5,'0')+'.png'}))
 return {name,seed,length,frames}
}

export async function collectFrames(page,out,name){
 const shots=shotList(name),folder=out+'/frames'
 mkdirSync(folder,{recursive:true})
 const records=new Map(shots.frames.map(row=>[row.tick,row]))
 await page.exposeFunction('saveRouteFrame',(tick,encoded)=>{
  const row=records.get(tick)
  assert.ok(row&&!row.hash,'Unexpected sample '+tick)
  const file=Buffer.from(encoded,'base64')
  assert.equal(file.readUInt32BE(16),1440)
  assert.equal(file.readUInt32BE(20),810)
  row.hash=createHash('sha256').update(file).digest('hex')
  writeFileSync(folder+'/'+row.file,file)
 })
 await page.evaluate(({ticks,seed})=>{
  const sample=new Set(ticks),g=window.game,step=g.step
  const pending=window.saves=[]
  if(seed!==window.continuity.seed)throw Error('Different encounter selection')
  g.step=function(dt,render){
   const f=g.film.presentations,previous=window.continuity.ticks.length
   const result=step.apply(this,arguments)
   const tick=window.continuity.ticks.length
   if(tick===previous||!sample.has(tick))return result
   if(!render||g.film.presentations!==f+1)throw Error('No frame for tick '+tick)
   const image=g.film.gl.domElement.toDataURL('image/png').split(',')[1]
   pending.push(window.saveRouteFrame(tick,image))
   return result
  }
 },{ticks:[...records.keys()],seed:shots.seed})
 return async()=>{
  const length=await page.evaluate(async()=>{
   await Promise.all(window.saves)
   return window.continuity.ticks.length
  })
  assert.equal(length,shots.length)
  assert.ok(shots.frames.every(row=>row.hash),'Missing colour frames')
  writeFileSync(folder+'/samples.json',JSON.stringify(shots,null,1)+'\n')
  console.log('Saved '+records.size+' colour frames from '+length+' ticks')
 }
}
