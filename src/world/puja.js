import * as T from 'three'
import {V,Q,UP,TAU,PI,sin,cos,rand} from '../math.js'
import {Form} from '../form.js'
import {shrine} from '../play/court.js'
import {offset} from '../play/land.js'
import {band,turned} from './set.js'
import {spot,relic,clayLamp} from './offerings.js'
import {uniform,sprayLayer} from '../film/light.js'

// Eddies climb a column of warm air. A gust moves up the plume, so
// the older smoke near the lintel is the last part to recover.
function incense(set,from,s,seed){
 if(!set.scent){
  const u=set.light.u
  set.scent=new T.ShaderMaterial({
   name:'Incense',uniforms:{seconds:u.seconds,grain:u.grain,call:uniform(-5),passing:uniform(V())},
   ...sprayLayer,side:T.DoubleSide,
   vertexShader:`
    uniform float seconds,call;
    uniform vec3 passing;
    attribute vec4 accent;
    varying vec2 st;
    varying float view;
    void main(){
     float y=uv.y,sg=accent.y,phi=uv.x*6.2831853;
     float age=2.28*y+.34*y*y;
     float flow=seconds-age,phase=flow*1.711+accent.x;
     float x=y*y*(.117*sin(phase)+.087*sin(phase*2.7+.3));
     float z=y*(.076*sin(phase*.73+4.3)+.069*sin(phase*2.2));
     float t=seconds-call-y*.617;
     float push=smoothstep(.04,.47,t)*(1.-smoothstep(.59,1.77,t));
     float slope=y*smoothstep(.021,.34,y);
     float fan=sin(phase*2.42+age*.64)*.27+sin(phase)*.64;
     float r=(.0032+y*.064+y*y*.035)*(1.+fan*.51+push*.41);
     vec3 line=vec3(x+.089*slope,0.,z)+vec3(.195*sg,.056,.076)*sin(age*4.11+phase)*y*y;
     line+=slope*push*vec3(.46*sg,-.105,-.206);
     line+=slope*passing*.204;
     vec3 p=position+line+vec3(r*cos(phi),.0,r*sin(phi));
     st=vec2(uv.x,age*.86-.762*seconds+accent.x);
     view=(.93+.07*cos(phase))*smoothstep(.0,.08,y)*(1.-smoothstep(.221,1.,y));
     view*=.206-.063*y-.054*push;
     view*=1.-smoothstep(7.,23.,distance(cameraPosition,p));
     gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
    }`,
   fragmentShader:`
    uniform sampler2D grain;
    varying vec2 st;
    varying float view;
    void main(){
     float core=sin(st.x*6.2831853);
     vec2 q=vec2(st.x+.045*sin(st.y*13.+core),st.y);
     float air=texture2D(grain,q*vec2(.055,.032)).r;
     float haze=texture2D(grain,q*.011).g;
     gl_FragColor=vec4(vec3(.472,.376,.289)*(.796+.22*air),view*(.173+.413*air+.31*haze));
    }`
  })
 }
 const f=new Form()
 f.grid(9,43,(u,v)=>({p:offset(from,.00025*cos(TAU*u),v*1.46,.00025*sin(TAU*u)),uv:[u,v],a:[seed,s,0,0]}),false,true)
 const m=f.mesh(set.scent)
 m.geometry.computeBoundingSphere();m.geometry.boundingSphere.radius+=.82
 set.add(m,25)
}
function tray(brass,p,r){
 const v=r/.167
 turned(brass,p,[[0,.087],[.006,.113],[.009,.143],[.024,.167],[.027,.169],[.031,.163],[.016,.138],[.015,.143],[.014,0]].map(([h,x])=>[h*v,x*v]),0xc18842,36)
 for(const h of [.005,.023])band(brass,offset(p,0,h*v,0),v*(h>.01?.167:.093),.0037,0xfcc164,UP,36,6)
}
function taper(set,f,top,at,r,seed,s){
 const plate=offset(top,.034*s,.015,.006)
 turned(f,plate,[[0,.038],[.016,.041],[.021,.028],[.026,.018],[.035,.004]],0xb05d22,17)
 const body=set.form('powder',top,24,true),cap=set.form('coal',top,24,false)
 const end=offset(plate,s*(.021+r*.019),.293+r*.039,.011+r*.007)
 const point=x=>plate.clone().lerp(end,x)
 body.sweep([point(.1),point(.347)],.0024,0xce8c41,{rows:2,sides:7})
 body.sweep([point(.342),point(.945)],.0046,0x331b1b,{rows:3,sides:7})
 cap.sweep([point(.943),point(1.)],.00479,0xdb5937,{rows:2,sides:7})
 body.sweep([point(.969),point(1.02),offset(point(1.04),s*.004,0,.002)],v=>.0045-v*.0013,0x94817a,{rows:4,sides:8})
 incense(set,point(.955),s,seed)
}
export function worship(set){
 const {at,floor,yaw}=shrine
 const r=rand(43221)
 const brass=set.form('brass',at(0,floor,1),37,true)
 const lip=.156
 set.mat('powder',{double:true,surface:`
  vec3 grainInBowl=field(vec2(p.x+p.y*.63,p.z+p.y*.71)*681.);
  base*=.629+.738*grainInBowl.y;N=normalize(N+.069*(grainInBowl-.5));
  velvet=.36;gloss=.031;wrap=.27;
 `})
 set.mat('coal',{double:true,surface:`glow=vec3(.767,.059,.009)*(.89+.064*sin(4.5*seconds)+.13*sin(11.92*seconds));`})
 for(const s of [-1,1]){
  const centre=at(s*.784,floor+lip,1.214)
  tray(brass,centre,.139)
  spot(set,centre,.19,.83,0)
  taper(set,brass,centre,at,r(.07,.82),r(0,8),s)
  for(let i=0;i<5;i++){
   const a=-1.24+i*.61
   const x=.784*s-s*.068*cos(a),z=1.214+.069*sin(a)
   const size=i%2?.325:.41
   const q=at(x,floor+lip+.014+size*.064,z)
   relic(set,'Flower',q,yaw+r(-1.71,2.73),size,i%3?0xffae41:0xf94322,35,false)
  }
  const lamp=at(s*.413,floor+lip,1.213)
  clayLamp(set,lamp,yaw-PI/2-s*.338,.653)
  for(let k=0;k<17;k++){
   const x=s*(.25+r(-.06,.378)),z=1.321+r(-.014,.133)
   const petal=set.form('petals',lamp,27,false)
   const c=at(x,floor+lip+.002,z)
   const a=r(-3.142,3.142),size=r(.006,.016)
   petal.oval(c,[size,.0024,size*.494],r()<.34?0xe8351a:0xffbc22,{cols:8,rows:4,rotate:Q().setFromAxisAngle(UP,a)})
  }
 }
 const centre=at(0,floor+lip,1.242)
 tray(brass,centre,.18);spot(set,centre,.209,.93,0)
 const powder=set.form('powder',centre,32,false)
 for(const [x,z,height,colour] of [[-.084,-.014,.042,0xd73015],[.079,-.027,.041,0xffaf12],[0,.08,.031,0xece1c3]]){
  const rim=at(x,floor+lip+.017,1.242+z)
  turned(brass,rim,[[0,.034],[.009,.039],[.028,.057],[.036,.058],[.037,.053],[.017,.041],[.009,0]],0xd68634,25)
  band(brass,offset(rim,0,.036,0),.057,.0023,0xffc674,UP,27,6)
  turned(powder,rim,[[.032,.053],[.04,.046],[.033+height*.764,.013],[.031+height,0]],colour,22,(u,h)=>1+.045*cos(9*u*TAU+h*45))
 }
}
export function smoke(set,j,t){
 if(!set.scent)return
 if(j.part==='dusk'&&j.hero.distanceToSquared(set.land.court.centre)<144){
  const f=set.scent.uniforms
  f.call.value=t-(j.time-j.callTime)
  f.passing.value.copy(j.m.v).multiplyScalar(.184).clampLength(0,1.146)
 }else set.scent.uniforms.call.value=-100
}

