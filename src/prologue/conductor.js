// One performance clock. Schedule the room, music and each phrase at the
// sample positions used by the mouth curves. On resume there is only one
// new set of sources, all starting at the same offset.
import {voices} from '../cast/readings.js'
import {narration,finalBow} from './cues.js'
import {min,max,clamp,mix} from '../math.js'

export const lines=narration.map(([when,id])=>({id,when,...voices[id]}))
export const lineAt=t=>lines.find(v=>v.when<=t&&t<v.when+v.duration)

function attenuation(depth,release){
 const env=[[0,1]]
 for(const line of lines){
  const t=line.when-.012,stop=line.when+line.duration
  let level=1
  const last=env.at(-1),previous=env.at(-2)
  if(previous&&last[0]>t){
   level=mix(previous[1],1,(t-previous[0])/(last[0]-previous[0]))
   env.pop()
  }
  env.push([t,level],[t+.076,1-depth],[stop-.026,1-depth],[stop+release,1])
 }
 return env
}
const veil=[attenuation(.437,.791),attenuation(.24,.53)]
function fade(param,env,clock,now,amount){
 const at=v=>1-(1-v)*amount
 let first=env[0]
 for(const key of env){
  if(key[0]<=clock){first=key;continue}
  if(first){
   const f=(clock-first[0])/(key[0]-first[0])
   param.setValueAtTime(at(mix(first[1],key[1],f)),now)
   first=null
  }
  param.linearRampToValueAtTime(at(key[1]),now+key[0]-clock)
 }
}

export class Conductor{
 constructor(sound){
  this.sound=sound
  this.notes=[]
  this.generation=0
 }
 preload(){
  const s=this.sound
  if(!s.ctx)return Promise.resolve()
  const tracks=()=>Promise.all(['birth','through'].map(k=>s.buffer(k).catch(e=>{console.warn(e);return null})))
  return this.ready=Promise.all([tracks(),s.voiceReady]).then(([buffers])=>buffers)
 }
 run(offset,manual){
  this.stop()
  const s=this.sound
  this.clock=offset;this.manual=manual;this.pending=false
  if(!s.ctx||!s.enabled||manual)return
  const g=this.generation
  this.pending=true;this.wait=0
  const pending=this.ready||this.preload()
  pending.then(b=>{
   if(g!==this.generation)return
   if(!s.enabled||!s.ctx){this.pending=false;return}
   this.schedule(b,this.clock)
   this.pending=false
  })
 }
 schedule(music,offset){
  const s=this.sound,c=s.ctx
  const start=this.epoch=c.currentTime+.023
  this.anchor=offset;this.audible=true
  this.lastAudio=c.currentTime;this.wait=0
  const add=(buffer,output,env,when=0,skip=0,length=buffer?.duration,volume=1)=>{
   if(!buffer||offset>=when+length)return
   const player=c.createBufferSource(),voice=c.createGain(),trim=c.createGain()
   player.buffer=buffer
   player.connect(voice);voice.connect(trim);trim.connect(output)
   const past=max(0,offset-when),at=start+max(0,when-offset)
   const left=length-past
   if(left<.006){player.disconnect();voice.disconnect();trim.disconnect();return}
   if(env)fade(voice.gain,env,offset,start,s.english?clamp((s.settings.voices??.94)*1.5):0)
   trim.gain.setValueAtTime(0,at)
   trim.gain.linearRampToValueAtTime(volume,at+min(left*.31,env?.034:.007))
   trim.gain.setValueAtTime(volume,at+max(.52*left,left-.022))
   trim.gain.linearRampToValueAtTime(0,at+left)
   player.start(at,skip+past,left)
   const item={player,trim}
   this.notes.push(item)
   player.onended=()=>{
    player.disconnect();voice.disconnect();trim.disconnect()
    const i=this.notes.indexOf(item)
    if(i!==-1)this.notes.splice(i,1)
   }
  }
  add(music[0],s.music,veil[0])
  add(music[1],s.fx,veil[1])
  for(const v of lines)if(s.english&&offset<v.when+v.duration){
   const n=max(0,offset-v.when),at=start+max(0,v.when-offset)
   add(s.english,s.voices,null,v.when,v.start,v.duration,v.who==='Hanuman'?1.06:1.13)
   s.log('tale',v.id,at)
   s.lines.push([v.id,v.who,+at.toFixed(3),+(v.duration-n).toFixed(3),+n.toFixed(3),v.when])
  }
 }
 advance(dt){
  const s=this.sound
  if(this.pending){
   this.wait+=dt
   if(this.wait<.65)return this.clock
  }
  if(!this.audible)return this.clock+=dt
  const a=s.now
  if(a===this.lastAudio){
   if((this.wait+=dt)<.27)return this.clock
   // Some devices may start the page with a suspended audio context.
   // Preserve the story there, even if the device never resumes audio.
   this.clock+=dt
   this.stalled=true
  }else if(this.stalled){
   this.run(this.clock,false)
  }else{
   this.clock=min(finalBow,max(this.clock,this.anchor+a-this.epoch))
   this.wait=0;this.lastAudio=a
  }
  return this.clock
 }
 stop(){
  this.audible=false;this.pending=this.stalled=false;this.generation++
  const at=this.sound.now
  for(const n of this.notes){
   const p=n.trim.gain
   if(p.cancelAndHoldAtTime)p.cancelAndHoldAtTime(at)
   else p.cancelScheduledValues(at)
   p.linearRampToValueAtTime(0,at+.044)
   n.player.stop(at+.048)
  }
  this.notes.length=0
 }
}
