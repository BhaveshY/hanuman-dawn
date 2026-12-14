// A stack of pin transforms in the puppet maker's coordinates, y downward.
// Every articulated shape and ornament goes into one ordered GPU submission.
import * as T from 'three'
import {size,pieces} from './skin.js'

const capacity=4608
const basic=new Float32Array([1,0,0,1,0,0])
const cos=Math.cos,sin=Math.sin
const deg=Math.PI/180
function pin(o,i,x,y,a,b,c,d){
 const u=i[0],v=i[1],w=i[2],z=i[3]
 o[0]=u*a+w*b;o[1]=v*a+z*b;o[2]=u*c+w*d;o[3]=v*c+z*d
 o[4]=u*x+w*y+i[4];o[5]=v*x+z*y+i[5]
 return o
}
function corner(ar,i,m,x,y,u,v,r,g,b,a,kind,soft){
 ar[i]=m[0]*x+m[2]*y+m[4]
 ar[i+1]=m[1]*x+m[3]*y+m[5]
 ar[i+2]=u;ar[i+3]=v
 ar[i+4]=r;ar[i+5]=g;ar[i+6]=b;ar[i+7]=a
 ar[i+8]=kind;ar[i+9]=soft
}
function quad(s,m,x,y,w,h,u,v,p,q,colour,alpha,kind=0,soft=0){
 if(s.count===capacity||alpha<=.0005||s.alpha<=.0005)return
 const i=s.count++*40,ar=s.data
 const r=(colour>>16)/255,g=((colour>>8)&255)/255,b=(colour&255)/255,a=s.alpha*alpha
 corner(ar,i,m,x,y,u,v,r,g,b,a,kind,soft)
 corner(ar,i+10,m,x+w,y,u+p,v,r,g,b,a,kind,soft)
 corner(ar,i+20,m,x+w,y+h,u+p,v+q,r,g,b,a,kind,soft)
 corner(ar,i+30,m,x,y+h,u,v+q,r,g,b,a,kind,soft)
}
export class Stage{
 constructor(){
  this.stack=Array.from({length:32},()=>new Float32Array(6))
  this.spot=new Float32Array(6)
  this.data=new Float32Array(40*capacity)
  this.reset(16/9)
 }
 async load(){
  const ink=this.ink=await new T.TextureLoader().loadAsync('art/stage/skin.webp')
  ink.flipY=false;ink.premultiplyAlpha=true
  ink.colorSpace=T.NoColorSpace
  this.texture=new T.WebGLRenderTarget(1,1,{depthBuffer:false})
  const g=new T.BufferGeometry()
  const index=new Uint16Array(capacity*6)
  for(let i=0,k=0;i<capacity;i++){
   const j=i*4
   index[k++]=j;index[k++]=j+1;index[k++]=j+2
   index[k++]=j;index[k++]=j+2;index[k++]=j+3
  }
  g.setIndex(new T.BufferAttribute(index,1))
  const buffer=this.buffer=new T.InterleavedBuffer(this.data,10).setUsage(T.DynamicDrawUsage)
  g.setAttribute('position',new T.InterleavedBufferAttribute(buffer,2,0))
  g.setAttribute('uv',new T.InterleavedBufferAttribute(buffer,2,2))
  g.setAttribute('wash',new T.InterleavedBufferAttribute(buffer,4,4))
  g.setAttribute('inlay',new T.InterleavedBufferAttribute(buffer,2,8))
  const material=new T.ShaderMaterial({
   uniforms:{ink:{value:ink},field:{value:new T.Vector2()}},
   transparent:true,depthTest:false,depthWrite:false,forceSinglePass:true,
   side:T.DoubleSide,premultipliedAlpha:true,toneMapped:false,
   vertexShader:`
    attribute vec4 wash;
    attribute vec2 inlay;
    uniform vec2 field;
    varying vec2 at;
    varying vec4 pigment;
    varying vec2 spec;
    void main(){
     at=uv;pigment=wash;spec=inlay;
     gl_Position=vec4((position.xy-vec2(900.,506.25))*field,0.,1.);
    }`,
   fragmentShader:`
    varying vec2 at;
    varying vec4 pigment;
    varying vec2 spec;
    uniform sampler2D ink;
    void main(){
     vec4 colour=vec4(1.);
     if(spec.x<.5){
      colour=texture2D(ink,at,spec.y);
     }else if(spec.x<3.5){
      vec2 p=at*2.-1.;
      float r=dot(p,p);
      float soft=max(fwidth(r),.001);
      float a=1.-smoothstep(1.-soft,1.+soft,r);
      if(spec.x>2.5)a*=1.-smoothstep(0.,max(.004,spec.y),abs(1.-r));
      else if(spec.x>1.5)a*=exp(-r*4.27)*(1.-r);
      colour=vec4(a);
     }
     gl_FragColor=colour*vec4(pigment.rgb,1.)*pigment.a;
    }`})
  this.mesh=new T.Mesh(g,material);this.mesh.frustumCulled=false
  return this
 }
 reset(aspect){
  this.height=1012.5;this.width=aspect*this.height
  this.aspect=aspect;this.depth=this.count=0
  this.stack[0].set(basic)
  this.alpha=1;this.blur=0;this.tint=0xffffff
  this.edge=900-this.width*.5
  this.portrait=Math.max(0,Math.min(1,(1.27-aspect)*1.95))
  this.narrow=Math.max(0,Math.min(1,(.907-aspect)*2.36))
  this.fit=Math.min(1,Math.max(.484,this.width/1342))
 }
 frame(x=0,y=0,s=1,angle=0,sy=s){
  const c=cos(angle*deg),z=sin(angle*deg)
  return pin(this.spot,this.stack[this.depth],x,y,c*s,z*s,-z*sy,c*sy)
 }
 push(x=0,y=0,s=1,angle=0,sy=s){
  this.stack[this.depth+1].set(this.frame(x,y,s,angle,sy));this.depth++
 }
 pop(){this.depth--}
 point(x=0,y=0){
  const o=this.stack[this.depth]
  return [o[0]*x+o[2]*y+o[4],o[1]*x+o[3]*y+o[5]]
 }
 put(key,x=0,y=0,s=1,angle=0,alpha=1,sy=s,colour=this.tint){
  if(alpha*this.alpha<.0005)return
  const p=pieces[key],m=this.frame(x,y,s,angle,sy)
  quad(this,m,p[0],p[1],p[2],p[3],p[4]/size[0],p[5]/size[1],p[6]/size[0],p[7]/size[1],colour,alpha,0,this.blur)
 }
 oval(x,y,rx,ry,c,a=1,angle=0,mode=1,soft=0){
  quad(this,this.frame(x,y,1,angle),-rx,-ry,2*rx,2*ry,0,0,1,1,c,a,mode,soft)
 }
 shine(x,y,r,c=0xffefb7,a=1,ratio=1){
  this.oval(x,y,r,r*ratio,c,a,0,2)
 }
 box(x,y,w,h,c,a=1){
  quad(this,this.stack[this.depth],x,y,w,h,0,0,1,1,c,a,4)
 }
 pin(x,y,angle){this.put('star',x,y,.17,angle)}
 render(film){
  const {gl,flat,sceneTarget:r}=film
  const {mesh,buffer,texture}=this
  const f=1.125
  const w=Math.min(2048,Math.ceil(r.width*f)),h=Math.min(1800,Math.ceil(r.height*f))
  if(texture.width!==w||texture.height!==h)texture.setSize(w,h)
  mesh.material.uniforms.field.value.set(2/this.width,-2/this.height)
  buffer.clearUpdateRanges();buffer.addUpdateRange(0,40*this.count)
  buffer.needsUpdate=true
  mesh.geometry.setDrawRange(0,this.count*6)
  gl.setRenderTarget(texture);gl.render(mesh,flat)
 }
 release(){
  this.texture?.dispose();this.mesh?.geometry.dispose();this.mesh?.material.dispose();this.ink?.dispose()
 }
}

