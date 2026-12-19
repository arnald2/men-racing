// Level 2: layered scenery and effects. Prefetch the cover, then load the course on selection.
import { glow } from './lighting.js?v=10';
import { drawSurge } from './surge.js?v=26';
import { clamp, CAR_TYPES } from './utils.js?v=7';
import { PIXELS_PER_METER, ERAS, PORTALS, RUN_METERS, DRAG_CAR_WIDTH, NOS_READY, eraAt, yearsAgo } from './time-course.js?v=28';
import { makeTerrain, drawCourse, ROAD_SCALE, screenX, drawSlipstream } from './warp-road.js?v=28';
import { scaleAt } from './street-camera.js?v=25';
import { loadShops, drawBlock, pavement, drawPavement } from './street-surfaces.js?v=25';
import { drawLandscape } from './era-motion.js?v=28';

const TAU = Math.PI * 2;
const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)');
const artwork = { ignition: new Image(), chase: new Image(), booster: new Image() };
export const chaseImage = artwork.chase;
// Start decoding the car before the garage opens, including on a direct launch.
artwork.chase.src = new URL('./time/chase.webp', import.meta.url);
artwork.booster.src = new URL('./time/booster.webp', import.meta.url);
artwork.ignition.fetchPriority = 'low';
artwork.ignition.src = new URL('./time/ignition.webp', import.meta.url);
const terrain = {};
let vortex, fireball;
let prepared = false;

function layer(width, height) {
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    return canvas.getContext('2d');
}

function box(ctx, color, x, y, w, h, r = 0) {
    ctx.fillStyle = color;
    if (!r) return ctx.fillRect(x, y, w, h);
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, r);
    ctx.fill();
}

function line(ctx, color, width, ...coords) {
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.beginPath();
    ctx.moveTo(coords[0], coords[1]);
    for (let i = 2; i < coords.length; i += 2) ctx.lineTo(coords[i], coords[i + 1]);
    ctx.stroke();
}

function label(ctx, text, font, color, x, y, max = 1100) {
    ctx.fillStyle = color;
    ctx.font = font;
    ctx.fillText(text, x, y, max);
}

function disc(ctx, x, y, rx, ry, color) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.ellipse(x, y, rx, ry, 0, 0, TAU);
    ctx.fill();
}

function noise(n) {
    const r = Math.sin(n * 76.79 + 0.13) * 4582;
    return r - Math.floor(r);
}

export function loadTimeArt() {
    loadShops();
    for (const art of ['okeechobee', 'obstacles', 'terrain', 'kingdom', 'gallop', 'valley', 'pursuit', 'genesis']) {
        if (artwork[art]) continue;
        const img = new Image();
        img.decoding = 'async';
        if (art === 'okeechobee') img.onload = () => {
            artwork.pavement = pavement(img, STREET_HORIZON);
        };
        img.src = new URL('./time/' + art + '.webp', import.meta.url);
        artwork[art] = img;
        // Decode the large sheets during the briefing. A missing backdrop
        // leaves the projected road, obstacles and controls playable.
        img.decode().catch(() => console.warn('Failed to decode Level 2 artwork', art));
    }
}

// Warm one small texture per frame during the story and countdown.
function prepareArt() {
    if (prepared) return;
    if (!vortex) vortex = makeVortex();
    else if (!fireball) fireball = makeFireball();
    else {
        for (const era of PORTALS) {
            if (era.art !== 'genesis' && !terrain[era.art] && artwork.terrain.complete &&
                artwork.terrain.naturalWidth) {
                terrain[era.art] = makeTerrain(artwork.terrain, era.art === 'valley');
                return;
            }
        }
        prepared = !!(terrain.kingdom && terrain.valley);
    }
}

export function prologueHit(x, y) {
    if (x >= 55 && x <= 409 && y >= 560 && y <= 622) return 'race';
    if (x >= 55 && x <= 254 && y >= 635 && y <= 680) return 'menu';
    return null;
}

export function drawPrologue(ctx, t) {
    prepareArt();
    ctx.save();
    box(ctx, '#130526', 0, 0, 1280, 720);
    if (artwork.ignition.naturalWidth) {
        ctx.drawImage(artwork.ignition, 0, 0, 1280, 720);
    } else {
        ctx.save();
        ctx.translate(930, 345);
        if (!reduce?.matches) ctx.rotate(t * 0.5);
        ctx.drawImage(vortex, -402, -402, 804, 804);
        ctx.restore();
    }
    const fade = ctx.createLinearGradient(0, 0, 655, 0);
    fade.addColorStop(0, '#090314f9');
    fade.addColorStop(0.55, '#0b0323cf');
    fade.addColorStop(1, '#0b032300');
    box(ctx, fade, 0, 0, 655, 720);
    const power = reduce?.matches ? 0.3 : 0.34 + 0.1 * Math.sin(t * 8);
    glow(ctx, 1213, 250, 144, 66, '#00edff', power);
    glow(ctx, 1080, 96, 200, 112, '#b92dff', power);
    ctx.textAlign = 'left';
    ctx.letterSpacing = '2px';
    label(ctx, 'LEVEL 02    /    HIALEAH, FL', '900 16px Arial', '#70f8ff', 64, 66);
    ctx.letterSpacing = '0px';
    ctx.save();
    ctx.translate(45, 181);
    ctx.transform(1, 0, -0.18, 1, 0, 0);
    label(ctx, 'ALIEN', '108px Impact, sans-serif', '#fff', 0, 0, 298);
    label(ctx, 'NOS', '108px Impact, sans-serif', '#df6aff', 260, 0, 194);
    ctx.restore();
    label(ctx, '“Relax, meng. It’s just NOS.”', 'italic bold 25px Arial', '#ffce66', 61, 242);
    const lines = [
        'A guy on Okeechobee Road sold you',
        'a roof-mounted NOS kit for $305.',
        'You asked about the extra switch.',
        '“Pretty sure that’s for the radio.”'
    ];
    lines.forEach((text, i) => label(ctx, text, 'bold 19px Arial', '#f8f2ff', 62, 288 + i * 28));
    line(ctx, '#cfa7ff66', 1, 62, 401, 393, 401);
    label(ctx, 'SHIFT    TRY THE NOS', '900 16px Arial', '#f3ebff', 62, 436);
    label(ctx, '←  →    Steer. The gas is automatic.', 'bold 18px Arial', '#fff', 62, 475);
    label(ctx, 'Get ahead of the other Meng.', 'bold 17px Arial', '#64f4ff', 62, 506);
    ctx.beginPath();
    ctx.moveTo(66, 560); ctx.lineTo(409, 560); ctx.lineTo(398, 622); ctx.lineTo(55, 622);
    ctx.fillStyle = '#da165e';
    ctx.fill();
    label(ctx, 'LAUNCH', 'italic 32px Impact, sans-serif', '#fff', 92, 603);
    box(ctx, '#5d0c36', 294, 576, 81, 32, 5);
    label(ctx, 'ENTER', 'bold 16px Arial', '#fff', 308, 598);
    label(ctx, 'ESC    BACK TO GARAGE', 'bold 15px Arial', '#cec1e4', 63, 663);
    ctx.restore();
}

// Project markings and wet-pavement reflections from the vanishing point
// of the opening street. The player stays at the same depth in every era.
const STREET_HORIZON = 316;
const groundY = s => STREET_HORIZON + 272*s;
// The painted car occupies 106 pixels of the 156-pixel sprite. Pin its
// tire contact patch to the road and keep its width through every portal.
const CAR_SCALE = DRAG_CAR_WIDTH * ROAD_SCALE / 106;
const CAR_Y = groundY(1) - 36 * CAR_SCALE;

function roadStripe(ctx, offset, width, near, far, color) {
    const left = offset - width/2;
    const right = offset + width/2;
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(screenX(left, near), groundY(near));
    ctx.lineTo(screenX(right, near), groundY(near));
    ctx.lineTo(screenX(right, far), groundY(far));
    ctx.lineTo(screenX(left, far), groundY(far));
    ctx.fill();
}

function drawStart(ctx, street, distance) {
    if (street.naturalWidth) {
        const width = 1360 + (reduce?.matches ? 0 : Math.min(340, distance * .11));
        const height = width * 9/16;
        const left = 640 - width*.475;
        const skyline = street.naturalHeight * .458;
        // Keep the skyline level and bring the canal up to the outer lane.
        ctx.drawImage(street, 0, 0, street.naturalWidth, skyline,
            left, STREET_HORIZON - height*.458, width, height*.458);
        ctx.drawImage(street, 0, skyline, street.naturalWidth, street.naturalHeight - skyline,
            left, STREET_HORIZON, width, height*.542 * 5.1 / ROAD_SCALE);
    } else {
        box(ctx, '#15152c', 0, 0, 1280, 720);
        box(ctx, '#312436', 0, STREET_HORIZON, 1280, 720 - STREET_HORIZON);
    }
    drawPavement(ctx, artwork.pavement, distance, ROAD_SCALE, 0, .66);
    roadStripe(ctx, 194, 36, 1.5, 0, '#554559cf');
    roadStripe(ctx, 178, 3, 1.5, 0, '#ffdbb5cc');
    drawBlock(ctx, 1, ROAD_SCALE, 0, distance, [], STREET_HORIZON);
    for (const side of [-1, 1]) {
        roadStripe(ctx, side*2.6, 1.9, 1.5, 0, '#ffc86899');
        roadStripe(ctx, side*170, 2.6, 1.5, 0, '#ffeedf99');
        for (let z=1728 - distance%96; z > -132; z-=96) {
            const s = scaleAt(z);
            roadStripe(ctx, side*85, 2.6, s, scaleAt(z+38), '#ffefe0d9');
            const x = screenX(side*174,s), y = groundY(s);
            box(ctx, '#fff4c2', x-3*s, y, 6*s, 2.7*s);
            if (s>0.25) glow(ctx,x,y,9*s,17*s,'#ff9933',0.66);
            if (side > 0) roadStripe(ctx, 194, 34, s, scaleAt(z+1.8), '#150b2e97');
        }
    }
    // Canal reflectors and passing lamps share the markings' ground speed.
    for (let z = 1344 - distance % 192; z > -120; z -= 192) {
        const s = scaleAt(z), x = screenX(-179, s), y = groundY(s);
        box(ctx, '#261c2c', x-6*s, y-96*s, 12*s, 61*s);
        box(ctx, '#fff4d8', x-4*s, y-92*s, 8*s, 13*s);
        glow(ctx, x, y-85*s, 21*s, 22*s, '#ff8a1b', .9);
        const right = screenX(184, s);
        glow(ctx, right, y, 59*s, 34*s, '#ffc077', .52);
        box(ctx, '#fff3bb', right-5*s, y-3*s, 10*s, 3*s);
    }
    const start = 96 - distance;
    if (start > -126) {
        for (let row=0; row<2; row++) {
            const z = start + row * 15;
            for (let col=-12; col<12; col++) {
                roadStripe(ctx, (col+0.5)*14, 14.1, scaleAt(z), scaleAt(z+15),
                    (col+row)%2 ? '#fff4eaeb' : '#090721df');
            }
        }
    }
}

// A transparent center reveals the next world through the expanding rim.
function makeVortex() {
    const ctx = layer(640, 640);
    ctx.translate(320, 320);
    const well = ctx.createRadialGradient(0, 0, 0, 0, 0, 318);
    for (const [radius, color] of [[0,'#3209bb00'],[0.56,'#6712da00'],[0.69,'#682afb80'],
        [0.74,'#5ffaffed'],[0.755,'#ffffff'],[0.8,'#c71cff99'],[1,'#5700ff00']]) {
        well.addColorStop(radius, color);
    }
    disc(ctx, 0, 0, 318, 318, well);
    ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 350; i++) {
        const start = noise(i) * TAU;
        const r = 201 + 84 * noise(i + 89);
        const arc = 0.03 + noise(i + 36) * 1.15;
        ctx.beginPath();
        for (let j = 0; j <= 22; j++) {
            const a = start + arc * j / 22;
            const d = r * (1 - arc * j / 79);
            ctx.lineTo(Math.cos(a) * d, Math.sin(a) * d);
        }
        ctx.strokeStyle = ['#4acaff87', '#ff56cb93', '#a1abff73', '#7638eb87'][i % 4];
        ctx.lineWidth = 0.4 + noise(i + 123) * 2;
        ctx.stroke();
    }
    return ctx.canvas;
}

function clockText(m) {
    const age = yearsAgo(m);
    const y = 2026 - Math.floor(age);
    if (y > 0) return y + ' AD';
    if (age < 1e6) return (1 - y).toLocaleString('en-US') + ' BC';
    if (age < 1e9) return (age / 1e6).toFixed(2) + ' MILLION YRS AGO';
    return (age / 1e9).toFixed(3) + ' BILLION YRS AGO';
}

// The ring starts at the rocket and follows the driver, even mid-swerve.
// Its inside is a live view of the next era, sharing the same camera.
function wormhole(ctx, x, y, entry, t, reveal) {
    if (reduce?.matches) {
        if (entry > 0.5) reveal();
        ctx.save();
        ctx.globalAlpha = Math.sin(entry * Math.PI) * 0.5;
        box(ctx, '#431583', 0, 0, 1280, 720);
        ctx.restore();
        return;
    }
    const radius = 12 + 1150 * entry ** 1.5;
    ctx.save();
    ctx.beginPath();
    ctx.arc(x, y, radius, 0, TAU);
    ctx.clip();
    reveal();
    ctx.restore();

    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(t * 2.6);
    const size = radius * 320 / 240;
    ctx.drawImage(vortex, -size, -size, 2*size, 2*size);
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = 0.42 * Math.min(1, (1 - entry) * 4);
    ctx.rotate(-t * 6);
    ctx.scale(0.88, -0.88);
    ctx.drawImage(vortex, -size, -size, 2*size, 2*size);
    ctx.restore();
    glow(ctx, x, y, 126, 126, '#7d32ff', 1 - entry);
}

// Bake the rolling edge of the explosion during the countdown. The hollow
// core lets the wormhole stay visible as the fire overtakes the camera.
function makeFireball() {
    const ctx = layer(768, 768);
    ctx.translate(384, 384);
    for (let i = 0; i < 320; i++) {
        const a = i * 2.4;
        const d = 265 - i * .31 + 45 * noise(i) + 17 * Math.cos(9 * a) + 9 * Math.sin(17 * a);
        const r = 8 + 48 * noise(i + 382);
        const x = Math.cos(a) * d, y = Math.sin(a) * d;
        const plume = ctx.createRadialGradient(x * .93, y * .93, 0, x, y, r);
        plume.addColorStop(0, '#fffddd');
        plume.addColorStop(.36, '#ffd73b');
        plume.addColorStop(.58, '#ff6712ec');
        plume.addColorStop(.75, '#c6200966');
        plume.addColorStop(1, '#67042900');
        disc(ctx, x, y, r, r, plume);
    }
    const core = ctx.createRadialGradient(0, 0, 99, 0, 0, 281);
    core.addColorStop(0, '#ff780000');
    core.addColorStop(.32, '#fff6bb');
    core.addColorStop(.53, '#ffffed');
    core.addColorStop(1, '#ffb21100');
    disc(ctx, 0, 0, 281, 281, core);
    ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 500; i++) {
        const a = i * 2.4;
        const r = 213 + 155 * noise(i + 46);
        const start = r - 92 * noise(i);
        line(ctx, '#ff983999', .6 + 3 * noise(i + 11), Math.cos(a)*start, Math.sin(a)*start,
            Math.cos(a)*r, Math.sin(a)*r);
    }
    return ctx.canvas;
}

function ignitionBlast(ctx, x, y, entry) {
    const radius = 38 + 1280 * (1 - (1 - entry) ** 1.8);
    const fade = clamp((.75 - entry) / .42, 0, 1);
    if (!fade) return;
    ctx.save();
    ctx.translate(x, y);
    ctx.globalAlpha = fade;
    ctx.drawImage(fireball, -radius, -radius, radius * 2, radius * 2);
    ctx.globalCompositeOperation = 'lighter';
    // The pressure wave outruns the flame, carrying hot streaks with it.
    ctx.strokeStyle = '#ffcc83';
    ctx.lineWidth = 3 + 9 * fade;
    ctx.beginPath();
    ctx.arc(0, 0, radius * 1.05, 0, TAU);
    ctx.stroke();
    for (let i = 0; i < 96; i++) {
        const a = i * 2.4;
        const dx = Math.cos(a), dy = Math.sin(a);
        const tip = radius * (.72 + .97 * noise(i + 37));
        const base = tip * (.56 + .36 * noise(i));
        line(ctx, i % 3 ? '#ff9a46' : '#fff9de', 1 + i % 4, dx*base, dy*base, dx*tip, dy*tip);
    }
    glow(ctx, 0, 0, radius, radius, '#ffb043', Math.max(0, 1 - entry * 3.4));
    ctx.restore();
}

const NOZZLE_Y = -32;

function roofRocket(ctx, car, t) {
    const { locked, puffAt, elapsed, misfireAt } = car.flight;
    const age = elapsed - puffAt;
    const kick = !locked && !reduce?.matches ? Math.max(0, 1 - age / .22) : 0;
    ctx.save();
    if (kick > 0) ctx.translate(Math.sin(age * 114) * 3 * kick, -kick * 4);
    if (artwork.booster.naturalWidth) {
        disc(ctx, 0, -19, 49, 10, '#080814c9');
        ctx.drawImage(artwork.booster, -47, -94, 94, 87);
    }
    ctx.translate(0, artwork.booster.naturalWidth ? NOZZLE_Y : -15);
    ctx.globalCompositeOperation = 'lighter';
    if (car.isBoosting) {
        // Steering bends the wake while the nozzle stays bolted to the car.
        const tail = car.velocity.x * -0.19;
        const thrust = clamp((car.getSpeed() - 1800) / 2050, 0, 1.32);
        const blast = reduce?.matches ? 0 : Math.max(0, 1 - car.flight.meters / PORTALS[0].at) ** 2;
        const size = 193 + 86 * thrust + 112 * blast;
        glow(ctx,0,0,66,53,'#31afff',0.85);
        if (blast) glow(ctx,0,0,140,90,'#ffaf4a',blast * .75);
        disc(ctx,0,0,18,16,'#fffbe3');
        for (const [radius, tint, reach] of [
            [21,'#8235ff',1],
            [15,'#21caff',.82],
            [10,'#fffadd',.56]
        ]) {
            const length = (size + Math.sin(t*41)*10) * reach;
            const color = ctx.createLinearGradient(0,0,0,length);
            color.addColorStop(0, tint);
            color.addColorStop(.32, tint+'da');
            color.addColorStop(1, tint+'00');
            const tip = tail * length/size;
            ctx.fillStyle = color;
            ctx.beginPath();
            ctx.moveTo(-radius,0);
            const flare = radius * (1.55 + 2.9 * blast);
            ctx.quadraticCurveTo(-flare,length*.35,tip,length);
            ctx.quadraticCurveTo(flare,length*.35,radius,0);
            ctx.fill();
        }
        for (let i = 0; i < 16; i++) {
            const spark = ((reduce?.matches ? 0 : car.flight.meters / 31) + i / 16) % 1;
            const sx = (i*37%83-41)*spark + tail*spark*spark;
            box(ctx,'#acfcffba',sx,spark*size,1.6,2+9*spark);
        }
    } else if (age < .65) {
        const pop = Math.max(0, 1 - age / .16);
        glow(ctx,0,0,51,54,'#ff6a14',.3 + .7 * pop);
        if (!reduce?.matches) {
            // The brief flame breaks apart into sparks and a dirty puff.
            disc(ctx,0,9*pop,16*pop,26*pop,'#ffe588');
            ctx.globalCompositeOperation = 'source-over';
            for (let i=0; i<7; i++) {
                const r = 5 + age * (31 + noise(i)*25);
                ctx.globalAlpha = .46 * (1-age/.65);
                disc(ctx,(noise(i+7)-.5)*age*138,age*(68+noise(i)*88),r,r*.86,'#544955');
            }
            ctx.globalCompositeOperation = 'lighter';
            ctx.globalAlpha = Math.max(0,1-age*2.5);
            for (let i=0; i<18; i++) {
                box(ctx,'#ffae36',(noise(i)-.5)*259*age,(68+noise(i+23)*161)*age,2,7);
            }
        }
    } else if (misfireAt !== null) {
        glow(ctx,0,0,51,43,'#a230ff',.8);
    } else {
        glow(ctx,0,0,30,27,'#19caff',.18);
    }
    ctx.restore();
}

// The opponent has the same rear camera and a stock roof in place of the
// alien booster. Its paint comes from the rival chosen for the starting grid.
function stockRoof(ctx, color) {
    const roof = ctx.createLinearGradient(0,-32,0,-6);
    roof.addColorStop(0, '#e3efff');
    roof.addColorStop(0.07, color);
    roof.addColorStop(0.26, '#140c27');
    roof.addColorStop(0.86, color);
    roof.addColorStop(1, '#220e23');
    ctx.fillStyle = roof;
    ctx.beginPath();
    ctx.moveTo(-38,-6);
    ctx.lineTo(-27,-30);
    ctx.quadraticCurveTo(0,-34,27,-30);
    ctx.lineTo(38,-6);
    ctx.fill();
    const glass = ctx.createLinearGradient(0,-28,0,-6);
    glass.addColorStop(0,'#354660');
    glass.addColorStop(0.35,'#091526');
    glass.addColorStop(1,'#030915');
    ctx.fillStyle = glass;
    ctx.beginPath();
    ctx.moveTo(-31,-6);
    ctx.lineTo(-25,-26);
    ctx.quadraticCurveTo(0,-29,25,-26);
    ctx.lineTo(31,-6);
    ctx.fill();
    box(ctx, '#ff4836', -10,-10,20,2,1);
}

// One chassis, aspect ratio and camera from the countdown through creation.
// Only the rival recedes with distance. NOS changes the lighting and exhaust.
export function chaseCar(ctx, img, car, x, y, t, space, scale = 1) {
    const w = 156, h = w/2;
    const pulse = Math.sin(t * 34) * 0.07;
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(scale, scale);
    if (!space) {
        disc(ctx, 0, 37, 61, 10, '#090314cd');
        glow(ctx, 0, 42, 90, 29, '#491aff', car.isBoosting ? 0.78 : 0.18);
    }
    ctx.imageSmoothingQuality = 'medium';
    const row = img.naturalHeight / 3;
    const paint = CAR_TYPES.findIndex(type => type.color === car.color);
    if (!car.alienRocket) {
        ctx.save();
        ctx.beginPath();
        ctx.rect(-w/2, -29, w, h);
        ctx.clip();
    }
    ctx.drawImage(img, 0, row * paint, img.naturalWidth, row, -w/2, -h/2, w, h);
    if (!car.alienRocket) {
        ctx.restore();
        stockRoof(ctx, car.color);
    } else {
        roofRocket(ctx, car, t);
    }
    for (const side of [-1, 1]) {
        glow(ctx,side*33,5,26,10,'#ff2618',0.75);
        if (!car.alienRocket && car.isBoosting) glow(ctx,side*36,32,13,19,'#ff9542',0.75+pulse);
    }
    ctx.restore();
}

function drawClock(ctx, car, era) {
    const { meters: m, locked, elapsed, misfireAt } = car.flight;
    const tint = era.color;
    // Keep the centerline open below the horizon. Progress reads right to left.
    ctx.textAlign = 'center';
    ctx.beginPath();
    ctx.moveTo(407, 0); ctx.lineTo(873, 0);
    ctx.lineTo(835, 96); ctx.lineTo(445, 96);
    ctx.fillStyle = '#08091bf2';
    ctx.fill();
    ctx.letterSpacing = '2px';
    const jumping = locked && PORTALS.some(gate => m >= gate.opensAt && m < gate.at);
    label(ctx, jumping ? 'REWINDING TIME' : era.name, '900 15px Arial', tint, 640, 27);
    ctx.letterSpacing = '0px';
    box(ctx, '#403c56', 459, 82, 362, 4);
    if (locked) {
        label(ctx, clockText(m), 'italic 34px Impact, sans-serif', '#fff', 640, 66, 348);
        const x = 821 - 362 * clamp(m / RUN_METERS, 0, 1);
        box(ctx, tint, x, 82, 821 - x, 4);
        for (const gate of PORTALS) box(ctx, '#fff', 821 - 362 * gate.at / RUN_METERS, 79, 2, 10);
        for (const i of [0, 8]) line(ctx, tint, 3, x + i, 77, x + i - 6, 84, x + i, 91);
    } else {
        const gap = Math.round((car.game.car2.y - car.y) / PIXELS_PER_METER);
        const status = gap === 0 ? 'HEAD TO HEAD' : Math.abs(gap) + (gap > 0 ? ' m AHEAD' : ' m BEHIND');
        label(ctx, status, 'italic 34px Impact, sans-serif', '#fff', 640, 66, 348);
        if (misfireAt === null) box(ctx, tint, 459, 82, 362 * Math.min(1, elapsed / NOS_READY), 4);
    }
    ctx.textAlign = 'left';

    box(ctx, '#08091be8', 25, 26, 189, 101, 5);
    box(ctx, '#ff396a', 25, 26, 4, 101);
    label(ctx, locked ? 'THROTTLE STUCK' : 'STREET RACE', '900 15px Arial', locked ? '#ff6988' : '#70faff', 43, 51);
    label(ctx, String(Math.floor(car.getSpeed() * 0.24)), 'italic 51px Impact, sans-serif', '#fff', 42, 106, 96);
    label(ctx, 'MPH', 'italic 900 16px Arial', '#d6dae9', 144, 105);
    if (locked) {
        box(ctx, '#08091bd9', 25, 649, 244, 45, 4);
        label(ctx, (RUN_METERS - Math.floor(m)) + ' m TO CREATION', 'italic bold 18px Arial', '#fff', 43, 678, 212);
    }
}

function drawReaction(ctx, m) {
    if (m < 1580 || m > 2150) return;
    ctx.save();
    ctx.textAlign = 'center';
    ctx.fillStyle = '#fff8e8';
    ctx.beginPath();
    ctx.moveTo(1133, 448); ctx.lineTo(1092, 383); ctx.lineTo(1163, 449);
    ctx.fill();
    box(ctx, '#fff8e8', 1063, 433, 199, 99, 18);
    ['Wait. I haven’t', 'even made', 'cars yet.'].forEach((text, i) =>
        label(ctx, text, 'italic 900 20px Arial', '#281340', 1162, 463 + 24*i, 176));
    ctx.restore();
}

function drawLoss(ctx, flight) {
    const wreck = { rock: 'BOULDER', carriage: 'CARRIAGE', star: 'NEWBORN STAR' }[flight.hit];
    box(ctx, '#040420bb', 0, 0, 1280, 720);
    box(ctx, '#060a1deb', 335, 213, 610, 290, 12);
    box(ctx, '#ff2668', 335, 213, 610, 5);
    ctx.textAlign = 'center';
    label(ctx, 'ROCKET WRECKED', 'italic 68px Impact, sans-serif', '#fff', 640, 312, 525);
    label(ctx, wreck + '  /  ' + Math.floor(flight.meters) + ' m SURVIVED', '900 21px Arial', '#ff7894', 640, 360);
    label(ctx, 'ENTER   TRY AGAIN', '900 19px Arial', '#62eaff', 513, 448);
    label(ctx, 'ESC   GARAGE', '900 19px Arial', '#fff', 778, 448);
}

export function driverTag(ctx, x, y, name, tint) {
    ctx.save();
    ctx.textAlign = 'center';
    box(ctx, '#060917de', x - 43, y - 25, 86, 26, 4);
    label(ctx, name, '900 15px Arial', tint, x, y - 6, 78);
    ctx.fillStyle = tint;
    ctx.beginPath();
    ctx.moveTo(x - 8, y + 4);
    ctx.lineTo(x, y + 12);
    ctx.lineTo(x + 8, y + 4);
    ctx.fill();
    ctx.restore();
}

export class TimeRun {
    constructor(game) {
        this.game = game;
        loadTimeArt();
        // Keep the same fallback for the entire run if the sheet is unavailable.
        this.chassis = artwork.chase.naturalWidth ? artwork.chase : null;
    }

    playerX() {
        const car = this.game.car1;
        return screenX(car.x + car.width / 2 - 640, 1);
    }

    draw(ctx) {
        prepareArt();
        const g = this.game, car = g.car1;
        const { meters: m, locked } = car.flight;
        const t = reduce?.matches ? 0 : car.visualTime;
        const index = eraAt(m);
        const era = ERAS[index];
        const carX = car.x + car.width / 2;
        const x = this.playerX();
        const y = CAR_Y;
        const scene = stage => {
            const current = ERAS[stage];
            const end = ERAS[stage + 1]?.at || RUN_METERS;
            const progress = clamp((m - current.at) / (end - current.at), 0, 1);
            drawLandscape(ctx, artwork, current.art, progress, m, t, carX - 640,
                reduce?.matches, terrain[current.art]);
            drawCourse(ctx, m, g.timeCourse, current, artwork, t);
        };
        ctx.save();
        const rival = g.car2;
        let rivalX, rivalY, rivalScale;
        if (index === 0) {
            const distance = g.startY - car.y;
            drawStart(ctx, artwork.okeechobee, distance);
            if (!locked && !reduce?.matches && car.getSpeed() > 250) {
                drawSlipstream(ctx, distance / PIXELS_PER_METER, '#ffd79e', car.getSpeed(), STREET_HORIZON);
            }
            const gap = rival ? car.y - rival.y : -200;
            if (gap > -126) {
                rivalScale = scaleAt(gap);
                rivalX = screenX(rival.x + rival.width / 2 - 640, rivalScale);
                rivalY = groundY(rivalScale) - 36 * CAR_SCALE * rivalScale;
                if (this.chassis) {
                    chaseCar(ctx, this.chassis, rival, rivalX, rivalY, t, false, CAR_SCALE * rivalScale);
                } else {
                    ctx.save();
                    ctx.translate(rivalX - rival.x - rival.width/2, rivalY - rival.y - rival.height/2);
                    rival.draw(ctx, rival.y - 650, rival.y + 260);
                    ctx.restore();
                }
            }
        } else {
            scene(index);
        }

        if (locked && !car.hasExploded) {
            const next = ERAS[index + 1];
            if (next && m >= next.opensAt) {
                const entry = (m - next.opensAt) / (next.at - next.opensAt);
                const nozzleY = y + NOZZLE_Y * CAR_SCALE;
                wormhole(ctx, x, nozzleY, entry, t, () => scene(index + 1));
                if (!reduce?.matches) {
                    drawSurge(ctx, x, nozzleY, entry, next.color, index === 0 ? 1.22 : .8);
                    if (index === 0) ignitionBlast(ctx, x, nozzleY, entry);
                }
            }
            if (!reduce?.matches) drawSlipstream(ctx, m, era.color, car.getSpeed());
        }
        box(ctx, g.vignette, 0, 0, 1280, 720);
        if (this.chassis && !car.hasExploded) {
            chaseCar(ctx, this.chassis, car, x, y, t, era.art === 'genesis', CAR_SCALE);
        } else {
            ctx.save();
            ctx.translate(x - carX, y - car.y - car.height / 2);
            car.draw(ctx, car.y - 650, car.y + 260, era.art !== 'genesis');
            ctx.restore();
        }

        if (!g.raceFinished) {
            if (!locked && rivalScale) {
                driverTag(ctx, rivalX, rivalY - 54 * CAR_SCALE * rivalScale, g.aiDriver.firstName, '#ff809e');
                driverTag(ctx, x, y - 94 * CAR_SCALE - 20, 'YOU', '#6bfaff');
            }
            drawClock(ctx, car, era);
            drawReaction(ctx, m);
            const { elapsed, puffAt, misfireAt } = car.flight;
            const coughing = misfireAt !== null || elapsed - puffAt < .78;
            if ((coughing || elapsed >= NOS_READY) && m < 116) {
                const cue = locked ? 'ROCKET ON   /   STEER ONLY' :
                    coughing ? 'NOS MISFIRE' : 'NOS READY   /   SHIFT';
                box(ctx, '#100b21e5', 446, 121, 388, 50, 6);
                ctx.textAlign = 'center';
                label(ctx, cue, 'italic 26px Impact, sans-serif', locked ? '#ff9fbd' : coughing ? '#ffbe61' : '#beffff', 640, 155);
            }
        } else if (!g.winner && !g.driverSplat) {
            drawLoss(ctx, car.flight);
        }
        ctx.restore();
    }
}
