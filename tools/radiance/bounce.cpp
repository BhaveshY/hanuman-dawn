#include "trace.hpp"
using namespace valley;

namespace {
struct Receiver { Vec p;float type; };
struct Transfer {
 float view=0;Vec bent={};
 Vec sky={};float vertical=0;
 Vec sun={};float ambient=0;
};
static_assert(sizeof(Transfer)==48);

uint32_t scramble(uint32_t seed){
 uint32_t v=seed*747796405u+2891336453u;
 uint32_t w=((v>>((v>>28u)+4u))^v)*277803737u;
 return (w>>22u)^w;
}
float rand01(uint32_t& seed){
 seed=seed*1664525u+1013904223u;
 return (seed>>8)*(.5f/8388608.0f);
}
Vec incident(float y,float angle){
 float d=sqrt(max(0.f,1-y*y));return {cosf(angle)*d,y,sinf(angle)*d};
}
Vec cosine(Vec normal,Vec hemisphere){
 Vec axis=abs(normal.x)>.8f?Vec{0,0,1}:Vec{1,0,0};
 Vec tangent=unit(cross(normal,axis)),binormal=cross(normal,tangent);
 return tangent*hemisphere.x+normal*hemisphere.y+binormal*hemisphere.z;
}
Vec sunAt(Vec p){
 // Direct light moves live. These are only reference directions for
 // daylight scattered off other surfaces in each stretch of country.
 Vec sun=mix({.604f,.263f,-.752f},{.831f,.55f,-.076f},smooth(45,76,p.x));
 sun=mix(sun,{.38f,.62f,-.77f},smooth(278,317,p.x));
 return unit(mix(sun,{.998f,.147f,.083f},smooth(97,121,p.y)));
}
Transfer integrate(const World& world,Vec p,Vec normal,int n,uint32_t seed,bool ground,int depth){
 Transfer sum;
 Vec sun=sunAt(p);
 float yoff=rand01(seed),aoff=rand01(seed);
 // Equal solid angle on the sphere for the movable sample and a
 // cosine-weighted hemisphere on the more finely spaced earth atlas.
 for(int i=0;i<n;++i){
  float k=(i+yoff)/n;
  Vec d=incident(ground?sqrtf(k):2*k-1.f,(i*.618033989f+aoff)*2*PI);
  if(ground)d=cosine(normal,d);
  float inclin=d.y;
  Vec pos=p,weight={1,1,1},ambient={},direct={};
  for(int j=0;j<=depth;j++){
   Hit hit=world.shoot(pos,d,94);
   if(j==0)sum.ambient+=smooth(.01f,ground?1.32f:1.88f,hit.t);
   if(!hit.face){
    if(d.y>-.005f){
     if(!j){sum.view++;sum.bent+=d;}
     else ambient+=weight;
    }
    break;
   }
   if(j==depth)break;
   const auto& f=*hit.face;
   Vec N=unit(cross(f.u,f.v));
   if(dot(N,d)>0)N=N*(-1.f);
   pos=pos+d*hit.t;
   bool thin=f.surface==1||f.surface==2;
   Vec refl=f.diffuse;
   if(thin)refl=big(refl,{.065f,.138f,.036f});
   weight=weight*refl;
   if(max({weight.x,weight.y,weight.z})<.0017f)break;
   // At each diffuse vertex, explicitly estimate reflected solar light.
   // Leaf blades transmit a fraction from behind, tinted by the leaf.
   float nl=dot(sun,N),light=nl>0?nl:(thin?-.54f*nl:0.f);
   if(light>.001f){
    Vec off=(nl>0?N:N*(-1.f))*.0024f;
    if(!world.shoot<true>(pos+off,sun,58.f).face)direct+=weight*(light/PI);
   }
   if(thin&&rand01(seed)<.33f)N=N*(-1.f);
   pos+=N*.0023f;
   d=cosine(N,incident(sqrtf(rand01(seed)),2*PI*rand01(seed)));
  }
  sum.sun+=direct;sum.sky+=ambient;
  sum.vertical+=inclin*lum(ambient+direct*4);
 }
 float scale=1.f/n;
 sum.view*=scale;sum.bent=sum.bent*scale;sum.sky=sum.sky*scale;
 sum.sun=sum.sun*scale;sum.ambient*=scale;
 sum.vertical=clamp(scale*sum.vertical/(.002f+lum(sum.sky+sum.sun*4)),-1.f,1.f);
 return sum;
}
}

int main(int argc,char** argv){
 const string base=".cache/radiance/";
 const int rays=argc>1?clamp(atoi(argv[1]),4,2048):64;
 const int floorRays=argc>2?clamp(atoi(argv[2]),4,2048):40;
 const int threads=argc>3?clamp(atoi(argv[3]),1,2):2;
 const int depth=argc>4?clamp(atoi(argv[4]),1,6):3;
 const int stride=argc>5?max(1,atoi(argv[5])):1;
 World world;
 world.prepare(base);
 for(string layer:{"space","floor"}){
  auto sites=readFile<Receiver>(base+layer+".bin");
  bool ground=layer=="floor";const int width=1024;
  int n=ground?floorRays:rays;
  if(ground&&sites.size()%width)throw runtime_error("Floor width");
  int sitesCount=sites.size();
  vector<Transfer> result(sitesCount);
  atomic_int cursor{0},hits{0};
  double start=seconds();
  printf("%s · %d sites, %d paths, %d bounces, %d workers\n",layer.c_str(),sitesCount,n,depth,threads);
  fflush(stdout);
  auto work=[&]{
   constexpr int slice=128;
   for(;;){
    int a=cursor.fetch_add(slice);
    if(a>=sitesCount)return;
    for(int i=a;i<min(a+slice,sitesCount);i++){
     auto o=sites[i];
     if(i%stride||o.type<0){result[i].ambient=-1;continue;}
     Vec normal={0,1,0};
     if(ground&&i%width&&i%width!=width-1&&i>=width&&i<sitesCount-width){
      Vec dz=sites[i+width].p-sites[i-width].p;
      Vec dx=sites[i+1].p-sites[i-1].p;
      normal=unit(cross(dz,dx));
     }
     result[i]=integrate(world,o.p,normal,n,scramble(uint32_t(i)+4171),ground,depth);
     hits++;
    }
    if(a>0&&a%32768==0){
     printf("  %d%%  %.1fs\n",int(100.*a/sitesCount),seconds()-start);fflush(stdout);
    }
   }
  };
  vector<thread> tasks;
  for(int k=1;k<threads;k++)tasks.emplace_back(work);
  work();
  for(auto& t:tasks)t.join();
  float vis=0,Y=0,S=0;
  for(auto& t:result){vis+=t.view;Y+=lum(t.sky);S+=lum(t.sun);}
  int done=hits;
  printf("%s, %d active · %.1fs, %.3f sky, %.4f skylight return, %.4f sunlight return\n",layer.c_str(),done,seconds()-start,vis/done,Y/done,S/done);
  fflush(stdout);
  if(stride==1)writeFile(base+layer+".transfer",result);
 }
}

