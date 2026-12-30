// W 49th St. All moving objects use the actual traffic and racer positions.
import { clamp } from './utils.js?v=7';
import { engineHeat, HEAT_CRITICAL } from './heat.js';
import { drawSurge } from './surge.js?v=42';
import { glow, reflect, headlights } from './lighting.js?v=10';
import { shopsForBlock, marquee } from './roadside.js?v=21';
import { chaseImage, chaseCar, driverTag } from './time-art.js?v=46';
import { PIXELS_PER_METER } from './time-course.js?v=46';
import { StreetCamera, scaleAt, floorAt, HORIZON, REAR } from './street-camera.js?v=25';
import { loadShops, drawBlock, pavement, drawPavement } from './street-surfaces.js?v=44';

const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const cyan = '#64f6ff', pink = '#ff567d';
const far = 1230, near = -110;
const MALL_DEPTH = 61.5 * PIXELS_PER_METER;
const cells = [
    [52,0,325,418], [443,0,382,418], [832,92,422,289],
    [27,476,367,316], [443,429,375,380], [862,426,376,391],
    [0,953,409,177], [410,956,430,174], [841,955,413,175]
];

function box(c, color, x, y, w, h) {
    c.fillStyle = color;
    c.fillRect(x, y, w, h);
}

function text(c, value, x, y, font, color = '#fff', max = 800) {
    c.fillStyle = color;
    c.font = font;
    c.fillText(value, x, y, max);
}

function surface(w, h) {
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    return canvas.getContext('2d');
}

function stripe(c, cam, left, right, start, end, color) {
    if (end < near || start > far) return;
    const a = scaleAt(Math.max(near,start)), b = scaleAt(end);
    const ya = floorAt(a), yb = floorAt(b);
    c.fillStyle = color;
    c.beginPath();
    c.moveTo(cam.x(left,a),ya);
    c.lineTo(cam.x(right,a),ya);
    c.lineTo(cam.x(right,b),yb);
    c.lineTo(cam.x(left,b),yb);
    c.fill();
}

function road(c, cam, tile, dist, g) {
    drawPavement(c,tile,dist,cam.width,cam.shift);
    for (const dir of [-1,1]) {
        const mark = (x,w,z,end,color) => stripe(c,cam,x*dir-w/2,x*dir+w/2,z,end,color);
        // Slab joints and curb lights pass the camera even under normal gas.
        mark(196,32,near,far,'#584d62b9');
        mark(210,4,near,far,'#100a1ebb');
        for (let z=960-dist%48; z>near; z-=48) {
            mark(196,32,z,z+1.2,'#0c0c2094');
            mark(196,32,z+1.2,z+2.1,'#ffeede45');
        }
        mark(2.5,1.45,near,far,'#ffce6587');
        mark(168,2.15,near,far,'#ffefe9ae');
        mark(177,4,near,far,'#090a1de0');
        mark(179,1.8,near,far,'#b8bdd9bd');
        for (let z=1152-dist%96; z>near-65; z-=96) {
            mark(85,2.6,z,z+38,'#fff9e5de');
            mark(85,3.4,z+41,z+44,'#ffedb9');
            for (let i=0; i<2; i++) {
                const d = z+48*i;
                mark(175,4,d,d+21,'#e3c7b1ac');
                mark(170,3,d,d+3,'#fff0cf');
                if (d<420 && d>near) {
                    const s = scaleAt(d);
                    glow(c,cam.x(170*dir,s),floorAt(s),10*s,(18+42*cam.boost)*s,'#ff9c53',.67);
                }
            }
        }
    }
    const rear = g.car1.y + g.car1.height;
    for (const st of g.sideStreets) {
        const z = rear - st.y - st.h;
        if (z>far || z+st.h<near) continue;
        stripe(c,cam,-390,390,z,z+st.h,'#171c31bb');
        for (const end of [z-17,z+st.h+4]) {
            stripe(c,cam,-170,170,end-6,end-4,'#ffebcdde');
            for (let i=0; i<20; i++) stripe(c,cam,-170+17*i,-160+17*i,end,end+12,'#fff6e6a8');
        }
    }
    for (const z of [rear-g.startY+12,rear-g.finishLineY]) {
        if (z>far || z<near-32) continue;
        for (let row=0; row<2; row++) {
            for (let i=-12; i<12; i++) {
                stripe(c,cam,i*14,i*14+14.1,z+row*15,z+(row+1)*15+.1,
                    (i+row)%2 ? '#fff9eaef' : '#050514ed');
            }
        }
    }
}

function lampSprite() {
    const c = surface(248, 486);
    const pole = c.createLinearGradient(172,0,183,0);
    pole.addColorStop(0,'#e5b58b');
    pole.addColorStop(.25,'#7e7780');
    pole.addColorStop(.62,'#161930');
    pole.addColorStop(1,'#747986');
    box(c,pole,172,108,11,378);
    box(c,'#192139',166,434,23,52);
    box(c,'#b4acb1',168,436,3,50);
    c.strokeStyle='#9694a5';
    c.lineWidth=6;
    c.beginPath();
    c.moveTo(177,126);
    c.quadraticCurveTo(169,61,78,78);
    c.stroke();
    box(c,'#312f41',47,74,59,11);
    box(c,'#fffbdf',50,83,52,6);
    glow(c,77,85,79,88,'#ff9340',.86);
    glow(c,77,85,45,17,'#fff397',1);
    return c.canvas;
}

function shopSprite(shop) {
    const c = surface(280,298);
    for (const x of [97,179]) {
        box(c,'#151625',x,100,8,198);
        box(c,'#a79aa6',x+1,100,2,198);
    }
    c.translate(140,94);
    c.scale(1.32,1.32);
    marquee(c,shop,0,0);
    return c.canvas;
}

function routeSign(c,name,width) {
    box(c,'#041621',-width/2-3,-3,width+6,53);
    box(c,'#c0e9de',-width/2,0,width,46);
    box(c,'#075343',-width/2+2,2,width-4,42);
    c.textAlign='center';
    text(c,name,0,32,'bold 25px Arial','#fff',width-17);
}

function crossing(c, label) {
    for (const x of [-399,399]) {
        box(c,'#141528',x-5,-410,10,410);
        box(c,'#b2a0a7',x-3,-406,2,403);
    }
    box(c,'#171b2c',-404,-390,808,7);
    box(c,'#716581',-405,-390,810,2);
    c.save();
    c.translate(0,-381);
    routeSign(c,label,198);
    c.restore();
    for (const x of [-271,-165,165,271]) {
        box(c,'#252139',x-3,-386,6,24);
        box(c,'#d1882b',x-18,-370,36,84);
        box(c,'#121020',x-16,-368,32,80);
        for (const y of [-354,-328,-302]) {
            c.fillStyle = y===-354 ? '#ff6557' : '#2d2833';
            c.beginPath();
            c.arc(x,y,10,0,Math.PI*2);
            c.fill();
        }
        glow(c,x,-354,51,51,'#ff142c',.9);
        glow(c,x,-354,15,15,'#ffbf89',.65);
    }
}

function sprite(c, atlas, index, x, y, width, height) {
    if (!atlas.naturalWidth) return;
    const [a,b,w,h] = cells[index];
    c.drawImage(atlas,a,b,w,h,x-width/2,y-height,width,height);
}

function sideCar(c, atlas, car, x, y, scale) {
    const w = car.isSemi ? 231 : 151, h = car.isSemi ? 98 : 61;
    c.save();
    c.translate(x,y);
    c.scale(car.dir*scale,scale);
    shadow(c,0,-2,w*.54,9);
    if (atlas.naturalWidth) {
        const model = car.bodyType === 'sedan' ? 6 : car.bodyType === 'pickup' ? 7 : 8;
        sprite(c,atlas,car.isSemi ? 2 : model,0,0,w,h);
    } else {
        box(c,car.color,-w/2,-h,w,h);
    }
    glow(c,w*.46,-h*.39,55,22,'#ffd78c',.97);
    glow(c,-w*.45,-h*.45,29,29,'#ff3142',.91);
    c.restore();
}

function shadow(c,x,y,rx,ry) {
    c.fillStyle='#0306199c';
    c.beginPath();
    c.ellipse(x,y,rx,ry,0,0,2*Math.PI);
    c.fill();
}

function traffic(c, atlas, car, pos) {
    const {x,y,s} = pos;
    c.save();
    c.translate(x,y);
    c.scale(s,s);
    const index = car.bodyType === 'sedan' ? 3 : car.bodyType === 'minivan' ? 5 : 4;
    const h = [74,91,101][index-3];
    const strength = car.isBraking ? 1 : .65;
    shadow(c,0,-2,49,9);
    if (atlas.naturalWidth) sprite(c,atlas,index,0,0,95,h);
    else box(c,car.color,-46,-h,92,h);
    for (const side of [-1,1]) {
        const lamp = side*35;
        glow(c,lamp,-h*.50,28,14,'#ff1630',strength);
        reflect(c,lamp,0,38,94,'red',strength);
    }
    if (car.isBraking) glow(c,0,-h*.77,35,8,'#ff181c',1);
    c.restore();
}

// Keep the deck above the sightline at all distances. Reflected brake lights
// must still read through the change in exposure underneath the bridge.
function bridge(c, cam, g, atlas, z) {
    const s = scaleAt(Math.max(-110,z));
    const deck = q => HORIZON - 162*q;
    const bottom = deck(s);
    const top = bottom - 76*s;
    const center = cam.x(0,s);
    c.save();
    c.globalAlpha = clamp((far-z)/340,0,1);
    for (const d of [-1,1]) {
        const x = cam.x(d*223,s);
        const w = 60*s;
        box(c,'#36364b',x-w/2,bottom,w,floorAt(s)-bottom);
        box(c,'#938997',x-w/2,bottom,w*.16,floorAt(s)-bottom);
        box(c,'#181729',x+w*.22,bottom,w*.28,floorAt(s)-bottom);
    }
    for (const car of g.overpassCars) {
        if (car.yOffset<160) continue;
        sideCar(c,atlas,car,center+(car.x-640)*s*2,top+11*s,s);
    }
    box(c,'#38334b',0,top,1280,76*s);
    box(c,'#ab9c9b',0,top,1280,7*s);
    box(c,'#121223',0,top+24*s,1280,34*s);
    box(c,'#ffad62',0,top+56*s,1280,3*s);
    c.translate(center,top-6*s);
    c.scale(s,s);
    routeSign(c,'SR 826   /   PALMETTO EXPY',415);
    c.restore();
}

function overhead(c, cam, g, atlas) {
    const back = g.car1.y + g.car1.height;
    const entry = back - g.overpassY - g.overpassHeight;
    const exit = entry+g.overpassHeight;
    if (entry>far || exit<near) return;
    const surface = z => HORIZON - 162*scaleAt(Math.max(near,z));
    const y = surface(exit);
    box(c,'#090c1b',0,surface(entry),1280,y-surface(entry));
    for (let z=exit; z>Math.max(near,entry); z-=52) {
        const s = scaleAt(z);
        box(c,'#292439',0,surface(z)-12*s,1280,13*s);
        for (const d of [-1,1]) {
            const x = cam.x(128*d,s);
            box(c,'#fff1c1',x-38*s,surface(z),76*s,4*s);
            glow(c,x,surface(z),105*s,47*s,'#ff9a31',.61);
        }
    }
    if (entry>=near) bridge(c,cam,g,atlas,entry);
    const light = clamp((135-entry)/170,0,1)*clamp((exit-near)/149,0,1);
    if (light) {
        c.save();
        c.globalAlpha = light*.53;
        box(c,'#08051b',0,0,1280,720);
        c.restore();
    }
}

function finish(c) {
    for (const x of [-400,400]) box(c,'#c0b0a2',x,-465,11,465);
    box(c,'#100d26',-403,-460,816,97);
    for (let row=0; row<2; row++) {
        for (let i=0;i<34;i++) {
            if (i>10 && i<23) continue;
            box(c,(i+row)%2 ? '#fffaf1' : '#08081a',-403+i*24,-434+row*24,24,24);
        }
    }
    box(c,'#ff265d',-403,-462,816,6);
    c.textAlign='center';
    text(c,'FINISH',0,-387,'italic 66px Impact, sans-serif');
}

function streaks(c,cam,dist) {
    if (reduced.matches || cam.speed<.08) return;
    c.save();
    c.globalCompositeOperation='lighter';
    const b=cam.boost, count=54+Math.floor(78*b);
    for (let i=0;i<count;i++) {
        const z=487-(dist+i*83.31)%603;
        const s=scaleAt(z), f=scaleAt(z+cam.speed*(25+i%35)+b*(77+i%121));
        const side=(i%2?1:-1);
        const dx=side*(221+i*157%401), dy=(i*179%877)-403;
        const x=cam.x(dx,s), y=HORIZON+dy*s;
        const x2=cam.x(dx,f), y2=HORIZON+dy*f;
        if (Math.abs(x2-640)>645 || y2<0 || y2>720) continue;
        c.globalAlpha=(.115+b*.32)*cam.speed*clamp((487-z)/160,0,1);
        c.strokeStyle = i%3 ? (b>.32 ? '#7cf4ff' : '#ffd393') : '#fff';
        c.lineWidth=(1+i%3)*s;
        c.beginPath();
        c.moveTo(x,y);
        c.lineTo(x2,y2);
        c.stroke();
    }
    if (b>.02) {
        c.globalAlpha=b;
        for (const side of [-1,1]) {
            glow(c,640+side*669,443,239,540,'#167dff',.39);
            glow(c,640+side*627,644,190,260,'#442aff',.25);
        }
    }
    c.restore();
}

// Hot metal lights the air at both shoulders. Sparks peel outwards and
// stream behind the car, leaving the road ahead clear.
export function drawHotFender(c,x,y,side,s,heat,t,still) {
    const critical = clamp(heat*2-.8,0,1);
    const pulse = still ? 1 : .92 + .08*Math.sin(t*11);
    glow(c,x,y+11*s,85*s,143*s,'#ff0e03',heat*.64*pulse);
    glow(c,x+side*6*s,y+23*s,32*s,101*s,'#ff6109',critical*.39*pulse);
    if (!critical || still || s<.25) return;
    c.save();
    c.translate(x,y);
    c.scale(side*s,s);
    c.globalCompositeOperation='lighter';
    c.lineCap='round';
    const alpha=c.globalAlpha;
    for (let i=0;i<16;i++) {
        const seed=i*29+side*7;
        const a=(t*(1.6+.21*(i%5))+i*.618+side*.18+1)%1;
        const dx=54+38*Math.sin(seed), dy=95+70*Math.cos(seed);
        const px=dx*a+8, py=dy*a-37*Math.sin(a*Math.PI)+(i%4-1.5)*21;
        c.globalAlpha=alpha*critical*(1-a*a);
        c.strokeStyle=i%3 ? '#ff6514' : '#ffdb78';
        c.lineWidth=1.2+i%3*.47;
        c.beginPath();
        c.moveTo(px,py);
        c.lineTo(px+dx*.065,py+(dy-116*Math.cos(a*Math.PI))*.065);
        c.stroke();
    }
    c.restore();
}

// Bake one incandescent copy per paint colour for the Canvas fallback.
// Map the sprite's highlights to gold and keep its dark details intact.
const hotBodies = new Map();
function hotBody(color) {
    if (!hotBodies.has(color)) {
        const c = surface(312,156);
        c.scale(2,2);
        chaseCar(c,chaseImage,{color},78,39,0,true);
        const pixels=c.getImageData(0,0,312,156), rgba=pixels.data;
        for (let i=0;i<rgba.length;i+=4) {
            const value=Math.max(rgba[i],rgba[i+1],rgba[i+2])/255;
            rgba[i]=255*clamp((value-.06)*2.9,0,1);
            rgba[i+1]=164*value*value;
            rgba[i+2]=34*value**3;
        }
        c.putImageData(pixels,0,0);
        hotBodies.set(color,c.canvas);
    }
    return hotBodies.get(color);
}

function drawRacer(c, car, pos, t, blocked) {
    const {x,y,s}=pos;
    const heat = engineHeat(car);
    const shake = reduced.matches ? 0 : clamp((car.temperature-55)/45,0,1)*(car.isBoosting?4:2);
    const x0 = x + Math.sin(t*112)*shake*s;
    const y0 = y - 36*s + Math.cos(t*88)*shake*s*.55;
    if (!chaseImage.naturalWidth) {
        box(c,heat>=.5?'#ff2908':car.color,x-47*s,y-64*s,94*s,64*s);
    } else {
        chaseCar(c,chaseImage,car,x0,y0,t,false,s);
        if (heat>0) {
            c.save();
            c.globalAlpha*=Math.min(1,heat*1.8);
            c.drawImage(hotBody(car.color),x0-78*s,y0-39*s,156*s,78*s);
            c.restore();
        }
    }
    if (heat>0) {
        glow(c,x0,y0+34*s,113*s,36*s,'#ff1a04',heat*.88);
        for (const d of [-1,1]) drawHotFender(c,x0+d*44*s,y0-9*s,d,.78*s,heat,t,reduced.matches);
    }
    if (blocked) {
        c.textAlign='center';
        text(c,'BLOCKED',x,y+30,'italic bold 17px Arial','#ffd462');
    }
}

function panel(c,car,name,x,color) {
    box(c,'#07091be8',x,25,204,117);
    box(c,color,x,25,4,117);
    c.textAlign='left';
    text(c,name,x+18,51,'900 15px Arial',color);
    if (car.isBoosting && !car.hasExploded && !car.blocked) {
        box(c,'#723fe6',x+144,35,44,22);
        text(c,'NOS',x+150,51,'italic 900 14px Arial');
    }
    if (car.hasExploded) {
        text(c,'OUT',x+18,108,'italic 46px Impact, sans-serif',pink);
        return;
    }
    text(c,Math.floor(car.getSpeed()*.24),x+18,105,'italic 51px Impact, sans-serif');
    text(c,'MPH',x+122,104,'italic 900 16px Arial','#d6dae9');
    text(c,'TEMP',x+18,128,'bold 12px Arial','#e1ddf9');
    box(c,'#494766',x+62,119,122,9);
    box(c,car.temperature>=HEAT_CRITICAL ? '#ff3446' : '#ffb653',x+62,119,122*car.temperature/100,9);
}

export function drawStreetHUD(c,g) {
    const me = g.car1, rival = g.car2;
    const meters = Math.max(0, Math.ceil((me.y-g.finishLineY)/PIXELS_PER_METER));
    const gap = Math.round((rival.y-me.y)/PIXELS_PER_METER);
    const status = rival.hasExploded ? 'RIVAL OUT' : gap === 0 ? 'W 49TH ST' :
        Math.abs(gap)+' m '+(gap>0 ? 'AHEAD' : 'BEHIND');
    panel(c,me,'YOU   /   '+g.playerDriver.firstName,25,cyan);
    panel(c,rival,'RIVAL   /   '+g.aiDriver.firstName,1051,pink);
    c.fillStyle='#08091bf2';
    c.beginPath();
    c.moveTo(407,0); c.lineTo(873,0); c.lineTo(835,96); c.lineTo(445,96); c.fill();
    c.textAlign='center';
    text(c,status,640,27,'900 16px Arial',gap<0 && !rival.hasExploded ? pink : cyan);
    text(c,meters+' m TO GO',640,65,'italic 34px Impact, sans-serif');
    const progress = car => clamp((g.startY-car.y)/(g.startY-g.finishLineY),0,1)*362;
    box(c,'#403c56',459,80,362,4);
    box(c,cyan,459,80,progress(me),4);
    if (!rival.hasExploded) box(c,pink,456+progress(rival),75,6,14);
    if (!g.raceStarted || me.y>g.startY-240) {
        box(c,'#08091be0',25,638,392,56);
        c.textAlign='left';
        text(c,'↑ GAS     ↓ BRAKE     ← → STEER     SHIFT  NOS',42,672,'bold 15px Arial','#edecff',355);
    }
}

export class StreetRun {
    constructor(game) {
        this.game = game;
        loadShops();
        this.cam = new StreetCamera();
        this.sky = new Image();
        this.atlas = new Image();
        this.sky.onload = () => { this.tile = pavement(this.sky); };
        this.sky.src = new URL('./street/w49.webp', import.meta.url);
        this.mall = new Image();
        this.mall.src = new URL('./street/westland.webp', import.meta.url);
        this.atlas.src = new URL('./street/traffic.webp', import.meta.url);
        this.lamp = lampSprite();
        this.signs = new Map();
        this.visible = [];
    }

    reset() { this.cam.reset(); }

    update(dt) {
        this.cam.update(this.game.car1,dt,reduced.matches);
    }

    position(car) {
        const me = this.game.car1;
        const z = me.y+me.height-car.y-car.height;
        return this.cam.project(car.x+car.width/2-640,Math.max(near,z));
    }

    buildScenery() {
        const g = this.game;
        this.objects = [];
        const mallStart = g.sideStreets.find(st => st.name === 'W 16TH AVE')?.y;
        this.openings = [...g.sideStreets, {y:g.overpassY,h:g.overpassHeight}]
            .sort((a,b)=>b.y-a.y);
        const add = (kind, y, offset=0, item=null) => this.objects.push({kind,y,offset,item});
        const clear = y => !g.sideStreets.some(st=>y>st.y-26 && y<st.y+st.h+26) &&
            (y<g.overpassY-10 || y>g.overpassY+g.overpassHeight+10);
        for (const side of [-1,1]) {
            for (let i=0; i<=80; i++) {
                const y = g.startY - 128 - 165*i + side*15;
                if (!clear(y)) continue;
                if (side < 0 && y < mallStart && y > mallStart - MALL_DEPTH) continue;
                if (i%2===0) add('lamp',y,side*194);
                if ((i+side)%3===0 && clear(y-88)) add('palm',y-88,side*202,i%2);
            }
            const streets = [null,...g.sideStreets];
            streets.forEach((st,i) => {
                const start = st ? st.y : g.startY;
                if (side < 0 && st?.name === 'W 16TH AVE') {
                    add('mall', start - MALL_DEPTH, -334);
                    return;
                }
                const shops = shopsForBlock(side<0?'left':'right',i,st?.name);
                shops.forEach((shop,j) => {
                    let y = start - (st ? 370 : 48) - j*615 - (side<0 ? 0 : 82);
                    if (!clear(y)) y-=344;
                    if (y<g.finishLineY || !clear(y)) return;
                    if (!this.signs.has(shop)) this.signs.set(shop,shopSprite(shop));
                    add('sign',y,side*201,this.signs.get(shop));
                });
                const truckY = start-540;
                if (side===(i%2 ? 1 : -1) && clear(truckY)) add('truck',truckY,side*261);
            });
        }
        for (const st of g.sideStreets) {
            add('signal',st.y+st.h,0,st.name);
            for (const cc of st.crossCars) add('cross',cc.y+13,0,cc);
        }
        add('finish',g.finishLineY);
        for (const tc of g.trafficCars) add('traffic',tc.y+tc.h,0,tc);
        add('rival',g.startY);
    }

    drawObjects(c, rear, t) {
        const {cam,game:g,atlas,visible}=this;
        visible.length=0;
        for (const obj of this.objects) {
            if (obj.kind==='traffic') obj.y=obj.item.y+obj.item.h;
            if (obj.kind==='rival') obj.y=g.car2.y+g.car2.height;
            const z=rear-obj.y;
            if (z<(obj.kind==='signal' ? -244 : near) || z>far || obj.item?.exploded) continue;
            visible.push(obj);
        }
        visible.sort((a,b)=>a.y-b.y);
        for (const {kind,y,offset,item} of visible) {
            const z=rear-y;
            const p=cam.project(offset,z);
            const {x,s}=p;
            const dir=Math.sign(offset);
            c.save();
            c.globalAlpha=clamp((far-z)/320,0,1);
            if (kind==='traffic') {
                traffic(c,atlas,item,cam.project(item.x+item.w/2-640,z));
            } else if (kind==='cross') {
                const cx=cam.x(item.x-640,s);
                if (Math.abs(cx-640)<640+114*s) {
                    sideCar(c,atlas,item,cx,p.y,s);
                    reflect(c,cx+63*s*item.dir,p.y,32*s,94*s,'amber',.68);
                }
            } else if (kind==='rival') {
                if (!g.car2.hasExploded) {
                    const rival=this.position(g.car2);
                    // Keep a close trailing rival visible without covering the player.
                    if (z<0) c.globalAlpha*=clamp(1+z/135,.24,1);
                    drawRacer(c,g.car2,rival,t,false);
                    if (z>=0 && z<514 && !g.raceFinished) {
                        driverTag(c,rival.x,rival.y-85*s,g.aiDriver.firstName,pink);
                    }
                }
            } else {
                c.translate(x,p.y);
                c.scale(s,s);
                if (kind==='palm') {
                    c.scale(-dir,1);
                    shadow(c,0,0,47,8);
                    sprite(c,atlas,item,item ? 92:0,0,item?424:352,474+(Math.abs(offset)-213)*1.3);
                } else if (kind==='lamp') {
                    c.scale(dir,1);
                    shadow(c,0,0,24,6);
                    c.drawImage(this.lamp,-177,-486);
                    glow(c,-85,0,151,46,'#ff934f',.23);
                    reflect(c,-92,0,88,193,'amber',.46);
                } else if (kind==='mall' && this.mall.naturalWidth) {
                    c.drawImage(this.mall,-330,-330,660,330);
                    glow(c,0,0,330,41,'#ffab3e',.36);
                } else if (kind==='sign') {
                    shadow(c,0,0,78,7);
                    c.drawImage(item,-75,-246,150,246);
                } else if (kind==='truck') {
                    c.scale(-dir,1);
                    shadow(c,0,-4,141,16);
                    sprite(c,atlas,2,0,0,286,184);
                    glow(c,85,-15,93,46,'#ff9443',.33);
                } else if (kind==='signal') crossing(c,item);
                else if (kind==='finish') finish(c);
            }
            c.restore();
        }
    }

    draw(c) {
        const {cam,game:g,sky}=this;
        const me = g.car1, rear = me.y+me.height;
        const dist=g.startY-me.y;
        const t = reduced.matches ? 0 : me.visualTime;
        const player = this.position(me);
        c.save();
        if (sky.naturalWidth) {
            const zoom = reduced.matches ? 1 : 1-.026*cam.speed-.089*cam.boost;
            const w=1550*zoom, h=1040*zoom;
            c.drawImage(sky,640-w*.5-cam.shift*.23,HORIZON-h*.487,w,h);
        } else {
            box(c,'#111532',0,0,1280,720);
            box(c,'#202239',0,HORIZON,1280,720-HORIZON);
        }
        road(c,cam,this.tile,dist,g);
        const gaps = [], leftGaps = [];
        for (const st of this.openings) {
            const end = rear - st.y + 12;
            const start = end - st.h - 24;
            if (start >= far) continue;
            if (end > near) gaps.push({start,end});
            if (st.name === 'W 16TH AVE' && this.mall.naturalWidth) {
                // Open the left storefronts onto the mall parking lot.
                const door = end - 12 + MALL_DEPTH;
                if (door < near) continue;
                leftGaps.push({start,end:door});
                stripe(c,cam,-1700,-210,end,door,'#302639');
                for (let z=end+50; z<door-130; z+=78) {
                    stripe(c,cam,-502,-340,z,z+3,'#fbc899aa');
                }
            } else if (end > near) leftGaps.push({start,end});
        }
        drawBlock(c,-1,cam.width,cam.shift,dist,leftGaps);
        drawBlock(c,1,cam.width,cam.shift,dist,gaps);
        overhead(c,cam,g,this.atlas);
        headlights(c,player.x,player.y-41,.35);
        this.drawObjects(c,rear,t);
        if (!reduced.matches && !g.raceFinished && g.boostAge < .35) {
            drawSurge(c,640,HORIZON,g.boostAge/.35,cyan,.42);
        }
        streaks(c,cam,dist);
        box(c,g.vignette,0,0,1280,720);
        if (!me.hasExploded) {
            drawRacer(c,me,player,t,me.blocked);
            if (!g.raceStarted) driverTag(c,player.x,player.y-85,'YOU',cyan);
            if (!g.raceFinished) {
                c.save();
                c.translate(player.x-me.x-me.width/2,0);
                me.drawHeatWarning(c,REAR+22);
                c.restore();
            }
        }
        for (const source of [g.worldParticles,me.particles,g.car2.particles]) {
            if (!source.particles.length) continue;
            c.save();
            c.globalCompositeOperation='lighter';
            for (const part of source.particles) {
                const z=rear-part.y;
                if (z<near || z>far) continue;
                const p=cam.project(part.x-640,z);
                const size=part.size*4*p.s;
                glow(c,p.x,p.y-33*p.s,size,size,part.color,part.alpha);
            }
            c.restore();
        }
        if (!g.raceFinished) drawStreetHUD(c,g);
        c.restore();
    }
}
