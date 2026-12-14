import {TAU,sin,cos,abs,flat,ramp,damp} from './math.js'
import {mapLevels} from './map-level.js'
import {groundMap} from './map-ground.js'
import {bearing,projection,rim,northAngle,chartScale,mapWidth as W,mapHeight as H,mapX as X,mapY as Y} from './play/bearings.js'

const ink='#102525',cream='#fffae8',gold='#ffd771'
function fill(c,shape,color,outline=ink,line=1.5){
 c.fillStyle=color;c.strokeStyle=outline;c.lineWidth=line
 c.stroke(shape);c.fill(shape)
}
function dot(c,x,y,r,color,outline=ink,line=1.3){
 c.beginPath();c.arc(x,y,r,0,TAU)
 if(line>0){c.strokeStyle=outline;c.lineWidth=line;c.stroke()}
 c.fillStyle=color;c.fill()
}
function route(c,project,points,primary){
 c.beginPath()
 for(const p of points){
  const q=project(p)
  c.lineTo(q.x,q.y)
 }
 if(primary){
  c.strokeStyle='#372c1aad';c.lineWidth=5.1;c.stroke()
  c.strokeStyle='#ffae35';c.lineWidth=3.12;c.stroke()
  c.strokeStyle=gold;c.lineWidth=1.69;c.stroke()
 }else{
  c.setLineDash([1.25,4.14])
  c.lineWidth=2;c.strokeStyle='#ffe688ba';c.stroke();c.setLineDash([])
 }
}
function nearby(world,p,r){
 const a=world.project(p)
 return a.x>r&&a.y>r&&a.x<W-r&&a.y<H-r?a:null
}
function marks(c,j,world,icons,pin){
 const overlaps=(q,r=18)=>!q||Math.hypot(q.x-X,q.y-Y)<r||pin&&Math.hypot(q.x-pin.x,q.y-pin.y)<r
 if(j.trial?.live||j.current.kind==='tag')return
 for(const [p,icon] of [[j.land.home,icons.home],[j.land.court.centre,icons.temple]]){
  const q=nearby(world,p,11)
  if(overlaps(q)||abs(p.y-j.hero.y)>9)continue
  c.save();c.translate(q.x,q.y)
  dot(c,0,0,8.35,ink,'#ecd194',1.72)
  c.fillStyle=cream;c.fill(icon);c.restore()
 }
 for(const o of j.land.memories){
  if(o.call||j.stars.has(o.id)||abs(j.hero.y-o.p.y)>4.39||flat(j.hero,o.p)>10.36)continue
  const q=nearby(world,o.p,9)
  if(overlaps(q,13))continue
  c.save();c.translate(q.x,q.y);fill(c,icons.feather,'#8de7df',ink,2.4);c.restore()
 }
}
// As a pin arrives under the arrow it opens into a circle. An upward
// crossing is still readable when the two markers project to one point.
function aim(c,q,icons,above,rise){
 const d=Math.hypot(q.x-X,q.y-Y)
 const f=ramp(9.4,18.3,d)
 if(f<1){
  c.save();c.translate(X,Y)
  c.globalAlpha=1-f
  c.beginPath();c.arc(0,0,13.3,0,TAU)
  c.lineWidth=4;c.strokeStyle=ink;c.stroke()
  c.lineWidth=2;c.strokeStyle=gold;c.stroke()
  if(Math.abs(rise)>2.24){
   if(rise<0)c.scale(1,-1)
   c.translate(0,-8);c.scale(1.23,1.23)
   fill(c,icons.up,cream,ink,2.38)
  }
  c.restore()
 }
 if(!f)return
 c.save();c.translate(q.x,q.y)
 if(q.edge){
  c.rotate(q.angle)
  fill(c,icons.pointer,gold,ink,2.75)
 }else{
  c.globalAlpha=f
  c.scale(.82+.18*f,.82+.18*f)
  fill(c,icons.diamond,'#ffb630',ink,3.8)
  c.strokeStyle='#ffedab';c.lineWidth=1.13;c.stroke(icons.diamond)
  dot(c,0,0,2.19,ink,ink,0)
  if(abs(above)>2.24){
   if(above<0)c.scale(1,-1)
   fill(c,icons.up,cream,ink,2.11)
  }
 }
 c.restore()
}
function orientation(c,theta,goal){
 const q=rim({x:X+300*sin(theta),y:Y-300*cos(theta)},11.5)
 c.save()
 if(goal&&Math.hypot(goal.x-q.x,goal.y-q.y)<19){
  if(q.y<=12||q.y>=H-12)q.x+=q.x>W-45?-20:20
  else q.y+=q.y>H-46?-20:20
 }
 c.translate(q.x,q.y)
 dot(c,0,0,7.23,'#0e2425ed','#eee6c694',1.71)
 c.rotate(theta)
 c.fillStyle='#ffde88';c.beginPath();c.moveTo(0,-10.51);c.lineTo(-2.87,-6.5);c.lineTo(2.87,-6.5);c.fill()
 c.rotate(-theta)
 c.fillStyle=cream;c.font='bold 9.6px DM,sans-serif';c.textAlign='center';c.fillText('N',0,3.43)
 c.restore()
}
export class Minimap{
 constructor(node){
  this.node=node
  this.last=-1
  this.chart=[]
  const c=this.c=node.getContext('2d',{alpha:false})
  c.setTransform(node.width/W,0,0,node.height/H,0,0)
  c.lineJoin=c.lineCap='round'
  const shadow=this.shadow=c.createRadialGradient(X,H*.5,19,X,H*.5,126)
  shadow.addColorStop(0,'#06171600');shadow.addColorStop(.64,'#051c1b15');shadow.addColorStop(1,'#06161397')
  this.icons={
   arrow:new Path2D('M0 -10 L7.2 7.1 0 4.1 -7.2 7.1 Z'),
   pointer:new Path2D('M0 -6.4 6.4 4.7 0 2.8 -6.4 4.7 Z'),
   diamond:new Path2D('M0 -6.81 6.54 0 0 6.81 -6.54 0 Z'),
   up:new Path2D('M-3.63 -9.1L0 -12.4 3.63 -9.1 3.63 -7.2 0 -10.2 -3.63 -7.2Z'),
   home:new Path2D('M-6 0L0 -5.3 6 0 4.25 0 4.25 4.5 1.21 4.5 1.21 1 -1.21 1 -1.21 4.5 -4.25 4.5 -4.25 0Z'),
   temple:new Path2D('M-5 5H5V3H4V0L5 -1H2.9L.7 -5.2V-6.7H-.7V-5.2L-2.9 -1H-5L-4 0V3H-5ZM-1.3 3V0H1.3V3Z'),
   feather:new Path2D('M-4 6Q-2 2 -2 -1Q-1 -5 5 -6Q6 -1 3 2L1 2 2 3 -1 4 -3 7ZM-1 2L3 -4 0 2Z')
  }
 }
 prepare(land){
  this.ground=groundMap(land)
  this.decks=mapLevels(land)
 }
 hide(){
  this.node.hidden=true;this.last=-1
 }
 draw(game,on){
  const j=game.j
  if(!on||!game.options.minimap||!this.ground){this.hide();return}
  const dt=j.time-this.last,snap=this.last<0||dt<0||dt>.31
  this.last=j.time
  const p=j.hero,c=this.c,heading=game.camera.heading
  const scale=chartScale(j)
  this.scale=snap?scale:damp(this.scale,scale,3.7,dt)
  if(j.m.ground||snap||j.m.mode!=='free'||abs(this.floor-p.y)>3.11){
   this.floor=snap?p.y:damp(this.floor,p.y,5.4,dt)
  }
  const {to,danger,legs,preview,landing}=bearing(j)
  // A stationary map can stay on its canvas. Compare exact world inputs
  // (including the route), never round a slow turn or a moving landmark.
  // Keep the live map during encounters, crossings and tree traversal.
  const chart=this.chart
  if(j.m.ground&&j.m.mode==='free'&&!j.trial&&!j.canopy.active&&!j.race&&!preview?.length&&!landing){
   const key=[heading,this.scale,this.floor,p.y,j.m.yaw,j.water,j.m.foot?.room?.tree,
    j.current,j.stars,j.stars.size,to?.y]
   for(const q of legs)key.push(q.x,q.z)
   if(!snap&&chart.length===key.length&&key.every((v,i)=>v===chart[i]))return
   this.chart=key
  }else chart.length=0
  const world=projection(p,heading,this.scale)
  const {c:xx,s:xy,project}=world
  const pin=to?rim(project(to),12.8):null
  const r=139/this.scale
  c.fillStyle='#1f3834';c.fillRect(0,0,W,H)
  c.save()
  c.transform(xx,xy,-xy,xx,X,Y)
  this.ground.draw(c,p.x,p.z,r,j.water)
  const high=ramp(9,24,this.floor)
  if(high>0){c.fillStyle='rgba(15,35,38,'+high*.91+')';c.fillRect(-r,-r,r*2,r*2)}
  c.translate(-p.x,-p.z)
  this.decks(c,j,this.floor,r)
  c.restore()
  c.fillStyle=this.shadow;c.fillRect(0,0,W,H)
  if(preview?.length)route(c,project,[to,...preview],false)
  if(landing){
   const q=project(landing)
   c.save()
   c.globalAlpha=ramp(4.27,2.31,flat(p,to))
   route(c,project,[to,landing],false)
   if(Math.hypot(q.x-X,q.y-Y)>21)dot(c,q.x,q.y,3.8,cream,ink,2.37)
   c.restore()
  }
  if(to)route(c,project,legs,true)
  marks(c,j,world,this.icons,pin)
  if(pin)aim(c,pin,this.icons,to.y-p.y,(landing||to).y-p.y)
  if(danger)for(const e of danger){
   const q=rim(project(e))
   // An actor close enough to touch can disappear under the centre
   // arrow at this scale. Pin their direction to its outer rim.
   const d=Math.hypot(q.x-X,q.y-Y)
   if(d<15){q.x=X+sin(q.angle)*15;q.y=Y-cos(q.angle)*15}
   dot(c,q.x,q.y,5.23,'#be302c',ink,3.1)
   dot(c,q.x,q.y,3.72,'#ff6953','#ffd0a2',1.7)
  }
  orientation(c,northAngle(heading),pin)
  c.save();c.translate(X,Y)
  c.rotate(world.tilt(j.m.yaw))
  fill(c,this.icons.arrow,cream,ink,3.9)
  c.restore()
  if(this.node.hidden)this.node.hidden=false
 }
}

