// All three eras share a vanishing point and front bumper (z = 0).
import { glow } from './lighting.js?v=10';
import { drawWreckage } from './wreckage.js?v=46';
import { clamp } from './utils.js?v=7';
import { HAZARD_HALF_WIDTH, hazardAt, racerAt, visibleHazard, previewHazard, SIGHT_DISTANCE } from './time-course.js?v=46';

const HORIZON = 176;
export const scaleAt = z => 40 / (40 + z);
export const ROAD_SCALE = 2.54;
export const screenX = (offset, scale) => 640 + offset * ROAD_SCALE * scale;
export const screenY = scale => HORIZON + 334 * scale;

function surface(w, h) {
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    return canvas.getContext('2d');
}

function quad(ctx, color, x1,y1, x2,y2, x3,y3, x4,y4) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.lineTo(x3, y3);
    ctx.lineTo(x4, y4);
    ctx.fill();
}

function brazier() {
    const g = surface(96, 214);
    g.scale(2, 2);
    g.translate(24, 105);
    for (let i = 0; i < 5; i++) {
        const w = [18, 13, 12, 14, 17][i], y = -12 * (i + 1);
        g.fillStyle = '#131625';
        g.fillRect(-w, y, w * 2, 12);
        g.fillStyle = ['#575567','#4c495b','#524c5a','#665360','#955a40'][i];
        g.fillRect(-w + 1, y + 1, w * 1.44, 10);
        g.fillStyle = '#c6b9a080';
        g.fillRect(-w + 1, y, w * 2 - 2, 2);
    }
    quad(g, '#200e13', -14,-73, 14,-73, 8,-59, -8,-59);
    g.fillStyle = '#b4561a';
    g.fillRect(-16, -75, 32, 4);
    for (const [r, h, color] of [[13,31,'#ff5409'],[10,22,'#ffae1b'],[6,16,'#fff9b6']]) {
        g.fillStyle = color;
        g.beginPath();
        g.moveTo(-r, -75);
        g.bezierCurveTo(-r*1.3,-86, r*0.4,-86, -r*0.55,-75-h);
        g.quadraticCurveTo(r*1.7,-85, r,-75);
        g.fill();
    }
    return g.canvas;
}

function undergrowth(seed) {
    const g = surface(340, 220);
    g.translate(170, 191);
    g.fillStyle = '#0a1313a0';
    g.beginPath();
    g.ellipse(0,0,130,24,0,0,Math.PI*2);
    g.fill();
    // Dark volcanic rock surrounded by broad cycads, lit from above.
    quad(g,'#3d2724', -64,0, -42,-69, 18,-99, 90,-5);
    quad(g,'#764130', -42,-69, 18,-99, 70,-68, 44,-49);
    quad(g,'#291820', 44,-49, 70,-68, 84,-15, 4,0);
    for (let i = 0; i < 18; i++) {
        g.save();
        g.translate(-16 + i*2, 0);
        const side = i%2 ? -1 : 1;
        g.scale(side, 1);
        g.rotate(0.05 + ((i * 43 + seed * 3) % 16) * 0.1);
        const h = 72 + (i * 41 + seed * 31) % 108;
        const leaf = g.createLinearGradient(0,-h,0,0);
        leaf.addColorStop(0, ['#738b21','#b19232','#638327','#477033'][i%4]);
        leaf.addColorStop(0.45, ['#143d1e','#405923','#152f1d','#1f4723'][i%4]);
        leaf.addColorStop(1, '#06131d');
        g.fillStyle = leaf;
        g.beginPath();
        g.moveTo(0,0);
        g.quadraticCurveTo(-40,-h*0.7, 4,-h);
        g.quadraticCurveTo(31,-h*0.43, 0,0);
        g.fill();
        g.fillStyle = i%3 ? '#90a73785' : '#efb74b99';
        g.beginPath();
        g.moveTo(-2,-12);
        g.quadraticCurveTo(-18,-h*0.78, 4,-h);
        g.quadraticCurveTo(-9,-h*0.75, -2,-12);
        g.fill();
        g.restore();
    }
    return g.canvas;
}

// Bake the two halves of the overhead atlas separately. Mirror the end of
// each tile so the texture scrolls continuously without a seam.
export function makeTerrain(img, jungle) {
    const g = surface(768, 2176);
    g.drawImage(img, jungle ? img.naturalWidth / 2 : 0, 0, img.naturalWidth / 2,
        img.naturalHeight, 0, 0, 768, 1024);
    if (jungle) {
        const edge = g.createLinearGradient(0, 0, 768, 0);
        for (const [p,c] of [[0,'#0000'],[0.15,'#000'],[0.85,'#000'],[1,'#0000']]) edge.addColorStop(p,c);
        g.globalCompositeOperation = 'destination-in';
        g.fillStyle = edge;
        g.fillRect(0,0,768,1024);
        g.globalCompositeOperation = 'source-over';
    }
    g.translate(0,2048);
    g.scale(1,-1);
    g.drawImage(g.canvas,0,0,768,1024,0,0,768,1024);
    g.scale(1,-1);
    g.drawImage(g.canvas,0,0,768,128,0,0,768,128);

    // Invert the perspective once per strip. Only the texture offset changes.
    const strips = [];
    const texels = 1024 / (jungle ? 137 : 92);
    const depth = y => 40 * (334 / (y - HORIZON) - 1);
    for (let y = 226; y < 720; y += 3) {
        const scale = (y + 1.5 - HORIZON) / 334;
        const w = scale * ROAD_SCALE * (jungle ? 624 : 358);
        strips.push({ y, w, v: depth(y) * texels, height: (depth(y) - depth(y+3)) * texels,
            opacity: Math.min(1, (y - 226) / 74) * (jungle ? 0.9 : 0.96) });
    }
    return { sheet: g.canvas, strips, texels, jungle,
        detail: jungle ? [0, 1, 2].map(undergrowth) : brazier() };
}

function bridge(ctx, meters, t, torch) {
    // Extend one whole capstone beyond the bottom of the viewport.
    for (let z = 145 - meters % 9; z > -29; z -= 9) {
        const s = scaleAt(z), f = scaleAt(z + 9.05);
        const y = screenY(s), fy = screenY(f);
        ctx.globalAlpha = Math.min(1, (y - 226) / 62);
        for (const side of [-1, 1]) {
            const x = screenX(171 * side, s), far = screenX(171 * side, f);
            const h = y - 35 * s, fh = fy - 35 * f;
            quad(ctx,'#151423',x,y,far,fy,far,fh,x,h);
            quad(ctx,'#454254',x,h,far,fh,far,fh+13*f,x,h+13*s);
            quad(ctx,'#2e2e41',x,h+15*s,far,fh+15*f,far,fy-2*f,x,y-2*s);
            quad(ctx,'#8992a3',x,h,far,fh,far+side*32*f,fh,x+side*32*s,h);
            quad(ctx,'#2c2936',x,h,x+side*32*s,h,x+side*32*s,h-2*s,x,h-2*s);
            quad(ctx,'#b1bbc9',x,h,far,fh,far+side*3*f,fh,x+side*3*s,h);
        }
    }
    for (let z = 144 - meters % 36; z > -26; z -= 36) {
        const s = scaleAt(z), y = screenY(s);
        for (const side of [-1, 1]) {
            const x = screenX(181 * side, s);
            glow(ctx,x,y-4*s,114*s,76*s,'#ff7c22',0.56);
            ctx.drawImage(torch,x-24*s,y-136*s,48*s,107*s);
            glow(ctx,x,y-114*s,83*s,101*s,'#ff7813',0.83 + 0.12*Math.sin(t*17+z));
        }
    }
}

// Recede from shaded vegetation into the sunlit valley. The shoulders are
// irregular and soft so they blend into the forest below the running T. rex.
export function drawTerrain(ctx, terrain, meters, t) {
    if (!terrain) return;
    const { sheet, strips, texels, jungle, detail } = terrain;
    const v = 4096 - meters * texels % 2048;
    ctx.save();
    for (const row of strips) {
        ctx.globalAlpha = row.opacity;
        ctx.drawImage(sheet, 0, (v - row.v) % 2048, 768, row.height, 640-row.w/2,row.y,row.w,3);
    }
    ctx.globalAlpha = 1;
    if (jungle) {
        for (let i = 0; i < 10; i++) {
            const s = scaleAt(144 - ((meters + i*17.3) % 173));
            const side = i%2 ? 1 : -1;
            const x = screenX(side * (225 + (i*41 % 57)), s);
            const y = screenY(s);
            const size = s * (0.59 + (i * 5 % 9) / 15);
            ctx.globalAlpha = Math.min(1, (y - 240) / 80);
            ctx.drawImage(detail[i%3],x-122*size,y-125*size,244*size,145*size);
        }
    } else {
        bridge(ctx,meters,t,detail);
    }
    ctx.restore();
}

// Use the same perspective and depth order as the hazards. Each cell is a
// distinct pose, with the rear hooves or feet anchored to the ground plane.
function drawRacer(ctx, racer, img, t) {
    if (!img.naturalWidth || racer.lead < -25) return;
    const s = scaleAt(racer.lead);
    const x = screenX(racer.x, s), floor = screenY(s);
    const size = 184 * s;
    const cw = img.naturalWidth / 2, ch = img.naturalHeight / 3;
    const frame = Math.floor(t * 16) % 6;
    ctx.save();
    ctx.imageSmoothingQuality = 'medium';
    ctx.globalAlpha = clamp((racer.lead + 25) / 6, 0, 1);
    ctx.fillStyle = '#100416b0';
    ctx.beginPath();
    ctx.ellipse(x, floor, size*0.3, size*0.071, 0, 0, Math.PI*2);
    ctx.fill();
    for (let i = 0; i < 6; i++) {
        const age = (t*3.1 + i/6) % 1;
        const side = i % 2 ? 1 : -1;
        glow(ctx, x + side * (12 + age*28)*s, floor + (age*42 - 4)*s,
            (18 + age*29)*s, (12 + age*21)*s, '#78c4ef', (1-age)*0.45);
    }
    ctx.drawImage(img, (frame%2)*cw, Math.floor(frame/2)*ch, cw, ch,
        x - size*.5, floor - size*0.966, size, size);
    ctx.restore();
}

// A disk of hot gas condenses around a white core. Cache the fine dust
// filaments so each approaching star only needs a few transforms and glows.
let disk;
function makeDisk() {
    const g = surface(320,320);
    g.translate(160,160);
    g.globalCompositeOperation = 'lighter';
    for (let i=0; i<240; i++) {
        const angle = i*2.4, radius = 43 + i*31%109;
        g.strokeStyle = ['#fd624136','#ffb55650','#fffcdd80','#f63d4c45'][i%4];
        g.lineWidth = 1 + (i%5)*0.68;
        g.beginPath();
        g.arc(0,0,radius,angle,angle+0.23+(i%11)*0.082);
        g.stroke();
    }
    return g.canvas;
}

function newbornStar(ctx, x, y, s, z, t, lane) {
    disk ??= makeDisk();
    const birth = clamp((SIGHT_DISTANCE-z)/200, 0, 1);
    const phase = t*2.3 + lane*1.8;
    ctx.save();
    ctx.translate(x,y);
    ctx.scale(s,s);
    ctx.globalCompositeOperation = 'lighter';
    ctx.rotate(-0.24 + 0.17*Math.sin(phase*0.6));
    glow(ctx,0,0,92,80,'#fe4816',0.86);
    ctx.save();
    ctx.scale(1,0.34);
    ctx.rotate(phase);
    const r = 88 - birth*22;
    ctx.drawImage(disk,-r,-r,2*r,2*r);
    ctx.restore();
    const core = 8 + birth*23 + Math.sin(phase*3)*1.6;
    glow(ctx,0,0,core*1.8,core*1.8,'#ff9612',1);
    glow(ctx,0,0,core*1.25,core*1.25,'#fff2bf',1);
    glow(ctx,0,0,5,core*2.8,'#ffefa0',0.88);
    glow(ctx,0,0,core*2.7,5,'#ffeffe',1);
    ctx.fillStyle = '#fffbe4';
    ctx.beginPath();
    ctx.arc(0,0,core*0.68,0,Math.PI*2);
    ctx.fill();
    ctx.restore();
}

const OBSTACLE_RADIUS = HAZARD_HALF_WIDTH * ROAD_SCALE;

// Native aspect ratio, foot contact and stride rate for each 2 × 3 walk sheet.
// The same frame and world-space proportions are used in both views.
export const DINOSAURS = {
    rex: { art: 'pursuit', aspect: 1, foot: .96, fps: 10, padding: 1.32 },
    triceratops: { art: 'triceratops', aspect: 2, foot: .94, fps: 7, padding: 1.08 },
    sauropod: { art: 'sauropod', aspect: 1, foot: .915, fps: 5, padding: 1.10 }
};

export function dinosaurFrame(obj, t) {
    const sheet = DINOSAURS[obj.species];
    const frame = Math.floor(t * sheet.fps) % 6;
    const width = obj.halfWidth * 2 * sheet.padding;
    return { ...sheet, width, height: width / sheet.aspect, col: frame%2, row: Math.floor(frame/2) };
}

function obstacleView(obj, meters) {
    const { x, gap, travel } = hazardAt(obj, meters);
    const ground = scaleAt(gap);
    // Keep the original distant stars small. Traffic stays planted on the road.
    const star = obj.kind === 'star';
    const s = star ? scaleAt(gap + Math.max(0,gap-72) ** 2 / 125) : ground;
    const y = screenY(ground) + (star ? 107*ground*(1-ground) : 0);
    return { x: screenX(x,ground), y, s, gap, travel, r: obj.halfWidth*ROAD_SCALE*s };
}

function drawObstacle(ctx, obj, pose, art, t) {
    const { x, y, s, r, travel } = pose;
    if (obj.kind === 'star') {
        newbornStar(ctx, x, y-r, r / 63, pose.gap, t, obj.lane);
        return;
    }
    ctx.save();
    ctx.translate(x,y);
    ctx.fillStyle = '#11091ad4';
    ctx.beginPath();
    ctx.ellipse(0,-3*s,r,23*s,0,0,Math.PI*2);
    ctx.fill();
    glow(ctx,0,-12*s,r*1.4,44*s,'#ff1637',.56);
    const img = obj.species ? art[DINOSAURS[obj.species].art] : art.obstacles;
    if (!img.naturalWidth) {
        ctx.fillStyle = '#ff5342';
        ctx.fillRect(-r,-2*r,2*r,2*r);
    } else if (obj.species) {
        const frame = dinosaurFrame(obj,t);
        const cw = img.naturalWidth/2, ch = img.naturalHeight/3;
        const w = frame.width*ROAD_SCALE*s, h = frame.height*ROAD_SCALE*s;
        ctx.scale(obj.crossing || 1,1);
        ctx.drawImage(img,cw*frame.col,ch*frame.row,cw,ch,-w/2,-h*frame.foot,w,h);
    } else {
        const size = 2.2*r;
        if (t) ctx.translate(0, -Math.abs(Math.sin(travel*.77))*4*s);
        if (obj.burning) drawWreckage(ctx,img,size,t);
        else ctx.drawImage(img,img.naturalWidth/2,0,img.naturalWidth/2,img.naturalHeight/2,
            -size/2,-size*.96,size,size);
    }
    ctx.restore();
}

export function dangerBrackets(ctx, x, y, r, distant = false, obj) {
    const crossing = obj?.crossing;
    const height = r * (obj?.species === 'triceratops' ? 1.14 : obj?.species === 'rex' ? 2.54 : 2);
    const width = distant ? 1.6 : Math.max(2.6,5*r/OBSTACLE_RADIUS);
    ctx.beginPath();
    for (const side of [-1,1]) {
        for (const end of [-1,1]) {
            const top = end < 0 ? y-height : y;
            ctx.moveTo(x+side*.73*r, top);
            ctx.lineTo(x+side*r, top);
            ctx.lineTo(x+side*r, top-end*.27*r);
        }
    }
    ctx.lineWidth = width + 2;
    ctx.strokeStyle = '#14051cdd';
    ctx.stroke();
    ctx.lineWidth = width;
    ctx.strokeStyle = distant ? '#ffdf85' : '#ff4845';
    ctx.stroke();
    if (crossing) {
        const cy = y - height - 12;
        ctx.beginPath();
        for (const dx of [-6,6]) {
            ctx.moveTo(x+dx-crossing*4,cy-6);
            ctx.lineTo(x+dx+crossing*3,cy);
            ctx.lineTo(x+dx-crossing*4,cy+6);
        }
        ctx.strokeStyle='#250e16';
        ctx.lineWidth=6;
        ctx.stroke();
        ctx.strokeStyle='#ffe875';
        ctx.lineWidth=3;
        ctx.stroke();
    } else if (distant) {
        // Keep the lane cue above the silhouette if a center-lane obstacle
        // briefly blocks the view of the next object.
        const tip = y - height - 7;
        ctx.beginPath();
        ctx.moveTo(x-8,tip-8);
        ctx.lineTo(x+8,tip-8);
        ctx.lineTo(x,tip);
        ctx.closePath();
        ctx.strokeStyle='#2d1124';
        ctx.stroke();
        ctx.fillStyle='#ffdf85';
        ctx.fill();
    }
}

export function drawCourse(ctx, meters, course, era, art, t) {
    ctx.save();
    ctx.imageSmoothingQuality = 'medium';
    const racer = racerAt(course, era, meters);
    if (racer && meters < era.at) racer.lead += era.at - meters;
    const obj = visibleHazard(course, era, meters);
    const preview = previewHazard(course, obj, meters);
    if (preview) {
        const pose = obstacleView(preview,meters);
        ctx.globalAlpha = clamp((SIGHT_DISTANCE - (preview.meters-meters)) / 18, 0, 1);
        drawObstacle(ctx, preview, pose, art, t);
        dangerBrackets(ctx,pose.x,pose.y,pose.r,true,preview);
        ctx.globalAlpha = 1;
    }
    const pose = obj && obstacleView(obj,meters);
    const z = pose?.gap ?? Infinity;
    if (racer && racer.lead > z) drawRacer(ctx, racer, art[racer.name], t);
    if (obj) {
        ctx.globalAlpha = clamp(1 + z / 9, 0, 1);
        drawObstacle(ctx, obj, pose, art, t);
        ctx.globalAlpha = 1;
    }
    if (racer && racer.lead <= z) drawRacer(ctx, racer, art[racer.name], t);
    if (obj && (z >= 0 || obj.pace)) dangerBrackets(ctx,pose.x,pose.y,pose.r,false,obj);
    ctx.restore();
}

export function drawSlipstream(ctx, m, color, speed, horizon = HORIZON) {
    const amount = clamp((speed - 650) / 3300, 0, 1.18);
    const count = 58 + Math.floor(Math.min(1, amount) * 110);
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (let n = 0; n < count; n++) {
        const z = 93 - (m * 2 + n * 21.73) % 111;
        const s = scaleAt(z);
        const far = scaleAt(z + 7 + (19 + n % 37) * amount);
        const side = n % 2 === 0 ? 1 : -1;
        const offset = (211 + n * 183 % 425) * side;
        const lift = (n * 491 % 935) - 440;
        if (Math.abs(offset) * ROAD_SCALE * far > 644 || lift * far < -horizon || lift * far > 720 - horizon) continue;
        ctx.globalAlpha = (0.10 + n % 7 * 0.054) * (0.53 + 0.69 * amount);
        ctx.lineWidth = 0.6 + s * 1.9;
        ctx.strokeStyle = n % 3 ? color : '#fff';
        ctx.beginPath();
        ctx.moveTo(screenX(offset, s), horizon + lift * s);
        ctx.lineTo(screenX(offset, far), horizon + lift * far);
        ctx.stroke();
    }
    ctx.restore();
}
