import { glow } from './lighting.js?v=10';
import { drawDisaster } from './era-skies.js?v=30';
import { drawTerrain, scaleAt, screenX, screenY } from './warp-road.js?v=46';

const TAU = Math.PI * 2;

function pterosaur(ctx, x, y, size, phase) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(-0.15 + Math.sin(phase * 0.4) * 0.09);
    ctx.scale(size, size);
    ctx.fillStyle = '#27182b';
    const elbow = Math.sin(phase) * 13;
    const tip = Math.sin(phase - 0.77) * 32;
    for (const side of [1, -1]) {
        ctx.beginPath();
        ctx.moveTo(0, 1);
        ctx.lineTo(side * 22, elbow - 6);
        ctx.lineTo(side * 55, tip);
        ctx.quadraticCurveTo(side * 24, elbow + 1, side * 2, 9);
        ctx.fill();
    }
    ctx.beginPath();
    ctx.moveTo(-5, 1); ctx.lineTo(-11, -6); ctx.lineTo(-2, -3);
    ctx.lineTo(19, -1); ctx.lineTo(5, 2); ctx.lineTo(-9, 11);
    ctx.fill();
    ctx.restore();
}

let bough;
function tree() {
    // Near silhouettes are painted once and pass between the camera and hills.
    const canvas = document.createElement('canvas');
    canvas.width = 225;
    canvas.height = 360;
    const g = canvas.getContext('2d');
    g.fillStyle = '#071223';
    g.beginPath();
    g.moveTo(69, 360); g.lineTo(119, 3); g.lineTo(113, 360); g.fill();
    for (let i = 0; i < 128; i++) {
        const y = 13 + i * 2.6;
        const x = 119 - y * 0.075;
        const spread = (i % 2 ? 1 : -1) * (14 + y * 0.24) * (1.2 - (i * 87 % 31) / 62);
        g.fillStyle = ['#06132c','#0c2330','#123834','#09262c'][i % 4];
        g.beginPath();
        g.moveTo(x, y);
        g.lineTo(x + spread, y + 33 + i % 21);
        g.lineTo(x + 0.38 * spread, y + 21);
        g.lineTo(x, y + 35);
        g.fill();
    }
    return canvas;
}

function flyBy(ctx, m) {
    for (let i = 0; i < 7; i++) {
        const z = 204 - ((m * 0.62 + i * 32) % 224);
        const s = scaleAt(z);
        const x = screenX((i % 2 ? 1 : -1) * (430 + i * 61 % 180), s);
        const y = screenY(s) + 145 * s;
        if (x < -100 || x > 1380) continue;
        ctx.globalAlpha = Math.min(0.94, s * 1.65);
        bough ??= tree();
        ctx.drawImage(bough, x - 130 * s, y - 420 * s, 260 * s, 420 * s);
    }
    ctx.globalAlpha = 1;
}

function heaven(ctx, time, m) {
    // Rapidly expanding starfield, with the explosion to the left of God.
    ctx.save();
    ctx.translate(95, 320);
    ctx.globalCompositeOperation = 'lighter';
    const t = time * 0.42;
    for (let i = 0; i < 4; i++) {
        const a = (t + i / 4) % 1;
        ctx.globalAlpha = (1 - a) * 0.66;
        ctx.strokeStyle = '#ffb15d';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.ellipse(0, 0, a * 660, a * 510, -0.35, 0, TAU);
        ctx.stroke();
    }
    ctx.restore();
    glow(ctx, 71, 346, 290, 255, '#ffd29b', 0.55 + 0.13 * Math.sin(time * 4));
    glow(ctx, 1120 + 108 * Math.cos(t * 5), 56 + 25 * Math.sin(t * 5), 62, 51, '#ffe392', 0.85);
    for (let i = 0; i < 132; i++) {
        const angle = 2.4 * i;
        const r = 52 + ((i * 37 + m * 0.68) % 193) ** 2 / 56;
        const x = 640 + Math.cos(angle) * r, y = 190 + Math.sin(angle) * r;
        if (x > 917 && y < 485) continue;
        const trail = m ? .13 * (r / 720) : 0;
        ctx.strokeStyle = '#fff9eaac';
        ctx.lineWidth = Math.max(.7, r / 310);
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x + (640 - x) * trail + 1, y + (190 - y) * trail);
        ctx.stroke();
    }
}

export function drawLandscape(ctx, art, era, progress, meters, time, steer, reduced, terrain) {
    const bg = art[era];
    ctx.fillStyle = '#100925';
    ctx.fillRect(0, 0, 1280, 720);
    const t = reduced ? 0 : time;
    const p = reduced ? 0.5 : progress;
    const parallax = reduced ? 0 : steer * 0.065;
    const zoom = p * (era === 'genesis' ? 36 : 94);
    // Bring the foreground closer to the street camera's depth. Keep the
    // longer sight line for the hazards, which use true course distance.
    const travel = reduced ? meters : meters * 2;
    const left = -14 - zoom / 2 - parallax, top = -8 - zoom * .24;
    if (bg.naturalWidth) ctx.drawImage(bg, left, top, 1308 + zoom, 736 + zoom * 0.5625);
    if (era === 'genesis') {
        heaven(ctx, t, reduced ? 0 : travel);
        return;
    }
    const dino = era === 'valley';
    drawDisaster(ctx, dino, t, p, left, top, 1308 + zoom);
    if (!dino && !reduced) flyBy(ctx, travel);
    const ground = ctx.createLinearGradient(0, 321, 0, 704);
    ground.addColorStop(0, '#13092100');
    ground.addColorStop(0.65, dino ? '#321628dc' : '#031427e8');
    ground.addColorStop(1, '#06081aff');
    ctx.fillStyle = ground;
    ctx.fillRect(0, 321, 1280, 399);
    drawTerrain(ctx, terrain, travel, t);
    if (dino) {
        for (let i = 0; i < 3; i++) {
            pterosaur(ctx, 1220 - (t * 106 + i * 382) % 1280, 112 + i * 34 + Math.sin(t * 2 + i) * 25,
                0.54 + i * 0.44, t * 6 + i);
        }
        glow(ctx, 995, 112, 241, 174, '#ff551c', 0.41 + 0.08 * Math.sin(t * 7));
    }
    // Fast nearby sparks and leaves blow past the slower galloping figures.
    if (reduced) return;
    for (let i = 0; i < 52; i++) {
        const a = ((travel + i * 31) % 127) / 127;
        const s = a * a;
        const x = 640 + (i % 2 ? -1 : 1) * (200 + 624 * s + (i * 171 % 143));
        const y = 199 + s * (i * 391 % 1100 - 315) + (i * 21 % 217);
        ctx.fillStyle = dino ? '#ffb45db5' : '#d3f974ba';
        ctx.beginPath();
        ctx.ellipse(x, y, 1 + (dino ? 11 : 7) * s, 0.7 + 2 * s, dino ? i % 2 ? 0.7 : -0.7 : t * 4 + i, 0, TAU);
        ctx.fill();
    }
}
