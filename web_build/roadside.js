import { glow } from './lighting.js?v=10';

// A compressed westbound route. Mix the landmarks with fictional neighborhood shops.
const shops = [
    { name: 'Café 49', line: 'COLADAS  •  CROQUETAS', neon: '#ffaf44', trim: '#cc3925', style: 'cafe' },
    { name: 'GOMAS 305', line: 'SE ARREGLAN PONCHES', neon: '#3deaff', trim: '#0752a3', style: 'auto' },
    { name: 'ÍDOLO', line: 'BARBER SHOP', neon: '#68bfff', trim: '#c12435', style: 'barber' },
    { name: 'La Carreta', line: 'COCINA CUBANA', neon: '#ffcb61', trim: '#b92032', style: 'cafe' },
    { name: 'BOTÁNICA', line: 'SAN LÁZARO', neon: '#e788ff', trim: '#691883', style: 'deco' },
    { name: 'Sedano’s', line: 'SUPERMARKET', neon: '#ff6e51', trim: '#b51e39', style: 'market' },
    { name: 'PIZZA CUBANA', line: 'BATIDOS  •  ESPAGUETIS', neon: '#70ff9b', trim: '#178a56', style: 'pizza' },
    { name: 'ÑOOO!', line: '¡QUÉ BARATO!', neon: '#ffda37', trim: '#ed2638', style: 'market' },
    { name: 'EL MENG', line: 'MUFFLERS  •  TINT', neon: '#fc5846', trim: '#a32026', style: 'auto' },
    { name: 'La Isla', line: 'PAN DE GUAYABA', neon: '#48e4fa', trim: '#088293', style: 'cafe' },
    { name: 'FARMACIA', line: 'ABIERTO 24 HORAS', neon: '#3ffab9', trim: '#087365', style: 'deco' },
    { name: 'ORO FINO', line: 'JOYERÍA  •  14K', neon: '#ffdc5a', trim: '#a56624', style: 'deco' },
    { name: 'Flanigan’s', line: 'SEAFOOD BAR', neon: '#62ff96', trim: '#116941', style: 'market' },
    { name: 'El Trópico', line: 'VENTANITA  •  CAFÉ', neon: '#ff688b', trim: '#a62166', style: 'cafe' }
];

const landmarks = [
    { after: 'W 4TH AVE', side: 'left', name: 'Don Pan', line: 'PANADERÍA', neon: '#ffc959', trim: '#bd4831', style: 'cafe' },
    { after: 'W 4TH AVE', side: 'right', name: 'PALM SPRINGS', line: 'M I L E', neon: '#55ecff', trim: '#0c7091', style: 'deco' },
    { after: 'W 12TH AVE', side: 'left', name: 'EL PALACIO', line: 'DE LOS JUGOS', neon: '#ffcc34', trim: '#d72322', style: 'juice' },
    { after: 'W 16TH AVE', side: 'left', name: 'WESTLAND', line: 'M A L L', neon: '#ffc272', trim: '#9b533f', style: 'deco' }
];

export function shopsForBlock(side, index, crossStreet) {
    const offset = index * 2 + (side === 'left' ? 0 : 6);
    const feature = landmarks.find(shop => shop.side === side && shop.after === crossStreet);
    if (feature) return [feature];
    return [shops[offset % shops.length], shops[(offset + 1) % shops.length]];
}

function box(ctx, color, x, y, w, h, radius = 0) {
    ctx.fillStyle = color;
    if (!radius) {
        ctx.fillRect(x, y, w, h);
        return;
    }
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, radius);
    ctx.fill();
}

function disc(ctx, color, x, y, radius) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(x, y, radius, 0, 2 * Math.PI);
    ctx.fill();
}

function lettering(ctx, text, font, color, x, y, width) {
    ctx.font = font;
    ctx.textAlign = 'center';
    ctx.fillStyle = color;
    ctx.fillText(text, x, y, width);
}

// Hand-painted sign emblems. Local origin is the center of the top of each marquee.
function emblem(ctx, style, neon) {
    ctx.save();
    if (style === 'auto') {
        disc(ctx, '#030915', 0, 0, 21);
        disc(ctx, '#b8d1db', 0, 0, 15);
        disc(ctx, '#222f40', 0, 0, 13);
        for (let i = 0; i < 5; i++) {
            box(ctx, '#e3fcff', -2, -14, 4, 14);
            ctx.rotate(2 * Math.PI / 5);
        }
        disc(ctx, neon, 0, 0, 4);
    } else if (style === 'cafe') {
        ctx.strokeStyle = '#fff1cc';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.arc(11, 0, 7, -Math.PI / 2, Math.PI / 2);
        ctx.stroke();
        box(ctx, '#fff1cc', -13, -8, 25, 19, [1, 1, 10, 10]);
        box(ctx, '#fff1cc', -17, 11, 34, 3, 2);
        box(ctx, '#471727', -11, -7, 21, 3);
        ctx.lineWidth = 2;
        for (const x of [-5, 3]) {
            ctx.beginPath();
            ctx.moveTo(x, -11);
            ctx.bezierCurveTo(x + 8, -16, x - 7, -20, x + 2, -25);
            ctx.stroke();
        }
    } else if (style === 'juice') {
        disc(ctx, '#ffa016', 0, 0, 18);
        disc(ctx, '#ffe767', -6, -5, 5);
        ctx.fillStyle = '#51cf68';
        ctx.beginPath();
        ctx.ellipse(9, -17, 10, 5, -0.4, 0, Math.PI * 2);
        ctx.fill();
    } else if (style === 'pizza') {
        ctx.fillStyle = '#ffc64e';
        ctx.beginPath();
        ctx.moveTo(0, 17);
        ctx.arc(0, 17, 34, -2.12, -1.02);
        ctx.fill();
        ctx.strokeStyle = '#d88331';
        ctx.lineWidth = 3;
        ctx.stroke();
        for (const [x, y] of [[-7,-8], [5,-10], [0,1]]) disc(ctx, '#ec3224', x, y, 4);
    } else if (style === 'barber') {
        box(ctx, '#fff8ec', -8, -16, 16, 32);
        for (let i = 0; i < 4; i++) {
            ctx.strokeStyle = i % 2 ? '#1f5ae9' : '#e02446';
            ctx.lineWidth = 4;
            ctx.beginPath();
            ctx.moveTo(-8, -9 + i * 8);
            ctx.lineTo(8, -15 + i * 8);
            ctx.stroke();
        }
        for (const y of [-20, 16]) box(ctx, '#ffcc57', -10, y, 20, 4);
    } else {
        for (let i = -2; i <= 2; i++) {
            box(ctx, neon, i * 8 - 2, -15 + Math.abs(i) * 5, 4, 28 - Math.abs(i) * 5);
        }
    }
    ctx.restore();
}

export function marquee(ctx, shop, cx, cy) {
    ctx.save();
    ctx.translate(cx, cy);
    const { name, line, style, neon, trim } = shop;
    const script = style === 'cafe' || style === 'market';
    const font = script ? 'bold italic 32px Georgia, serif' : 'italic 30px Impact, sans-serif';
    const radius = script ? 32 : style === 'deco' ? 12 : 3;
    glow(ctx, 0, 0, 128, 94, neon, 0.35);
    box(ctx, '#030714b0', -74, -31, 156, 84, radius);
    box(ctx, trim, -78, -38, 156, 81, radius);
    box(ctx, neon, -76, -37, 152, 76, radius);
    box(ctx, style === 'juice' || style === 'market' ? '#891728' : '#09142a', -74, -35, 148, 72, radius);
    for (const side of [-1, 1]) {
        if (style === 'auto') {
            for (let i = 0; i < 6; i++) {
                box(ctx, '#fff', side * (30 + i * 5), -28 + (i % 2) * 5, 5, 5);
            }
        } else {
            for (let n = 0; n < 4; n++) disc(ctx, neon, side * (32 + n * 9), -24, 1.6);
        }
    }
    ctx.save();
    ctx.translate(0, -33);
    disc(ctx, neon, 0, 0, 23);
    disc(ctx, '#13192d', 0, 0, 21);
    emblem(ctx, style, neon);
    ctx.restore();
    ctx.shadowColor = neon;
    ctx.shadowBlur = 7;
    lettering(ctx, name, font, '#fffef1', 0, 12, 137);
    ctx.shadowBlur = 0;
    lettering(ctx, line, '900 12px Arial', neon, 0, 29, 131);
    ctx.restore();
}

function customer(ctx, x, y, shirt, hat) {
    disc(ctx, '#0006', x + 4, y + 6, 10);
    box(ctx, shirt, x - 10, y - 6, 20, 13, 6);
    disc(ctx, '#d78953', x, y, 6.5);
    disc(ctx, hat, x, y - 2, 5.6);
    box(ctx, hat, x - 4, y + 1, 8, 3, 1);
}

const trucks = [
    { name: 'FRITAS', paint: '#dc2943', neon: '#ffad4a' },
    { name: 'BATIDOS', paint: '#008b8b', neon: '#6effdc' },
    { name: 'CHURROS', paint: '#b83467', neon: '#ff9eaf' },
    { name: 'CAFECITO', paint: '#ab3720', neon: '#ffd776' }
];

// Mirror the parked truck across the street while keeping its sign readable.
export function paintFoodTruck(ctx, lot) {
    const { name, paint, neon } = trucks[lot.menuIndex % trucks.length];
    const dir = lot.side === 'left' ? 1 : -1;
    ctx.save();
    ctx.translate(lot.x + (dir === 1 ? 0 : lot.w), lot.y);
    ctx.scale(dir, 1);

    // Concrete pull-off and tiled walkway to the curb.
    box(ctx, '#172436', -14, -9, 216, 117, 7);
    box(ctx, '#364052', -13, -8, 215, 111, 6);
    for (let x = -12; x < 200; x += 24) box(ctx, '#202c4055', x, -7, 1, 109);
    for (let y = 12; y < 103; y += 24) box(ctx, '#202c4055', -12, y, 214, 1);
    box(ctx, '#d9ad5c', 3, 0, 177, 2);
    box(ctx, '#090d1c95', 15, 14, 161, 57, 9);
    for (const x of [22, 133, 149]) {
        for (const y of [5, 54]) box(ctx, '#080e18', x, y, 14, 9, 3);
    }

    // Cab, chrome bumper, tinted windshield and twin pools of halogen light.
    box(ctx, '#859eaf', 8, 16, 8, 37, 3);
    box(ctx, paint, 11, 11, 46, 47, 9);
    box(ctx, '#ffebcb', 14, 12, 33, 44, 8);
    box(ctx, '#193047', 23, 14, 21, 40, 5);
    box(ctx, '#5d899a', 25, 19, 3, 30, 2);
    box(ctx, paint, 33, 17, 17, 34, 3);
    box(ctx, '#ffe1ad', 35, 19, 2, 29);
    for (const y of [18, 50]) {
        glow(ctx, -3, y, 57, 25, '#ffc367', 0.55);
        box(ctx, '#fff6d5', 10, y - 3, 4, 6, 1);
    }

    // Enamel roof, extractor grille and a backlit sign.
    box(ctx, '#182135', 49, 6, 121, 57, 5);
    box(ctx, paint, 51, 7, 117, 53, 4);
    box(ctx, '#fff2ce', 52, 8, 115, 3, 2);
    box(ctx, '#0d172b', 56, 13, 87, 28, 4);
    box(ctx, '#b4c3cc', 147, 14, 15, 25, 2);
    for (let y = 17; y < 38; y += 4) box(ctx, '#384858', 149, y, 11, 2);
    glow(ctx, 99, 27, 76, 44, neon, 0.32);
    ctx.save();
    ctx.translate(99, 0);
    ctx.scale(dir, 1);
    lettering(ctx, name, 'italic 23px Impact, sans-serif', neon, 0, 36, 79);
    lettering(ctx, name, 'italic 23px Impact, sans-serif', '#fff8df', 0, 34, 79);
    ctx.restore();

    // Striped awning, serving counter, condiment bottles and a chalkboard menu.
    glow(ctx, 111, 69, 99, 50, '#ffac52', 0.65);
    box(ctx, '#311a22', 62, 48, 92, 16, 2);
    box(ctx, '#fff2bb', 61, 62, 94, 5, 1);
    for (let i = 0; i < 13; i++) {
        const x = 56 + i * 8;
        box(ctx, i % 2 ? '#ffefd1' : paint, x, 44, 8, 12, [0, 0, 3, 3]);
        box(ctx, '#48172a44', x, 51, 8, 5, [0, 0, 3, 3]);
    }
    for (const [x, color] of [[69, '#ffbe25'], [74, '#ff3437'], [139, '#fff5d5']]) {
        box(ctx, color, x, 58, 4, 6, 1);
    }
    box(ctx, '#c58951', 164, 70, 18, 24, 2);
    box(ctx, '#17222b', 166, 72, 14, 20);
    for (let y = 75; y < 90; y += 4) box(ctx, y === 75 ? neon : '#ead7b5', 168, y, 10, 1.5);
    // One customer reaches for a takeout bag while the next waits with a drink.
    box(ctx, '#be7f45', 96, 59, 10, 9, 1);
    box(ctx, '#f6c379', 95, 59, 12, 3, 1);
    box(ctx, '#e09f6a', 99, 66, 5, 12, 2);
    box(ctx, '#e09f6a', 83, 71, 4, 9, 2);
    customer(ctx, 94, 78, '#4776bb', '#251725');
    box(ctx, '#4e8bdd', 90, 70, 8, 3, 2);
    box(ctx, '#ac704c', 129, 75, 5, 12, 2);
    box(ctx, '#f5efdc', 128, 72, 7, 6, 2);
    box(ctx, paint, 128, 74, 7, 2);
    customer(ctx, 122, 85, '#ffb43e', '#54252a');
    ctx.restore();
}

function ventanita(ctx, x, y, trim) {
    // Sandstone patio, little cafecito cups and a four-player domino table.
    box(ctx, '#06112588', x - 52, y - 48, 110, 107, 6);
    box(ctx, '#877064', x - 53, y - 53, 106, 106, 6);
    for (let i = -35; i <= 35; i += 17.5) {
        box(ctx, '#46333155', x + i, y - 52, 1, 104);
        box(ctx, '#46333155', x - 52, y + i, 104, 1);
    }
    glow(ctx, x, y, 94, 120, '#ffae58', 0.46);
    const tx = x + 15;
    const ty = y + 14;
    box(ctx, '#673322', tx - 16, ty - 16, 32, 32, 4);
    box(ctx, '#0c674e', tx - 14, ty - 14, 28, 28);
    for (let j = 0; j < 5; j++) {
        box(ctx, '#fffcda', tx - 10 + j * 4, ty - 3 + (j % 2) * 4, 3, 6);
        disc(ctx, '#1f2934', tx - 9 + j * 4, ty - 1 + (j % 2) * 4, 0.8);
    }
    customer(ctx, tx, ty - 23, '#1889de', '#161320');
    customer(ctx, tx + 23, ty, '#ffbd3a', '#643523');
    customer(ctx, tx, ty + 23, '#ffc9de', '#1c101a');
    customer(ctx, tx - 24, ty, '#33b597', '#dedacf');
    for (const side of [-1, 1]) disc(ctx, '#fff', tx + side * 10, ty - 10, 2.2);
    disc(ctx, '#31171677', x - 17, y - 14, 30);
    for (let i = 0; i < 8; i++) {
        ctx.fillStyle = i % 2 ? '#fff0c6' : trim;
        ctx.beginPath();
        ctx.moveTo(x - 22, y - 21);
        ctx.arc(x - 22, y - 21, 28, i * Math.PI / 4, (i + 1) * Math.PI / 4);
        ctx.fill();
    }
    disc(ctx, '#ffd75d', x - 22, y - 21, 4);
}

// Standalone destinations span a whole block. The mall has two backlit
// skylights, the bakery and juice stand have tiled roofs and outdoor counters.
function landmark(ctx, shop, edge, dir, y, h) {
    const { neon, trim, style } = shop;
    const mall = style === 'deco';
    ctx.save();
    ctx.translate(edge, y);
    ctx.scale(dir, 1);
    box(ctx, mall ? '#727c93' : '#ffc051', -195, 0, 195, h);
    box(ctx, mall ? '#252e47' : '#9c3026', -189, 6, 183, h - 12);
    if (mall) {
        for (const cy of [h * 0.18, h * 0.82]) {
            box(ctx, '#131e2d', -167, cy - 36, 130, 78, 6);
            for (let i = 0; i < 8; i++) {
                const x = -162 + i * 15;
                box(ctx, '#508296', x, cy - 31, 13, 29);
                box(ctx, '#315069', x, cy + 1, 13, 29);
                box(ctx, '#adeaff', x, cy - 3, 13, 3);
            }
            glow(ctx, -102, cy, 148, 75, neon, 0.43);
        }
        for (let i = 0; i < 3; i++) {
            box(ctx, i === 1 ? trim : neon, -26 + i * 7, 0, 4, h);
        }
        for (let j = 0; j < 10; j++) {
            const sy = j * h / 10;
            box(ctx, '#141c31', 0, sy, 20, h / 10);
            box(ctx, '#9cddff', 2, sy + 4, 13, h / 10 - 7);
            box(ctx, '#e7dcd1', 0, sy, 22, 6);
        }
    } else {
        for (let j = 8; j < h - 10; j += 8) {
            box(ctx, '#de5a37', -187, j, 180, 3);
            box(ctx, '#611d25', -187, j + 6, 180, 2);
        }
        // Ridgeline and a striped canopy shading the serving windows.
        box(ctx, '#3c122655', -185, 6, 84, h - 12);
        box(ctx, '#ff8b57', -106, 6, 5, h - 12);
        for (let j = 10; j < h - 18; j += 12) {
            box(ctx, trim, -13, j, 25, 12);
            box(ctx, '#ffde7c', -13, j, 25, 5);
        }
        box(ctx, '#4c1d15', 12, 0, 9, h);
        for (let j = 6; j < h - 12; j += 10) {
            box(ctx, '#ffc260', 13, j, 7, 8);
        }
        // String lights and a queue at the service counter.
        for (let i = 0; i < 10; i++) {
            const x = 22 + i * 11;
            const sy = 53 + Math.sin(i * Math.PI / 9) * 13;
            glow(ctx, x, sy, 17, 19, '#ffaf32', 0.85);
            disc(ctx, '#fff9bc', x, sy, 2.2);
        }
        customer(ctx, 32, 39, '#ffe444', '#54212c');
        customer(ctx, 56, 43, '#46bffc', '#201826');
        customer(ctx, 84, 36, '#f35663', '#492217');
    }
    glow(ctx, 10, h / 2, 200, h * 0.7, neon, 0.37);
    ctx.restore();
    ctx.save();
    ctx.translate(edge - dir * 88, y + h / 2 + 10);
    ctx.scale(1.24, 1.24);
    marquee(ctx, shop, 0, 0);
    ctx.restore();
}

export function paintShops(ctx, obj) {
    const { bldgX, bldgW, bays, y, h } = obj;
    const dir = obj.side === 'left' ? 1 : -1;
    const edge = dir === 1 ? bldgX + bldgW : bldgX;
    const height = h / bays.length;
    ctx.save();
    box(ctx, '#010614aa', bldgX - 3, y + 7, bldgW + 7, h + 8);
    bays.forEach((shop, i) => {
        if (shop.after) {
            landmark(ctx, shop, edge, dir, y, h);
            return;
        }
        const top = y + i * height;
        const mid = top + height / 2;
        const center = edge - dir * 109;
        const { neon, trim } = shop;
        // Roof seams, vents and recessed glass along the street-facing side.
        box(ctx, '#707788', bldgX, top, bldgW, height);
        box(ctx, i === 0 ? '#26324b' : '#343443', bldgX + 5, top + 5, bldgW - 10, height - 10);
        for (let j = 8; j < bldgW; j += 12) box(ctx, '#121a2d99', bldgX + j, top + 6, 1, height - 12);
        for (const x of [center - 54, center + 54]) {
            box(ctx, '#10162c', x - 10, top + 11, 24, 20);
            box(ctx, '#596279', x - 11, top + 9, 22, 18);
            disc(ctx, '#142031', x, top + 18, 7);
            for (let k = -4; k <= 4; k += 4) box(ctx, '#37445a', x - 6, top + 18 + k, 12, 1);
        }
        ctx.save();
        ctx.translate(edge, top);
        ctx.scale(dir, 1);
        box(ctx, '#111b29', -25, 0, 45, height);
        box(ctx, trim, -23, 0, 24, height);
        for (let sy = 0; sy < height - 5; sy += 5) box(ctx, '#320e2077', -23, sy, 24, 1.6);
        for (let sy = 9; sy < height - 15; sy += 16) {
            box(ctx, sy % 3 ? '#ffc77b' : '#b57556', 2, sy, 15, 13);
            box(ctx, '#fff3c2', 4, sy, 2, 12);
        }
        if (['cafe', 'barber', 'pizza'].includes(shop.style)) {
            for (let sy = 6; sy < height - 10; sy += 10) {
                box(ctx, trim, -12, sy, 25, 10);
                box(ctx, '#fff5df', -12, sy, 25, 4);
            }
        } else {
            for (let sy = 4; sy < height - 8; sy += 32) box(ctx, '#bac2d1', -4, sy, 23, 5);
        }
        box(ctx, neon, 18, 4, 2, height - 8);
        ctx.restore();
        glow(ctx, edge + dir * 18, mid, 166, height, neon, 0.28);
        glow(ctx, edge + dir * 18, mid, 37, height * 0.78, neon, 0.46);
        marquee(ctx, shop, center, mid + 4);
    });

    if (obj.patio) ventanita(ctx, edge + dir * 73, y + 119, bays[0].trim);

    // Lit roadside pylon with short messages visible from the racing lanes.
    const x = edge + dir * 165;
    const cy = y + h / 2;
    const { name, neon, line, after } = bays[0];
    glow(ctx, x, cy, 100, 93, neon, 0.32);
    for (const dx of [-24, 24]) box(ctx, '#86939c', x + dx, cy, 5, 36);
    box(ctx, '#0006', x - 40, cy - 21, 88, 57, 4);
    box(ctx, neon, x - 44, cy - 25, 88, 50, 4);
    box(ctx, '#0a1223', x - 42, cy - 23, 84, 46, 3);
    lettering(ctx, name, 'italic 17px Impact, sans-serif', '#fff', x, cy - 4, 75);
    lettering(ctx, after ? line : 'A B I E R T O', 'bold 10px Arial', neon, x, cy + 11, 76);
    ctx.restore();
}

// Florida green street blades, kept off the driving lanes.
export function streetSigns(ctx, roadX, roadWidth, cs) {
    ctx.save();
    for (const side of [-1, 1]) {
        const x = roadX + roadWidth / 2 + side * (roadWidth / 2 + 166);
        const y = cs.y + (side === -1 ? -19 : cs.h + 19);
        box(ctx, '#080d1b88', x - 84, y - 12, 180, 36, 3);
        box(ctx, '#e0f1ed', x - 90, y - 16, 180, 32, 4);
        box(ctx, '#006447', x - 88, y - 14, 176, 28, 3);
        lettering(ctx, side === -1 ? cs.name : 'W 49 ST  /  NW 103 ST', 'bold 16px Arial', '#f8fff5', x, y + 6, 166);
    }
    ctx.restore();
}
