import {V,TAU,sin,cos,min,max,bell,scaled,ramp,rand} from '../math.js'
import {side} from './set.js'

// A flicker is shared by the insects, the patch of bark beneath them
// and passing characters. Keep little groups close to the side growth,
// staggered along the bough. The most distant one fades out before it
// gives up its place in the light array.
const yellow=scaled(0xffcd6c,3.54),cream=scaled(0xffffb1,2.77),cool=scaled(0xd0ffff,2.07)
const dot=V(),middle=V()
export class Lamps{
 constructor(set){
  this.rows=[]
  this.lights=[]
  const l=set.land,r=rand(6182)
  for(const piece of l.pieces){
   if(!piece.tree||piece.path===l.east)continue
   let sign=r.sign()
   for(const o of piece.parts){
    if(r()<.127)continue
    if(r()<.721)sign*=-1
    const stem=o.b.clone().sub(o.a).setY(0).normalize(),dir=side(stem,sign)
    const p=o.a.clone().lerp(o.b,r(.144,.872)).addScaledVector(dir,r(.452,.737)*o.r)
    const surface=piece.sapwood.top(p.x,p.z)
    if(!isFinite(surface)||surface<p.y-.284||surface>p.y+.377)continue
    p.y=surface+.077
    if(this.rows.some(q=>q.p.distanceToSquared(p)<4.92))continue
    const az=r(0,TAU)
    this.rows.push({p,dir,stem,az,pos:V(),f:r(.707,1.37),n:r.int(3,6),lit:r(.673,1.11)})
   }
  }
 }
 step(air,j,t,brightness){
  if(brightness<.009)return
  const scene=j.firefly,hand=scene.hand,p=j.hero,cam=air.set.film.camera.position
  const lights=this.lights
  lights.length=0
  for(const item of this.rows){
   const {p:s,az,dir,stem,n,pos}=item
   const gap=p.distanceToSquared(s)
   if(gap>15*15)continue
   const f=t*item.f
   const high=.5+.5*cos(f*1.391+az)
   const phase=az+t*2.39
   const pulse=.5+.5*cos(phase)
   const passing=ramp(3.54,.48,gap)
   const wake=j.windCall*ramp(64,2,gap)+passing
   const drift=.112+.223*high*high+.397*wake
   pos.copy(s).addScaledVector(dir,.11*cos(f*1.261+az)-.118+.322*passing)
   pos.addScaledVector(stem,.169*sin(f*1.466-az)+.084*wake)
   pos.y+=drift
   const floor=item.p.y
   const cover=brightness*ramp(225,126,gap)*ramp(.541,1.267,cam.distanceTo(pos))
   const intensity=cover*item.lit*(.53+.47*pulse)
   const spread=.078+.059*high+.089*wake
   for(let i=0;i<n;i++){
    const a=phase*(.549+.053*i)+i*2.399
    const r=spread*(.43+.76*i/n)
    dot.copy(pos).addScaledVector(dir,cos(a)*r).addScaledVector(stem,sin(a)*r)
    dot.y=max(floor,dot.y+spread*(.09+.627*sin(a*1.741+az)))
    const clear=air.face?ramp(.234,.476,air.face.distanceTo(dot)):1.
    const twinkle=.56+.44*sin(1.748*f+.91*i+az)
    const size=.064+.041*twinkle
    air.specks.put(dot,0,size,size,0,i===0?cream:yellow,intensity*clear*(.351+.537*twinkle))
   }
   if(gap>63)continue
   item.priority=gap*.616+pos.distanceToSquared(cam)*.384
   item.power=(.417-.189*hand)*intensity*ramp(63,28,gap)
   let k=lights.length
   while(k>0&&lights[k-1].priority>item.priority){lights[k]=lights[k-1];k--}
   lights[k]=item
  }
  const u=air.set.light.u,count=min(lights.length,u.fire.value.length-u.fireCount.value)
  const last=lights[count]?.priority??101
  for(let i=0;i<count;i++){
   const k=lights[i],limit=ramp(last,last*.74,k.priority)
   if(k.power*limit<.001)continue
   const q=k.pos
   u.fire.value[u.fireCount.value++].set(q.x,q.y,q.z,k.power*limit)
  }
  if(scene.active)escort(air,scene,t,brightness)
 }
}

// On release, one spiral uncoils into the line of travel. After a
// cancelled reach the arrival is brief, with no second burst of light.
function escort(air,v,t,w){
 const hero=air.charms.cast?.hero
 if(!hero)return
 const away=v.away,calling=ramp(.21,.89,v.age)*ramp(1.826,1.122,away)
 if(calling<=0)return
 const cluster=air.visitor.source
 const forward=v.direction
 const along=forward.clone().setY(0).normalize(),across=side(along)
 for(let i=0;i<11;i++){
  const u=i/11,entry=ramp(.278,.963+u*.536,v.age)
  const angle=t*1.474+i*2.399
  const part=calling*ramp(0,.32,entry)
  const release=ramp(0,1.86,away)
  const radius=(.137+.217*u+.1*sin(angle*1.84))*(1.-release*.73)+.791*(1.-entry)
  middle.copy(cluster)
  // The escort spreads behind the rising insect before following her.
  middle.addScaledVector(forward,-.396*u*bell(release))
  middle.addScaledVector(along,.077*(1.-release))
  dot.copy(middle).addScaledVector(across,cos(angle)*radius).addScaledVector(along,sin(angle)*radius)
  dot.y+=.074+u*.231+.098*sin(angle*.63)-.257*u*bell(release)
  const clear=air.face?ramp(.294,.524,air.face.distanceTo(dot)):1.
  const twinkle=.49+.46*cos(9.71*i+t*3.12)
  const size=.039+.013*twinkle+.033*release
  air.specks.put(dot,0,size,size,0,i%5===3?cool:cream,clear*part*(.17+.54*twinkle))
 }
}

