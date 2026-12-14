// Light sprites are baked once. Only transforms and intensities change each frame.
function surface(w, h) {
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    return canvas.getContext('2d');
}

const halos = new Map();
export function haloSprite(color) {
    let sprite = halos.get(color);
    if (!sprite) {
        const g = surface(160, 160);
        const falloff = g.createRadialGradient(80, 80, 0, 80, 80, 80);
        for (const [r, a] of [[0,'ff'], [0.14,'bc'], [0.38,'59'], [0.65,'1c'], [1,'00']]) {
            falloff.addColorStop(r, color + a);
        }
        g.fillStyle = falloff;
        g.fillRect(0, 0, 160, 160);
        sprite = g.canvas;
        halos.set(color, sprite);
    }
    return sprite;
}

export function glow(ctx, x, y, rx, ry, color, amount) {
    const sprite = haloSprite(color);
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha *= amount;
    ctx.drawImage(sprite, x - rx, y - ry, 2 * rx, 2 * ry);
    ctx.restore();
}

// Twin optical lobes with a wide, dim skirt and a bright core close to each lens.
function headlamp(r, g, b) {
    const beam = surface(160, 240);
    const pixels = beam.createImageData(160, 240);
    for (let y = 0; y < 240; y++) {
        const d = 239 - y;
        const width = 4 + d * 0.205;
        const fade = (1 - d / 240) ** 1.4;
        for (let x = 0; x < 160; x++) {
            const offset = Math.abs(x - 80);
            const lateral = (offset - 12 - d * 0.035) / width;
            const core = Math.exp(-lateral * lateral);
            const skirt = Math.exp(-((offset / (18 + d * 0.3)) ** 2));
            const i = (y * 160 + x) * 4;
            pixels.data[i] = r;
            pixels.data[i+1] = g;
            pixels.data[i+2] = b;
            pixels.data[i+3] = fade * (core * 145 + skirt * 48);
        }
    }
    beam.putImageData(pixels, 0, 0);
    return beam.canvas;
}
const racingBeam = headlamp(162, 222, 255);
const trafficBeam = headlamp(255, 222, 153);

export function headlights(ctx, center, nose, lift = 0, civilian = false) {
    const w = civilian ? 124 : 160 + lift * 45;
    const h = civilian ? 120 : 240 - lift * 60;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha *= civilian ? 0.72 : 1 - lift * 0.3;
    ctx.drawImage(civilian ? trafficBeam : racingBeam, center - w / 2, nose - h, w, h);
    ctx.restore();
}

// Break up reflected highlights into ripples and bright flecks on damp asphalt.
function reflection(color) {
    const tile = surface(128, 256);
    for (let i = 0; i < 5000; i++) {
        const y = Math.random() * 256;
        const dx = (Math.random() + Math.random() - 1) * 54;
        const ripple = 0.72 + 0.18 * Math.sin(y * 0.72) + 0.1 * Math.cos(y * 0.21);
        tile.globalAlpha = ripple * Math.random() * (1 - (dx / 54) ** 2) * Math.sin(y * Math.PI / 256);
        tile.fillStyle = color;
        tile.fillRect(59 + dx, y, 1 + Math.random() * 10, 0.4 + Math.random());
    }
    return tile.canvas;
}

const amber = reflection('#ffa768');
const blue = reflection('#5fbdff');
const red = reflection('#ff2344');

export function reflect(ctx, x, y, w, h, color, amount) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha *= amount;
    ctx.drawImage(color === 'red' ? red : color === 'blue' ? blue : amber, x - w / 2, y, w, h);
    ctx.restore();
}

export function lightStreet(ctx, pole) {
    const dir = pole.side === 'left' ? 1 : -1;
    const x = pole.x + dir * 20;
    const y = pole.y;
    const warm = dir === 1;
    const tint = warm ? '#ff9552' : '#58bfff';
    glow(ctx, x + dir * 45, y + 53, 238, 218, tint, 0.25);
    glow(ctx, x + dir * 16, y + 48, 124, 146, tint, 0.23);
    const wetness = 0.5 + 0.5 * Math.sin(y * 0.033);
    reflect(ctx, x + dir * 33, y - 29, 95 + wetness * 60, 180 + wetness * 60,
        warm ? 'amber' : 'blue', 0.32 + wetness * 0.21);

    ctx.save();
    ctx.translate(x, y);
    ctx.scale(dir, 1);
    ctx.strokeStyle = '#10182a';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(-20, pole.h);
    ctx.lineTo(-20, 10);
    ctx.quadraticCurveTo(-20, 0, -8, 0);
    ctx.lineTo(0, 0);
    ctx.stroke();
    ctx.strokeStyle = '#7386a3';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    glow(ctx, 0, 0, 82, 82, tint, 0.64);
    glow(ctx, 0, 0, 26, 26, tint, 0.95);
    glow(ctx, 0, 0, 70, 3, tint, 0.85);
    ctx.fillStyle = '#fffef5';
    ctx.fillRect(-7, -2, 14, 4);
    ctx.restore();
}

// Nearest lamp determines the direction and reach of the moving cast shadow.
// The highlight crosses the paint as the car travels through the light pool.
export function carLight(car, poles) {
    let best = 0;
    let light = null;
    for (const pole of poles) {
        const side = pole.side === 'left' ? 1 : -1;
        const dx = car.x + car.width / 2 - pole.x - side * 20;
        const dy = car.y + car.height / 2 - pole.y - 53;
        const strength = 1 - (dx * dx + dy * dy) / (240 * 240);
        if (strength > best) {
            best = strength;
            light = { dx, dy, strength: best * best, color: side > 0 ? '#ffc787' : '#85deff' };
        }
    }
    return light;
}

// A world-aligned tile of aggregate, worn wheel paths, repair seams.
export function makeRoad(width) {
    const road = surface(width, 1024);
    const pixels = road.createImageData(width, 1024);
    const lane = width / 4;
    for (let y = 0; y < 1024; y++) {
        const ripple = Math.random() * 3;
        for (let x = 0; x < width; x++) {
            const edge = Math.min(x, width - x);
            const tire = Math.abs(Math.abs(x % lane - lane / 2) - 19);
            const wear = Math.max(0, 1 - tire / 12);
            const grit = Math.random() ** 4 * 24 + Math.random() * 8;
            const v = (grit + ripple + 11 - wear * 7) * Math.min(1, 0.38 + edge / 32);
            const i = (y * width + x) * 4;
            pixels.data[i] = v * 0.8;
            pixels.data[i + 1] = v + 4;
            pixels.data[i + 2] = v * 1.2 + 17;
            pixels.data[i + 3] = 255;
        }
    }
    road.putImageData(pixels, 0, 0);
    for (let i = 0; i < 85; i++) {
        const x = Math.random() * width;
        const y = Math.random() * 1024;
        glow(road, x, y, Math.random() * 50, Math.random() * 125, '#6094d2', Math.random() * 0.065);
    }
    for (let i = 0; i < 9; i++) {
        let x = Math.random() * width;
        let y = 24 + Math.random() * 850;
        road.beginPath();
        road.moveTo(x, y);
        for (let j = 0; j < 16; j++) {
            x += Math.random() * 12 - 6;
            y += Math.random() * 9;
            road.lineTo(x, y);
        }
        road.strokeStyle = '#05071280';
        road.stroke();
    }
    return road.canvas;
}
