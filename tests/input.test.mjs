import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {PlayerInput} from '../src/play/input.js'
import {WindArt} from '../src/play/wind-art.js'
import {V} from '../src/math.js'

// Drive the actual event handlers and pad sampler between two rendered frames.
function rig(t){
 class Element extends EventTarget{
  constructor(pad){
   super()
   this.dataset={pad}
   this.style={}
   this.classList={toggle(){},add(){},remove(){}}
  }
  setPointerCapture(){}
  removeAttribute(name){if(name==='data-held')delete this.dataset.held}
 }
 const win=new EventTarget(),canvas=new Element()
 const pads=Object.fromEntries(['jump','grab','strike','call'].map(name=>[name,new Element(name)]))
 const pad={index:0,connected:true,axes:[0,0,0,0],buttons:Array.from({length:17},()=>({pressed:false}))}
 const globals={
  document:Object.assign(new EventTarget(),{body:new Element(),querySelector:()=>new Element(),querySelectorAll:()=>Object.values(pads)}),
  window:win,innerWidth:844,innerHeight:390,matchMedia:()=>({matches:true}),
  addEventListener:win.addEventListener.bind(win),navigator:{getGamepads:()=>[pad]}
 }
 win.innerWidth=globals.innerWidth
 for(const [key,value] of Object.entries(globals)){
  const old=Object.getOwnPropertyDescriptor(globalThis,key)
  Object.defineProperty(globalThis,key,{configurable:true,value})
  t.after(()=>{
   if(old)Object.defineProperty(globalThis,key,old)
   else delete globalThis[key]
  })
 }
 const input=new PlayerInput(canvas)
 input.playing=true
 const send=(el,type,id=1,x=612,y=180)=>{
  const event=()=>Object.assign(new Event(type,{cancelable:true}),{
   pointerId:id,pointerType:'touch',clientX:x,clientY:y,button:0
  })
  if(el!==win&&(type==='pointerup'||type==='pointercancel'))win.dispatchEvent(event())
  el.dispatchEvent(event())
 }
 const pause=()=>input.suspend({stroke:null})
 const resumeSwing=()=>{input.resume();input.recoverGrip()}
 return {input,canvas,pad,...pads,send,win,pause,resumeSwing,poll:()=>input.poll(0,1/60)}
}

test('A cancelled finger cannot trigger an action, a quick tap still fires once',t=>{
 const r=rig(t)
 for(const [action,edge] of Object.entries({jump:'tap',grab:'reach',call:'call',strike:'strike'})){
  for(const cancelled of ['pointercancel','lostpointercapture']){
   r.send(r[action],'pointerdown')
   r.send(r[action],cancelled)
   assert.equal(r.poll()[edge],false,action+' '+cancelled)
  }
  r.send(r[action],'pointerdown')
  r.send(r[action],'pointerup')
  r.send(r[action],'lostpointercapture')
  assert.equal(r.poll()[edge],true)
  assert.equal(r.poll()[edge],false)
 }
})

test('A cancelled touch cannot erase a second finger or a keyboard jump',t=>{
 const {send,jump,poll,win}=rig(t)
 send(jump,'pointerdown',1)
 send(jump,'pointerdown',2)
 send(jump,'pointercancel',1)
 assert.equal(poll().tap,true)
 assert.equal(poll().jump,true)
 send(jump,'pointerup',2)
 assert.equal(poll().tap,false)
 win.dispatchEvent(Object.assign(new Event('keydown'),{code:'Space'}))
 send(jump,'pointerdown')
 send(jump,'pointercancel')
 assert.equal(poll().tap,true)
})

test('The touch stick keeps its sprint and buttons during concurrent controller input',t=>{
 const {send,canvas,grab,pad,input,poll}=rig(t)
 pad.axes[2]=.35
 send(canvas,'pointerdown',1,120,265)
 send(canvas,'pointermove',1,120,185)
 const run=poll()
 assert.equal(run.run,true)
 assert.equal(run.sprint,1)
 assert(run.orbit>0)
 assert.equal(input.active,'touch')
 send(grab,'pointerdown',2)
 send(canvas,'pointerup',1)
 assert.equal(poll().grab,true)
 assert.equal(input.active,'touch')
 send(grab,'pointerup',2)
 assert.equal(poll().grab,false)
 assert.equal(input.active,'gamepad')
})

test('Holding Hand through a swing pause keeps the grip without another reach',t=>{
 const {send,grab,poll,pause,resumeSwing}=rig(t)
 send(grab,'pointerdown')
 assert.equal(poll().reach,true)
 pause()
 send(grab,'lostpointercapture')
 resumeSwing()
 for(let i=0;i<60;i++){
  const p=poll()
  assert.equal(p.reach,false)
  assert.equal(p.grab,true)
 }
 send(grab,'pointerup')
 assert.equal(poll().grab,false)
 send(grab,'pointerdown')
 poll()
 pause()
 resumeSwing()
 send(grab,'pointerup')
 assert.equal(poll().grab,false)
})

test('Controller resume restores only a held grip and consumes the menu confirmation',t=>{
 const {input,pad,poll,pause,resumeSwing}=rig(t)
 input.handler=name=>{
  if(name==='pause')pause()
  if(name==='confirm')resumeSwing()
 }
 pad.buttons[2].pressed=true
 assert.equal(poll().reach,true)
 pad.buttons[9].pressed=true
 poll()
 assert.equal(input.playing,false)
 pad.buttons[9].pressed=false
 poll()
 pad.buttons[0].pressed=pad.buttons[5].pressed=pad.buttons[7].pressed=true
 pad.axes[1]=-1
 for(let i=0;i<60;i++){
  const p=poll()
  assert.equal(input.playing,true)
  assert.equal(p.grab,true)
  assert(!p.reach&&!p.tap&&!p.jump&&!p.strike&&!p.wield&&!p.run&&!p.up)
 }
 for(const b of pad.buttons)b.pressed=false
 pad.axes[1]=0
 assert.equal(poll().grab,false)
 pad.buttons[0].pressed=true
 assert.equal(poll().tap,true)
 assert.equal(poll().tap,false)
})

test('Lifting Hand during pause or leaving the window cannot latch the swing',t=>{
 const {send,grab,poll,pause,resumeSwing,win}=rig(t)
 for(const type of ['pointerup','pointercancel','blur']){
  send(grab,'pointerdown')
  poll()
  pause()
  if(type==='blur')win.dispatchEvent(new Event('blur'))
  else send(win,type)
  resumeSwing()
  assert.equal(poll().grab,true)
  for(let i=0;i<30;i++)poll()
  assert.equal(poll().grab,false)
 }
})

test('An intentional quick grab and release ends the resume grace period',t=>{
 const {send,grab,poll,pause,resumeSwing}=rig(t)
 pause()
 resumeSwing()
 send(grab,'pointerdown')
 send(grab,'pointerup')
 const tap=poll()
 assert.equal(tap.reach,true)
 assert.equal(tap.grab,false)
})

test('A swipe includes the final movement reported on lift exactly once',t=>{
 const {send,canvas,poll}=rig(t)
 send(canvas,'pointerdown',1,500,200)
 send(canvas,'pointermove',1,520,190)
 send(canvas,'pointerup',1,580,150)
 const swipe=poll()
 assert(Math.abs(swipe.orbit-80*3.74/390)<1e-10)
 assert(Math.abs(swipe.tilt+50*3.74/390*.72)<1e-10)
 assert.equal(poll().orbit,0)
})

test('The menu gesture selects the prompts before returning to the canvas',t=>{
 const {input,win,send,pause,pad,poll}=rig(t)
 pad.axes[0]=.76
 poll()
 assert.equal(input.active,'gamepad')
 pad.axes[0]=0
 pause()
 send(win,'pointerdown')
 assert.equal(input.active,'touch')
 poll()
 assert.equal(input.active,'touch','An idle pad should leave the menu on touch')
 assert.equal(input.touch.size,0,'A menu tap must not start a camera drag')
 win.dispatchEvent(Object.assign(new Event('keydown'),{code:'Tab'}))
 assert.equal(input.active,'keyboard')
})

test('Double-tapping the looking side faces the path without calling the wind',t=>{
 const {canvas,send,poll}=rig(t)
 const tap=()=>{send(canvas,'pointerdown');send(canvas,'pointerup');return poll()}
 assert.ok(!tap().reset)
 const second=tap()
 assert.ok(second.reset&&!second.call&&!second.strike&&!second.tap)
 assert.ok(!poll().reset)
 send(canvas,'pointerdown')
 send(canvas,'pointermove',1,656,180)
 send(canvas,'pointerup')
 assert.ok(!tap().reset,'A returning swipe must not count as a tap')
 send(canvas,'pointerdown')
 send(canvas,'pointercancel')
 assert.ok(!tap().reset)
})

// Use the real draw, gather and release timing without creating a world.
function gustRig(t){
 const r=rig(t),{input,poll}=r,hero=V(40,1,-10),events=[]
 const j={mode:'play',idx:24,time:0,hero,m:{mode:'free',p:hero,yaw:0,ground:true},
  mother:{p:V()},baby:{p:V()},companion:{p:V()},land:{doe:V()},troop:[],
  event:(name,p,e)=>events.push(e.effect)}
 j.arts=new WindArt(j)
 input.strikesAllowed=()=>j.arts.available
 input.handler=name=>{
  if(name==='pause'||name==='unplugged')input.playing?input.suspend(j.arts):input.resume()
  if(name==='confirm')input.resume()
 }
 const step=(count=1)=>{
  let u
  for(let n=0;n<count;n++){
   u=poll()
   if(input.playing){j.time+=1/60;j.arts.tick(1/60,u)}
  }
  return u
 }
 return {...r,step,arts:j.arts,events,j}
}

test('A held bumper keeps gathering on the exact frame that confirms Resume',t=>{
 const {pad,input,arts,step,events}=gustRig(t)
 const [confirm,rb,menu]=[0,5,9].map(n=>pad.buttons[n])
 rb.pressed=true
 step(18)
 const charge=arts.charge
 assert.ok(charge>0&&charge<1)
 menu.pressed=true
 step()
 menu.pressed=false
 step(30)
 assert.equal(arts.charge,charge)
 confirm.pressed=true
 const first=step()
 assert.ok(input.playing&&first.wield&&!first.strike&&!first.jump&&!first.tap)
 assert.equal(arts.stroke.phase,'gather')
 step(45)
 assert.equal(arts.charge,1)
 rb.pressed=false
 assert.ok(!step().strike)
 step(60)
 assert.deepEqual(events,['draw','gather','ready','cross','swell'])
})

test('A touch held through HUD dismissal resumes its draw without a second press',t=>{
 const {input,send,strike,arts,step,events}=gustRig(t)
 send(strike,'pointerdown')
 step(5)
 input.suspend(arts)
 send(strike,'lostpointercapture')
 input.resume()
 assert.equal(strike.dataset.held,'')
 assert.equal(step().strike,false)
 step(50)
 assert.equal(arts.charge,1)
 send(strike,'pointerup')
 step(60)
 assert.deepEqual(events,['draw','gather','ready','cross','swell'])
})

test('Lifting or cancelling Gada in a menu discards the gust without firing',t=>{
 const {input,send,strike,win,arts,step,events}=gustRig(t)
 for(const type of ['pointerup','pointercancel']){
  send(strike,'pointerdown')
  step(40)
  input.suspend(arts)
  send(strike,'lostpointercapture')
  send(win,type)
  input.resume()
  assert.equal(step().wield,false)
  assert.equal(arts.stroke,null)
  step(60)
 }
 assert.ok(!events.includes('cross'))
})

test('Losing visibility checks the live bumper before spending a paused gust',t=>{
 const {input,pad,arts,step,events}=gustRig(t)
 const rb=pad.buttons[5]
 rb.pressed=true
 step(40)
 input.loseFocus()
 input.resume()
 assert.ok(step().wield)
 input.loseFocus()
 rb.pressed=false
 input.resume()
 step(60)
 assert.equal(arts.stroke,null)
 assert.ok(!events.includes('cross'))
})

test('Pressing RB again in a menu cannot inherit a gust or attack on restart',t=>{
 const {input,pad,arts,step,events,j}=gustRig(t)
 const rb=pad.buttons[5]
 rb.pressed=true
 step(40)
 input.suspend(arts)
 rb.pressed=false
 step()
 rb.pressed=true
 step()
 input.resume()
 assert.ok(!step().wield)
 assert.equal(arts.stroke,null)
 rb.pressed=false
 step()
 rb.pressed=true
 step(40)
 input.suspend(arts)
 j.arts=new WindArt(j)
 input.release();input.playing=true
 const restarted=step()
 assert.ok(!restarted.strike&&!restarted.wield)
 rb.pressed=false
 assert.ok(!step().strike)
 step(60)
 assert.equal(j.arts.stroke,null)
 assert.ok(!events.includes('cross'))
})

test('A keyboard hold survives pause, but blur or a menu keyup ends it safely',t=>{
 const {input,win,arts,step,events}=gustRig(t)
 const key=(type,code)=>win.dispatchEvent(Object.assign(new Event(type),{code}))
 for(const release of ['keyup','blur']){
  key('keydown','KeyJ')
  step(18)
  key('keydown','Escape')
  key('keyup','Escape')
  key('keydown','Escape')
  key('keyup','Escape')
  assert.ok(step().wield)
  if(release==='keyup')input.suspend(arts)
  key(release,'KeyJ')
  assert.equal(input.playing,false)
  input.resume()
  step(45)
  assert.equal(arts.stroke,null)
 }
 assert.ok(!events.includes('cross'))
})

test('A held mouse button does not turn its release into a second click',t=>{
 const {input,win,canvas,arts,step,events}=gustRig(t)
 const mouse=(el,type)=>el.dispatchEvent(Object.assign(new Event(type),{
  pointerId:1,pointerType:'mouse',clientX:480,clientY:160,button:0
 }))
 mouse(canvas,'pointerdown')
 step(30)
 input.suspend(arts)
 input.resume()
 assert.ok(step().wield)
 step(30)
 mouse(win,'pointerup')
 assert.equal(step().strike,false)
 step(45)
 assert.deepEqual(events,['draw','gather','ready','cross','swell'])
})

test('Saved numeric settings round-trip through the camera and resolution menus',()=>{
 const html=readFileSync(new URL('../index.html',import.meta.url),'utf8')
 for(const id of ['distance','resolution']){
  const menu=html.split('<select id="'+id+'">')[1].split('</select>')[0]
  const choices=[...menu.matchAll(/<option value="([^"]+)"/g)].map(r=>r[1])
  assert.ok(choices.includes('1')&&choices.length>1)
  for(const value of choices){
   const saved=JSON.parse(JSON.stringify({[id]:Number(value)}))
   assert.equal(String(saved[id]),value,id+' '+value)
  }
 }
})

test('Portrait rotation refreshes stick reach, turn gain and the split between fingers',t=>{
 const {input,send,canvas,poll}=rig(t)
 input.setViewport(402,674)
 send(canvas,'pointerdown',7,80,480)
 send(canvas,'pointerdown',8,230,460)
 send(canvas,'pointermove',7,80,435)
 send(canvas,'pointermove',8,260,460)
 const u=poll()
 assert.equal(u.run,true)
 assert.ok(Math.abs(u.orbit-30*3.74/402)<1e-8)
 send(canvas,'pointerup',7,80,435)
 send(canvas,'pointerup',8,260,460)
 input.setViewport(844,390)
 send(canvas,'pointerdown',9,230,265)
 send(canvas,'pointermove',9,230,220)
 const v=poll()
 assert.ok(v.up>0&&!v.run)
 assert.equal(v.orbit,0)
})

test('desktop look uses each delta once, including while holding an attack',t=>{
 const {canvas,input,poll,win}=rig(t)
 const lock=el=>{
  document.pointerLockElement=el
  document.dispatchEvent(new Event('pointerlockchange'))
 }
 canvas.requestPointerLock=()=>lock(canvas)
 document.exitPointerLock=()=>lock(null)
 let pauses=0
 input.handler=name=>{if(name==='pause')pauses++}
 input.captureMouse()
 assert.equal(input.captured,false,'touch stays unlocked')
 input.device('keyboard')
 input.captureMouse()
 assert.equal(input.captured,true)
 input.strikesAllowed=()=>true
 const mouse=type=>Object.assign(new Event(type,{cancelable:true}),{
  pointerType:'mouse',pointerId:1,button:0,movementX:25,movementY:-10,clientX:240,clientY:120
 })
 assert.equal(canvas.dispatchEvent(mouse('pointerdown')),true)
 canvas.dispatchEvent(mouse('pointermove'))
 document.dispatchEvent(mouse('mousemove'))
 const u=poll()
 assert.equal(u.orbit,25*.0054)
 assert.equal(u.tilt,-10*.0054*.72)
 assert.equal(poll().orbit,0)
 win.dispatchEvent(mouse('pointerup'))
 assert.equal(poll().strike,true)
 input.freeMouse()
 assert.equal(pauses,0)
 input.captureMouse()
 document.exitPointerLock()
 document.dispatchEvent(new Event('pointerlockchange'))
 assert.equal(pauses,1)
 document.dispatchEvent(mouse('mousemove'))
 assert.equal(poll().orbit,0)
})

test('denied capture leaves free look on the canvas and stops when paused',t=>{
 const {canvas,input,poll,pause}=rig(t)
 canvas.requestPointerLock=()=>{throw Error('denied')}
 input.device('keyboard')
 input.captureMouse()
 const hover=()=>canvas.dispatchEvent(Object.assign(new Event('pointermove'),{pointerType:'mouse',movementX:-20}))
 hover()
 const look=poll()
 assert.equal(look.orbit,-20*.0054)
 assert.equal(look.tilt,0)
 pause()
 hover()
 assert.equal(poll().orbit,0)
})
