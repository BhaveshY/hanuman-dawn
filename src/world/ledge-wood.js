import {V,TAU,UP,forward,clamp,sin,cos,min,ramp,floor,mix,rand,noise,scaled} from '../math.js'
import {Outcrop} from '../play/outcrop.js'
import {offset} from '../play/land.js'
import {tuft} from './leaf.js'

// Sample the actual triangles on the cap. The trees follow the broken
// shelf. Keep stone visible between clumps, especially on steep cuts.
function ledgeWood(set,rows,p,rx,rz,r){
 const branches=set.form('bark',p,136,false,62)
 const ridge=set.form('canopy',p,158,false,62)
 const palette=[0x658553,0x557851,0x84965e,0x3c755d,0x628161,0x709a67]
 const n=rows[0].length,scale=clamp((rx+rz)*.057,.51,1.14)
 const drift=r(0,TAU)
 function thicket(centre,radius,style,c,n,upright,tilt){
  for(let i=0;i<n;i++){
   const k=i*2.4001+tilt
   const spread=forward(k)
   const start=centre.clone().addScaledVector(spread,.32*radius)
   start.y+=radius*(r(-.31,.2)+.18*sin(k*3.47))
   const axis=spread.clone()
   axis.y=r(.1,.89)+upright
   const tangent=V(-cos(k),0,sin(k)).applyAxisAngle(axis.clone().normalize(),r(-1.11,1.11))
   const wide=radius*r(1.11,2.41)
   tuft(ridge,start,axis,tangent,wide,wide*r(.68,1.163),c,style*4+r.int(0,3),r(.51,.91),.81,r(.071,.23)*wide,false)
  }
 }
 for(let i=0;i<n;i++){
  const crest=rows[0][i],val=sin(2.87*i+drift)
  const amount=noise(crest.x*.118,crest.z*.113)
  if(amount<.22||val<-.36&&amount<.43)continue
  const centre=r.pick([crest,crest,rows[1][i],rows[2][i]])
  const size=scale*(r(.473,1.26)+1.2*amount)
  const c=r.pick(palette),form=r.int(0,2)
  thicket(centre,size,form,c,6,r(-.23,.27),val)
  if(r()<.37){
   const h=r(1.34,4.14)*scale
   const top=centre.clone().add(V(r(-.78,.78)*size,h,r(-.78,.78)*size))
   const root=centre.clone().addScaledVector(UP,-.29)
   const mid=root.clone().lerp(top,.69)
   mid.x+=.34*val
   branches.sweep([root,mid,top],v=>mix(.158,.033,v)*scale,0x907461,{sides:4,rows:4})
   thicket(top,.91*size,form,c,8,r(.06,.68),i*.729)
  }
  if(r()<.48){
   const edge=rows[3][i]
   const centre=edge.clone().add(V((edge.x-p.x)*.036,0,(edge.z-p.z)*.036))
   thicket(centre,size*.68,form,r.pick(palette),4,-.54,val)
  }
 }
}
export function cliff(set,f,p,rx,rz,height,seed,tone){
 const r=rand(seed)
 const cols=r.int(10,16),phase=r(0,TAU),lean=r(-.19,.16),other=r(-.21,.2)
 const e=Array.from({length:cols},()=>r(.83,1.25)),cycles=r.int(3,8)
 const m=Array.from({length:cycles},()=>r(.95,1.13))
 const rows=cycles*3+4,edge=[[],[],[],[]]
 const first=f.f.length
 const divide=1+(rx+rz>13?1:0),sides=cols*divide
 f.grid(sides,rows,(u,v,i,j)=>{
  const index=min(cycles-1,floor(j/3))
  const k=j===rows?0:j===rows-1?.34:j===rows-2?.78:j===rows-3?.93:1
  const t=u*TAU+phase,step=(j%3===0?-.029:j%3===1?.027:0)
  const lip=sin(t*7.-v*1.76+phase)
  const cap=ramp(.43,.88,v)
  const roll=sin(3*t-phase)+.66*cos(t*5+phase)+.47*sin(8*t+phase)
  const tooth=sin(9*t+2.*phase-.91*v)+.51*sin(13*t+1.23*v+.37*phase)
  const base=mix(e[floor(i/divide)%cols],e[(floor(i/divide)+1)%cols],i%divide/divide)
  const rad=(base+.059*sin(t*2+v*1.57)+step+.056*tooth+.072*cap*roll)*k*m[index]
  const y=min(1,(floor(j/3)+[0,.13,.79][j%3])/cycles)
  const yTop=j>rows-4?.14*(j-rows+4):0
  const hump=cap*min(rx,rz)*(.179*roll+.107*tooth+.051*lip+.18)
  const h=(y-1)*height+(.15*sin(t*3+v*2)+.052*sin(t*7))*min(rx,rz)*k+sin(v*4+t)*.46*k+yTop+hump*k
  const toneScale=(j%3===0?.81:1.04)*(.8+.34*cos(t*5+phase))
  const pos=offset(p,rx*(sin(t)*rad+lean*(1-y)),h,rz*(cos(t)*rad+other*(1-y)))
  if(j<rows&&j>rows-5&&i<sides)edge[rows-1-j].push(pos)
  return {p:pos,c:scaled(tone,toneScale*(.847+.13*tooth+.14*cap*roll)),a:[0,0,j%3===0?.36:0,1]}
 },false,true)
 new Outcrop(set.land,f,first,{cliff:true})
 ledgeWood(set,edge,p,rx,rz,rand(seed+3420))
}
