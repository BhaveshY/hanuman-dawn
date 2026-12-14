import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {V,M,Q,UP} from '../src/math.js'
import {GroundPlants,plantFrame,flex} from '../src/world/parting.js'
import {windArrival,pressure} from '../src/play/wind-art.js'
import {grassPress} from '../src/world/grass.js'
import {standView} from '../src/world/stand-view.js'
import {plantSample} from '../src/world/understory.js'

function plant(){return {p:V(.23,0,.07),height:1.04,span:.36,freq:19,x:0,z:0,vx:0,vz:0}}
test('a contact tips a plant at its planted stem, a second gust and the recoil do not shrink it',()=>{
 const t=plant(),q=Q().setFromAxisAngle(UP,.46)
 const pose=M().compose(t.p,q,V(1.02,.872,1.02)),tip=V(.07,.96,.06)
 const length=tip.clone().applyMatrix4(pose).distanceTo(t.p)
 let x=0,bounce=0
 for(let i=0;i<148;i++){
  flex(t,1/60,i<16?[{p:V(),r:.36,force:1}]:[],null,null)
  const m=plantFrame(pose,t)
  assert.ok(V().setFromMatrixPosition(m).equals(t.p))
  assert.ok(Math.abs(tip.clone().applyMatrix4(m).distanceTo(t.p)-length)<1e-10)
  x=Math.max(x,t.x);bounce=Math.min(bounce,t.x)
 }
 assert.ok(x>.56&&bounce<-.023)
 assert.equal(t.x,0)
 flex(t,1/60,[],{front:{p:V(),angle:1.17,travel:.084,reach:3.72},radius:.42,age:.00067},null)
 assert.ok(t.x>0)
 const r=plant()
 flex(r,1/60,[],null,{p:V(.63,0,.11),radius:.38,age:.31})
 assert.ok(r.x<0)
})
test('the first instance stays visible exactly once as detail changes at either edge of a tile',()=>{
 const n=17,k=2,mats=Array.from({length:n},(_,i)=>M().makeTranslation(i*1.1,0,0))
 const scene=new T.Scene(),ink=new T.MeshBasicMaterial()
 const far=new T.InstancedMesh(plantSample(k),ink,n)
 mats.forEach((v,i)=>far.setMatrixAt(i,v))
 far.computeBoundingSphere()
 const tile={mesh:far,p:far.boundingSphere.center,r:far.boundingSphere.radius}
 const beds=new GroundPlants(scene,ink,[{tile,mats,kind:k,entries:[],near:[]}])
 const near=beds.buffers[k],v=M()
 const centers=m=>Array.from({length:m.count},(_,i)=>{m.getMatrixAt(i,v);return Math.round(v.elements[12]*10)})
 for(const x of [-14,-6,.05,4,8.05,16,19,25,11,0,55]){
  beds.step({position:V(x,1,0)},null,1/60)
  assert.deepEqual([...centers(near),...centers(far)].sort((a,b)=>a-b),mats.map((_,i)=>i*11))
 }
 for(const m of beds.buffers)for(const data of Object.values(m.geometry.attributes)){
  assert.ok(data.array.every(Number.isFinite),m.name)
 }
})

test('grass only retains the grounded toe and heals after leaving or resuming',()=>{
 const pads=Array.from({length:6},()=>new T.Vector4(0,0,0,0))
 pads[1].set(.082,.081,.017,142)
 pads[2].set(.08,.021,.154,196)
 pads[4].set(-.141,.186,.035,142)
 pads[5].set(-.142,.108,.144,196)
 const j={time:2,m:{ground:true},hero:V()}
 const {values:{heelTrail,heelBox},step}=grassPress(pads,{soil:()=>0})
 const count=()=>heelTrail.filter(p=>p.w>0).length
 step(j);j.time+=1/60;step(j)
 assert.equal(count(),1)
 assert.equal(heelTrail[0].z,.154)
 const {x,z}=heelTrail[0]
 assert.ok(heelBox.x<=x-.162&&heelBox.z>=x+.162&&heelBox.y<=z-.162&&heelBox.w>=z+.162)
 const boost=heelTrail[0].w
 for(let k=0;k<120;k++){j.time+=1/60;step(j)}
 assert.equal(count(),1)
 assert.equal(heelTrail[0].w,boost)
 j.m.ground=false;j.time+=.51;step(j)
 assert.ok(heelTrail[0].w>0&&heelTrail[0].w<boost)
 j.time+=.52;step(j);j.time+=.39;step(j)
 assert.equal(count(),0)
 assert.ok(heelBox.x>heelBox.z)
 j.m.ground=true;j.time+=.025;step(j)
 assert.equal(count(),1)
 j.m={ground:true};j.time+=.01;step(j)
 assert.equal(count(),0)
})

test('bending starts at release and reaches the grass and tall flowers together',()=>{
 const pads=Array.from({length:6},()=>new T.Vector4(1e3,0,0,0))
 const j={time:2,m:{},hero:V(),trial:{p:V(.45,.1,1.3),ring:{p:V(),age:.17,radius:1.75}},
  arts:{wave:{start:2.1,travel:.22,p:V(.31,.1,.047),angle:Math.PI*.5,reach:5.82,charged:true,grade:.2}}}
 const {step,values:v}=grassPress(pads)
 step(j)
 assert.equal(v.pulse.w,0);assert.equal(v.ring.w,0)
 j.time=2.24;j.trial.ring.age=.42;step(j)
 assert.equal(v.ring.w,1.75)
 assert.equal(v.pulse.x,.31)
 assert.ok(v.pulse.w>3.18&&v.pulse.w<5.82)
 assert.ok(v.heading.x>.999&&v.heading.z===.2)
 assert.equal(v.visitors[0].z,1.3)
 assert.equal(v.stopAir.x,0)
 j.time=2.34;j.trial.ring=null;step(j)
 assert.equal(v.ring.w,1.75)
 assert.ok(Math.abs(v.stopAir.x-.1)<1e-8)
 j.time=2.86;j.trial=null;step(j)
 assert.equal(v.ring.w,0);assert.equal(v.pulse.w,0)
 assert.equal(v.visitors[0].w,0)
})

test('arc and drift arrive on time and impart a similar impulse at 30, 60 and 120 Hz',()=>{
 for(const charged of [true,false]){
  const front={p:V(),angle:Math.PI*.5,charged,travel:charged?.116315:.075702,reach:charged?5.82:2.966}
  for(const d of [.385,.983,1.47,2.4,front.reach-.05,front.reach,front.reach+.18]){
   const arrival=windArrival(front,d),peaks=[]
   assert.ok(Math.abs(pressure(front,arrival)-d)<1e-7)
   for(const hz of [30,60,120]){
    const t=plant()
    t.p.set(d,0,0)
    let top=0,bottom=0
    for(let i=0;i<2*hz;i++){
     const age=i/hz
     flex(t,1/hz,[],age<.431?{front,radius:pressure(front,age),age}:null,null)
     if(age<arrival-.141)assert.equal(t.x,0)
     top=Math.max(top,t.x);bottom=Math.min(bottom,t.x)
    }
    assert.ok(top>.41&&bottom<-.009&&Math.abs(t.x)<.001,`response at ${hz} Hz, ${d} m, ${top} to ${bottom}`)
    peaks.push(top)
   }
   assert.ok(Math.max(...peaks)/Math.min(...peaks)<1.17,JSON.stringify(peaks))
  }
  front.gap=2.5
  assert.equal(windArrival(front,2.51),Infinity)
  assert.equal(pressure(front,1),2.5)
 }
})


test('The grove and its reflection share bark, with the original shadow casters left intact',()=>{
 const scene=new T.Scene(),ink=new T.MeshBasicMaterial()
 const geo=new T.BoxGeometry(1,6,1)
 function stand(...xs){
  const source=new T.InstancedMesh(geo,ink,xs.length)
  xs.forEach((x,i)=>source.setMatrixAt(i,M().makeTranslation(x,0,-12)))
  source.computeBoundingSphere()
  source.layers.enable(2)
  scene.add(source)
  return source
 }
 const a=stand(-5,24),b=stand(1.38,88),distant=stand(0)
 distant.visible=false
 b.layers.enable(4)
 const batch=standView(scene,[a,b,distant]),cam=new T.PerspectiveCamera(51,1.3,.03,90)
 const light={u:{hero:{value:V(0,0,-3)},breeze:{value:1}}}
 function check(layer,xs){
  cam.updateMatrixWorld()
  batch.prepare(cam,light,layer)
  const [m]=scene.children.filter(x=>x.visible&&x.layers.isEnabled(layer))
  assert.equal(m.count,xs.length)
  const pose=M()
  xs.forEach((x,i)=>{
   m.getMatrixAt(i,pose)
   assert.ok(Math.abs(pose.elements[12]-x)<.00001)
  })
  assert.equal(m.layers.isEnabled(2),false)
  batch.restore()
  assert.deepEqual(scene.children.map(o=>o.visible),[true,true,false,false])
  assert.deepEqual([a.count,b.count],[2,2])
  assert.ok(a.layers.isEnabled(2)&&b.layers.isEnabled(2))
 }
 check(0,[-5,1.38])
 check(4,[1.38])
 cam.position.x=24
 check(0,[24])
})


test('The sun, the river and the eye keep matching leaves, tints and detail indices',()=>{
 const scene=new T.Scene(),ink=new T.MeshBasicMaterial()
 const fine=new T.BoxGeometry(.4,.25,.6)
 fine.setAttribute('accent',new T.Float32BufferAttribute(Array(fine.attributes.position.count).fill(.75),1))
 const coarse=fine.clone()
 coarse.setIndex([0,2,1])
 const variant={fine,coarse}
 function branch(xs,colours,layers){
  const mesh=new T.InstancedMesh(fine,ink,xs.length)
  for(const layer of layers)mesh.layers.enable(layer)
  xs.forEach((x,i)=>{
   mesh.setMatrixAt(i,M().makeTranslation(x,0,-12))
   mesh.setColorAt(i,new T.Color(colours[i]))
  })
  mesh.computeBoundingSphere()
  scene.add(mesh)
  return {mesh,variant}
 }
 const a=branch([21,-1],[0x225511,0x33aa22],[3,4])
 const b=branch([1,22],[0x992212,0x0000ff],[3])
 const batches=standView(scene,[])
 batches.add([a,b])
 const sun=new T.OrthographicCamera(-3,3,3,-3,.01,64)
 const light={u:{hero:{value:V(0,0,-3)},breeze:{value:1}}}
 function check(layer,x,rows){
  sun.position.x=x
  sun.updateMatrixWorld()
  batches.prepare(sun,light,layer)
  const visible=scene.children.filter(m=>m.visible&&m.layers.isEnabled(layer))
  assert.equal(visible.length,rows.length)
  rows.forEach(([g,expected],row)=>{
   const m=visible[row],pose=M(),tint=new T.Color()
   assert.equal(m.geometry,g)
   assert.equal(m.count,expected.length)
   expected.forEach(([x,colour],i)=>{
    m.getMatrixAt(i,pose)
    m.getColorAt(i,tint)
    assert.equal(pose.elements[12],x)
    assert.equal(tint.getHex(),colour)
   })
  })
  batches.restore()
  assert.deepEqual(scene.children.map(o=>o.visible),[true,true,false,false])
  assert.deepEqual([a.mesh.count,b.mesh.count],[2,2])
 }
 check(3,0,[[fine,[[-1,0x33aa22],[1,0x992212]]]])
 check(4,21,[[fine,[[21,0x225511]]]])
 a.mesh.geometry=coarse
 check(3,21,[[fine,[[22,0x0000ff]]],[coarse,[[21,0x225511]]]])
 check(0,0,[[fine,[[1,0x992212]]],[coarse,[[-1,0x33aa22]]]])
 check(4,10,[])
 assert.equal(a.mesh.geometry,coarse)
 assert.equal(b.mesh.geometry,fine)
})
