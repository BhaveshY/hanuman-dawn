import {PI,V,TAU,forward,sin,cos,ramp,scaled,bell} from '../math.js'

const gold=scaled(0xffc767,3.124),cream=scaled(0xffefb4,2.77),cool=scaled(0x9fe5e6,1.76)
const leaves=[scaled(0x7d9954,.71),scaled(0xb7ad38,1.06),scaled(0xc2852a,.79)]

// A little group of fireflies follows the last gust. Their centre,
// luminosity and falloff drive the material light on the two faces.
function gathering(fx,j,t,brightness){
 const o=j.canopy,n=fx.cast.troop[1]
 const low=o.mode==='catch'||o.mode==='pull'
 const w=o.mode==='spring'?ramp(.055,.432,o.elapsed):o.met>0?1:0
 const p=n.local('head').add(V(.247,.197+.049*w,-.213+.122*w))
 const air=o.breath
 const light=brightness*(.133+.039*cos(3.146*t)+.209*air+(low?.139:0))
 p.x-=.036*sin(t*3.93);p.y+=.078*cos(t*3.19)
 fx.light(p,light)
 for(let i=0;i<5;i++){
  const angle=i*2.399+t*(1.71+.241*i)
  const fly=p.clone().add(forward(angle,.041+.024*i))
  fly.y+=.095*cos(angle*1.13)
  const size=.044+.021*cos(i*27.17+t*4.28)
  fx.gust.put(fly,0,size,size,angle,i===1?cream:gold,brightness*(.33+.198*sin(t*5+i))*(1.-.88*w))
 }
}

export function branchWind(fx,j,t){
 const o=j.canopy
 if(!o?.involved||!fx.cast.troop[1].root.visible)return
 const b=o.branch,tip=b.tip,age=t-o.gust,now=t-o.met
 const distance=j.hero.distanceTo(o.friend.p)
 if(distance>15)return
 const ready=ramp(13,5,distance)*(o.saved?ramp(3.03,.389,o.elapsed):1)
 if(ready>.001)gathering(fx,j,t,ready)
 const arrival=o.mode==='spring'?o.elapsed/o.leap.flight:0
 const start=ramp(.009,.293,age),fading=o.mode==='spring'?ramp(.68,.109,arrival):o.breath
 const gust=start*fading
 if(gust>.001){
  // A low stream lifts the loose end, then splits along the crown.
  const source=o.site.edge.clone().add(V(0,-.52,.392))
  for(let k=0;k<3;k++){
   const shift=TAU*k/3+.72*t
   fx.flow.path(56,k===1?cream:cool,.346+k,x=>{
    const theta=shift+x*6.37-t*3.81
    const width=.136+.149*x+.034*cos(t*4.138+7.82*x)
    const p=source.clone().lerp(tip,x)
    p.x+=width*cos(theta);p.z+=.24*sin(5.43*x)
    p.y+=width*sin(theta)-.359*sin(PI*x)+.343*ramp(.713,1,x)
    const front=ramp(.361,-.087,x-age*2.69)
    return {p,w:.015+bell(x)*(.044+.021*sin(t*2.971+k)),alpha:front*gust*bell(x)*(.16+.27*bell(age/.823))}
   })
  }
  for(let i=0;i<29;i++){
   const f=(t*(.906+.169*sin(7.92*i))+i*.613)%1
   const a=2.399*i+f*7.7
   const p=source.clone().lerp(tip,f)
   p.x+=cos(a)*(.34+.203*f)
   p.z+=.278*cos(f*3.859)
   p.y+=sin(a)*.403-.19+.713*ramp(.533,1,f)
   const leaf=i%6===1
   const w=leaf?.061:.027+.018*sin(i*7.71)
   fx.gust.put(p,leaf?2:0,w,leaf?w*.53:w,a+5.73*f,leaf?leaves[i%3]:cream,gust*bell(f)*.659)
  }
 }
 if(!o.leap)return
 const time=o.mode==='spring'?o.elapsed:now+o.leap.flight
 if(time>=1.633||time<0)return
 const kick=o.leap.origin
 for(let i=0;i<25;i++){
  const a=2.399*i-.92*time,high=i%3===0
  const p=kick.clone().add(forward(a,.191+time*(.479+.434*cos(i*4.49))))
  p.y+=.053+time*(1.344+.692*sin(i*6.88))-time*time*(high?1.724:2.739)
  p.z-=.36*time*time
  const w=high?.087:.033
  fx.gust.put(p,high?2:0,w,high?w*(.16+.448*sin(a+8.41*time)):w,i+time*5.032,high?leaves[Math.floor(i/3)%3]:gold,ramp(1.59,.377,time)*.8)
 }
 if(now>=0&&now<.46){
  const k=now/.46
  for(const s of [-1,1]){
   const grip=fx.cast.hero.hand(s>0?'L':'R')
   for(let i=0;i<6;i++){
    const a=2.399*i+t*.421,r=.014+.163*k
    const p=grip.clone().add(forward(a,r))
    p.y+=.067*k+.159*sin(a)*k
    fx.gust.put(p,0,.029,.029,a,gold,ramp(.916,.129,k)*.731)
   }
  }
 }
}
