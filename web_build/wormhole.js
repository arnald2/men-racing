// The tube is open at both ends. Clouds and spiral arms are pre-rendered,
// while every passing galaxy, trail and rim has its own depth.
import { glow } from './lighting.js?v=10';
import { clamp } from './utils.js?v=7';
import { tunnelTravel, tunnelBend } from './tunnel-motion.js';

const TAU = Math.PI * 2;

function surface(size) {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = size;
    const g = canvas.getContext('2d');
    g.translate(size / 2, size / 2);
    return g;
}

function dust(n) {
    const h = Math.sin(n * 17.97 + .4) * 37213;
    return h - Math.floor(h);
}

function galaxy() {
    const g = surface(400);
    g.globalCompositeOperation = 'lighter';
    glow(g, 0, 0, 188, 188, '#4132a1', .9);
    for (let i = 0; i < 6800; i++) {
        const d = 6 + dust(i) * 174;
        const a = (i % 3) * TAU / 3 + 7.5 * Math.sqrt(d / 180) + (dust(2*i+1) - .5) ** 3 * 4;
        const r = d + (dust(i+127) - .5) * 23;
        const x = Math.cos(a)*r, y = Math.sin(a)*r;
        const size = .75 + dust(i+80) ** 6 * 3;
        g.globalAlpha = .55 * (1 - d / 180);
        g.fillStyle = ['#9ceaff', '#627bff', '#ff92cb', '#ffe4c2'][i%4];
        g.fillRect(x,y,size,size);
    }
    g.globalAlpha = 1;
    glow(g,0,0,107,107,'#f66d38',.94);
    glow(g,0,0,66,66,'#ffe697',1);
    glow(g,0,0,31,31,'#fffaf4',1);
    return g.canvas;
}

// A translucent ring of turbulent gas. Draw several copies at different
// depths so the ridges spiral past the viewer rather than spinning in place.
function nebula() {
    const g = surface(640);
    const colors = ['#3e19ad','#2158c6','#30128a','#930a91','#4222ab','#133e9b'];
    for (let i = 0; i < 390; i++) {
        const a = i * 2.4;
        const d = 212 + Math.sin(a*4)*25 + dust(i)*35;
        const r = 22 + 61*dust(i+23);
        glow(g,Math.cos(a)*d,Math.sin(a)*d,r,r,colors[i%6],.22);
    }
    g.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 660; i++) {
        const start = dust(i) * TAU;
        const length = .08 + dust(i+121) * .82;
        const r = 168 + 83*dust(i+75);
        g.lineWidth = .45 + dust(i+17) ** 4 * 3.7;
        g.strokeStyle = ['#3784ed4a','#6f27cc58','#ff65bb31','#65faff62'][i%4];
        g.beginPath();
        for (let j = 0; j <= 18; j++) {
            const a = start + length * j/18;
            const d = r * (1 + .095*Math.sin(a*4) + .03*Math.cos(a*7) - j*.006);
            g.lineTo(Math.cos(a)*d,Math.sin(a)*d);
        }
        g.stroke();
    }
    return g.canvas;
}

let spiral, cloud;
export function galaxyTexture() {
    return spiral ??= galaxy();
}

export function warmTunnel() {
    if (!spiral) spiral = galaxy();
    else if (!cloud) cloud = nebula();
    else return true;
    return false;
}

function flyPast(ctx, travel) {
    // Each point moves a constant distance along the tunnel axis. Project a
    // short segment of its path so nearby lights naturally leave longer trails.
    const palette = ['#79faff', '#b997ff', '#fef8ff', '#ff83ce'];
    for (let i=0; i<310; i++) {
        const a = i*2.4 + .25*travel;
        const depth = 1 - (travel * .87 + dust(i)) % 1;
        const r = 29 + dust(i+71)*122;
        const near = r / (depth + .028);
        if (near > 1250) continue;
        const far = r / (depth + .062 + .08*dust(i+9));
        const dx = Math.cos(a), dy = Math.sin(a) * .83;
        ctx.globalAlpha = clamp((1 - depth)*2,0,1) * (.3 + .7*dust(i+17));
        ctx.lineWidth = .6 + near * .0042;
        ctx.strokeStyle = palette[i%4];
        ctx.beginPath();
        ctx.moveTo(dx*far,dy*far);
        ctx.lineTo(dx*near,dy*near);
        ctx.stroke();
    }
    for (let i=0; i<7; i++) {
        const depth = 1 - (travel*.53 + i*.29) % 1;
        const side = i%2 ? -1 : 1;
        const r = 95 / (depth+.06);
        if (r > 1010) continue;
        const size = r * (1.19 + .48*dust(i+5));
        const x = side*r, y = (.96*Math.sin(i*2.4+travel*.53)+.17) * r;
        ctx.save();
        ctx.translate(x,y);
        ctx.rotate(.75*Math.cos(i+travel*.52));
        ctx.scale(1,.4+.38*dust(i+23));
        ctx.rotate(side*travel*.8);
        ctx.globalAlpha = Math.min(1,(1-depth)*3.5);
        ctx.drawImage(spiral,-size/2,-size/2,size,size);
        ctx.restore();
    }
    ctx.globalAlpha = 1;
}

export function drawTunnel(ctx, phase, stage, steer, reduced) {
    spiral ??= galaxy();
    cloud ??= nebula();
    const travel = tunnelTravel(phase,stage,reduced);
    // Straighten up in time for the exit to align with the next road.
    const bend = tunnelBend(phase,reduced);
    const x = 640 + bend*(Math.sin(travel*2.1)*86 - steer*.35);
    const y = 222 + bend*(69 + 36*Math.cos(travel*2.5));
    ctx.save();
    ctx.fillStyle = '#05031c';
    ctx.fillRect(0,0,1280,720);
    ctx.translate(x,y);
    ctx.globalCompositeOperation = 'lighter';
    glow(ctx,0,0,900,700,['#20045e','#430847','#0c2168'][stage],.88);
    for (let i=0; i<7; i++) {
        const z = ((travel * 1.22 + i/7) % 1);
        const radius = 64 * Math.pow(18,z);
        ctx.save();
        ctx.rotate(.95*travel + z*3 + stage);
        ctx.globalAlpha = .84 * Math.min(1,z*5,(1-z)*6);
        ctx.drawImage(cloud,-radius,-radius,radius*2,radius*2);
        ctx.restore();
    }
    flyPast(ctx,travel);
    glow(ctx,0,0,178,160,'#1a8cff',.98);
    glow(ctx,0,0,97,88,'#48feff',.92);
    glow(ctx,0,0,46,45,'#ffffff',1);
    glow(ctx,0,0,375,6,'#5ad8ff',.87);
    ctx.restore();
}
