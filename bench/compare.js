// Run from a Chrome tab served from the repository, e.g. through Playwright.
export async function compare() {
    const binary = async path => (await fetch(new URL(path, import.meta.url))).arrayBuffer();
    const { instance: {exports: cpp} } = await WebAssembly.instantiate(await binary('../terrain.wasm'));
    const { instance: {exports: rust} } = await WebAssembly.instantiate(await binary('brush.wasm'), {env:{memory:cpp.memory}});
    const offset = cpp.field();
    const grid = new Float32Array(cpp.memory.buffer, offset, 193*193);
    const at = value => Math.trunc(Math.max(0,Math.min(192,(value+128)*.75)));
    function js(x,z,r,strength,mode) {
        const top=at(z-r),bottom=at(z+r),left=at(x-r),right=at(x+r);
        for(let j=top;j<=bottom;j++)for(let i=left;i<=right;i++){
            const dx=256*(i/192-.5)-x,dz=256*(j/192-.5)-z,q=1-(dx*dx+dz*dz)/(r*r);
            if(q<=0)continue;
            let h=grid[j*193+i];const w=q*q*strength;
            if(mode===0)h+=w;
            if(mode===1)h-=w;
            if(mode===2)h+=(2-h)*Math.min(1,w*.28);
            if(mode===3&&h>-4)h+=(-4-h)*Math.min(1,w*.56);
            grid[j*193+i]=Math.max(-20,Math.min(70,h));
        }
    }
    const jobs={cpp:cpp.brush,rust:(...args)=>rust.brush(offset,...args),js};
    const names=Object.keys(jobs),times={cpp:[],rust:[],js:[]};
    const strokes=Array.from({length:4096},(_,i)=>[(i*13)%251-125,(i*37)%249-124,[4,12,26][i%3],1.8,i%4]);
    let expected;
    for(let round=0;round<12;round++){
        for(let j=0;j<3;j++){
            const name=names[(j+round)%3],fn=jobs[name];grid.fill(0);
            const begin=performance.now();
            for(const [x,z,r,s,m] of strokes)fn(x,z,r,s,m);
            const elapsed=performance.now()-begin;
            if(round>=3)times[name].push(elapsed);
            if(!expected)expected=grid.slice();
            if(grid.some((v,i)=>Math.abs(v-expected[i])>.0002))throw Error(name+' grid mismatch');
        }
    }
    return Object.fromEntries(names.map(k=>[k,times[k].sort((a,b)=>a-b)]));
}
