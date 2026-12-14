import {PI,TAU,forward,ramp,sin,cos,mix,scaled,bell} from '../math.js'

const honey=scaled(0xffc564,2.89),mint=scaled(0xbaead2,1.78),sun=scaled(0xffedb5,3.37)
// The curl lives on the fruit until it is pulled free. Follow it from
// the moving hand to the ankle bones, then leave it behind in the air.
// Every radius is in metres. No camera-facing marker follows the hero.
export function ankleWind(fx,j,t){
 const m=j.m,cast=fx.cast,flow=fx.flow,tap=m.kicked,gift=m.airStep
 if(!tap&&!gift&&j.part!=='home')return
 if(tap){
  const age=m.clock-tap.at
  if(age>=.849)return
  const spread=ramp(-.04,.498,age)
  const origin=tap.p,fade=ramp(.819,.196,age)
  for(const s of [-1,1]){
   const foot=cast.hero.local(s>0?'footL':'footR')
   const drift=foot.clone().sub(origin)
   flow.path(45,s>0?honey:mint,3.2+s,x=>{
    const a=age*3.1+x*6.28+s*1.57
    const radius=(.098+.662*spread)*(1.-x)+.083
    const p=origin.clone().addScaledVector(drift,x*x)
    p.y+=.163-.611*spread*(1-x)+.077*sin(TAU*x+age*7)
    p.add(forward(a,radius))
    return {p,w:(.093+.084*spread)*bell(x)**.48+.006,alpha:fade*bell(x)*(.57+.82*x)}
   })
  }
  for(let i=0;i<34;i++){
   const a=i*2.39+age*.72
   const r=.103+spread*(.553+.349*sin(i*5.7))
   const p=origin.clone().add(forward(a,r))
   p.y+=.15+age*(1.312*sin(i*4.86)+.317)-1.22*age*age
   const leaf=i%4===0
   fx.gust.put(p,leaf?2:0,leaf?.086:.028,leaf?.039:.028,a+age*2.6,leaf?honey:sun,fade*.734)
  }
  return
 }
 const mango=gift?.fruit||j.current.fruit
 if(!mango?.golden)return
 const fruit=cast.props.food[mango.id].position
 const age=gift?m.clock-gift.since:-1
 const light=gift?ramp(1.055,.416,age):1
 if(light>.001)for(let k=0;k<2;k++){
  const radius=.093+k*.031
  flow.path(21,k?mint:honey,4.7+k,x=>{
   const a=(x+.1*k)*4.52+t*3.78+k*PI
   const p=fruit.clone().add(forward(a,radius*(.871+.17*sin(a*2))))
   p.y+=mix(-.126,.115,x)+.018*cos(t*4.7+k)
   return {p,w:.031+.037*bell(x),alpha:light*bell(x)*.948}
  })
 }
 if(!gift)return
 for(const s of [-1,1]){
  const foot=cast.hero.local(s>0?'footL':'footR')
  const spin=t*4.67+s*1.1,weight=ramp(.331,.728,age)
  if(age<1.234)flow.path(39,s>0?honey:mint,2.03+s,x=>{
   const k=ramp(-.09,.725,age-.246*(1-x)),angle=spin+6.32*k
   const p=fruit.clone().lerp(foot,k)
   p.add(forward(angle,.027+.254*bell(k)+.077*k))
   p.y+=.049+.256*bell(k)
   return {p,w:.052+.048*bell(x),alpha:bell(x)*ramp(-.086,.16,age)*ramp(1.186,.694,age)}
  })
  if(weight<.001)continue
  const moving=ramp(1.,5.,m.speed)
  const fresh=ramp(3.21,1.19,age)
  const shine=.73+.501*fresh+(m.ground?0:.48)
  const wind=m.v.clone().multiplyScalar(-.042*moving)
  const spiral=u=>{
   const k=1.-u,a=spin+u*5.4,radius=.076+.051*k+.035*k*fresh
   const p=foot.clone().add(forward(a,radius)).addScaledVector(wind,k*k)
   p.y+=.014+.096*k+.026*sin(a)+.082*moving*k
   return p
  }
  flow.path(28,s>0?honey:mint,.24+s,x=>({p:spiral(x),w:.037+.054*bell(x),alpha:weight*shine*bell(x)}))
  for(let i=0;i<6;i++){
   const x=(t*1.63+i*.177)%1
   const p=spiral(x)
   p.y+=.047*cos(x*8.13+i*5)
   fx.gust.put(p,0,.022,.022,spin,sun,weight*bell(x)*.88)
  }
 }
}

