import {Minimap} from './minimap.js'
import {Katha} from './katha.js'
import {SoundCheck} from './film/playback.js'
import {cameraDistances,defaultCameraDistance} from './scale.js'
import {waypoint} from './play/wayfinding.js'
import {legends} from './play/input.js'
import {fullGust} from './play/wind-art.js'
import {acts,names} from './play/story.js'
import {clamp,sin,min,max,flat,ramp} from './math.js'
import {sceneCheck} from './play/scene-check.js'
const $=id=>document.getElementById(id)
const show=(id,on=true)=>{const a=$(id);if(a.hidden===!!on)a.hidden=!on}
const value=(id,v)=>{const a=$(id);if(a.textContent!==v)a.textContent=v}
const on=(id,fn)=>$(id).addEventListener('click',fn)
const ratio=x=>Math.round(x*100)+'%'
const labels=['I','II','III']
const finger={grab:['hand'],call:['wind'],strike:['marut'],jump:['jump'],both:['hand','jump']}
function promptKey(device,key,label){
 const token=device+'-'+key,input=$('key')
 if(input.dataset.which===token)return
 input.dataset.which=token
 input.setAttribute('aria-label',label)
 const glyphs=device==='touch'&&finger[key]
 input.classList.toggle('symbol',!!glyphs)
 input.replaceChildren()
 if(!glyphs){input.textContent=label;return}
 for(const glyph of glyphs){
  if(input.firstChild)input.append('+')
  const svg=document.createElementNS('http://www.w3.org/2000/svg','svg')
  const use=document.createElementNS(svg.namespaceURI,'use')
  use.setAttribute('href','#'+glyph);svg.append(use);svg.setAttribute('aria-hidden','true')
  input.append(svg)
 }
}
const config='dawn.audio.v1'
// Use the short screen edge so rotating a phone or resizing a desktop
// window doesn't switch the device's default.
const phone=matchMedia('(pointer: coarse)').matches&&Math.min(screen.width,screen.height)<600
export function settings(){
 const options={muted:false,volume:.83,music:.74,effects:.95,ambient:.74,voices:.94,subtitles:false,hints:true,minimap:true,follow:true,sensitivity:1,distance:defaultCameraDistance,resolution:phone ? .84 : 1,invert:false,motion:!matchMedia('(prefers-reduced-motion: reduce)').matches}
 try{
  const saved=JSON.parse(localStorage.getItem(config))
  for(const key of Object.keys(options)){
   const v=saved?.[key]
   if(typeof options[key]==='boolean'){
    if(typeof v==='boolean')options[key]=v
   }else if(Number.isFinite(v)){
    options[key]=key==='sensitivity'?clamp(v,.25,2.5):key==='distance'?(cameraDistances.includes(v)?v:defaultCameraDistance):key==='resolution'?([.68,.75,.84,1,4/3].includes(v)?v:1):clamp(v)
   }
  }
 }catch{}
 return options
}
export function loading(u){
 $('progress').style.width=ratio(u)
 value('phase',u<.21?'Gathering light':u<.39?'Following the roots':u<.76?'Opening the grove':u<.95?'Waking the forest':'Listening for the wind')
}
export function fail(err){
 show('load',false);show('error')
 value('errorMessage',err.message||'WebGL 2 is required for this chapter.')
 on('reload',()=>location.reload())
}
const controls=[
 ['Move',['W A S D','Left stick','Slide left side']],
 ['Look around',['Mouse / arrows','Right stick','Swipe right side']],
 ['Camera distance',['V / wheel','Y','Settings']],
 ['Walk',['X','Light tilt','Short slide']],
 ['Run',['Shift','RT','Full slide']],
 ['Jump / ride the updraft',['Space','A','↑']],
 ['Pick, tag, lift or give',['E','X','Hand']],
 ['Swing',['Hold E','Hold X','Hold hand']],
 ['Let go of a vine',['Release or Space','Release or A','Release or ↑']],
 ['Climb a tree or root',['E then W A S D','X then left stick','Hand then slide']],
 ['Pull up or kick off',['Space','A','↑']],
 ['Drop from a tree',['E','X','Hand']],
 ['Swim / leap out',['W A S D / Space','Left stick / A','Slide / ↑']],
 ['Ask the wind for the way',['F','LB','Wind']],
 ['Strike with the gada',['J / click','RB','Gada']],
 ['Leap after 4 clean hits',['J / click','RB','Gada']],
 ['Gather and release a gust',['Hold J / mouse','Hold RB','Hold gada']],
 ['Dispel a mirage or parry',['F','LB','Wind']],
 ['Face the path',['C','R3','Double-tap right side']],
 ['Pause',['Esc','Menu','Ⅱ']]
]
export class Screen{
 constructor(game){
  this.game=game;this.visible='loading';this.panel='';this.previous=null
  this.goals=0;this.words='';this.hold=0;this.vehicle=''
  const g=game,i=game.input
  this.book=new Katha(game)
  this.bell=new SoundCheck(g.sound,text=>{
   value('testLabel',text)
   $('testSound').disabled=!g.sound.audible
   $('testSound').setAttribute('aria-pressed',String(!!this.bell.ctx))
  })
  on('testSound',()=>this.bell.toggle())
  on('checkScene',()=>{
   if(g.check||g.state!=='pause'||g.origin.active)return
   if(this.bell.ctx)this.bell.stop()
   g.check=sceneCheck(g,result=>{
    g.check=null
    if(result.resized)g.changeSize()
    value('sceneReport',result.text)
    show('sceneReport',true)
    $('checkScene').focus({preventScroll:true})
    $('sceneReport').scrollIntoView({block:'nearest'})
   })
  })
  // Safari grants a gesture on touchend. Retry in that event, even when
  // a held movement control prevents the subsequent synthetic click.
  const recover=()=>{
   if(g.state==='play'&&!document.hidden)g.sound.retry()
  }
  for(const name of ['touchend','pointerup','keydown'])addEventListener(name,recover,{capture:true,passive:true})
  on('restoreSound',recover)
  document.addEventListener('visibilitychange',()=>{
   if(document.hidden&&this.bell.ctx)this.bell.stop()
   else if(!document.hidden)recover()
  })
  this.map=new Minimap($('bearings'))
  // Cache label bounds when the text or viewport changes. Reading them
  // after writing the HUD every frame would force a synchronous layout.
  const labels=['goal','stop','chapter','journal','speech','cue','listen','bearings'].map($)
  const labelBounds=this.labelBounds=new Map()
  const resize=new ResizeObserver(()=>{
   labelBounds.clear()
   for(const el of labels)if(!el.hidden&&getComputedStyle(el).visibility!=='hidden')labelBounds.set(el,el.getBoundingClientRect())
  })
  for(const el of [...labels,$('hud')])resize.observe(el)
  i.handler=name=>this.key(name)
  i.strikesAllowed=()=>!!g.j?.arts?.available
  addEventListener('keydown',e=>{
   if(!this.panel||e.key!=='Tab'||e.ctrlKey||e.altKey||e.metaKey)return
   const items=this.controls($(this.panel)),from=items.indexOf(document.activeElement)
   if(!items.length)return
   if(from<0||(e.shiftKey?from===0:from===items.length-1)){
    e.preventDefault();items[e.shiftKey?items.length-1:0].focus()
   }
  })
  for(const id of ['read','readTitle','readEnd'])on(id,()=>this.dialog('katha'))
  let recommendDesktop=phone, pendingSave
  const begin=save=>{
   if(!recommendDesktop)return g.play(save)
   pendingSave=save
   this.dialog('phoneNotice')
  }
  on('start',()=>begin(g.save))
  on('playOnPhone',()=>{
   recommendDesktop=false
   g.play(pendingSave)
   pendingSave=null
  })
  on('options',()=>this.dialog('mixMenu'))
  on('about',()=>this.dialog('credits'));on('creditsEnd',()=>this.dialog('credits'))
  on('restart',()=>this.dialog('confirm'));on('fresh',()=>begin(null))
  on('stop',()=>g.pause())
  on('omit',()=>g.origin.skip())
  const reveal=()=>{if(g.origin.active)g.origin.awake()}
  window.addEventListener('pointermove',reveal)
  window.addEventListener('pointerdown',reveal)
  on('resume',()=>g.resume())
  // Browsers only synthesize a click for a primary touch. A thumb
  // holding the vine or a gust must leave the other thumb free to pause.
  for(const button of [$('stop'),$('resume')]){
   button.addEventListener('pointerup',e=>{
    if(e.isPrimary!==false||e.pointerType!=='touch')return
    const box=button.getBoundingClientRect()
    if(e.clientX>=box.left&&e.clientX<=box.right&&e.clientY>=box.top&&e.clientY<=box.bottom)button.click()
   })
  }
  on('leave',()=>g.title());on('titleEnd',()=>g.title())
  on('fromSave',()=>g.play(g.j.lastCheckpoint))
  on('resetWind',()=>{g.j.m.tether('call');g.resume()})
  on('how',()=>this.dialog('howMenu'));on('settings',()=>this.dialog('mixMenu'))
  on('crown',()=>g.replay())
  for(const a of document.querySelectorAll('.back'))a.addEventListener('click',()=>this.close())
  for(const el of document.querySelectorAll('#sliders input,#sliders select')){
   const name=el.id==='followCam'?'follow':el.id
   if(el.type==='checkbox')el.checked=g.options[name]
   else el.value=g.options[name]
   el.addEventListener('input',()=>{
    g.options[name]=el.type==='checkbox'?el.checked:Number(el.value)
    this.apply(name)
   })
  }
  this.controlTable()
 }
 controlTable(){
  const target=$('controls'),i=['keyboard','gamepad','touch'].indexOf(this.game.input.active)
  target.replaceChildren()
  for(const [text,keys] of controls){
   const el=document.createElement('div'),word=document.createElement('span'),key=document.createElement('kbd')
   word.textContent=text;key.textContent=keys[i]
   el.append(word,key);target.append(el)
  }
 }
 key(name){
  const g=this.game
  if(g.check){
   if(name==='pause')g.check.cancel()
   return
  }
  if(name==='device'){this.controlTable();return}
  if(name==='unplugged'){
   g.pause()
   value('savedAt','Controller disconnected · Reconnect or use another control')
   return
  }
  if(this.book.open&&(name==='left'||name==='right')){
   this.book.step(name==='left'?-1:1);return
  }
  if(name==='pause'){
   if(this.panel)this.close()
   else if(g.state==='play')g.pause()
   else if(g.state==='pause')g.resume()
   return
  }
  if(g.state==='play'&&g.origin.active&&name==='confirm'){g.origin.skip();return}
  if(name==='camera'&&g.state==='play'&&!g.j.directing&&!g.origin.active){
   const i=(cameraDistances.indexOf(g.options.distance)+1)%cameraDistances.length
   g.options.distance=cameraDistances[i];$('distance').value=g.options.distance
   this.apply('distance')
   return
  }
  if(name==='mute'){
   g.options.muted=!g.options.muted;$('muted').checked=g.options.muted;this.apply('muted');return
  }
  if(g.state==='play'||g.state==='loading')return
  const area=$(this.panel||this.visible)
  if(!area)return
  const items=this.controls(area)
  const focused=document.activeElement
  const index=items.indexOf(focused)
  if(name==='confirm'){
   const el=items[index]||items[0]
   if(el?.type==='select-one'){
    el.selectedIndex=(el.selectedIndex+1)%el.options.length
    el.dispatchEvent(new Event('input',{bubbles:true}))
   }else el?.click()
   return
  }
  if((name==='left'||name==='right')&&index>=0&&['range','select-one'].includes(focused.type)){
   const shift=name==='right'?1:-1
   if(focused.type==='range')focused.value=Number(focused.value)+.05*shift
   else focused.selectedIndex=clamp(focused.selectedIndex+shift,0,focused.options.length-1)
   focused.dispatchEvent(new Event('input',{bubbles:true}));return
  }
  if(['left','right','north','south'].includes(name)){
   const shift=name==='south'||name==='right'?1:-1
   items[index<0?0:(items.length+index+shift)%items.length]?.focus()
  }
 }
 apply(name){
  const {options,film,sound}=this.game
  sound.master()
  if(name==='muted'||name==='volume'){
   this.bell.update()
   if(sound.audible)sound.wake()
   else sound.checkOutput()
  }
  this.book.sound.gainChange()
  if(name==='distance')this.game.camera.zoom=1
  if(name==='resolution')film.setSize(innerWidth,innerHeight,options.resolution)
  try{localStorage.setItem(config,JSON.stringify(options))}catch{}
 }
 controls(area){
  return Array.from(area.querySelectorAll('button,a[href],input,select')).filter(el=>el.offsetWidth>0&&!el.disabled)
 }
 modal(open){
  if(!open&&this.bell.ctx)this.bell.stop()
  for(const id of ['title','world','hud','ending'])$(id).inert=open
  show('menu',open)
 }
 dialog(key){
  const g=this.game
  if(this.bell.ctx)this.bell.stop()
  if(key==='mixMenu')this.bell.update()
  if(this.book.open)this.book.hide()
  if(!this.panel)this.beforeMenu=document.activeElement
  if(this.panel==='mainMenu')this.previous=document.activeElement
  const returning=key==='mainMenu'&&!!this.panel&&this.previous?.closest('#mainMenu')
  this.panel=key
  $('menu').dataset.panel=key
  $('menu').setAttribute('aria-label',key==='phoneNotice'?$('phoneTitle').textContent:'Pause and settings')
  $('menu').querySelector('.panel').scrollTop=0
  for(const el of document.querySelectorAll('.panel>section'))el.hidden=el.id!==key
  this.modal(true)
  if(key==='katha'){
   this.book.show();return
  }
  if(key==='mixMenu'){
   const r=g.state==='pause'&&g.pacing.report()
   show('pace',!!r)
   show('sceneReport',false)
   show('checkScene',g.state==='pause'&&!g.origin.active)
   if(r){
    const {width,height}=g.film.gl.domElement
    const first=r.first?'First 3 s · '+r.first+' fps\n':''
    value('pace',`${width} × ${height} · ${r.seconds} s of play\n`+first+
     `Last ${r.span} s · ${r.fps} fps\n95th percentile · ${r.gap.toFixed(1)} ms between frames · ${r.work.toFixed(1)} ms in game code`+
     (r.update==null?'':`\n95th percentile · ${r.update.toFixed(1)} ms update · ${r.submit.toFixed(1)} ms render submission`)+g.pacing.details())
   }
  }
  if(key==='mainMenu'){
   value('shelf',this.book.seen.length?'Stories on the wind · '+this.book.seen.length+' / '+g.land.memories.length:'Find the wind feathers')
   show('fromSave',!g.origin.active);show('resetWind',!g.origin.active)
   value('menuTitle',g.origin.active?'Son of the Wind':acts[g.j.current.act])
   const fps=g.pacing.report()?.fps
   const status=g.origin.active?'Anjana’s story':g.j.current.title+' · '+g.j.stars.size+' of '+g.land.memories.length+' feathers'
   value('savedAt',status+(fps?' · '+fps+' fps':''))
  }
  const first=$(key).querySelector('button:not([disabled]),input')
  if(returning)this.previous.focus()
  else if(g.input.active!=='touch')first?.focus({preventScroll:true})
 }
 close(){
  if(this.panel!=='mainMenu'&&this.game.state==='pause'){this.dialog('mainMenu');return}
  if(this.game.state==='pause')this.game.resume()
  else{
   this.book.hide();this.panel='';this.modal(false)
   this.beforeMenu?.focus({preventScroll:true})
  }
 }
 state(key){
  const game=this.game
  this.book.hide();this.panel='';this.visible=key==='end'?'ending':key
  if(key!=='play')game.input.freeMouse()
  document.body.dataset.state=key
  document.body.classList.toggle('telling',game.origin?.active===true)
  for(const [id,v] of [['load','loading'],['title','title'],['hud','play'],['ending','end']])show(id,v===key)
  this.modal(false)
  if(key==='title'){
   const resume=game.save&&game.save.idx>0
   show('readTitle',this.book.seen.length>0)
   show('restart',!!resume);value('beginText',resume?'Continue':'Begin')
  }
  this.map.hide()
  if(key==='play'){
   // The final leap fades the entire HUD. The prologue has its own
   // update path, including when a new story follows the last frame.
   if(game.origin.active)$('hud').style.opacity='1'
   show('omit',!!game.origin.active)
   $('world').focus({preventScroll:true})
   for(const id of ['chapter','journal','speech','cue','follow','listen'])show(id,false)
  }
  if(key==='pause')this.dialog('mainMenu')
  if(key==='end'){
   const n=game.j.stars.size,z=game.land.memories.length
   value('finalCount',n===z?'All eight wind feathers found':n===0?'Eight wind feathers are still out there.':n+' of '+z+' wind feathers found')
   if(game.input.active==='gamepad')$('crown').focus()
  }
 }
 story(){
  const {origin:o,input,options,sound}=this.game
  show('restoreSound',sound.blocked)
  const line=o.line,age=line?o.time-line.when:0
  const talking=(options.subtitles||!sound.enabled||sound.missingVoice||sound.blocked||o.audio.stalled)&&!!line
  show('speech',talking)
  if(talking){
   value('speaker',line.who)
   value('words',line.what)
   $('speech').style.opacity=ramp(0,.1,age)*ramp(line.duration,line.duration-.122,age)
  }
  show('omit',true)
  value('omitKey',input.active==='touch'?'':input.active==='gamepad'?'A':'Space')
  $('hud').classList.toggle('rest',o.time>o.visibleUntil)
 }
 mark(j){
  const goal=j.current
  const trial=j.trial?.live&&(!j.trial.done||j.trial.age<.961)?j.trial:null
  value('goalTitle',trial?trial.site.name:j.canopy.display||j.listening?.display||goal.title)
  show('invoke',j.arts.available)
  const dial=$('invoke')
  const rise=Math.floor(100*clamp(j.arts.charge/fullGust))+'%'
  if(dial.dataset.fill!==rise){
   dial.dataset.fill=rise
   dial.style.setProperty('--charge',rise)
  }
  show('pulses',!!trial)
  if(trial){
   const bar=$('pulses')
   bar.style.setProperty('--life',ratio(trial.bravery/trial.max))
   bar.style.setProperty('--gather',rise)
   bar.dataset.busy=String(j.arts.charge>.025)
   if(bar.dataset.hits!==String(trial.chain)||bar.dataset.leaves!==String(trial.resolve)){
    bar.dataset.hits=String(trial.chain)
    bar.dataset.leaves=String(trial.resolve)
    for(let i=0;i<4;i++)bar.children[1].children[i].classList.toggle('burning',i<trial.chain)
    for(let i=0;i<3;i++)bar.children[2].children[i].classList.toggle('full',i<trial.resolve)
   }
   bar.classList.toggle('shaken',j.time-j.arts.windedAt<.534)
  }
  let tally=''
  if(j.mode!=='leap'){
   if(goal.part==='home')tally=j.picked.size+' of '+j.land.mangoes.length+' mangoes'
   if(goal.kind==='tag')tally=names[j.lane]+' · '+j.lane+' of 3 tagged'
   if(goal.part==='ford')tally='The River Ford'
   if(goal.part==='safe')tally='Keep her dry'
   if(goal.act===2&&goal.part!=='sunrise')tally=j.gathered.size+' of '+j.land.figs.length+' boughs awake'
  }
  if(j.canopy.active)tally='The Great Banyan'
  value('tally',tally)
 }
 direction(j){
  const g=this.game,cam=g.film.camera,mark=$('follow')
  const {width:w,height:h}=g.input
  const point=waypoint(j,cam,g.options.hints,h,g.cast)
  show('follow',!!point)
  if(!point)return
  const {x,y,edge,direct,opacity}=point
  const px=(1+x)*w*.5,py=(1-y)*h*.5+2.6*sin(j.time*3.1)
  let alpha=opacity
  // The leaf extends 31px above its stem. Let captions read through it
  // without moving the indicated landing point or dimming an edge arrow.
  if(!edge)for(const [el,b] of this.labelBounds){
   if(el.hidden)continue
   const gap=max(b.left-px-11,px-b.right-11,b.top-py,py-b.bottom-31)
   const cover=ramp(13,-2,gap)*Number(el.style.opacity||1)
   alpha=min(alpha,opacity*(1-.89*cover))
  }
  mark.style.transform='translate3d('+px+'px,'+py+'px,0)'
  mark.style.opacity=String(max(.09,alpha))
  const arrow=$('arrow')
  if(arrow.hidden===edge){
   arrow.hidden=!edge
   mark.querySelector('svg').style.display=edge?'none':'block'
  }
  if(edge)arrow.style.transform='rotate('+direct+'rad)'
 }
 update(){
  const g=this.game,j=g.j,w=j.current,now=j.time,i=g.input.active
  const leap=j.mode==='leap'
  show('restoreSound',g.sound.blocked&&!leap)
  const hud=(j.openingTurn>.45||j.idx>0||!g.options.motion)&&!j.quietReunion&&!(j.race?.swipe&&j.timeIn<1.09)
  const labelsFor=legends[i]
  this.mark(j)
  show('goal',hud&&!leap)
  const sharing=max(g.camera.figView?.framing||0,ramp(.061,.739,g.camera.lampArc))
  $('goal').style.opacity=String((1.-sharing)*(j.timeIn>7&&j.guiding<=0&&!j.trial?.live?.61:1))
  $('hud').style.opacity=leap?'0':'1'
  const mark=j.marker,t=now-mark.when
  const open=mark.show&&t>=0&&t<2.55&&hud
  show('chapter',open)
  if(open){
   value('roman','Part '+labels[w.act]);value('area',mark.name)
   $('chapter').style.opacity=ramp(0,.61,t)*ramp(2.55,1.61,t)
  }
  const cue=j.prompt
  const prompt=!!cue&&hud&&!leap&&!j.firefly.waiting&&sharing<.42&&(g.options.hints||!!j.listening||j.canopy.active||!['land','reach','guide'].includes(w.kind))
  const showGuide=sharing<.12&&!j.firefly.active&&!j.listening&&!j.canopy.active&&!j.canopy.hiding.scene&&!j.trial?.live&&j.m.mode==='free'&&!j.animation&&hud&&!leap&&i!=='touch'&&g.options.hints&&j.guiding<.01&&j.timeIn>7.23&&!cue
  show('cue',prompt);show('listen',showGuide)
  const gesture=prompt&&i==='touch'?cue.key:''
  if($('pads').dataset.gesture!==gesture)$('pads').dataset.gesture=gesture
  if(showGuide){
   const key=$('listen').querySelector('kbd')
   if(key.textContent!==labelsFor.call)key.textContent=labelsFor.call
  }
  if(prompt){
   promptKey(i,cue.key,labelsFor[cue.key]);value('hint',cue.text)
  }
  const line=j.dialogue.live,age=line?.age??-1
  const talking=(g.options.subtitles||!g.sound.enabled||g.sound.missingVoice||g.sound.blocked)&&line&&age>=0&&age<line.duration&&!leap
  show('speech',!!talking)
  if(talking){
   value('speaker',line.who==='Vayu'?'The wind':line.who);value('words',line.what)
   $('speech').style.opacity=ramp(0,.09,age)*ramp(line.duration,line.duration-.126,age)
  }
  const secret=j.memories,found=secret&&now-secret.when<3.6
  show('journal',!!found)
  if(found){
   value('found',secret.name);value('secret',secret.hint)
   $('journal').style.opacity=ramp(0,.32,now-secret.when)*ramp(3.6,2.58,now-secret.when)
  }
  const reveal=w.kind==='leap'&&flat(j.hero,w.p)<4.25
  this.map.draw(g,hud&&sharing<.12&&!leap&&!reveal&&!j.listening)
  if(hud&&sharing<.12)this.direction(j)
  else show('follow',false)
 }
}
