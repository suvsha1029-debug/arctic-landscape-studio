import * as T from './vendor/three.module.min.js';
import {profiles, treeParts} from './vegetation-geometry.js';

export function woodland(scene, heightAt,renderer,camera,sunLight,hemiLight) {
    const limit=2400, batches=new Map(), pose=new T.Object3D();
    const uniforms={snow:{value:0},light:{value:1}};
    const seasonalSnow={Spring:.16,Summer:0,Autumn:0,Winter:.76};
    let plants=[], season='Summer', tint='Natural';
    const lodEye=new T.Vector3(Infinity,Infinity,Infinity);
    const portraitScene=new T.Scene(),portraitCamera=new T.OrthographicCamera(-3.5,3.5,7,0,.1,30);
    const portraitSun=sunLight.clone(),portraitSky=hemiLight.clone();
    portraitScene.add(portraitSun,portraitSky);
    portraitCamera.position.set(0,0,12);portraitCamera.lookAt(0,0,0);
    const portraitPlane=new T.PlaneGeometry(7,7).translate(0,3.5,0);
    const oldClear=new T.Color();
    function bare(species){return season==='Winter' && species!=='Grass' && (!profiles[species].needle||species==='Larch');}
    function paintPortrait(species,group){
        const samples=[];
        for(const [part,mesh] of Object.entries(group)){
            if(part==='far'||part==='foliage'&&bare(species))continue;
            const material=mesh.material.clone();
            material.onBeforeCompile=mesh.material.onBeforeCompile;
            if(part==='foliage')material.color.copy(shade(species));
            const sample=new T.Mesh(mesh.geometry,material);
            portraitScene.add(sample);samples.push(sample);
        }
        portraitSun.color.copy(sunLight.color);portraitSun.intensity=sunLight.intensity;
        portraitSun.position.copy(sunLight.position);
        renderer.getClearColor(oldClear);
        const alpha=renderer.getClearAlpha(),previous=renderer.getRenderTarget();
        renderer.setClearColor(0,0);renderer.setRenderTarget(group.far.userData.target);
        renderer.render(portraitScene,portraitCamera);
        renderer.setRenderTarget(previous);renderer.setClearColor(oldClear,alpha);
        for(const sample of samples){portraitScene.remove(sample);sample.material.dispose();}
    }
    function instances(geometry, material) {
        const mesh=new T.InstancedMesh(geometry,material,limit);
        mesh.count=0;
        mesh.frustumCulled=false;
        mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
        scene.add(mesh);
        return mesh;
    }
    function batch(species) {
        if(batches.has(species))return batches.get(species);
        const parts=treeParts(species);
        const foliageMaterial=new T.MeshLambertMaterial({
            map:parts.twig || null, alphaTest:parts.twig ? .20 : 0,
            side:T.DoubleSide
        });
        foliageMaterial.onBeforeCompile=shader=>{
            shader.uniforms.frost=uniforms.snow;
            shader.uniforms.leafLight=uniforms.light;
            shader.fragmentShader='uniform float frost; uniform float leafLight;\n'+shader.fragmentShader.replace(
                '#include <color_fragment>',
                '#include <color_fragment>\n diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.67,.77,.78),frost*smoothstep(.3,.9,diffuseColor.g*2.+.34)) * leafLight;'
            );
        };
        const group={foliage:instances(parts.foliage,foliageMaterial)};
        if(parts.wood)group.wood=instances(parts.wood,new T.MeshLambertMaterial({map:parts.bark}));
        if(parts.cones)group.cones=instances(parts.cones,new T.MeshStandardMaterial({color:0x805439,roughness:.98,flatShading:true}));
        if(species!=='Grass'){
            const target=new T.WebGLRenderTarget(192,192,{minFilter:T.LinearMipmapLinearFilter,generateMipmaps:true});
            group.far=instances(portraitPlane,new T.MeshBasicMaterial({map:target.texture,alphaTest:.22}));
            group.far.userData.target=target;
            paintPortrait(species,group);
        }
        batches.set(species,group);
        return group;
    }
    function shade(species) {
        const p=profiles[species], c=new T.Color(season==='Autumn'?p.fall:p.summer);
        if(season==='Spring')c.lerp(new T.Color(0xa4cc60),p.needle ? .16 : .36);
        if(season==='Winter'&&species==='Grass')c.set(0xbca776);
        if(tint!=='Natural')c.lerp(new T.Color(tint==='Deep green'?0x174532:0x96c956),.66);
        return c;
    }
    function draw(){
        lodEye.copy(camera.position);
        for(const group of batches.values())for(const mesh of Object.values(group))mesh.count=0;
        const colors=new Map(),color=new T.Color();
        for(const [x,z,species,s] of plants) {
            const y=heightAt(x,z);
            if(y<.18)continue;
            const p=profiles[species],grass=species==='Grass',k=(grass ? .77 : .74)+s*.79, g=batch(species);
            const far=g.far && Math.hypot(x-lodEye.x,y-lodEye.y,z-lodEye.z)>48;
            pose.position.set(x,y,z);pose.rotation.y=s*6.283;
            if(far)pose.rotation.y=Math.atan2(lodEye.x-x,lodEye.z-z);
            pose.scale.set(k,grass&&season==='Winter'?k*.48:k,k);pose.updateMatrix();
            for(const [part,mesh] of Object.entries(g)){
                if(far ? part!=='far' : part==='far')continue;
                if(part==='foliage' && bare(species))continue;
                const i=mesh.count++;
                mesh.setMatrixAt(i,pose.matrix);
                if(part==='foliage'){
                    if(!colors.has(species))colors.set(species,shade(species));
                    mesh.setColorAt(i,color.copy(colors.get(species)).multiplyScalar(.80+s*.32));
                }
            }
        }
        for(const group of batches.values())for(const mesh of Object.values(group)){
            mesh.visible=mesh.count>0;mesh.instanceMatrix.needsUpdate=true;
            if(mesh.instanceColor)mesh.instanceColor.needsUpdate=true;
        }
    }
    function seed(preset){
        plants=[];let state=125;
        const rand=()=>((state=(Math.imul(state,1664525)+1013904223)>>>0)/4294967296);
        if(preset===2)return;
        for(let i=0;i<1100;i++){
            const x=(rand()-.5)*218,z=(rand()-.5)*205,s=rand(),h=heightAt(x,z);
            if(h<.4||h>13||Math.sin(x*.12)+Math.cos(z*.15)<-.1)continue;
            const species=preset===1||s<.35?'Grass':s<.51?'Birch':s<.63?'Larch':s<.77?'Spruce':s<.86?'Pine':'Fir';
            plants.push([x,z,species,s]);
        }
    }
    return {draw,seed,get:()=>plants.slice(),set:v=>{plants=v.slice();draw();},
        style(s,t,brightness){
            season=s;tint=t;uniforms.snow.value=seasonalSnow[s];uniforms.light.value=brightness;
            for(const [species,group] of batches)if(group.far)paintPortrait(species,group);
            draw();
        },
        updateView(){if(lodEye.distanceToSquared(camera.position)>9)draw();},
        plant(x,z,species){
            if(plants.length>=limit||heightAt(x,z)<.2||!profiles[species])return false;
            plants.push([x,z,species,Math.random()]);return true;
        }};
}
