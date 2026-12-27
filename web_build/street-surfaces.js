import { FOCAL, HORIZON, REAR } from './street-camera.js?v=25';

// The shop doors meet the far edge of a short sidewalk. Project vertical
// slices from screen X back to the block, just as the road samples by row.
const SETBACK = 211;
const BLOCK = 632;
const STEP = 2;
const shops = new Image();

export function loadShops() {
    if (!shops.src) shops.src = new URL('./street/shops.webp', import.meta.url);
}

export function drawBlock(c, side, width, shift, distance, gaps = [], horizon = HORIZON) {
    if (!shops.naturalWidth) return;
    const edge = SETBACK * width - side * shift;
    const u = shops.naturalWidth / BLOCK;
    const height = REAR - horizon + 157;
    const origin = side < 0 ? 55 : 409;
    // Gaps are sorted nearest to farthest. Walk them once per side so the
    // shop fronts never span a junction or the Palmetto underpass.
    let i = 0;
    for (let r = 640; r > edge * .17; r -= STEP) {
        const scale = (r - STEP / 2) / edge;
        const z = FOCAL * (1 / scale - 1);
        while (i < gaps.length && z > gaps[i].end) i++;
        if (i < gaps.length && z >= gaps[i].start) continue;
        const at = origin - side * (distance + z);
        const span = STEP * FOCAL / (edge * scale * scale);
        const sx = ((at % BLOCK + BLOCK) % BLOCK) * u;
        const sw = span * u;
        const x = side < 0 ? 640 - r : 640 + r - STEP;
        const y = horizon + (REAR - horizon) * scale;
        c.globalAlpha = Math.min(.92, (scale - .16) * 8);
        c.drawImage(shops, Math.min(sx, shops.naturalWidth - sw), 0, sw, shops.naturalHeight,
            x, y - height * scale, STEP, height * scale);
    }
    c.globalAlpha = 1;
}

// A mirrored road tile with wheel paths, irregular dark repairs and fine
// aggregate. Only the sampling position changes while driving.
export function pavement(art, horizon = HORIZON, sampleWidth = 1672) {
    const sheet = document.createElement('canvas');
    sheet.width = 864;
    sheet.height = 1088;
    const c = sheet.getContext('2d');
    const fill = (color, x, y, w, h) => {
        c.fillStyle = color;
        c.fillRect(x, y, w, h);
    };
    c.drawImage(art, 0, 613, sampleWidth, 326, 0, 0, 864, 512);
    fill('#090f2180', 0, 0, 864, 512);
    for (let i = 0; i < 8; i++) {
        const tire = 53 + 108*i;
        fill('#07092328', tire-14, 0, 28, 512);
        fill('#07092314', tire-24, 0, 48, 512);
    }
    for (let i=0; i<5500; i++) {
        const w = i%31 ? 1+(i%4) : 13;
        fill(i%3 ? '#fff4c116' : '#02031d75', Math.random()*864, Math.random()*512, w, 1);
    }
    c.save();
    c.translate(0,1024);
    c.scale(1,-1);
    c.drawImage(c.canvas,0,0,864,512,0,0,864,512);
    c.restore();
    c.drawImage(c.canvas,0,0,864,64,0,1024,864,64);
    const depth = y => FOCAL * ((REAR - horizon) / (y - horizon) - 1);
    const strips = [];
    for (let y = horizon + 62; y < 720; y += 4) {
        const z = depth(y);
        strips.push({ y, s:(y+2-horizon)/(REAR-horizon), z, h:z-depth(y+4),
            alpha: Math.min(1, (y-horizon-62)/75) });
    }
    return { sheet, strips };
}

export function drawPavement(c, tile, dist, width, shift, opacity = 1) {
    if (!tile) return;
    const v = 3072 - dist % 1024;
    for (const line of tile.strips) {
        c.globalAlpha = line.alpha * opacity;
        const w = 352 * width * line.s;
        c.drawImage(tile.sheet, 0, (v-line.z)%1024, 864, line.h,
            640 - w/2 - shift*line.s, line.y, w, 4);
    }
    c.globalAlpha = 1;
}
