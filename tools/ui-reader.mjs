// The only inputs to this controller are the labels and positions
// visible on screen, plus elapsed wall time. No scene camera, route,
// position, pose, velocity, target or objective IDs are consulted.
import {Reader} from './observer.mjs'
import {legends} from '../src/play/input.js'
export function readOverlay(){
 const el=id=>document.getElementById(id)
 const visible=id=>{const n=el(id);return !n.hidden&&n.getClientRects().length>0&&+getComputedStyle(n).opacity>.035}
 const cue=visible('cue')?{key:el('key').textContent,text:el('hint').textContent}:null
 const title=visible('goal')?el('goalTitle').textContent:''
 let mark=null
 if(visible('follow')){
  const matrix=new DOMMatrix(getComputedStyle(el('follow')).transform)
  mark={x:2*matrix.m41/innerWidth-1,y:1-2*matrix.m42/innerHeight,edge:visible('arrow')}
 }
 return {cue,title,mark}
}
export class OverlayKeys {
 constructor(meta,mode='keyboard'){
  this.lookup=new Map(Object.entries(legends[mode]).map(([a,b])=>[b,a]))
  this.reader=new Reader()
  this.track=meta.sight=[]
 }
 see(overlay,t){
  const {mark,cue,title}=overlay
  this.track.push([+t.toFixed(3),title,cue?.text,mark&&[+mark.x.toFixed(3),+mark.y.toFixed(3),mark.edge]])
  return this.reader.read({cue:cue&&{...cue,key:this.lookup.get(cue.key)},mark,title},t)
 }
 async send(page,t){
  const {up,down}=this.see(await page.evaluate(readOverlay),t)
  for(const key of up)await page.keyboard.up(key)
  for(const key of down)await page.keyboard.down(key)
  return [up,down]
 }
 async release(page){
  for(const key of this.reader.lastKeys)await page.keyboard.up(key)
  this.reader.lastKeys=[]
 }
}

