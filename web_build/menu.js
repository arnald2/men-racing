import { glow } from './lighting.js?v=10';

const art = new Image();
art.src = './cutscenes/r1_beat2.webp';
const raceTop = 605;
const hintWidth = 168;

export function menuHit(x, y, mode, notice) {
    if (x >= 940 && x <= 1225 && y >= 34 && y <= 88) return 'camera';
    if (mode !== '3d' && !notice && x >= 1214 - hintWidth && x <= 1214 && y >= 93 && y <= 126) return '3d';
    if (y >= raceTop && y < raceTop + 64) {
        if (x >= 228 && x <= 657) return 'race';
        if (x >= 678 && x <= 1052) return 'level2';
    }
    return null;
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

export function drawMenu(ctx, mode, notice) {
    const time = performance.now() / 1000;
    ctx.save();
    ctx.fillStyle = '#040b1b';
    ctx.fillRect(0, 0, 1280, 720);
    if (art.naturalWidth) {
        ctx.drawImage(art, 0, 0, 1280, 720);
        const pulse = .3 + .1*Math.sin(time*3);
        for (const [x,y] of [[141,470],[327,461],[965,434],[1145,411]]) {
            glow(ctx,x,y,81,41,'#ff182c',pulse);
        }
        for (const [x,y] of [[126,570],[294,572],[965,534],[1173,511]]) {
            glow(ctx,x,y,50,44,'#ff7918',.37+.2*Math.sin(time*17+x));
        }
    }
    const fade = ctx.createLinearGradient(0,0,0,720);
    fade.addColorStop(0,'#020516eb');
    fade.addColorStop(.43,'#080d2600');
    fade.addColorStop(.72,'#02051900');
    fade.addColorStop(1,'#02051aeb');
    ctx.fillStyle = fade;
    ctx.fillRect(0,0,1280,720);
    ctx.save();
    ctx.translate(634,221);
    ctx.transform(1,0,-.19,1,0,0);
    ctx.font = '149px Impact, "Arial Black", sans-serif';
    ctx.shadowColor = '#03031b';
    ctx.shadowOffsetY = 9;
    ctx.shadowBlur = 18;
    ctx.textAlign = 'right';
    ctx.fillStyle = '#fff';
    ctx.fillText('MENG', -86, 0, 320);
    ctx.textAlign = 'left';
    ctx.fillStyle = '#ff215f';
    ctx.fillText('RACING', -67, 0, 425);
    ctx.restore();
    ctx.textAlign = 'center';
    ctx.fillStyle = '#7af5ff';
    ctx.font = '900 16px Arial';
    ctx.letterSpacing = '5px';
    ctx.fillText('HIALEAH  /  FLORIDA', 640, 73);
    ctx.letterSpacing = '0px';
    ctx.fillRect(438,66,63,2);
    ctx.fillRect(779,66,63,2);
    ctx.textAlign = 'left';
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
    ctx.fillText({ top: 'TOP VIEW', chase: 'CHASE CAM', '3d': '3D CHASE' }[mode], 1037, 69, 113);
    key(ctx, 'V', 1169, 47, 32);
    if (notice || mode !== '3d') {
        ctx.save();
        ctx.textAlign = 'center';
        ctx.font = '900 13px Arial';
        panel(ctx, 1214 - hintWidth, 93, hintWidth, 33, 7);
        ctx.fillStyle = notice ? '#070f27ed' : '#62edff';
        ctx.fill();
        ctx.fillStyle = notice ? '#71eaff' : '#040e25';
        ctx.fillText(notice || 'TRY 3D CHASE   ›', 1214 - hintWidth / 2, 115);
        ctx.restore();
    }

    panel(ctx, 228, raceTop, 429, 64, 13);
    ctx.fillStyle = '#ed1559';
    ctx.shadowColor = '#ff0a5480';
    ctx.shadowBlur = 22;
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#fff';
    ctx.font = 'italic 31px Impact, "Arial Black", sans-serif';
    ctx.fillText('START STORY', 267, raceTop + 44, 240);
    key(ctx, 'ENTER', 537, raceTop + 19, 75);

    panel(ctx, 678, raceTop, 374, 64, 13);
    const purple = ctx.createLinearGradient(678, 0, 1052, 0);
    purple.addColorStop(0, '#5c1c9d');
    purple.addColorStop(1, '#100e34');
    ctx.fillStyle = purple;
    ctx.fill();
    ctx.strokeStyle = '#c090ff';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = '#e5caff';
    ctx.font = '900 14px Arial';
    ctx.fillText('LEVEL 2', 710, raceTop + 37);
    ctx.fillStyle = '#fff';
    ctx.font = 'italic 29px Impact, "Arial Black", sans-serif';
    ctx.fillText('ALIEN NOS', 798, raceTop + 43, 160);
    key(ctx, '2', 990, raceTop + 19, 32);
    ctx.restore();
}
