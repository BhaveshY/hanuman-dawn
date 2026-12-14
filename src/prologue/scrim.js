import * as T from 'three'
import {PI,V,ramp,min,max} from '../math.js'
import {dye} from './loom.js'
import {makeCloth,tension,bendCloth} from './weave.js'
import {breach} from './cues.js'
import {centre,actual} from './seam.js'

const actorLayer=19
export {centre}
const openingFov=47.54
export const height=1.644
const d=height*.5/Math.tan(openingFov*PI/360)
export function paperShot(){
 return {from:V(centre.x,centre.y,centre.z-d),at:centre.clone(),fov:openingFov,iris:0,focus:d}
}
function sew(sheet,u){
 const a=new T.BufferGeometry()
 a.setAttribute('position',new T.BufferAttribute(sheet.points,3).setUsage(T.DynamicDrawUsage))
 a.setAttribute('uv',new T.BufferAttribute(sheet.uv,2))
 a.setAttribute('edge',new T.BufferAttribute(sheet.edge,1))
 a.setIndex(new T.BufferAttribute(sheet.index,1))
 const m=new T.ShaderMaterial({side:T.DoubleSide,uniforms:u,
 vertexShader:`
  varying vec2 woven;
  varying float facet,hem;
  varying vec4 projected;
  varying vec3 local;
  attribute float edge;
  void main(){
   woven=uv;local=position;
   vec3 N=normalMatrix*normal;
   facet=.293+.722*abs(N.z)+.156*N.y-.171*N.x;
   hem=edge;
   // Below his feet the painted theatre continues in front of the
   // courtyard. Fold that apron toward the audience along each sight
   // line. Keep the same projected threads and the physical grip depth.
   vec4 eye=modelViewMatrix*vec4(position,1.);
   gl_Position=projectionMatrix*eye;
   eye.xyz*=1.-.794*smoothstep(1.11,2.621,-local.y);
   vec4 fold=projectionMatrix*eye;
   gl_Position.z=fold.z*gl_Position.w/fold.w;
   projected=gl_Position;
  }`,
 fragmentShader:dye+`
  varying float hem;
  varying vec4 projected;
  varying vec3 local;
  uniform sampler2D profile;
  uniform float weight,spread,ragged;
  uniform vec2 magnification;
  uniform vec3 thumbL,thumbR;
  void main(){
   vec3 c=lampLight(.5+(woven-.5)*magnification);
   if(weight>.0001){
    vec2 b=spread*vec2(1./aspect,1.);
    vec2 here=projected.xy/projected.w*.5+.5;
    float a=texture2D(profile,here).r*.29;
    for(int i=0;i<9;i++){
     float j=float(i);
     a+=texture2D(profile,here+b*vec2(sin(j*2.39996),cos(j*2.39996))*sqrt((j+.6)/9.)).r*.07888;
    }
    c=mix(c,vec3(.007,.002,.003)+c*vec3(.014,.007,.015),weight*smoothstep(.011,.985,a));
   }
   vec3 relative=local-(local.x<0.?thumbR:thumbL);
   vec2 grip=relative.xy*vec2(1.,.823);
   float hollow=ragged*exp(-dot(grip,grip)*132.)*exp(-abs(relative.z)*7.);
   float folds=sin(.43+grip.y*117.+grip.x*38.);
   c*=1.-hollow*(.383+.101*folds);
   c+=vec3(.113,.038,.007)*hollow*(.5+.5*folds);
   float pulled=ragged*(1.-smoothstep(.0,.034,hem));
   c*=gl_FrontFacing?1.:.573;
   c+=pulled*vec3(1.11,.575,.144)*(.64+.3*hash(woven*810.));
   gl_FragColor=vec4(c,0.);
  }`})
 const cloth=new T.Mesh(a,m)
 cloth.name='The backlit veil'
 cloth.frustumCulled=false;cloth.visible=false
 cloth.position.copy(centre);cloth.rotation.y=PI
 return cloth
}

export class Scrim{
 constructor(film,house){
  this.film=film
  this.sheet=makeCloth()
  this.mask=new T.WebGLRenderTarget(848,476,{depthBuffer:false})
  this.print=new T.MeshBasicMaterial({color:0xffffff,side:T.DoubleSide,depthTest:false,depthWrite:false})
  this.black=new T.Color(0)
  const u=this.u={...house.loom.u,profile:{value:this.mask.texture},thumbR:{value:V()},thumbL:{value:V()},weight:{value:0},magnification:{value:new T.Vector2(1,1)},spread:{value:0},ragged:{value:0}}
  const cloth=this.cloth=sew(this.sheet,u)
  film.scene.add(cloth)
 }
 cover(hero){
  // Project exactly the current skinned silhouette. Keeping this on its
  // own camera layer also excludes the title butterfly and the basket.
  const {scene,camera,gl}=this.film
  if(!this.actor){
   this.actor=hero
   hero.root.traverse(m=>{if(m.isMesh)m.layers.enable(actorLayer)})
  }
  const old=scene.overrideMaterial,background=scene.background,mask=camera.layers.mask
  const w=Math.min(944,Math.ceil(585*camera.aspect))
  this.mask.setSize(w,Math.ceil(w/camera.aspect))
  scene.overrideMaterial=this.print;scene.background=this.black
  camera.layers.set(actorLayer)
  gl.setRenderTarget(this.mask)
  gl.render(scene,camera)
  scene.overrideMaterial=old;scene.background=background
  camera.layers.mask=mask
 }
 draw(hero,t,render,reduced){
  const u=t-breach
  const {camera}=this.film
  const cloth=this.cloth,sheet=this.sheet
  const g=cloth.geometry
  if(sheet.width==null||this.aspect!==camera.aspect){
   const H=height*1.012*max(1,1.4/camera.aspect)
   tension(sheet,H*camera.aspect,H)
   this.aspect=camera.aspect
   g.attributes.uv.needsUpdate=true
  }
  for(const pin of sheet.sides){
   const {at,s}=actual(pin,hero,u,pin.s)
   this.u[s<0?'thumbR':'thumbL'].value.set(s*at.x,at.y,at.z)
  }
  bendCloth(sheet,u,reduced)
  if(u>-1.851&&u<.79)this.press(hero,u)
  g.attributes.position.needsUpdate=true;g.attributes.edge.needsUpdate=true
  g.computeVertexNormals()
  // Match the preceding illuminated image exactly, then let the lens
  // move into the weave. At the close-up the print stays fixed to it.
  const close=1+(sheet.height/height-1)*ramp(-1.399,-2.419,u)
  const open=ramp(-.94,.298,u)
  const sweep=open*min(1.0,1.832/sheet.height)
  this.u.magnification.value.set(close/(1+sweep*.701),close/(1+sweep*1.468))
  this.u.weight.value=.979*ramp(-2.358,-1.701,u)*ramp(.483,-.443,u)
  this.u.spread.value=.0067+.019*ramp(-1.518,-2.337,u)+.012*ramp(-1.046,-.158,u)
  this.u.ragged.value=ramp(-1.81,-1.289,u)
  cloth.visible=true
  if(render&&this.u.weight.value>0)this.cover(hero)
 }
 press(hero,t){
  const sheet=this.sheet,{points}=sheet
  // The rip is resisted by the child's actual silhouette. Raise each
  // cell along the cloth normal as the palm, hair, brow or knee arrives.
  // Leave the most displaced fibres curved over the outside of the form.
  const sphere=(v,rx,ry,rz)=>{
   const cx=centre.x-v.x,cy=v.y-centre.y,cz=centre.z-v.z
   if(cz+rz<0)return
   for(let i=0;i<points.length;i+=3){
    const dx=(points[i]-cx)/rx
    if(dx< -1||dx>1)continue
    const dy=(points[i+1]-cy)/ry
    const r=1-dx*dx-dy*dy
    if(r<=0)continue
    const goal=cz+rz*Math.sqrt(r)
    if(goal>points[i+2]){
     const w=ramp(0,.492,r)*(1-sheet.held[i/3])
     points[i+2]+=(goal-points[i+2])*w
    }
   }
  }
  
  sphere(hero.local('head',V(0,.106,.064)),.244,.279,.243)
  sphere(hero.local('head',V(0,.328,-.032)),.192,.21,.174)
  sphere(hero.local('chest'),.276,.249,.184)
  // The woven knot and the strip of silk sit in front of his waist.
  // Keep the bottom of the rip in front of them as he crouches.
  sphere(hero.local('hips',V(0,-.076,.204)),.162,.237,.139)
  sphere(hero.local('shinL'),.141,.163,.139)
  // The bottom corner can fold back over the ball of the foot before
  // he lifts it. Include the toe hinges even while the knee is still.
  sphere(hero.local('toeL'),.142,.127,.107)
  sphere(hero.local('toeR'),.142,.127,.107)
 }
 hide(){this.cloth.visible=false}
}
