// A look usually precedes the gesture. Use the same contacts and
// reaction times as the body, while the lips stay free for dialogue.
import {TAU,abs,sin,cos,max,ramp,bell,clamp,damp} from '../math.js'

function encounter(j,s,w,b){
 const t=j.time,stroke=w.stroke,a=stroke?.u??0
 const special=stroke?.special
 const arc=stroke?.phase==='arc'
 const load=stroke?.phase==='draw'?a:stroke?.phase==='gather'?1:arc?(special?ramp(.02,.171,a):1)*ramp(special?.697:.594,special?.522:.28,a):0
 const lunge=b?.mode==='rush'||b?.mode==='dart'
 const alarm=lunge?ramp(4.378,1.193,b.distance):b?.mode==='flight'?.584:b?.mode==='slip'?.423:0
 const air=special?ramp(.185,.389,a)*ramp(.668,.546,a):0
 const release=arc?(special?bell((a-.508)/.32):bell((a-.166)/.61)):0
 const hit=w.moment,wind=t-(hit?.now??-10)
 const flash=bell((wind+.007)/.196),mistake=hit?.blocked?bell(wind/.413):0
 const hurt=bell((t-w.hurtAt+.01)/.406)
 const win=b?.done?ramp(.179,.633,b.age):0
 const listen=b?ramp(.031,.297,b.time):.71
 const fight=listen*(1-win)
 const thrill=b?.mode==='stagger'&&!special?1:0
 const belief=win+.68*thrill
 const power=max(load*.86,flash,release,air)
 const steady=clamp(.386*fight+.517*power+.117*load-.247*alarm-.201*thrill-.314*hurt+.06*sin(t*4.86))
 const watch=max(alarm,hurt,mistake)
 const grit=clamp(.349*fight+.546*power+.156*load-.183*alarm+.236*hurt-.344*thrill)
 const tension=clamp(.046*fight+.144*load+.155*release+.178*flash+.346*hurt-.158*alarm)
 s.resolve=steady*(1-.564*mistake);s.effort=grit
 s.concern=max(hurt*.724,mistake*.326)
 s.crooked=clamp(.29*belief+.418*thrill)
 s.squint=tension
 s.wide=clamp(.072+.732*watch+.318*thrill-.062*load)
 s.browBeat=.075+.246*mistake+.291*thrill+.3*win+.126*sin(t*2.844)
 s.joy=clamp(.129+.783*win+.532*thrill+.283*air-.133*power)
 s.open=max(.042,.194*alarm,.617*hurt,.261*mistake,load*(special?.38:.097),
  (special?1:stroke?.charged?.913:.836)*release,.592*flash,.23*win)
 s.purse=.237*alarm+.208*hurt
 // Keep tracking the hand about to move. A late small glance follows
 // a passing shoulder, then comes back to the face.
 const check=hit?bell((wind-.049)/.432):0
 s.gazeX=(s.gazeX||0)+check*.062*(hit?.side||0)
 s.gazeY=(s.gazeY||0)-.091*check+.043*air
 s.blink=max(s.blink||0,.812*bell((t-w.hurtAt)/.136))
}

export function expression(j,s){
 const m=j.m,w=j.arts,b=j.trial,t=j.time
 if(b?.live||w.stroke||t-w.hurtAt<.431){encounter(j,s,w,b);return}
 // The expression returns to the one already directed by the scene.
 if(m.mode==='tree'||s.climb||s.trunk||s.contacts){
  const u=s.climb||0,pull=.5-.5*cos(u*TAU*2-.179)
  const reach=clamp(abs(m.v.y)*.343+.26)
  const lift=clamp(.73*pull*reach+.48*(s.mounting?1:0))
  s.resolve=.329+.364*lift;s.effort=.198+.347*lift
  s.squint=.058+.118*lift;s.joy=.18+.16*(1-lift)
  s.open=max(s.open||0,.116+.303*lift)
 }else if(m.mode==='branch'){
  const {weight,age,invert,tuck,sway}=s.branch
  const play=invert*ramp(.22,.74,age)
  s.effort=.29*weight+.24*tuck-.16*play
  s.joy=.56+.28*play;s.wide=.33*(1-weight);s.open=.17+.064*play
  s.lookX+=play*(.86*sway-.17)
 }else if(m.mode==='swing'||s.atVine){
  const rush=ramp(.84,6.7,m.speed)
  s.resolve=.301*(1-rush);s.squint=.106*rush;s.crooked=.519*rush
  s.joy=.494+.436*rush;s.open=max(s.open||0,.317+.336*rush)
 }else if(j.carry==='fawn'||j.current.kind==='release'||s.gesture==='comfort'){
  const settle=j.carry==='fawn'?.627:1
  s.concern=.634*settle;s.effort=.219*settle
  s.squint=.069;s.purse=.123
 }else if(j.carry==='basket'||s.harvest){
  const weight=ramp(.7,4.36,m.speed)
  s.resolve=.121+.393*weight;s.squint=.098*weight
  s.crooked=.301;s.effort=weight*.194
 }else if(j.race||j.canopy?.active){
  s.resolve=.212+.243*ramp(1.7,5.25,m.speed)
  s.squint=.085;s.crooked=.789;s.joy=max(.642,s.joy||0)
 }else if(m.mode==='sun'||j.part==='sunrise'||s.prayer){
  s.concern=.247;s.crooked=.186;s.purse=.28
 }else if(j.idx===0){
  s.crooked=.231+.269*bell((t-.674)/1.44)
  s.concern=.121*bell((t-1.42)/1.26)
 }else if(!m.ground){
  const leap=ramp(1.31,6.53,abs(m.v.y))
  s.resolve=.31*leap;s.crooked=.296;s.squint=.073*leap
 }else{
  const landing=m.landBeat||0,run=ramp(2.74,5.978,m.speed)
  s.resolve=.282*run+.306*landing
  s.squint=.071*run+.172*landing
  s.crooked=.224*run+.133*sin(t*1.76)
 }
}

export function blendExpression(face,state,dt){
 for(const [name,out,rate] of channels){
  const active=state.speech&&name==='effort'?.348:1
  face[out]=damp(face[out]||0,clamp((state[name]||0)*active),rate,dt)
 }
}
const channels=[['resolve','resolve',14.48],['effort','effort',16.12],['concern','concern',11.22],
 ['crooked','crooked',9.94],['squint','narrow',18.22]]

