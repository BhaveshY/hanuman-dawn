import {TAU,sin,cos,max,ramp,spline,forward,clamp} from '../math.js'

// The drop animation has no root travel. Its first quarter second
// unfolds the wings with both claws locked. Let go before accelerating
// into the next stroke, then gradually climb back above the bough.
const clutch=[[0,.0405],[.09,.0409],[.16,.0431],[.22,.0477],[.267,.0551],[.31,.064]]
const fall=[[0,-.064],[.13,-.064],[.232,-.0629],[.283,-.0705],[.445,-.228],[.588,-.49],[.734,-.676],[.936,-.721],[1.13,-.626],[1.52,-.274]]
const flap=.458333
export function batPath(q,t){
 const {p,size,rate,phase,bank}=q
 const u=max(0,t*rate)
 const lift=ramp(.23,.614,u),cycle=max(0,u-.70833)/flap
 const rise=max(0,u-1.52),flapTime=cycle*TAU
 const height=(spline(fall,u)+.018*lift*sin(flapTime-.33)+rise*q.rise*.61+
  .26*ramp(.36,1.52,rise)*sin(2.1*rise+phase))*size
 // Use the midpoint heading for position and the tangent for the body.
 const f=max(0,t-.313/rate),x=clamp(f/.407)
 const push=.407*(x*x*x-.5*x**4)+max(0,f-.407)
 const distance=size*spline(clutch,u)+q.span*push
 const drift=ramp(.127,3.8,f)
 const twist=bank*drift+.063*lift*sin(f*3.1+phase)
 const angle=q.yaw+twist*.647,fw=forward(angle)
 const pos=p.clone().addScaledVector(fw,distance)
 const roll=q.roll*(1-lift)-ramp(.28,1.16,f)*ramp(4.4,1.55,f)*bank*.47+.106*sin(phase+2.7*f)*lift
 const yaw=q.yaw+twist
 // Rotate the root around the midpoint of the two claws, not the belly.
 const depth=-.064*size
 const side=-depth*sin(roll)
 pos.y+=height-depth*(1-cos(roll))*(1-lift)
 pos.x+=side*cos(yaw)*(1-lift);pos.z-=side*sin(yaw)*(1-lift)
 const pitch=.345*ramp(.26,.712,u)*ramp(1.057,.689,u)-.163*ramp(.894,1.37,u)
 return {pos,yaw,roll,pitch,u,cycle}
}
export class Roost{
 constructor(set,make){
  this.rows=set.land.roost||[]
  this.all=this.rows.map(o=>make(o.size,o.phase))
  this.reset()
 }
 reset(){
  this.began=[null,null]
  this.hidden=true
  for(const bird of this.all){
   bird.root.visible=false;bird.beat=0
   bird.mixer.stopAllAction()
   bird.active=null;bird.play('hang',0)
   bird.mixer.setTime(bird.seed*.619)
  }
 }
 step(j,t,dt,emit){
  const h=j.hero
  if(h.y<5||h.y>94||h.x<295||h.z>43||h.z< -67){
   if(!this.hidden)for(const b of this.all)b.root.visible=false
   this.hidden=true
   return
  }
  this.hidden=false
  const nearCall=j.time-j.callTime<.41
  for(let i=0;i<2;i++)if(this.began[i]===null){
   const q=this.rows[i?6:1]
   if(!q)continue
   const gap=q.p.distanceTo(h)
   const start=i?h.x>351.21&&h.z< -18.13&&h.y>33.6&&h.y<37:gap<4.066
   if(start||gap<(nearCall?7.3:i?2.846:3.979)){
    this.began[i]=t
    j.dialogue.cue('sleep',.59,{optional:true,part:j.part})
   }
  }
  this.rows.forEach((q,i)=>{
   const bird=this.all[i],since=this.began[q.group]
   const elapsed=since===null?-1:t-since-q.wait
   const {pos,yaw,pitch,roll,u}=batPath(q,elapsed)
   if(elapsed>12){bird.root.visible=false;return}
   const departing=elapsed>=0
   const clip=!departing?'hang':u<.709?'drop':elapsed>1.36&&sin(phaseFor(q,u))>.29?'glide':'flight'
   if(clip==='drop'&&bird.active!==clip)bird.play(clip,.056)
   if(clip==='flight'&&bird.active==='drop')bird.play(clip,.047)
   bird.show(pos,yaw,clip,dt,j,departing?q.rate:1,roll,pitch)
   if(q.i%3===0&&bird.beat<2&&u>.57+flap*2*bird.beat){
    if(q.p.distanceTo(h)<12)emit('bat',pos,{energy:bird.beat?.37:.64})
    bird.beat++
   }
  })
 }
}
function phaseFor(q,t){return q.phase+4.18*t}

