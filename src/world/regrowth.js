import {UP,min,max,rand,flat} from '../math.js'
import {side} from './set.js'
import {flourish} from './amra.js'
import {splitBark} from './wood.js'
import {spray} from './fig-sprays.js'
import {lowerLimit,curtain} from './fig-roots.js'

// Keep the emerging wood below an incoming heel, clear of the head
// on the level below, and outside the child's line on a liana.
function overhang(l,p,r){
 if(l.soil(p.x,p.z)>p.y-2.08-r)return false
 for(const o of l.get(p.x,p.z).rooms){
  const h=l.platform(o,p.x,p.z,r+.52)
  if(h>p.y-2.45-r&&h<p.y+.38+r)return false
 }
 for(const s of l.swings)if(p.y>s.take.y-6&&p.y<s.pivot.y+.11&&flat(p,s.pivot)<r+3.46)return false
 for(const a of l.grips)if(p.y>a.foot.y-1&&p.y<a.top.y+1&&flat(p,a.top)<r+1.12)return false
 return true
}
function fork(set,site,sign,r){
 const {tree,rad,outward,center,collar}=site
 const across=side(outward,sign)
 const dir=outward.clone().setY(0).normalize()
 const profile=center.clone().addScaledVector(across,rad*.984).addScaledVector(outward,rad*.601)
 profile.y-=r(-.11,.513)*rad
 const skin=collar.reduce((a,b)=>a.distanceToSquared(profile)<b.distanceToSquared(profile)?a:b)
 const t=min(1.54,rad)*r(.74,1.26)
 const ray=across.clone().addScaledVector(dir,r(.22,.97)).normalize()
 const sway=r(-.48,.46),droop=r(.11,.416),growth=r(.66,1.62)
 const at=(d,h,lateral)=>skin.clone().addScaledVector(ray,d*t).addScaledVector(dir,lateral*t).addScaledVector(UP,h*t)
 const meet=skin.clone().lerp(center,.477)
 const tip=at(growth,r(-.15,.42)-.29*droop,sway)
 const bent=at(.56*growth,-droop,sway*.54+.063)
 const low=at(.128,-droop*.62,0.)
 const w=r(.102,.216)*t
 if(!overhang(set.land,low,w)||!overhang(set.land,bent,w*.72)||!overhang(set.land,tip,.183))return
 const bark=set.form('bark',skin,59,true)
 const shade=r.pick([0xd4b789,0xeed6aa,0xc3aa86,0xf1d3ac])
 const fork=splitBark(bark,[meet,skin,low,bent,tip],[w*1.6,w,w*.756,w*.47,.019],shade,
  {sides:10,rows:18,amp:.128,moss:.667,shade:.38,seed:r()})
 const deflect=r(-.42,.373)
 const bud=fork.getPoint(.632),shoot=bud.clone().addScaledVector(dir,.47*t).addScaledVector(across,.31*t)
 shoot.y+=.112+deflect*t
 const jets=[[tip,ray]]
 if(overhang(set.land,shoot,.15)){
  const axis=shoot.clone().sub(bud).normalize()
  const elbow=bud.clone().lerp(shoot,.56).addScaledVector(UP,-.159*t)
  splitBark(bark,[bud,elbow,shoot],[w*.371,w*.201,.012],shade,{sides:7,rows:9,amp:.09,shade:.416,seed:r()})
  jets.push([shoot,axis])
 }
 for(const [p,axis] of jets){
  const scale=min(.97,t)*r(.56,.94)
  if(tree)spray(set.form('figSpray',p,27,true,23),p,axis,scale,r)
  else flourish(set,p,axis,r,site.id%3===0?1:0)
 }
 if(tree&&r()<.778){
  const start=fork.getPoint(r(.416,.782))
  const floor=lowerLimit(set.land,start,max(2.85,start.y-r(.88,4.379)),.17)
  if(start.y-floor>.721)curtain(set,start,dir,across,r,r.int(4,8),start.y-floor,.176)
 }
}
export function growScions(set){
 for(const site of set.scions){
  const {id,begin,tree}=site
  const r=rand(94167+id*28447+Number(begin)*39953)
  if(begin&&(!tree||r()<.56))continue
  if(!begin&&[5,6,8,18,22,25,30].includes(id))continue
  const sign=r.sign()
  fork(set,site,sign,r)
  if(r()<.483)fork(set,site,-sign,r)
 }
 set.scions.length=0
}
