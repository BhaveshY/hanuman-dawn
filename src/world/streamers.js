import * as T from 'three'
import {V} from '../math.js'
import {sprayLayer} from '../film/light.js'

// A pair of edges travelling through space. Width may be camera-facing
// for vapour or follow a real swept surface. Caps fade along the curve,
// with one bright thread and a much softer sheet of disturbed air.
export class Streamers {
 constructor(set,scene,count=5200){
  const g=this.geo=new T.BufferGeometry()
  const attr=(name,k)=>{
   const a=new T.BufferAttribute(new Float32Array(count*2*k),k).setUsage(T.DynamicDrawUsage)
   g.setAttribute(name,a)
   return a
  }
  this.p=attr('position',3);this.d=attr('along',3);this.director=attr('blade',3)
  this.rgba=attr('lightTint',4);this.uv=attr('travel',4)
  const indices=this.indices=new T.BufferAttribute(new Uint16Array(count*6),1).setUsage(T.DynamicDrawUsage)
  g.setIndex(indices);g.setDrawRange(0,0)
  const m=new T.ShaderMaterial({...sprayLayer,side:T.DoubleSide,forceSinglePass:true,
   uniforms:{clock:set.light.u.seconds},
   vertexShader:`
    attribute vec4 lightTint,travel;
    attribute vec3 along,blade;
    varying vec4 pigment;varying vec3 lane;
    void main(){
     vec3 tangent=normalize(along);
     vec3 face=cross(tangent,cameraPosition-position);
     face*=inversesqrt(max(.0000001,dot(face,face)));
     vec3 axis=dot(blade,blade)>.00001?blade:face;
     vec3 pt=position+axis*travel.x;
     vec4 eye=viewMatrix*vec4(pt,1.);
     pigment=vec4(lightTint.rgb,lightTint.a*smoothstep(.19,.62,-eye.z));
     lane=travel.yzw;
     gl_Position=projectionMatrix*eye;
    }
   `,fragmentShader:`
    uniform float clock;
    varying vec4 pigment;varying vec3 lane;
    void main(){
     float u=lane.x,x=lane.y,f=abs(lane.z);
     float phase=clock*6.37+u*17.91+f*35.4;
     float twist=sin(phase)+.46*sin(phase*3.1);
     float w=x+.055*twist;
     float width=fwidth(w)*.36;
     float line=exp(-abs(w+.06)*10./(1.+width*10.));
     float veil=max(0.,1.-abs(x));
     float layer=sin(w*23.+twist+u*12.);
     float shine=pow(max(0.,1.-abs(w*.98-.37)),23.);
     float alpha=.516*line+.314*veil*veil+.123*shine+.051*veil*layer;
     if(lane.z<0.)alpha=.096*line+.38*veil*veil+.074*shine+.067*veil*layer;
     gl_FragColor=vec4(pigment.rgb*(.82+.319*line),clamp(alpha*pigment.a,.0,.946));
    }`})
  const band=this.mesh=new T.Mesh(g,m)
  band.name='Threads of wind'
  band.visible=false;band.frustumCulled=false;band.renderOrder=5
  scene.add(band)
  this.clear()
 }
 clear(){this.n=0;this.j=0;this.mesh.visible=false}
 path(count,colour,seed,point){
  if(count<1||this.n+2*(count+1)>this.p.count)return
  let before=null,cur=point(0,0),next
  const d=V()
  for(let k=0;k<=count;k++){
   const u=k/count
   if(k<count)next=point((k+1)/count,k+1)
   else next=cur
   d.subVectors(next.p,before?.p||cur.p)
   if(d.lengthSq()<1e-8)d.set(0,0,1)
   const {p,axis,w,alpha,c=colour}=cur,i=this.n
   for(const s of [-1,1]){
    const v=this.n++
    this.p.setXYZ(v,p.x,p.y,p.z);this.d.setXYZ(v,d.x,d.y,d.z)
    this.director.setXYZ(v,axis?.x||0,axis?.y||0,axis?.z||0)
    this.rgba.setXYZW(v,c.r,c.g,c.b,alpha)
    this.uv.setXYZW(v,w*s,u,s,seed)
   }
   if(k>0){
    const ix=this.indices.array
    ix[this.j++]=i-2;ix[this.j++]=i-1;ix[this.j++]=i;ix[this.j++]=i
    ix[this.j++]=i-1;ix[this.j++]=i+1
   }
   before=cur;cur=next
  }
 }
 finish(){
  const m=this.mesh
  if(!this.j)return
  const upload=(a,n)=>{a.clearUpdateRanges();a.addUpdateRange(0,n*a.itemSize);a.needsUpdate=true}
  m.visible=true
  for(const a of Object.values(this.geo.attributes))upload(a,this.n)
  upload(this.indices,this.j);this.geo.setDrawRange(0,this.j)
 }
}
