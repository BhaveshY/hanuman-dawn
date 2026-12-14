// The adventure's audio clock is suspended while a leaf is open. Share
// decoded ambience with it, but never consume a sample of paused dialogue.
import {audioContext,resumePlayback} from './playback.js'

const beds=[
 ['canopy',3.3,.096],['current',9.4,.098],['canopy',23.6,.096],
 ['current',5.81,.118],['shower',7.23,.093],['cicadas',6.84,.086],
 ['ridge',4.3,.126],['ridge',18.62,.088]
]
export class FolioSound{
 constructor(game,changed){
  this.game=game;this.changed=changed;this.revision=0;this.status='rest'
 }
 set(status){
  this.status=status;this.changed()
 }
 halt(close=false){
  this.revision++
  const context=this.ctx
  if(context){
   const t=context.currentTime
   if(this.gain){
    const g=this.gain.gain
    g.cancelScheduledValues(t);g.setTargetAtTime(0,t,.009)
    for(const node of this.active||[])node.stop(t+.046)
   }
   this.gain=null;this.active=[]
   if(close){
    setTimeout(()=>context.close().catch(()=>{}),66)
    this.ctx=null
   }
  }
  this.offset=0;this.length=0
  this.set('rest')
 }
 get elapsed(){
  return this.status==='playing'?Math.max(0,this.ctx.currentTime-this.epoch):this.offset||0
 }
 get running(){return this.status==='playing'||this.status==='loading'}
 gainChange(){
  const o=this.game.options
  if(this.gain)this.gain.gain.setTargetAtTime(o.muted?0:o.volume,this.ctx.currentTime,.054)
 }
 async toggle(id){
  if(this.status==='playing'){
   const t=this.elapsed
   this.halt()
   this.offset=t;this.set('paused')
   return
  }
  if(this.status==='loading'){this.halt();return}
  const {sound,options}=this.game
  const tag=++this.revision
  try{
   sound.setup()
   const c=this.ctx||=audioContext('playback')
   const [bed,from,level]=beds[id]
   this.set('loading')
   const [voice,air]=await Promise.all([sound.buffer(id,'katha'),sound.buffer(bed).catch(()=>null),resumePlayback(c)])
   if(tag!==this.revision)return
   const start=c.currentTime+.037,seek=this.offset||0
   this.epoch=start-seek;this.length=voice.duration
   const mix=this.gain=c.createGain();mix.connect(c.destination)
   mix.gain.value=0;this.gainChange()
   this.active=[]
   const send=(buf,gain,at,fade)=>{
    const source=c.createBufferSource(),g=c.createGain()
    const offset=seek+at
    const length=Math.min(buf.duration-offset,voice.duration-seek)
    if(length<.012)return
    source.buffer=buf;source.connect(g);g.connect(mix)
    const width=Math.min(.48*length,fade)
    g.gain.setValueAtTime(0,start)
    g.gain.linearRampToValueAtTime(gain,start+width)
    g.gain.setValueAtTime(gain,start+length-width)
    g.gain.linearRampToValueAtTime(0,start+length)
    this.active.push(source);source.start(start,offset,length)
    return source
   }
   if(air)send(air,level*options.ambient,Math.min(from,Math.max(0,air.duration-voice.duration-.02)),.467)
   const main=send(voice,.93*options.voices,0,.016)
   if(!main){this.halt();return}
   this.set('playing')
   main.onended=()=>{
    if(tag!==this.revision)return
    this.offset=0;this.set('done')
   }
  }catch{
   if(tag===this.revision){this.halt(true);this.set('failed')}
  }
 }
}

