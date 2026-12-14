// A taut cotton sheet split down its warp. Coincident vertices stay sewn
// until the child reaches them. The torn edge rolls inside the grip and
// is pleated by the displacement of the cloth flowing away from that grip.
import {V,PI,rand,sin,cos,min,max,ramp,mix,clamp,abs} from '../math.js'
import {radius} from './fold.js'
import {handMark} from './seam.js'

const across=53,faceRows=154,apron=26,down=faceRows+2*apron,turns=9
const stride=(across+1)*(down+1)
export function makeCloth(){
 const count=stride*2
 const uv=new Float32Array(count*2),points=new Float32Array(count*3)
 const edge=new Float32Array(count),held=new Float32Array(count)
 const index=new Uint16Array(2*across*down*6)
 let k=0
 for(let p=0;p<2;p++){
  for(let i=0;i<down;i++)for(let j=0;j<across;j++){
   const a=p*stride+i*(across+1)+j,b=a+1,c=a+across+1,d=c+1
   const left=p?b:c,right=p?c:b
   index[k++]=a;index[k++]=left;index[k++]=right
   index[k++]=right;index[k++]=left;index[k++]=d
  }
 }
 const sides=[-1,1].map(s=>({s,at:V(),grip:V(),ideal:V(),out:V(s,0,0),up:V(0,1,0),front:V(0,0,1),lock:0,curl:0,through:0}))
 return {uv,points,index,edge,held,sides}
}
function span(j){
 if(j<=turns)return .017*j/turns
 return .017+.983*((j-turns)/(across-turns))**1.421
}
// The cloth continues past the lens on every side. Only the torn
// selvages can ever be seen. Preserve the density of the mesh beside
// the thumbs, using the outermost courses to cover the camera move.
const backing=d=>4.8*max(0,(d-.752)/.248)**2
export function tension(sheet,width,height){
 const r=rand(295),outer=rand(7881)
 const {uv,points,edge}=sheet
 sheet.width=width;sheet.height=height
 const columns=sheet.columns=Array.from({length:across+1},(_,j)=>{
  const d=span(j)
  const a=j<turns?mix(-1.12,-6.283,j/(turns-1)):-2*PI
  return {d,x:d*width*.5,margin:backing(d),ca:cos(a),sa:sin(a)}
 })
 const rows=sheet.rows=[]
 for(let i=0;i<=down;i++){
  const h=2*(i-apron)/faceRows-1
  const extra=max(0,apron-i,i-apron-faceRows)
  const pad=extra*(.023+.00138*extra+.000125*extra*extra)
  const y=extra?Math.sign(h)*(height*.5+pad):height*.5*h*(.351+.649*abs(h)**.619)
  const fleck=extra?outer:r
  const remote=ramp(.246,.93,abs(y))
  const rag=fleck(-.0038,.0038)*(1+remote*3.86)
  const seam=(.012*sin(y*13)+.0054*sin(y*37.12)+.0045*sin(y*91)+rag+remote*(.032*sin(y*7)+.012*sin(31*y)))*ramp(.017,.197,abs(y))
  rows.push({y,rag,seam,jag:fleck(-1,1)})
  for(let p=0;p<2;p++)for(let j=0;j<=across;j++){
   const k=p*stride+i*(across+1)+j
   const {d,x}=columns[j]
   const v=(2*p-1)*(x+columns[j].margin)+seam*(1-d)
   uv[2*k]=.5+v/width;uv[2*k+1]=.5+y/height
   points[k*3]=v;points[k*3+1]=y;points[k*3+2]=0
   edge[k]=1
  }
 }
 sheet.original=points.slice()
}
function solveHalf(sheet,hand,t,reduced,p){
 const {points,edge,width,height,columns,rows}=sheet
 const {s,curl,through,at,out,up,front}=hand
 const sign=s===1?-1:1
 const v=t+(s===1?-.036:.027)
 const start=ramp(-1.841,-1.618,v)
 const take=ramp(-1.587,-1.181,v)
 const ease=ramp(-1.276,-.718,v)
 const pull=ramp(-.814,-.261,v)
 const heave=ramp(-.264,.189,v)
 const loose=ramp(.288,.577,v)
 const throwOut=ramp(.248,1.143+sign*.122,v)
 const slip=ramp(.324,.572,v)
 const wave=sin(v*9+s)*.016
 // The fingers slide up the seam as they enter it. Only the gathered
 // cloth stays fixed on a particular course of the weave.
 const grasp=mix(at.y,handMark(s),ramp(-1.518,-1.295,v))
 // His left palm is still moving out when the tension releases. Let
 // the gathered edge follow through before it starts to fall.
 const reach=s===1?.067*ramp(.301,.402,v)*ramp(.624,.45,v):0
 const gap=mix(at.x+.021*ramp(-1.546,-1.732,v),.378,slip)*start+reach
 const unfurl=.0056*ramp(.217,.25,v)*ramp(.331,.281,v)
 const push=mix(v< -1.416?max(-.008,at.z):at.z,.309,slip)
 const offset=mix(at.y-grasp,-.06-.039*sign,slip)
 const part=ramp(-1.873,-1.62,t)*.092+.038*ramp(-1.574,-1.319,t)+.117*ramp(-1.387,-.826,t)+
   .221*ramp(-.818,-.364,t)+(1.46+.47*height)*ramp(-.36,.391,t)+4.37*ramp(-.207,.229,t)
 const foldWidth=.094+take*.038+pull*.091+heave*.091
 const gather=(.22*through+.28*take+.268*ease+.25*pull+.286*heave)*(1-.384*loose)
 const flight=max(0,t-.454+s*.043)
 const brim=width*.5
 for(let i=0;i<=down;i++){
  const {y,rag,seam,jag}=rows[i]
  const r=y-grasp
  const a=abs(r)
  const h=max(0,abs(y+.014)-.063)
  const caught=ramp(.099,.047,a)
  const curve=clamp(h/max(.001,part))
  const tear=ramp(.009,.047,part-h)
  const near=tear*(1-curve**1.518*(1.-caught*through))
  const repeat=.69+.31*sin(y*12+s*1.741+v*2.39)
  const bunch=ramp(foldWidth,.036,a)
  const travel=flight*(.852+.084*sign+y*.227)
  const fly=brim*(.126+.036*y+.021*repeat)*throwOut
  const go=max(0.,gap*near+fly)
  const sink=flight*flight*(.646+.194*s)
  // The rip propagates away from the hands, opening the courtyard
  // under the feet. Once the fingers release, sweep the remaining
  // picture beyond the lens while the boy is still coming through.
  const split=ramp(-.195,.352,v)*ramp(.156,.761,a)*tear
  const peel=split*(.314+.107*repeat+.056*sign)*(.547+.399*ramp(-.172,-.664,y)+.436*ramp(-.813,-1.842,y))
  const clear=ramp(.31+.037*sign,.695+.022*sign,v)
  const parting=peel+(3.87+.318*brim)*clear
  const warp=offset*(.94+.06*caught)*near
  const lift=push*near*(.506+.494*bunch)
  const pin=tear*max(caught*through,.544*bunch)*ramp(.408,.274,v)
  const flap=loose*(.12*sin(12*y+5.33*t+s)+.27*repeat+wave)
  for(let j=0;j<=across;j++){
   const k=p*stride+i*(across+1)+j
   const {x,d,sa,ca}=columns[j]
   const along=clamp(x/.082)
   const hard=pin*(1-ramp(.085,.218,x))
   const easeX=(1-d)*(1-d*.76)
   const flat=x*(1.-.346*loose)
   const rollX=j<turns?ca*radius:radius+x-columns[turns].x
   const rollZ=j<turns?sa*radius:0
   const run=mix(flat,rollX,hard*max(curl,.467))
   // The tear releases tension at the hand first. The fold travels
   // across each whole panel, carrying the far edge away with it.
   // Keeping that edge fixed used to turn the print inside out.
   const pullAway=max(0,v-.304-.089*d+.047*y+.016*sign)
   const slide=4.64*pullAway**1.337*(.96+.131*repeat)
   const displacement=go*mix(easeX,1,hard)+(parting+slide)*(1-hard)
   const dist=a+.044+x
   const bend=sin((r+.005*jag)*11.46/Math.sqrt(.11+.649*x)+.242*s)+.362*sin(56.3*r-1.742*x)+
    .398*sin((a+1.06*x)*22+3.46*s+1.61*v)
   const strength=gather*easeX*ramp(1.47*height,0,dist)*(1-hard)
   const ridge=sin(9.1*r/(.093+x*.67)+s+1.6*v)
   const ripple=(.051+.122*ramp(.043,1.51,x))*strength*bend*(1-.934*pin*(1-along))+.014*ridge*easeX*ramp(.16,.034,a)*take*(1.-hard)*ramp(.816,.043,x)
   const squeeze=clamp(.341*near*easeX)
   const relief=(s*.004*sin(v*23+r*11)+rag)*strength*(1-along)*heave
   // Keep the entire selvage coincident beyond both crack tips.
   const continuity=max(tear,min(1,d*3.647))
   const tucked=s*(run+displacement-.014*strength*along)
   points[k*3]=tucked+s*columns[j].margin+seam*(1-d)*(1-hard)+relief*continuity
   points[k*3+1]=y+warp*mix(easeX,1,hard)-sink+
    (1.-hard)*(-r*squeeze*.26*ramp(.516,.012,a)+loose*.079*sin(d*14+s*7+t*6.3))*continuity
   points[k*3+2]=mix(lift*easeX,push,hard)+hard*rollZ*curl+
    (ripple+flap*easeX+travel*.106+loose*(.134+.208*d)*sin(9.46*d+1.673*y+3.717*v+s))*continuity*(reduced?.771:1)
   // In the grip the sheet is a rolled hem. Its tangent follows the
   // row of knuckles while the cloth leaves between fingertips and thumb.
   const bind=hand.lock*tear*ramp(.122,.046,a)*ramp(.155,.076,x)
   sheet.held[k]=bind
   if(bind>0){
    const t=3*k
    const z=rollZ*curl+unfurl
    const along=run+.014*ramp(-1.488,-1.675,v)+.118*ramp(.243,.393,v)
    points[t]=mix(points[t],s*at.x+out.x*along+up.x*r+front.x*z,bind)
    points[t+1]=mix(points[t+1],at.y+out.y*along+up.y*r+front.y*z,bind)
    points[t+2]=mix(points[t+2],push+out.z*along+up.z*r+front.z*z,bind)
   }
   edge[k]=1.-tear*(1-ramp(.0005,.033,x))
  }
 }
}
export function bendCloth(sheet,time,reduced=false){
 if(time< -1.923){sheet.points.set(sheet.original);sheet.edge.fill(1);return}
 solveHalf(sheet,sheet.sides[0],time,reduced,0)
 solveHalf(sheet,sheet.sides[1],time,reduced,1)
}
