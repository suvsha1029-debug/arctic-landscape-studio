import * as T from './vendor/three.module.min.js';
import {skyVertex,skyFragment,waterVertex,waterFragment,noiseGLSL} from './shaders.js?v=render2';
import {gridPicker} from './terrain-grid.js';
import {woodland} from './trees.js?v=seasons1';
const $=id=>document.getElementById(id);
const canvas=document.querySelector('canvas');
const num=id=>Number($(id).value);
const clamp=T.MathUtils.clamp;

async function start(){
    const bytes=await fetch('./terrain.wasm');
    if(!bytes.ok)throw Error('Terrain engine could not load.');
    const {instance}=await WebAssembly.instantiate(await bytes.arrayBuffer());
    const kernel=instance.exports,N=kernel.grid();
    const heights=new Float32Array(kernel.memory.buffer,kernel.field(),N*N);
    kernel.reset(0);
    const renderer=new T.WebGLRenderer({canvas,antialias:true,powerPreference:'high-performance'});
    let mapsDirty=true, autoScale=1;
    const scene=new T.Scene(),camera=new T.PerspectiveCamera(47,1,.3,1800),mirror=camera.clone();
    const focus=new T.Vector3(0,13,-16);
    let yaw=.22,tilt=.15,distance=145;
    function orbit(){
        mapsDirty=true;
        camera.position.set(focus.x+distance*Math.sin(yaw)*Math.cos(tilt),focus.y+distance*Math.sin(tilt),
            focus.z+distance*Math.cos(yaw)*Math.cos(tilt));
        camera.lookAt(focus);camera.updateMatrixWorld();
    }
    const uni=(entries)=>Object.fromEntries(Object.entries(entries).map(([k,value])=>[k,{value}]));
    const haze=new T.Color(),sun=new T.Vector3();
    const skyU=uni({sunset:0,cover:.46,mist:0,clock:0,sun,puffCount:0,puffs:Array.from({length:24},()=>new T.Vector4())});
    const sky=new T.Mesh(new T.SphereGeometry(1180,36,18),new T.ShaderMaterial({
        side:T.BackSide,vertexShader:skyVertex,fragmentShader:skyFragment,uniforms:skyU,depthWrite:false
    }));
    sky.renderOrder=-10;scene.add(sky);
    const ambient=new T.HemisphereLight(0xd8edff,0x84977d,1.8),light=new T.DirectionalLight(0xffe6c7,2);
    scene.add(ambient,light);scene.fog=new T.FogExp2(0xbfcac8,.003);
    const geo=new T.PlaneGeometry(256,256,N-1,N-1);
    geo.rotateX(-Math.PI/2);
    const pos=geo.attributes.position,terrainMaterial=new T.MeshStandardMaterial({roughness:.98});
    const snowLine={value:0},groundTint={value:new T.Color(1,1,1)};
    terrainMaterial.onBeforeCompile=shader=>{
        shader.uniforms.snowLine=snowLine;
        shader.uniforms.groundTint=groundTint;
        shader.vertexShader='varying vec3 terrainPoint;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nterrainPoint=position;');
        shader.fragmentShader='varying vec3 terrainPoint;uniform float snowLine;uniform vec3 groundTint;\n'+noiseGLSL+shader.fragmentShader.replace('#include <color_fragment>',`
            vec3 p=terrainPoint;
            vec3 face=normalize(cross(dFdx(p),dFdy(p)));
            float grit=fbm(p.xz*.59), bands=sin(p.y*2.2+p.x*.14+grit*3.);
            vec3 tundra=mix(vec3(.09,.15,.086),vec3(.31,.27,.14),fbm(p.xz*.16));
            vec3 rock=mix(vec3(.19,.21,.22),vec3(.33,.32,.28),.48*grit+.24*bands+.25);
            vec3 ground=mix(rock,tundra,smoothstep(.57,.87,abs(face.y))*smoothstep(-1.,2.,p.y));
            ground*=groundTint;
            float snow=smoothstep(16.,25.,p.y+snowLine+(abs(face.y)-.75)*19.+grit*9.)*smoothstep(-.3,.7,p.y);
            diffuseColor.rgb=mix(ground*(.78+.35*grit),vec3(.77,.84,.86)*(.94+.08*grit),snow);
        `);
    };
    const terrain=new T.Mesh(geo,terrainMaterial);scene.add(terrain);
    terrain.layers.enable(1);ambient.layers.enable(1);light.layers.enable(1);
    geo.boundingSphere=new T.Sphere(new T.Vector3(0,25,0),195);
    geo.boundingBox=new T.Box3(new T.Vector3(-128,-21,-128),new T.Vector3(128,71,128));
    const pickTerrain=gridPicker(heights,N);
    const heightTex=new T.DataTexture(heights,N,N,T.RedFormat,T.FloatType);
    function surface(x0=0,z0=0,x1=N-1,z1=N-1){
        const normals=geo.attributes.normal,step=256/(N-1);
        for(let j=z0;j<=z1;j++)for(let i=x0;i<=x1;i++){
            const k=j*N+i;
            pos.setY(k,heights[k]);
            const left=Math.max(0,i-1),right=Math.min(N-1,i+1);
            const top=Math.max(0,j-1),bottom=Math.min(N-1,j+1);
            const nx=(heights[j*N+left]-heights[j*N+right])/((right-left)*step);
            const nz=(heights[top*N+i]-heights[bottom*N+i])/((bottom-top)*step);
            const inv=1/Math.sqrt(1+nx*nx+nz*nz);
            normals.setXYZ(k,nx*inv,inv,nz*inv);
        }
        const offset=3*(z0*N+x0),length=3*((z1-z0)*N+x1-x0+1);
        for(const attr of [pos,normals]){attr.addUpdateRange(offset,length);attr.needsUpdate=true;}
        heightTex.needsUpdate=true;mapsDirty=true;
    }
    function heightAt(x,z){
        const u=clamp((x+128)*(N-1)/256,0,N-1),v=clamp((z+128)*(N-1)/256,0,N-1);
        const i=Math.min(N-2,Math.floor(u)),j=Math.min(N-2,Math.floor(v)),a=u-i,b=v-j,k=j*N+i;
        return (1-b)*((1-a)*heights[k]+a*heights[k+1])+b*((1-a)*heights[k+N]+a*heights[k+N+1]);
    }
    surface();
    const forest=woodland(scene,heightAt,renderer,camera,light,ambient);forest.seed(0);forest.draw();
    function applySeason(){
        mapsDirty=true;
        const season=$('season').value;
        forest.style(season,$('tint').value,num('leaf-light')/100);
        snowLine.value={Spring:8,Summer:0,Autumn:3,Winter:24}[season];
        groundTint.value.setHex({Spring:0xecffce,Summer:0xffffff,Autumn:0xffc58c,Winter:0xdbebef}[season]);
    }
    for(const id of ['season','tint','leaf-light'])$(id).oninput=applySeason;
    const reflection=new T.WebGLRenderTarget(1,1),under=new T.WebGLRenderTarget(1,1);
    const waterU=uni({reflectionMap:reflection.texture,underwater:under.texture,heightMap:heightTex,mirrorVP:new T.Matrix4(),
        sun,haze,clock:0,reflectivity:.76,bend:.55,opacity:.55,mist:.003});
    const water=new T.Mesh(new T.PlaneGeometry(1800,1800),new T.ShaderMaterial({
        vertexShader:waterVertex,fragmentShader:waterFragment,uniforms:waterU
    }));
    water.rotation.x=-Math.PI/2;scene.add(water);
    const wind=new T.Vector2(.65,.14);
    let cloudStamps=[], tool='Orbit',clock=0;
    const actions=[['Orbit','⤾'],['Raise','△'],['Lower','▽'],['Level','━'],['Lake','≈'],['Plant','♧'],['Cloud','☁']];
    const info={Orbit:'Drag to orbit',Raise:'Drag to raise land',Lower:'Drag to lower land',Level:'Drag to level land',
        Lake:'Drag to carve a lake',Plant:'Drag to plant on land',Cloud:'Drag across the sky to add clouds'};
    function select(name){
        tool=name;$('plant-row').hidden=name!=='Plant';$('tip').textContent=info[name];ring.visible=false;
        for(const b of $('tools').children)b.setAttribute('aria-pressed',b.dataset.tool===name);
    }
    for(const [name,icon] of actions){
        const b=document.createElement('button');b.innerHTML='<b aria-hidden="true">'+icon+'</b>'+name;
        b.dataset.tool=name;b.onclick=()=>select(name);$('tools').append(b);
    }
    const ringGeo=new T.BufferGeometry();
    ringGeo.setAttribute('position',new T.Float32BufferAttribute(new Float32Array(3*64),3));
    const ring=new T.LineLoop(ringGeo,new T.LineBasicMaterial({color:0xffe797,depthTest:false}));
    ring.frustumCulled=false;ring.renderOrder=10;scene.add(ring);
    select('Orbit');
    function weather(){
        mapsDirty=true;
        const s=num('sun')/100,f=num('fog')/100;
        sun.set(-.38,.85-s*.81,-1).normalize();
        light.position.copy(sun).multiplyScalar(100);
        light.color.setRGB(1,.97-.3*s,.90-.43*s);light.intensity=2.2-s*.5;
        if(s!==lastSun){
            lastSun=s;
            clearTimeout(portraitTimer);
            portraitTimer=setTimeout(applySeason,140);
        }
        haze.setRGB(.60+s*.13,.72-s*.18,.76-s*.24);
        scene.fog.color.copy(haze);scene.fog.density=.0008+.009*f;
        skyU.sunset.value=s;skyU.cover.value=num('cloud')/100;skyU.mist.value=f;
        waterU.mist.value=scene.fog.density;waterU.reflectivity.value=num('reflect')/100;
        waterU.bend.value=num('refract')/100;waterU.opacity.value=num('opacity')/100;
    }
    for(const id of ['sun','cloud','fog','reflect','refract','opacity'])$(id).oninput=weather;
    let lastSun,portraitTimer;
    weather();
    function syncClouds(){
        mapsDirty=true;skyU.puffCount.value=cloudStamps.length;
        skyU.puffs.value.forEach((v,i)=>v.fromArray(cloudStamps[i]||[0,0,1,0]));
    }
    const previous=[],next=[];
    let sceneId=0;
    const snapshot=()=>({heights:heights.slice(),trees:forest.get(),clouds:cloudStamps.map(c=>c.slice()),sceneId});
    function buttons(){ $('undo').disabled=!previous.length;$('redo').disabled=!next.length;}
    function remember(){previous.push(snapshot());if(previous.length>24)previous.shift();next.length=0;buttons();}
    function restore(from,to){
        if(!from.length)return;
        to.push(snapshot());const v=from.pop();
        heights.set(v.heights);surface();forest.set(v.trees);cloudStamps=v.clouds;syncClouds();
        $('preset').value=sceneId=v.sceneId;buttons();
    }
    $('undo').onclick=()=>restore(previous,next);$('redo').onclick=()=>restore(next,previous);
    $('preset').onchange=()=>{remember();sceneId=num('preset');kernel.reset(sceneId);surface();
        forest.seed(sceneId);forest.draw();cloudStamps=[];syncClouds();};
    $('home').onclick=()=>{focus.set(0,13,-16);yaw=.22;tilt=.15;distance=145;orbit();};
    $('inspect').onclick=()=>{
        const planted=forest.get().filter(([x,z])=>heightAt(x,z)>.2);
        const sample=planted.filter(p=>p[2]===$('species').value).at(-1) || planted.at(-1);
        if(!sample){$('tip').textContent='Plant on exposed land to inspect it.';return;}
        const [x,z,species,variation]=sample;
        const frameHeight=species==='Grass'?1.1:(.74+variation*.79)*5.5;
        focus.set(x,heightAt(x,z)+frameHeight*.5,z);
        distance=Math.max(3.5,frameHeight*1.95);tilt=.15;orbit();
        select('Orbit');$('tip').textContent=species+' · drag to look around';
    };
    const ray=new T.Raycaster(),pointer=new T.Vector2(),plane=new T.Plane(new T.Vector3(0,1,0),0);
    function location(e){
        pointer.set(e.clientX/canvas.clientWidth*2-1,1-e.clientY/canvas.clientHeight*2);ray.setFromCamera(pointer,camera);
        if(tool==='Cloud'){
            const d=ray.ray.direction;
            return d.y>.025?new T.Vector3(d.x*70/d.y,70,d.z*70/d.y):null;
        }
        const p=pickTerrain(ray.ray) ||ray.ray.intersectPlane(plane,new T.Vector3());
        return p && Math.max(Math.abs(p.x),Math.abs(p.z))<128?p:null;
    }
    function hover(p){
        ring.visible=!!p && !['Orbit','Cloud'].includes(tool);
        if(!ring.visible)return;
        const r=num('size');
        for(let i=0;i<64;i++){
            const a=i*Math.PI/32,x=p.x+r*Math.cos(a),z=p.z+r*Math.sin(a);
            ringGeo.attributes.position.setXYZ(i,x,Math.max(0,heightAt(x,z))+.12,z);
        }
        ringGeo.attributes.position.needsUpdate=true;
    }
    let drag=null;
    function dab(p){
        if(!p)return;
        if(tool==='Cloud'){
            if(drag.last && drag.last.distanceTo(p)<8)return;
            if(!drag.changed){remember();drag.changed=true;}
            if(cloudStamps.length>=24)cloudStamps.shift();
            cloudStamps.push([p.x-clock*wind.x,p.z-clock*wind.y,10+num('size')*2,.94]);syncClouds();
        }else if(tool==='Plant'){
            if(heightAt(p.x,p.z)<.2 || drag.last && drag.last.distanceTo(p)<1.8)return;
            if(!drag.changed){remember();drag.changed=true;}
            forest.plant(p.x,p.z,$('species').value);
            for(let i=0;i<4;i++){
                const a=Math.random()*Math.PI*2,r=Math.sqrt(Math.random())*num('size')*.8;
                if(Math.abs(p.x+r*Math.cos(a))<128 && Math.abs(p.z+r*Math.sin(a))<128)
                    forest.plant(p.x+r*Math.cos(a),p.z+r*Math.sin(a),$('species').value);
            }
            forest.draw();mapsDirty=true;
        }else{
            if(!drag.changed){remember();drag.changed=true;}
            const mode=['Raise','Lower','Level','Lake'].indexOf(tool),r=num('size');
            const count=drag.last?Math.max(1,Math.ceil(drag.last.distanceTo(p)/(r*.28))):1;
            for(let i=1;i<=count;i++){
                const q=drag.last?drag.last.clone().lerp(p,i/count):p;
                kernel.brush(q.x,q.z,r,tool==='Lake'?3:1.8,mode);
            }
            const last=drag.last||p,grid=(v)=>(v+128)*(N-1)/256;
            const lo=(a,b)=>clamp(Math.floor(grid(Math.min(a,b)-r))-1,0,N-1);
            const hi=(a,b)=>clamp(Math.ceil(grid(Math.max(a,b)+r))+1,0,N-1);
            surface(lo(p.x,last.x),lo(p.z,last.z),hi(p.x,last.x),hi(p.z,last.z));forest.draw();
        }
        drag.last=p.clone();hover(p);
    }
    canvas.oncontextmenu=e=>e.preventDefault();
    canvas.onpointerdown=e=>{
        if(drag || e.button===1)return;
        canvas.setPointerCapture(e.pointerId);
        drag={id:e.pointerId,orbit:tool==='Orbit'||e.button===2,x:e.clientX,y:e.clientY,last:null,changed:false};
        if(!drag.orbit)dab(location(e));
    };
    canvas.onpointermove=e=>{
        if(drag && e.pointerId!==drag.id)return;
        if(drag?.orbit){
            yaw-=(e.clientX-drag.x)*.006;tilt=clamp(tilt+(e.clientY-drag.y)*.005,.10,1.44);
            drag.x=e.clientX;drag.y=e.clientY;orbit();return;
        }
        if(tool==='Orbit')return;
        const p=location(e);if(drag)dab(p);else hover(p);
    };
    canvas.onpointerup=canvas.onpointercancel=canvas.onlostpointercapture=e=>{if(drag?.id===e.pointerId)drag=null;};
    canvas.onpointerleave=()=>{ring.visible=false;};
    canvas.addEventListener('wheel',e=>{e.preventDefault();distance=clamp(distance*Math.exp(e.deltaY*.001),3,226);orbit();},{passive:false});
    function resize(){
        const choice=$('quality').value;
        const scale=choice==='performance' ? .68 : choice==='high' ? 1 : autoScale;
        renderer.setPixelRatio(Math.min(devicePixelRatio,choice==='high'?1.7:1.25)*scale);
        renderer.setSize(innerWidth,innerHeight,false);camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();
        mirror.projectionMatrix.copy(camera.projectionMatrix);
        const width=Math.min(innerWidth*(choice==='high' ? .8 : .5)*scale,choice==='high'?960:640);
        for(const target of [reflection,under])target.setSize(Math.max(1,Math.ceil(width)),Math.max(1,Math.ceil(width*innerHeight/innerWidth)));
        orbit();
    }
    $('quality').onchange=resize;
    window.addEventListener('resize',resize);resize();
    const reflectedFocus=new T.Vector3();
    let lastTime=performance.now(),lastMapTime=-Infinity,sampleTime=0,samples=0,fastWindows=0;
    renderer.setAnimationLoop(now=>{
        const elapsed=now-lastTime;lastTime=now;
        if(document.hidden)return;
        clock+=Math.max(0,Math.min(.1,elapsed/1000));
        if(elapsed>0 && elapsed<2000){
            sampleTime+=elapsed;samples++;
            if(sampleTime>=1800 && samples>=4){
                const fps=1000*samples/sampleTime;
                $('frame-rate').textContent=Math.round(fps)+' FPS';
                fastWindows=fps>55?fastWindows+1:0;
                if($('quality').value==='auto'){
                    const next=fps<35?Math.max(.60,autoScale-.14):fastWindows>=4?Math.min(1,autoScale+.06):autoScale;
                    if(next!==autoScale){autoScale=next;fastWindows=0;resize();}
                }
                sampleTime=0;samples=0;
            }
        }
        skyU.clock.value=waterU.clock.value=clock;
        forest.updateView();
        if(mapsDirty || now-lastMapTime>350){
            const refreshBed=mapsDirty;
            mirror.position.copy(camera.position);mirror.position.y*=-1;
            reflectedFocus.copy(focus);reflectedFocus.y*=-1;
            mirror.up.set(0,-1,0);mirror.lookAt(reflectedFocus);mirror.updateMatrixWorld();
            waterU.mirrorVP.value.multiplyMatrices(mirror.projectionMatrix,mirror.matrixWorldInverse);
            const cursor=ring.visible;ring.visible=false;water.visible=false;
            sky.position.copy(mirror.position);renderer.setRenderTarget(reflection);renderer.render(scene,mirror);
            if(refreshBed){
                camera.layers.set(1);renderer.setClearColor(haze);
                renderer.setRenderTarget(under);renderer.render(scene,camera);camera.layers.set(0);
            }
            ring.visible=cursor;water.visible=true;mapsDirty=false;lastMapTime=now;
        }
        sky.position.copy(camera.position);renderer.setRenderTarget(null);renderer.render(scene,camera);
    });
    canvas.dataset.ready='true';
}

start().catch(e=>{document.getElementById('tip').textContent='Unable to open the landscape. '+e.message;console.error(e);});
