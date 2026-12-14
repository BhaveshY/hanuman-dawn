import {sin,min,ramp,mix,bell} from '../math.js'
import {figure,crane,altar,armMix,address,blink} from './players.js'
import {stars,petals,beads,lit,ridge,flash,wisps,boughs,circle,skyFloor,raindrops} from './scenery.js'

// Punjikasthala. The arc of her open palm draws a thread of star light.
// When the light goes out, all the flying shapes fall at different depths.
export function amongStars(theatre,s,t){
 const lower=ramp(2.42,5.873,t)
 const turn=ramp(4.44,6.212,t)
 const turnBack=ramp(6.433,7.648,t)
 const hold=bell((t-4.91)/1.346)
 const leap=bell((t-6.297)/1.18)
 const third=bell((t-7.5)/1.16)
 const shiver=flash(t,9.37,.308)
 const curse=ramp(8.97,10.22,t)
 const fall=ramp(9.945,11.685,t)
 const drawing=ramp(2.317,4.87,t)
 // For a tall proscenium, compose the first gesture between her
 // eye and the star at her fingers. Leave the room above for birds.
 const tall=s.narrow
 const k=mix(2.697,1.08,lower)*mix(s.fit,1,.538)*(1+.097*third+.16*curse-.262*fall)*(1-tall*(.476-.387*lower))
 const x=900+s.fit*(-226+lower*119+211*turn-86*turnBack-147*curse+119*fall)+tall*(51-66*lower)
 const y=532+(1-lower)*367+47*lower-73*hold-149*leap-59*third-131*curse+698*fall-tall*(246-264*lower)
 theatre.light(1-.15*lower+.15*curse,0,1.3+.33*drawing-.45*curse+.491*shiver,.09+.756*curse)
 theatre.shine('lamp',x+47*k,y-187*k,.94+.287*lower-.61*curse)
 theatre.shine('other',1330-593*turn,277+217*turn,1.038-.604*curse)
 s.box(s.edge-20,-20,s.width+40,1052,0x434883,.796-.081*lower+.129*curse)
 s.shine(x,y-131*k,696,0xffd26a,.512-.428*curse)
 stars(s,t,.97,fall)
 const radius=400+145*(1-lower)+61*curse
 s.push(843*lower+900*(1-lower),509-802*fall,1,16*sin(t*.534))
 for(let i=0;i<5;i++){
  const r=radius+67*i-29*sin(2.02*i+t*.68)
  circle(s,0,0,r,.991,2+i%2,0xffde86,(i%2?.68:.27)*(1-curse))
  if(i===1||i===4)beads(s,r+11,96,3,(i===4?-1:1)*t*.0138,0xfff0a2,.828*(1-curse))
  if(i%2===0)for(let j=0;j<12;j++){
   s.push(0,0,1,30*j+11*i+(i-1)*t*2.7)
   s.put('orbit',0,-r,.582-.04*i,31*sin(t+j),.93*(1-curse))
   s.pop()
  }
 }
 s.pop()
 wisps(s,t,991-21*lower-1480*fall,.64,1.35,0x857cb9)
 const birds=(t-2.423)*319
 crane(s,t,1731-birds*.87,255+102*sin(t*1.12),-.756,21-13*sin(t),2.3)
 crane(s,t,1944-birds*.87,207+172*sin(t*1.12-.72),-.586,11-13*sin(t),1)
 const far=armMix(armMix(armMix([-23,-51,-20,'cup'],[-48,-96,-39,'palm'],lower),[-116,-48,-62,'point'],turn),[-73,-35,-28,'palm'],turnBack)
 const near=armMix(armMix(armMix([28,-124,-57,'sign'],[59,-65,-37,'sign'],hold),[-31,-112,-38,'cup'],turn),[69,-24,-39,'sign'],turnBack)
 s.push(x,y,k,-15+19*lower-8*leap-6*third+33*curse-60*fall)
 const step=hold*.64+leap+third*.53
 const q=figure(s,t,{sky:true,sash:28+35*step-61*curse+64*fall,
  slope:-3-7*turn+8.39*turnBack+7*curse+3.89*sin(t*3.62),
  head:-26+17*lower-16*hold-10*leap+9*step-9*curse+21*fall,look:-13+11*lower-6*step,
  dance:step,far:armMix(far,[-112,-42,-59,'palm'],curse),near:armMix(near,[98,41,-52,'palm'],curse),
  leg:[-33-46*hold-45*leap+13*third-12*curse,32+62*hold+89*leap+13*curse,7+14*step-16*fall],
  backLeg:[3+7*hold+29*leap-15*third+35*fall,-3-17*hold+16*leap+31*third+42*fall,11*step-4+19*fall]})
 s.pop()
 const [px,py]=q.rear
 s.put('star',px+41*k,py-40*k,.618+.119*sin(t*3.2),t*41,1-curse)
 theatre.shine('star',px+41*k,py-40*k,(.692+.288*sin(t*3.47))*(1-curse)+2.144*shiver)
 petals(s,t-.5,fall*.4,.481+curse*.96,fall*80)
 if(curse){
  const dark=ramp(9.08,9.96,t)
  const screen=ramp(11.057,11.525,t)
  s.shine(mix(-480,1500,dark),123,1147,0x170d38,.79,1.37)
  wisps(s,t*1.93,-133+1234*dark-901*screen,.81*dark,1.58,0x1e1b38)
  s.box(s.edge-10,-20,s.width+20,1052,0x1c1221,screen)
 }
}

function wedding(theatre,s,t){
 const f=s.fit
 const dawn=ramp(11.517,12.567,t)
 const vow=ramp(13.13,14.843,t)
 const join=ramp(14.057,15.212,t)
 const bow=bell((t-14.546)/1.655)
 const fire=ramp(15.96,17.091,t)
 const z=mix(2.714,1.012,vow)*mix(.543+.457*f,.155+.845*f,vow)
 const ay=497-53*dawn-106*vow
 const ax=mix(873-98*f,900-255*f,vow)
 const y=ay+213*z
 const ky=y-12*z
 const kx=ax+z*(470+331*(1-vow)-34*join)
 const flameX=(ax+kx)*.5,flameY=y+230*z
 theatre.light(1-.82*dawn,.3*dawn+.46*join,1.078+.116*dawn+.162*vow,.112)
 theatre.shine('other',kx,ky-290*z,.61)
 theatre.shine('lamp',ax,y-217*z,.724)
 theatre.shine('star',flameX,flameY,1.21*join)
 s.box(s.edge-20,-20,s.width+40,1052,0xf5bd92,.71)
 s.shine(ax,ay,667,0xffffe7,.96)
 s.shine(kx,ky-250*z,593,0xfffaeb,.854)
 ridge(s,t,646-99*vow,278*vow,0x7d4559,.58)
 ridge(s,t,806-86*vow,373*vow,0x5d273e,.886)
 const base=y+337*z
 skyFloor(s,base+34)
 for(let i=-5;i<=5;i++){
  s.put('toran',900+283*i+vow*293,-46-154*(1-vow)+26*sin(i),.859,2.273*sin(2.71*t+i))
  if(i%2!==0)s.put('tendril',900+283*i+vow*293,54-154*(1-vow)+26*sin(i),.88,2.84*sin(2.71*t+i))
 }
 for(let i=-3;i<=3;i++){
  const x=flameX+272*i*z
  lit(s,t+i*5,x,base-56*z,.62*z*(i<0?-1:1))
 }
 const far=address(true,151,-122-16*bow,-121,'cup')
 const near=address(false,130,-111-16*bow,-96,'cup')
 const kingFar=address(true,145,-113,-101,'cup')
 const kingNear=address(false,117,-103,-114,'cup')
 s.shine(ax,base-2,191*z,0x0d0a1c,.884,.143)
 s.shine(kx,base-8,238*z,0x0d0a1c,.914,.135)
 s.push(kx,ky,-1.072*z,0,1.072*z)
 figure(s,t,{king:true,head:11+14*bow,slope:2+4*bow,far:armMix([-17,-91,-35,'cup'],kingFar,join),
  near:armMix([7,-34,-47,'cup'],kingNear,join),wedding:ramp(14.349,15.615,t),lid:blink(t,13.97,15.657)})
 s.pop()
 s.push(ax,y,z)
 figure(s,t,{tail:true,head:27-32*dawn+7*vow+13*bow,look:-4+5*join,sash:2-8*dawn+4*vow,
  slope:9-8*dawn+5*bow,lid:(.118+.882*ramp(11.845,12.371,t))*blink(t,13.537,15.289,16.267),
  far:armMix([-18,-26,-51,'hold'],far,join),near:armMix([-9,-96,-22,'cup'],near,join),wedding:ramp(14.314,15.653,t)})
 s.pop()
 s.push(flameX,base+29*z,z*(.88+.264*fire))
 altar(s,t)
 s.pop()
 for(const side of [-1,1]){
  // Keep a gap between the branches above the two joined hands.
  const scale=min(1,s.width/1360)
  boughs(s,t,900+side*(s.width*.625+421*(1-vow)),96+226*scale,-1.14*side*scale,.62,0x543039)
  lit(s,t,900+side*(s.width*.37+616*(1-vow)),904,-1.53*side)
 }
 petals(s,t,0,join,.227)
 if(fire){
  const radius=100+1632*fire**2
  s.shine(flameX,flameY-278*fire,radius*1.91,0xffe6aa,.84*fire)
  s.shine(flameX,flameY-278*fire,radius,0xfffeec,fire)
  theatre.shine('star',flameX,flameY-278*fire,1.034+2.691*fire)
 }
 s.box(s.edge-20,-20,s.width+40,1052,0x1c1221,1-dawn)
}

function seasons(theatre,s,t){
 const f=s.fit,miss=ramp(16.884,17.721,t)
 const sky=ramp(17,19.93,t)
 const bow=ramp(19.803,21.926,t)
 const kneel=ramp(20.036,21.122,t)
 const rainA=flash(t,22,1.12),rainB=flash(t,24.357,1.26)
 const light=flash(t,21.614,.139)+.54*flash(t,23.828,.18)
 const wet=min(1,rainA+rainB)
 const hope=ramp(24.384,25.9,t)
 const x=900-334*f+94*sky-42*hope+s.narrow*(82-69*sky)
 const z=mix(1.23,1.014,sky)*(.421+.579*f)
 const y=922-(338-157*kneel)*z+39*(1-sky)
 const sunX=900+(376-188*bow)*f
 const sunY=229+134*wet
 theatre.light(.99-.681*hope,.104*hope+.01*sky,1.32-.171*wet+.423*light,.346*wet)
 theatre.shine('lamp',x+82,y-187*z,.725-.317*wet)
 theatre.shine('other',sunX+84,sunY,.684+.542*wet)
 theatre.shine('star',sunX,sunY,.78-.507*wet+light)
 s.box(s.edge-25,-20,s.width+50,1052,0x544d8c,.835-.357*hope)
 stars(s,t)
 s.shine(sunX,sunY,287,0xffcc88,.62)
 s.oval(sunX,sunY,83,83,0xfffdf1,.928)
 circle(s,sunX,sunY,96,1,1.729,0xfff7c1)
 circle(s,sunX,sunY,119,1,1.62,0xffdd97)
 s.put('kailash',sunX+127*f,611,1.134,0,.92,1.134,0xbca6b8)
 wisps(s,t,639-37*bow,.69,1.37,0xad98af)
 ridge(s,t,733,238*sky,0x442d5e)
 wisps(s,t*1.173,11+172*wet,.421+.496*wet,1.88,0x312040)
 crane(s,t,824+(t-17)*201,214+41*sin(t*2.31),.572,-11,5)
 crane(s,t,686+(t-17)*219,269+71*sin(t*2.18),.651,-1,7)
 raindrops(s,t,wet,rainA>rainB?1:-1)
 skyFloor(s,951,0x1f182c)
 s.shine(x+43*z,916,311*z,0x0d0a1c,.912,.148)
 const arms=bell((t-17.381)/2.13)
 const join=ramp(19.772,20.914,t)
 const greet=6*bow-19*hope
 s.push(x,y,z)
 figure(s,t,{seat:kneel,tail:true,head:-28+7*arms+43*bow-11*hope,slope:-6+6.21*sky+12*bow-7*hope,
  look:-13+18*bow,lid:blink(t,17.53,18.42,19.38)*(.094+.906*(1-ramp(20.56,21.159,t)+hope)),
  sash:11+9*sin(t*2.53)+14*wet,
  far:armMix([-51-9*arms,-39-47*arms,-14,'palm'],address(true,146,-133+greet,-184,'pray'),join),
  near:armMix([-7,-95,-27,'cup'],address(false,128,-135+greet,-170,'pray'),join)})
 s.pop()
 if(kneel>0)s.put('padma',x+169*z,963,.698,0,kneel)
 lit(s,t,900+166*f,882,.699)
 for(const side of [-1,1]){
  const bx=900+side*(s.width*.582+84+42*sky)
  const scale=min(1,s.width/1301)
  boughs(s,t,bx,164+133*scale+113*sky,-side*(1.67-.464*sky)*scale,1.25,0x75334b)
  s.put('bower',bx,861,-side*1.64,9*side,1,1.61,0x46152c)
  s.put('bower',bx-161*side,991,-side*1.019,-2*side,1,.821,0x932941)
 }
 raindrops(s,t,wet,rainA>rainB?1:-1,1)
 if(miss<1){
  s.box(s.edge-20,-20,s.width+40,1052,0xffedd3,1-miss)
  theatre.shine('star',900+231*(1-miss),511-308*miss,3*(1-miss)+.78*miss)
 }
}
export function earth(theatre,s,t){
 if(t<16.992)wedding(theatre,s,t)
 else seasons(theatre,s,t)
}
