// Dimensions in metres, relative to the launch grid. The gateway stands
// across the median and the opposing lanes, clear of the racing surface.
export const GATEWAY = { x: -30, ahead: 60, width: 24, height: 16 };
export const LAMP_SPACING = 28;

// Only the far bank, skyline and distant traffic lights belong to the plate.
// Match its vanishing point (820, 442) to each camera. The near pavement,
// roadside objects and lane paint are projected separately as the cars move.
export function drawCanalBackdrop(ctx, image, horizon) {
    if (!image.naturalWidth) {
        ctx.fillStyle = '#091632';
        ctx.fillRect(0, 0, 1280, 720);
        return;
    }
    ctx.drawImage(image, 0, 0, 1640, 442, 0, horizon - 345, 1280, 345);
    ctx.drawImage(image, 0, 442, 1640, 499, 0, horizon, 1280, 720 - horizon);
    // Keep the distant wet road in shadow so its highlights don't overpower
    // the projected headlights. Leave the reflections on the canal bright.
    ctx.fillStyle = '#08112c6b';
    ctx.beginPath();
    ctx.moveTo(0, horizon + 50);
    ctx.lineTo(640, horizon + 9);
    ctx.lineTo(1280, 720);
    ctx.lineTo(0, 720);
    ctx.fill();
}
