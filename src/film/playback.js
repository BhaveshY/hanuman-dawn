// The phone can treat Web Audio as a ringer sound in an "auto" session.
// Request media playback in the gesture that starts the sound, before
// waiting for a download. Other browsers can use the normal Web Audio path.
export function resumePlayback(context,audible=true){
 if(audible){
  try{
   const session=navigator.audioSession
   if(session&&session.type!=='playback')session.type='playback'
  }catch{
   // Some embedded browsers expose a read-only session.
  }
 }
 return context.resume()
}

export function audioContext(latencyHint='interactive'){
 try{
  return new AudioContext({latencyHint,sampleRate:32000})
 }catch(error){
  if(error.name!=='NotSupportedError')throw error
  return new AudioContext({latencyHint})
 }
}

// Use the game's own temple bell at the chosen master volume. A short
// separate context keeps paused speech, music and lip sync at rest.
export class SoundCheck {
 constructor(sound,show){
  this.sound=sound
  this.show=show
 }
 stop(text='Test sound'){
  clearTimeout(this.timeout)
  if(this.ctx)this.ctx.close().catch(()=>{})
  this.ctx=null
  this.gain=null
  this.show(text)
 }
 update(){
  const {muted,volume}=this.sound.settings
  if(muted||!volume)this.stop(muted?'Sound muted':'Raise Master')
  else if(this.gain)this.gain.gain.setTargetAtTime(2*volume,this.ctx.currentTime,.028)
  else if(!this.ctx)this.show('Test sound')
 }
 async toggle(){
  if(this.ctx){this.stop();return}
  const s=this.sound
  if(!s.audible)return
  let c
  try{
   s.setup()
   c=this.ctx=audioContext()
   this.show('Starting…')
   this.timeout=setTimeout(()=>this.stop('Retry sound'),5600)
   await Promise.all([resumePlayback(c),s.loadEffects()])
   if(this.ctx!==c)return
   const [start,duration]=s.times.puja
   const source=c.createBufferSource()
   this.gain=c.createGain()
   this.gain.gain.value=2*s.settings.volume
   this.gain.connect(c.destination)
   source.connect(this.gain)
   source.buffer=s.effects
   source.onended=()=>{if(this.ctx===c)this.stop()}
   source.start(0,start,duration)
   this.show('Stop bell')
  }catch{
   if(!c||this.ctx===c)this.stop('Retry sound')
  }
 }
}
