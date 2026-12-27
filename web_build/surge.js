import { glow } from './lighting.js?v=10';

// Reuse a small copy of the scene for a radial zoom blur. Draw before the
// car and HUD so the exhaust, the steering position and the signs stay sharp.
let sample;
export function drawSurge(ctx, x, y, phase, color, power = 1, blur = true) {
    if (phase <= 0 || phase >= 1) return;
    if (blur && !sample) {
        const canvas = document.createElement('canvas');
        canvas.width = 480;
        canvas.height = 270;
        sample = canvas.getContext('2d', { alpha: false });
    }
    const peak = Math.min(1, phase / .12) * (1 - phase) ** 2 * power;
    const flash = Math.max(0, 1 - Math.abs(phase - .14) / .21) ** 2 * power;
    if (blur) sample.drawImage(ctx.canvas, 0, 0, 480, 270);
    ctx.save();
    ctx.imageSmoothingQuality = 'low';
    const taps = !blur ? 0 : power > .5 ? 7 : 3;
    for (let i = 1; i <= taps; i++) {
        const zoom = .48 * peak * i / taps;
        ctx.globalAlpha = peak * .36;
        ctx.drawImage(sample.canvas, -x * zoom, -y * zoom, 1280 * (1 + zoom), 720 * (1 + zoom));
    }
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = 1;
    glow(ctx, x, y, 1170, 880, color, .82 * peak);
    glow(ctx, x, y, 1160, 135, '#c9faff', flash);
    glow(ctx, x, y, 525, 512, '#ffffff', flash);
    ctx.globalAlpha = .44 * flash;
    ctx.fillStyle = '#dcfaff';
    ctx.fillRect(0, 0, 1280, 720);
    ctx.restore();
}
