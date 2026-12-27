// Background action stays above the racers. Flames share the landscape
// camera so the burning turrets stay attached to the castle as it grows.
import { glow } from './lighting.js?v=10';
import { clamp } from './utils.js?v=7';

const TAU = Math.PI * 2;
function fill(ctx, color, path) {
    ctx.fillStyle = color;
    ctx.fill(path);
}

function fire(ctx,x,y,scale,t) {
    glow(ctx,x,y-16*scale,94*scale,92*scale,'#ff3f06',.9);
    for (let i = 0; i < 11; i++) {
        const p = (i/11 + t*.42)%1;
        ctx.globalAlpha = .52*(1-p);
        ctx.fillStyle = '#352135';
        ctx.beginPath();
        ctx.arc(x - (62*p*p + 9*Math.sin(i*2.4))*scale, y-(31+p*132)*scale, scale*(12+31*p), 0, TAU);
        ctx.fill();
    }
    ctx.globalAlpha = 1;
    for (let i=0; i<13; i++) {
        const p = (i/13 + 1.25*t)%1;
        const dx = Math.sin(2.4*i+p)*22*(1-p);
        const r = scale * (1-p);
        glow(ctx,x+(dx-13*p)*scale,y-(4+p*66)*scale,20*r,34*r,i%3?'#ff6710':'#ffcd53',1);
    }
}

// Membranes follow the wrist and trailing fingers through the downstroke.
function wing(ctx, beat, far) {
    ctx.save();
    if (far) ctx.scale(-.71,.88);
    const rise = 52 + 38*beat;
    const elbow = 45 - 11*beat;
    const tip = 120 - 19*beat;
    ctx.beginPath();
    ctx.moveTo(-12,3);
    ctx.quadraticCurveTo(17,-rise*.77,elbow,-rise);
    ctx.quadraticCurveTo(85,-rise*1.24,tip,-rise+21);
    ctx.quadraticCurveTo(86,-rise+20,96,-rise*.31);
    ctx.quadraticCurveTo(61,-rise*.52,65,-rise*.09);
    ctx.quadraticCurveTo(36,-rise*.3,26,8);
    ctx.closePath();
    const skin = ctx.createLinearGradient(0,-rise,0,7);
    skin.addColorStop(0,'#210d2b');
    skin.addColorStop(.6,far?'#591733':'#9a2040');
    skin.addColorStop(1,'#fc6737');
    ctx.fillStyle = skin;
    ctx.fill();
    ctx.strokeStyle = '#190e27';
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-10,2);
    ctx.lineTo(elbow,-rise-8);
    ctx.lineTo(96,-rise*.31);
    ctx.moveTo(65,-rise*.09);
    ctx.lineTo(elbow,-rise);
    ctx.lineTo(26,8);
    ctx.stroke();
    ctx.restore();
}

let body, jaw, eye;
function dragon(ctx,t,p) {
    // A swoop down the left side of the bridge, breathing back at the keep.
    const x = 334 + 40*p + 11*Math.sin(t*2.3);
    const y = 127 + 12*Math.sin(t*3.6) + 18*p;
    const beat = Math.sin(t*6.4);
    const breath = clamp(1.65 + 1.6*Math.sin(t*3.6),0,1);
    const mouthX = x-85, mouthY = y+30;
    const targetX = 120 + 36*Math.sin(t*3.6);
    const targetY = 253 + 31*Math.cos(t*5);
    ctx.save();
    ctx.translate(x,y);
    wing(ctx,beat,true);
    body ??= new Path2D('M-87 26 L-81 15 L-73 12 L-66 1 L-67 10 L-48 -1 L-56 11 Q-39 6 -32 -3 L-35 -12 L-23 -7 L-21 -19 L-12 -10 L-5 -21 L5 -11 L14 -17 L19 -6 Q49 -2 83 22 Q129 47 157 1 L148 4 L164 -13 L161 12 L157 5 Q134 60 77 30 Q47 14 29 14 L39 27 L48 26 L43 35 L33 33 L15 20 Q-3 24 -15 16 L-24 33 L-35 36 L-40 31 L-30 29 L-27 12 Q-42 21 -61 19 L-80 24 L-85 29 Z');
    jaw ??= new Path2D('M-59 15 L-72 33 L-85 36 L-73 28 L-74 19 Z');
    eye ??= new Path2D('M-76 15 L-66 13 L-73 18 Z');
    ctx.lineWidth = 1.4;
    ctx.strokeStyle = '#f7854e';
    ctx.stroke(body);
    fill(ctx,'#180e26',body);
    fill(ctx,'#271229',jaw);
    fill(ctx,'#ffdf6a',eye);
    wing(ctx,beat,false);
    ctx.restore();
    glow(ctx,mouthX,mouthY,36,27,'#ff540b',.84);
    for (let i=0; i<30*breath; i++) {
        const q = i / 30;
        const r = 5 + q*24;
        const fx = mouthX + (targetX-mouthX)*q;
        const fy = mouthY + (targetY-mouthY)*q + q*(Math.sin(18*q-t*31)*9+Math.cos(i*4)*10);
        glow(ctx,fx,fy,r*1.9,r,'#ff4c05',.9);
        glow(ctx,fx,fy,r*1.2,r*.62,'#ffc355',.83);
    }
    if (breath > .85) glow(ctx,targetX,targetY,98,93,'#ff690c',.85);
    fire(ctx,295,238,.63,t);
    fire(ctx,210,201,.8,t+.33);
    fire(ctx,131,245,.7+.48*p,t+.1);
    // The castle surrenders.
    ctx.save();
    ctx.translate(5,100);
    ctx.strokeStyle = '#291832';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(333,195); ctx.lineTo(344,112); ctx.stroke();
    ctx.beginPath();
    for (let i=0; i<2; i++) {
        for (let j=0; j<=14; j++) {
            const u = i ? 1-j/14 : j/14;
            ctx.lineTo(344+55*u-4*i,112+31*i+u*6*Math.sin(8*u-t*9));
        }
    }
    ctx.fillStyle = '#fff5de';
    ctx.fill();
    ctx.restore();
}

function meteor(ctx,x,y,size,t) {
    ctx.save();
    ctx.translate(x,y);
    ctx.rotate(-.66);
    ctx.scale(size,size);
    const tail = ctx.createLinearGradient(0,0,241,0);
    tail.addColorStop(0,'#ffffdb');
    tail.addColorStop(.22,'#ffc442');
    tail.addColorStop(.6,'#ff4606c9');
    tail.addColorStop(1,'#ae211000');
    for (let i=0; i<8; i++) {
        const length = 155+78*Math.sin(i*2.4+t*3);
        const y = (i-4)*6 + 8*Math.sin(t*19+i);
        ctx.beginPath();
        ctx.moveTo(-8,-7);
        ctx.quadraticCurveTo(67,y-14,length,y);
        ctx.quadraticCurveTo(84,y+15,-8,9);
        ctx.fillStyle = tail;
        ctx.fill();
    }
    glow(ctx,29,0,133,49,'#ff3102',1);
    if (size>1) {
        for (let i=0;i<23;i++) {
            const p = (t*1.8 + i*.17)%1;
            const x = p*190, y = (i%2?1:-1)*(10+p*(17+i));
            ctx.fillStyle = i%2 ? '#ff7129dd' : '#ffe798bb';
            ctx.fillRect(x,y,20*(1-p),1.5);
        }
    }
    glow(ctx,1,0,48,34,'#fff580',1);
    ctx.fillStyle='#3d1721';
    ctx.strokeStyle='#ffdd63';
    ctx.lineWidth=2;
    ctx.beginPath();
    for(let i=0;i<10;i++) {
        const a = TAU*i/10+t*3;
        const r = 10+3*Math.sin(i*7);
        ctx.lineTo(r*Math.cos(a),r*Math.sin(a));
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    glow(ctx,-8,3,23,21,'#ff6007',.9);
    ctx.restore();
}

function extinction(ctx,t,p) {
    for (let i=0; i<8; i++) {
        const q = (p * (1.3 + (i%3)*.52) + i*.39) % 1;
        const impact = i%2 ? 56+i*51 : 846+i*46;
        const y = -32+245*q;
        const x = impact+(1-q)*313;
        ctx.globalAlpha = clamp((1-q)*8,0,1);
        meteor(ctx,x,y,.27+(i%3)*.12,t+i);
    }
    ctx.globalAlpha = 1;
    const q = clamp(p/.82,0,1);
    const x = 1145-315*q, y = -17+234*q;
    if (q<1) meteor(ctx,x,y,1.13+.57*q,t);
    else fire(ctx,x,y,1.8,t);
    if (q>.75) glow(ctx,830,217,298,151,'#ff7b25',(q-.75)*3);
}

export function drawDisaster(ctx, dino, time, progress, left, top, width) {
    ctx.save();
    ctx.translate(left,top);
    ctx.scale(width/1280,width/1280);
    if (dino) extinction(ctx,time,progress);
    else dragon(ctx,time,progress);
    ctx.restore();
}
