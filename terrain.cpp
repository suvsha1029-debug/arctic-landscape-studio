// Heights and distances are in scene units. The water plane is y = 0.
// Build with the command in README.md.
constexpr int N=193;
constexpr float WIDTH=256.f;
static float heights[N*N];
static float clamp(float x,float a,float b){return x<a?a:(x>b?b:x);}
static float hash(int x,int z){
    unsigned n=unsigned(x)*374761393u+unsigned(z)*668265263u;
    n=(n^(n>>13))*1274126177u;
    return float(n^(n>>16))/4294967295.f;
}
static float noise(float x,float z){
    int i=int(__builtin_floorf(x)),j=int(__builtin_floorf(z));
    float u=x-i,v=z-j;
    u=u*u*(3-2*u); v=v*v*(3-2*v);
    return (hash(i,j)*(1-u)+hash(i+1,j)*u)*(1-v)+(hash(i,j+1)*(1-u)+hash(i+1,j+1)*u)*v;
}
static float rock(float x,float z){
    return noise(x*.035f,z*.035f)*.54f+noise(x*.09f,z*.09f)*.28f+noise(x*.23f,z*.23f)*.13f+noise(x*.58f,z*.58f)*.05f;
}
static float peak(float x,float z,float cx,float cz,float rx,float rz,float h){
    float dx=(x-cx)/rx,dz=(z-cz)/rz;
    return h*clamp(1-__builtin_sqrtf(dx*dx+dz*dz),0,1);
}
extern "C" {
int grid(){return N;}
float* field(){return heights;}
void reset(int scene){
    for(int j=0;j<N;j++)for(int i=0;i<N;i++){
        float x=WIDTH*(float(i)/(N-1)-.5f),z=WIDTH*(float(j)/(N-1)-.5f);
        float n=rock(x+10,z+23);
        float center=-11+29*(noise(0,z*.014f+3)-.5f);
        float shore=clamp((__builtin_fabsf(x-center)-10-(z+50)*.06f)/28,0,1);
        float h=-5+shore*(4+15*n)+2*(n-.5f);
        h+=shore*(peak(x,z,-59,-50,51,57,49)+peak(x,z,-84,-86,47,48,33)+
            peak(x,z,57,-72,55,48,50)+peak(x,z,91,-38,38,54,36)+peak(x,z,-90,25,47,60,23))*(.45f+n);
        if(scene==1) h=2.8f+4*(n-.5f);
        if(scene==2) h=-7+n*2;
        heights[j*N+i]=h;
    }
}
void brush(float x,float z,float radius,float strength,int mode){
    // Only visit the rectangle touched by the brush, including boundary cells.
    auto index=[](float p){return int(clamp((p+WIDTH/2)*(N-1)/WIDTH,0,N-1));};
    int left=index(x-radius),right=index(x+radius),top=index(z-radius),bottom=index(z+radius);
    for(int j=top;j<=bottom;j++)for(int i=left;i<=right;i++){
        float dx=WIDTH*(float(i)/(N-1)-.5f)-x,dz=WIDTH*(float(j)/(N-1)-.5f)-z;
        float q=1-(dx*dx+dz*dz)/(radius*radius);
        if(q<=0)continue;
        float &h=heights[j*N+i],weight=q*q*strength;
        if(mode==0)h+=weight;
        if(mode==1)h-=weight;
        if(mode==2)h+=(2-h)*clamp(weight*.28f,0,1);
        if(mode==3 && h>-4)h+=(-4-h)*clamp(weight*.56f,0,1);
        h=clamp(h,-20,70);
    }
}
}
