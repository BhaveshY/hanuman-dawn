// The user's Blender character study, adapted to the game's material,
// shadow, expression, cloth and tail system. See source/hero for inputs.
import * as T from 'three'
import {ribbonVertex,coverage,followViewport} from '../film/strands.js'
import {pendants} from './suspension.js'
import {nape} from './nape.js'
import {fitTassel} from './tassel.js'
import {supply} from './hero-data.js'
import {group} from '../form.js'
import {vert,casts,CAST} from '../film/light.js'
import {clamp} from '../math.js'

export const expressiveVertex=vert.replace('#include <skinning_pars_vertex>',`
 #include <skinning_pars_vertex>
 #include <morphtarget_pars_vertex>`).replace('vec3 p=position,nn=normal;',`
 vec3 transformed=position;
 vec3 objectNormal=normal;
 #include <morphtarget_vertex>
 #include <morphnormal_vertex>
 vec3 p=transformed,nn=objectNormal;`)
const vertex=expressiveVertex.replace('vLocal=p;', 'vLocal=transformed; vA.z=accent.x*.42;')
const eyeVertex=vertex.replace('// MOTION',`
 mat3 axes=mat3(modelMatrix)*mat3(skin);
 vec3 ray=normalize(cameraPosition-vP);
 vLine=normalize(vec3(dot(ray,axes[0]),dot(ray,axes[1]),dot(ray,axes[2])));
`)
const hairVertex='uniform vec3 napeL,napeR;\n'+vertex.replace('// MOTION',`
 vec2 packedFlow=accent.zw*2.-1.;
 vec3 flow=vec3(packedFlow,1.-dot(abs(packedFlow),vec2(1.)));
 if(flow.z<0.)flow.xy=(1.-abs(flow.yx))*sign(flow.xy);
 vLine=normalize(mat3(modelMatrix)*mat3(skin)*flow);
 // One continuous falloff in bind space across every seam. Pull back
 // from the temple and ears, and leave the tied hair entirely fixed.
 float tips=(1.-smoothstep(1.231,1.501,position.y))*(1.-smoothstep(.006,.107,position.z));
 vec3 tug=mix(napeL,napeR,smoothstep(-.138,.138,position.x));
 mat3 headFrame=mat3(modelMatrix)*mat3(skin);
 vP+=headFrame*tug*tips/max(.0001,length(headFrame[1]));
`)
const wispVertex=ribbonVertex(hairVertex)
const lashVertex=ribbonVertex(vertex.replace('// MOTION','vLine=vN;'))
function lashes(){
 return new T.ShaderMaterial({
  name:'Studio Lash',uniforms:{filmHeight:{value:810}},
  vertexColors:true,side:T.DoubleSide,transparent:true,depthWrite:false,forceSinglePass:true,
  vertexShader:lashVertex,fragmentShader:`
   varying vec2 thread;
   varying vec3 vC;
   void main(){
    ${coverage}
    gl_FragColor=vec4(vC*.54,.921*coverage);
   }`})
}
const helper=`
uniform sampler2D dye;
uniform vec2 glance;
uniform vec4 parallax;
uniform vec3 browBind;
uniform vec4 wetCloth;
float sat1(float f){return clamp(f,0.,1.);}
`
const read={
 Face:`
 base*=texture2D(dye,uv).rgb;
 vec3 local=(vLocal-browBind)/.001067;
 vec2 L=vec2(abs(local.x),local.y);
 float soft=exp(-sq((L.x-38.)/32.)-sq((L.y+3.)/26.));
 float lip=vA.y;
 float muzzle=length(vec2((L.x-32.)/42.,(L.y+3.1)/33.2));
 float silken=(1.-smoothstep(.48,1.26,muzzle))*(1.-lip);
 float nose=exp(-sq(L.x/21.)-sq((L.y-25.)/12.));
 float line=exp(-sq(L.x/4.64))*smoothstep(-30.,-19.,L.y)*(1.-smoothstep(10.,17.,L.y));
 base*=1.-line*.217;
 base*=mix(vec3(1.),vec3(1.09,.935,.996),soft);
 float apple=exp(-sq((L.x-79.)/31.)-sq((L.y-17.)/24.));
 base*=mix(vec3(1.),vec3(1.03,.82,.862),apple);
 float peach=field(vec2(L.x*.29+L.y*.6,L.y*.46-L.x*.11)).b-.5;
 base*=1.+.135*soft*peach*nearDetail;
 float talc=smoothstep(.72,.855,base.r)*smoothstep(.48,.63,base.g);
 float tooth=(field(uv*vec2(643.,899.)).g-.5);
 base*=1.+(.069+.147*talc)*tooth*nearDetail;
 // Fine down flows away from the nose, with a wider warm edge over
 // the cheek. Keep it off the mouth and off the vermilion and ash.
 float fuzz=field(vec2(L.x*.231+L.y*.154,L.y*1.03-L.x*.493+peach)).b-.5;
 float nap=silken*(1.+(.226*fuzz+.09*peach)*nearDetail);
 base=mix(base,base*vec3(1.046,1.126,1.175)+vec3(.024,.022,.021),nap);
 base*=1.-.083*exp(-sq((muzzle-1.11)/.235))*smoothstep(8.,39.,L.x);
 base*=mix(vec3(1.),vec3(1.079,.87,.94),nose);
 skin=1.;gloss=mix(.042,.009,talc)+.008*lip+.046*nose;shine=37.+11.*lip;velvet=.081-.074*lip+.098*nap;
 base*=mix(vec3(1.),vec3(1.11,.98,.89),lip);`,
 Body:`
 float nail=step(.24,vA.y);
 float tooth=noise2(vLocal.xy*748.+vec2(vLocal.z*837.,-vLocal.z*412.))-.5;
 base*=1.+.037*tooth*nearDetail;
 skin=1.;gloss=.031+.051*nail;shine=31.+31.*nail;velvet=.063;`,
 Iris:`
 vec3 a=(vLocal-browBind)/.001067;
 vec2 shift=glance+(a.x>0.?parallax.xy:parallax.zw);
 vec2 q=vec2(a.x-sign(a.x)*64.91,a.y-81.98)-shift;
 vec2 at=vec2(.5+q.x/87.3,.5-q.y/94.4);
 base=texture2D(dye,clamp(at,.004,.996)).rgb;
 float top=smoothstep(.0,.346,vA.y);
 float clear=1.-smoothstep(.85,1.,vA.y);
 float corner=(1.-smoothstep(31.,44.,abs(a.x)));
 base*=mix(vec3(1.),vec3(.916,.707,.626),corner);
 base*=(.628+.372*top)*(.843+.157*clear)*(.836+.164*vA.w);
 // The skylight moves across the cornea as the eye tracks the target.
 // Its warm lower reflection rides the meniscus of the moving lower lid.
 vec2 pane=q+shift*.183-vLine.xy*5.73;
 vec2 hot=(pane-vec2(-7.12,8.94))/vec2(2.29,2.51);
 float highlight=exp(-dot(hot,hot));
 vec2 fill=(pane-vec2(10.27,-7.91))/1.24;
 float cat=exp(-dot(fill,fill));
 float wet=exp(-sq((vA.y-.967)/.023))*vA.w*(.2+.8*exp(-sq((q.x-6.)/18.)));
 float lid=.091+.909*smoothstep(.0,.157,vA.y);
 glow+=mix(vec3(1.,.945,.84),vec3(.7,.82,.95),night)*(1.47*highlight+cat*.309)*lid;
 glow+=vec3(.021,.036,.055)*exp(-sq((pane.y-12.)/7.8)-sq(pane.x/19.))*lid;
 glow+=wet*vec3(.107,.086,.073)*(.75+.25*top);
 gloss=.164;shine=104.;`,
 Details:`
 float lip=step(.41,vA.y)*(1.-step(.665,vA.y));
 float wet=step(.837,vA.y);
 skin=.14*lip;gloss=.014-.005*lip+.134*wet;shine=32.+62.*wet;
 base*=1.-.41*(1.-step(.276,vA.y));`,
 Hair:`
 vec3 tangent=normalize(vLine-N*dot(vLine,N)+.0001);
 float h=texture2D(dye,uv).r;
 float lock=uv.x+sin(uv.y*8.+uv.x*6.)*.006+.003*sin(uv.y*17.+uv.x*3.1);
 float strand=(field(vec2(lock*169.,uv.y*6.)).g-.5);
 float aa=1.-smoothstep(.008,.045,fwidth(uv.x));
 N=normalize(N+cross(tangent,N)*(.164*strand*aa+.069*(h-.61)));
 base*=(.673+.348*h+.149*strand*aa);
 gloss=.011;shine=57.;velvet=.056;`,
 Beads:`
 float cut=field(vLocal.xy*481.+vec2(vLocal.z*781.,-vLocal.z*302.)).b-.5;
 base*=.98+.134*cut;
 gloss=.049;shine=48.;`,
 Gold:`
 metal=1.-step(.25,vA.y)*.71;gloss=.226;shine=99.;`,
 Saffron:`
 vec3 dyeValue=texture2D(dye,uv).rgb;
 float strip=smoothstep(.275,.45,dyeValue.g);
 base*=dyeValue;
 base=fabric(base,uv);metal=.586*strip;velvet=.216;gloss=.048+.078*strip;shine=39.+47.*strip;
 `,
 Kumkum:`
 vec3 dyeValue=texture2D(dye,uv).rgb;
 float strip=smoothstep(.12,.391,dyeValue.g);
 base*=dyeValue;
 base=fabric(base,uv);metal=.602*strip;velvet=.196;gloss=.043+.097*strip;shine=43.+54.*strip;
 `,
 Tail:`
 float t=field(uv*vec2(135.,25.)).r;
 base*=.934+.105*t;float tuft=step(.73,vA.y);gloss=.021-.017*tuft;velvet=.162-.134*tuft;shine=24.;
 `
}
// Keep the cast under the exact same moving lights and irradiance as
// the family and environment. The study has its own anisotropic lobes
// and wet corneas, but uses the film's response to sky and materials.
const finish=kind=>kind==='Hair'?`
 vec3 right=vec3(viewMatrix[0][0],viewMatrix[1][0],viewMatrix[2][0]);
 vec3 key=normalize(.52*V-.76*right+vec3(0.,.61,0.));
 vec3 edge=normalize(-V*.64+right*.81+vec3(0.,.79,.0));
 float side=satur(dot(N,edge));
 float a=exp(-sq((dot(tangent,normalize(key+V))-.157)*3.81));
 float b=exp(-sq((dot(tangent,normalize(edge+V))+.09)*3.71));
 float c=exp(-sq((dot(tangent,H)+.032)*7.54));
 float fibre=(.16+.874*h+.421*aa*strand)*(.36+.64*ao);
 float axial=smoothstep(.16,.91,dot(V,sunlight));
 vec3 glint=vec3(.039,.032,.029)*a*satur(dot(N,key)+.1);
 glint+=skyLight*vec3(.13,.144,.151)*b*(.16+.84*side);
 glint+=noon*.026*c*shadows*lit*(1.-axial*.74);
 glint+=skyLight*vec3(.084,.102,.127)*pow(side,3.);
 rgb+=fibre*glint*(1.-.39*night);
 `:kind==='Iris'?`
 rgb=base*(sqrt(indirect)*.79+sqrt(direct)*.18+vec3(.14,.164,.206))*ao+spec*.124+glow*.642;
 `:''
// Retain the damp line in bind space. Under water use the animated
// surface height too, so a bent knee and a swinging hem can dip into it.
function washed(kind){
 const cloth=kind==='Saffron'||kind==='Kumkum'
 const body=kind==='Body'||kind==='Tail'
 if(!cloth&&!body&&kind!=='Hair'&&kind!=='Beads'&&kind!=='Gold')return ''
 return `
  if(wetCloth.z>.001||wetCloth.w>.001){
   float wetY=vLocal.y*.682;
   float pockets=cloud(vLocal.xz*53.+vLocal.y*vec2(23.,59.));
   float rag=(pockets-.5)*.084+.009*sin(73.*vLocal.x+vLocal.z*46.);
   float damp=1.-smoothstep(wetCloth.x-.017,wetCloth.x+.026,wetY+rag);
   float dunk=1.-smoothstep(-.043,.021,p.y-wetCloth.y+.25*rag);
   float beaded=smoothstep(.57,.848,noise2(vLocal.xy*139.+vLocal.z*94.));
   float rainDrop=(.59+.439*max(0.,N.y)+.214*beaded)*wetCloth.w;
   float filmWet=clamp(max(max(wetCloth.z*damp,dunk),rainDrop),.0,1.);
   base*=mix(vec3(1.),${cloth?'vec3(.513,.446,.423)':body?'vec3(.824,.81,.809)':'vec3(.814,.864,.916)'},filmWet);
   velvet*=1.-filmWet*.664;
   gloss+=filmWet*(${cloth?'.041':body?'.092':'.05'}+.061*beaded);
   shine+=filmWet*(41.+36.*beaded);
  }
 `
}
function material(light,kind,texture,bind,hair){
 const silk=kind==='Silk',layer=silk?'Hair':kind
 const options=silk?{
  vertexShader:wispVertex,transparent:true,depthWrite:false,forceSinglePass:true
 }:{vertexShader:kind==='Hair'?hairVertex:kind==='Iris'?eyeVertex:vertex}
 const character=layer==='Face'||layer==='Body'?'skin':layer==='Saffron'||layer==='Kumkum'?'silk':layer!=='Iris'
 return light.mat('Studio '+kind,{character,
   double:true,values:{dye:texture??null,glance:new T.Vector2(),parallax:new T.Vector4(0,0,0,0),browBind:bind,...(layer==='Hair'?{napeL:hair.left,napeR:hair.right}:{}),...(silk?{filmHeight:810}:{})},
   declarations:helper+(silk?'varying vec2 thread;':''),
   options,surface:'actor=1.;wrap=.21;castBias=.235;float nearDetail=1.-smoothstep(1.44,2.8,d);'+
    (silk?'N=normalize(vN);':'')+read[layer]+washed(layer),
   finish:finish(layer),
   output:silk?`
    ${coverage}
    float tips=smoothstep(.0,.13,uv.y)*(1.-smoothstep(.85,1.,uv.y));
    float knot=smoothstep(1.604,1.73,vLocal.y);
    gl_FragColor.rgb*=mix(.91,.67,knot)/(1.+gl_FragColor.r*.687);
    gl_FragColor.a=coverage*mix(.647,.35,knot)*tips*(1.-smoothstep(2.84,5.9,d));
   `:''})
}

function tailController(actor){
 const bones=[]
 for(let i=0;i<48;i++){
  const bone=new T.Bone()
  bone.matrixAutoUpdate=false;bone.name='Curl.'+String(i).padStart(2,'0')
  actor.root.add(bone);bones.push(bone)
 }
 const pts=actor.tail.mesh.geometry.attributes.position
 const normal=new T.Vector3(),side=new T.Vector3(),tangent=new T.Vector3(),center=new T.Vector3(),v=new T.Vector3()
 const rings=Array.from({length:48},()=>new T.Vector3())
 const smoothed=rings.map(v=>v.clone())
 function update(){
  for(let i=0;i<48;i++){
   const k=i*12
   center.set(0,0,0)
   for(let j=0;j<11;j++)center.add(v.fromBufferAttribute(pts,k+j))
   rings[i].copy(center).multiplyScalar(1/11)
  }
  for(let i=0;i<48;i++){
   // Fair the high-curvature joins at the base without moving either
   // endpoint. The original controller still determines every pose.
   const m=smoothed[i].copy(rings[i])
   const span=Math.min(i,47-i,actor.tail.onBraid>.03&&i>19?1:i<24?5:3)
   let weight=1
   for(let j=1;j<=span;j++){
    const f=1-j/(span+1)
    m.addScaledVector(rings[i-j],f);m.addScaledVector(rings[i+j],f)
    weight+=2*f
   }
   m.multiplyScalar(1/weight)
  }
  for(let i=0;i<48;i++){
   const k=i*12
   center.copy(smoothed[i])
   normal.fromBufferAttribute(pts,k).sub(rings[i]).normalize()
   tangent.subVectors(smoothed[Math.min(47,i+1)],smoothed[Math.max(0,i-1)]).normalize()
   normal.addScaledVector(tangent,-normal.dot(tangent)).normalize()
   side.crossVectors(tangent,normal).normalize()
   bones[i].matrix.makeBasis(side,tangent,normal).setPosition(center)
   bones[i].matrixWorldNeedsUpdate=true
  }
 }
 return {bones,update}
}

const dyes={Face:'face',Iris:'iris',Hair:'comb',Saffron:'saffron',Kumkum:'vermillion'}
export async function fitSculpt(actor,light){
 const {bones:rest,bind,surfaces,dye,earDrops}=await supply()
 const body=rest.map(({name,p})=>{
  const joint=new T.Bone()
  joint.name=name;joint.position.fromArray(p);joint.home=joint.position.clone()
  return joint
 })
 rest.forEach(({parent},i)=>(parent<0?actor.root:body[parent]).add(body[i]))
 actor.b=Object.fromEntries(body.map(b=>[b.name,b]))
 // Individual segment lengths in the sculpt's bind pose constrain
 // relaxed motion, even while blending two very different poses.
 const restTail=bind.slice(95).map(a=>new T.Vector3().setFromMatrixPosition(new T.Matrix4().fromArray(a).invert()))
 actor.tail.lengths=restTail.map((v,i)=>i?v.distanceTo(restTail[i-1]):0)
 const tail=tailController(actor)
 actor.tail.mesh.removeFromParent()
 const joints=body.concat(tail.bones),bases=bind.map(a=>new T.Matrix4().fromArray(a))
 const drops=[]
 const goldSlot=joints.length
 for(const side of [-1,1]){
  const pivot=new T.Bone()
  pivot.name=side<0?'Pendant.R':'Pendant.L'
  pivot.position.fromArray(earDrops[drops.length])
  actor.b.head.add(pivot)
  const inverse=new T.Matrix4().makeTranslation(-pivot.position.x,-pivot.position.y,-pivot.position.z).multiply(bases[4])
  joints.push(pivot);bases.push(inverse)
  drops.push({side,pivot,length:.00854,drag:.417,inward:.113,back:.121,limit:.559})
 }
 const bones=new T.Skeleton(joints,bases)
 actor.pendants=pendants(drops)
 const head=new T.Vector3().setFromMatrixPosition(bones.boneInverses[4].clone().invert()).add(new T.Vector3(0,.011,.011))
 // Preserve the model-space landmarks for palms, gaze and bark clearance.
 const root=group(actor.b.head,[0,.011,.011])
 root.scale.setScalar(.001067)
 actor.face={root,joy:.26,open:0,blink:0,wide:0,ask:0,gx:0,gy:0}
 actor.tresses=nape(actor,light)
 const list=[],expressive=[]
 let eyes,parallax
 for(const {geometry,kind,blend} of surfaces){
  const g=kind==='Kumkum'||kind==='Gold'?geometry.clone():geometry
  if(kind==='Gold'){
   const {position,accent,skinIndex}=g.attributes
   for(let i=0;i<position.count;i++)if(accent.getW(i)>.9){
    skinIndex.setX(i,goldSlot+(position.getX(i)>0?1:0))
   }
  }
  if(kind==='Kumkum')actor.tassel=fitTassel(actor.b,g,body,surfaces.find(s=>s.kind==='Saffron').geometry)
  const silk=kind==='Silk'
  const lash=kind==='Lash'
  if(!silk&&!lash&&!read[kind])throw Error('Unknown material '+kind)
  const m=lash?lashes():material(light,kind,dye[dyes[silk?'Hair':kind]],head,actor.tresses)
  const o=new T.SkinnedMesh(g,m)
  if(silk||lash)followViewport(o)
  else casts(o,CAST)
  o.name=kind==='Body'?'bal body':'bal '+kind.toLowerCase()
  o.userData.skin=kind;o.frustumCulled=false
  o.bind(bones,new T.Matrix4())
  if(blend.length)expressive.push(o)
  if(kind==='Iris'){eyes=m.uniforms.glance.value;parallax=m.uniforms.parallax.value}
  list.push(o)
 }
 const face=actor.face
 const weights={Smile:0,Wide:0,Blink:0,Jaw:0,Round:0,Question:0,Resolve:0,Effort:0,Pity:0,Crooked:0,MidBlink:0,SmileBlink:0}
 const channels=expressive.map(o=>[o.morphTargetInfluences,Object.entries(o.morphTargetDictionary)])
 const namesUsed=new Set(channels.flatMap(([,pairs])=>pairs.map(([k])=>k)))
 if(Object.keys(weights).some(k=>!namesUsed.has(k)))throw Error('Missing expression channel')
 function animate(){
  tail.update()
  const b=clamp(face.blink*1.065+(face.narrow||0)*(1-face.blink)),j=clamp(face.joy)
  weights.Resolve=clamp(face.resolve||0)
  weights.Effort=clamp(face.effort||0)
  weights.Pity=clamp(face.concern||0)
  weights.Crooked=clamp(face.crooked||0)
  weights.Smile=j;weights.Wide=clamp(face.wide)*(1-b);weights.Blink=b;weights.Jaw=clamp(face.open)
  weights.Round=clamp(face.round||0);weights.Question=clamp(face.ask,-1,1);weights.MidBlink=4*b*(1-b);weights.SmileBlink=b*j
  for(const [w,map] of channels)for(const [k,i] of map)w[i]=weights[k]??0
  eyes.set(clamp(face.gx*51,-14,14),clamp(face.gy*39,-12,12))
  parallax.set(0,0,0,0)
 }
 for(const mesh of list)actor.root.add(mesh)
 face.pose=animate;animate()
 // For nearby targets the two visual axes really do differ. Work in
 // the sculpt's orbital frame after the final neck and head turn.
 const aim=new T.Vector3()
 function attend(world,weight=1){
  if(weight<.001)return
  const p=root.worldToLocal(aim.copy(world)),z=Math.max(68,p.z-119)
  if(p.z<=109)return
  const w=Math.min(1,weight)*clamp((p.z-109)/98)
  for(const s of [-1,1]){
   const x=p.x-s*64.91,y=p.y-81.98
   const r=31.63/Math.hypot(x,y,z),k=s>0?0:2
   parallax.setComponent(k,(clamp(x*r*.91,-14,14)-eyes.x)*w)
   parallax.setComponent(k+1,(clamp(y*r-3.74,-11.5,10.36)-eyes.y)*w)
  }
 }
 actor.fidelity={ready:true,list,bones,eyes,weights,attend,parallax}
 return actor.fidelity
}
