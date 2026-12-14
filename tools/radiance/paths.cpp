#include "trace.hpp"
using namespace valley;
int main(){
 World scene;
 scene.prepare(".cache/radiance/");
 for(auto q:{Vec{0,1,0},Vec{2.3f,1.21f,-6.61f},Vec{10,1,-6},Vec{91,1,0},Vec{355,133,6},Vec{334,87,9}}){
  printf("Origin %.2f %.2f %.2f\n",q.x,q.y,q.z);
  for(auto sv:{Vec{.47f,.62f,-.52f},Vec{.47f,.42f,-.88f},Vec{0,1,0},Vec{-.3f,.6f,.37f},Vec{-.12f,-1,0}}){
   Vec d=unit(sv);int n=0,foliage=0;float t=0;
   printf("  [%.2f %.2f %.2f] ",d.x,d.y,d.z);
   do{
    Hit hit=scene.shoot(q+d*t,d,58-t);
    if(!hit.face)break;
    t+=hit.t+.00037f;
    if(hit.face->surface==1||hit.face->surface==2)foliage++;
    if(n<3||(!n&&d.y<0)){
     auto f=hit.face;
     printf("t%.2f <%u, p%.1f/%.1f/%.1f> ",t,f->surface,f->p.x,f->p.y,f->p.z);
    }
    n++;
   }while(n<1000&&t<58);
   printf(" | %d / %d leaves\n",n,foliage);
  }
 }
}
