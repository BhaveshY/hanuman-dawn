import * as T from 'three'
import {V,PI,TAU,sin,cos,ramp,mix,tint,scaled} from '../math.js'
import {Form} from '../form.js'
import {casts,CAST} from '../film/light.js'

// The two folded lengths pass under the legs, tuck back into the waist
// and are gathered under the front knot. Fit in local rest coordinates.
export function wrapDhoti(id,root,bones,rig,light,variant){
 const f=new Form(),small=id==='troop'
 const idx=name=>bones.findIndex(q=>q.name===name)
 const indices=[],weights=[]
 const waist=idx('hips'),spine=idx('spine')
 const add=(a,b,c,x,y)=>{indices.push(a,b,c,0);weights.push(x,y,1-x-y,0)}
 const strong=id==='kesari'
 const hues=strong?[0xbb4930,0x651529]:small?[[0x469382,0x18456a],[0x87549e,0x553683],[0xcd4842,0xbf7316]][variant]:[0xf19333,0xb32e13]
 for(const sign of [-1,1]){
  const side=sign===1?'L':'R',leg=idx('thigh'+side),half=idx('hipHalf'+side)
  f.grid(small?42:56,small?17:23,(u,v)=>{
   const a=TAU*(u-.25)
   const x=sin(a),z=cos(a),outside=.5+x*.5
   const rear=ramp(.15,-.65,z),front=ramp(-.2,.89,z)
   const low=.548-.062*outside-.018*rear+.017*front+.061*ramp(.28,-1,x)+(strong?-.074:0)
   const height=mix(low,.802,v)
   const phase=PI*3.9*v+1.6*x+.39*sin(a*2.)
   const pleat=.55*cos(phase)+.29*sin(phase*2.17)+.105*cos(a*9+v*.93)
   const event=ramp(.36,.8,v)
   const radiusX=mix(.112,.103,event)+.007*sin(PI*v)
   const radiusZ=.137+.021*event+.008*rear+.009*sin(PI*v)
   const furrow=.012*pleat*(.56+.44*outside)*(.51+.49*sin(PI*v))
   const shift=.009*sin(a+1.9*v)*sin(PI*v)
   const p=V(sign*(.101-.018*event+x*(radiusX+furrow)),height+shift-.0115*cos(phase)*sin(PI*v),.038+z*(radiusZ+furrow))
   p.y+=front*(.5-outside)*.053*bell(v)
   p.x+=sign*.008*front*bell(v)*sin(phase)
   p.z+=rear*.008*event
   const fit=ramp(.576,.808,height),blend=.72*bell(fit)
   add(leg,half>=0?half:waist,waist,(1-fit)*(1-blend),blend)
   const tone=tint(hues[0],hues[1],.18+.16*rear)
   return {p,c:scaled(tone,.94+.15*pleat+shift*1.67),uv:[u*1.5,v],a:[0,0,0,0]}
  },sign<0,true)
 }
 for(let layer=0;layer<3;layer++){
  const sash=layer!==0
  f.grid(small?36:78,small?8:15,(u,v)=>{
   const angle=(u-.5)*TAU
   const x=sin(angle),z=cos(angle)
   const face=ramp(-.1,.69,z),nape=ramp(.43,-.78,z)
   const end=layer===1?-1:1
   const low=sash?.735+layer*.024+.015*cos(angle+layer)+.021*x*end:.608+.112*face-.013*nape+.029*cos(angle*2.)
   const crest=sash?.881-.017*cos(angle+layer)+.013*sin(angle):.832+.06*face
   const y=mix(low,crest,v)
   const ripple=sin(3*PI*v+angle*.73+layer*.66+face*.38)
   const gather=sin(v*TAU+2*x-end)
   const pleats=.009*ripple-.0031*cos(5.35*TAU*v+end*x)+.004*face*cos(angle*11)
   const fold=.021*bell(v)*face*(.76+.49*x)
   const w=sash?.184+.013*(1-v)+.003*layer:.204+.015*(1-v)
   const d=sash?.162+.003*layer-.011*v:.173+.017*(1-v)
   const p=V(x*(w+pleats),y+.009*gather*bell(v),.035+z*(d+pleats+fold))
   if(layer===1)p.y+=.047*face*x
   if(layer===2)p.y+=.039*face*(-x)
   if(!sash){
    const amt=ramp(.774,.624,y)
    const bone=idx('thigh'+(p.x>=0?'L':'R'))
    const half=idx('hipHalf'+(p.x>=0?'L':'R'))
    add(bone,half>=0?half:waist,waist,.19*amt,.33*amt)
   }else add(waist,spine,spine,1.-.19*v,.19*v)
   const tone=sash?tint(hues[1],hues[0],.06+layer*.073):tint(hues[0],hues[1],.18+v*.21)
   return {p,c:scaled(tone,.86+.18*ripple+.083*v),uv:[u*2,v],a:[sash?1:.4,layer,0,0]}
  },false,true)
 }
 const geo=f.geometry()
 if(strong){geo.scale(1.386,1.235,1.331);geo.translate(0,-.004,.003)}
 geo.setAttribute('skinWeight',new T.Float32BufferAttribute(weights,4))
 geo.setAttribute('skinIndex',new T.Uint16BufferAttribute(indices,4))
 const mat=light.mat('Saffron folds',{double:true,surface:`
  float weft=smoothstep(.72,.94,sin(uv.y*41.+vA.y+uv.x*6.28));
  float sewn=1.-smoothstep(.006,.018,abs(uv.y-.031));
  float seam=1.-smoothstep(.003,.011,abs(uv.y-.083));
  float fine=1.-smoothstep(.003,.009,abs(uv.y-.859));
  float bead=abs(fract(uv.x*24.)-.5)+3.6*abs(uv.y-.136);
  float brocade=(1.-smoothstep(.021,.071,abs(bead-.177)))*.74;
  float gilding=min(1.,sewn+.75*seam+.67*brocade+fine*vA.x);
  float foldShade=.91+.071*sin(14.55*uv.y+uv.x*3.4);
  float thread=noise2(uv*vec2(367.,193.));
  base=fabric(base,uv)*foldShade*(.94+.096*thread);
  base=mix(base,vec3(.99,.52,.11)*(.78+thread*.42),.68*gilding);
  metal=.49*gilding;gloss=.072+.21*gilding;shine=52.;
  velvet=.37;translucency=.18;actor=1.;castBias=.26;
 `})
 const m=casts(new T.SkinnedMesh(geo,mat),CAST)
 m.name=id+' folded dhoti';m.frustumCulled=false
 root.add(m);m.normalizeSkinWeights();m.bind(rig,new T.Matrix4())
}
function bell(t){return sin(PI*t)}
