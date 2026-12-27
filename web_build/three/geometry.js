import * as THREE from '../vendor/three/three.module.min.js';

// Bake small solid details into one vertex-colored mesh per block or vehicle.
// Coordinates are metres. +Z points back towards the starting line.
const scratch = new THREE.Color();
export class Batch {
    xyz = [];
    colors = [];
    uv = [];

    triangle(a, b, c, color, shade = 1) {
        this.xyz.push(...a, ...b, ...c);
        const { r,g,b:blue } = scratch.set(color).multiplyScalar(shade);
        for (let i = 0; i < 3; ++i) this.colors.push(r,g,blue);
    }

    quad(a,b,c,d,color,shade = 1) {
        this.triangle(a,b,c,color,shade);
        this.triangle(a,c,d,color,shade);
    }

    fade(a,b,c,d,lit,dark) {
        this.xyz.push(...a,...b,...c,...a,...c,...d);
        for (const tint of [lit,lit,dark,lit,dark,dark]) {
            const {r,g,b}=scratch.set(tint);
            this.colors.push(r,g,b);
        }
    }

    // Front-facing rectangles, bottom left first.
    panel(x,y,z,w,h,color) {
        const l=x-w/2, r=x+w/2, t=y+h/2, b=y-h/2;
        this.quad([l,b,z],[r,b,z],[r,t,z],[l,t,z],color);
    }

    box(x,y,z,w,h,d,color) {
        const l=x-w/2, r=x+w/2, t=y+h/2, b=y-h/2, f=z+d/2, k=z-d/2;
        this.panel(x,y,f,w,h,color);
        this.panel(x,y,k,w,h,color);
        this.quad([l,t,f],[r,t,f],[r,t,k],[l,t,k],color,1.38);
        this.quad([l,b,f],[r,b,f],[r,b,k],[l,b,k],color,.44);
        for (const i of [l,r]) this.quad([i,t,f],[i,b,f],[i,b,k],[i,t,k],color,.72);
    }

    // Join two matching cross-sections (car body, window frames, tyres).
    join(a,b,color,closed = false) {
        for (let i=0; i<a.length-(closed?0:1); ++i) {
            const j=(i+1)%a.length;
            this.quad(a[i],a[j],b[j],b[i],color);
        }
    }

    mesh(material = new THREE.MeshBasicMaterial({vertexColors:true, side:THREE.DoubleSide})) {
        const geo = new THREE.BufferGeometry();
        geo.setAttribute('position', new THREE.Float32BufferAttribute(this.xyz,3));
        geo.setAttribute('color', new THREE.Float32BufferAttribute(this.colors,3));
        if (this.uv.length) geo.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv,2));
        if (!material.isMeshBasicMaterial) geo.computeVertexNormals();
        return new THREE.Mesh(geo,material);
    }
}

export function paintTexture(w, h, paint) {
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    paint(canvas.getContext('2d'), w, h);
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.anisotropy = 4;
    return texture;
}

export function sign(texture, x, y, z, w, h, cutout = false) {
    const panel = new THREE.Mesh(new THREE.PlaneGeometry(w,h),
        new THREE.MeshBasicMaterial({map:texture,transparent:cutout,depthWrite:!cutout}));
    panel.position.set(x,y,z);
    return panel;
}

// A separate sequence keeps visual detail independent of the simulation.
export function noise(seed) {
    return () => {
        seed = (Math.imul(1664525,seed) + 1013904223) >>> 0;
        return seed / 4294967296;
    };
}
