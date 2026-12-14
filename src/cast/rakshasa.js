// The same foot and hand solvers underpin all three forest creatures.
// Their balance, silhouette and timing react to what they are doing.
import * as T from 'three'
import {texture} from '../form.js'
import {V,color,sin,cos,min,max,clamp,ramp,damp,TAU,mix,PI} from '../math.js'
import {costume} from './body.js'
import {pattern,formOf} from './physique.js'
import {sleight} from './mirage.js'
import {regalia} from './regalia.js'
import {snarl} from './snarls.js'

const palette=[
 [0x43597f,0x211d37,0x1d665e,0x42ffdc],
 [0x9b3b24,0x341621,0x374268,0xff8828],
 [0x416051,0x191e1a,0x8c321f,0xffac2a]
]
let paint
export async function fitRakshasa(actor,light,variant){
 const gaze=new T.Vector2()
 const [complexion,hair,wrapColor,spark]=palette[variant].map(x=>color(x))
 let dye=null
 if(typeof window!=='undefined'){
  paint??=texture('cast/maya-body.webp',{repeat:false})
  dye=await paint
  dye.flipY=false
 }
 const alter=pattern(variant)
 let body
 const {array,rig}=await costume('rakshasa',actor.root,(kind,geo)=>{
  body=geo
  const mat=light.mat('Forest '+kind+variant,{character:true,
   double:true,values:{dye,complexion,hair,spark},
   declarations:'uniform sampler2D dye;uniform vec3 complexion,hair,spark;',
   surface:`
    vec3 loc=vec3(abs(vLocal.x),vLocal.yz);
    float palm=smoothstep(.483,.627,loc.x)*(1.-smoothstep(.891,1.14,loc.y));
    float lower=smoothstep(.341,.487,loc.y)*(1.-smoothstep(.836,.994,loc.y));
    float neckAO=smoothstep(1.122,1.293,loc.y);
    float pores=field(uv*vec2(1024.,512.)).r-.5;
    float tone=min(texture2D(dye,uv).r*2.52,1.24);
    float arm=smoothstep(.267,.386,loc.x)*smoothstep(.712,.891,loc.y);
    float leg=1.-smoothstep(.381,.437,loc.y);
    float flank=smoothstep(.076,.224,loc.x);
    float heel=1.-smoothstep(.071,.192,loc.y+.031*pores);
    float stripe=sin(loc.y*54.+loc.x*19.+loc.z*7.+pores*.143);
    float ink=smoothstep(.48,.97,stripe)*(.32+.68*noise2(loc.xy*16.));
    float chest=(1.-arm)*(1.-leg)*(1.-flank)*smoothstep(.079,.23,loc.z);
    base=mix(complexion,hair,satur(.594*heel+.49*palm+ink*(.25*arm+.28*leg+.24*flank)));
    base*=mix(vec3(1.),vec3(1.43,1.22,1.124),chest);
    base*=(.957+.18*pores)*tone;
    ao=(1.-neckAO*.46)*(1.-.24*lower);
    actor=1.;skin=1.;wrap=.237;velvet=.227;shine=32.;gloss=.072;castBias=.219;`
  })
  return new T.SkinnedMesh(formOf(geo,alter,variant),mat)
 })
 actor.b=Object.fromEntries(array.map(b=>[b.name,b]))
 const style={body,kind:variant,wrapColor,sash:color([0x791133,0x192f4c,0x58201a][variant]),
  w:[.996,.984,1.176][variant],skin:complexion,hair,muzzle:color([0xba7c64,0xd99043,0xbb6d44][variant]),
  gem:color([0x21c899,0xd94e1f,0xe68c23][variant])}
 const values={gaze,magic:0,spark}
 const expression=snarl(actor,style,light,values)
 const trim=regalia(actor,rig,light,style,alter,values)
 if(variant===0)actor.special=sleight(actor,style,actor.root.getObjectByName('rakshasa body').material,rig,trim)
 actor.face={blink:0,gx:0,gy:0,wide:0,joy:0,ask:0,open:0,pose(t,run){
  gaze.set(this.gx*.731,-this.gy*.731)
  expression(t,this,run)
 }}
 const bull=variant===2,wing=variant===1
 actor.stance=(t,dt,state)=>{
  const mode=state.intent,howl=state.roar||0,shock=state.blow||0,run=ramp(.31,3.8,state.speed||0)
  const press=bull&&mode==='rush'?1:.743*(state.scrape||0)
  const high=wing&&state.ground===false?1:0
  const lean=(bull?.223:wing?.064:.124)+.316*press+.113*run+.083*high
  actor.dip=damp(actor.dip??lean,lean,14.61,dt)
  const recoil=shock*.173,charge=actor.magic||0
  return {...state,crouch:clamp((state.crouch||0)+(.271+.093*charge)*(1-run)+.113*run*press,0,1.3),
   open:state.open??(.104+.533*howl+.14*run+.371*shock+.099*charge),
   leanIn:actor.dip-recoil-(state.leanBack||0),lookY:(state.lookY||0)+.16*press+.133*charge-.171*shock,
   wide:state.wide??(.41+.49*charge+.2*shock),joy:0,ask:.02}
 }
 actor.gesture=(s,k,arm,step,gait,t,state)=>{
  const running=gait.run,air=actor.air,call=actor.magic||0
  const shock=state.blow||0,reach=state.reach??0,rush=+(state.intent==='rush')
  const recoil=sin(PI*shock)*.056
  const claw=sin(t*3.6+s*.41),beat=cos((step.u+.061)*TAU)
  const cast=call*(.61+.28*s)
  let x=.243+.038*claw+.093*shock+.111*air
  let y=-.379+.04*claw+recoil,z=.332+.043*sin(t*4.1+s)
  if(variant===0){
   x-=.123*cast+.123*reach
   y+=.233*cast+.302*reach+.044*sin(t*5.7+s)
   z+=.115*cast+.121*reach
  }else if(wing){
   x+=.073+.182*air
   y+=.102*call+.414*air-.22*reach
   z-=.129*air+.31*call
  }else{
   x+=.035+.129*call-.126*reach+.046*rush
   z+=.143*reach-.148*rush
   y+=.287*reach-.111*rush+.114*call
  }
  if(state.openGuard){
   const open=state.openGuard
   z-=.359*open
   y-=.063*open
   x+=.044*open
  }
  // Keep the paw out until the knee has passed it on the sidestep.
  if(variant===0)x+=.111*(state.swerve||0)
  if(state.scoff){
   // A cheeky hand above the chest, an opening wing or a snorting
   // shake. The voice amplitude also drives the moving jaw.
   const show=state.scoff
   if(variant===0&&s>0){x-=.246*show;y+=show*.374;z+=.087*show}
   else if(wing){x+=.118*show;y+=.228*show;z-=.122*show}
   else{y+=.112*show;x+=.054*show}
  }
  const stagger=state.stagger||0
  if(stagger>0){
   const limb=(state.tiltAway||0)*s
   x+=.147*stagger+.131*limb
   y+=.189*stagger+.173*limb
   z-=.129*stagger+.25*limb
  }
  if(state.guardRibs){
   const guard=state.guardRibs
   const near=.5-.5*s*state.shieldSide
   // The near hand folds against the ribs as the shoulder turns in.
   // Sending it forwards here would put the knuckles in the child's face.
   x+=guard*(.087-(variant===0?.178:.274)*near)
   y+=guard*(-.09+.445*near)
   z+=guard*(.036-.074*near)
  }
  if(state.deflect){
   // Take a glancing blow on the near forearm. Keep the opposite
   // hand out in front of the ribs until the shoulders have settled.
   const load=state.deflect*(.68-.32*s*state.shieldSide)
   x-=.159*load
   y+=.433*load
   z+=.051*load
  }
  if(state.brace){
   const lead=s*(state.tiltAway||0)>0?1:0
   x+=state.brace*(.212+.109*lead)
   y-=state.brace*(.237+.211*lead)
   z+=state.brace*(.044-.087*lead)
  }
  z-=beat*running*(bull?.241:.189)
  const tucked=(state.guardRibs||0)+.72*(state.brace||0)+.51*(state.deflect||0)+.381*stagger+.391*rush+.23*(state.intent==='feint')
  const elbow=V(s*(.718+.181*call+1.314*tucked),-.889+.32*tucked,-.597+.191*tucked)
  let weight=max(.189,.926-.643*running,reach,air*.87,.69*chargeArm(call),.64*rush)
  const end=V(s*x,y,z).clampLength(.0,.554).add(arm.here)
  // Wrap the forearm around the nearer side of the child's head as
  // the two pass. Estimate the resting knuckles from the wrist in the
  // same shoulder space as the arm target. A lifted elbow can still
  // cover the ribs without trailing the fingertips across his face.
  if(state.nearFace){
   const finger=end.clone().sub(arm.here).setLength(.136)
   const gap=finger.add(end).sub(state.nearFace),d=gap.length()
   const clear=.469/actor.scale
   if(d<clear){
    const shift=ramp(clear,clear*.425,d)
    gap.x+=s*.073*shift
    gap.y+=.081*shift
    gap.z-=.072*shift
    end.addScaledVector(gap.normalize(),min(.231,clear-d)*1.046)
    elbow.x+=s*.64*shift
    weight=mix(weight,1,shift)
   }
  }
  return {weight,end,pole:elbow,curl:clamp(.349+.337*reach+.053*claw-.226*call+.247*running)}
 }
}
function chargeArm(n){return ramp(.06,.68,n)}

