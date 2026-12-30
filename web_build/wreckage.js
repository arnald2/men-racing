import { glow, haloSprite } from './lighting.js?v=10';
import { clamp } from './utils.js?v=7';

const TAU = Math.PI*2;
let wreckage;

function noise(n) {
    const r = Math.sin(n*134.91+1.3)*8439;
    return r - Math.floor(r);
}

// Each seam has a dim red skirt, a molten middle and a thin white-hot edge.
function fissure(g, points, width) {
    g.beginPath();
    g.moveTo(points[0],points[1]);
    for (let i=2; i<points.length; i+=2) {
        const x = points[i], y = points[i+1];
        for (let j=1; j<5; j++) {
            const q = j/5;
            g.lineTo(x*q + points[i-2]*(1-q) + (noise(j+y)-.5)*9,
                y*q + points[i-1]*(1-q) + (noise(j+x)-.5)*9);
        }
        g.lineTo(x,y);
    }
    g.lineJoin = 'round';
    for (const [factor, color] of [[6,'#f3250652'],[2.8,'#fc3b06ae'],[1,'#ff9c0a'],[.36,'#fff7b2']]) {
        g.lineWidth = width*factor;
        g.strokeStyle = color;
        g.stroke();
    }
}

function burnedCoach(g) {
    // Leave the wheel spokes, windows and silhouettes intact under the soot.
    for (let i=0;i<83;i++) {
        const x = 33 + noise(i)*260, y = 37+noise(i+16)*165;
        if (Math.abs(x-165)<63 && y>72) continue;
        g.fillStyle = i%2 ? '#160909a0' : '#09091b8c';
        g.beginPath();
        g.arc(x,y,7+noise(i+12)*31,0,TAU);
        g.fill();
    }
    fissure(g,[58,87,96,69,130,69,152,76,196,69,244,67,268,78],2.6);
    fissure(g,[257,86,252,108,263,140,252,163,257,201],2);
    fissure(g,[65,173,59,131,67,111,61,88],1.8);
    for (let i=0;i<130;i++) {
        const x = 43 + noise(i+55)*224;
        const y = i%3 ? 23 + noise(i)*64 : 65+noise(i)*125;
        g.fillStyle=i%3?'#f85915':'#ffd678';
        g.fillRect(x,y,2+noise(i+33)*6,1+noise(i)*3);
    }
}

// Only the first coach on the sprite sheet needs a scorched surface.
export function prepareWreckage(img) {
    if (wreckage || !img?.naturalWidth) return;
    wreckage = document.createElement('canvas');
    wreckage.width = wreckage.height = 320;
    const g = wreckage.getContext('2d');
    g.filter = 'saturate(.35) contrast(1.15)';
    g.drawImage(img,0,0,img.naturalWidth/2,img.naturalHeight/2,0,0,320,320);
    g.filter = 'none';
    g.globalCompositeOperation = 'source-atop';
    g.fillStyle = '#190d1c72';
    g.fillRect(0,0,320,320);
    burnedCoach(g);
}

function blaze(ctx,x,y,t,size) {
    ctx.save();
    ctx.translate(x,y);
    ctx.scale(size,size);
    glow(ctx,0,-15,82,85,'#ff3905',.91);
    for (let i=0;i<9;i++) {
        const h = 35+Math.sin(i*29+t*13)*19+12*Math.sin(i+t*9);
        const u = (i-4)*5.5;
        const dx = 14*Math.cos(i+t*11);
        ctx.beginPath();
        ctx.moveTo(u-13,5);
        ctx.bezierCurveTo(u-16,-h*.49,u+dx+5,-h*.62,u+dx,-h);
        ctx.bezierCurveTo(u+dx+19,-h*.66,u+3,-h*.34,u+11,0);
        ctx.fillStyle = i%2?'#ff5b0da5':'#ffb914dd';
        ctx.fill();
    }
    glow(ctx,0,-4,44,41,'#ffe994',1);
    ctx.restore();
}

export function drawWreckage(ctx, img, size, t) {
    prepareWreckage(img);
    ctx.save();
    ctx.scale(size/320,size/320);
    const detail = clamp((size-46)/70,0,1);
    const smokeY = -239;
    const smokeX = -69;
    if (detail>0) {
        ctx.save();
        const opacity = ctx.globalAlpha;
        for(let i=0;i<10;i++) {
            const a = (i/10+t*.68)%1;
            ctx.globalAlpha = opacity*detail*(1-a)*.63;
            const r = 56+82*a;
            ctx.drawImage(haloSprite('#231e29'),smokeX-a*56+14*Math.sin(i+t*3)-r,smokeY-a*181-r,r*2,r*2);
        }
        ctx.restore();
    }
    ctx.drawImage(wreckage,-160,-320);
    blaze(ctx,smokeX,-254,t,1.3);
    blaze(ctx,-smokeX,-245,t+.41,.77);
    glow(ctx,47,-207,83,66,'#ff6a0e',.79+.2*Math.sin(t*12));
    if (detail>0) {
        ctx.fillStyle='#ffe271';
        for(let i=0;i<16;i++) {
            const a = (t*1.2+noise(i))%1;
            ctx.fillRect(smokeX+Math.sin(i*7+t)*41,-247-a*131,3,9*(1-a));
        }
    }
    ctx.restore();
}
