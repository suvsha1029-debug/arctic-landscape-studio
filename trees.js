import * as T from './vendor/three.module.min.js';

export function woodland(scene, heightAt) {
    const maxTrees=1600, pose=new T.Object3D(), color=new T.Color();
    const make=(geometry,count)=>{
        const m=new T.InstancedMesh(geometry,new T.MeshStandardMaterial({flatShading:true,roughness:1}),count);
        m.count=0; m.frustumCulled=false; scene.add(m); return m;
    };
    const trunks=make(new T.CylinderGeometry(.075,.135,1,6),maxTrees);
    const needles=make(new T.ConeGeometry(1,1,9,2),maxTrees*3);
    const leaves=make(new T.IcosahedronGeometry(1,1),maxTrees*4);
    function put(mesh,x,y,z,sx,sy,sz,angle,hex,light){
        const i=mesh.count++;
        pose.position.set(x,y,z);pose.scale.set(sx,sy,sz);pose.rotation.y=angle;pose.updateMatrix();
        mesh.setMatrixAt(i,pose.matrix);
        mesh.setColorAt(i,color.setHex(hex).multiplyScalar(light));
    }
    let trees=[];
    function seed(preset) {
        trees=[];
        let state=125;
        function rand(){state=(Math.imul(state,1664525)+1013904223)>>>0;return state/4294967296;}
        for(let i=0;i<1100;i++){
            const x=(rand()-.5)*218,z=(rand()-.5)*205,s=rand(),h=heightAt(x,z);
            if(preset!==0||h<1||h>12||Math.sin(x*.12)+Math.cos(z*.15)<-.1)continue;
            trees.push([x,z,s>.83?'Birch':'Fir',s]);
        }
    }
    function draw(){
        trunks.count=needles.count=leaves.count=0;
        for(const [x,z,species,s] of trees){
            const y=heightAt(x,z), k=.68+s*.86, a=s*6.28;
            if(y<.18)continue;
            const fir=species==='Fir',birch=species==='Birch',oak=species==='Oak';
            put(trunks,x,y+1.5*k,z,k,3*k,k,a,birch?0xdcdbc8:0x654b39,1);
            if(fir){
                for(let j=0;j<3;j++){
                    const r=(1.16-j*.28)*k;
                    put(needles,x,y+(1.65+j*.92)*k,z,r,2.45*k,r,a+j,0x254f44,.82+s*.36+j*.075);
                }
            }else{
                const shade=birch?0x94aa52:oak?0x596f36:0x82974a;
                for(let j=0;j<4;j++){
                    const angle=a+j*2.09,offset=j===3?0:.56*k;
                    put(leaves,x+Math.cos(angle)*offset,y+(2.72+(j===3?.84:0))*k,z+Math.sin(angle)*offset,
                        k*(oak?1.28:.92),k*(birch?1.55:1.18),k*(oak?1.23:.98),angle,shade,.88+.07*j+s*.14);
                }
            }
        }
        for(const m of [trunks,leaves,needles]){
            m.instanceMatrix.needsUpdate=true;if(m.instanceColor)m.instanceColor.needsUpdate=true;
        }
    }
    return {seed,draw,get:()=>trees.slice(),set:v=>{trees=v.slice();draw();},
        plant(x,z,species){
            if(trees.length>=maxTrees||heightAt(x,z)<.2)return false;
            trees.push([x,z,species,Math.random()]);return true;
        }};
}
