export const noiseGLSL = `
float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float noise(vec2 p){
    vec2 a=floor(p), f=fract(p); f=f*f*(3.-2.*f);
    return mix(mix(hash(a),hash(a+vec2(1,0)),f.x),mix(hash(a+vec2(0,1)),hash(a+1.),f.x),f.y);
}
float fbm(vec2 p){return .55*noise(p)+.28*noise(p*2.03+7.)+.13*noise(p*4.1)+.04*noise(p*8.3);}
`;
export const skyVertex=`
varying vec3 ray;
void main(){ray=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}
`;
export const skyFragment=`
uniform float sunset,cover,mist,clock;
uniform vec3 sun;
uniform vec4 puffs[24];
uniform int puffCount;
varying vec3 ray;
`+noiseGLSL+`
void main(){
    vec3 d=normalize(ray);
    float h=max(d.y,0.);
    vec3 rim=mix(vec3(.63,.79,.85),vec3(1.,.52,.28),sunset*.85);
    vec3 zen=mix(vec3(.09,.32,.54),vec3(.14,.20,.38),sunset);
    vec3 col=mix(rim,zen,sqrt(h));
    float beam=max(0.,dot(d,sun));
    col+=vec3(1.,.56,.24)*(.27*pow(beam,12.)+1.8*smoothstep(.99945,.9998,beam));
    vec2 plane=d.xz/max(.035,d.y)*70.;
    vec2 drift=vec2(clock*.65,clock*.14);
    vec2 uv=(plane-drift)/96.;
    float cloud=fbm(uv);
    float paint=0.;
    for(int i=0;i<24;i++){
        if(i>=puffCount)break;
        vec2 delta=plane-(puffs[i].xy+drift);
        paint+=puffs[i].w*exp(-dot(delta,delta)/max(1.,puffs[i].z*puffs[i].z));
    }
    float mass=smoothstep(.79-cover*.42,.94-cover*.42,cloud+paint*.56);
    vec3 shadow=mix(vec3(.49,.59,.64),vec3(.43,.35,.41),sunset);
    vec3 bright=mix(vec3(.95,.98,1.),vec3(1.,.76,.61),sunset);
    col=mix(col,mix(bright,shadow,smoothstep(.43,.76,cloud+paint*.14)),mass*smoothstep(.015,.13,h));
    float angle=atan(d.x,d.z);
    float ridge=.017+.041*noise(vec2(angle*19.,4.))+.022*noise(vec2(angle*44.,8.));
    col=mix(col,mix(zen,rim,.66),1.-smoothstep(ridge-.002,ridge+.002,d.y));
    gl_FragColor=vec4(mix(col,rim,mist*.21*(1.-h)),1.);
    #include <colorspace_fragment>
}`;
export const waterVertex=`
varying vec3 world;
varying vec4 mirrorClip,screenClip;
uniform mat4 mirrorVP;
void main(){
    vec4 p=modelMatrix*vec4(position,1.);
    world=p.xyz; mirrorClip=mirrorVP*p; screenClip=projectionMatrix*viewMatrix*p;gl_Position=screenClip;
}`;
export const waterFragment=`
uniform sampler2D reflectionMap,underwater,heightMap;
uniform vec3 sun,haze;
uniform float clock,reflectivity,bend,opacity,mist;
varying vec3 world;
varying vec4 mirrorClip,screenClip;
`+noiseGLSL+`
void main(){
    vec2 p=world.xz;
    vec2 w=vec2(sin(p.x*.36+p.y*.18+clock*1.25),cos(p.y*.58-p.x*.07+clock*1.7))*.45;
    w+=vec2(noise(p*.8+clock*.4)-.5,noise(p*.9-clock*.38)-.5)*.55;
    vec2 uv=screenClip.xy/screenClip.w*.5+.5, mirrorUV=mirrorClip.xy/mirrorClip.w*.5+.5;
    vec2 tc=(p+128.)/256.;
    float bed=texture2D(heightMap,clamp((tc*192.+.5)/193.,0.,1.)).r;
    float depth=any(greaterThan(abs(tc-.5),vec2(.5)))?10.:max(0.,-bed);
    vec3 under=texture2D(underwater,clamp(uv+w*.009*bend*min(depth,1.),.001,.999)).rgb;
    vec3 tint=mix(vec3(.075,.33,.30),vec3(.024,.118,.145),smoothstep(0.,8.,depth));
    vec3 lake=mix(under,tint,1.-exp(-opacity*(.24+.48*depth)));
    vec3 viewDir=normalize(cameraPosition-world), n=normalize(vec3(w.x*.09,1.,w.y*.11));
    float fresnel=.11+.89*pow(1.-max(.0,dot(viewDir,n)),3.);
    vec3 ref=texture2D(reflectionMap,clamp(mirrorUV+w*.008,.001,.999)).rgb;
    lake=mix(lake,ref,clamp(reflectivity*(.27+fresnel*.76),0.,1.));
    lake+=vec3(1.,.72,.43)*pow(max(0.,dot(n,normalize(viewDir+sun))),170.)*.76;
    float dist=distance(world,cameraPosition);
    gl_FragColor=vec4(mix(lake,haze,1.-exp(-dist*dist*mist*mist)),1.);
    #include <colorspace_fragment>
}`;
