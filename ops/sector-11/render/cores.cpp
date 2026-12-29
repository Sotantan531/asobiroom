// Offline conservative sight solids for carved furniture.
// Scan oriented GLB surfaces in both directions along all three axes. A
// cell centre is eligible only if inside material in *both* near/far LOD.
// Fit a limited number of overlapping internal prisms to that intersection.
// This leaves intentional holes under desks, in chairs and around garments.
#include <algorithm>
#include <array>
#include <cassert>
#include <cmath>
#include <cstdint>
#include <cstdio>
#include <iostream>
#include <vector>
using namespace std;

using Point = array<float,3>;
using Coord = array<int,3>;
struct Model {
  vector<Point> v;
  vector<uint32_t> indices;
  Model(){
    uint32_t n,j;
    cin.read(reinterpret_cast<char*>(&n),4);
    cin.read(reinterpret_cast<char*>(&j),4);
    assert(cin && n<1000000 && j<6000000 && j%3==0);
    v.resize(n); indices.resize(j);
    cin.read(reinterpret_cast<char*>(v.data()),n*12);
    cin.read(reinterpret_cast<char*>(indices.data()),j*4);
    assert(cin);
  }
};
struct Prism {
  Coord a,b;
  int volume() const {return (b[0]-a[0])*(b[1]-a[1])*(b[2]-a[2]);}
};
struct Grid {
  int step,count;
  Coord origin,d;
  vector<uint8_t> cells;
  vector<int> sums;
  unsigned random=7151965;
  unsigned draw(){random=1664525u*random+1013904223u;return random;}
  Grid(const array<Model,2>& m) {
    Coord lo={50000,50000,50000},hi={-50000,-50000,-50000};
    for(const auto& g:m)for(Point p:g.v)for(int i=0;i<3;i++){
      lo[i]=min(lo[i],int(floor(1000.*p[i])));
      hi[i]=max(hi[i],int(ceil(1000.*p[i])));
    }
    step=5; // half to one and a half centimetres for the main furniture
    for(int i=0;i<3;i++)step=max(step,(hi[i]-lo[i]+343)/344);
    for(int i=0;i<3;i++){
      origin[i]=lo[i]-2*step;
      d[i]=6+(hi[i]-lo[i])/step;
    }
    count=d[0]*d[1]*d[2];
    cells.assign(count,1);
    for(const auto& g:m)for(int k=0;k<3;k++)scan(g,k);
  }
  int index(int x,int y,int z)const{return x+d[0]*(y+d[1]*z);}
  int index(const Coord& a)const{return index(a[0],a[1],a[2]);}
  void scan(const Model& m, int k){
    int i=(k+1)%3,j=(k+2)%3;
    vector<int16_t> entry(count,0);
    using D = array<double,3>;
    vector<D> local;
    for(auto p:m.v){
      D point;
      // The same sub-millimetre displacement on each axis avoids coincident
      // grid lines and shared diagonals without changing at a new triangle.
      for(int n=0;n<3;n++)point[n]=(1000.*p[n]-origin[n])/step-.00291*(n+1);
      local.push_back(point);
    }
    for(size_t it=0;it<m.indices.size();it+=3){
      const auto& a=local.at(m.indices[it]);
      const auto& b=local.at(m.indices[it+1]);
      const auto& c=local.at(m.indices[it+2]);
      const double ix=b[i]-a[i],iy=b[j]-a[j],jx=c[i]-a[i],jy=c[j]-a[j];
      const double det=ix*jy-jx*iy;
      if(abs(det)<1e-12)continue;
      const int x0=ceil(min({a[i],b[i],c[i]})),x1=floor(max({a[i],b[i],c[i]}));
      const int y0=ceil(min({a[j],b[j],c[j]})),y1=floor(max({a[j],b[j],c[j]}));
      Coord p;
      for(p[j]=y0;p[j]<=y1;p[j]++)for(p[i]=x0;p[i]<=x1;p[i]++){
        const double u=p[i]-a[i],v=p[j]-a[j];
        const double s=(u*jy-v*jx)/det,t=(ix*v-iy*u)/det;
        if(s<0||t<0||s+t>1.)continue;
        p[k]=ceil(a[k]+s*(b[k]-a[k])+t*(c[k]-a[k]));
        entry[index(p)]+=det<0?1:-1;
      }
    }
    Coord p;
    for(p[i]=0;p[i]<d[i];p[i]++)for(p[j]=0;p[j]<d[j];p[j]++){
      int w=0;
      for(p[k]=0;p[k]<d[k];p[k]++){
        const int n=index(p);
        w+=entry[n];
        entry[n]=w;
      }
      for(p[k]=0;p[k]<d[k];p[k]++){
        const int n=index(p);
        if(entry[n]<=0||entry[n]-w<=0)cells[n]=0;
      }
    }
  }
  void accumulate(const vector<uint8_t>& input,vector<int>& out){
    // Zero at axis 0. A prism can be tested by 8 array reads.
    out.assign(count,0);
    for(int z=1;z<d[2];z++)for(int y=1;y<d[1];y++){
      int u=0;
      for(int x=1;x<d[0];x++){
        u+=input[index(x-1,y-1,z-1)];
        out[index(x,y,z)]=u+out[index(x,y-1,z)]+out[index(x,y,z-1)]-out[index(x,y-1,z-1)];
      }
    }
  }
  int sum(const vector<int>& a,const Prism& box)const{
    const auto [x,y,z]=box.a;
    const auto [u,v,w]=box.b;
    return a[index(u,v,w)]-a[index(x,v,w)]-a[index(u,y,w)]+a[index(x,y,w)]-
      a[index(u,v,z)]+a[index(x,v,z)]+a[index(u,y,z)]-a[index(x,y,z)];
  }
  bool fits(const Prism& b)const{return b.volume()==sum(sums,b);}
  void expand(Prism& box,int axis){
    int lo=0,hi=box.a[axis];
    while(lo<hi){
      int mid=(lo+hi)/2;
      box.a[axis]=mid;
      if(fits(box))hi=mid;else lo=mid+1;
    }
    box.a[axis]=lo;
    lo=box.b[axis];hi=d[axis]-1;
    while(lo<hi){
      int mid=(lo+hi+1)/2;
      box.b[axis]=mid;
      if(fits(box))lo=mid;else hi=mid-1;
    }
    box.b[axis]=lo;
  }
  // Grow an interior nucleus in all six directions, to avoid stretching
  // the very first dimension to the tips of a crown or an elbow.
  void grow(Prism& box,Coord order,Coord pace){
    bool live[3][2]={{true,true},{true,true},{true,true}};
    bool change=true;
    while(change){
      change=false;
      for(int k:order)for(int side=0;side<2;side++){
        if(!live[k][side])continue;
        auto &edge=side?box.b[k]:box.a[k];
        const int dir=side?1:-1;
        int step=min(pace[k],side?d[k]-1-edge:edge);
        while(step>0){
          edge+=step*dir;
          if(fits(box)){change=true;break;}
          edge-=step*dir;
          step/=2;
        }
        if(!step)live[k][side]=false;
      }
    }
  }
  void carve(int limit, bool rounded){
    vector<int> points,free;
    vector<uint8_t> remain=cells;
    accumulate(cells,sums);
    for(int i=0;i<count;i++)if(cells[i])points.push_back(i);
    const int total=points.size();
    cout<<"[";
    int n=0;
    while(n<limit && points.size()>.025*total){
      accumulate(remain,free);
      int best=0;
      Prism win={};
      for(int k=0;k<(rounded?207:107);k++){
        const int i=points[(draw()>>2)%points.size()];
        Coord a={i%d[0],i/d[0]%d[1],i/d[0]/d[1]};
        Coord order{0,1,2};
        do{
          Prism box={a,{a[0]+1,a[1]+1,a[2]+1}};
          if(k<107)for(int axis:order)expand(box,axis);
          else {
            int f=k%3+1;
            Coord ratio={4*f,4*((k/3)%4+1),4*((k/12)%3+1)};
            grow(box,order,ratio);
          }
          bool thick=true;
          for(int j=0;j<3;j++)if(box.b[j]-box.a[j]<=1)thick=false;
          if(!thick)continue;
          int newly=sum(free,box);
          if(newly>best){best=newly;win=box;}
        }while(next_permutation(order.begin(),order.end()));
      }
      if(best<max(4,total/2000))break;
      assert(fits(win));
      // Stop short of each outer sample. Never round out to a voxel edge.
      if(n++)cout<<",";
      cout<<"[";
      for(int j=0;j<3;j++)cout<<(origin[j]+step*win.a[j]+1)<<",";
      for(int j=0;j<3;j++)cout<<(origin[j]+step*(win.b[j]-1)-1)<<(j==2?"]":",");
      Coord a;
      for(a[2]=win.a[2];a[2]<win.b[2];a[2]++)
        for(a[1]=win.a[1];a[1]<win.b[1];a[1]++)
          for(a[0]=win.a[0];a[0]<win.b[0];a[0]++)remain[index(a)]=0;
      points.erase(remove_if(points.begin(),points.end(),[&](int p){return !remain[p];}),points.end());
    }
    cout<<"]";
    cerr<<"pitch="<<step<<"mm cells="<<total<<" cores="<<n<<" cover="<<((total-points.size())*100/max(1,total))<<"%\n";
  }
};
int main(int argc,char** argv){
  assert(argc==2||argc==3);
  array<Model,2> m;
  Grid(m).carve(atoi(argv[1]),argc==3);
}
