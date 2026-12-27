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

function meteorite(g, variant) {
    // Branching fractures across the cooled crust.
    const x = variant ? 128 : 183;
    for (let i=0; i<6; i++) {
        const a = TAU*i/6 + variant*.7;
        const y = 110 + 39*(i%3);
        const points = [x,y];
        for (let j=1; j<=8; j++) {
            const b = a+(noise(i*12+j)-.5)*.49;
            const px = x+29*j*Math.cos(b), py = y+29*j*Math.sin(b);
            points.push(px,py);
            if (j===2 || j===4) {
                const side = b + (i%2 ? 1 : -1);
                fissure(g,[px,py, px+31*Math.cos(side),py+31*Math.sin(side),
                    px+56*Math.cos(side+.3),py+56*Math.sin(side-.25)],1.6);
            }
        }
        fissure(g,points,1.9+3.8*noise(i+3));
    }
    fissure(g,[x,110,x+13,133,x,149,x-12,166,x,188],6);
    for (let i=0;i<98;i++) {
        g.fillStyle=i%4?'#ff460e':'#ffe684';
        g.fillRect(320*noise(i+14),320*noise(i+166),2+i%4,2);
    }
}

function burnedCoach(g, variant) {
    // Leave the wheel spokes, windows and silhouettes intact under the soot.
    for (let i=0;i<83;i++) {
        const x = 33 + noise(i+variant)*260, y = 37+noise(i+16)*165;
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

// Cache the four surface treatments once, well before the first carriage.
// Source-atop keeps the heat and burnt edges inside the original silhouettes.
export function prepareWreckage(img) {
    if (wreckage || !img?.naturalWidth) return;
    wreckage = document.createElement('canvas');
    wreckage.width = wreckage.height = 640;
    const g = wreckage.getContext('2d');
    for (let i=0; i<4; i++) {
        const rock = i>=2, variant = i%2;
        g.save();
        g.translate(variant*320,rock?320:0);
        g.beginPath();
        g.rect(0,0,320,320);
        g.clip();
        g.filter = rock ? 'grayscale(1) contrast(1.35)' : 'saturate(.35) contrast(1.15)';
        const w = img.naturalWidth/2, h = img.naturalHeight/2;
        g.drawImage(img,w*variant,rock?h:0,w,h,0,0,320,320);
        g.filter = 'none';
        g.globalCompositeOperation = 'source-atop';
        g.fillStyle = rock?'#1d102364':'#190d1c72';
        g.fillRect(0,0,320,320);
        if (rock) meteorite(g,variant);
        else burnedCoach(g,variant);
        g.restore();
    }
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

export function drawWreckage(ctx, img, rock, variant, x, y, size, t) {
    prepareWreckage(img);
    ctx.save();
    ctx.translate(x,y);
    ctx.scale(size/320,size/320);
    if (rock) {
        // Flatten the hot rim into the ground plane around the impact.
        ctx.save();
        ctx.scale(1,.19);
        ctx.beginPath();
        for(let i=0;i<48;i++) {
            const a = i*TAU/48;
            const r = 148+noise(i)*29;
            ctx.lineTo(r*Math.cos(a),r*Math.sin(a));
        }
        ctx.closePath();
        ctx.fillStyle='#240d18';
        ctx.fill();
        ctx.lineWidth=11;
        ctx.strokeStyle='#ff7417';
        ctx.stroke();
        ctx.restore();
        glow(ctx,0,-15,255,88,'#ff4604',1);
    }
    const detail = clamp((size-46)/70,0,1);
    const smokeY = rock ? -187 : -239;
    const smokeX = variant ? 69 : -69;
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
    ctx.drawImage(wreckage,variant*320,rock?320:0,320,320,-160,rock?-308:-320,320,320);
    if (rock) {
        glow(ctx, variant?-32:23,-165,125,135,'#ff3503',.6+.19*Math.sin(11*t));
        glow(ctx,0,-8,189,43,'#ff6b08',.78);
    } else {
        blaze(ctx,smokeX,-254,t,1.3);
        blaze(ctx,-smokeX,-245,t+.41,.77);
        glow(ctx,47,-207,83,66,'#ff6a0e',.79+.2*Math.sin(t*12));
    }
    if (detail>0) {
        ctx.fillStyle='#ffe271';
        for(let i=0;i<16;i++) {
            const a = (t*1.2+noise(i))%1;
            const dx = rock ? (i%2?144:-144) : smokeX;
            ctx.fillRect(dx+Math.sin(i*7+t)*41,(rock?-10:-247)-a*131,3,9*(1-a));
        }
    }
    ctx.restore();
}
