import {V,TAU,sin,cos,max,pow,noise,rand,clamp,mix,ramp,scaled} from '../math.js'

// The traveller follows the last intact section of the crown. A slanted
// fracture continues underneath, where damp wood shreds into fibres.
// Some older breaks have almost closed as cambium rolls over the wound.
// Keep the two UV charts separate, one round the rim, one through the pith.
const newGrowth=new Set([1,3,7,8,16,19,21,24,27,29,30,31,33])
export function breakEnd(f,shell,axis,mid,rad,id,begin){
 const phase=id*11.93+(begin?1.17:3.37)
 const n=18,span=n*3,first=f.count
 const point=k=>V().fromArray(f.p,(shell+k%n)*3)
 const along=axis.clone().multiplyScalar(begin?-1:1)
 const side=V().subVectors(point(0),mid).normalize()
 const cross=V().crossVectors(along,side).normalize()
 const turns=f.uv[(shell+n)*2]-f.uv[shell*2],alongV=f.uv[shell*2+1]
 const r=rand(110849+id*173+(begin?49:12))
 const closed=begin?id>15&&id%3!==2:newGrowth.has(id)
 const collar=closed?r(.301,.561):r(.073,.219)
 const shear=r(.146,.356),angle=r(0,TAU),beard=r(.061,.209)
 const hole=closed?r(.128,.258):r(.022,.114)
 const tilt=r(-.11,.11),off=r(.012,.139),endU=r(-.116,.13),endV=r(-.121,.164)
 const crust=r(.074,.141),rot=r(.012,.053)
 const ring=[
  [1,0],[.998,.285],[.981,.521],[.954,.677],[.931,.747],
  [.896,.82],[.853,.784],[.816,.739],[.772,.716],[.68,.707],
  [.514,.72],[.339,.753],[.219,.741],[.121,.763],[0,.77]
 ]
 f.grid(span,ring.length-1,(u,v,i,j)=>{
  const t=u*TAU
  const p=point(Math.floor(i/3)).lerp(point(Math.floor(i/3)+1),i%3/3).sub(mid)
  const [radius,d]=ring[j]
  const tooth=sin(14*t+phase)*.34+sin(25*t+phase)*.42+sin(7*t+phase*2.7)*.238
  const weather=.581*sin(t*3+phase)+.417*sin(t*5-phase)+.229*cos(t*9+phase)
  const cap=clamp(p.y/rad),guard=1-ramp(.347,.89,cap)
  const lip=ramp(0,3,j)*ramp(10,6,j)
  const fold=ramp(1,7,j)*radius
  const split=ramp(2,5,j)*ramp(10,6,j)
  const lipWidth=collar*(.823+.27*sin(t+phase)+.121*weather)
  const out=radius*(1+lip*(.044*weather+.014*tooth)*(.39+.61*guard))-fold*lipWidth
  const fall=tilt*weather+rot*tooth
  const tongue=pow(max(0.,sin(5*t-angle)+.3*weather),4)*.64
  const edge=lip*crust*(weather+.8*tooth)+split*beard*(tongue+.142*tooth)
  const stress=ramp(.31,.82,d)*ramp(.68,.87,radius)
  const rough=stress*fall+edge
  const tear=hole*(1.-ramp(.056,.816,out))
  const scar=(1.-radius)*off
  p.multiplyScalar(out).addScaledVector(side,scar*sin(phase)).addScaledVector(cross,scar*cos(phase))
  const face=[p.dot(side)+endU,p.dot(cross)+endV]
  const h=face[0]/rad,w=face[1]/rad
  const incline=shear*(h*sin(angle)+w*cos(angle))
  const crack=.09*(noise(h*13.8+phase,w*3.1)+noise(h*4.2,w*4.3+phase)-1.)
  const sheer=incline*(1.-ramp(.38,.812,p.y/rad))+crack
  const end=d+rough*(.057+.767*guard)-tear+ramp(.272,.78,d)*sheer
  const cut=p.add(mid).addScaledVector(along,rad*end)
  const fibre=(.86+.4*crack+lip*(.131*tooth+.072*weather)-.237*split+edge*.52)
  const tint=(.823+.16*lip*sin(t+phase))*(1.-tear*1.63)
  const c=scaled(0xe4c39f,mix(tint*fibre,(.644-hole),ramp(.244,0.,radius)))
  const uv=[f.uv[shell*2]+u*turns,alongV+(begin?-1:1)*rad*end/(1.83+rad*.34)]
  const strength=ramp(8.82,4.1,j+.57*weather+.56*tooth)
  return {p:cut,c,uv,a:[face[0],face[1],-1-strength,max(.001,radius)]}
 },begin,true)
 return first
}
