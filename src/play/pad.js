import {abs,hypot,clamp} from '../math.js'

// Measure the resting noise as a circle. Cutting a cross into each stick
// makes a slight correction to a run (and a slow pan across a face) jump.
export function deflect(x=0,y=0,dead=.147,limit=.979,curve=.17){
 const distance=hypot(x,y)
 if(!Number.isFinite(distance)||distance<=dead)return {x:0,y:0,push:0}
 const t=clamp((distance-dead)/(limit-dead))
 const push=t*(1-curve*(1-t))
 const mul=push/distance
 return {x:x*mul,y:y*mul,push}
}
const binding={jump:0,back:1,grab:2,camera:3,call:4,strike:5,reset:11,pause:9,up:12,down:13,left:14,right:15}
const on=(a,i)=>!!a.buttons[i]?.pressed||a.buttons[i]?.value>.44
const neutral={buttons:{},lx:0,ly:0,rx:0,ry:0}

function read(g){
 const left=deflect(g.axes[0],-g.axes[1])
 const right=deflect(g.axes[2],g.axes[3],.153,.989,.689)
 const buttons={run:on(g,7)||on(g,10)}
 for(const k in binding)buttons[k]=on(g,binding[k])
 return {buttons,lx:left.x,ly:left.y,rx:right.x,ry:right.y}
}
const live=p=>p.lx||p.ly||p.rx||p.ry||Object.values(p.buttons).some(Boolean)
function navigation({buttons:b,lx:x,ly:y},held){
 if(b.up!==b.down)return b.up?'north':'south'
 if(b.left!==b.right)return b.left?'left':'right'
 if(Math.max(abs(x),abs(y))<(held?.383:.564))return ''
 return abs(x)>abs(y)?(x>0?'right':'left'):(y>0?'north':'south')
}

export class Controller {
 constructor(){
  this.last=neutral;this.index=-1;this.blocked=new Set();this.strikeHold=null
  this.lockMove=false;this.lockLook=false;this.menu='';this.repeat=0
 }
 release(){
  // Returning from a menu must never spend a jump, turn a page twice
  // or walk off the branch while a player is still holding the stick.
  const p=this.last
  for(const name in p.buttons)if(p.buttons[name])this.blocked.add(name)
  this.lockMove=!!(p.lx||p.ly)
  this.lockLook=!!(p.rx||p.ry)
  this.menu='';this.repeat=0
 }
 choose(list){
  let fallback=null
  for(const g of list){
   if(!g?.connected)continue
   const p=read(g)
   if(live(p))return {g,p}
   if(!fallback||g.index===this.index)fallback={g,p}
  }
  return fallback
 }
 poll(input,dt){
  const list=navigator.getGamepads?.()
  if(!list||!list.length&&this.index===-1)return neutral
  const pad=this.choose(list)
  if(this.index!==-1&&!list[this.index]?.connected){
   this.index=-1;this.last=neutral;this.strikeHold=null;this.blocked.clear();this.release()
   if(input.active==='gamepad'){
    input.device(matchMedia('(pointer:coarse)').matches?'touch':'keyboard')
    if(input.playing)input.handler('unplugged')
   }
   return neutral
  }
  if(!pad)return neutral
  const {p,g}=pad
  if(g.index!==this.index){this.index=g.index;this.blocked.clear();this.last=neutral}
  const before=this.last.buttons,now=p.buttons
  this.last=p
  // A release and a new press in a menu are different from holding
  // the original bumper continuously, even on the same controller.
  if(!now.strike||!before.strike)this.strikeHold=now.strike&&input.playing?{}:null
  // Save raw holds separately from the copy filtered for play.
  const buttons={...now}
  for(const k of this.blocked){
   if(!now[k])this.blocked.delete(k)
   buttons[k]=false
  }
  this.lockMove=this.lockMove&&!!(p.lx||p.ly)
  this.lockLook=this.lockLook&&!!(p.rx||p.ry)
  const state={buttons,lx:this.lockMove?0:p.lx,ly:this.lockMove?0:p.ly,rx:this.lockLook?0:p.rx,ry:this.lockLook?0:p.ry}
  if(live(state))input.device('gamepad')
  const edge=k=>buttons[k]&&!before[k]
  if(edge('pause')||edge('back')){
   this.release();input.handler('pause');return neutral
  }
  if(!input.playing){
   if(edge('jump')){this.release();input.handler('confirm');return neutral}
   const direction=navigation(state,this.menu)
   this.repeat-=dt
   if(direction&&(this.menu!==direction||this.repeat<=0)){
    this.repeat=this.menu===direction?.154:.395
    input.handler(direction)
   }
   this.menu=direction
   return neutral
  }
  if(edge('camera'))input.handler('camera')
  for(const k of ['jump','strike','call','reset','grab'])if(edge(k))input.pressed.add(k)
  return state
 }
 vibrate(value,length){
  const actuator=navigator.getGamepads?.()?.[this.index]?.vibrationActuator
  if(!actuator?.playEffect)return
  try{
   actuator.playEffect('dual-rumble',{duration:length,weakMagnitude:value,strongMagnitude:value*.64})?.catch(()=>{})
  }catch{}
 }
}
