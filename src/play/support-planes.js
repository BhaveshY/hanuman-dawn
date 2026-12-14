// An upper surface and its underside use the same barycentric plane.
// Keep the original double precision. Only the cell lists are integers.
// A plane can belong to several cells without copying its coefficients.
const stride=9
export class SupportPlanes{
 constructor(capacity){
  this.data=new Float64Array(stride*capacity)
  this.next=0
 }
 add(x,y,z,ux,uz,vx,vz,dy,ey){
  const at=this.next,p=this.data
  p[at]=x;p[at+1]=y;p[at+2]=z
  p[at+3]=ux;p[at+4]=uz;p[at+5]=vx;p[at+6]=vz
  p[at+7]=dy;p[at+8]=ey
  this.next+=stride
  return at
 }
 height(list,x,z,base,cap=Infinity,sign=1,margin=0){
  const p=this.data
  for(let i=0;i<list.length;i++){
   const k=list[i],dx=x-p[k],dz=z-p[k+2]
   const u=dx*p[k+3]+dz*p[k+4]
   if(u< -margin||u>1+margin)continue
   const v=dx*p[k+5]+dz*p[k+6]
   if(v< -margin||v+u>1+margin)continue
   const y=sign*(p[k+1]+u*p[k+7]+v*p[k+8])
   if(y<=cap&&y>base)base=y
  }
  return base
 }
}
