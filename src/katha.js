import {tales} from './film/tales.js'
import {FolioSound} from './film/folio-sound.js'

import {cleanLeaves,leafOrder} from './play/saves.js'
const numerals=['I','II','III','IV','V','VI','VII','VIII']
const stories=[
 ['A peacock on a mango branch shakes one blue feather loose.','Follow the narrow branch beside the sixth mango.'],
 ['The lotus leaves stir as Anjana and her son watch the water.','Look for a fallen trunk across the pond when Jambu starts to run.'],
 ['Kesari and Hanuman take the winding path home, hand in hand.','On the way back with Kesari, step off the path among the flame lilies.'],
 ['A white heron watches her nest among the reeds.','Look back across the last stones of the ford.'],
 ['Pilu and Hanuman watch the rain fall over a great cascade.','After two vine crossings, climb the tree over the gorge.'],
 ['Anjana lights an oil lamp as fireflies appear among the trees.','Just before the banyan roots, follow the lights beyond the bridge.'],
 ['A small figure with golden anklets soars across the peach-coloured dawn.','Look along the end of the bough where Pilu waits.'],
 ['Surya is framed in the carved doorway of the shrine.','Climb the temple steps at dusk. Face the shrine and stir the bells.']
]
const $=id=>document.getElementById(id)
const storage='dawn.katha.v1'
export class Katha{
 constructor(game){
  this.game=game;this.open=false
  this.seen=[]
  try{this.seen=cleanLeaves(JSON.parse(localStorage.getItem(storage)))}catch{}
  this.include(game.save?.stars)
  this.sound=new FolioSound(game,()=>this.transport())
  this.links=leafOrder.map((id,i)=>{
   const b=document.createElement('button')
   b.textContent=numerals[i];b.type='button'
   b.addEventListener('click',()=>this.go(i))
   $('leaves').appendChild(b)
   return b
  })
  $('tell').addEventListener('click',()=>this.speak())
  $('earlier').addEventListener('click',()=>this.step(-1))
  $('later').addEventListener('click',()=>this.step(1))
  const stop=()=>{if(this.open&&this.sound.running)this.sound.toggle(this.id)}
  document.addEventListener('visibilitychange',()=>{if(document.hidden)stop()})
  addEventListener('pagehide',stop)
 }
 include(list){
  const found=cleanLeaves(list).filter(id=>!this.seen.includes(id))
  if(found.length){
   this.seen.push(...found)
   try{localStorage.setItem(storage,JSON.stringify(this.seen))}catch{}
  }
 }
 show(){
  this.open=true
  this.include([...this.game.j.stars])
  const latest=this.seen.at(-1)
  this.go(Math.max(0,leafOrder.indexOf(latest)),true)
 }
 hide(){
  if(!this.open)return
  this.open=false;this.sound.halt(true);cancelAnimationFrame(this.frame)
 }
 moveFocus(){
  const next=$(this.found?'tell':'kathaBack')
  next.focus({preventScroll:true})
 }
 step(dir){this.go((this.i+dir+leafOrder.length)%leafOrder.length)}
 go(i,opening=false){
  if(!opening&&this.i===i)return
  this.sound.halt()
  this.i=i
  const id=this.id=leafOrder[i],mem=this.game.land.memories[id]
  this.found=this.seen.includes(id)
  const [alt,hint]=stories[id]
  const art=$('painting'),lyrics=$('tale')
  $('katha').dataset.known=String(this.found)
  $('folioTitle').textContent=mem.name
  $('leafAct').textContent=['Anjana’s Grove','The River Ford','The Great Banyan'][mem.act]
  $('leafCount').textContent=this.seen.length+' / '+leafOrder.length
  $('clue').hidden=this.found
  $('clue').textContent=hint
  $('tell').hidden=!this.found||!window.AudioContext
  $('tale').hidden=!this.found
  art.hidden=!this.found
  $('unfound').hidden=this.found
  lyrics.replaceChildren()
  if(this.found){
   const img=new Image()
   img.alt=alt
   img.src='art/katha/'+id+'.webp'
   art.replaceChildren(img)
   for(const [who,text,at,span] of tales[id]){
    const row=document.createElement('div')
    const name=document.createElement('dt'),words=document.createElement('dd')
    name.textContent=who;words.textContent=text
    row.dataset.at=at;row.dataset.to=at+span+.168
    row.append(name,words);lyrics.appendChild(row)
   }
  }else art.replaceChildren()
  this.links.forEach((b,k)=>{
   const ready=this.seen.includes(leafOrder[k])
   const label=this.game.land.memories[leafOrder[k]].name
   b.dataset.found=String(ready)
   b.setAttribute('aria-label',label+(ready?'':' · still hidden'))
   b.setAttribute('aria-current',k===i?'page':'false')
  })
  $('folioTitle').closest('article').scrollTop=0
  this.transport()
  if(this.game.input.active==='gamepad'||opening)this.moveFocus()
 }
 speak(){
  if(!this.found)return
  const {options}=this.game
  if(options.muted||options.voices<=0||options.volume<=0){
   this.notice=true;this.transport();return
  }
  this.sound.toggle(this.id)
 }
 transport(){
  this.notice=this.notice&&this.open&&(this.game.options.muted||this.game.options.voices<=0||this.game.options.volume<=0)
  const mode=this.sound.status
  $('tellText').textContent=this.notice?'Voices muted':({rest:'Listen',loading:'Opening…',playing:'Pause',paused:'Continue',done:'Listen again',failed:'Retry audio'})[mode]
  $('tell').setAttribute('aria-pressed',String(this.sound.running))
  $('tellMark').setAttribute('href',this.sound.running?'#pause':'#play')
  $('tale').dataset.reading=String(mode==='playing'||mode==='paused')
  cancelAnimationFrame(this.frame)
  this.follow()
 }
 follow(){
  if(!this.open)return
  const t=this.sound.elapsed
  for(const row of $('tale').children)row.classList.toggle('spoken',t>=Number(row.dataset.at)&&t<Number(row.dataset.to))
  if(this.sound.status==='playing')this.frame=requestAnimationFrame(()=>this.follow())
 }
}

