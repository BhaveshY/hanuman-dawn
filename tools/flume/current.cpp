// Steady, depth-weighted potential flow. Face conductances are shared
// by adjacent cells and vanish at boundaries. Four nested Cartesian grids
// resolve the channel first and the small eddies along ledges last.
// Compute once on a CPU. Only the two packed fields travel to the browser.
#include <cstdint>
#include <cstdio>
#include <cstdlib>
#include <cmath>
#include <algorithm>
#include <array>
#include <fstream>
#include <iostream>
#include <string>
#include <vector>
using Byte=std::uint8_t;
using Grid=std::vector<float>;
using std::min;using std::max;
constexpr int W=2048,H=448,N=W*H;
constexpr float res=8.f;
float sat(float v){return std::clamp(v,0.f,1.f);}
float lerp(float a,float b,float w){return a+(b-a)*w;}
float smooth(float l,float h,float x){
 const float t=sat((x-l)/(h-l));
 return t*t*(3-2*t);
}
float bilinear(const Grid& g,float x,float y,int w=W,int h=H){
 x=std::clamp(x,.001f,w-1.001f);
 y=std::clamp(y,.001f,h-1.001f);
 int i=int(y)*w+int(x);
 return lerp(lerp(g[i],g[i+1],x-int(x)),lerp(g[i+w],g[i+w+1],x-int(x)),y-int(y));
}
void diffuse(Grid &m,int rounds,float weight=.94f){
 Grid t(m.size());
 for(int r=0;r<rounds;r++){
  for(int i=W+1;i<N-W-1;i++)
   t[i]=lerp(m[i],(m[i-1]+m[i+1]+m[i-W]+m[i+W]+4*m[i])*.125f,weight);
  t.swap(m);
 }
}
// Smooth a density over a known physical width by separable box passes.
void box(Grid &m,int step,int repeats){
 Grid scratch(N);
 for(int q=0;q<repeats;q++){
  const float scale=1.f/(2*step+1);
  for(int y=0;y<H;y++){
   float sum=0;
   for(int x=0;x<W;x++){
    int k=y*W+x;
    sum+=m[k];if(x>2*step)sum-=m[k-2*step-1];
    if(x>=step)scratch[k-step]=sum*scale;
   }
  }
  std::fill(m.begin(),m.end(),0);
  for(int y=0;y<H;y++)for(int x=0;x<W;x++){
   const int k=y*W+x;
   float t=(y>0?m[k-W]:0.f)+scratch[k]*scale;
   if(y>2*step)t-=scratch[k-(2*step+1)*W]*scale;
   m[k]=t;
  }
  for(int i=0;i<N-step*W;i++)m[i]=max(0.f,m[i+step*W]);
 }
}
struct Stencil {int i;float l,r,a,b;};
float face(float a,float b){return 2*a*b/max(.0001f,a+b);}
Grid pressure(const Grid& depth){
 Grid coarse;
 for(int shift=8;shift;shift>>=1){
  const int w=W/shift,h=H/shift;
  Grid p(w*h),fluid(w*h);
  const float dx=shift/res;
  const int in=int(16.f/dx),out=int(236.f/dx);
  for(int y=0;y<h;y++)for(int x=0;x<w;x++){
   const int k=y*w+x;
   float d=0;
   for(int a=0;a<shift;a++)for(int b=0;b<shift;b++)d+=min(4.5f,depth[(y*shift+a)*W+x*shift+b]);
   d/=shift*shift;
   // Depth-averaged conductance over a rough bed. A thin film over
   // protruding shingle carries much less flow than a deep channel.
   fluid[k]=d<.027f?0.f:.042f+std::pow(sat(d/4.15f),.88f);
   float u=(x+.5f)*dx;
   if(!coarse.empty()&&x>in&&x<out)u=bilinear(coarse,(x-.5f)*.5f,(y-.5f)*.5f,w/2,h/2);
   p[k]=u;
  }
  std::vector<Stencil> active;
  for(int y=1;y<h-1;y++)for(int x=in+1;x<out;x++){
   const int k=y*w+x;
   const float c=fluid[k];if(!c)continue;
   float l=face(c,fluid[k-1]),r=face(c,fluid[k+1]);
   float a=face(c,fluid[k-w]),b=face(c,fluid[k+w]);
   const float v=l+r+a+b;
   if(v>0)active.push_back({k,l/v,r/v,a/v,b/v});
  }
  const int count=shift==8?3430:shift==4?1230:shift==2?539:312;
  const float omega=shift==8?1.961f:1.923f;
  double residual=0;
  for(int j=0;j<count;j++){
   residual=0;
   for(auto s:active){
    const int k=s.i;
    const float r=(p[k-1]-p[k])*s.l+(p[k+1]-p[k])*s.r+(p[k-w]-p[k])*s.a+(p[k+w]-p[k])*s.b;
    p[k]+=omega*r;
    residual+=std::abs(r);
   }
  }
  std::cout<<w<<" x "<<h<<" active "<<active.size()<<" mean pressure update "<<residual/active.size()<<"\n";
  coarse.swap(p);
 }
 return coarse;
}
Grid distance(const Grid& depth){
 Grid s(N);
 for(int i=0;i<N;i++)s[i]=depth[i]<.027f?0:4;
 constexpr float u=1/res,v=1.414214f/res;
 for(int a:{1,-1})for(int j=W+1;j<N-W-1;j++){
  const int i=a==1?j:N-1-j;
  s[i]=min(min(s[i],s[i-a]+u),min(s[i-a*W]+u,v+min(s[i-a*(W-1)],s[i-a*(W+1)])));
 }
 for(float &v:s)v=max(0.f,v-.5f*u);
 diffuse(s,2);
 return s;
}
float length(float x,float z){return std::sqrt(x*x+z*z);}
int main(int argc,char**argv){
 if(argc!=2)return 1;
 const std::string label=argv[1],prefix=".cache/flume/"+label;
 const bool flood=label=="high";
 std::ifstream in(prefix+".bin",std::ios::binary);
 Grid d(N),impact(N);
 std::vector<Byte> kind(N);
 in.read((char*)d.data(),N*sizeof(float));
 in.read((char*)impact.data(),N*sizeof(float));
 in.read((char*)kind.data(),N);
 if(!in)return 2;
 Grid phi=pressure(d),edge=distance(d);
 for(float &f:impact)f=sat(f*1.15f);
 Grid plume=impact;
 box(plume,14,3);box(impact,4,3);
 Grid u(N),v(N),plunge(N);
 std::vector<int> active;
 // Recover velocities from the conducting faces. A short outward
 // flow from each plunge pool disturbs the base through-current.
 for(int i=W+1;i<N-W-1;i++){
  if(d[i]<.027f)continue;
  active.push_back(i);
  const int col=i%W;
  const float x=54+(col+.5f)/res;
  auto speed=[&](int a){
   bool aWet=d[i-a]>.027f,bWet=d[i+a]>.027f;
   const float below=aWet?(phi[i-a]-phi[i]):0.f,above=bWet?(phi[i]-phi[i+a]):0.f;
   return (below+above)*.5f*res;
  };
  float ux=speed(1),uz=speed(W);
  const float reach=smooth(62,76,x)*smooth(298,287,x);
  const float calm=smooth(124,137,x),gorge=smooth(163,176,x)*smooth(225,200,x);
  const float white=smooth(134,142,x)*smooth(164,152,x);
  const float belt=(.55f+calm*.84f+.42f*white+.31f*gorge)*(flood?1.63f:1.f);
  const float slip=(.27f+.73f*smooth(.0f,1.58f,d[i]))*smooth(0,.111f,edge[i]);
  float flow=length(ux,uz);
  const float strength=reach*slip*belt*std::pow(max(.002f,flow),.61f)/max(.04f,flow);
  const float fall=plunge[i]=sat(plume[i]*3.1f+.89f*impact[i]);
  ux=ux*strength+120*(plume[i-1]-plume[i+1])*slip;
  uz=uz*strength+120*(plume[i-W]-plume[i+W])*slip;
  if(fall>.021f){
   // Direction of the two lip normals projected into the pools.
   ux-=(x>240?1.21f:.0f)*fall;
   uz+=(x>240?.19f:-1.45f)*fall;
  }
  float scale=3.82f/max(3.82f,length(ux,uz));
  u[i]=ux*scale;v[i]=uz*scale;
 }
 diffuse(u,2);diffuse(v,2);
 Grid supply(N),white(N),next(N);
 for(int i:active){
  float speed=length(u[i],v[i]);
  float shear=length(u[i-W]-u[i+W],v[i-1]-v[i+1])*res*.5f;
  float strain=length(u[i-1]-u[i+1],v[i-W]-v[i+W])*res*.5f;
  float current=smooth(.14f,1.6f,speed+.14f*strain);
  float near=1-smooth(.09f,.64f,edge[i]);
  float shallow=1-smooth(.0f,.59f,d[i]);
  float crest=near*(.61f+.482f*current)+.44f*smooth(.37f,2.1f,shear+.74f*strain);
  supply[i]=white[i]=sat((.092f+.93f*current)*crest+.19f*shallow*current+1.23f*plunge[i]);
 }
 // Transport a marker for entrained air down each side of the stones.
 // Midpoint backtracing with decay bounds the lifetime of a wake.
 for(int frame=0;frame<57;frame++){
  constexpr float a=res*.069f;
  for(int i:active){
   float x=i%W,y=i/W;
   float hx=x-.5f*a*u[i],hy=y-.5f*a*v[i];
   float bx=x-a*bilinear(u,hx,hy),by=y-a*bilinear(v,hx,hy);
   float s=bilinear(white,bx,by)*.952f;
   float spread=(white[i-W]+white[i+W]+white[i-1]+white[i+1])*.25f;
   next[i]=max(supply[i],lerp(s,spread,.094f));
  }
  white.swap(next);
 }
 diffuse(white,2);
 // Extrapolate just under the rim so a wave can slide a few centimetres
 // up a rock without abruptly losing horizontal momentum.
 for(int pass=0;pass<2;pass++){
  for(int i=W+1;i<N-W-1;i++){
   if(d[i]>=.027f)continue;
   float count=0,x=0,z=0,a=0;
   for(int q:{i-1,i+1,i-W,i+W}){
    if(d[q]<.027f)continue;
    count++;x+=u[q];z+=v[q];a+=white[q];
   }
   if(count>0){u[i]=x/count;v[i]=z/count;white[i]=a/count;d[i]=-.1f;}
  }
  for(auto &x:d)if(x==-.1f)x=.03f;
 }
 std::vector<Byte> rgba(4*N);
 auto byte=[](float x){return Byte(std::lround(255*sat(x)));};
 for(int i=0;i<N;i++){
  if(!std::isfinite(u[i]+v[i]+white[i]))return 3;
  rgba[4*i]=byte(.5f+u[i]/8);
  rgba[4*i+1]=byte(.5f+v[i]/8);
  rgba[4*i+2]=byte(white[i]);
  rgba[4*i+3]=byte(edge[i]/2.55f);
 }
 std::ofstream out(prefix+".rgba",std::ios::binary);
 out.write((char*)rgba.data(),rgba.size());
 return out?0:4;
}
