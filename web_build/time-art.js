// Level 2: layered scenery and effects. Prefetch the cover, then load the course on selection.
import { glow } from './lighting.js?v=10';
import { clamp, CAR_TYPES } from './utils.js?v=7';
import { PIXELS_PER_METER, ERAS, PORTALS, RUN_METERS, eraAt, yearsAgo } from './time-course.js?v=18';
import { makeTerrain, drawCourse, scaleAt, screenX, drawSlipstream } from './warp-road.js?v=18';
import { drawLandscape } from './era-motion.js?v=18';

const TAU = Math.PI * 2;
const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)');
const artwork = { ignition: new Image(), chase: new Image() };
export const chaseImage = artwork.chase;
// Start decoding the car before the garage opens, including on a direct launch.
artwork.chase.src = new URL('./time/chase.webp', import.meta.url);
artwork.ignition.fetchPriority = 'low';
artwork.ignition.src = new URL('./time/ignition.webp', import.meta.url);
const terrain = {};
let vortex;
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
    for (const art of ['okeechobee', 'obstacles', 'terrain', 'kingdom', 'gallop', 'valley', 'pursuit', 'genesis']) {
        if (artwork[art]) continue;
        const img = new Image();
        img.decoding = 'async';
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
        'a rocket for $305. Turns out it’s alien tech.',
        'When the NOS cuts out, the rocket',
        'locks on and tears a hole in time.'
    ];
    lines.forEach((text, i) => label(ctx, text, 'bold 19px Arial', '#f8f2ff', 62, 288 + i * 28));
    line(ctx, '#cfa7ff66', 1, 62, 401, 393, 401);
    label(ctx, 'SHIFT    TAP TO FIRE THE NOS', '900 16px Arial', '#f3ebff', 62, 436);
    label(ctx, '←  →    Steer through the gaps.', 'bold 18px Arial', '#fff', 62, 475);
    label(ctx, 'No brakes. One hit and you’re toast.', 'bold 17px Arial', '#64f4ff', 62, 506);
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

function drawStart(ctx, street, meters) {
    if (street.naturalWidth) {
        const width = 1360 + (reduce?.matches ? 0 : Math.min(340, meters * 3.1));
        const height = width * 9/16;
        ctx.drawImage(street, 640 - width*0.475, STREET_HORIZON - height*0.458, width, height);
    } else {
        box(ctx, '#15152c', 0, 0, 1280, 720);
        box(ctx, '#312436', 0, STREET_HORIZON, 1280, 720 - STREET_HORIZON);
    }
    for (const side of [-1, 1]) {
        roadStripe(ctx, side*2.6, 1.9, 1.5, 0, '#ffc86899');
        roadStripe(ctx, side*195, 2.6, 1.5, 0, '#ffeedf99');
        for (let z=224 - meters%14; z > -21; z-=14) {
            const s = scaleAt(z);
            roadStripe(ctx, side*114, 3.1, s, scaleAt(z+6), '#ffefe0d9');
            const x = screenX(side*191,s), y = groundY(s);
            box(ctx, '#fff4c2', x-3*s, y, 6*s, 2.7*s);
            if (s>0.25) glow(ctx,x,y,9*s,17*s,'#ff9933',0.66);
        }
    }
    const start = 14 - meters;
    if (start > -19) {
        for (let row=0; row<2; row++) {
            const z = start + row * 1.9;
            for (let col=-14; col<14; col++) {
                roadStripe(ctx, (col+0.5)*14, 14.1, scaleAt(z), scaleAt(z+1.9),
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
    const radius = 12 + 1150 * entry ** 1.85;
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

function drawPlumes(ctx, car, t) {
    const tail = car.velocity.x * -0.23;
    ctx.save();
    ctx.translate(0, 31);
    ctx.globalCompositeOperation = 'lighter';
    // Layer tapered plumes with a short bright core and a diffuse wake.
    for (const side of [-1, 1]) {
        const ox = side * 36;
        for (const [radius, tint] of [[20,'#602bff'], [12,'#228dff'], [5,'#d4ffff']]) {
            const length = 46 + radius * 5 + Math.sin(t*41 + side)*6;
            const color = ctx.createLinearGradient(0,0,0,length);
            color.addColorStop(0, tint);
            color.addColorStop(0.35, tint+'a8');
            color.addColorStop(1, tint+'00');
            const tip = tail * length/152 + ox*0.65;
            ctx.fillStyle = color;
            ctx.beginPath();
            ctx.moveTo(ox - radius*0.55, 0);
            ctx.quadraticCurveTo(ox - radius*1.6, 40, tip - radius, length);
            ctx.lineTo(tip + radius, length);
            ctx.quadraticCurveTo(ox + radius*1.6, 40, ox + radius*0.55, 0);
            ctx.fill();
        }
    }
    for (let i = 0; i < 16; i++) {
        const age = (t * 3.2 + i / 16) % 1;
        const sx = (i%2 ? 36 : -36) + (i*37%61-30)*age + tail*age*age;
        ctx.fillStyle = i%3 ? '#a6c7ffbf' : '#ff9dfac6';
        ctx.fillRect(sx, age*142, 1.5, 2+9*age);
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
    if (car.isBoosting) drawPlumes(ctx, car, t);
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
        const intensity = car.isBoosting ? 0.85 + pulse : 0.34;
        glow(ctx,0,-15,53,4,'#56c8ff',intensity);
        glow(ctx,0,-15,38,34,'#125dff',intensity);
        glow(ctx,0,-15,14,15,'#83ffff',intensity);
    }
    for (const side of [-1, 1]) {
        glow(ctx,side*33,5,26,10,'#ff2618',0.75);
        if (car.isBoosting) glow(ctx,side*36,32,15,14,'#7dfaff',0.8+pulse);
    }
    ctx.restore();
}

function drawClock(ctx, car, era) {
    const m = car.flight.meters;
    const tint = era.color;
    // Keep the centerline open below the horizon. Progress reads right to left.
    ctx.textAlign = 'center';
    ctx.beginPath();
    ctx.moveTo(407, 0); ctx.lineTo(873, 0);
    ctx.lineTo(835, 96); ctx.lineTo(445, 96);
    ctx.fillStyle = '#08091bf2';
    ctx.fill();
    ctx.letterSpacing = '2px';
    const jumping = car.flight.locked && PORTALS.some(gate => m >= gate.opensAt && m < gate.at);
    label(ctx, jumping ? 'REWINDING TIME' : era.name, '900 15px Arial', tint, 640, 27);
    ctx.letterSpacing = '0px';
    label(ctx, clockText(m), 'italic 34px Impact, sans-serif', '#fff', 640, 66, 348);
    box(ctx, '#403c56', 459, 82, 362, 4);
    const x = 821 - 362 * clamp(m / RUN_METERS, 0, 1);
    box(ctx, tint, x, 82, 821 - x, 4);
    for (const gate of PORTALS) box(ctx, '#fff', 821 - 362 * gate.at / RUN_METERS, 79, 2, 10);
    for (const i of [0, 8]) line(ctx, tint, 3, x + i, 77, x + i - 6, 84, x + i, 91);
    ctx.textAlign = 'left';

    box(ctx, '#08091be8', 25, 26, 189, 101, 5);
    box(ctx, '#ff396a', 25, 26, 4, 101);
    const locked = car.flight.locked;
    label(ctx, locked ? 'THROTTLE STUCK' : 'ALIEN NOS', '900 15px Arial', locked ? '#ff6988' : '#70faff', 43, 51);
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
    ctx.moveTo(1034, 466); ctx.lineTo(1100, 381); ctx.lineTo(1071, 471);
    ctx.fill();
    box(ctx, '#fff8e8', 888, 447, 350, 82, 20);
    label(ctx, 'Wait. I haven’t even', 'italic 900 22px Arial', '#281340', 1063, 481);
    label(ctx, 'made cars yet.', 'italic 900 22px Arial', '#281340', 1063, 509);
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
        const y = 552;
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
            drawStart(ctx, artwork.okeechobee, (g.startY - car.y) / PIXELS_PER_METER);
            const gap = rival ? (car.y - rival.y) / PIXELS_PER_METER : -40;
            if (gap > -19) {
                rivalScale = scaleAt(gap);
                rivalX = screenX(rival.x + rival.width / 2 - 640, rivalScale);
                rivalY = groundY(rivalScale) - 36 * rivalScale;
                if (this.chassis) {
                    chaseCar(ctx, this.chassis, rival, rivalX, rivalY, t, false, rivalScale);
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
                wormhole(ctx, x, y, entry, t, () => scene(index + 1));
            }
            if (!reduce?.matches) drawSlipstream(ctx, m, era.color, car.getSpeed());
        }
        box(ctx, g.vignette, 0, 0, 1280, 720);
        if (this.chassis && !car.hasExploded) {
            chaseCar(ctx, this.chassis, car, x, y, t, era.art === 'genesis');
        } else {
            ctx.save();
            ctx.translate(x - carX, y - car.y - car.height / 2);
            car.draw(ctx, car.y - 650, car.y + 260, era.art !== 'genesis');
            ctx.restore();
        }

        if (!g.raceFinished) {
            if (!locked && rivalScale) {
                driverTag(ctx, rivalX, rivalY - 65 * rivalScale, g.aiDriver.firstName, '#ff809e');
                driverTag(ctx, x, y - 65, 'YOU', '#6bfaff');
            }
            drawClock(ctx, car, era);
            drawReaction(ctx, m);
            if (g.raceStarted && (!locked || m < 116)) {
                const cue = locked ? 'NOS FAILURE   /   STEER ONLY' :
                    car.isBoosting ? 'RELEASE SHIFT' : 'TAP SHIFT TO FIRE NOS';
                box(ctx, '#100b21e5', 446, 121, 388, 50, 6);
                ctx.textAlign = 'center';
                label(ctx, cue, 'italic 26px Impact, sans-serif', locked ? '#ff9fbd' : '#beffff', 640, 155);
            }
        } else if (!g.winner && !g.driverSplat) {
            drawLoss(ctx, car.flight);
        }
        ctx.restore();
    }
}
