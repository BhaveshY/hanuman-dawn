import {PI,hypot,min,max,clamp,forward,ramp} from '../math.js'
import {Controller,deflect} from './pad.js'
const mouseGain=.0027
const bound=new Map(Object.entries({
 KeyX:'walk',KeyW:'up',KeyS:'down',KeyA:'left',KeyD:'right',Space:'jump',KeyE:'grab',ShiftLeft:'run',ShiftRight:'run',
 ArrowUp:'north',ArrowDown:'south',ArrowRight:'east',ArrowLeft:'west',KeyQ:'west',KeyR:'east',
 KeyF:'call',KeyJ:'strike',KeyC:'reset',Escape:'pause',KeyP:'pause',Enter:'confirm',KeyM:'mute',KeyV:'camera'
}))
export const legends={
 keyboard:{move:'WASD',grab:'E',run:'Shift',jump:'Space',branch:'Space / E',both:'E + Space',up:'W',pause:'Esc',call:'F',strike:'J',reset:'C'},
 gamepad:{move:'L',grab:'X',run:'RT',jump:'A',branch:'A / X',both:'X + A',up:'L ↑',pause:'Menu',call:'LB',strike:'RB',reset:'R3'},
 touch:{move:'Slide',grab:'Hand',run:'Slide far',jump:'Jump',branch:'Jump / Hand',both:'Hand + Jump',up:'Slide ↑',pause:'Ⅱ',call:'Wind',strike:'Gada',reset:'◎'}
}
export class PlayerInput{
 constructor(canvas,ui){
  this.canvas=canvas;this.ui=ui;this.keys=new Map();this.pressed=new Set()
  this.touch=new Map();this.gripPointers=new Map();this.tx=0;this.ty=0;this.ox=0;this.oy=0;this.zoom=0
  this.pad=new Controller();this.active='keyboard';this.downState={}
  this.playing=false;this.axis=null;this.dash=false;this.gripping=false;this.regrip=0;this.strikesAllowed=()=>false
  this.handler=(name)=>{}
  this.stick=document.querySelector('#stick');this.knob=document.querySelector('#stick i')
  this.setViewport(innerWidth,innerHeight)
  this.bind()
  this.device(matchMedia('(pointer:coarse)').matches?'touch':'keyboard')
 }
 // Input events can arrive several times between paints. Only the
 // resize handler should read the viewport after a HUD style change.
 setViewport(width,height){
  this.width=width;this.height=height
  this.stickRadius=min(62,width*.108)
  this.turnScale=3.74/min(width,height)
 }
 get captured(){return document.pointerLockElement===this.canvas}
 lookMouse({movementX=0,movementY=0}){
  if(!(movementX||movementY))return
  this.device('keyboard')
  this.ox+=movementX*mouseGain
  this.oy+=movementY*mouseGain*.72
 }
 captureMouse(){
  if(document.body.classList.contains('telling'))return
  if(!this.playing||this.active!=='keyboard'||this.captured||!this.canvas.requestPointerLock)return
  if(navigator.userActivation?.isActive===false)return
  // Older browsers return void and signal denial by event. Without
  // capture, ordinary pointer motion still aims inside the game.
  try{this.canvas.requestPointerLock()?.catch(()=>{})}catch{}
 }
 freeMouse(){
  this.hadLock=false
  if(this.captured)document.exitPointerLock()
 }
 device(kind){
  // A live controller stick mustn't hide the buttons underneath a finger.
  if(kind!=='touch'&&this.active==='touch')for(const p of this.touch.values())if(p.mobile)return
  if(this.active!==kind||!document.body.dataset.device){
   if(kind==='touch')this.freeMouse()
   this.active=kind;document.body.dataset.device=kind
   this.handler('device')
  }
 }
 signal(name,pressed,id=name){
  if(pressed){
   if(!this.keys.has(id))this.pressed.add(name)
   this.keys.set(id,name)
  }else this.keys.delete(id)
 }
 recoverGrip(){
  // Give the thumb time to travel from Resume to the hand control.
  // A grip that never lifted must not become a fresh press.
  this.regrip=this.gripping||this.gripPointers.size?0:.456
  if(this.gripping)this.keys.set('KeyE','grab')
  for(const [id,p] of this.gripPointers){
   p.pending=false
   this.touch.set(id,p);this.keys.set(id,'grab')
   p.pad.dataset.held=''
   if(p.mobile)this.device('touch')
  }
  this.pad.blocked.delete('grab')
 }
 suspend(arts){
  // Keep the sources of a wind-up already in play. A tap already
  // released, a queued press or a strike mid-swing needs no new input.
  const phase=arts.stroke?.phase
  let gust=null
  if(phase==='gather'||phase==='draw'&&this.downState.wield){
   const sources=new Map()
   for(const [id,name] of this.keys){
    const pointer=this.touch.get(id)
    if(name==='strike'&&!pointer?.pending)sources.set(id,pointer)
   }
   gust={arts,sources,bumper:this.pad.strikeHold}
  }
  this.release(gust);this.playing=false
 }
 resume(){
  const gust=this.pausedGust
  this.release(gust);this.playing=true
  if(!gust)return
  for(const [id,p] of gust.sources){
   this.keys.set(id,'strike')
   if(!p)continue
   this.touch.set(id,p)
   if(p.name==='strike')p.pad.dataset.held=''
   if(p.mobile)this.device('touch')
  }
 }
 loseFocus(){
  if(this.playing)this.handler('pause')
  // A hidden window can miss a physical key or pointer release.
  // Only gamepads report fresh physical state when the window returns.
  this.gripping=false;this.gripPointers.clear()
  this.pausedGust?.sources.clear()
  this.release(this.pausedGust)
 }
 release(gust=null){
  this.pausedGust=gust
  if(!gust)this.pad.strikeHold=null
  this.regrip=0;this.orbitTap=null
  this.pad.release();this.keys.clear();this.pressed.clear();this.touch.clear()
  this.tx=this.ty=this.ox=this.oy=this.zoom=0;this.dash=false;this.axis=null
  this.centreStick()
  for(const btn of document.querySelectorAll('[data-pad]'))btn.removeAttribute('data-held')
  this.downState={}
 }
 centreStick(){
  this.stickDirty=false
  this.stick.classList.remove('moving','running')
  this.stick.style.left=this.stick.style.top=this.knob.style.transform=''
 }
 bind(){
  const {canvas}=this
  document.addEventListener('pointerlockchange',()=>{
   if(this.captured){
    if(!this.playing||this.active==='touch'){this.freeMouse();return}
    this.hadLock=true
   }else if(this.hadLock){
    // Esc may be consumed entirely by the browser's unlock gesture.
    this.hadLock=false
    if(this.playing)this.handler('pause')
   }
  })
  document.addEventListener('mousemove',e=>{
   if(this.captured&&this.playing)this.lookMouse(e)
  })
  // Buttons in the title, book and pause menus do not bubble through
  // the canvas. Switch hints before their native click can resume play.
  addEventListener('pointerdown',e=>{
   if(!this.playing&&e.isPrimary!==false)this.device(e.pointerType==='touch'||e.pointerType==='pen'?'touch':'keyboard')
  },{capture:true,passive:true})
  addEventListener('keydown',e=>{
   const name=bound.get(e.code)
   if(e.metaKey||e.altKey||e.ctrlKey)return
   if(!this.playing&&(name||e.code==='Tab'))this.device('keyboard')
   if(!name)return
   if(name==='grab')this.gripping=true
   if(!this.playing&&name!=='pause'){
    if(e.code.startsWith('Arrow')){
     const along=e.code==='ArrowRight'||e.code==='ArrowLeft'
     if(e.target.matches('select')||along&&e.target.matches('input[type="range"]'))return
     e.preventDefault();this.device('keyboard')
     this.handler(name==='west'?'left':name==='east'?'right':name);return
    }
    if(e.target.matches('button,input,select,a')||!['jump','confirm','mute'].includes(name))return
   }
   e.preventDefault();this.device('keyboard')
   if(e.repeat)return
   if(name==='pause'||name==='mute'||name==='confirm'||name==='camera'){this.handler(name);return}
   if(!this.playing&&name==='jump'){this.handler('confirm');return}
   if(!this.captured)this.captureMouse()
   this.signal(name,true,e.code)
  })
  addEventListener('keyup',e=>{
   if(e.code==='KeyE')this.gripping=false
   if(!this.playing)this.pausedGust?.sources.delete(e.code)
   this.keys.delete(e.code)
  })
  addEventListener('blur',()=>this.loseFocus())
  canvas.addEventListener('contextmenu',e=>e.preventDefault())
  canvas.addEventListener('wheel',e=>{
   if(!this.playing)return
   e.preventDefault();this.zoom+=clamp(e.deltaY*.0011,-.28,.28)
  },{passive:false})
  const point=e=>{
   const {clientX:x,clientY:y,pointerId:id}=e
   const item=this.touch.get(id)
   if(e.pointerType==='mouse'){
    if(this.captured||!this.playing)return
    if(!item&&this.active==='keyboard')this.lookMouse(e)
   }
   if(!item)return
   if(item.name==='move'){
    const radius=this.stickRadius
    const s=deflect((x-item.x)/radius,(item.y-y)/radius,.078,.993,.079)
    this.tx=s.x;this.ty=s.y
    this.dash=s.push>(this.dash?.754:.843)
    this.stickDirty=true
   }else if(item.name==='orbit'){
    const travel=hypot(x-item.x,y-item.y)
    if(item.click&&travel>=5.22)item.click=false
    if(item.mobile&&travel>=10)item.dragged=true
    const gain=e.pointerType==='mouse'?mouseGain:this.turnScale
    this.ox+=(x-item.lastX)*gain
    this.oy+=(y-item.lastY)*gain*.72
    item.lastX=x;item.lastY=y
   }
  }
  const press=e=>{
   if(!this.playing)return
   const {pointerId:id,clientX:x,clientY:y}=e
   const mobile=e.pointerType==='touch'||e.pointerType==='pen'
   this.device(mobile?'touch':'keyboard')
   const pad=e.currentTarget
   let name=pad.dataset.pad
   if(!name&&mobile&&x<this.width*.45&&this.axis===null)name='move'
   if(!name)name=e.button===2?'grab':'orbit'
   // Cancelling pointerdown can suppress mousemove during a held attack.
   if(!this.captured){e.preventDefault();pad.setPointerCapture(id)}
   const click=name==='orbit'&&e.pointerType==='mouse'&&e.button===0&&this.strikesAllowed()
   const item={x,y,lastX:x,lastY:y,name,pad,click,mobile,age:0,born:e.timeStamp}
   this.touch.set(id,item)
   if(name==='move'){
    this.axis=id
    this.stick.style.left=x+'px';this.stick.style.top=y+'px'
    this.stick.classList.add('moving')
   }else if(name!=='orbit'){
    // Keep an unpolled press on its own finger so a cancellation can
    // discard it without swallowing another source's tap.
    pad.dataset.held='';this.keys.set(id,name);item.pending=true
    if(name==='grab')this.gripPointers.set(id,item)
   }
  }
  const end=e=>{
   const key=e.pointerId,v=this.touch.get(key)
   if(v||e.type!=='lostpointercapture')this.gripPointers.delete(key)
   if(!this.playing&&e.type!=='lostpointercapture')this.pausedGust?.sources.delete(key)
   if(!v)return
   if(v.mobile&&v.name==='orbit'&&e.type==='pointerup')point(e)
   this.touch.delete(key)
   if(v.name==='move'){
    this.tx=this.ty=0;this.axis=null;this.dash=false
    this.centreStick()
   }else if(v.name==='orbit'){
    // Two short, nearby taps on the looking side are an explicit
    // recenter. Calling the wind keeps the player's chosen heading.
    if(v.mobile){
     const prev=this.orbitTap
     this.orbitTap=null
     if(this.playing&&e.type==='pointerup'&&v.x>=this.width*.45&&!v.dragged&&e.timeStamp-v.born<235){
      if(prev&&v.born>=prev.time&&e.timeStamp-prev.time<354&&hypot(v.x-prev.x,v.y-prev.y)<42)this.pressed.add('reset')
      else this.orbitTap={x:v.x,y:v.y,time:e.timeStamp}
     }
    }
    if(!v.mobile&&this.playing&&e.type==='pointerup'&&!this.captured)this.captureMouse()
    if(v.held)this.signal('strike',false,key)
    else if(v.click&&this.playing&&e.type==='pointerup'&&(this.captured||hypot(e.clientX-v.x,e.clientY-v.y)<5.22))this.pressed.add('strike')
   }else{
    if(v.pending&&e.type==='pointerup'&&this.playing)this.pressed.add(v.name)
    this.signal(v.name,false,key)
    if(!Array.from(this.touch.values()).some(t=>t.pad===v.pad))v.pad.removeAttribute('data-held')
   }
  }
  // Hiding the HUD on pause can release capture. A physical lift still
  // ends the grip, even if the pointer now lands on the pause menu.
  addEventListener('pointerup',end,true)
  addEventListener('pointercancel',end,true)
  for(const el of [canvas,...document.querySelectorAll('[data-pad]')]){
   el.addEventListener('pointerdown',press)
   el.addEventListener('lostpointercapture',end)
   el.addEventListener('pointermove',point,{passive:true})
  }
 }
 poll(yaw,dt){
  // Sample every input event, but paint only the final position this frame.
  if(this.stickDirty){
   this.stickDirty=false
   this.stick.classList.toggle('running',this.dash)
   this.knob.style.transform='translate('+this.tx*68+'%,'+(-this.ty*68)+'%)'
  }
  const g=this.pad.poll(this,dt)
  let resumed=false
  if(this.playing&&this.pausedGust){
   // A controller can resume inside poll(), whose menu result is
   // deliberately neutral. Restore the hold alone, never a press.
   const {arts,sources,bumper}=this.pausedGust
   this.pausedGust=null
   resumed=!!bumper&&bumper===this.pad.strikeHold
   if(resumed)this.pad.blocked.delete('strike')
   else if(!sources.size)arts.interrupt()
  }
  if(this.playing)for(const [id,p] of this.touch){
   if(p.pending){this.pressed.add(p.name);p.pending=false}
   if(!p.click||p.held)continue
   p.age+=dt
   if(p.age>.137){this.signal('strike',true,id);p.held=true}
  }
  const flags=new Set(this.keys.values())
  const down=name=>Number(flags.has(name)||!!g.buttons[name])
  const edge=name=>this.pressed.has(name)
  const horizontal=g.lx+this.tx+down('right')-down('left')
  const vertical=g.ly+this.ty+down('up')-down('down')
  const k=max(1,hypot(horizontal,vertical))
  const up=vertical/k,across=horizontal/k
  const touch=this.axis!==null
  const move=forward(yaw,up).add(forward(yaw-PI/2,across))
  this.regrip=down('grab')||edge('grab')||edge('jump')?0:max(0,this.regrip-dt)
  const input={move,across,up,jump:!!down('jump'),tap:edge('jump'),grab:this.regrip>0||!!down('grab'),reach:edge('grab'),
    strike:edge('strike'),wield:resumed||!!down('strike'),walk:!!down('walk'),run:touch&&this.dash||!!down('run'),call:edge('call'),callHeld:!!down('call'),
    sprint:touch&&!down('run')?ramp(.637,.994,hypot(this.tx,this.ty)):undefined,reset:edge('reset'),
    orbit:this.ox+(down('east')-down('west')+g.rx)*2.71*dt,
    tilt:this.oy+(down('south')-down('north')+g.ry)*1.71*dt,zoom:this.zoom}
  this.ox=this.oy=this.zoom=0
  this.pressed.clear()
  this.downState=input
  return input
 }
 vibrate(value=.15,length=79){
  if(this.active!=='gamepad')return
  this.pad.vibrate(value,length)
 }
}
