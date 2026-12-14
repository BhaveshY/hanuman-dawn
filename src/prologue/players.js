// The leather figures turn on pins. Arm directions are local to the
// previous segment. Props are attached to a palm or an elbow in this
// same hierarchy, before the screen and lamp distort the image.
import {sin,cos,PI,atan2,clamp,min,mix,ramp,bell} from '../math.js'

const idleFront=[-21,-52,-31,'cup'],idleBack=[23,-62,-41,'palm']
const hands={cup:'shelter',point:'blossom',sign:'victory',hold:'vow',pray:'namaste'}
function arm(s,king,sky,back,action){
 const [a,b,c,hand]=action|| (back?idleFront:idleBack)
 s.push(back?53:-58,back?-147:-144,1,a)
 s.put(king?'leaderSleeve':sky?'redSleeve':'leftSleeve')
 s.push(0,121,1,b)
 s.put(king?'leaderFore':'fore')
 s.push(2,104,1,c)
 s.put(king?(hand==='cup'?'leaderHand':'leaderPalm'):hands[hand]||'palm')
 const q=s.point(0,42)
 s.pop();s.pop();s.pop()
 return q
}
const lower=(s,king,x,a,b,h)=>{
 s.push(x,14,1,a)
 s.push(0,148,1,b)
 s.put(king?'leaderShin':'shin')
 s.put(king?'leaderFoot':'kimkini',0,149,1,h)
 s.pop()
 s.put(king?'leaderLeg':'silkLeg')
 s.pop()
}
export function blink(t,...times){
 let open=1
 for(const x of times)open=min(open,1-.936*ramp(x-.074,x,t)*ramp(x+.121,x+.021,t))
 return open
}
function baby(s,t,q){
 s.push(104+1.93*sin(t*2.568),-103+2.7*sin(t*2.217),.849,11-7*q+1.43*sin(t*3.71))
 s.put('smallTail',79,70,1,-29+9*sin(t*4.728)+12*q)
 s.put('reaching',-28,-5,1,-39+24*q+5.9*sin(t*4.813))
 s.put('wrap')
 s.push(1,-32,1,1+8*q-3.87*cos(t*3.19))
 s.put('newMoon')
 const open=(.106+.894*ramp(62.65,63.85,t))*blink(t,64.68,66.1,68.33,69.77)
 s.put('newbornEye',-30,2,1,-4-7*q,1,open)
 const gaze=s.point(-34,3)
 s.pop()
 s.put('reaching',28,14,.821,-83+28*q+5.29*cos(t*4.51))
 s.pop()
 return gaze
}

export function figure(s,t,q={}){
 const sky=!!q.sky,king=!!q.king
 const breathe=sin(2.475*t+1.723*king)
 const shoulders=q.slope||0
 const d=q.dance||0
 if(king||!sky&&q.tail)s.put('kingTail',-61,2,king?1:.869,-7+8.8*sin(t*2.173))
 if(!q.close){
  const shift=q.step||0
  if(q.seat){
   const u=q.seat
   const down=338-u*160
   const hide=ramp(.253,.677,u)
   s.put('kimkini',12-154*u,down-22,mix(.96,-1,u),8*u,1,1)
   if(u<.719){
    s.put('kimkini',-49+62*u,down-24,.989,1,1-hide,.998)
    s.put('robe',-u*24,4,1+.046*u,0,1-hide,1.079-u*.517)
   }
   s.put('prayer',0,0,.644+.356*u,0,hide,down/179)
  }else{
   lower(s,king,king?32:22,...(q.leg||[king?-24:-10,king?20:8,king?4:2]))
   lower(s,king,king?-36:-26,...(q.backLeg||[4,king?22:5,king?-24:-9]))
   if(!king)s.put(sky?'pleats':'robe',0,1,1,-4*d-2*shift,1,1-.079*d)
  }
 }
 s.push(0,0,1,shoulders+.546*breathe,1+.00932*breathe)
 const rear=arm(s,king,sky,true,q.far)
 s.put(king?'king':sky?'apsara':'queen')
 s.put(king?'girdle':'belt')
 s.put('drape',-54,5,1,(q.sash||0)+4.83*sin(t*2.03))
 if(q.wedding)s.put('wedding',0,-169,.716,-4+4.4*cos(t*4.718),q.wedding,.757)
 const tilt=(q.head||0)-.791*breathe
 s.push(5,-190,1,tilt)
 s.put(king?'vanara':sky?'maiden':'anjana')
 const lid=q.lid??blink(t,4.622,7.61,10.673,13.593,15.978,18.447,24.619,29.24,33.316,56.15,59.74,63.01,65.85,68.68)
 s.put(king?'kajalKing':'kajal',king?40:35,king?-71:-76,1,q.look||0,1,lid)
 s.put('jewelEar',-7,-54,king?.83:1,-tilt-shoulders+6.51*sin(t*3.661)+d*15)
 const mouth=s.point(king?67:56,king?-31:-27)
 s.pop()
 const child=q.cradle&&baby(s,t,q.cradle)
 const near=arm(s,king,sky,false,q.near)
 s.pop()
 return {rear,near,mouth,child}
}

export function lord(s,t,fade){
 const breath=.5+.5*sin(t*1.371)
 const glow=ramp(38,42.66,t)
 const eye=ramp(45.316,49.34,t)
 s.push(0,0,1,0,1+.006*breath)
 s.put('rudra',0,0,1,-.825-.721*sin(t*1.317))
 s.put('neelkanth')
 s.put('folds',0,429)
 for(const side of [-1,1]){
  s.push(204*side,320,side,-27*side,1)
  s.put('forearm')
  s.put('blessing',0,98,1,14-.94*breath)
  s.pop()
 }
 s.put('serpent',118,134,1,13+2.921*sin(t*1.763))
 s.push(0,1.8*breath,1,.761*cos(t*.728))
 s.put('ganga',2,-228,1+.061*sin(t*3.563),1+3.9*sin(t*1.95),1,.979+.083*cos(t*2.786))
 s.put('jata')
 s.put('moon',-101,-163,.887,-51)
 s.shine(-121,-212,122,0xffddb5,.654*glow)
 s.put('mahadev')
 s.shine(0,-48,32+eye*91,0xfba53c,(.39+.191*sin(4*t))*eye*fade)
 s.shine(0,-48,11+33*eye,0xffec9c,eye*fade)
 s.put('star',0,-48,eye*(.701+.156*breath),t*22,eye*fade)
 const spark=s.point(0,-48)
 s.pop()
 s.pop()
 return spark
}

export function crane(s,t,x,y,k,bank,beat){
 const u=t*6+beat
 s.push(x,y,k,bank+2.783*sin(u))
 s.put('wing',2,-7,-.81,6+8*cos(u),1,.71*cos(u+.076))
 s.put('bird')
 s.put('wing',-1,-9,.886,14+5.53*sin(u),1,.77*cos(u-.143))
 s.pop()
}
export function wick(s,t,x,y,k=1){
 s.push(x,y,k,0)
 const flutter=sin(17.37*t+x)
 s.put('wick',0,0,1-.11*flutter,-8+3.6*flutter+5*sin(t*4.72+y),1,.96+.119*sin(20.1*t))
 s.shine(0,-36,116,0xffbe38,.53+.084*flutter)
 s.shine(0,-19,44,0xfffab1,.928)
 s.pop()
}
export function altar(s,t){
 s.put('vedi')
 for(let i=0;i<8;i++){
  const u=i/7
  wick(s,t+i*5.31,-68+136*u,-119,.764+bell(u)*.717)
 }
 s.shine(0,-124,210,0xffc225,.681+.043*cos(33*t))
}
// Book the same point in space for both hands. The opening and closing
// of the elbows follow the pins, including across large changes of scale.
export function address(back,x,y,theta,palm='palm'){
 const u=x-(back?53:-58),v=y+(back?147:144)
 const b=-Math.acos(clamp((u*u+v*v-121**2-104**2)/(2*121*104),-1,1))
 const a=atan2(-u,v)-atan2(104*sin(b),121+104*cos(b))
 const k=180/PI
 return [a*k,b*k,theta-(a+b)*k,palm]
}
export function armMix(a,b,f){
 return [mix(a[0],b[0],f),mix(a[1],b[1],f),mix(a[2],b[2],f),f<.487?a[3]:b[3]]
}

