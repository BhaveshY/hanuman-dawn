// Standalone offline tracer for the dawn scene. C++20 with no external
// libraries. Opaque triangles and alpha-tested clusters share one BVH.
#pragma once
#include <algorithm>
#include <array>
#include <atomic>
#include <cmath>
#include <chrono>
#include <cstdio>
#include <cstdint>
#include <fstream>
#include <string>
#include <stdexcept>
#include <thread>
#include <vector>
#include <utility>
#include <numeric>
using namespace std;
namespace valley {
constexpr float PI=3.14159265359f, DIST_MAX=1.e20f,EPS=.00021f;
inline float clip(float x){return min(1.f,max(0.f,x));}
inline float smooth(float a,float b,float x){float u=clip((x-a)/(b-a));return u*u*(3-2*u);}
struct Vec {
 float x=0,y=0,z=0;
 constexpr float operator[](int a)const{return a==0?x:a==1?y:z;}
 constexpr Vec operator+(Vec d)const{return {x+d.x,y+d.y,z+d.z};}
 constexpr Vec operator-(Vec d)const{return {x-d.x,y-d.y,z-d.z};}
 constexpr Vec operator*(Vec d)const{return {x*d.x,y*d.y,z*d.z};}
 constexpr Vec operator*(float s)const{return {x*s,y*s,z*s};}
 constexpr Vec& operator+=(Vec d){return *this=*this+d;}
};
inline Vec small(Vec a,Vec b){return {min(a.x,b.x),min(a.y,b.y),min(a.z,b.z)};}
inline Vec big(Vec a,Vec b){return {max(a.x,b.x),max(a.y,b.y),max(a.z,b.z)};}
inline Vec mix(Vec a,Vec b,float t){return a+(b-a)*t;}
inline Vec cross(Vec a,Vec b){return {a.y*b.z-a.z*b.y,a.z*b.x-a.x*b.z,a.x*b.y-a.y*b.x};}
inline float dot(Vec a,Vec b){return a.x*b.x+a.y*b.y+a.z*b.z;}
inline float lum(Vec a){return .27f*a.x+.63f*a.y+.1f*a.z;}
inline Vec unit(Vec x){return x*(1.f/sqrtf(max(1.e-23f,dot(x,x))));}
inline double seconds(){
 return chrono::duration<double>(chrono::steady_clock::now().time_since_epoch()).count();
}
template<typename T> vector<T> readFile(const string& path) {
 ifstream in(path,ios::binary|ios::ate);
 if(!in)throw runtime_error("Cannot open "+path);
 size_t size=in.tellg();
 if(!size||size%sizeof(T))throw runtime_error("Invalid size for "+path);
 in.seekg(0);vector<T> v(size/sizeof(T));
 if(!in.read(reinterpret_cast<char*>(v.data()),size))throw runtime_error("Incomplete "+path);
 return v;
}
template<typename T> void writeFile(const string& path,const vector<T>& data) {
 ofstream out(path,ios::binary);
 if(!out.write(reinterpret_cast<const char*>(data.data()),data.size()*sizeof(T)))throw runtime_error("Cannot write "+path);
}
struct Box {
 Vec low={DIST_MAX,DIST_MAX,DIST_MAX},high={-DIST_MAX,-DIST_MAX,-DIST_MAX};
 void add(Vec p){low=small(low,p);high=big(high,p);}
 void grow(Box a){low=small(low,a.low);high=big(high,a.high);}
 float area()const{
  Vec d=high-low;
  return d.x*d.y+d.y*d.z+d.z*d.x;
 }
};
struct MeshFace {
 Vec p,u,v,diffuse;
 uint16_t uv[6];uint32_t surface;
 Box bounds()const{Box b;b.add(p);b.add(p+u);b.add(p+v);return b;}
};
static_assert(sizeof(MeshFace)==64);
struct Node {
 Box box;
 uint32_t first=0;uint32_t count=0;
};
static_assert(sizeof(Node)==32);
struct Segment {
 Vec start,dir,inv;
 explicit Segment(Vec p,Vec d):start(p),dir(d) {
  auto safe=[](float f){return abs(f)<1.e-18f?copysignf(1.e18f,f):1.f/f;};
  inv={safe(d.x),safe(d.y),safe(d.z)};
 }
 float nearBox(Box b,float limit)const{
  Vec l=(b.low-start)*inv,r=(b.high-start)*inv;
  Vec a=small(l,r),z=big(l,r);
  float near=max(max(a.x,a.y),max(EPS,a.z));
  float far=min(min(z.x,z.y),min(limit,z.z));
  return near<=far+2.e-5f?near:DIST_MAX;
 }
};
struct Hit {
 float t;
 const MeshFace* face=nullptr;
 explicit Hit(float far):t(far){}
};
struct World {
 vector<MeshFace> faces;
 vector<Node> nodes;
 vector<unsigned char> leaves;
 size_t side=0;
 void prepare(const string& dir){
  auto baseline=seconds();
  faces=readFile<MeshFace>(dir+"triangles.bin");
  leaves=readFile<unsigned char>(dir+"leaf.mask");
  side=llround(sqrt(leaves.size()));
  if(side*side!=leaves.size())throw runtime_error("Invalid foliage mask");
  const auto n=faces.size();
  struct Item {Box box;Vec c;int i;};
  vector<Item> items;items.reserve(n);
  for(unsigned i=0;i<n;++i){
   const auto& f=faces[i];
   items.push_back({f.bounds(),f.p+(f.u+f.v)*(1.f/3),int(i)});
  }
  nodes.reserve(n);nodes.resize(2);
  // Binned surface area heuristic. Split large leaves even when the
  // material contains many overlapping alpha cards.
  constexpr int B=12;
  auto divide=[&](auto&& self,int node,int begin,int end,int level)->void{
   Box world,centres;
   for(int i=begin;i<end;i++){world.grow(items[i].box);centres.add(items[i].c);}
   nodes[node]={world,(uint32_t)begin,(uint32_t)(end-begin)};
   const int count=end-begin;
   if(count<=4||level>62)return;
   float cost=(count-.72f)*world.area();
   int axis=-1,split=-1;
   Vec span=centres.high-centres.low;
   for(int ax=0;ax<3;ax++){
    if(span[ax]<.000001f)continue;
    int hits[B]={};
    Box box[B];
    float scale=B/span[ax],base=centres.low[ax];
    for(int i=begin;i<end;i++){
     auto& a=items[i];int k=min(B-1,int((a.c[ax]-base)*scale));
     hits[k]++;box[k].grow(a.box);
    }
    int left=0,right=0;Box l,r;
    float price[B]={};
    for(int j=0;j<B-1;j++){
     l.grow(box[j]);left+=hits[j];price[j]=left?left*l.area():0;
    }
    for(int j=B-1;j>0;j--){
     r.grow(box[j]);right+=hits[j];
     float score=price[j-1]+(right?right*r.area():0);
     if(right>0&&right<count&&score<cost){cost=score;axis=ax;split=j;}
    }
   }
   if(axis<0&&count<=10)return;
   int mid=begin;
   if(axis>=0){
    float scale=B/span[axis],base=centres.low[axis];
    auto first=partition(items.begin()+begin,items.begin()+end,[&](auto& p){
     return (p.c[axis]-base)*scale<split;
    });
    mid=first-items.begin();
   }
   if(mid==end||mid==begin)mid=(begin+end)/2;
   int child=nodes.size();
   nodes[node].first=child;nodes[node].count=0;
   nodes.resize(child+2);
   self(self,child,begin,mid,level+1);
   self(self,child+1,mid,end,level+1);
  };
  divide(divide,0,0,n,0);
  vector<MeshFace> packed;packed.reserve(n);
  for(auto& q:items)packed.push_back(faces[q.i]);
  faces.swap(packed);
  printf("%zu triangles, %zu BVH nodes in %.2fs\n",n,nodes.size(),seconds()-baseline);
  fflush(stdout);
 }
 bool leaf(const MeshFace& f,float u,float v)const{
  float a=1-u-v;
  int i=int((a*f.uv[0]+u*f.uv[2]+v*f.uv[4])*(side/65535.f));
  int j=int((a*f.uv[1]+u*f.uv[3]+v*f.uv[5])*(side/65535.f));
  return leaves[min(int(side)-1,max(0,j))*side+min(int(side)-1,max(0,i))]>=82;
 }
 template<bool shadow=false>
 Hit shoot(Vec p,Vec d,float limit=112)const{
  Segment ray(p,d);
  Hit h(limit);
  struct Work{uint32_t node;float near;};
  Work stack[72];
  int top=0;
  stack[top++]={0,0};
  while(top){
   auto task=stack[--top];
   if(task.near>h.t)continue;
   const Node* a=&nodes[task.node];
   while(!a->count){
    const Node* b=&nodes[a->first];
    float l=ray.nearBox(b->box,h.t);
    float r=ray.nearBox(b[1].box,h.t);
    uint32_t near=l<=r?0:1;
    if(max(l,r)<=h.t)stack[top++]={a->first+1-near,max(l,r)};
    if(min(l,r)>h.t){a=nullptr;break;}
    a=b+near;
   }
   if(!a)continue;
   for(uint32_t i=a->first;i<a->first+a->count;i++){
    const auto& f=faces[i];
    Vec ab=cross(d,f.v);float det=dot(f.u,ab);
    if(abs(det)<1.e-11f)continue;
    float inv=1.f/det;
    Vec rel=p-f.p;
    float u=inv*dot(rel,ab);
    if(u<0||u>1)continue;
    Vec cb=cross(rel,f.u);
    float v=inv*dot(d,cb);
    if(v<0||u+v>1)continue;
    float t=inv*dot(f.v,cb);
    if(t<=EPS||t>=h.t)continue;
    if(f.surface==1&&!leaf(f,u,v))continue;
    h.t=t;h.face=&f;
    if constexpr(shadow)return h;
   }
  }
  return h;
 }
};
} // namespace valley

