// --- victory.js ---
// Early-2000s PlayStation 2 CGI FMV victory endings:
// Level 1: Hialeah W 49th St midnight block-party wachineo / reggaeton victory dance.
// Level 2: Concerned, weightless zero-gravity drift in pure empty nothingness.

import { glow } from './lighting.js?v=10';
import { clamp } from './utils.js?v=7';
import {
    WACHINEO_SEQUENCE,
    WACHINEO_STEP_SECONDS,
    VICTORY_VOID_LINES,
    getWachineoPoseIndex,
    getVoidLine
} from './victory-state.js?v=34';

export {
    WACHINEO_SEQUENCE,
    WACHINEO_STEP_SECONDS,
    VICTORY_VOID_LINES,
    getWachineoPoseIndex,
    getVoidLine
};

const ART_FILES = {
    stage:       './cutscenes/v1_stage.webp',
    dance_chad:  './cutscenes/v1_dance_chad.webp',
    dance_ricky: './cutscenes/v1_dance_ricky.webp',
    dance_kyle:  './cutscenes/v1_dance_kyle.webp',
    void_chad:   './cutscenes/v2_void_chad.webp',
    void_ricky:  './cutscenes/v2_void_ricky.webp',
    void_kyle:   './cutscenes/v2_void_kyle.webp'
};

const artCache = {};
let scanlinePattern = null;

function ensureImage(key, priority = 'auto') {
    if (artCache[key]) return artCache[key];
    if (typeof Image === 'undefined') return null;
    const img = new Image();
    img.decoding = 'async';
    if (priority) img.fetchPriority = priority;
    img.src = new URL(ART_FILES[key], import.meta.url);
    artCache[key] = img;
    img.decode?.().catch(() => {});
    return img;
}

export function loadVictoryArt(level = 1, driverId = null) {
    const ids = driverId ? [driverId] : ['chad', 'ricky', 'kyle'];
    if (level === 2) {
        for (const id of ids) ensureImage(`void_${id}`, 'auto');
    } else {
        ensureImage('stage', 'auto');
        for (const id of ids) ensureImage(`dance_${id}`, 'auto');
    }
}

function getScanlines(ctx) {
    if (scanlinePattern) return scanlinePattern;
    const tile = document.createElement('canvas');
    tile.width = 4;
    tile.height = 4;
    const tctx = tile.getContext('2d');
    tctx.fillStyle = 'rgba(0, 0, 0, 0.13)';
    tctx.fillRect(0, 0, 4, 1);
    tctx.fillStyle = 'rgba(255, 255, 255, 0.018)';
    tctx.fillRect(0, 2, 4, 1);
    scanlinePattern = ctx.createPattern(tile, 'repeat');
    return scanlinePattern;
}

function easeOutCubic(x) {
    const t = clamp(x, 0, 1);
    return 1 - Math.pow(1 - t, 3);
}

// Metallic beveled PS2 chrome title banner matching the opening cutscenes.
function drawPs2VictoryHeader(ctx, headline, subtitle, accent, pop) {
    const p = easeOutCubic(clamp(pop, 0, 1));
    if (p <= 0.01) return;

    ctx.save();
    ctx.globalAlpha = p;
    ctx.translate(640, 74 - (1 - p) * 24);

    // Slanted dark glossy PS2 title plate
    ctx.beginPath();
    ctx.moveTo(-345, -52); ctx.lineTo(365, -52); ctx.lineTo(338, 56); ctx.lineTo(-372, 56);
    ctx.closePath();
    const bg = ctx.createLinearGradient(-345, -52, 345, 56);
    bg.addColorStop(0, 'rgba(4, 8, 22, 0.86)');
    bg.addColorStop(0.5, 'rgba(12, 20, 44, 0.90)');
    bg.addColorStop(1, 'rgba(4, 8, 22, 0.86)');
    ctx.fillStyle = bg;
    ctx.fill();
    ctx.strokeStyle = accent;
    ctx.lineWidth = 2.4;
    ctx.stroke();

    // Top glass highlight bar
    ctx.fillStyle = 'rgba(255, 255, 255, 0.08)';
    ctx.fillRect(-338, -50, 692, 11);

    // Beveled chrome headline
    ctx.textAlign = 'center';
    ctx.font = 'italic 900 58px Impact, "Arial Black", sans-serif';
    const chrome = ctx.createLinearGradient(0, -40, 0, 18);
    chrome.addColorStop(0, '#ffffff');
    chrome.addColorStop(0.46, '#e0f2fe');
    chrome.addColorStop(0.54, '#93c5fd');
    chrome.addColorStop(1, '#ffffff');
    ctx.lineWidth = 8;
    ctx.strokeStyle = '#030712';
    ctx.strokeText(headline, 0, 14, 620);
    ctx.fillStyle = chrome;
    ctx.fillText(headline, 0, 14, 620);

    // Yellow PS2 subtitle
    ctx.font = 'italic 900 19px Arial, sans-serif';
    ctx.lineWidth = 4;
    ctx.strokeStyle = '#030712';
    ctx.strokeText(subtitle, 0, 44, 640);
    ctx.fillStyle = '#fde047';
    ctx.fillText(subtitle, 0, 44, 640);

    ctx.restore();
}

// Bottom PS2 action controls — preserves exact Level 2 button hit rect (x: 465..815, y: 667..710).
function drawPs2ActionFooter(ctx, level, playerWon, accent, fadeAlpha = 1) {
    ctx.save();
    ctx.globalAlpha = clamp(fadeAlpha, 0, 1);

    const barY = level === 2 ? 622 : 605;
    const barH = 54;
    const barX = 395;
    const barW = 490;

    // Slanted dark glass command bar
    ctx.beginPath();
    ctx.moveTo(barX + 10, barY);
    ctx.lineTo(barX + barW, barY);
    ctx.lineTo(barX + barW - 10, barY + barH);
    ctx.lineTo(barX, barY + barH);
    ctx.closePath();
    ctx.fillStyle = 'rgba(5, 10, 24, 0.90)';
    ctx.fill();
    ctx.strokeStyle = accent;
    ctx.lineWidth = 2;
    ctx.stroke();

    // Subtle divider line between commands
    ctx.fillStyle = 'rgba(148, 163, 184, 0.28)';
    ctx.fillRect(639, barY + 12, 2, barH - 24);

    ctx.textAlign = 'center';
    ctx.font = 'bold 17px Arial, sans-serif';
    ctx.fillStyle = '#56e8ff';
    const enterAction = level === 2 ? 'RUN AGAIN' : playerWon ? 'NEXT LEVEL' : 'REMATCH';
    ctx.fillText(`ENTER   ${enterAction}`, 520, barY + 33);
    ctx.fillStyle = '#f8fafc';
    ctx.fillText('M   GARAGE', 760, barY + 33);

    if (level === 2) {
        // Replay button for the Level 2 God ending cutscene (clears #music button bottom-right)
        const bx = 465, by = 676, bw = 350, bh = 38;
        const grad = ctx.createLinearGradient(bx, by, bx + bw, by + bh);
        grad.addColorStop(0, '#713f12');
        grad.addColorStop(1, '#3b1f0b');
        ctx.beginPath();
        ctx.roundRect(bx, by, bw, bh, 6);
        ctx.fillStyle = grad;
        ctx.fill();
        ctx.strokeStyle = '#fde047';
        ctx.lineWidth = 2;
        ctx.stroke();

        ctx.fillStyle = '#fef9c3';
        ctx.font = 'italic 900 16px Impact, "Arial Black", sans-serif';
        ctx.fillText('[ C ]   REPLAY GOD CUTSCENE   »', 640, by + 25);
    } else if (level === 1 && playerWon) {
        // Exact hit area checked by main.js: x: 465..815, y: 667..710
        const bx = 465, by = 667, bw = 350, bh = 43;
        const grad = ctx.createLinearGradient(bx, by, bx + bw, by + bh);
        grad.addColorStop(0, '#9333ea');
        grad.addColorStop(1, '#581c87');
        ctx.beginPath();
        ctx.roundRect(bx, by, bw, bh, 6);
        ctx.fillStyle = grad;
        ctx.fill();
        ctx.strokeStyle = '#e9d5ff';
        ctx.lineWidth = 2;
        ctx.stroke();

        ctx.fillStyle = '#ffffff';
        ctx.font = 'italic 900 18px Impact, "Arial Black", sans-serif';
        ctx.fillText('[ 2 ]   LEVEL 2  //  ALIEN NOS   »', 640, by + 28);
    }

    ctx.restore();
}

// =========================================================================
// LEVEL 1: PS2 CGI HIALEAH WACHINEO / REGGAETON VICTORY PARTY
// =========================================================================

function drawLevel1Victory(ctx, driver, rival, time, playerWon, crashReason, reducedMotion) {
    const id = driver?.id || 'chad';
    const stageImg = ensureImage('stage', 'high');
    const danceImg = ensureImage(`dance_${id}`, 'high');

    const headline = playerWon ? 'YOU WIN!' : `${driver.firstName} WINS!`;
    const subtitle = crashReason === 'CRASH'
        ? 'YOU WRECKED IN TRAFFIC!'
        : crashReason === 'OVERHEAT'
            ? 'YOUR ENGINE OVERHEATED!'
            : `${driver.firstName} SMOKED ${rival?.firstName || 'THE RIVAL'}!`;

    // Reggaeton dembow rhythm (~96 BPM -> 1.6 beats/sec)
    const beatPhase = (time / WACHINEO_STEP_SECONDS);
    const stepFrac = beatPhase - Math.floor(beatPhase);
    // Sharp punchy dembow bass thump at the start of each beat
    const bassThump = reducedMotion ? 0 : Math.pow(Math.max(0, 1 - stepFrac * 2.4), 2);
    const grooveBounce = reducedMotion ? 0 : Math.sin(stepFrac * Math.PI);
    const poseIdx = getWachineoPoseIndex(time, reducedMotion);

    // 1. W 49th St PS2 CGI Victory Stage with gentle camera sway & subwoofer pulse
    const camZoom = reducedMotion ? 1.02 : (1.03 + bassThump * 0.015 + Math.sin(time * 0.65) * 0.012);
    const camPanX = reducedMotion ? 0 : Math.sin(time * 0.55) * 14;
    const camPanY = reducedMotion ? 0 : Math.cos(time * 0.42) * 5;

    ctx.save();
    ctx.fillStyle = '#040712';
    ctx.fillRect(0, 0, 1280, 720);

    ctx.save();
    ctx.translate(640 + camPanX, 360 + camPanY);
    ctx.scale(camZoom, camZoom);
    if (stageImg && stageImg.complete && stageImg.naturalWidth > 0) {
        ctx.drawImage(stageImg, -640, -360, 1280, 720);
    } else {
        const fb = ctx.createLinearGradient(0, -360, 0, 360);
        fb.addColorStop(0, '#070b1e');
        fb.addColorStop(1, '#1a1038');
        ctx.fillStyle = fb;
        ctx.fillRect(-640, -360, 1280, 720);
    }
    ctx.restore();

    // 2. Live pulsing subwoofer bass rings radiating from both open coupe trunks!
    if (!reducedMotion) {
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        const ringR = 26 + stepFrac * 115;
        const ringAlpha = (1 - stepFrac) * 0.45;
        ctx.lineWidth = 3.2;

        // Left blue coupe trunk subwoofers
        ctx.strokeStyle = `rgba(56, 189, 248, ${ringAlpha.toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(124 + camPanX, 424 + camPanY, ringR, 0, Math.PI * 2);
        ctx.stroke();

        // Right red coupe trunk subwoofers
        ctx.strokeStyle = `rgba(232, 121, 249, ${ringAlpha.toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(1148 + camPanX, 424 + camPanY, ringR, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
    }

    // 3. Sweeping Miami club spotlight cones converging on the center dance floor
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const sweepL = reducedMotion ? 0 : Math.sin(time * 1.15) * 65;
    const sweepR = reducedMotion ? 0 : Math.cos(time * 1.05) * 65;

    const coneL = ctx.createLinearGradient(255, 0, 640 + sweepL, 585);
    coneL.addColorStop(0, 'rgba(83, 230, 255, 0.24)');
    coneL.addColorStop(1, 'rgba(83, 230, 255, 0)');
    ctx.fillStyle = coneL;
    ctx.beginPath();
    ctx.moveTo(230, 0); ctx.lineTo(285, 0);
    ctx.lineTo(790 + sweepL, 620); ctx.lineTo(495 + sweepL, 620);
    ctx.closePath();
    ctx.fill();

    const coneR = ctx.createLinearGradient(1025, 0, 640 + sweepR, 585);
    coneR.addColorStop(0, 'rgba(244, 63, 94, 0.22)');
    coneR.addColorStop(1, 'rgba(244, 63, 94, 0)');
    ctx.fillStyle = coneR;
    ctx.beginPath();
    ctx.moveTo(995, 0); ctx.lineTo(1050, 0);
    ctx.lineTo(795 + sweepR, 620); ctx.lineTo(485 + sweepR, 620);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    // Spotlight pool & driver color aura on wet asphalt
    const footY = 582;
    glow(ctx, 640, 410, 420, 420, driver.suitColor || '#38bdf8', 0.30 + bassThump * 0.14);
    glow(ctx, 640, footY - 4, 340, 88, '#ffffff', 0.22 + bassThump * 0.10);

    // 4. Animated 4-pose PS2 CGI Wachineo / Reggaeton Dancer!
    const danceH = 448;
    const danceW = 448;
    const swayX = reducedMotion ? 0 : Math.sin(beatPhase * Math.PI * 0.5) * 9;
    const lean = reducedMotion ? 0 : Math.sin(beatPhase * Math.PI * 0.5) * 0.032;
    // Deep squat (pose 1) widens contact shadow; knee-hop (pose 3) lifts subtly
    const hopLift = reducedMotion ? 0 : (poseIdx === 3 ? -12 * grooveBounce : 0);
    const scaleX = 1 + grooveBounce * 0.024 + bassThump * 0.020;
    const scaleY = 1 - grooveBounce * 0.032 - bassThump * 0.022;

    // Soft feathered contact shadow on the wet checkered asphalt
    const shadowW = poseIdx === 1 ? 142 : (poseIdx === 3 ? 106 : 124);
    ctx.save();
    ctx.translate(640 + swayX, footY - 12);
    ctx.scale(1, 0.16);
    const shGrad = ctx.createRadialGradient(0, 0, 12, 0, 0, shadowW);
    shGrad.addColorStop(0, 'rgba(2, 5, 16, 0.78)');
    shGrad.addColorStop(0.6, 'rgba(2, 5, 16, 0.42)');
    shGrad.addColorStop(1, 'rgba(2, 5, 16, 0)');
    ctx.fillStyle = shGrad;
    ctx.beginPath();
    ctx.arc(0, 0, shadowW, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    if (danceImg && danceImg.complete && danceImg.naturalWidth > 0) {
        const cw = danceImg.naturalWidth / 2;
        const ch = danceImg.naturalHeight / 2;
        const col = poseIdx % 2;
        const row = Math.floor(poseIdx / 2);

        // Wet-asphalt mirrored reflection beneath sneakers!
        ctx.save();
        ctx.translate(640 + swayX, footY - 12);
        ctx.scale(scaleX, -0.34 * scaleY);
        ctx.globalAlpha = 0.20;
        ctx.drawImage(
            danceImg,
            col * cw, row * ch, cw, ch,
            -danceW / 2, -danceH + 14, danceW, danceH
        );
        ctx.restore();

        // Crisp 3D PS2 CGI Wachineo dancer anchored at feet
        ctx.save();
        ctx.translate(640 + swayX, footY + hopLift);
        ctx.rotate(lean);
        ctx.scale(scaleX, scaleY);
        ctx.drawImage(
            danceImg,
            col * cw, row * ch, cw, ch,
            -danceW / 2, -danceH + 14, danceW, danceH
        );
        ctx.restore();
    }

    // 5. Festive Miami neon confetti fluttering gently across the stage
    const confettiColors = ['#fb3469', '#fde047', '#f8fafc', '#53e6ff', driver.suitColor || '#38bdf8'];
    for (let i = 0; i < 64; i++) {
        const cx = ((i * 293) % 1280) + (reducedMotion ? 0 : Math.sin(time * 2.1 + i) * 26);
        const cy = (((i * 151) + (reducedMotion ? 0 : time * (68 + (i % 6) * 14))) % 744) - 12;
        ctx.save();
        ctx.translate(cx, cy);
        ctx.rotate(i + (reducedMotion ? 0 : time * 2.8));
        ctx.fillStyle = confettiColors[i % confettiColors.length];
        ctx.globalAlpha = 0.82;
        const flip = reducedMotion ? 1 : Math.cos(time * 5.2 + i);
        ctx.fillRect(-5, -2.5, 10, 5 * flip);
        ctx.restore();
    }

    // 6. Subtle PS2 scanlines + cinema vignette
    if (!reducedMotion) {
        ctx.fillStyle = getScanlines(ctx);
        ctx.fillRect(0, 0, 1280, 720);
    }
    const vig = ctx.createRadialGradient(640, 360, 320, 640, 360, 780);
    vig.addColorStop(0, 'rgba(0, 0, 0, 0)');
    vig.addColorStop(1, 'rgba(2, 5, 16, 0.52)');
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, 1280, 720);

    // 7. PS2 Chrome Victory Header & Action Bar
    const accent = playerWon ? '#53e6ff' : '#fb3469';
    drawPs2VictoryHeader(ctx, headline, subtitle, accent, time / 0.45);
    drawPs2ActionFooter(ctx, 1, playerWon, accent, clamp(time / 0.55, 0, 1));

    ctx.restore();
}

// =========================================================================
// LEVEL 2: PS2 CGI CONCERNED FLOATING IN PURE EMPTY NOTHINGNESS
// =========================================================================

function drawLevel2VoidEnding(ctx, driver, time, reducedMotion) {
    const id = driver?.id || 'chad';
    const voidImg = ensureImage(`void_${id}`, 'high');
    const fadeIn = easeOutCubic(clamp(time / 1.35, 0, 1));

    ctx.save();

    // 1. Absolute pitch-black cosmic nothingness
    ctx.fillStyle = '#000000';
    ctx.fillRect(0, 0, 1280, 720);

    // Ultra-faint eerie void depth falloff (barely perceptible so it stays stark nothingness)
    const voidBg = ctx.createRadialGradient(640, 365, 20, 640, 365, 420);
    voidBg.addColorStop(0, `rgba(28, 18, 52, ${(0.28 * fadeIn).toFixed(3)})`);
    voidBg.addColorStop(0.55, `rgba(8, 6, 18, ${(0.14 * fadeIn).toFixed(3)})`);
    voidBg.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = voidBg;
    ctx.fillRect(0, 0, 1280, 720);

    // 2. A few lonely distant dust motes drifting silently in zero-G (behind character)
    for (let i = 0; i < 16; i++) {
        const px = ((i * 211 + 83) % 1220) + 30 + (reducedMotion ? 0 : Math.sin(time * 0.28 + i * 1.7) * 18);
        const py = ((i * 139 + 67) % 620) + 50 + (reducedMotion ? 0 : Math.cos(time * 0.22 + i * 2.3) * 14);
        const alpha = (0.08 + (i % 3) * 0.05) * fadeIn;
        ctx.fillStyle = `rgba(210, 222, 255, ${alpha.toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(px, py, 1.0 + (i % 2) * 0.7, 0, Math.PI * 2);
        ctx.fill();
    }

    // 3. One tiny lost white cafecito cup tumbling silently far off in the void for comedic scale!
    if (fadeIn > 0.1) {
        ctx.save();
        const cupX = 278 + (reducedMotion ? 0 : Math.sin(time * 0.34) * 22);
        const cupY = 272 + (reducedMotion ? 0 : Math.cos(time * 0.41) * 18);
        ctx.translate(cupX, cupY);
        ctx.rotate(reducedMotion ? 0.45 : time * 0.38);
        ctx.globalAlpha = 0.55 * fadeIn;
        ctx.fillStyle = '#e2e8f0';
        ctx.beginPath();
        ctx.moveTo(-7, -9); ctx.lineTo(7, -9); ctx.lineTo(5, 9); ctx.lineTo(-5, 9);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#451a03';
        ctx.fillRect(-5, -8, 10, 2.5);
        ctx.restore();
    }

    // 4. Weightlessly drifting, deeply concerned PS2 CGI Meng!
    const floatX = 640 + (reducedMotion ? 0 : Math.sin(time * 0.48) * 18);
    const floatY = 360 + (reducedMotion ? 0 : Math.sin(time * 0.82) * 15);
    const floatRot = reducedMotion ? -0.04 : Math.sin(time * 0.56) * 0.095 - 0.03;
    const floatScale = 1 + (reducedMotion ? 0 : Math.sin(time * 0.38) * 0.018);

    // Subtle cold cosmic rim aura so dark hair/clothes read cleanly against #000000 nothingness
    glow(ctx, floatX, floatY, 340, 340, '#a855f7', 0.14 * fadeIn);

    if (voidImg && voidImg.complete && voidImg.naturalWidth > 0) {
        const size = 408;
        ctx.save();
        ctx.globalAlpha = fadeIn;
        ctx.translate(floatX, floatY);
        ctx.rotate(floatRot);
        ctx.scale(floatScale, floatScale);
        ctx.drawImage(voidImg, -size / 2, -size / 2, size, size);
        ctx.restore();
    }

    // 5. Subtle PS2 CRT scanline texture
    if (!reducedMotion) {
        ctx.fillStyle = getScanlines(ctx);
        ctx.fillRect(0, 0, 1280, 720);
    }

    // 6. Deadpan PS2 subtitle thought floating quietly below him after a beat of silence
    const quoteAlpha = easeOutCubic(clamp((time - 1.15) / 0.85, 0, 1));
    if (quoteAlpha > 0.02) {
        ctx.save();
        ctx.globalAlpha = quoteAlpha;
        ctx.textAlign = 'center';
        ctx.font = 'italic bold 21px "Segoe UI", Arial, sans-serif';
        const line = getVoidLine(id);
        ctx.fillStyle = '#000000';
        ctx.fillText(line, 642, 594);
        ctx.fillStyle = '#e2e8f0';
        ctx.fillText(line, 640, 592);
        ctx.restore();
    }

    // 7. Stark PS2 Victory Header & Action Footer
    drawPs2VictoryHeader(ctx, 'YOU WIN!', 'FLUNG TO 3005 AD  •  LEVEL 3 NEXT', '#fde047', (time - 0.15) / 0.85);
    drawPs2ActionFooter(ctx, 2, true, '#fde047', clamp((time - 0.35) / 0.85, 0, 1));

    ctx.restore();
}

export function drawVictory(ctx, driver, rival, time, playerWon, crashReason, level = 1, reducedMotion = false) {
    if (!driver) return;
    if (level === 2) {
        drawLevel2VoidEnding(ctx, driver, Math.max(0, time), reducedMotion);
    } else {
        drawLevel1Victory(ctx, driver, rival, Math.max(0, time), playerWon, crashReason, reducedMotion);
    }
}
