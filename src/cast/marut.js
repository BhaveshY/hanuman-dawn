// The gada is a shape the wind takes in the child's hand. Movement,
// cloth, the sound cue and the trailing current share the same stroke.
import * as T from 'three'
import {V,Q,UP,Z,mix,ramp,damp,sin,cos,max,clamp,spline,bell,flat,direction,deltaAngle} from '../math.js'
import {carve,readArt} from '../world/carving.js'
import {casts,CAST} from '../film/light.js'
import {grip} from './pannier.js'
import {perform} from './counterweight.js'
import {surge,bracePalms,steady} from './monsoon.js'
import {around,centre,slant} from './wind-hand.js'

// The curled pads and the opposing thumb form a tapered, slanted opening.
const curve=(d,u)=>d.map(a=>spline(a,u))
function knots(...rows){
 return rows[0].slice(1).map((_,i)=>rows.map(r=>[r[0],r[i+1]]))
}
// The hand, the line of light and the counterbalancing arm each have
// their own arcs. The root leads the hand on the short crossing and
// trails it on the return. The third movement comes up from the earth.
const rest=[-.191,-.332,.217, -.6,.764,.26, -.098,.012,.046,.16]
const right=[-.338,.034,.127, -.735,.479,-.61, -.883,-.083,.643,.96]
const left=[.274,-.123,.311, .844,.282,-.106, .958,.053,.619,-.96]
const rays=[
 knots([0,...right],
  [.123,-.371,.054,.168, -.812,.437,-.527, -.704,-.102,.584,.886],
  [.244,-.293,.068,.296, -.977,.179,-.104, -.195,-.013,.418,.348],
  [.331,-.119,-.012,.454, -.696,.162,.613, .277,.079,.364,-.38],
  [.411,.062,-.143,.46, .014,.213,1, .798,.149,.523,-.948],
  [.517,.261,-.217,.312, .738,.129,.582, 1.095,.182,.742,-1],
  [.686,.369,-.229,.147, .954,-.184,-.271, 1.249,.106,.826,-.931],
  [.848,.361,-.14,.176, .948,.165,-.294, 1.141,.021,.755,-.947],
  [1,.28,-.109,.262, .891,.423,-.181, .865,-.054,.592,-.86]),
 knots([0,...left],
  [.161,.353,-.134,.179, .922,.169,-.437, .969,.069,.669,-.999],
  [.25,.22,-.179,.341, .986,-.083,.121, .739,.088,.646,-.862],
  [.354,.096,-.091,.461, .409,.146,.974, .38,.064,.412,-.463],
  [.425,-.071,.001,.465, -.23,.307,.921, -.217,.004,.364,.13],
  [.559,-.298,.062,.28, -.938,.306,.16, -.878,-.126,.434,.86],
  [.72,-.383,.086,.053, -.784,.424,-.529, -1.237,-.16,.461,1.],
  [.865,-.361,.042,.076, -.551,.669,-.528, -1.086,-.132,.523,.976],
  [1,-.324,-.08,.133, -.693,.683,-.237, -.812,-.063,.59,.873]),
 knots([0,-.268,-.276,.053, -.49,-.558,-.625, -.829,.073,.884,.951],
  [.177,-.259,-.309,.149, -.63,-.637,-.287, -.716,.096,1.016,.972],
  [.294,-.142,-.244,.363, -.45,-.328,.792, -.113,.088,.829,.477],
  [.402,.003,-.047,.465, -.076,.066,1, .591,.039,.488,-.484],
  [.485,.057,.146,.398, .224,.458,.896, .815,-.137,.25,-.938],
  [.614,.16,.136,.398, .526,.787,.376, 1.055,-.241,.137,-.844],
  [.742,.265,.051,.327, .642,.731,-.055, 1.111,-.221,.243,-.516],
  [.897,.316,-.089,.247, .721,.589,.258, .762,-.067,.519,-.213],
  [1,.223,-.132,.314, .651,.697,.363, .412,.023,.59,-.15]),
 knots([0,-.386,.201,.137, -.633,.639,-.431, -.674,-.201,.574,.824],
  [.178,-.387,.184,.128, -.456,.548,-.689, -.511,-.234,.447,.72],
  [.302,-.307,.221,.291, -.383,.914,.219, -.119,-.143,.319,.161],
  [.4,.009,.087,.457, -.136,.454,.886, .413,.128,.479,-.712],
  [.482,.04,-.174,.426, .182,-.034,.962, .723,.254,.819,-.938],
  [.606,.086,-.311,.312, .437,-.491,.76, .919,.203,1.04,-.9],
  [.734,.203,-.322,.216, .711,-.493,.442, 1.037,.091,.986,-.802],
  [.867,.261,-.219,.24, .855,-.124,.237, .77,.027,.749,-.611],
  [1,.233,-.146,.281, .754,.507,.342, .59,-.036,.553,-.396])
]
function blend(a,b,t){return a.map((v,i)=>mix(v,b[i],t))}
function carry(a,b,t){
 const q=blend(a,b,t)
 // Cross the body in front of the ribs. Linear interpolation between
 // opposing windups would turn the emblem through his face.
 const cross=ramp(.4,1.29,Math.abs(a[3]-b[3]))*bell(t)
 q[2]+=.214*cross
 q[5]+=.932*cross
 q[1]-=.199*cross
 return q
}
function pose(s,t){
 if(s.special)return surge(s)
 const heavy=s.charged
 const arr=rays[heavy?3:s.combo]
 if(s.phase==='arc'){
  const hit=s.contact
  let u=s.u
  let recoil=0
  if(hit){
   const gain=(s.u-hit.u)*s.duration
   if(hit.blocked){
    // A solid guard reverses the motion. The palm gives, the elbow
    // folds and the grip stays shut until the energy has died away.
    u=hit.u*(1.-.73*ramp(-.044,.167,gain))
    const recover=s.combo===1&&!heavy?[.257,-.207,.184,.731,.624,-.12,.296,-.04,.146,-.43]:rest
    const fall=blend(curve(arr,u),recover,ramp(.071,.274,gain))
    const fold=bell(gain/.19)
    fall[2]-=.092*fold;fall[1]+=.067*fold
    fall[7]-=.087*fold
    return fall
   }
   const wait=s.charged?.047:.031
   recoil=ramp(.0,.041,gain)*ramp(.143,.052,gain)
   const left=s.duration*(1-hit.u)
   const drag=wait*ramp(0,wait+.032,gain)*ramp(left,.119,gain)
   u=clamp(s.u-drag/s.duration)
  }
  const fast=curve(arr,u)
  if(hit){
   fast[2]-=.062*recoil
   fast[1]+=.014*recoil
   fast[7]-=.043*recoil
  }
  if(s.store>0)return carry(coil(s,t,s.store),fast,ramp(0,.248,s.u))
  return fast
 }
 return s.phase==='gather'?coil(s,t,s.u):curve(arr,0)
}
function coil(s,t,u){
 const a=curve(rays[s.combo],0)
 const r=sin(t*3.47),w=cos(t*3.47)
 const high=curve(rays[3],0)
 high[1]+=.032*r;high[3]+=.039*w;high[8]+=.054*w
 return carry(a,high,ramp(.008,.813,u))
}
function frame(axis,heading){
 const x=V().crossVectors(axis,heading).normalize(),z=V().crossVectors(x,axis)
 return Q().setFromRotationMatrix(new T.Matrix4().makeBasis(x,axis,z))
}
const metacarpals={L:V(.027,-.031,.051).normalize(),R:V(-.027,-.031,.051).normalize()}
// Keep the wrist supple even at maximal reach. Ease into extension, then
// carry the rest on the forearm. The light stays attached to the palm.
function balanceWrist(hand,elbow,hold){
 const along=hand.here.clone().sub(elbow.here).normalize()
 const fingers=metacarpals[hold.key].clone().applyQuaternion(hand.net)
 const flex=fingers.angleTo(along)
 if(flex<.386)return false
 const desired=.386+.433*Math.tanh((flex-.386)/.433)
 const bend=Q().setFromUnitVectors(fingers,along)
 const slip=Q().slerp(bend,hold.strength*(1-desired/flex))
 hand.quaternion.copy(elbow.net).invert().multiply(slip).multiply(hand.net)
 return true
}
function emblem(set,data){
 const gold=set.mat('emblem',{double:true,values:{votive:V()},declarations:'uniform vec3 votive;',surface:`
  float polish=1.-vA.y;
  vec3 tool=field(vLocal.xy*127.+vLocal.z*.47);
  base*=.884+.157*tool.x;
  float meridian=atan(vLocal.z,vLocal.x);
  float relief=length(vLocal.xz);
  float petal=.5+.5*cos(meridian*16.);
  float crown=abs(vLocal.y-.81);
  float shoulder=smoothstep(.531,.619,vLocal.y)*(1.-smoothstep(.963,1.05,vLocal.y));
  float swathe=1.-smoothstep(.021,.028,crown);
  float lotus=1.-smoothstep(.004,.008,abs(crown-.059-.025*petal));
  float braid=1.-smoothstep(.002,.005,abs(sin(vLocal.y*83.+meridian*2.)*.018));
  float collar=smoothstep(.16,.18,vLocal.y)*(1.-smoothstep(.47,.54,vLocal.y));
  float ruby=swathe*smoothstep(.245,.264,relief);
  base=mix(base,base*vec3(.692,.069,.083),max(.776*swathe*(1.-ruby),collar*.72*(1.-braid)));
  base+=vec3(.288,.137,.021)*(.66*lotus*shoulder+collar*braid);
  float enamel=smoothstep(.285,.418,vLocal.x*vLocal.x+vLocal.z*vLocal.z+abs(vLocal.y))*(1.-smoothstep(.33,.698,vA.x));
  base=mix(base,vec3(.666,.013,.027),.87*enamel);
  N=normalize(N+.027*(tool-.5));
  metal=vA.x*.946;gloss=.053+.347*polish;shine=24.+161.*polish*polish;
  ao=.86+.14*satur(vA.w*1.6);wrap=.184;
  float stream=sin(vLocal.y*17.-votive.z*10.)*.5+.5;
  float inlay=1.-smoothstep(.17,.61,vA.x);
  float fringe=1.-satur(dot(N,V));
  float point=smoothstep(.327,1.,vLocal.y);
  float flame=point*(.36+.513*stream+.46*inlay)*(.137+.851*fringe*fringe);
  glow=vec3(1.,.51,.116)*((.039+.046*inlay)+votive.x*flame*.89+votive.y*(.755+.316*tool.g));
  glow+=vec3(.337,.086,.01)*lotus*shoulder*(.216+votive.x);
 `,reflection:`
  env+=vec3(.18,.158,.121)+vec3(1.194,.953,.512)*pow(satur(dot(R,normalize(vec3(.58,.181,-.37)))),26.);
 `})
 const bead=casts(new T.Mesh(carve(data),gold),CAST)
 bead.name='Vayu • wind in the palm'
 bead.visible=false;set.scene.add(bead)
 return bead
}
export class Marut {
 constructor(set){
  this.set=set;this.light=V();this.p=V();this.q=Q();this.visible=false;this.tip=V();this.base=V()
 }
 async load(){
  const data=await readArt(this.set,'marut')
  if(data)this.model=emblem(this.set,data)
  return this
 }
 prepare(state,j,actor,t,dt){
  this.hold=null;this.pair=null
  const w=j.arts,s=w?.stroke,trial=j.trial
  if(!w?.free){this.motion=null;this.feet=null;this.prev=null;this.brace=0;return}
  const elapsed=j.time-w.hurtAt
  const shudder=bell(elapsed/.304)
  const heed=trial?.live&&(!trial.done||s?.special&&s.u<.877)
  const last=w.last
  const defend=trial?.live?ramp(.012,.173,trial.time-trial.shieldAt)*ramp(.682,.282,trial.time-trial.shieldAt):0
  if(!w.presence&&!heed&&!shudder){this.motion=null;this.prev=null;this.brace=0;return}
  // Track the moving shoulder line. A runner about to pass to the side
  // should not provoke a flinch. This only changes the pose, never input
  // timing, foot speed or the result of an encounter.
  let meet=0
  if(heed&&(trial.mode==='rush'||trial.mode==='dart')&&!s){
   const b=trial.enemy,d=direction(b.p,j.hero)
   const range=flat(j.hero,b.p)
   const line=deltaAngle(b.yaw,d),off=deltaAngle(j.m.yaw,d+Math.PI)
   const reach=trial.kind===2?2.16:1.647
   meet=ramp(reach+2.108,reach,range)*ramp(1.37,.464,Math.abs(sin(line)*range))*
    ramp(.251,1.16,cos(line)*range)*ramp(1.411,.392,Math.abs(off))*
    ramp(.97,.51,Math.abs(b.p.y-j.hero.y))
  }
  const lastBrace=this.brace||0
  const brace=this.brace=damp(lastBrace,meet,meet>lastBrace?24:9.66,dt)
  let a=rest
  const run=ramp(.23,5.1,j.m.speed),swing=sin(actor.phase*Math.PI*2||0)*run
  const guardPhase=t*4.697
  const lift=.5+.5*sin(guardPhase)
  const alert=heed?ramp(.225,.593,trial.time)*ramp(6.915,1.486,trial.distance):0
  const low=[-.201-run*.044,-.326+.041*run+.035*swing,.204+swing*.074,
   -.581,.784,.231+swing*.152, -.087,.011,.077,.124]
  const guard=blend(low,[-.149-.035*run,-.197+.036*lift+.046*swing,.167+swing*.061+.023*lift,
    -.676+.093*lift,.712,-.186+.119*lift+swing*.147, -.359+.047*lift,.081+.044*lift,.22+.051*lift,.438+.058*lift],alert)
  if(last&&j.time-last.ended<.39)a=carry(pose(last,t),guard,ramp(0,.358,j.time-last.ended))
  else a=guard
  if(s){
   if(s.special)a=carry(this.startPose||this.prev||a,pose(s,t),ramp(.0,.097,s.u))
   else if(s.phase==='draw'){
    const u=ramp(-.044,1.138,s.u)
    a=carry(this.prev||a,pose(s,t),u)
   }else a=pose(s,t)
  }
  if(s&&s.aimHeight){
   const high=s.aimHeight*ramp(.115,.374,s.u)*ramp(.717,.458,s.u)*
    (s.contact?.blocked?ramp(.179,0,(s.u-s.contact.u)*s.duration):1)
   if(s.phase==='arc'){
    a[1]+=.462*high
    a[4]+=1.172*high
   }
  }
  const counter=s?.phase==='arc'&&s.combo===1&&!s.charged
  const returning=counter?ramp(.161,.338,s.u)*ramp(.586,.451,s.u):0
  if(returning){
   // Pass below the muzzle before the wrist turns over. Let the
   // ornament rise independently rather than hauling the elbow up.
   a[1]-=.106*returning
   a[2]-=.016*returning
   a[4]+=.208*returning
  }
  if(!s?.special)this.startPose=a
  if(s?.phase!=='draw')this.prev=a
  const special=s?.special?s.u:-1
  const weight=ramp(.05,.95,w.presence)*ramp(-.012,.154,j.time-(w.invoked??-1))
  const twist=weight*a[6]*(1-.193*run)
  this.motion={a,weight,t,defend,run,twist,shudder,brace,special,alert,returning,
   unfold:counter?ramp(.268,.138,s.u):0}
  // Make space for a high shoulder before the arc reaches his cheek.
  // The head inclines as the arm rises and recovers after the wrist.
  const sweeping=s?.phase==='arc'&&!s.special?ramp(.013,.247,s.u)*ramp(.955,.733,s.u):0
  const high=max(ramp(.092,.315,s?.aimHeight||0),ramp(.097,.257,a[1]))
  state.shoulderRoom=sweeping*weight*high*ramp(-.173,.069,a[1])
  this.motion.sweeping=sweeping
  state.monsoon=special
  state.balanceTail=weight;state.counterTurn=twist
  state.keepGround=heed&&trial.mode!=='stir'&&j.m.ground
  const stop=ramp(1.42,.09,j.m.speed)*(j.m.ground?1:0)
  const open=heed?ramp(.225,.593,trial.time)*stop:0
  // Sink more as the wind gathers. Transfer weight to the leading
  // foot with the gust and let the hips recover after the shoulders.
  const sink=stop*weight*(a[8]+.048+.036*alert)
  const forward=s?.phase==='arc'?bell((s.u-.192)/.781):0
  const transfer=special>=0?.051*bell((special-.578)/.348)-.057*bell(special/.197):.064*forward-.04*w.charge
  state.weightShift=open*(transfer-.032*shudder-.039*brace+.019*cos(guardPhase))
  state.arcTwist=twist-.088*open-.231*brace
  state.crouch=max(state.crouch||0,max(.128*open+a[8]*weight,sink+.091*open)+max(shudder*.348,defend*.319,brace*.276))
  state.leanIn=(state.leanIn||0)+a[7]*weight+.067*open-.207*shudder-.11*defend+.179*brace
  perform(this,state,j,actor,dt,s,a,twist,weight,alert)
  if(heed){
   const b=trial.enemy,d=direction(j.hero,b.p)
   const range=flat(j.hero,b.p)
   const watch=clamp(deltaAngle(j.m.yaw,d),-1.11,1.11)
   state.lookX=watch;state.lookY=Math.atan2(j.hero.y+.992-b.p.y-(trial.form.eye-.115-.278*+(trial.mode==='stagger')),range+.07)
   state.lookY=max(-.531,state.lookY)+.204*brace+.356*state.tuck
   if(special>=0){
    if(s.contact){
     const beat=j.time-s.contact.now
     state.leanIn-=.121*ramp(.007,.039,beat)*ramp(.222,.119,beat)
    }
    state.leanIn-=.172*ramp(.537,.669,special)*ramp(.823,.741,special)
    state.lookY=mix(state.lookY,.126,ramp(.006,.086,special)*ramp(.307,.196,special))*
     (1.-.799*ramp(.221,.34,special)*ramp(.946,.811,special))-.142*bell((special-.628)/.228)
    state.lookX*=1-.841*ramp(.001,.117,special)*ramp(.984,.862,special)
   }
   state.gazeX=watch*.28;state.gazeY=-.16*state.lookY+.116*state.tuck
   state.joy=.089+.24*trial.counter;state.ask=.124+shudder*.66
   state.blink=max(state.blink||0,.79*bell(elapsed/.146))
   state.open=max(.026,.19*shudder,.13*defend,s?.phase==='arc'?.214*bell(s.u):0)
  }
 }
 attach(state,hero){
  const m=this.motion
  if(!m)return
  const {a,weight,t,defend,run,twist,shudder,brace}=m
  const {b,root}=hero
  const shoulder=s=>b.chest.here.clone().add(b['shoulder'+s].home.clone().add(b['upperArm'+s].home).applyQuaternion(b.chest.net))
  const world=p=>root.localToWorld(p)
  if(weight>.0001){
   const hand=shoulder('R').add(V(a[0],a[1]+.119*shudder,a[2]))
   const axis=V(a[3],a[4],a[5]).normalize()
   const guide=V(a[0]*1.2,-.26+a[1]*.476,a[2]+.266)
   const q=root.quaternion.clone().multiply(frame(axis,guide))
   const blend=q.clone().multiply(slant.clone().invert())
   const hold=this.hold=grip({p:world(hand),q:blend},'wind','R',V(),Z,UP,weight,.83)
   hold.at=centre;hold.relax=balanceWrist;hold.fingers=around
   hold.pole=V(-1.183+.061*twist,-1.34+.076*twist,-.174-.431*max(0,a[0]))
   hold.pole.x-=.475*m.returning
   hold.pole.y-=.53*m.returning
   if(m.special<0&&a[1]>.024)hold.extension=1-.075*ramp(.024,.18,a[1])
   this.relative=hold.rotation.clone().invert().multiply(q)
   state.gripPoints={...state.gripPoints,R:hold}
  }
  const shield=max(brace,shudder)
  if(shield>.001&&weight<.0001){
   const hand=shoulder('R').add(V(.078-.162*shudder,-.097+.037*shudder,.298+.027*brace))
   const hold=grip({p:world(hand),q:root.quaternion},'wind','R',V(),V(.519,.675,.336),V(.63,-.51,.059),shield,.401)
   hold.relax=balanceWrist
   hold.pole=V(-.571,-.926,-.376)
   state.gripPoints={...state.gripPoints,R:hold}
  }
  const assist=max(defend,weight*(1-.63*run*(m.special<0?1-m.sweeping:0)),shield)
  if(assist>.001){
   const balance=a[9]
   const reach=V(.193-.158*balance,-.256+.244*Math.abs(balance),.201+.184*balance)
   if(m.special>=0&&m.special<.152)reach.lerp(V(.239,-.098,.214),ramp(.152,.1,m.special))
   const cross=m.sweeping*ramp(-.021,.239,a[0])
   const press=max(shield,defend)*(1.-.938*cross)
   const watch=m.alert*ramp(.187,.036,a[0])*ramp(.971,.12,run)*ramp(.631,.044,Math.abs(balance-.438))
   reach.lerp(V(.116+.117*twist,-.046+.041*sin(t*4.697+.86),.368+.054*cos(t*4.697)),watch*.87)
   if(a[0]>.083&&m.special<.157)reach.lerp(V(.282,-.141,-.239),ramp(.083,.287,a[0])*ramp(.157,-.049,m.special))
   reach.lerp(V(.034+.122*shudder,.034+.078*shudder,.455-.054*shudder),press)
   // A running follow-through still needs its counterbalancing arm.
   // Keep the free forearm on its own side as the torso winds across.
   reach.x+=m.unfold*.217+.195*cross
   reach.y-=.121*cross
   reach.z-=m.unfold*.143
   reach.y+=m.unfold*.083
   const p=world(shoulder('L').add(reach))
   const q=root.quaternion.clone().multiply(Q().setFromAxisAngle(UP,.46*(1-defend))).multiply(Q().setFromAxisAngle(V(1,0,0),-.34-.964*defend))
   const out=grip({p,q:root.quaternion},'wind','L',V(),V(.081,.964,.418),V(-1,.03,.146),1)
   const other=grip({p,q},'wind','L',V(),Z,UP,assist,.064+.353*(1-press))
   other.rotation.slerp(out.rotation,press)
   other.relax=balanceWrist
   other.pole=V(.682,-.916,-.462)
   state.gripPoints={...state.gripPoints,L:other}
  }
  if(m.special>=0)bracePalms(hero,state,this)
 }
 finish(hero,j,t){
  if(this.pair)steady(hero,this)
  this.place(hero,j,t)
 }
 place(hero,j,t){
  const hold=this.hold,g=this.model
  const visible=this.visible=!!hold&&hold.strength>.012
  if(g)g.visible=visible
  if(!visible)return
  const w=j.arts
  this.p.copy(hero.local('handR',centre.clone()))
  this.q.copy(hero.b.handR.getWorldQuaternion(Q())).multiply(this.relative)
  const appear=ramp(.042,.964,hold.strength)
  const scale=.507*appear
  this.base.copy(this.p).addScaledVector(UP.clone().applyQuaternion(this.q),.193*scale)
  this.tip.copy(this.p).addScaledVector(UP.clone().applyQuaternion(this.q),1.027*scale)
  this.light.set(w.charge,(1-appear)*.842+.29*bell((j.time-w.lastPulse)/.204),t)
  if(!g)return
  g.position.copy(this.p);g.quaternion.copy(this.q);g.scale.setScalar(scale)
  g.material.uniforms.votive.value.copy(this.light)
 }
}
