import {V,PI,sin,cos,max,ramp,mix,bell} from '../math.js'
import {performLine} from '../play/dialogue.js'
import {attachCloth} from './seam.js'
import {Skyward,restYaw,greetingFeet} from './skyward.js'
import {paperShot,height,centre} from './scrim.js'
import {contact,breach,home,recovery} from './cues.js'
import {flash} from './scenery.js'
import {release,lip,leap,momentum} from './spring.js'

import {interpolate} from './curve.js'
export {interpolate}

// The last phase of the landing has two clocks. Support follows the
// weight transfer from one foot to the other. The gaze, breath, prayer
// and voice have their own beats, so nothing waits in a frozen pose.
const stand=[
 [0,0],[.09,.09],[.124,.124],[.21,.154],[.394,.166],
 [recovery.gather,.181],[.689,.221],[.86,.309],[1.106,.439],
 [1.209,.481],[1.433,.63],[recovery.stand,.71],[1.701,.814],
 [recovery.raise,.86],[2.329,1.083],[recovery.join,1.408],
 [3.839,2.104],[4.54,2.431],[5.385,2.668],[5.929,2.864],
 [home-contact,3.344],[home-contact+1,4.344],[home-contact+3.1,6.444]
]
export function recoveryTime(t){
 const elapsed=t-contact
 return elapsed<.09?t:contact+interpolate(stand,elapsed)[0]
}
const title=paperShot()
const before=[
 // Time, hips suspended behind the shadow screen, yaw and pitch.
 // The arms load, bend to draw him through, then let him fall.
 [-2.47,.468,1.571,7.755,3.368,.284],
 [-2.021,.336,1.388,2.69,3.184,.059],
 [-1.76,.217,1.39,1.753,3.149,.038],
 [-1.521,.193,1.355,1.545,PI,.044],
 [-1.19,.186,1.359,1.532,PI,.024],
 [-.867,.19,1.34,1.516,PI,-.013],
 [-.543,.204,1.376,1.495,PI-.022,.029],
 [-.28,.222,1.404,1.433,PI-.039,.021],
 [0,.193,1.421,1.373,PI,.055],
 [.142,.17,1.398,1.315,PI+.049,.086],
 [.233,.158,1.359,1.244,PI+.087,.116],
 [release,...lip.toArray(),PI+.112,.148],
 [.469,.123,1.308,1.04,PI+.123,.105],
 [.707,.101,1.122,.81,PI+.073,.103],
 [.942,.071,.904,.58,PI-.035,.12],
 [1.223,.022,.415,.216,2.908,.078],
 [1.4,0,0,0,2.773,0],
 [1.808,0,0,0,2.721,0],
 [1.914,0,0,0,restYaw,0],
 [2.748,0,0,0,restYaw,0]
]
const track=[
 // t, camera, aim, angle of view, aperture, roll
 [-2.423,...title.from.toArray(),...title.at.toArray(),title.fov,0,0],
 [-2.14,.193,2.31,-.627,.193,2.31,1.255,44.611,0,0],
 [-1.703,.177,2.256,.006,.193,2.225,1.255,34.03,1.13,-.016],
 [-1.238,.174,2.204,.228,.187,2.24,1.262,32.96,2.136,.01],
 [-.86,.236,2.176,.176,.182,2.215,1.287,32.174,1.918,.016],
 [-.514,.281,2.35,-.197,.191,2.192,1.29,33.573,1.638,.012],
 [-.117,.268,2.605,-.805,.193,1.94,1.364,39.385,1.69,-.011],
 [.158,.167,2.719,-1.167,.194,1.794,1.256,39.96,1.619,-.007],
 [.329,-.084,2.63,-1.261,.133,1.767,1.156,39.924,1.757,.012],
 [.546,-.462,2.426,-1.321,.112,1.742,.99,39.716,2.271,.021],
 [.782,-.754,2.084,-1.522,.077,1.692,.763,39.525,2.467,.022],
 [.998,-.873,1.623,-1.787,.035,1.432,.571,39.628,1.893,.018],
 [1.231,-.637,.831,-2.158,.028,.991,.203,39.956,1.384,-.009],
 [1.343,-.344,.535,-2.189,.031,.714,.109,40.032,1.018,-.015],
 [1.42,-.137,.327,-2.141,.048,.571,.015,40.26,.822,-.015],
 [1.537,.108,.188,-1.716,.067,.385,-.026,39.105,1.216,-.008],
 [1.665,.296,.233,-1.663,.06,.399,-.049,38.431,1.391,.005],
 // Follow the centre of the child until the last heel settles.
 // Ease in on his face as the hands rise, after the shift in weight.
 [1.888,.472, .497,-2.066,.018,.562,-.042,39.162,1.675,.008],
 [2.167,.518,.681,-2.11,.024,.593,-.04,38.788,2.281,0],
 [2.524,.462,.858,-1.907,.016,.723,-.047,37.762,3.719,0],
 [3.025,.327,.974,-1.392,.001,.893,-.029,35.87,4.79,0],
 [3.909,.265,1.006,-1.293,.034,.914,-.04,34.112,5.837,0],
 [5.232,.456,1.045,-1.123,.041,1.022,-.051,35.21,6.1,0]
]
export function trajectory(t){
 const u=recoveryTime(t)-breach
 const [x,y,z,yaw,bend]=interpolate(before,u)
 return {p:u<release?V(x,y,z):leap(u),yaw,bend}
}
export function shot(g,t){
 const a=g.camera.title(g.elapsed),reduced=!g.options.motion
 if(t<5){
  const u=ramp(.113,2.827,t)
  const lean=u*(reduced?.21:1)
  a.from.lerp(V(.38,1.095,-.82),lean)
  a.at.lerp(V(.137,1.071,-.011),lean)
  a.focus=a.from.distanceTo(V(.04,1.06,-.124))
  a.fov-=2.2*lean
  return a
 }
 const u=recoveryTime(t)-breach
 const [x,y,z,c,h,b,fov,iris,roll]=interpolate(track,u)
 const k=ramp(home-.613,home+1.904,t)
 const j=trajectory(t)
 const weight=reduced?.654*ramp(0,.558,u)*ramp(2.488,1.058,u):0
 const land=flash(t,contact+.059,.098)
 const from=V(x,y-.04*land,z).lerp(j.p.clone().add(V(-1.309,.78,-1.914)),weight).lerp(a.from,k)
 const settle=ramp(.844,1.431,u)*ramp(2.252,1.648,u)
 const at=V(c,h-.048*land,b).lerp(j.p.clone().add(V(0,.718-.246*settle,0)),weight).lerp(a.at,k)
 const eye=j.p.clone().add(V(.095,.963,-.188))
 const focus=mix(mix(from.distanceTo(at),from.distanceTo(eye),ramp(.27,.55,u)*ramp(1.235,.876,u)),a.focus,k)
 let frame=fov
 if(u<-.862){
  // On a very tall viewport a wide field of view used to expose the
  // floor, then hide it again on the push in. Use the real lower hem
  // to constrain the lens until he brings the tear towards us.
  const scale=max(1,1.4/g.camera.view.aspect)
  const half=Math.min(Math.tan(fov*PI/360),height*.5/(scale*(centre.z-from.z)))
  frame=mix(2*Math.atan(half)*180/PI,fov,ramp(-1.332,-.862,u))
 }
 return {from,at,fov:mix(frame,a.fov,k),iris:mix(iris,a.iris,k),focus,roll:reduced?0:roll}
}

export class Entrance{
 constructor(time,line){
  this.time=time;this.line=line
  if(time>60)Object.assign(this,trajectory(time))
 }
 perform(state){
  const t=this.time
  if(t>60){
   const support=recoveryTime(t),u=support-breach,h=support-contact
   const age=t-contact,c=recovery
   const down=ramp(-.104,.097,h)*ramp(.573,.183,h)
   const brace=ramp(-.339,-.024,h)*ramp(.104,-.055,h)
   const hold=ramp(c.gather,c.stand,age)*ramp(c.release+.283,c.open-.09,age)
   const prayer=ramp(c.raise,c.join,age)*ramp(c.release,c.open,age)
   const nod=ramp(c.bow,c.low,age)*ramp(c.upright,c.lift,age)
   const notice=ramp(c.turn,c.turn+1.427,age)
   const greet=ramp(c.turn+.136,c.turn+1.302,age)
   const transfer=ramp(.145,.327,h)*ramp(.603,.371,h)
   const shift=ramp(-.082,.159,h)*ramp(.52,.269,h)
   const gather=ramp(.226,.59,age)*ramp(1.366,.78,age)
   const breath=ramp(1.351,2.341,age)*ramp(3.454,2.64,age)
   const lookFace=bell((u-.284)/.883)
   const wind=ramp(.119,-.296,h)
   const load=bell((u+.03)/.331)
   const drive=ramp(.129,.347,u)*ramp(.673,.399,u)
   const tuck=ramp(.328,.643,u)*ramp(1.183,.795,u)
   const falling=ramp(.648,1.106,u)*ramp(.12,-.15,h)
   const watch=ramp(4.434,5.491,h)
   const head=-.058+.049*load+.408*lookFace+.391*falling+.532*down+.292*brace+.617*nod-.228*gather-.062*breath
   if(h<.71)state.skyward=new Skyward(support,this.yaw)
   else state.arrival=greetingFeet
   attachCloth(state,u)
   const throwWide=ramp(.034,.719,u)
   const catchHold=ramp(-2.299,-1.796,u)*(1-throwWide)
   const pull=bell((u+1.008)/1.316)
   const strain=ramp(-1.162,-.482,u)*ramp(.271,-.027,u)
   if(watch<1){
    Object.assign(state,{
     ground:h>=0,vy:momentum(u).y*ramp(release-.112,release,u)*ramp(.102,-.019,h),
     flightBend:this.bend+.071*falling+.491*down+.188*brace,
     leanIn:mix(.159*nod+.13*down-.041*breath+.055*transfer+.186*brace+.062*load+.078*drive+.129*tuck+.062*falling,0,watch),
     crossStep:(state.skyward?.offset.x||0)+.042*transfer-.012*shift,drive:(state.skyward?.offset.z||0)+.072*shift+.027*transfer,
     arcTwist:.038*load+.121*drive-.109*tuck+.072*falling+.027*down-.133*transfer,
     turn:-.128*lookFace,perch:greet,tuck,roll:.529*down+.118*brace+.041*tuck-.114*transfer,crouch:1.809*down+.07*hold+.115*load,
     gesture:greet>.001?'curious':'',amount:.289*greet,prayer,nod,quietTail:hold,
     ask:.213+.093*breath+.224*gather+.473*lookFace+.652*notice-.57*watch-.107*strain,
     wide:.314+.483*wind-.301*nod-.63*strain,joy:mix(.813+.186*lookFace-.627*down-.314*nod-.646*strain,.644,notice),
     open:.146+.093*gather-.096*hold+.135*breath+.341*lookFace-.092*nod+.214*pull+.279*flash(u,.316,.329),attending:1,
     lookX:mix(-.062-.076*lookFace-.189*down,-.312,notice)+catchHold*(.067+.142*cos(u*5.31)),
     lookY:mix(head,.144,notice)+catchHold*(.284-.196*ramp(-1.068,-.32,u)),gazeX:mix(.058+.024*lookFace,-.14,notice)-.125*catchHold*cos(5.41*u),gazeY:mix(.013+.178*gather+.071*breath-.165*lookFace-.219*falling-.144*tuck,-.078,notice),
     resolve:.94*strain,effort:.754*strain,crooked:.53*flash(u,.352,.479),
     squint:.373*pull,blink:max(flash(t,contact+.049,.107),flash(t,breach-.41,.103),flash(age,1.493,.114),flash(age,c.turn-.051,.126),.949*nod)})
   }
  }else{
   const tell=ramp(.267,1.223,t)
   state.ask=.51+.4*tell
   state.lookX=mix(state.lookX,.25,tell)
   state.lookY=mix(state.lookY,-.174,tell)+.087*flash(t,2.341,.227)
   state.gazeX=mix(state.gazeX,.097,tell);state.gazeY=mix(state.gazeY,.044,tell)
   state.attending=1;state.blink=flash(t,.345,.129)
   state.wide=.441+.423*tell
  }
  if(this.line)performLine({time:t,dialogue:{live:this.line}},'Hanuman',state)
 }
 wings(wing){
  const {root:o,lamp}=wing
  const t=this.time
  if(t>60&&t<home-.487){
   o.visible=false;lamp.set(1e4,0,0);return
  }
  if(t>60){
   const u=ramp(home-.487,home+1.784,t)
   o.position.add(V(.673,.513,-.714).multiplyScalar(1-u))
   o.position.y+=.179*bell(u*1.711)
   o.rotation.y+=.64*(1-u)
   for(let i=0;i<2;i++)wing.wings[i].rotation.z+=(i?-1:1)*.86*sin(t*34)*(1-u)
   o.scale.multiplyScalar(ramp(home-.487,home+.062,t))
  }else{
   const u=ramp(1.967,3.056,t)
   o.position.lerp(V(.317,1.061,-.652),u)
   o.position.y+=.057*bell(u)
   o.rotation.y+=u*1.05
   for(let i=0;i<2;i++)wing.wings[i].rotation.z+=(i?-1:1)*.893*sin(t*35)*ramp(1.839,2.298,t)
  }
  lamp.copy(o.position)
 }
}
