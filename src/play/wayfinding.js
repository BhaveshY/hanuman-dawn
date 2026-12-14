import {min,max,abs,clamp,flat,ramp,mix} from '../math.js'
import {castScale} from '../scale.js'

// Follow the posed head as the parents kneel. The input exercise has
// no rig, so use the measured standing crown there.
function crown(actor,p,height,hair,camera){
 const posed=actor?.root.visible
 const top=posed?actor.local('head'):p.clone()
 top.y+=posed?hair:height
 return top.project(camera)
}

// The position of the moving landmark and the edge arrow in normalized
// screen space. Projection is also shared by the independent input exercise.
export function waypoint(j,camera,hints=true,height=810,cast){
 const active=j.mode==='play'&&!j.m.riding&&j.m.mode!=='back'&&j.part!=='sunrise'
 const hiding=j.current.kind==='tag'?1.01:.74
 const front=flat(j.hero,j.guide),explicit=j.guiding>.22
 if(!active||j.trial?.done||j.canopy.close||j.canopy.answer||j.listening&&!j.lesson.far||j.quietReunion||!hints&&!explicit||front<hiding||j.idx===0&&j.intro<2.71)return null
 const target=j.focus.clone()
 target.y+=j.current.kind==='tag'?.67:j.current.kind==='fruit'?.47:.32
 const projected=target.project(camera)
 const behind=projected.z>1||projected.z<0
 let x=behind?-projected.x:projected.x,y=behind?-projected.y:projected.y
 const edge=behind||abs(x)>.89||y<-.63||y>.74
 if(j.trial?.live&&!j.trial.shelter&&!edge)return null
 const direct=Math.atan2(-y,x*camera.aspect)
 if(edge){
  const f=max(1e-4,abs(x)/.91,y/.742,-y/.63)
  if(behind&&abs(x)<.24&&y>0)y=-y
  x=clamp(x/f,-.91,.91);y=clamp(y/f,-.63,.74)
  return {x,y,direct,edge,opacity:1}
 }
 // Keep the walkable target's bearing. The basket is offered a step
 // in front of Ma, so projecting that point higher can still cover her.
 const kind=j.current.kind,px=2/height,roof=min(.74,1-39*px)
 const room=ramp(.89,.72,abs(x))*ramp(-.63,-.44,y)
 let opacity=explicit?1:mix(.47,.82,ramp(1.76,2.44,front))
 if((kind==='give'||kind==='greet')&&j.m.mode==='free'&&!j.via){
  const top=kind==='give'?crown(cast?.ma,j.mother.p,castScale.anjana.height,.282,camera)
                          :crown(cast?.father,j.companion.p,castScale.kesari.height,.361,camera)
  if(top.z>0&&top.z<1){
   y+=room*max(0,min(roof,top.y+11*px)-y)
   opacity*=1-.76*max(ramp(1.79,1.08,front),ramp(0,28*px,top.y-y))
  }
 }
 // Give the topknot a small berth. For a stone far below him in a
 // jump, soften the leaf in place instead of pointing at the far bank.
 const head=crown(cast?.hero,j.hero,castScale.bal.height,.331,camera)
 const feet=j.hero.clone().project(camera)
 if(head.z>0&&head.z<1&&feet.z>0&&feet.z<1){
  const span=max(.01,head.y-feet.y)
  const across=mix(head.x,feet.x,clamp((head.y-y)/span))
  const dx=abs(x-across)*camera.aspect
  const overlap=ramp(span*.26+15*px,span*.14+8*px,dx)*ramp(feet.y-34*px,feet.y+.12*span,y)
  const lift=max(0,head.y+10*px-y)
  y+=room*overlap*max(0,min(roof-y,lift))*ramp(.28,.11,lift)
  opacity*=1-overlap*ramp(head.y+8*px,head.y-.055,y)*(explicit?.54:.86)
 }
 return {x,y,direct,edge,opacity:max(.09,opacity)}
}

