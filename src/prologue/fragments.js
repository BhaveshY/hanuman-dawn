// Fibres, strips of painted hide and the marigolds already scattered
// on the threshold. Each gets its own slow tumble and time of release.
import * as T from 'three'
import {sin,cos,PI,TAU,rand,ramp} from '../math.js'
import {contact,breach} from './cues.js'
import {centre} from './scrim.js'
import {flash} from './scenery.js'

function strips(uniforms){
 const r=rand(27),position=[],coord=[],index=[],ribbon=[],motion=[],turn=[],uv=[]
 const steps=9
 for(let i=0;i<122;i++){
  const petal=i>=82
  const thin=i<35
  const width=petal?r(.007,.019):thin?r(.0006,.0023):r(.011,.041)
  const length=petal?r(.026,.046):thin?r(.118,.405):r(.057,.241)
  const a=i*2.39996+r(-.336,.353)
  const x=cos(a),y=sin(a)
  const start=position.length/3,phi=r(0,TAU)
  const delay=petal?r(.002,.191):r(.284,.539)
  const life=petal?r(.58,1.372):r(1.002,2.337)
  const w=r(3.21,6.434),v=r(0,1),p=r(-.4,.74)
  const sx=.5+.321*x,sy=.5+.472*y
  const tip=r(-.482,.482),hz=r(3.43,9.17),colour=r(0,1)
  for(let k=0;k<=steps;k++){
   const u=k/steps,t=u-.5
   const gap=petal?sin(u*PI)**.682:thin?1.-.441*u:
    (.529+u*.653+(u<.1?-.136:0))*r(.64,1.286)
   for(const sign of [-1,1]){
    const f=t+tip*(1-u)*sign*.229
    position.push(width*gap*sign,length*f,r(-1,1)*width*(thin?.104:.278))
    coord.push(sign,u,petal?2:thin?0:1,colour)
    motion.push(x,y,w,v)
    ribbon.push(delay,life,p,phi)
    turn.push(hz,tip)
    uv.push(sx+sign*width*.236*x-length*t*y,sy+sign*width*.421*y+length*t*x)
   }
   if(k===steps)continue
   const b=start+2*k
   index.push(b,b+2,b+1,b+1,b+2,b+3)
  }
 }
 const g=new T.BufferGeometry()
 for(const [name,arr,size] of [['position',position,3],['cord',coord,4],['motion',motion,4],['ribbon',ribbon,4],['turn',turn,2],['uv',uv,2]]){
  g.setAttribute(name,new T.Float32BufferAttribute(arr,size))
 }
 g.setIndex(index)
 const m=new T.ShaderMaterial({uniforms,side:T.DoubleSide,forceSinglePass:true,
  vertexShader:`
   uniform float now,ground,soften;
   uniform vec3 start;
   attribute vec4 cord,motion,ribbon;
   attribute vec2 turn;
   varying vec4 detail;
   varying vec2 woven;
   varying float shade;
   mat2 rot(float a){float c=cos(a),s=sin(a);return mat2(c,s,-s,c);}
   void main(){
    bool petal=cord.z>1.5;
    float t=(petal?ground:now)-ribbon.x;
    float light=smoothstep(.0,.046,t)*(1.-smoothstep(.59,1.,t/ribbon.y));
    if(light<.001){gl_Position=vec4(3.,3.,1.,1.);return;}
    float a=ribbon.w,f=motion.w,hz=turn.x;
    float h=max(.0,t);
    float lapse=h;
    vec3 loc=vec3(0.);
    if(petal){
     float fly=1.-exp(-t*2.12);
     float reach=.22+.312*f+fly*(.41+f*.79);
     float lift=.34+.316*(1.-f);
     float liftAge=t/lift;
     float height=liftAge<1.?1.758*lift*liftAge*(1.-liftAge):.352*lift*max(.0,sin((liftAge-1.)*7.621))*(1.-smoothstep(1.,1.415,liftAge));
     loc=vec3(motion.x*reach,.0195+height,motion.y*reach);
     lapse=min(.72,h);
    }else{
     float launch=1.-exp(-h*12.);
     lapse=.31*launch+.277*h+.313*smoothstep(1.287,2.181,h);
     float reach=.052+(motion.z*.548+.876)*(lapse+.052);
     vec2 push=motion.xy*reach;
     loc=start+vec3(push.x,push.y+.19*lapse-2.67*lapse*lapse,-.027-(.472+1.754*f)*lapse);
     loc+=vec3(cos(7.*lapse+a),sin(6.7*lapse+a),cos(8.7*lapse+a))*.171*launch;
    }
    vec3 q=position;
    float fold=cos(hz*lapse+a+cord.y*4.44);
    q.xz=rot(fold*.89)*q.xz;
    q.z+=q.y*(.879*fold+turn.y);
    q.xy=rot(a+lapse*hz)*q.xy;
    q.yz=rot(a*3.2+lapse*(2.*hz-11.33))*q.yz;
    q.xz=rot(.52*a-3.815*lapse)*q.xz;
    if(petal)q.y*=1.-.828*smoothstep(.443,.751,lapse);
    vec4 projected=projectionMatrix*viewMatrix*vec4(loc,1.);
    vec2 gap=projected.xy/projected.w;
    float away=smoothstep(.083,.32,length(gap));
    float size=light*mix(.48,1.,soften)*smoothstep(.24,.69,projected.w)*mix(.38,1.,away);
    loc+=q*size;
    gl_Position=projectionMatrix*viewMatrix*vec4(loc,1.);
    woven=uv;
    detail=cord;
    shade=.609+.23*fold+.67*pow(max(.0,cos(a*.36+fold*2.48+lapse*hz)),7.);
   }
  `,
  fragmentShader:`
   uniform sampler2D hidePrint;
   varying vec4 detail;
   varying vec2 woven;
   varying float shade;
   void main(){
    vec3 warm=vec3(1.,.51,.132);
    vec3 c=warm;
    if(detail.z<.5)c=vec3(1.51,.811,.372);
    else if(detail.z<1.5){
     vec3 sheet=texture2D(hidePrint,woven).rgb;
     c=mix(sheet*sheet*vec3(1.53,.877,.37),warm,.176);
     c+=smoothstep(.79,.981,abs(detail.x))*warm*.641;
    }else{
     c=mix(vec3(.94,.156,.016),vec3(1.85,.913,.056),detail.w);
     c*=.77+.225*sin(2.84*detail.y);
    }
    gl_FragColor=vec4(c*shade,0.);
   }
  `})
 const fragments=new T.Mesh(g,m)
 fragments.name='Lit silk and petals';fragments.frustumCulled=false
 return fragments
}

function flecks(uniforms){
 const r=rand(961),position=[],time=[],form=[]
 for(let i=0;i<1191;i++){
  const landing=i>=524
  const powder=i>972
  const a=i*2.39996+r(-.22,.22)
  position.push(cos(a),sin(a),r(0,1))
  time.push(landing?r(.0,.151):r(.076,.29),r(.69,2.357),r(.5,1.77),r(0,1))
  form.push(powder?2:landing?1:0,r(0,6.28),r(.004,.023)*(powder?9:1))
 }
 const g=new T.BufferGeometry()
 g.setAttribute('position',new T.Float32BufferAttribute(position,3))
 g.setAttribute('phase',new T.Float32BufferAttribute(time,4))
 g.setAttribute('grain',new T.Float32BufferAttribute(form,3))
 const m=new T.ShaderMaterial({uniforms,transparent:true,blending:T.AdditiveBlending,depthWrite:false,
  vertexShader:`
   uniform float now,ground,soften,resolution;
   uniform vec3 start;
   attribute vec4 phase;
   attribute vec3 grain;
   varying vec3 tint;
   void main(){
    float t=(grain.x>.5?ground:now)-phase.x;
    bool mist=grain.x>1.5;
    float h=mist?t*.92:t;
    float u=h/phase.y;
    if(u<0.||u>=1.){gl_Position=vec4(3.,3.,1.,1.);gl_PointSize=1.;return;}
    float w=phase.w,k=phase.z,a=grain.y;
    vec3 p;
    float glow=smoothstep(0.,mist?.108:.038,h)*(1.-smoothstep(.376,.994,u));
    if(grain.x>.5){
     float d=.19+w*.274+k*(1.-exp(-t*(mist?2.459:1.559)));
     float airborne=t/(.343+.577*position.z);
     float y=mist?.077+w*.237*t:max(0.,(1.-airborne)*airborne*2.09*position.z);
     if(!mist)glow*=1.-smoothstep(.87,1.,airborne);
     p=vec3(position.x*d,.015+y,position.y*d);
     p.x+=sin(7.*h+a)*.078;
     tint=mist?vec3(.023,.011,.003):vec3(1.94,.974,.213)*(.37+.54*w);
    }else{
     float rush=1.-exp(-h*9.16);
     float beat=.316*rush+.259*h+.191*smoothstep(1.38,1.946,h);
     float d=k*(.211+beat*2.45);
     p=start+vec3(position.xy*d,-beat*(.682+2.55*position.z));
     p.y+=.216*beat-2.4*w*beat*beat;
     p+=vec3(cos(a+beat*10.),sin(a+beat*10.),sin(a+beat*7.))*.068*rush;
     tint=mix(vec3(2.99,1.23,.161),vec3(3.22,2.38,1.08),w);
    }
    vec4 q=projectionMatrix*viewMatrix*vec4(p,1.);
    float d=resolution*grain.z/max(.138,q.w);
    gl_PointSize=clamp(d,1.,mist?128.:36.);
    tint*=glow*min(d*1.65,1.)*soften*smoothstep(.137,.683,q.w);
    gl_Position=q;
   }
  `,
  fragmentShader:`
   varying vec3 tint;
   void main(){
    vec2 d=gl_PointCoord*2.-1.;
    float r=dot(d,d);
    gl_FragColor=vec4(tint,exp(-r*3.52)*(1.-smoothstep(.46,1.,r)));
   }
  `})
 const points=new T.Points(g,m);points.name='Light in the fibres';points.frustumCulled=false;points.renderOrder=47
 return points
}
export class Burst{
 constructor(film,house){
  this.film=film
  this.u={now:{value:0},ground:{value:0},start:{value:centre},hidePrint:house.loom.u.hidePrint,
   soften:{value:1},resolution:{value:810}}
  this.group=new T.Group();this.group.name='Son of the Wind'
  this.group.add(strips(this.u),flecks(this.u))
  this.group.visible=false;film.scene.add(this.group)
 }
 draw(time,reduced=false){
  const u=time-breach,h=time-contact
  const amt=reduced?.477:1
  const flashLight=flash(time,breach+.336,.516)
  this.film.light.u.veilLight.value.set(
   (.517*ramp(-1.849,-1.51,u)*ramp(1.37,.632,u)+.78*ramp(-.16,.33,u)*ramp(2.681,1.34,u)+.85*flashLight)*amt,
   .743*ramp(-.19,.084,h)*ramp(1.521,.321,h)*amt,0)
  this.group.visible=u>=.003&&h<2.127
  this.u.now.value=u;this.u.ground.value=h
  this.u.resolution.value=this.film.sceneTarget.height
  this.u.soften.value=amt
 }
 hide(){
  this.film.light.u.veilLight.value.set(0,0,0)
  this.group.visible=false
 }
}
