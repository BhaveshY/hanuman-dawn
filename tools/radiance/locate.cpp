#include "trace.hpp"
using namespace valley;
int main(){
 World scene;
 scene.prepare(".cache/radiance/");
 const Vec origin[]={{0,1,0},{-.9f,1,.3f},{1.4f,1,-2.16f},{2.3f,1.21f,-6.61f},{5.4f,1.43f,-12.1f},{-3.37f,2.26f,-17.f},{-7.5f,3.8f,-22.67f},{-9.7f,4.2f,-24.12f},{-6.f,6.85f,-29.22f},{4.f,6.8f,-32.8f},{12.51f,7.8f,-36.8f},{3.87f,7.8f,-43.1f},{-1.6f,11.6f,-47.24f},{20,1,-12},{34,2,-14},{48,1,-11},{-16,1,-42}};
 for(int slope=13;slope<=47;slope+=2)for(int az=-42;az<=72;az+=3){
  float t=az*(PI/180),e=slope*(PI/180);
  Vec d={sinf(t)*cosf(e),sinf(e),-cosf(t)*cosf(e)};
  printf("%d %d",slope,az);
  for(auto p:origin){
   int n=0;
   for(int i=-4;i<=4;i++)for(int k=-4;k<=4;k++)n+=!scene.shoot<true>(p+Vec{i*.36f,0,k*.36f},d,58).face;
   printf(" %.3f",n/81.f);
  }
  printf("\n");
 }
}
