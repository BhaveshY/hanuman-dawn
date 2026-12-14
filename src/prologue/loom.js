import * as T from 'three'
import {V} from '../math.js'

const uniform=value=>({value})
// The continuously lit side of a stretched cotton screen. Keep the
// grain in the cloth's coordinates as the frame flexes and peels away.
export const dye=`
 varying vec2 woven;
 varying float facet;
 uniform float storyTime,aspect,nightfall,sunrise,brilliance,disturb,openScreen;
 uniform vec3 lamp,other,star;
 uniform sampler2D hidePrint;
 float hash(vec2 p){
  vec3 r=fract(vec3(p.xyx)*vec3(.1031,.103,.0973));
  r+=dot(r,r.yzx+33.33);
  return fract((r.x+r.y)*r.z);
 }
 float nap(vec2 p){
  vec2 i=floor(p),u=fract(p);
  u=u*u*(3.-2.*u);
  return mix(mix(hash(i),hash(i+vec2(1,0)),u.x),
             mix(hash(i+vec2(0,1)),hash(i+1.),u.x),u.y);
 }
 float flame(vec2 p,vec3 source,float r){
  vec2 q=(p-source.xy)*vec2(aspect,1.);
  return source.z*exp(-r*dot(q,q));
 }
 vec3 lampLight(vec2 v){
  float t=storyTime;
  vec2 q=(v-.5)*vec2(aspect,1.);
  float grain=nap(q*47.)*.049+nap(q*16.3)*.10+nap(q*7.)*.067;
  float fold=q.x*29.+sin(q.x*24.+q.y*.63)*.86+sin(q.y*4.4-t*.36)*.318;
  float air=sin(q.y*11.+t*1.6+sin(q.x*19.))+sin(fold*.739-t*1.97);
  float flute=sin(fold)*.037+.019*sin(fold*2.7)+sin(q.x*5.-q.y*.744)*.061;
  float rain=1.+disturb*.012*air;
  vec2 pos=v+vec2(sin(fold)*.00061+disturb*air*.0019,air*.00061);
  pos=clamp(pos,vec2(.0003),vec2(.9997));
  // Outside the old illustration the same unpainted cotton runs
  // past the lens. Avoid dragging a printed pixel along a long fold.
  float spare=smoothstep(.494,.527,max(abs(v.x-.5),abs(v.y-.5)));
  vec3 layer=mix(texture2D(hidePrint,pos).rgb,vec3(1.),spare);
  vec2 texel=vec2(1./aspect,1.)*.00139;
  vec2 off=texel*vec2(sin(fold)*.54+.93,-1.23);
  vec3 soft=texture2D(hidePrint,pos+off).rgb+texture2D(hidePrint,pos-off.yx).rgb+
    texture2D(hidePrint,pos-off).rgb+texture2D(hidePrint,pos+off.yx).rgb;
  vec3 glaze=mix(soft*.25,vec3(1.),spare);
  vec3 bleed=texture2D(hidePrint,pos+texel*vec2(.96,-3.39)).rgb;
  float edge=smoothstep(.04,.97,max(bleed.r,max(bleed.g,bleed.b)));
  float shot=nap(q*vec2(108.,319.));
  float sway=1.+.041*sin(t*8.48)+.018*sin(t*17.53)+.01*sin(t*29.455);
  float a=flame(v,lamp,4.516)*sway;
  float b=flame(v,other,7.26)*(2.-sway);
  float light=flame(v,star,46.);
  float core=flame(v,star,517.);
  float fire=a+b;
  vec2 dial=q*vec2(.896,1.27);
  float dim=exp(-dot(dial,dial)*2.035);
  vec3 wax=vec3(.191,.096,.043)+vec3(.408,.21,.062)*dim;
  vec3 indigo=vec3(.016,.017,.041)+vec3(.076,.124,.198)*dim;
  vec3 saffron=vec3(.461,.151,.032)+vec3(.643,.38,.119)*dim;
  vec3 daylight=mix(mix(wax,indigo,nightfall),saffron,sunrise);
  daylight+=vec3(1.,.559,.174)*a+mix(vec3(1.,.346,.081),vec3(.284,.697,1.31),nightfall)*b;
  daylight+=vec3(1.,.736,.36)*light*.81+vec3(1.,.863,.579)*core*2.43;
  vec3 ink=mix(layer,glaze,.157);
  vec3 tint=pow(max(ink,vec3(0.)),vec3(2.141,2.025,1.83));
  float holes=smoothstep(.843,.997,min(layer.r,min(layer.g,layer.b)));
  vec3 trans=mix(daylight,vec3(dot(daylight,vec3(.572,.393,.21))),.563*(1.-holes));
  vec3 pigment=tint*(trans+.066*fire+.014)*(.822+.187*edge);
  pigment+=holes*daylight*.23+glaze*.014+vec3(.002,.0008,.0018);
  vec2 thread=q*vec2(296.,332.)+.022*grain;
  vec2 stepSize=fwidth(thread);
  vec2 weft=sin(thread*6.283+shot*.25)*(1.-smoothstep(.341,.549,stepSize));
  float strand=weft.x*.036+weft.y*.036+weft.x*weft.y*.053;
  float finish=(.824+grain+flute+strand+shot*.063)*rain;
  // Gentle halation on the cotton surrounding bright punched lines.
  pigment+=max(glaze-.35,0.)*vec3(.064,.046,.023)*(1.+light);
  float framing=1.-.536*pow(clamp(length((v-.5)*1.406),.0,1.),2.71);
  return pigment*max(.17,facet)*finish*brilliance*framing;
 }
`
export function makeLoom(stage){
 const u={storyTime:uniform(0),aspect:uniform(16/9),nightfall:uniform(.7),sunrise:uniform(0),
  brilliance:uniform(1),disturb:uniform(0),openScreen:uniform(1),centre:uniform(new T.Vector2(.5,.5)),
  lamp:uniform(V(.5,.611,.44)),other:uniform(V(.26,.64,.31)),star:uniform(V()),
  hidePrint:uniform(stage.texture.texture)}
 const g=new T.PlaneGeometry(2,2)
 const material=new T.ShaderMaterial({uniforms:u,depthWrite:true,depthTest:false,
   vertexShader:`
    varying vec2 woven;
    varying float facet;
    void main(){woven=uv;facet=1.;gl_Position=vec4(position.xy,-.971,1.);}
   `,
   fragmentShader:dye+`
    uniform vec2 centre;
    void main(){
     vec2 e=(woven-centre)*vec2(aspect,1.);
     float angel=atan(e.y,e.x);
     float radius=length(e)*(.94+.047*sin(angel*9.+storyTime)+.057*sin(angel*4.-3.3));
     float edge=radius-openScreen*(1.72+aspect*.51);
     vec3 tone=lampLight(woven);
     float opening=1.-smoothstep(-.044,.042,edge);
     if(openScreen<.999&&edge>.228)discard;
     tone+=vec3(3.21,1.49,.372)*exp(-17.8*abs(edge));
     gl_FragColor=vec4(tone,max(opening,.6*exp(-20.*abs(edge))));
    }
   `})
 const cloth=new T.Mesh(g,material);cloth.frustumCulled=false;cloth.renderOrder=187
 return {u,cloth,drop(){material.dispose();g.dispose()}}
}

