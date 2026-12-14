import {figTrees} from './honey.js'
import {suppleBranch} from './flex.js'
import {hideouts} from './hideaways.js'
import {creeper} from './creeper.js'
import {oldShrine,shrine} from './court.js'
import {foundations} from './footing.js'
import {V,min,vec} from '../math.js'
import {Land,bed,offset,HOME,breezeRoad,raceRoad,returnRoad,fireRoad} from './land.js'

export const acts=['Anjana’s Grove','The River Ford','The Great Banyan']
export const names=['Jambu','Pilu','Tindu']
// Every address is shared by the set, its collision surface, the performers
// and the small visual cue carried by the wind.
export function chapter(){
 const l=new Land()
 l.orchard=[];l.checkpoints=[]
 let act=0,part='home',title='Mangoes for Ma'
 const mark=(name,p,kind='reach',data={})=>{
  const id=l.route.length
  const w={id,part,title,act,name,p:vec(p),kind,r:kind==='reach'?2.15:1.04,...data}
  l.route.push(w)
  if(w.save)l.checkpoints.push(id)
  return w
 }
 function set(k,label){part=k;title=label}
 function stage(p,rx=1,rz=rx,extra={}){
  const q=vec(p);l.rock(q,rx,rz,extra);return q
 }
 const climb=(name,foot,top,end,extra={})=>{
  const root=l.grip(foot,top,end,extra)
  root.mark=mark(name,foot,'climb',{root,r:1.42,...extra}).id
  return root
 }
 function harvest(name,p,dx,dy,dz,extra={}){
  const foot=vec(p),fruit=l.fruit(offset(foot,dx,dy,dz),foot,extra)
  mark(name,foot,'fruit',{fruit,r:1.28,...extra})
 }
 function jump(name,p,extra={}){return mark(name,p,'land',{r:1.38,...extra})}
 function memories(name,p,hint){l.memories.push({name,p:vec(p),hint,id:l.memories.length,act})}
 function pull(name,a,b,extra={}){
  const vine=l.swing(a,b,extra)
  mark(name,a,'swing',{vine,r:2.1,...extra})
  jump(name+' landing',b,{r:extra.catchRadius||2.24,fromVine:vine})
 }
 function fly(name,a,b,extra={}){
  const wind=l.wind(a,b,extra.radius||2.2,extra)
  mark(name,a,'lift',{wind,r:2.37,...extra})
  jump(name+' landing',b,{r:extra.catchRadius||2.7,fromWind:wind})
 }
 const mango=(x,z,r,h,lean=0)=>{
  const p=bed(x,z)
  l.orchard.push({p,r,h,lean})
  l.wall(p,r*1.14,h*.47,{tree:true})
 }
 // Morning. A low branch, a leap, then real weight on the boughs.
 l.ma=bed(-1.026,.298);l.courtyard=bed(4.932,-.43);l.basket=bed(1.48,-2.16);l.kesari=bed(35.64,-64)
 l.home=HOME.clone()
 foundations(l,bed)
 oldShrine(l)
 l.wall(V(-4.3,-.4,-8.4),.84,1.28)
 mango(4.44,-7.75,.52,6.45,.31)
 mango(7.43,-14.4,.74,8.75,-.53)
 mango(-8.27,-18.54,.56,7.66,-.28)
 mango(-12.15,-27.5,.87,10.05,.46)
 mango(2.46,-35.41,.84,11.38,.42)
 mango(14.61,-34.68,.78,12.31,.84)
 mango(.24,-43.09,1.14,15.46,-.73)
 harvest('The low branch',bed(2.2,-6.69),.23,1.06,-.13,{save:true,anchor:0})
 harvest('The one out of reach',bed(5.41,-12.26),.14,2.14,-.24,{anchor:1,jump:true})
 const stone=stage([-3.37,1.26,-17.05],1.29,1.19)
 stage([-1.57,.82,-16.31],.92,.94)
 harvest('A warm stone',stone,-.21,1.094,-.04,{anchor:2})
 const wood=l.timber([[-4.34,1.13,-17.9],[-6.43,1.86,-20.3],[-7.76,2.64,-22.67],[-9.72,3.09,-24.12]],[.78,.74,.66],{fallen:true,banked:true})
 harvest('The leaning limb',wood[2],.03,1.066,-.32,{anchor:2})
 // Only the living canopy can take a tail grip. Crossings, roots and
 // windfalls use the same bark mesh but are ordinary solid surfaces.
 const bough=(pts,r)=>l.timber(pts,r,{tailGrip:true})
 const fork=bough([[-11.75,4.97,-27.36],[-10.19,5.04,-26.91],[-8.37,5.49,-27.95],[-6.15,5.84,-29.22],[-4.55,5.92,-30.46]],[1.04,.93,.87,.82])
 stage(wood.at(-1),1.1,1.1,{mat:'bark',stump:true})
 climb('Creeper ladder',wood.at(-1),[-10.69,5.07,-26.23],fork[1],{leaning:true,save:true})
 harvest('Above the grass',fork[3],.09,1.102,-.33,{anchor:3})
 const east=bough([[-1.88,5.55,-31.56],[.22,5.71,-32.58],[1.7,5.95,-33.95],[4.29,5.85,-33.01],[6.21,6.31,-34.14]],[.96,1.03,1.08,.82])
 jump('A little further',east[0],{r:1.63})
 harvest('Across the fork',east[1],-.13,1.076,-.3,{anchor:4,golden:true})
 bough([[1.7,5.95,-33.95],[.34,6.04,-35.52],[.79,6.42,-37.4]],.63)
 memories('The blue feather',[.79,7.16,-37.4],'A peacock stirs the orchard.')
 const nest=bough([[8.8,6.27,-35.18],[10.23,6.66,-35.49],[12.52,6.64,-35.93],[11.68,6.42,-38.1],[9.28,6.72,-40.11]],[1,.85,1.08,.88])
 jump('The flowering tree',nest[0],{r:1.56,save:true})
 harvest('On the far side',nest[3],.13,1.91,-.14,{anchor:5,jump:true})
 const trunk=bough([[6.72,6.29,-41.93],[4.87,6.45,-42.11],[3.87,6.64,-43.1],[1.01,6.54,-44.27]],[1.01,1.05,1.23])
 jump('The old tree',trunk[0],{r:1.6})
 const ledge=bough([[1.8,9.3,-44.8],[3.45,9.44,-44.66],[3.28,9.94,-47.6],[.51,10.31,-48.3],[-1.63,10.6,-47.24]], [1.32,1,.93,.89])
 climb('The old tree’s braid',trunk[2],[3.7,9.43,-44.26],ledge[1],{save:true})
 harvest('The highest mango',ledge.at(-1),.01,1.067,-.25,{anchor:6,last:true})
 const outcrop=bough([ledge.at(-1),[-2.65,10.81,-48.18],[-3.97,10.97,-48.32],[-5.46,10.91,-47.33]], [.51,.49,.42])
 l.perches=outcrop.slice(1)
 // Clearance for the wind-assisted crossing and the high turn into
 // the chase. Low tendrils grow back toward the upper canopy here.
 l.canopyOpenings=[
  {a:east[1],b:nest[0],radius:2.08,y:11.91},
  {a:ledge.at(-1),b:V(-6.092,0,-43.27),radius:1.75,y:14.69}
 ]
 // Three runs, spanning the lily pool, fallen trunks and red-earth ridge.
 // The player can cut corners. Runners turn to wait and taunt if they pull away.
 bough([[-.36,5.14,-44.3],[-2.81,5.74,-45.14],[-4.05,6.22,-47.25]],.68)
 l.timber([[-1.88,3.28,-46.71],[-3.29,2.53,-45.7],[-5.33,1.15,-44.75]],.78,{fallen:true})
 const raceA=[[-2,-45],[-7,-44.3],[-12,-43],[-16,-42],[-21,-42.45],[-27,-45.1],[-32,-47.1],[-36.5,-52.7],[-39,-61],[-36,-67],[-31,-69.1]].map(v=>bed(...v))
 const aBridge=l.timber([bed(-11,-43.47),[-12,.44,-47],[-14,.64,-52.4],[-14.5,.75,-54.7]],.76,{fallen:true,crossing:true,banked:true})
 const island=stage([-18.62,.45,-57.7],2.42,2.14,{crossing:true})
 const outlet=l.timber([[-20.14,.42,-58.56],[-24.34,.79,-60.45],[-26.68,1.18,-64.7],bed(-31,-69)],.87,{fallen:true,crossing:true,banked:true})
 memories('Still water',offset(island,0,.8,0),'The lilies open under his feet.')
 const raceB=[raceA.at(-1),...raceRoad.slice(8,12).map(v=>bed(...v))]
 const logRace=l.timber([bed(-4,-78),[-3,3.75,-81.4],[-.56,4.37,-83.435],[3.38,4.89,-83.46],[7.14,5.17,-83.32]],1.061,{fallen:true})
 raceB.push(...logRace.slice(1))
 const raceC=[raceB.at(-1),bed(9,-81),bed(10,-76),bed(8,-72),bed(12,-68),bed(15,-63),bed(21,-61),bed(24,-66),bed(28,-71),bed(33,-71),bed(34,-65)]
 l.chase=[raceA,raceB,raceC]
 l.chaseCuts=[[...aBridge,island,...outlet]]
 set('tag','Catch the basket')
 l.chase.forEach((lane,i)=>mark('Tag '+names[i],lane[0],'tag',{lane:i,save:true}))
 set('return','Bring the basket home')
 mark('A familiar face',l.kesari,'greet',{r:2.35,save:true})
 for(const [i,p] of returnRoad.slice(2,-1).entries())if(i%2===0)mark('Downhill with Kesari',bed(...p),'guide',{r:5})
 // Leave one walking tick of tolerance as he slows to offer the fruit.
 mark('Home again',bed(-.24,-.7),'give',{r:2})
 memories('A thread of saffron',offset(bed(22.5,-35),0,1.03,0),'Kesari knows a shortcut.')
 set('breeze','Follow the breeze')
 for(const [i,p] of breezeRoad.slice(2).entries())if(i%2===0)mark('An unexpected visitor',bed(...p),'guide',{r:4.4,save:i===0})
 // The river. Current is a hazard only outside the shallows.
 act=1
 set('ford','Cross the ford')
 mark('The river calls',bed(64.812,-15.17),'reach',{save:true,r:2.86})
 const stones=(list,title,opts={})=>list.map(([x,y,z,rx=1.36,rz=rx,dynamic=0],i)=>{
  const point=stage([x,y,z],rx,rz,dynamic?{period:3.58+(i%3)*.65,phase:i*3.1,amp:dynamic,buoy:opts.buoy??0}:{})
  jump(title,point,{r:min(rx,rz)+.24,stone:true,save:opts.save?.includes(i),guide:opts.guide,canSkip:true})
  return point
 })
 // A low shelf just upstream of the wading line, at the edge of the sand.
 stage([73.81,-2.14,-12.911],.972,.793)
 mark('The shallows',bed(72.68,-10.07),'reach',{wade:true,canSkip:true,r:1.04})
 stones([[75.86,-1.747,-8.746,1.384,1.129],[79.06,-1.223,-6.96,1.09,1.34],
  [78.12,-1.55,-3.417,1.47,1.135],[80.81,-1.873,-1.637,1.133,1.265],
  [84.4,-1.462,.18,1.673,1.328],[85.84,-1.547,3.6,1.18,1.478],
  [89.6,-1.204,5.013,1.57,1.36],[91,-1.694,8.65,1.069,1.412],
  [93.5,-.993,11.22,1.397,1.151],[95.7,-.31,13.71,1.412,1.579]],'Stepping stones',{save:[4]})
 const lily=stage([84,-1.07,6.78],1.08,1.1)
 memories('The heron',offset(lily,0,1.03,0),'Wait for the wing beat.')
 // The last rock is already within sight of the clearing. Finish the
 // crossing on the connected path before turning the guide upstream.
 mark('The far bank',bed(97,17),'reach',{save:true,r:1.55})
 set('gates','Trace the wind upstream')
 mark('In the bamboo',bed(111,22),'guide',{r:4.8})
 const take=stage([118,.84,20.86],2.44,2.03)
 const other=stage([131,1.73,22.72],2.54,2.7)
 fly('First breath',take,other,{save:true,seconds:1.91,loft:4.7})
 const pebble=stage([139.8,.32,23.47],2.51,2.45)
 mark('The second crossing',pebble,'reach',{save:true,r:3.22})
 set('rapids','Follow the rising stones')
 stones([[141.32,-.35,19.5,1.73],[142,-1.41,15.46,1.64,1.48,.21],[145.5,-1.39,13,1.42,1.49,.32],[144.65,-1.07,9.1,1.2,1.42,.34],[146.1,-.38,5.6,1.55,1.66,.25],[149.41,.03,3.32,2.02],[152.9,-.73,.79,1.48,1.36,.42],[153.4,-1.14,-3.23,1.11,1.43,.52],[156.86,-.42,-5.51,1.34,1.36,.39],[158.5,.2,-8.95,1.52],[160,1.14,-12.16,1.5]],'Restless stones',{save:[5]})
 const dry=bed(162,-16)
 mark('Into the gorge',dry,'reach',{r:3.66,save:true})
 set('gorge','Swing over the gorge')
 const firstLedge=stage([175,4.34,-15.88],3.05,2.65)
 const middle=stage([183.5,4.01,-7.36],2.41,2.72)
 const far=stage([195.8,4.43,-6.72],2.84,2.55)
 const end=stage([207.42,4.02,-12.3],2.58,2.48)
 pull('The first vine',firstLedge,middle,{save:true})
 pull('The waterfall',middle,far,{save:true})
 pull('Through the spray',far,end,{save:true})
 const high=stage([208.76,4.48,-19.58],2.35,2.66)
 const waterBridge=l.timber([end,[208.5,4.9,-15.86],high],.83,{fallen:true})
 memories('Sea of rain',[200.16,8.48,-1.83],'All the sky in one drop.')
 set('storm','Find the stranded fawn')
 l.doe=bed(216.34,-25.72)
 mark('A cry in the rain',l.doe,'reach',{r:3.7,save:true})
 for(const p of [[227,-24],[237,-22]])mark('Along the shelf',bed(...p),'guide',{r:5.21})
 const promontory=stage([245,-.03,-17.6],2.52,2.21)
 jump('The broken bank',promontory,{save:true,r:3})
 stones([[245.6,-.48,-13.6,1.64],[248.42,-.75,-10.51,1.51,1.52,.13],[247,.05,-6.95,1.49],[243,-.57,-6.08,1.45,1.5,.21],[241,-.32,-2.9,1.3,1.47,.12],[243.7,.32,.5,1.7]],'Out into the flood',{save:[3]})
 l.fawn=stage([244.47,.64,4.76],3.13,2.74)
 mark('Two small ears',l.fawn,'pickUp',{r:1.5,save:true})
 set('safe','Carry the fawn to her mother')
 const back=stones([[240.75,.19,4.26,1.8],[237.5,.31,5.44,1.6],[234.31,.14,4.61,1.69,1.63,.19],[231.71,.66,2.61,1.73],[231.9,.61,-.87,1.48],[228.54,.29,-2.19,1.6,1.67,.17],[225.43,.44,-4.47,1.97],[224.78,.96,-7.91,1.55],[221.6,1.05,-9.3,1.55,1.63,.15],[220.28,1.56,-12.6,1.5]],'Keep her dry',{save:[0,4,7]})
 const nurseryBridge=l.timber([back.at(-1),[218.55,2.24,-15.3],[218,2.54,-18.41],bed(216,-22.4)],[1.01,.92,.84],{fallen:true})
 jump('Up the windfall',[218,2.54,-18.41],{r:2.35})
 mark('Together again',l.doe,'release',{r:2.16})
 set('dusk','Follow the fireflies')
 for(const [i,p] of fireRoad.slice(1,5).entries())mark('Past the old shrine',bed(...p),'guide',{r:4.7,save:i===0})
 const crest=stage([261.11,2.61,-19.3],2.61,2.47)
 const tip=stage([271.54,4.81,-7.8],2.75,2.35)
 const spar=stage([282.1,6.51,1.62],2.56,2.35)
 const gate=stage([293.83,6.81,14.99],3.22,2.83)
 fly('Across the cataract',crest,tip,{seconds:2.3,loft:5.22,save:true})
 pull('A last thread of light',tip,spar,{save:true})
 fly('Above the cranes',spar,gate,{seconds:2.5,loft:6.4,save:true})
 const fireBridge=l.timber([gate,[298.1,6.584,19.1],bed(304,19)],.92,{fallen:true})
 memories('The last lantern',offset(bed(305.3,24),0,.87,0),'The smallest light stays longest.')
 // Night. Paths here belong to the branch structure itself. All heights are
 // absolute, so that the river and village remain down below throughout.
 act=2
 set('roots','Climb the Great Banyan')
 mark('The root court',bed(309,16),'reach',{r:4.7,save:true})
 const leaf=(point,note='A honey fig')=>{
  const p=vec(point),fig={p:offset(p,0,.934,0),id:l.figs.length}
  l.figs.push(fig);mark(note,p,'fig',{fig,r:1.51})
 }
 const branch=(pts,r=.98,o={})=>l.timber(pts,r,{tree:true,tailGrip:!o.root,...o})
 const arch=branch([bed(312.41,10.76),[315.06,7.48,8.74],[316.33,8.71,4.45],[315.37,9.31,.14],[313.25,10.32,-2.65],[311.04,10.84,-4.76]],[1.79,1.53,1.19,1.31,1.39],{root:true})
 jump('Above the roots',arch[2],{r:2.16})
 leaf(arch[4])
 const crownlet=branch([[310.84,18.05,-7.65],[313.56,18.18,-9.33],[317.75,18.78,-10.58],[320.7,19.72,-9.16],[324.53,20.18,-6.76],[328.42,20.87,-4.42]], [1.11,1.06,1.16,1.46,1.86])
 climb('The first hanging root',arch.at(-1),[310.9,18.05,-6.78],crownlet[0],{save:true})
 leaf(crownlet[2])
 const backArm=branch([[321.43,20.05,-12.4],[322.43,20.42,-16.75],[321.71,21.32,-20.75],[318.75,21.49,-22.94]],[1.17,1.06,.91])
 jump('Across the cleft',backArm[0])
 leaf(backArm.at(-1))
 const swingArm=branch([[327.15,22.31,-26.74],[329.54,22.85,-24.5],[331.04,23.3,-20.1],[331.84,23.94,-15.11],[332,24.58,-10.72],[333.69,24.71,-5.11]], [1.45,1.08,1.07,1.14,1.54])
 pull('The moon strand',backArm.at(-1),swingArm[0],{catchRadius:1.75,save:true})
 leaf(swingArm[3])
 const ring=branch([[334.4,33.08,-7.24],[337.88,33.22,-8.66],[342.11,33.63,-9.68],[346.37,34.34,-11.75],[349.18,34.52,-15.31],[352.21,34.62,-19.67]],[1.9,1.37,1.12,1.01,.93])
 climb('The moonlit flutes',swingArm[4],[332.99,33.1,-8.11],ring[0],{save:true})
 set('lanterns','Wake the canopy')
 leaf(ring[3])
 const longArm=branch([[344.33,35.86,-1.4],[348.03,35.58,-3.61],[352.79,35.14,-5.54],[356.84,35.41,-7.01],[360.24,36.03,-6.24],[364.51,36.59,-4.49]],[1.89,1.43,1.26,1.11,1.21])
 pull('Past the sleeping wings',ring.at(-1),longArm[2],{save:true,flank:-1})
 leaf(longArm.at(-1))
 const highSeat=branch([[362.13,45.68,-2.23],[360.11,45.92,1.63],[357.22,46.84,4.11],[353.59,47.02,6.84],[349.53,47.76,7.51],[344.3,48.01,6.44]],[1.37,1.01,1.05,1.19,1.77])
 climb('The firefly braid',longArm.at(-1),[363.37,45.72,-3.41],highSeat[0],{save:true})
 leaf(highSeat[2])
 memories('The night watch',[345.39,48.75,6.7],'Even the wind keeps watch.')
 const haunt=branch([[357.11,47.11,7.62],[359,47.55,11.46],[361.13,48.1,15.9],[361.1,48.49,20.31],[358.42,49.19,24.36]],[1.18,1.01,.98,1.02])
 const split=jump('Across the split',haunt[0])
 leaf(haunt[3])
 const perch=branch([[350.33,49.3,32.21],[347.11,49.44,28.46],[344.81,49.89,24.17],[343.8,50.34,20.11],[343.42,51.15,15.49],[341.14,51.61,11.41]],[1.38,1.15,.95,1.17,1.38])
 pull('The owl’s door',haunt.at(-1),perch[0],{save:true})
 leaf(perch[2])
 set('hollow','Follow the breath of the tree')
 const lip=branch([[339.22,60.37,16.76],[336.8,60.84,15.54],[335.4,61.14,11.26],[334.72,61.55,8.21]], [1.67,1.42,1.58])
 climb('Beneath the hollow',perch[4],[341.06,60.39,16.26],lip[0],{save:true})
 jump('Where the heartwood opens',lip[2],{r:2.08})
 const hollowA=branch([[331.34,71.44,4.33],[332.04,71.71,1.29],[335.19,72.14,1.88]],[1.43,1.33])
 const hollowB=branch([[338.49,83.43,4.71],[338.47,83.99,8.34],[335.68,84.18,10.54]], [1.25,1.3])
 const hollowC=branch([[332.18,96.1,7.19],[330.26,96.43,8.4],[327.44,97.09,11.81],[323.46,97.73,14.46],[318.91,97.87,17.34]], [1.56,1.49,1.49,1.21])
 fly('Deep inhale',lip[3],hollowA[0],{seconds:2.49,loft:2.81,radius:2.01,chimney:true,save:true})
 leaf(hollowA.at(-1))
 fly('Through the heartwood',hollowA.at(-1),hollowB[0],{seconds:2.61,loft:3.61,chimney:true,save:true})
 leaf(hollowB.at(-1))
 fly('The last breath',hollowB.at(-1),hollowC[0],{seconds:2.96,loft:3.5,chimney:true,bow:1.04,save:true})
 set('skywalk','Climb above the clouds')
 leaf(hollowC[3])
 const flight=branch([[308.52,98.42,21.6],[306.23,99.22,18.18],[305.1,99.57,14.22]], [1.4,1.12])
 const roost=branch([[308.83,99.71,3.06],[312.21,100.21,1.04],[315.59,100.96,.07],[320.07,101.41,.64],[324.99,102.17,1.74],[330.41,102.65,4.96]],[1.31,1.22,1.19,1.32,1.65])
 pull('A root in the stars',hollowC.at(-1),flight[0],{save:true})
 pull('The second star',flight.at(-1),roost[0],{save:true})
 leaf(roost[2],'Three friends')
 const seat=branch([[321.43,111.28,-1.57],[324.34,111.82,-4.58],[328.14,112.32,-6.94],[331.1,112.93,-10.98],[330.77,113.36,-15.67]],[1.29,1.32,1.29,.94])
 climb('Into the morning',roost[3],[320.77,111.31,-.67],seat[0],{save:true})
 leaf(seat[2])
 const finalArc=branch([[341.24,115.03,-19.84],[343.11,115.56,-15.71],[342.57,116.21,-11.55],[340.26,117.02,-7.49],[338.66,117.53,-3.04],[336.66,118.07,.59]], [1.43,1.21,1.1,1.28,1.51])
 pull('The ridge of gold',seat[4],finalArc[0],{save:true})
 leaf(finalArc[3])
 const eastArm=branch([[336.05,125.9,4.54],[339.86,126.49,5.41],[344.2,127.02,5.56],[348.61,127.18,4.89],[353.21,127.66,4.99],[357.32,128.29,6.07],[361.18,128.38,6.36]],[2.5,1.91,1.82,1.61,1.36,1.09])
 climb('The crown',finalArc[5],[336.43,125.92,3.66],eastArm[0],{save:true})
 set('sunrise','What is that golden fruit?')
 mark('Beyond the leaves',eastArm[2],'reach',{r:2.24,save:true})
 l.parting={id:split.id,from:highSeat[2],via:highSeat[3],gather:highSeat[4],
  edge:V(349.174,47.693,8.598),flex:suppleBranch(perch)}
 l.banyan={arch,crownlet,backArm,swingArm,ring,longArm,highSeat,haunt,perch,lip,hollowA,hollowB,hollowC,flight,roost,seat,finalArc,eastArm}
 l.hideouts=hideouts(l)
 l.sunrise=eastArm[3];l.tip=eastArm.at(-1);l.east=eastArm
 mark('The last bough',eastArm[5],'reach',{r:2.08})
 mark('Leap for the sun',l.tip,'leap',{r:3.12})
 // A thread of drifting pollen shows the way round the bends. The route
 // remains open to shortcuts, backtracking and voluntary side excursions.
 function via(name,...points){
  const n=l.route.find(w=>w.name===name)
  if(!n)throw Error('Missing stop '+name)
  n.via=points
 }
 via('The one out of reach',bed(2.715,-9.544))
 via('A warm stone',l.rooms[1].p)
 via('The leaning limb',wood[0],wood[1])
 via('Above the grass',fork[2])
 via('A little further',fork.at(-1))
 via('The flowering tree',...east.slice(2))
 via('On the far side',nest[1],nest[2])
 via('The old tree',nest.at(-1))
 via('The highest mango',ledge[2],ledge[3])
 // The old footpath cuts through a buttress root at the edge of the
 // courtyard. Aim round the open shoulder before turning towards Ma.
 via('Home again',bed(7.15,-7.31),bed(5.43,-5.34))
 via('A cry in the rain',waterBridge[1],high)
 via('Up the windfall',nurseryBridge[1])
 via('Together again',nurseryBridge[3])
 via('The root court',...fireBridge.slice(1))
 via('Above the roots',arch[0],arch[1])
 via('Across the cleft',crownlet[2])
 via('Past the sleeping wings',ring[4])
 via('The owl’s door',haunt.at(-1))
 via('Where the heartwood opens',lip[1])
 via('The second star',flight[1])
 via('The ridge of gold',seat[3])
 via('Beyond the leaves',eastArm[1])
 via('The last bough',eastArm[3],eastArm[4])
 // Add the intervening points on any continuous bough.
 for(const w of l.route){
  if(w.via||w.id===0||w.act!==2||w.kind!=='fig')continue
  const prev=l.route[w.id-1],from=prev.root?.end||prev.p
  for(const piece of l.pieces){
   const i=piece.path.indexOf(from),j=piece.path.indexOf(w.p)
   if(i>=0&&j>i+1)w.via=piece.path.slice(i+1,j)
  }
 }
 for(const o of l.swings){
  // The handhold hangs to the far side of the lip. Dropping straight
  // down from the centre of a stone would take the child through it.
  const floor=l.surface(o.take.x,o.take.z,o.take.y+.26)
  const r=floor.room?.rx||floor.room?.r||1
  o.arc=o.distance*.5-min(r+.5,o.distance*.259)
  o.cord=Math.hypot(o.arc,o.len)
 }
 for(const o of l.grips){
  const reach=[1.33,1.47,1.45,2.22,1.7,1.96,1.69,2.83][o.id]
  const axis=o.foot.clone().sub(o.end);axis.y=0;axis.normalize()
  o.top.copy(o.end).addScaledVector(axis,reach)
  creeper(l,o)
 }
 // Keep the first seven feather identities stable across chapter saves.
 l.court.sun={id:l.memories.length,act:1,call:true,name:'The first ray',hint:'A promise of morning.',
  p:shrine.at(.832,shrine.floor+2.336,2.249)}
 l.memories.push(l.court.sun)
 figTrees(l)
 l.moving=l.rooms.filter(o=>o.amp)
 return l
}
