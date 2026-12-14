import {PI,deltaAngle,forward,abs,atan2} from '../src/math.js'
import {Walker} from './travel.mjs'
export class Keys {
 constructor(opts={}){
  this.pilot=new Walker(opts)
  this.familyJump=opts.familyJump
  this.sidesteps=opts.sidesteps
  this.keys=new Set()
  this.since=-1;this.s=0;this.next=0
 }
 get(s,dt=1/10){
  const u=this.pilot.drive(s,dt),next=new Set()
  const driving=u.move.length()>.23
  const difference=deltaAngle(s.heading,atan2(u.move.x,u.move.z))
  const k=Math.round(difference/(PI*.25)),angle=k*PI*.25
  const x=driving?-Math.sin(angle):0,z=driving?Math.cos(angle):0
  if(x>.35)next.add('d')
  if(x<-.35)next.add('a')
  if(z>.35||s.motion==='root')next.add('w')
  if(z<-.35&&s.motion!=='root')next.add('s')
  if(s.motion==='free'&&s.ground&&driving&&!u.detour&&abs(difference)>.87&&s.kind!=='tag'&&s.chapterTime-this.next>.73){
   next.add('c');this.next=s.chapterTime
  }
  if(u.grab)next.add('e')
  if(u.call)next.add('f')
  if(u.wield||u.strike)next.add('j')
  if(u.jump||u.tap)next.add('Space')
  if(this.familyJump&&(s.i===18||s.i===20)){
   const beat=s.chapterTime-this.pilot.start-(s.i===18?1.17:.86)
   if(beat>=0&&beat<.166)next.add('Space')
  }
  if(u.run)next.add('Shift')
  const h=s.trial
  if(this.sidesteps&&h?.kind===2&&!h.won){
   const warn=h.mode==='scrape',rush=h.mode==='rush'
   if(warn||rush||h.mode==='brake'&&h.age<.447)next.clear()
   if(warn&&h.stage>.916||rush&&h.stage<.219){
    next.add('Shift');next.add(this.sidesteps==='left'?'a':'d')
   }
  }
  const up=[...this.keys].filter(k=>!next.has(k)),down=[...next].filter(k=>!this.keys.has(k))
  this.keys=next
  return {up,down,held:[...next]}
 }
 async send(page,s,dt=.1){
  const {up,down}=this.get(s,dt)
  if(up.length)for(const k of up)await page.keyboard.up(k)
  if(down.length)for(const k of down)await page.keyboard.down(k)
  return [up,down]
 }
 async release(page){
  for(const k of this.keys)await page.keyboard.up(k)
  this.keys.clear()
 }
}
export function keyboard(heading,sig){
 const is=v=>Number(sig.held.includes(v)),edge=v=>sig.down.includes(v)
 let x=is('d')-is('a'),z=is('w')-is('s'),m=Math.max(1,Math.hypot(x,z));x/=m;z/=m
 const move=forward(heading,z).add(forward(heading-PI*.5,x))
 return {move,up:z,across:x,jump:!!is('Space'),tap:edge('Space'),grab:!!is('e'),reach:edge('e'),run:!!is('Shift'),reset:edge('c'),call:edge('f'),callHeld:!!is('f'),strike:edge('j'),wield:!!is('j'),orbit:0,tilt:0,zoom:0}
}
