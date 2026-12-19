import { Car } from './car.js?v=27';
import { CAR_TYPES } from './utils.js?v=7';
import { drawDriverPortrait } from './drivers.js?v=18';
import { glow } from './lighting.js?v=10';

const art = new Image();
art.src = './hialeah.webp';
const rowTop = 207;
const rowStep = 119;
const raceTop = 605;

export function menuHit(x, y) {
    if (x >= 940 && x <= 1225 && y >= 34 && y <= 88) return 'camera';
    if (x >= 544 && x <= 898 && y >= raceTop && y < raceTop + 64) return 'level2';
    if (y >= 165 && y <= 192) {
        if (x >= 444 && x <= 476) return 'prev';
        if (x >= 484 && x <= 516) return 'next';
    }
    if (x < 55 || x > 537) return null;
    if (y >= raceTop && y < raceTop + 64 && x <= 520) return 'race';
    const i = Math.floor((y - rowTop) / rowStep);
    return CAR_TYPES[i] && (y - rowTop) % rowStep < 106 ? i : null;
}

function panel(ctx, x, y, w, h, slant) {
    ctx.beginPath();
    ctx.moveTo(x + slant, y);
    ctx.lineTo(x + w, y);
    ctx.lineTo(x + w - slant, y + h);
    ctx.lineTo(x, y + h);
    ctx.closePath();
}

function key(ctx, key, x, y, width) {
    ctx.save();
    ctx.beginPath();
    ctx.roundRect(x, y, width, 27, 4);
    ctx.fillStyle = '#02091d66';
    ctx.fill();
    ctx.strokeStyle = '#cfe6ffc9';
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 15px Arial';
    ctx.textAlign = 'center';
    ctx.fillText(key, x + width / 2, y + 19);
    ctx.restore();
}

function driverRow(ctx, car, index, selected, time) {
    const accent = ['#46dfff', '#ff5077', '#53f89b'][index];
    const y = rowTop + index * rowStep;
    const x = selected ? 72 : 55;
    const { driver } = car;
    ctx.save();
    ctx.translate(x, y);
    const fill = ctx.createLinearGradient(0, 0, 465, 0);
    fill.addColorStop(0, selected ? '#102447' : '#0e182dec');
    fill.addColorStop(0.72, '#080e20f5');
    fill.addColorStop(1, selected ? '#142448f2' : '#0e182dc9');
    panel(ctx, 0, 0, 465, 106, 17);
    ctx.fillStyle = fill;
    ctx.fill();
    ctx.strokeStyle = selected ? accent : '#829ec45e';
    ctx.lineWidth = selected ? 2 : 1;
    if (selected) {
        ctx.shadowColor = accent;
        ctx.shadowBlur = 13;
    }
    ctx.stroke();
    ctx.shadowBlur = 0;
    ctx.clip();
    glow(ctx, 53, 50, 157, 136, car.color, selected ? 0.45 : 0.14);
    glow(ctx, 397, 66, 96, 96, car.color, selected ? 0.5 : 0.25);
    ctx.fillStyle = accent;
    panel(ctx, 0, 0, selected ? 24 : 20, 106, 17);
    ctx.fill();
    drawDriverPortrait(ctx, driver, 69, 54, selected ? 0.54 : 0.49, time, selected);
    ctx.fillStyle = selected ? '#fff' : '#d1ddeb';
    ctx.font = 'italic 35px Impact, "Arial Black", sans-serif';
    ctx.fillText(driver.firstName, 130, 48, 109);
    const nameWidth = Math.min(109, ctx.measureText(driver.firstName).width);
    ctx.font = 'italic bold 15px Arial';
    ctx.fillStyle = accent;
    ctx.fillText(driver.nickname, 140 + nameWidth, 47, 215 - nameWidth);
    ctx.fillStyle = '#d0dbef';
    ctx.font = 'bold 14px Arial';
    ctx.fillText(car.name.toUpperCase(), 131, 74);
    ctx.translate(398, 53);
    ctx.rotate(0.25);
    Car.drawDetailedCar(ctx, {
        x: -21, y: -39, width: 42, height: 78, color: car.color,
        wheelPhase: time * 65, lightsOn: selected, isAccelerating: selected,
        visualTime: time
    });
    ctx.restore();
}

export function drawMenu(ctx, selected, chase) {
    const time = performance.now() / 1000;
    ctx.save();
    ctx.fillStyle = '#040b1b';
    ctx.fillRect(0, 0, 1280, 720);
    if (art.naturalWidth) {
        ctx.drawImage(art, 0, 0, 1280, 720);
        // A soft idle pulse on the rear lamps of the cover car.
        const pulse = 0.18 + 0.09 * Math.sin(time * 3);
        glow(ctx, 967, 328, 154, 75, '#ff1239', pulse);
        glow(ctx, 1214, 339, 116, 63, '#ff1239', pulse);
    }
    ctx.textAlign = 'left';
    ctx.fillStyle = '#53e6ff';
    ctx.font = 'bold 15px Arial';
    ctx.letterSpacing = '3px';
    ctx.fillText('W 49TH ST   /   HIALEAH, FL', 74, 48);
    ctx.letterSpacing = '0px';
    panel(ctx, 940, 34, 285, 54, 11);
    ctx.fillStyle = '#070f27ed';
    ctx.fill();
    ctx.strokeStyle = '#6beaffad';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.fillStyle = '#71eaff';
    ctx.font = '900 14px Arial';
    ctx.fillText('LEVEL 1', 962, 66);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'italic 23px Impact, "Arial Black", sans-serif';
    ctx.fillText(chase ? 'CHASE CAM' : 'TOP VIEW', 1037, 69, 113);
    key(ctx, 'V', 1169, 47, 32);
    ctx.save();
    ctx.translate(58, 137);
    ctx.transform(1, 0, -0.19, 1, 0, 0);
    ctx.font = '90px Impact, "Arial Black", sans-serif';
    ctx.shadowColor = '#ff136366';
    ctx.shadowBlur = 24;
    ctx.fillStyle = '#ffffff';
    ctx.fillText('MENG', 0, 0, 194);
    ctx.fillStyle = '#ff2265';
    ctx.fillText('RACING', 207, 0, 267);
    ctx.restore();

    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 16px Arial';
    ctx.letterSpacing = '2px';
    ctx.fillText('PICK YOUR MENG', 72, 186);
    ctx.letterSpacing = '0px';
    key(ctx, '←', 444, 165, 32);
    key(ctx, '→', 484, 165, 32);
    CAR_TYPES.forEach((car, i) => driverRow(ctx, car, i, i === selected, time));

    ctx.fillStyle = '#f1f7ff';
    ctx.font = 'bold italic 15px Arial';
    ctx.fillText(CAR_TYPES[selected].driver.tagline, 72, 581, 450);
    panel(ctx, 55, raceTop, 465, 64, 13);
    ctx.fillStyle = '#ed1559';
    ctx.shadowColor = '#ff0a5480';
    ctx.shadowBlur = 22;
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#fff';
    ctx.font = 'italic 31px Impact, "Arial Black", sans-serif';
    ctx.fillText('START RACE', 91, raceTop + 44);
    key(ctx, 'ENTER', 404, raceTop + 19, 75);

    panel(ctx, 544, raceTop, 354, 64, 13);
    const purple = ctx.createLinearGradient(544, 0, 898, 0);
    purple.addColorStop(0, '#5c1c9d');
    purple.addColorStop(1, '#100e34');
    ctx.fillStyle = purple;
    ctx.fill();
    ctx.strokeStyle = '#c090ff';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = '#e5caff';
    ctx.font = '900 14px Arial';
    ctx.fillText('LEVEL 2', 572, raceTop + 37);
    ctx.fillStyle = '#fff';
    ctx.font = 'italic 29px Impact, "Arial Black", sans-serif';
    ctx.fillText('ALIEN NOS', 654, raceTop + 43, 160);
    key(ctx, '2', 835, raceTop + 19, 32);
    ctx.restore();
}
