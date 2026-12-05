import * as T from './vendor/three.module.min.js';

function random(seed) {
    return () => ((seed = (Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
}
const TAU = 2*Math.PI;
const vec=(x,y,z)=>new T.Vector3(x,y,z);
const radial=(a,r,y)=>vec(Math.cos(a)*r,y,Math.sin(a)*r);
export const profiles={
    Fir:   {height:5.25,width:1.25,needle:true,bark:'#665344',summer:0x376950,fall:0x416b50},
    Pine:  {height:5.55,width:1.43,needle:true,bark:'#a16b49',summer:0x447463,fall:0x4d755c},
    Spruce:{height:5.85,width:1.08,needle:true,bark:'#796653',summer:0x345a53,fall:0x365e50},
    Larch: {height:5.25,width:1.25,needle:true,bark:'#806247',summer:0x85a74e,fall:0xe5a83e},
    Birch: {height:4.85,width:1.25,bark:'#e3e2d4',summer:0x79a94f,fall:0xf5be47},
    Oak:   {height:4.65,width:1.92,bark:'#6a5442',summer:0x688444,fall:0xb77736},
    Beech: {height:4.92,width:1.57,bark:'#a6a49a',summer:0x77a252,fall:0xcd7542},
    Grass: {summer:0x88a653,fall:0xb49a5e}
};

function canvasTexture(paint) {
    const canvas=document.createElement('canvas'); canvas.width=canvas.height=256;
    paint(canvas.getContext('2d'));
    const texture=new T.CanvasTexture(canvas);
    texture.colorSpace=T.SRGBColorSpace;
    texture.anisotropy=4;
    return texture;
}
// Build one small reusable texture per shape. Needles taper to subpixel tips.
function twigTexture(species) {
    const rng=random(8721);
    return canvasTexture(ctx=>{
        function line(ax,ay,bx,by,width,style){
            ctx.beginPath();ctx.moveTo(ax,ay);ctx.lineTo(bx,by);ctx.lineWidth=width;ctx.strokeStyle=style;ctx.stroke();
        }
        const conifer=profiles[species].needle;
        const count=conifer?21:10;
        line(128,252,128,4,2.7,'#c6bb9e');
        for(let n=0;n<count;n++){
            for(const side of [-1,1]){
                const t=(n+.5)/count, base=247-t*218, endX=128+side*(20+89*Math.sin(Math.PI*(t*.82+.14)))*(1-.4*t);
                const endY=base-16-22*rng();
                line(128,base,endX,endY,2.3,'#d5cdac');
                const pairs=conifer?18:5;
                for(let k=1;k<=pairs;k++){
                    const f=k/pairs,x=128+(endX-128)*f,y=base+(endY-base)*f;
                    const shade=Math.round(174+81*rng()),rgb='rgb('+shade+','+shade+','+shade+')';
                    if(conifer){
                        const len=(species==='Pine'?19:13)*(1.05-.49*f)*(.8+.45*rng());
                        for(const sign of [-1,1]){
                            ctx.fillStyle=rgb;ctx.beginPath();ctx.moveTo(x-1.3,y);
                            ctx.lineTo(x+side*len*.76,y+sign*len);ctx.lineTo(x+1.3,y+1);ctx.fill();
                        }
                    }else{
                        for(const sign of [-1,1]){
                            ctx.save();ctx.translate(x+side*3,y+sign*5);ctx.rotate(side*sign*.75);
                            ctx.fillStyle=rgb;ctx.beginPath();
                            ctx.ellipse(0,0,species==='Birch'?5:7,species==='Oak'?11:10,0,0,TAU);
                            ctx.fill();ctx.restore();
                        }
                    }
                }
            }
        }
    });
}
function barkTexture(species) {
    const rng=random(32);
    return canvasTexture(ctx=>{
        ctx.fillStyle=profiles[species].bark;ctx.fillRect(0,0,256,256);
        for(let i=0;i<280;i++){
            const x=rng()*256,y=rng()*256;
            ctx.fillStyle=species==='Birch'?'rgba(49,49,47,.74)':'rgba(42,31,27,.20)';
            if(species==='Birch')ctx.fillRect(x,y,3+24*rng(),.6+2.6*rng());
            else ctx.fillRect(x,y,.8+2*rng(),species==='Beech'?1+4*rng():3+31*rng());
        }
    });
}
function builder() {
    const pos=[],uv=[],idx=[];
    return {
        point(v,u,t){pos.push(v.x,v.y,v.z);uv.push(u,t);return pos.length/3-1;},
        quad(a,b,c,d){idx.push(a,b,d,b,c,d);},
        finish(){const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
            g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(idx);g.computeVertexNormals();return g;}
    };
}
function stem(g,base,tip,r0,r1,sides=5){
    const axis=tip.clone().sub(base).normalize();
    const u=vec(0,0,1).cross(axis).normalize(),v=axis.clone().cross(u);
    let prev;
    for(let i=0;i<=sides;i++){
        const a=TAU*i/sides, side=u.clone().multiplyScalar(Math.cos(a)).addScaledVector(v,Math.sin(a));
        const pair=[g.point(base.clone().addScaledVector(side,r0),i/sides,0),g.point(tip.clone().addScaledVector(side,r1),i/sides,1)];
        if(prev)g.quad(prev[0],pair[0],pair[1],prev[1]);
        prev=pair;
    }
}
function spray(g,start,end,a,width,tilt){
    const cross=vec(-Math.sin(a)*width,tilt*width,Math.cos(a)*width);
    const mid=start.clone().lerp(end,.5);mid.y+=width*.18;
    const sections=[start,mid,end].map((p,i)=>{
        const spread=cross.clone().multiplyScalar([.68,1,.46][i]);
        return [g.point(p.clone().sub(spread),0,i/2),g.point(p.clone().add(spread),1,i/2)];
    });
    for(let i=0;i<2;i++)g.quad(...sections[i],sections[i+1][1],sections[i+1][0]);
}
function grassParts() {
    const g=builder(),rng=random(4327);
    for(let i=0;i<65;i++){
        const a=rng()*TAU,r=Math.sqrt(rng())*1.2,base=radial(a,r,0),height=.25+.4*rng();
        const width=.014+.022*rng(),side=radial(a+1.57,width,0),lean=radial(a,.21*rng(),height);
        const mid=base.clone().addScaledVector(lean,.58),tip=base.clone().add(lean);tip.x+=.11;
        const p0=g.point(base.clone().sub(side),0,0),p1=g.point(base.clone().add(side),1,0);
        const p2=g.point(mid.clone().addScaledVector(side,.6),1,.57),p3=g.point(mid.clone().addScaledVector(side,-.6),0,.57);
        g.quad(p0,p1,p2,p3); const top=g.point(tip,.5,1);g.quad(p3,p2,top,top);
    }
    return {foliage:g.finish()};
}
export function treeParts(species){
    if(species==='Grass')return grassParts();
    const p=profiles[species],wood=builder(),foliage=builder(),cones=builder(),rng=random(871+species.length);
    const H=p.height,lean=species==='Birch'?.23:.07;
    const axis=t=>vec(lean*t*t,H*t,.05*t);
    stem(wood,axis(0),axis(.60),species==='Oak'?.21:.13,.083,8);
    stem(wood,axis(.60),axis(1),.083,.009,6);
    if(p.needle){
        const tiers=species==='Pine'?6:8;
        for(let j=0;j<tiers;j++){
            const t=j/tiers;
            const y=(species==='Pine'?.37:.14)+t*(species==='Pine'?.61:.84);
            for(let k=0;k<6;k++){
                const a=(k/6+j*.27+.055*rng())*TAU,L=p.width*(1-.78*t)*(.84+.32*rng());
                const base=axis(y),tip=base.clone().add(radial(a,L,species==='Pine'?.28:-.21+.15*t));
                stem(wood,base,tip,.037*(1-.54*t),.009,3);
                spray(foliage,base,tip,a,L*.42,(k%2-.5)*1.7);
                spray(foliage,base.clone().add(radial(a,L*.18,.09)),tip.clone().add(vec(0,.24,0)),a,L*.32,k%2?.82:-.82);
                if(k===2 && j%2===0 && species!=='Larch'){
                    const b=base.clone().lerp(tip,.7),dir=species==='Fir'?1:-1;
                    const m=b.clone().add(vec(0,dir*.12,0)),e=b.clone().add(vec(0,dir*.25,0));
                    stem(cones,b,m,.035,.08,6);stem(cones,m,e,.08,.015,6);
                }
            }
        }
    }else{
        for(let j=0;j<17;j++){
            const t=j/17,a=j*2.4+.12*rng(),L=p.width*(.78+.26*Math.sin(t*Math.PI))*(1-.46*t);
            const base=axis(.24+.66*t),fork=base.clone().add(radial(a,L*.63,.43));
            stem(wood,base,fork,.071*(1-.45*t),.034);
            for(const turn of [-.63,.04,.62]){
                const b=a+turn,tip=fork.clone().add(radial(b,L*.66,species==='Birch'?.52:.80));
                stem(wood,fork,tip,.034,.008,4);
                spray(foliage,fork,tip,b,L*.37,turn*1.6);
                spray(foliage,base.clone().lerp(fork,.65),tip.clone().add(radial(b+.7,.27,.15)),b,L*.34,turn>0?-1:1);
            }
        }
    }
    return {wood:wood.finish(),foliage:foliage.finish(),cones:p.needle&&species!=='Larch'?cones.finish():null,
        bark:barkTexture(species),twig:twigTexture(species)};
}
