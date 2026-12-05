import {Box3,Vector3} from './vendor/three.module.min.js';

// Walk only the grid squares crossed by the pointer ray. Triangle winding and
// the diagonal match the rotated PlaneGeometry used to render the surface.
export function gridPicker(heights,n){
    const step=256/(n-1), bounds=new Box3(new Vector3(-128,-21,-128),new Vector3(128,71,128));
    const start=new Vector3(),hit=new Vector3();
    const a=new Vector3(),b=new Vector3(),c=new Vector3(),d=new Vector3();
    const cell=v=>Math.min(n-2,Math.max(0,Math.floor((v+128)/step)));
    return ray=>{
        if(bounds.containsPoint(ray.origin))start.copy(ray.origin);
        else if(!ray.intersectBox(bounds,start))return null;
        let i=cell(start.x),j=cell(start.z);
        const dx=ray.direction.x,dz=ray.direction.z,sx=Math.sign(dx),sz=Math.sign(dz);
        let tx=dx?((i+(sx>0))*step-128-start.x)/dx:Infinity;
        let tz=dz?((j+(sz>0))*step-128-start.z)/dz:Infinity;
        const strideX=dx?step/Math.abs(dx):Infinity,strideZ=dz?step/Math.abs(dz):Infinity;
        while(i>=0 && j>=0 && i<n-1 && j<n-1){
            const x=i*step-128,z=j*step-128,k=j*n+i;
            a.set(x,heights[k],z);b.set(x,heights[k+n],z+step);
            c.set(x+step,heights[k+n+1],z+step);d.set(x+step,heights[k+1],z);
            const first=ray.intersectTriangle(a,b,d,true,hit)?hit.clone():null;
            if(ray.intersectTriangle(b,c,d,true,hit)){
                if(!first || ray.origin.distanceToSquared(hit)<ray.origin.distanceToSquared(first))return hit.clone();
            }
            if(first)return first;
            if(!dx&&!dz)break;
            if(tx<tz){i+=sx;tx+=strideX;}else{j+=sz;tz+=strideZ;}
        }
        return null;
    };
}
