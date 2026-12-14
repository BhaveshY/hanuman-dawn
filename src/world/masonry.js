import {carve,readArt} from './carving.js'
import * as T from 'three'
import {shrine} from '../play/court.js'

export async function stoneRoom(set){
 const [image,probe,stone]=await Promise.all([readArt(set,'surya'),sanctum(set),readArt(set,'temple')])
 if(!image)return
 sculpture(set,image,sunGold(set,probe),52)
 set.deul=stone
}
function sculpture(set,data,material,range){
 const m=new T.Mesh(carve(data),material)
 m.position.copy(shrine.at(0,shrine.floor,0))
 m.rotation.y=shrine.yaw
 m.name=data.name
 set.add(m,range,true)
}

async function sanctum(set){
 if(!set.film.gl)return null
 const res=await fetch('art/light/sanctum.silk')
 if(!res.ok)throw Error('Missing sanctuary radiance')
 const raw=new Uint8Array(await new Response(res.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer())
 const data=new Uint8Array(160*720*4)
 for(let i=0,f=0;i<raw.length;i+=3,f+=4){
  data[f]=raw[i];data[f+1]=raw[i+1];data[f+2]=raw[i+2];data[f+3]=255
 }
 const t=new T.DataTexture(data,160,720)
 t.minFilter=t.magFilter=T.LinearFilter;t.wrapS=T.RepeatWrapping;t.needsUpdate=true
 return t
}
function sunGold(set,room){
 return set.mat('surya',{double:true,values:{answer:0,room},declarations:`
  uniform float answer;
  uniform sampler2D room;
  vec3 directionColour(vec2 coord,float height,float rough){
   float band=clamp(rough<.332?(rough-.159)/.173:1.+(rough-.332)/.237,.0,1.999);
   vec2 cut=vec2(coord.x,(clamp(coord.y,.00625,.99375)+3.*height+floor(band))/9.);
   vec3 a=texture2D(room,cut).rgb;
   vec3 b=texture2D(room,cut+vec2(.0,1./9.)).rgb;
   return (exp2(9.6*mix(a,b,fract(band)))-1.)/48.;
  }
  vec3 sanctum(vec3 dir,float height,float rough){
   float h=clamp(height<1.37?(height-.493)/.877:1.+(height-1.37)/.757,.0,1.999);
   vec2 st=vec2(.5+atan(dir.x,dir.z)*.159154943,.5+asin(clamp(dir.y,-1.,1.))*.318309886);
   return mix(directionColour(st,floor(h),rough),directionColour(st,floor(h)+1.,rough),fract(h));
  }
  `,surface:`
  float polish=1.-vA.y;
  vec3 tool=field(vLocal.xy*192.+vLocal.z*.47);
  vec3 worn=field(vLocal.zy*71.+vLocal.x*38.);
  float metalwork=smoothstep(.415,.79,vA.x);
  float relief=smoothstep(.13,.974,vA.w);
  float patina=(1.-relief)*smoothstep(.463,.936,worn.y+.11*tool.z);
  base=mix(base,vec3(.056,.123,.065),.248*patina*metalwork);
  base*=.884+.142*tool.x+.078*worn.y;
  N=normalize(N+(.013+.033*(1.-polish))*(tool-.5));
  metal=vA.x*.977;gloss=.043+.257*polish;shine=19.+176.*polish*polish;
  ao=.81+.19*relief;
  wrap=.193;
  float ring=length(vLocal.xy-vec2(0.,1.94));
  float halo=step(vLocal.z,.397)*smoothstep(.232,.384,ring)*(1.-smoothstep(.58,.68,ring));
  float beat=max(0.,1.-abs(.89*(1.-answer)-ring)*4.85)*answer;
  glow=vec3(1.,.317,.036)*(.046+.039*tool.x+.914*beat+.173*answer)*halo*metalwork;
  `,reflection:`
   // Reflections of the real entrance, sky, lamp towers and terrace.
   // Return the reflection ray to court space to correct parallax at
   // the side walls and the underside of the portico.
   vec3 local=vec3(.97014*R.x+.24256*R.z,R.y,.97014*R.z-.24256*R.x);
   vec3 toBox=(mix(vec3(-1.106,.151,.02),vec3(1.106,2.953,3.682),step(vec3(0.),local))-vLocal)/
    (sign(local)*max(abs(local),vec3(.000012))+.0000001);
   float path=max(.0,min(min(toBox.x,toBox.y),toBox.z));
   vec3 corr=local*path+vLocal-vec3(0.,vLocal.y,.755);
   vec3 roomRay=normalize(vec3(.97014*corr.x-.24256*corr.z,corr.y,.97014*corr.z+.24256*corr.x));
   vec3 rays=sanctum(roomRay,vLocal.y,.795*vA.y);
   // Sandstone and silk return a warmer, broader reflection than sky.
   float glossEdge=pow(1.-satur(dot(N,V)),3.);
   float door=smoothstep(.04,.576,local.z);
   vec3 lacquer=rays*(3.681+2.381*glossEdge);
   vec3 shade=vec3(.056,.026,.014)+vec3(.106,.092,.073)*satur(N.y*.62+.48);
   float key=pow(satur(dot(R,normalize(vec3(-.669,.251,.742)))),14.);
   float lamp=pow(satur(dot(R,normalize(vec3(.249,-.581,.745)))),49.);
   env=shade+lacquer+door*vec3(.168,.163,.158)+vec3(1.284,1.18,1.032)*key+vec3(1.,.616,.213)*lamp;
  `,finish:`
  vec3 rimLight=normalize(vec3(-.84,.56,.47));
  vec3 skylight=normalize(vec3(.413,.74,.39));
  float throughDoor=pow(satur(.38+.62*dot(N,rimLight)),1.44);
  float recess=satur(vA.w*.71+.31);
  vec3 outLight=mix(vec3(.449,.519,.714),vec3(.538,.432,.286),throughDoor);
  rgb+=base*recess*(.21+throughDoor*.75+pow(satur(dot(N,skylight)),2.)*.276)*outLight;
  `})
}


export function mountRoom(set){
 if(!set.deul)return
 const paint=set.mat('deula',{values:{rock:set.textures.weathered},double:true,
  declarations:'uniform sampler2D rock;',surface:`
  // The actual sandstone grain continues through each chiseled reveal.
  vec3 axes=abs(N);axes*=axes*axes;axes/=max(.012,dot(axes,vec3(1.)));
  vec2 wall=vec2(dot(p.xz,vec2(.773,.511)),p.y);
  vec2 w=vec2(.26,.368)*mix(wall,p.xz,axes.y);
  vec3 strata=texture2D(rock,w).rgb;
  vec3 micro=field((wall+p.zx*.41)*192.);
  vec3 body=field(p.xy*8.46+p.zz*6.79);
  float ochre=dot(strata,vec3(.681,.379,.073));
  float stain=field(wall*1.73+.16*micro.x).g;
  vec3 washed=mix(vec3(.494,.305,.237),vec3(1.03,.928,.819),smoothstep(.058,.663,ochre+.317*stain));
  float striation=sin(p.y*96.+sin(2.42*p.x+2.6*p.z)*3.1+ochre*6.1+.146*micro.y);
  float chip=smoothstep(.627,.867,stain*.375+micro.g*.093+.54*field(w*38.).x);
  float b=field(w*22.).y;
  float edge=smoothstep(.599,.99,stain+.18*strata.b+.116*body.g);
  float damp=(1.-smoothstep(.0,.741,vLocal.y-.331*stain))+.37*(1.-smoothstep(-1.61,-.8,vLocal.z));
  float moss=min(1.,.51*damp+.29*axes.y)*edge;
  float stone=1.-smoothstep(.1,.45,vA.x);
  float glaze=smoothstep(.256,.729,vA.x);
  base*=mix(vec3(1.),washed*(.961+.19*micro.x+.073*striation-.35*chip),stone);
  base=mix(base,vec3(.069,.084,.033),moss*stone);
  N=normalize(N+(.069+.076*stone)*(micro-.5)+.086*stone*(strata-.31)+.17*chip*vec3(.31,-.76,.18));
  ao=.93+.091*b-.179*damp-.113*chip;
  wrap=.21;gloss=.031+.053*damp+.096*glaze;shine=16.+32.*damp+61.*glaze;
  metal=vA.x;
  vec3 spot=vLocal-vec3(0.,1.61,.511);
  float high=exp(-dot(spot*vec3(.18,.16,.43),spot));
  glow=.196*high*base*vec3(1.,.635,.344);
  `})
 sculpture(set,set.deul,paint,153)
 set.deul=null
}

