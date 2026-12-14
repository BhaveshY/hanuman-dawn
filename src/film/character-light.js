// The volume bake contains the world. The cast, basket and fawn move
// after that bake. A small set of spheres follows the latest bone pose
// to estimate the sky each surface loses and the light returned to it.
import {Vector4} from 'three'
import {V,clamp,ramp} from '../math.js'

const capacity=7,perActor=8
const sides=['L','R']
const build={
 // Head and torso centres in bone space, then radii in model units.
 // The arm and forearm centres follow the joints at either end.
 bal:     [.111,.033,.192,.158,.075,.062,.054],
 anjana:  [.090,.033,.141,.155,.058,.049,.043],
 kesari:  [.097,.047,.162,.183,.076,.064,.052],
 troop:   [.111,.033,.183,.155,.073,.059,.052],
 rakshasa:[.013,.051,.169,.205,.083,.073,.058]
}

function centre(out,bone,x,y,z,r){
 const e=bone.matrixWorld.elements
 out.set(e[12]+x*e[0]+y*e[4]+z*e[8],
         e[13]+x*e[1]+y*e[5]+z*e[9],
         e[14]+x*e[2]+y*e[6]+z*e[10],r)
}
function halfway(out,a,b,r){
 const p=a.matrixWorld.elements,q=b.matrixWorld.elements
 out.set(.5*(p[12]+q[12]),.5*(p[13]+q[13]),.5*(p[14]+q[14]),r)
}

export class CharacterLight{
 constructor(){
  this.bodies=Array.from({length:capacity*perActor},()=>new Vector4(0,0,0,0))
  this.uniforms={
   bodies:{value:this.bodies},bodyEnd:{value:0},
   basketShade:{value:new Vector4(0,0,0,0)},fawnShade:{value:new Vector4(0,0,0,0)},
   highLight:{value:V(1,1,1)},lowLight:{value:V(1,1,1)}
  }
 }
 add(a,eye){
  if(!a?.root?.visible||!a.b?.head||!build[a.role]||this.end>=this.bodies.length)return
  const b=a.b,s=this.bodies
  if(!b.spineMid||!b.upperArmL||!b.upperArmR||!b.foreArmL||!b.foreArmR||!b.handL||!b.handR)return
  const d=eye?a.root.position.distanceToSquared(eye):0
  if(d>=196)return
  // Fade a dissolving apparition with its visible body. The two
  // illusions receive exactly the same treatment as the jackal.
  const scale=a.scale*ramp(196,81,d)*ramp(.071,.92,a.fade?.z??1)
  if(!(scale>0))return
  const [y,z,face,body,arm,forearm,palm]=build[a.role]
  let k=this.end
  centre(s[k++],b.head,0,y,z,face*scale)
  centre(s[k++],b.spineMid,0,.028,.017,body*scale)
  for(const key of sides){
   const elbow=b['foreArm'+key],wrist=b['hand'+key]
   halfway(s[k++],b['upperArm'+key],elbow,arm*scale)
   halfway(s[k++],elbow,wrist,forearm*scale)
   centre(s[k++],wrist,key==='L'?.037:-.037,-.046,.054,palm*scale)
  }
  this.end=k
 }
 update(u,cast,camera){
  const {bodyEnd,basketShade,fawnShade,highLight,lowLight}=this.uniforms
  this.end=0
  const eye=camera?.position
  this.add(cast?.hero,eye)
  this.add(cast?.ma,eye)
  this.add(cast?.father,eye)
  for(const a of cast?.troop??[])this.add(a,eye)
  this.add(cast?.forest?.live,eye)
  for(const a of cast?.forest?.decoys??[])this.add(a,eye)
  bodyEnd.value=this.end
  const cane=cast?.props?.basket?.model
  if(cane?.visible)centre(basketShade.value,cane,0,.004,0,.118)
  else basketShade.value.w=0
  const baby=cast?.life?.fawn
  if(baby?.root?.visible&&baby.rig?.Frontleg_L&&baby.rig.Frontleg_R&&baby.rig.Backleg_L&&baby.rig.Backleg_R){
   // Follow the ribs between the forelegs and hind legs as she curls.
   const at=fawnShade.value,a=baby.rig
   halfway(at,a.Frontleg_L,a.Backleg_R,.098*(baby.size??1))
   const f=a.Frontleg_R.matrixWorld.elements,b=a.Backleg_L.matrixWorld.elements
   at.x=at.x*.5+(f[12]+b[12])*.25
   at.y=at.y*.5+(f[13]+b[13])*.25
   at.z=at.z*.5+(f[14]+b[14])*.25
  }else fawnShade.value.w=0

  // Measure the current sky relative to the morning key. The sky
  // already includes lightning and the changing colour above the crown.
  // Cloud cover broadens the source. Moonlight has much less energy.
  const sky=u.skyLight.value,floor=u.earthLight.value
  const cloud=u.weather.value,dark=u.night.value
  const energy=1.-.49*dark-.16*cloud-.11*u.dawn.value
  const level=.43*sky.x+1.36*sky.y+.273*sky.z
  const reflected=(v,w)=>energy*clamp(.53*level+.47*v/w,0,1.43)
  highLight.value.set(reflected(sky.x,.303),reflected(sky.y,.493),reflected(sky.z,.736))
  lowLight.value.set(reflected(floor.x,.428),reflected(floor.y,.245),reflected(floor.z,.129))
 }
}

export const characterLight=`
 #ifdef CAST_LIGHT
 uniform vec4 bodies[${capacity*perActor}],basketShade,fawnShade;
 uniform int bodyEnd;
 uniform vec3 highLight,lowLight;

 // Projected solid angle on the receiver. The quadratic shoulder also
 // covers a disc crossing the horizon of the cheek or the palm.
 float occupied(vec4 source,vec3 point,vec3 normal){
  vec3 ray=source.xyz-point;
  float inv=inversesqrt(max(.00009,dot(ray,ray)));
  float width=min(.999,source.w*inv);
  float c=dot(normal,ray)*inv;
  float horizon=clamp(.5+.5*c/(width+.0001),0.,1.);
  return width*width*(width*horizon*horizon+max(0.,c-width));
 }
 vec3 returnedLight(vec3 rgb,vec3 diffuse,vec3 point,vec3 normal,vec3 view,
                    float skin,float metal,float distanceToEye,vec3 probes){
  float weight=.732*(1.-smoothstep(5.5,10.,distanceToEye));
  if(weight<=.001)return rgb;
  float faces=0.,arms=0.,cloth=0.;
  for(int i=0;i<${capacity*perActor};i+=${perActor}){
   if(i>=bodyEnd)break;
   vec3 delta=bodies[i+1].xyz-point;
   float nearBody=1.-smoothstep(.767,2.64,dot(delta,delta));
   if(nearBody<=.001)continue;
   faces+=nearBody*occupied(bodies[i],point,normal);
   cloth+=nearBody*occupied(bodies[i+1],point,normal);
   for(int k=2;k<8;k++)arms+=nearBody*occupied(bodies[i+k],point,normal);
  }
  float cane=0.,fur=0.;
  #ifndef CAST_CANE
   if(basketShade.w>0.)cane=occupied(basketShade,point,normal);
  #endif
  #ifndef CAST_COAT
   if(fawnShade.w>0.)fur=occupied(fawnShade,point,normal);
  #endif
  float lost=min(.96,.72*faces+.665*cloth+.64*arms+.67*cane+.59*fur);
  vec3 indirect=.16*cloth*vec3(.341,.443,.341)+
    .184*(faces+arms)*vec3(.725,.276,.119)+cane*vec3(.236,.114,.036)+fur*vec3(.121,.071,.037);
  vec3 under=rgb*(1.-vec3(.651,.715,.761)*lost)+diffuse*indirect*mix(lowLight,highLight,.43);
  #ifdef CAST_SKIN
   // The broad key sits over the grove, so the reflection travels over
   // the cheek when either the performer or the camera turns.
   vec3 opening=normalize(vec3(.248,.83,-.512));
   vec3 h=view+opening;
   h*=inversesqrt(max(.0001,dot(h,h)));
   float sky=satur(dot(normal,opening));
   float hv=satur(dot(normal,h));
   float fres=pow(1.-satur(dot(view,h)),5.);
   float roll=satur(dot(normal,normalize(vec3(-.69,.55,.243))));
   float sheen=(.049+.074*fres)*(.759*pow(hv,9.)+.327*pow(hv,38.));
   float exposed=(1.-.83*lost)*(.68+.32*probes.g);
   vec3 cool=vec3(.16,.263,.352)*sky*sky;
   float down=max(.0,-normal.y);
   vec3 ground=vec3(.29,.081,.039)*down*down;
   vec3 film=vec3(.89,.948,1.)*sheen*sqrt(sky)+.032*pow(roll,3.)*vec3(.57,.77,1.);
   vec3 soft=highLight*(film+diffuse*cool)+lowLight*diffuse*ground;
   under+=skin*(exposed*soft-.166*under*(1.-.81*sky)*(1.-.43*down));
  #endif
  under*=1.-.093*(1.-skin)*metal;
  return mix(rgb,max(vec3(.0),under),weight);
 }
 #endif

 #ifdef CAST_SKIN
 // Scatter only the diffuse key. The projected taps lie on the local
 // tangent plane so the colour of the eyelids never bleeds into the eye.
 vec2 acrossSkin(vec3 point,vec3 normal){
  vec3 axis=abs(normal.y)<.9?vec3(0.,1.,0.):vec3(0.,0.,1.);
  vec3 t=normalize(cross(normal,axis)),b=cross(normal,t);
  float tilt=1.-min(1.,abs(dot(normal,sunlight)));
  vec3 bodyUV=(castView*vec4(point+normal*shadowPixel*(.59+1.91*sqrt(tilt)),1.)).xyz*.5+.5;
  bodyUV.z-=.00006+shadowPixel*.014;
  vec3 grove=(woodView*vec4(point+normal*.018,1.)).xyz*.5+.5;
  grove.z-=.00028;
  vec3 dx=mat3(castView)*t*.0112,dy=mat3(castView)*b*.0112;
  vec3 ax=mat3(woodView)*t*.033,ay=mat3(woodView)*b*.033;
  float person=0.,sky=0.;
  vec2 q=vec2(.978148,.207912);
  for(int i=0;i<8;i++){
   vec2 tap=q*(i<4?.562:1.);
   person+=texture(actorsMap,bodyUV+dx*tap.x+dy*tap.y);
   vec3 uv=grove+ax*tap.x+ay*tap.y;
   sky+=texture(woods,uv)*(.043+.957*texture(foliageDepth,uv));
   q=mat2(-.73737,.67549,-.67549,-.73737)*q;
  }
  vec2 c=abs(bodyUV.xy-.5),w=abs(grove.xy-.5);
  vec2 border=smoothstep(vec2(.428),vec2(.495),vec2(max(w.x,w.y),max(c.x,c.y)));
  return mix(vec2(sky,person)*.125,vec2(1.),border);
 }
 #endif

 #ifdef CAST_SILK
 // Follow the warp of the fabric. The blouse supplies the deformed
 // thread direction directly where the cloth wraps around a sleeve.
 vec3 silkReflection(vec3 pigment,vec3 point,vec3 normal,vec3 view,vec3 warp,float metal){
  vec3 high=normalize(vec3(.16,.76,-.624));
  vec3 h=high+view;
  h*=inversesqrt(max(.0001,dot(h,h)));
  float band=exp(-sq(dot(h,warp)*3.2))*pow(satur(dot(normal,h)),4.);
  float cover=1.-smoothstep(.002,.012,length(dFdx(point))+length(dFdy(point)));
  return sqrt(max(pigment,vec3(.0001)))*highLight*vec3(.67,.87,1.)*band*
   (.061+.142*cover)*(1.-.36*metal);
 }
 #endif
`
