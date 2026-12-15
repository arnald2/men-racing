import { glow } from './lighting.js?v=10';

let rocket;
function paintRocket() {
    const art = document.createElement('canvas');
    art.width = 144;
    art.height = 404;
    const ctx = art.getContext('2d');
    ctx.scale(3, 3);
    ctx.translate(24, 28);
    const chrome = ctx.createLinearGradient(-11, 0, 11, 0);
    const titanium = ctx.createLinearGradient(-12, 0, 12, 0);
    for (const [p, light, dark] of [
        [0, '#332357', '#0b0723'], [0.12, '#abc6ed', '#35437e'], [0.28, '#ffffff', '#68689b'],
        [0.5, '#b2c9e4', '#252547'], [0.71, '#6776a9', '#161526'], [0.92, '#392361', '#6031a6'], [1, '#ffc0ff', '#b2e7ff']
    ]) {
        chrome.addColorStop(p, light);
        titanium.addColorStop(p, dark);
    }
    ctx.fillStyle = '#060423b8';
    ctx.fillRect(-10, 1, 25, 85);
    // Swept fins and a long polished fairing above the driver's roof.
    for (const s of [-1, 1]) {
        ctx.fillStyle = titanium;
        ctx.strokeStyle = '#6aefff';
        ctx.lineWidth = 0.9;
        ctx.beginPath();
        ctx.moveTo(s * 8, 58);
        ctx.lineTo(s * 19, 84);
        ctx.lineTo(s * 21, 98);
        ctx.lineTo(s * 9, 92);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
    }
    ctx.fillStyle = chrome;
    ctx.strokeStyle = '#181335';
    ctx.lineWidth = 1.35;
    ctx.beginPath();
    ctx.moveTo(0, -25);
    ctx.quadraticCurveTo(11, -7, 11, 7);
    ctx.lineTo(11, 81);
    ctx.lineTo(-11, 81);
    ctx.lineTo(-11, 7);
    ctx.quadraticCurveTo(-11, -7, 0, -25);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = titanium;
    ctx.fillRect(-10, 5, 20, 12);
    ctx.fillRect(-9, 83, 18, 17);
    ctx.fillRect(-8, 29, 16, 29);
    for (const y of [7, 11, 15, 68, 71, 74, 87, 92]) {
        ctx.fillStyle = '#8a16ed';
        ctx.fillRect(-10, y, 20, 2.8);
        ctx.fillStyle = '#efaaff';
        ctx.fillRect(-9, y, 18, 1);
    }
    ctx.strokeStyle = '#60ffff';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(0, 38, 4.8, 0, Math.PI * 2);
    ctx.moveTo(0, 38); ctx.lineTo(0, 50);
    ctx.moveTo(-5, 47); ctx.lineTo(0, 53); ctx.lineTo(5, 47);
    ctx.stroke();
    // Two bolted straps continuing across the roof to both door sills.
    for (const y of [20, 59]) {
        ctx.fillStyle = '#110b21';
        ctx.fillRect(-21, y, 42, 7);
        ctx.fillStyle = '#47557b';
        ctx.fillRect(-21, y + 1, 42, 3);
        ctx.fillStyle = chrome;
        ctx.fillRect(-13, y, 26, 5);
        for (const x of [-18, 15]) {
            ctx.fillStyle = '#ffce5b';
            ctx.fillRect(x, y + 1, 3, 3);
        }
    }
    ctx.fillStyle = titanium;
    ctx.fillRect(-13, 78, 26, 7);
    ctx.fillRect(-12, 95, 24, 5);
    ctx.fillStyle = '#50faff';
    ctx.fillRect(-10, 98, 20, 2);
    return art;
}

export function drawRocket(ctx, time, firing) {
    rocket ??= paintRocket();
    ctx.save();
    // Foreshorten the roof mount so the nose sits just inside the hood.
    ctx.translate(22, 21);
    ctx.scale(0.82, 0.735);
    ctx.drawImage(rocket, -24, -28, 48, 134.67);
    glow(ctx, 0, 42, 16, 24, '#00ccff', 0.48);
    glow(ctx, 0, 94, 38, 41, '#b22cff', firing ? 0.95 : 0.48);
    for (const [rx, ry, color] of [[14, 6, '#0b1028'], [12.5, 5, '#8697bc'],
        [11, 4.2, '#212138'], [9, 3.2, firing ? '#bcffff' : '#31d5ee']]) {
        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.ellipse(0, 99, rx, ry, 0, 0, Math.PI * 2);
        ctx.fill();
    }
    const reach = firing ? 92 + Math.sin(time * 43) * 10 : 10;
    ctx.globalCompositeOperation = 'lighter';
    for (const [scale, color] of [[1, '#841cf5'], [0.76, '#15ccff'], [0.53, '#edffff']]) {
        const r = scale * 10;
        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.moveTo(-r, 100);
        ctx.lineTo(r, 100);
        ctx.quadraticCurveTo(r, 107, 0, 100 + reach * scale);
        ctx.quadraticCurveTo(-r, 107, -r, 100);
        ctx.fill();
    }
    ctx.restore();
}
