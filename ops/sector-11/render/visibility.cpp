// Build-time illumination visibility. Coordinates are in fine voxel units.
// March from each source only over its bounded sphere of influence. The
// far-field term is smooth and is baked separately from local direct light.
#include <cmath>
#include <algorithm>
#include <cstdint>
using namespace std;
extern "C" void deposit(const uint8_t* occ,float* dst,int nx,int ny,int nz,
                         float lx,float ly,float lz,float power,float radius,int sky){
    const int rx=nx*2, rz=nz*2;
    const int loX=max(0,(int)(lx-radius*3)),loY=max(0,(int)(ly-radius*3)),loZ=max(0,(int)(lz-radius*3));
    const int hiX=min(nx,(int)(lx+radius*3)+1),hiY=min(ny,(int)(ly+radius*3)+1),hiZ=min(nz,(int)(lz+radius*3)+1);
    for(int y=loY;y<hiY;y++) for(int z=loZ;z<hiZ;z++){
        const float dy=y+.5f-ly,dz=z+.5f-lz;
        for(int x=loX;x<hiX;x++){
            const float dx=x+.5f-lx;
            const float dist2=(dx*dx+dy*dy+dz*dz)/9;
            if(dist2>radius*radius)continue;
            const int count=(int)(sqrtf(dist2)*7.8f);
            const float ratio=2.f/max(1,count);
            const float ax=dx*ratio,ay=dy*ratio,az=dz*ratio;
            float px=lx*2+ax*2,py=ly*2+ay*2,pz=lz*2+az*2;
            float vis=1;
            for(int k=2;k<count-1;k++,px+=ax,py+=ay,pz+=az){
                if(occ[((int)py*rz+(int)pz)*rx+(int)px]){
                    vis=.018f;break;
                }
            }
            float r=1-dist2/(radius*radius);
            float q=power*vis*r*r/(dist2+(sky?5.f:.181f));
            dst[(y*nz+z)*nx+x]+=q;
        }
    }
}
