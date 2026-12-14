import {sin,cos,TAU,mix,clamp,rand,ramp,bell} from '../math.js'
import {wick} from './players.js'

// Tints are the colour of the hide before light passes through it.
const r=rand(2769)
const dust=Array.from({length:358},()=>[r(-.6,.6),r(-.62,.62),r(.35,1),r(0,8),r(.1,2.1)])
export function stars(s,t,a=1,fall=0,rush=0){
 if(a<=.001)return
 const alpha=s.alpha
 s.alpha*=a
 let i=0
 for(const [u,v,b,p,f] of dust){
  const k=1+rush*f
  const x=900+(u*s.width+b*35*sin(t*.2+p))*k-320*fall*f
  const y=471+(v*1013+b*43*cos(t*.27+p))*k+660*fall*f
  const z=(.78+.22*sin(t*f*1.95+p))*b
  if(i%11===1){
   s.shine(x,y,33*z+12,0xffd670,.371*z)
   s.put('star',x,y,.57*z+z*rush*.27,20*sin(p+t*.71),.37+.63*z)
  }else if(i%17===2){
   s.put('orbit',x,y,.216*z+z*rush*.11,t*8+p*68,.532*z)
  }else{
   const radius=1.09+z*2.39
   s.oval(x,y,radius,radius*(1+5*fall),0xfffcee,.46+z*.669,24)
  }
  i++
 }
 s.alpha=alpha
}
// Perforations on two nested, independently turning coir hoops.
export function beads(s,radius,n,width,offset=0,c=0xfff4b7,a=1){
 for(let i=0;i<n;i++){
  const phi=(i/n+offset)*TAU
  s.oval(radius*sin(phi),radius*cos(phi),width,width,c,a)
 }
}
export function mandala(s,t,radius=1,open=1,outer=1,inner=1){
 s.push(0,0,radius)
 s.oval(0,0,367,367,0x542345,.92)
 s.oval(0,0,361,361,0xffb33e,.95)
 s.oval(0,0,347,347,0x9b2717,.86)
 s.oval(0,0,329,329,0xffdc7d,.987)
 s.oval(0,0,306,306,0x6d2625,.89)
 s.oval(0,0,295,295,0xffcd6c,.99)
 s.oval(0,0,284,284,0xfff6d2,1)
 if(outer)for(let i=0;i<40;i++){
  s.push(0,0,1,9*i+t*2.3)
  s.put('nimbus',0,-326-open*43,.683+.317*open,-33*(1-open),outer)
  s.pop()
 }
 if(inner)for(let i=0;i<24;i++){
  s.push(0,0,1,i*15-t*3.79)
  s.put('innerLight',0,-249,.967,14*(1-open),inner)
  s.pop()
 }
 beads(s,317,122,4.311,t*.0043,0x4c1021)
 beads(s,317,122,2.681,t*.0043)
 s.pop()
}
export function wisps(s,t,height=847,alpha=.72,scale=1,tint=0xffffff){
 const previous=s.blur
 s.blur+=.796
 for(let i=-3;i<=3;i++){
  const k=scale*(1.297+.25*sin(i*7.7+2))
  const x=900+i*490+163*sin(.4*t+i*.38)
  const y=height+72*sin(i*5.31+t*.267)
  s.put('cloud',x,y,(i%2?-1:1)*k,-6+i*1.1,alpha,k,tint)
 }
 s.blur=previous
}
export function petals(s,t,lift=0,force=1,offset=0){
 let i=0
 for(const [u,v,b,p,f] of dust){
  if(i++>58*force)return
  const k=.168+f*.115
  const y=1283*((.51+v+.173*t*b-lift*f+.73)%1)-184
  const x=900+s.width*u+134*sin(t*1.53+p)+offset*f
  if(i%7===1){
   s.put('orbit',x,y,k,t*(p*32-124),.714+f*.12,k*(.741+.341*cos(t*4+b)))
  }else{
   s.oval(x,y,16*k,33*k,i%3?0xffbe1f:0xdb4134,.868,t*(p*63-211))
   s.oval(x+k,y-k,7*k,24*k,0xffedb5,.734,t*(p*63-211)+8)
  }
 }
}
export function ridge(s,t,y,drift=0,colour=0x663244,a=1){
 const scale=1.38
 const blur=s.blur
 s.blur=1.46
 for(let i=-1;i<=1;i++)s.put('hills',900+1218*i+drift,y,scale*(i?-1:1),0,a,scale,colour)
 s.blur=blur
}
export function boughs(s,t,x,y,k=1,breeze=1,colour=0xf6bd82,a=1){
 const angle=breeze*(2+3.36*sin(1.502*t+y*.1852))
 s.push(x,y,k,angle,Math.abs(k))
 s.put('wood',0,0,1,0,a,1,colour)
 s.put('tendril',166,-125,.716,1.614*angle,a,.839,colour)
 s.put('tendril',329,-57,.772,2.77*angle-7,a,.708,colour)
 s.pop()
}
export function lit(s,t,x,y,k){
 s.push(x,y,k,0,Math.abs(k))
 s.put('lamp')
 wick(s,t,-90,-46,1)
 s.pop()
}
export function raindrops(s,t,wet,side=1,even=0){
 if(wet<.001)return
 let i=0
 const prev=s.alpha
 s.alpha*=wet
 for(const [u,v,h,p,b] of dust){
  if((i++)%2!==even)continue
  const f=(2000+(v+.6)+(t*1.6+p*.096)*(.8+b*.229))%1
  const x=900+u*s.width+side*(.4-f)*332
  const y=1164*f-72
  const land=794+h*172
  const drop=clamp((y-land+53)/92)
  if(y<land)s.oval(x,y,h*1.96,h*23,0xfffced,.21+b*.27,side*16.133)
  else if(drop<1)s.oval(x,land,31*drop,6.476*drop,0xfff9d5,.88*bell(drop),0,3,.43)
 }
 s.alpha=prev
}
export function skyFloor(s,y,c=0x4a172c){
 s.box(s.edge-20,y,s.width+40,1214-y,c,.996)
 s.oval(900,y,1.19*s.width,58,c,.998)
 s.oval(900,y+16,1.19*s.width,71,0xffdc88,.652,0,3,.081)
}
export function circle(s,x,y,radius,ring,width,col,a=1){
 s.oval(x,y,radius,radius*ring,col,a,0,3,width/radius*3.55)
}
export function flash(t,at,len=.24){
 return ramp(at-len,at,t)*ramp(at+len*1.3,at,t)
}
export function drawCurve(s,a,b,c,d,howFar,width,colour,alpha=1,steps=144){
 const start=Math.max(0,howFar-.75)
 for(let i=1;i<=steps;i++){
  const f=i/steps,u=mix(start,howFar,f),z=1-u
  const x=z**3*a[0]+3*u*z*z*b[0]+3*u*u*z*c[0]+u**3*d[0]
  const y=z**3*a[1]+3*u*z*z*b[1]+3*u*u*z*c[1]+u**3*d[1]
  const r=(.27+f*.73)*width
  s.oval(x,y,r,r,colour,alpha*f)
 }
}
export function bend(a,b,c,d,u){
 const z=1-u
 return [0,1].map(i=>z**3*a[i]+3*u*z*z*b[i]+3*u*u*z*c[i]+u**3*d[i])
}
