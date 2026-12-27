// --- cutscenes.js ---
// Early-2000s PlayStation 2 CGI FMV-style animated opening cutscenes for both races.

import { glow } from './lighting.js?v=10';
import { clamp } from './utils.js?v=7';
import {
    createCutscene,
    advanceCutscene,
    nextCutsceneBeat,
    skipCutscene,
    cutsceneHit,
    getCutsceneLines,
    getOutroVoidLine
} from './cutscene-state.js?v=38';

export { createCutscene, advanceCutscene, nextCutsceneBeat, skipCutscene, cutsceneHit };

const ART_FILES = {
    cast: './cutscenes/cast_portraits.webp',
    god: './cutscenes/god_portrait.webp',
    r1_0: './cutscenes/r1_beat0.webp',
    r1_1: './cutscenes/r1_beat1.webp',
    r1_2: './cutscenes/r1_beat2.webp',
    r2_0: './cutscenes/r2_beat0.webp',
    r2_1: './cutscenes/r2_beat1.webp',
    r2_2: './cutscenes/r2_okeechobee.webp',
    r2_outro0: './cutscenes/r2_outro0.webp',
    r2_outro1: './cutscenes/r2_outro1.webp',
    r2_outro2: './cutscenes/r2_outro2.webp'
};

const CAST_CELLS = {
    chad:  [0, 0],
    ricky: [1, 0],
    kyle:  [0, 1],
    alien: [1, 1]
};

const artCache = {};
let scanlinePattern = null;

function ensureImage(key, priority = 'auto') {
    if (artCache[key]) return artCache[key];
    const img = new Image();
    img.decoding = 'async';
    if (priority) img.fetchPriority = priority;
    img.src = new URL(ART_FILES[key], import.meta.url);
    artCache[key] = img;
    img.decode?.().catch(() => {});
    return img;
}

export function loadCutsceneArt(key = 1) {
    ensureImage('cast', 'high');
    if (key === '2_end') {
        ensureImage('god', 'high');
        for (let i = 0; i < 3; i++) ensureImage(`r2_outro${i}`, i === 0 ? 'high' : 'auto');
        return;
    }
    const prefix = key === 2 ? 'r2' : 'r1';
    for (let i = 0; i < 3; i++) ensureImage(`${prefix}_${i}`, i === 0 ? 'high' : 'auto');
}

function easeOutCubic(x) {
    const t = clamp(x, 0, 1);
    return 1 - Math.pow(1 - t, 3);
}

function easeInOutSine(x) {
    const t = clamp(x, 0, 1);
    return -(Math.cos(Math.PI * t) - 1) / 2;
}

function easeOutBack(x) {
    const t = clamp(x, 0, 1);
    const c1 = 1.70158;
    const c3 = c1 + 1;
    return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
}

function getScanlines(ctx) {
    if (scanlinePattern) return scanlinePattern;
    const tile = document.createElement('canvas');
    tile.width = 4;
    tile.height = 4;
    const tctx = tile.getContext('2d');
    tctx.fillStyle = 'rgba(0, 0, 0, 0.14)';
    tctx.fillRect(0, 0, 4, 1);
    tctx.fillStyle = 'rgba(255, 255, 255, 0.02)';
    tctx.fillRect(0, 2, 4, 1);
    scanlinePattern = ctx.createPattern(tile, 'repeat');
    return scanlinePattern;
}

// Draw a PS2 CGI scene plate with slow, smooth 3D camera dolly, pan, tilt, and gentle handheld drift.
function drawCameraPlate(ctx, img, progress, cam, time, reducedMotion) {
    const p = reducedMotion ? 0.5 : easeInOutSine(progress);
    const zoom = reducedMotion ? 1.02 : (cam.s0 + (cam.s1 - cam.s0) * p);
    const panX = reducedMotion ? 0 : (cam.x0 + (cam.x1 - cam.x0) * p);
    const panY = reducedMotion ? (cam.stillY ?? 0) : (cam.y0 + (cam.y1 - cam.y0) * p);
    const rot = reducedMotion ? 0 : ((cam.r0 || 0) + ((cam.r1 || 0) - (cam.r0 || 0)) * p);
    const sway = cam.sway ?? 1.8;
    const swayX = reducedMotion ? 0 : Math.sin(time * 0.72) * sway;
    const swayY = reducedMotion ? 0 : Math.cos(time * 0.54) * sway * 0.65;
    const shake = (!reducedMotion && cam.shake) ? cam.shake : 0;
    const jx = shake ? Math.sin(time * 42) * shake : 0;
    const jy = shake ? Math.cos(time * 37) * shake : 0;

    ctx.save();
    // Clip cleanly inside widescreen cinema letterbox aperture
    ctx.beginPath();
    ctx.rect(0, 56, 1280, 590);
    ctx.clip();

    ctx.translate(640 + panX + swayX + jx, 351 + panY + swayY + jy);
    if (rot) ctx.rotate(rot);
    ctx.scale(zoom, zoom);

    if (img && img.complete && img.naturalWidth > 0) {
        ctx.drawImage(img, -640, -360, 1280, 720);
    } else {
        // Fallback atmospheric gradient while image finishes first-frame decode
        const fb = ctx.createLinearGradient(0, -360, 0, 360);
        fb.addColorStop(0, '#0a0820');
        fb.addColorStop(1, '#1d1035');
        ctx.fillStyle = fb;
        ctx.fillRect(-640, -360, 1280, 720);
    }
    ctx.restore();
}

// Live diagonal Miami rain streaks reflecting neon sky colors.
function drawMiamiRain(ctx, time, count, tint, reducedMotion) {
    if (reducedMotion) return;
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 56, 1280, 590);
    ctx.clip();
    ctx.strokeStyle = tint;
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    for (let i = 0; i < count; i++) {
        const seed = i * 197.3;
        const rx = ((seed * 3.7 + time * 110) % 1420) - 70;
        const ry = 56 + ((seed * 1.9 + time * (410 + (i % 4) * 65)) % 620);
        const len = 16 + (i % 4) * 7;
        ctx.moveTo(rx, ry);
        ctx.lineTo(rx - len * 0.28, ry + len);
    }
    ctx.stroke();
    ctx.restore();
}

// Live volumetric rising smoke/steam puffs for burnout tires and hot cafecito.
function drawSteamPlume(ctx, originX, originY, count, spreadX, riseH, colorRgb, time, speed, reducedMotion) {
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 56, 1280, 590);
    ctx.clip();
    for (let i = 0; i < count; i++) {
        const phase = reducedMotion ? (i / count) : ((time * speed + i / count) % 1);
        const px = originX + Math.sin(i * 2.7 + phase * 5) * spreadX * (0.35 + phase);
        const py = originY - phase * riseH;
        const r = 10 + phase * 38;
        const alpha = Math.sin(phase * Math.PI) * 0.24;
        ctx.fillStyle = `rgba(${colorRgb}, ${alpha.toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(px, py, r, 0, Math.PI * 2);
        ctx.fill();
    }
    ctx.restore();
}

// Live crackling violet/white plasma lightning arc for the alien rocket zap!
function drawLightningArc(ctx, x1, y1, x2, y2, time, seed, reducedMotion) {
    const segs = 7;
    const pts = [{ x: x1, y: y1 }];
    for (let i = 1; i < segs; i++) {
        const frac = i / segs;
        const jitter = reducedMotion ? 10 : Math.sin(time * 24 + i * 4.3 + seed) * 22;
        const perp = Math.cos(time * 19 + i * 2.9 + seed) * 12;
        pts.push({
            x: x1 + (x2 - x1) * frac + perp,
            y: y1 + (y2 - y1) * frac + jitter
        });
    }
    pts.push({ x: x2, y: y2 });

    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    ctx.strokeStyle = 'rgba(192, 38, 211, 0.55)';
    ctx.lineWidth = 11;
    ctx.beginPath();
    pts.forEach((p, idx) => (idx === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
    ctx.stroke();

    ctx.strokeStyle = '#f5d0fe';
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    pts.forEach((p, idx) => (idx === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
    ctx.stroke();
    ctx.restore();
}

// Live anamorphic PS2 lens flare sweep for chrome/gold glints and scene cuts.
function drawAnamorphicFlare(ctx, x, y, width, color, alpha) {
    if (alpha <= 0.01) return;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const g = ctx.createLinearGradient(x - width, y, x + width, y);
    g.addColorStop(0, 'rgba(255,255,255,0)');
    g.addColorStop(0.45, color);
    g.addColorStop(0.5, '#ffffff');
    g.addColorStop(0.55, color);
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.globalAlpha = clamp(alpha, 0, 1);
    ctx.fillStyle = g;
    ctx.fillRect(x - width, y - 3, width * 2, 6);
    ctx.beginPath();
    ctx.arc(x, y, 16, 0, Math.PI * 2);
    ctx.fillStyle = '#ffffff';
    ctx.globalAlpha = clamp(alpha * 0.75, 0, 1);
    ctx.fill();
    ctx.restore();
}

// Early-2000s PS2 beveled chrome title slam (like Midnight Club II / NFS Underground).
function drawPs2TitleSlam(ctx, headline, subtitle, y, accent, pop) {
    if (pop <= 0.02) return;
    const s = easeOutBack(clamp(pop, 0, 1));
    ctx.save();
    ctx.translate(640, y);
    ctx.scale(s, s);

    // Dark slanted glossy backdrop plate
    ctx.beginPath();
    ctx.moveTo(-360, -48); ctx.lineTo(380, -48); ctx.lineTo(350, 52); ctx.lineTo(-390, 52);
    ctx.closePath();
    const bg = ctx.createLinearGradient(-360, -48, 360, 52);
    bg.addColorStop(0, 'rgba(6, 10, 26, 0.86)');
    bg.addColorStop(0.5, 'rgba(14, 22, 48, 0.90)');
    bg.addColorStop(1, 'rgba(6, 10, 26, 0.86)');
    ctx.fillStyle = bg;
    ctx.fill();
    ctx.strokeStyle = accent;
    ctx.lineWidth = 2.5;
    ctx.stroke();

    // Metallic chrome gradient headline
    ctx.textAlign = 'center';
    ctx.font = 'italic 900 50px Impact, "Arial Black", sans-serif';
    const chrome = ctx.createLinearGradient(0, -34, 0, 14);
    chrome.addColorStop(0, '#ffffff');
    chrome.addColorStop(0.48, '#dbeafe');
    chrome.addColorStop(0.52, '#93c5fd');
    chrome.addColorStop(1, '#ffffff');
    ctx.lineWidth = 7;
    ctx.strokeStyle = '#040814';
    ctx.strokeText(headline, 0, 8);
    ctx.fillStyle = chrome;
    ctx.fillText(headline, 0, 8);

    ctx.font = 'italic 900 18px Arial, sans-serif';
    ctx.fillStyle = '#fde047';
    ctx.lineWidth = 4;
    ctx.strokeText(subtitle, 0, 38);
    ctx.fillText(subtitle, 0, 38);

    ctx.restore();
}

// Authentic 2003 PS2 beveled metallic HUD portrait + GTA/Midnight-Club-style cinematic subtitle bar!
function drawPs2DialogueHud(ctx, opts) {
    const {
        speakerId, speakerName, accent, text,
        side = 'left', beatTime = 1, time = 0, reducedMotion = false
    } = opts;
    const pop = clamp(beatTime / 0.55, 0, 1);
    if (pop <= 0.02) return;

    const slide = easeOutCubic(pop);
    const offset = (1 - slide) * (side === 'left' ? -45 : 45);
    const barY = 532;
    const barH = 104;
    const barX = 48;
    const barW = 1184;

    const revealChars = reducedMotion
        ? text.length
        : Math.min(text.length, Math.floor(Math.max(0, beatTime - 0.10) * 42) + 4);
    const isSpeaking = !reducedMotion && revealChars < text.length;

    ctx.save();
    ctx.globalAlpha = clamp(pop * 1.4, 0, 1);

    // Translucent dark-glass PS2 cinematic dialogue plate
    const plateGrad = ctx.createLinearGradient(barX, barY, barX + barW, barY + barH);
    plateGrad.addColorStop(0, 'rgba(5, 10, 24, 0.90)');
    plateGrad.addColorStop(0.5, 'rgba(10, 17, 38, 0.84)');
    plateGrad.addColorStop(1, 'rgba(5, 10, 24, 0.90)');

    ctx.beginPath();
    ctx.moveTo(barX + 16, barY);
    ctx.lineTo(barX + barW, barY);
    ctx.lineTo(barX + barW - 16, barY + barH);
    ctx.lineTo(barX, barY + barH);
    ctx.closePath();
    ctx.fillStyle = plateGrad;
    ctx.fill();

    ctx.strokeStyle = accent;
    ctx.lineWidth = 2.2;
    ctx.stroke();

    // Subtle top chrome reflection strip
    ctx.fillStyle = 'rgba(255, 255, 255, 0.10)';
    ctx.fillRect(barX + 20, barY + 2, barW - 36, 12);

    // Animated 3D PS2 CGI Character Bust Portrait inside metallic HUD box!
    const pSize = 114;
    const px = (side === 'left' ? barX + 16 : barX + barW - pSize - 18) + offset;
    const py = barY - 18;
    const talkBob = reducedMotion
        ? 0
        : (isSpeaking ? Math.sin(time * 8.5) * 1.8 : Math.sin(time * 2.2) * 0.7);

    ctx.save();
    ctx.beginPath();
    ctx.roundRect(px, py + talkBob, pSize, pSize, 10);
    ctx.fillStyle = '#090f20';
    ctx.fill();
    ctx.save();
    ctx.clip();

    const zoomBust = reducedMotion ? 1.04 : 1.04 + Math.sin(time * 2.1) * 0.018;
    const dw = pSize * zoomBust;
    const dh = pSize * zoomBust;
    if (speakerId === 'god') {
        const godImg = ensureImage('god');
        if (godImg.complete && godImg.naturalWidth > 0) {
            ctx.drawImage(
                godImg,
                px - (dw - pSize) / 2, py + talkBob - (dh - pSize) / 2, dw, dh
            );
        }
    } else {
        const atlas = ensureImage('cast');
        const cell = CAST_CELLS[speakerId] || CAST_CELLS.chad;
        if (atlas.complete && atlas.naturalWidth > 0) {
            const cw = atlas.naturalWidth / 2;
            const ch = atlas.naturalHeight / 2;
            ctx.drawImage(
                atlas,
                cell[0] * cw, cell[1] * ch, cw, ch,
                px - (dw - pSize) / 2, py + talkBob - (dh - pSize) / 2, dw, dh
            );
        }
    }

    // Sweeping PS2 glass specular sheen across the portrait card
    if (!reducedMotion) {
        const sx = px + ((time * 52) % (pSize * 2.8)) - pSize * 0.8;
        ctx.fillStyle = 'rgba(255, 255, 255, 0.13)';
        ctx.beginPath();
        ctx.moveTo(sx, py); ctx.lineTo(sx + 24, py);
        ctx.lineTo(sx - 12, py + pSize); ctx.lineTo(sx - 36, py + pSize);
        ctx.closePath();
        ctx.fill();
    }
    ctx.restore();

    // Metallic bevel frame around the 3D portrait
    ctx.strokeStyle = accent;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.roundRect(px, py + talkBob, pSize, pSize, 10);
    ctx.stroke();
    ctx.restore();

    // Speaker Nameplate + Typewriter-Revealed PS2 Subtitle Text
    const textLeft = side === 'left' ? (barX + pSize + 44) : (barX + 38);
    const textMaxW = barW - pSize - 88;
    ctx.textAlign = 'left';

    // Speaker nameplate badge
    ctx.fillStyle = accent;
    ctx.font = 'italic 900 18px Impact, "Arial Black", sans-serif';
    ctx.fillText(speakerName, textLeft, barY + 29);

    // Pulsing "TAP ENTER ▸" badge tucked cleanly in the header row opposite the nameplate
    const promptAlpha = clamp((beatTime - 0.25) / 0.35, 0, 1);
    if (promptAlpha > 0.02) {
        const badgeRight = side === 'left' ? (barX + barW - 28) : (barX + barW - pSize - 38);
        const badgeW = 148;
        const badgeH = 26;
        const bx = badgeRight - badgeW;
        const by = barY + 10;
        const pulse = reducedMotion ? 0.92 : 0.72 + 0.28 * Math.sin(time * 3.8);
        const nudge = reducedMotion ? 0 : Math.sin(time * 4.4) * 2.2;

        ctx.save();
        ctx.globalAlpha = promptAlpha * pulse;
        ctx.fillStyle = 'rgba(15, 23, 42, 0.92)';
        ctx.strokeStyle = accent;
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.roundRect(bx, by, badgeW, badgeH, 6);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = '#ffffff';
        ctx.font = 'italic 900 13px Arial, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('TAP ENTER  ▸', bx + badgeW / 2 + nudge * 0.5, by + 17.5);
        ctx.restore();
    }

    // Classic PS2 yellow/white drop-shadow dialogue subtitle
    const shown = text.slice(0, revealChars);

    ctx.textAlign = 'left';
    ctx.font = 'bold 23px "Segoe UI", Arial, sans-serif';
    const words = shown.split(' ');
    const lines = [];
    let cur = '';
    for (const word of words) {
        const next = cur ? `${cur} ${word}` : word;
        if (ctx.measureText(next).width > textMaxW && cur) {
            lines.push(cur);
            cur = word;
        } else {
            cur = next;
        }
    }
    if (cur) lines.push(cur);

    lines.slice(0, 2).forEach((ln, i) => {
        const ly = barY + 62 + i * 28;
        ctx.fillStyle = '#000000';
        ctx.fillText(ln, textLeft + 2, ly + 2);
        ctx.fillStyle = '#fef08a';
        ctx.fillText(ln, textLeft, ly);
    });

    ctx.restore();
}

// Pulsing PS2 action banner shown beneath the final Title Slam card to launch the next beat.
function drawLaunchPromptBanner(ctx, accent, beatTime, time, reducedMotion, label = 'TAP ENTER TO START RACE  ▸') {
    const pop = clamp((beatTime - 0.35) / 0.40, 0, 1);
    if (pop <= 0.02) return;
    const pulse = reducedMotion ? 1 : 0.78 + 0.22 * Math.sin(time * 3.8);
    const nudge = reducedMotion ? 0 : Math.sin(time * 4.4) * 2.5;
    const w = 384;
    const h = 44;
    const x = 640 - w / 2;
    const y = 576;

    ctx.save();
    ctx.globalAlpha = pop * pulse;
    ctx.beginPath();
    ctx.moveTo(x + 12, y);
    ctx.lineTo(x + w, y);
    ctx.lineTo(x + w - 12, y + h);
    ctx.lineTo(x, y + h);
    ctx.closePath();
    ctx.fillStyle = 'rgba(6, 12, 28, 0.90)';
    ctx.fill();
    ctx.strokeStyle = accent;
    ctx.lineWidth = 2.4;
    ctx.stroke();

    ctx.fillStyle = '#ffffff';
    ctx.font = 'italic 900 20px Impact, "Arial Black", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(label, 640 + nudge * 0.5, y + 29);
    ctx.restore();
}

// Glossy PS2 HUD PIP inset showing the suspicious glowing "RADIO" toggle switch!
function drawRadioSwitchInset(ctx, time, pop, reducedMotion) {
    if (pop <= 0.02) return;
    const s = easeOutBack(clamp(pop, 0, 1));
    ctx.save();
    ctx.translate(168, 178);
    ctx.scale(s, s);

    // Beveled dark-metal PS2 monitor frame
    ctx.fillStyle = 'rgba(8, 12, 28, 0.92)';
    ctx.strokeStyle = '#d946ef';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.roundRect(-114, -74, 228, 148, 10);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#e879f9';
    ctx.font = '900 12px monospace';
    ctx.textAlign = 'center';
    ctx.fillText('DASHBOARD CAM // EXTRA SWITCH', 0, -52);

    // Metallic toggle switch plate + blinking crimson/violet LED rocker
    const blink = reducedMotion ? 1 : 0.65 + 0.35 * Math.sin(time * 6.5);
    ctx.fillStyle = '#334155';
    ctx.fillRect(-32, -38, 64, 58);
    ctx.strokeStyle = '#94a3b8';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(-32, -38, 64, 58);

    glow(ctx, 0, -9, 76, 76, '#f43f5e', 0.55 * blink);
    ctx.fillStyle = '#fb7185';
    ctx.beginPath();
    ctx.roundRect(-12, -28, 24, 38, 5);
    ctx.fill();
    ctx.fillStyle = '#fff1f2';
    ctx.fillRect(-6, -22, 12, 12);

    // Masking-tape label slapped underneath: "RADIO (?)"
    ctx.save();
    ctx.translate(0, 44);
    ctx.rotate(-0.04);
    ctx.fillStyle = '#fef3c7';
    ctx.fillRect(-74, -15, 148, 28);
    ctx.fillStyle = '#0f172a';
    ctx.font = '900 17px Arial, sans-serif';
    ctx.fillText('"RADIO" (?)', 0, 5);
    ctx.restore();

    ctx.restore();
}

// =========================================================================
// PER-STEP PS2 CGI SCENE + LIVE VFX COMPOSITORS
// =========================================================================

function renderRace1Beat(ctx, cs, bt, seg, reducedMotion) {
    const t = cs.t;
    const st = cs.sceneTime;
    const p = clamp(st / 9.5, 0, 1);
    const { rivalTrash, playerClapback } = getCutsceneLines(cs);

    if (seg.scene === 'r1_0') {
        // Step 0: LA VENTANITA 24H — Rival mocks your ride while you sip cafecito!
        const img = ensureImage('r1_0');
        drawCameraPlate(ctx, img, p, {
            s0: 1.02, s1: 1.09, x0: 18, x1: -20, y0: 4, y1: -6, sway: 1.6
        }, t, reducedMotion);

        // Live pulsing coral neon glow over "LA VENTANITA" & headlights
        const neonPulse = reducedMotion ? 0.30 : 0.27 + 0.08 * Math.sin(t * 5.2);
        glow(ctx, 635, 195, 250, 95, '#ff8833', neonPulse);
        glow(ctx, 515, 425, 130, 80, '#60efff', 0.22);
        glow(ctx, 775, 430, 130, 80, '#ff8866', 0.20);

        // Live steaming cafecito wisps rising from Chad's tiny white cup!
        drawSteamPlume(ctx, 412, 232, 7, 14, 72, '255, 245, 230', t, 0.40, reducedMotion);
        drawMiamiRain(ctx, t, 34, 'rgba(186, 230, 253, 0.22)', reducedMotion);

        if (bt > 0.18) {
            drawPs2DialogueHud(ctx, {
                speakerId: cs.aiDriver.id,
                speakerName: cs.aiDriver.fullName,
                accent: cs.aiCar.color,
                text: rivalTrash,
                side: 'right',
                beatTime: bt - 0.18,
                time: t,
                reducedMotion
            });
        }
    } else if (seg.scene === 'r1_1') {
        // Steps 1 & 2: Wet Neon Face-Off Showdown — Player claps back, then Rival accepts the bet!
        const img = ensureImage('r1_1');
        drawCameraPlate(ctx, img, p, {
            s0: 1.03, s1: 1.10, x0: -18, x1: 18, y0: 4, y1: -8, r0: -0.010, r1: 0.006, sway: 1.9
        }, t, reducedMotion);

        drawMiamiRain(ctx, t, 46, 'rgba(196, 224, 255, 0.25)', reducedMotion);
        // Animated specular glint on the gold tooth / sunglasses & neon background flares
        if (!reducedMotion) {
            const flash = Math.max(0, Math.sin(t * 2.4) - 0.4) * 1.4;
            drawAnamorphicFlare(ctx, 522, 260, 120, 'rgba(255, 215, 0, 0.65)', flash * 0.55);
            drawAnamorphicFlare(ctx, 905, 235, 95, 'rgba(255, 90, 130, 0.55)', (1 - flash) * 0.35);
        }

        if (seg.id === 'showdown_clapback') {
            if (bt > 0.14) {
                drawPs2DialogueHud(ctx, {
                    speakerId: cs.playerDriver.id,
                    speakerName: cs.playerDriver.fullName,
                    accent: cs.playerCar.color,
                    text: playerClapback,
                    side: 'left',
                    beatTime: bt - 0.14,
                    time: t,
                    reducedMotion
                });
            }
        } else {
            drawPs2DialogueHud(ctx, {
                speakerId: cs.aiDriver.id,
                speakerName: cs.aiDriver.fullName,
                accent: cs.aiCar.color,
                text: 'BET, BRO! FIRST TO W 20TH AVE — SEE YOU AT THE LIGHT!',
                side: 'right',
                beatTime: bt,
                time: t,
                reducedMotion
            });
        }
    } else {
        // Step 3: W 49th St Midnight Burnout Staging!
        const img = ensureImage('r1_2');
        const revving = bt > 0.45;
        drawCameraPlate(ctx, img, p, {
            s0: 1.02, s1: 1.09, x0: 0, x1: 0, y0: 10, y1: -10,
            sway: 1.3, shake: revving ? 1.5 : 0
        }, t, reducedMotion);

        // Live burnout tire smoke plumes & pulsing exhaust backfire pops!
        drawSteamPlume(ctx, 290, 560, 10, 92, 140, '215, 228, 245', t, 0.55, reducedMotion);
        drawSteamPlume(ctx, 995, 555, 10, 92, 140, '215, 228, 245', t, 0.52, reducedMotion);

        const popL = reducedMotion ? 0.4 : 0.32 + 0.36 * Math.abs(Math.sin(t * 11));
        const popR = reducedMotion ? 0.4 : 0.32 + 0.36 * Math.abs(Math.sin(t * 9.5 + 1.4));
        glow(ctx, 130, 535, 115, 72, '#38bdf8', popL);
        glow(ctx, 285, 540, 125, 76, '#ff8833', popL);
        glow(ctx, 998, 538, 125, 76, '#ff8833', popR);
        glow(ctx, 1170, 532, 115, 72, '#38bdf8', popR);

        // Pulsing red overhead traffic signal glow
        glow(ctx, 675, 102, 75, 75, '#ff1744', 0.45 + 0.14 * Math.sin(t * 3.8));
        glow(ctx, 792, 95, 75, 75, '#ff1744', 0.45 + 0.14 * Math.sin(t * 3.8));

        drawMiamiRain(ctx, t, 36, 'rgba(200, 230, 255, 0.20)', reducedMotion);

        if (bt > 0.25) {
            drawPs2TitleSlam(ctx, 'W 49TH ST SHOWDOWN', 'WATCH THE ENGINE HEAT, MENG!', 215, '#53e6ff', (bt - 0.25) / 0.65);
        }
        drawLaunchPromptBanner(ctx, '#53e6ff', bt, t, reducedMotion);
    }
}

function renderRace2Beat(ctx, cs, bt, seg, reducedMotion) {
    const t = cs.t;
    const st = cs.sceneTime;
    const p = clamp(st / 9.5, 0, 1);

    if (seg.scene === 'r2_0') {
        // Steps 0 & 1: Sketchy 2:14 AM Okeechobee Road "$305 NOS" Deal!
        const img = ensureImage('r2_0');
        drawCameraPlate(ctx, img, p, {
            s0: 1.02, s1: 1.08, x0: -18, x1: 18, y0: 4, y1: -6, sway: 1.5
        }, t, reducedMotion);

        // Flickering overhead amber streetlamp + pulsing purple rocket core
        const lampFlicker = (!reducedMotion && Math.sin(t * 17) > 0.90) ? 0.22 : 0.45;
        glow(ctx, 485, 102, 220, 150, '#fbbf24', lampFlicker);
        const plasmaPulse = reducedMotion ? 0.45 : 0.38 + 0.18 * Math.sin(t * 4.8);
        glow(ctx, 560, 355, 220, 125, '#c026d3', plasmaPulse);
        glow(ctx, 645, 350, 145, 85, '#38bdf8', plasmaPulse * 0.8);

        // Live levitating glowing plasma dust & tiny pebbles rising around the crate!
        if (!reducedMotion) {
            ctx.save();
            ctx.globalCompositeOperation = 'lighter';
            for (let i = 0; i < 16; i++) {
                const phase = (t * 0.25 + i * 0.19) % 1;
                const px = 415 + ((i * 59) % 380) + Math.sin(t * 1.6 + i) * 14;
                const py = 540 - phase * 240;
                const alpha = Math.sin(phase * Math.PI) * 0.72;
                ctx.fillStyle = i % 2 === 0
                    ? `rgba(217, 70, 239, ${alpha.toFixed(2)})`
                    : `rgba(56, 189, 248, ${alpha.toFixed(2)})`;
                ctx.beginPath();
                ctx.arc(px, py, 2 + (i % 3) * 1.4, 0, Math.PI * 2);
                ctx.fill();
            }
            ctx.restore();
        }

        if (seg.id === 'okeechobee_pitch') {
            if (bt > 0.16) {
                drawPs2DialogueHud(ctx, {
                    speakerId: 'alien',
                    speakerName: '"TOTALLY HUMAN" GUY',
                    accent: '#4ade80',
                    text: 'RELAX, MENG. TOTALLY NORMAL HIALEAH NOS. $305 CASH. NO RECEIPT.',
                    side: 'right',
                    beatTime: bt - 0.16,
                    time: t,
                    reducedMotion
                });
            }
        } else {
            drawPs2DialogueHud(ctx, {
                speakerId: cs.playerDriver.id,
                speakerName: cs.playerDriver.fullName,
                accent: cs.playerCar.color,
                text: "SICK DEAL, BRO! WHAT'S THAT EXTRA GLOWING SWITCH DO?",
                side: 'left',
                beatTime: bt,
                time: t,
                reducedMotion
            });
        }
    } else if (seg.scene === 'r2_1') {
        // Step 2: Duct-Tape Roof Installation — harmless upward sparks along the rocket barrel & smooth UFO beam getaway!
        const img = ensureImage('r2_1');
        drawCameraPlate(ctx, img, p, {
            s0: 1.02, s1: 1.08, x0: 12, x1: -16, y0: 4, y1: -6,
            sway: 1.3, shake: 0
        }, t, reducedMotion);

        // Live pulsing green UFO tractor beam light & rising alien particles!
        const beamPulse = reducedMotion ? 0.32 : 0.26 + 0.12 * Math.sin(t * 3.6);
        glow(ctx, 1012, 130, 210, 105, '#4ade80', beamPulse);
        glow(ctx, 1012, 340, 195, 225, '#22c55e', beamPulse * 0.78);
        glow(ctx, 1012, 505, 165, 42, '#4ade80', beamPulse * 0.75);
        if (!reducedMotion) {
            ctx.save();
            ctx.globalCompositeOperation = 'lighter';
            for (let i = 0; i < 14; i++) {
                const ph = (t * 0.38 + i / 14) % 1;
                const gx = 945 + ((i * 47) % 135);
                const gy = 505 - ph * 340;
                ctx.fillStyle = `rgba(134, 239, 172, ${(Math.sin(ph * Math.PI) * 0.70).toFixed(2)})`;
                ctx.beginPath();
                ctx.arc(gx, gy, 2.2 + (i % 3) * 0.9, 0, Math.PI * 2);
                ctx.fill();
            }
            ctx.restore();
        }

        // Harmless glowing violet/cyan core pulse & rising electric sparks shooting UP from the rocket barrel only!
        const corePulse = reducedMotion ? 0.30 : 0.24 + 0.12 * Math.sin(t * 4.4);
        glow(ctx, 485, 250, 175, 95, '#c026d3', corePulse);
        glow(ctx, 370, 255, 115, 75, '#38bdf8', corePulse * 0.78);

        if (!reducedMotion) {
            const arcCycle = Math.sin(t * 2.1);
            if (arcCycle > 0.35) {
                drawLightningArc(ctx, 465, 200, 495, 128, t, 1.4, false);
            }
            if (Math.sin(t * 1.7 + 2.1) > 0.45) {
                drawLightningArc(ctx, 412, 206, 352, 138, t, 4.8, false);
            }
            // Tiny drifting cyan/violet spark motes rising cleanly off the booster housing
            ctx.save();
            ctx.globalCompositeOperation = 'lighter';
            for (let i = 0; i < 14; i++) {
                const sp = (t * 0.52 + i * 0.17) % 1;
                const sx = 395 + ((i * 37) % 190) + Math.sin(t * 2.8 + i) * 14;
                const sy = 240 - sp * 135;
                const sa = Math.sin(sp * Math.PI) * 0.78;
                ctx.fillStyle = i % 2 === 0
                    ? `rgba(232, 121, 249, ${sa.toFixed(2)})`
                    : `rgba(56, 189, 248, ${sa.toFixed(2)})`;
                ctx.beginPath();
                ctx.arc(sx, sy, 1.6 + (i % 3) * 0.9, 0, Math.PI * 2);
                ctx.fill();
            }
            ctx.restore();
        }

        // Beveled PS2 PIP monitor showing the sketchy "RADIO (?)" toggle switch
        if (bt > 0.35) {
            drawRadioSwitchInset(ctx, t, (bt - 0.35) / 0.55, reducedMotion);
        }

        if (bt > 0.20) {
            drawPs2DialogueHud(ctx, {
                speakerId: 'alien',
                speakerName: '"TOTALLY HUMAN" GUY',
                accent: '#4ade80',
                text: "PRETTY SURE THAT'S FOR THE RADIO, MENG! NO REFUNDS! PEACE!",
                side: 'right',
                beatTime: bt - 0.20,
                time: t,
                reducedMotion
            });
        }
    } else {
        // Steps 3, 4 & 5: Okeechobee Road Drag Strip Shock -> Player Smirk -> ALIEN NOS Slam!
        const img = ensureImage('r2_2');
        const isTitleSlam = seg.id === 'alien_title_slam';
        drawCameraPlate(ctx, img, p, {
            s0: 1.01, s1: 1.055, x0: 0, x1: -20, y0: 62, y1: 71, stillY: 64,
            sway: 1.4, shake: isTitleSlam ? 1.6 : 0
        }, t, reducedMotion);

        // Live pulsing cyan/violet plasma plume roaring from the duct-taped roof rocket!
        const flame = reducedMotion ? 0.50 : 0.44 + 0.24 * Math.sin(t * 11);
        glow(ctx, 555, 200, 159, 80, '#c026d3', flame);
        glow(ctx, 538, 199, 114, 58, '#38bdf8', flame * 0.9);
        drawSteamPlume(ctx, 590, 206, 8, 55, 90, '216, 180, 254', t, 0.65, reducedMotion);
        drawMiamiRain(ctx, t, 40, 'rgba(216, 180, 254, 0.22)', reducedMotion);

        if (seg.id === 'alien_rival_shock') {
            if (bt > 0.14) {
                drawPs2DialogueHud(ctx, {
                    speakerId: cs.aiDriver.id,
                    speakerName: cs.aiDriver.fullName,
                    accent: cs.aiCar.color,
                    text: 'BRO... IS THAT A WHOLE ROCKET DUCT-TAPED TO YOUR ROOF?!',
                    side: 'right',
                    beatTime: bt - 0.14,
                    time: t,
                    reducedMotion
                });
            }
        } else if (seg.id === 'alien_player_smug') {
            drawPs2DialogueHud(ctx, {
                speakerId: cs.playerDriver.id,
                speakerName: cs.playerDriver.fullName,
                accent: cs.playerCar.color,
                text: "RELAX MENG, IT'S JUST NOS! WATCH THIS!",
                side: 'left',
                beatTime: bt,
                time: t,
                reducedMotion
            });
        } else {
            drawPs2TitleSlam(ctx, 'ALIEN NOS', 'TAP SHIFT ON OKEECHOBEE RD!', 230, '#d946ef', bt / 0.65);
            drawLaunchPromptBanner(ctx, '#d946ef', bt, t, reducedMotion);
        }
    }
}

function renderRace2OutroBeat(ctx, cs, bt, seg, reducedMotion) {
    const t = cs.t;
    const st = cs.sceneTime;
    const p = clamp(st / 9.5, 0, 1);

    if (seg.scene === 'r2_outro0') {
        // Step 0: Lost in pitch-black space-time void — zero bars, no W 49th St.
        const img = ensureImage('r2_outro0');
        drawCameraPlate(ctx, img, p, {
            s0: 1.01, s1: 1.07, x0: 10, x1: -12, y0: 4, y1: -5, r0: -0.006, r1: 0.006, sway: 2.6
        }, t, reducedMotion);

        // Cold sparse cosmic dust motes drifting in zero-G
        if (!reducedMotion) {
            ctx.save();
            for (let i = 0; i < 20; i++) {
                const dx = ((i * 197 + 41) % 1220) + 30 + Math.sin(t * 0.32 + i * 1.9) * 18;
                const dy = 70 + ((i * 131 + 29) % 520) + Math.cos(t * 0.26 + i * 1.4) * 14;
                const da = 0.14 + (i % 3) * 0.08 + Math.sin(t * 1.1 + i) * 0.06;
                ctx.fillStyle = `rgba(216, 224, 255, ${clamp(da, 0, 0.45).toFixed(2)})`;
                ctx.beginPath();
                ctx.arc(dx, dy, 1.0 + (i % 2) * 0.7, 0, Math.PI * 2);
                ctx.fill();
            }
            ctx.restore();
        }

        // Faint lingering smoke puff drifting off the burnt-out roof rocket
        drawSteamPlume(ctx, 792, 238, 6, 36, 95, '165, 175, 200', t, 0.24, reducedMotion);

        if (bt > 0.20) {
            drawPs2DialogueHud(ctx, {
                speakerId: cs.playerDriver.id,
                speakerName: cs.playerDriver.fullName,
                accent: '#c084fc',
                text: getOutroVoidLine(cs.playerDriver.id),
                side: 'left',
                beatTime: bt - 0.20,
                time: t,
                reducedMotion
            });
        }
    } else if (seg.scene === 'r2_outro1') {
        // Steps 1 & 2: Heavenly rift opens — God finds the Meng and scolds him back to Hialeah!
        const img = ensureImage('r2_outro1');
        drawCameraPlate(ctx, img, p, {
            s0: 1.02, s1: 1.08, x0: -14, x1: 14, y0: 4, y1: -6, sway: 1.4
        }, t, reducedMotion);

        // Live golden heavenly god-rays & floating stardust motes
        const haloPulse = reducedMotion ? 0.36 : 0.32 + 0.12 * Math.sin(t * 2.8);
        glow(ctx, 895, 145, 250, 95, '#fde047', haloPulse);
        if (!reducedMotion) {
            ctx.save();
            ctx.globalCompositeOperation = 'lighter';
            ctx.beginPath();
            ctx.rect(0, 56, 1280, 590);
            ctx.clip();
            const rayGrad = ctx.createLinearGradient(1120, 90, 260, 580);
            rayGrad.addColorStop(0, 'rgba(253, 224, 71, 0.18)');
            rayGrad.addColorStop(0.55, 'rgba(253, 224, 71, 0.06)');
            rayGrad.addColorStop(1, 'rgba(253, 224, 71, 0)');
            ctx.fillStyle = rayGrad;
            const drift = Math.sin(t * 0.7) * 28;
            ctx.beginPath();
            ctx.moveTo(980, 56); ctx.lineTo(1280, 56);
            ctx.lineTo(540 + drift, 646); ctx.lineTo(200 + drift, 646);
            ctx.closePath();
            ctx.fill();

            for (let i = 0; i < 18; i++) {
                const ph = (t * 0.18 + i / 18) % 1;
                const sx = 320 + ((i * 67) % 860) + Math.sin(t * 1.1 + i) * 16;
                const sy = 620 - ph * 540;
                const sa = Math.sin(ph * Math.PI) * 0.65;
                ctx.fillStyle = `rgba(254, 240, 138, ${sa.toFixed(2)})`;
                ctx.beginPath();
                ctx.arc(sx, sy, 1.5 + (i % 3) * 0.85, 0, Math.PI * 2);
                ctx.fill();
            }
            ctx.restore();
        }

        if (seg.id === 'god_arrives') {
            if (bt > 0.16) {
                drawPs2DialogueHud(ctx, {
                    speakerId: 'god',
                    speakerName: 'THE ALMIGHTY',
                    accent: '#fde047',
                    text: "WAIT A MINUTE—YOU'RE NOT EVEN SUPPOSED TO EXIST YET, MENG! GET BACK TO HIALEAH!",
                    side: 'right',
                    beatTime: bt - 0.16,
                    time: t,
                    reducedMotion
                });
            }
        } else {
            drawPs2DialogueHud(ctx, {
                speakerId: cs.playerDriver.id,
                speakerName: cs.playerDriver.fullName,
                accent: cs.playerCar.color,
                text: "MY BAD, BIG GUY! IT'S A $305 NOS KIT — CAN YOU TOSS ME BACK BY W 49TH ST?",
                side: 'left',
                beatTime: bt,
                time: t,
                reducedMotion
            });
        }
    } else {
        // Steps 3 & 4: God flings him way too hard past 2026 into Year 3005 Robot Takeover!
        const img = ensureImage('r2_outro2');
        const isTitleSlam = seg.id === 'robot_future_slam';
        drawCameraPlate(ctx, img, p, {
            s0: 1.02, s1: 1.09, x0: 18, x1: -20, y0: 4, y1: -6, sway: 1.5, shake: 0
        }, t, reducedMotion);

        // Pulsing neon glows on the robot megacity & vortex core
        const vortexPulse = reducedMotion ? 0.34 : 0.28 + 0.14 * Math.sin(t * 4.0);
        glow(ctx, 610, 355, 220, 170, '#fde047', vortexPulse * 0.65);
        glow(ctx, 1020, 290, 180, 130, '#ff2255', vortexPulse * 0.55);
        glow(ctx, 1140, 260, 150, 130, '#38bdf8', vortexPulse * 0.52);

        // Streaming left-to-right golden-magenta warp streaks
        if (!reducedMotion) {
            ctx.save();
            ctx.globalCompositeOperation = 'lighter';
            ctx.beginPath();
            ctx.rect(0, 56, 1280, 590);
            ctx.clip();
            for (let i = 0; i < 16; i++) {
                const sp = (t * 0.85 + i * 0.13) % 1;
                const sx = 320 + sp * 780;
                const sy = 190 + ((i * 53) % 340);
                const len = 36 + (i % 4) * 18;
                const alpha = Math.sin(sp * Math.PI) * 0.55;
                ctx.strokeStyle = i % 2 === 0
                    ? `rgba(253, 224, 71, ${alpha.toFixed(2)})`
                    : `rgba(232, 121, 249, ${alpha.toFixed(2)})`;
                ctx.lineWidth = 2;
                ctx.beginPath();
                ctx.moveTo(sx, sy);
                ctx.lineTo(sx + len, sy - 6);
                ctx.stroke();
            }
            ctx.restore();
        }

        if (seg.id === 'god_fling') {
            if (bt > 0.14) {
                drawPs2DialogueHud(ctx, {
                    speakerId: 'god',
                    speakerName: 'THE ALMIGHTY',
                    accent: '#fde047',
                    text: "HOLD ONTO YOUR CAFECITO, MENG—OH. WHOOPS... PUT WAY TOO MUCH MUSTARD ON THAT THROW.",
                    side: 'left',
                    beatTime: bt - 0.14,
                    time: t,
                    reducedMotion
                });
            }
        } else {
            drawPs2TitleSlam(ctx, 'YEAR 3005: ROBOTS RULE', 'NEXT: LEVEL 3 — BACK TO THE FUTURE!', 225, '#fde047', bt / 0.65);
            drawLaunchPromptBanner(ctx, '#fde047', bt, t, reducedMotion, 'TAP ENTER TO CONTINUE  ▸');
        }
    }
}

// =========================================================================
// MAIN PS2 CGI CUTSCENE RENDERER + LETTERBOX CHROME & SKIP/NEXT CONTROLS
// =========================================================================

export function drawCutscene(ctx, cs, reducedMotion = false) {
    if (!cs) return;
    const isEnding = cs.mode === 'ending';
    loadCutsceneArt(cs.id || cs.level);

    const seg = cs.timeline[cs.beatIndex] || cs.timeline[0];
    const bt = cs.beatTime;
    const st = cs.sceneTime;
    const isLastStep = cs.beatIndex === cs.timeline.length - 1;

    ctx.save();
    ctx.fillStyle = '#040712';
    ctx.fillRect(0, 0, 1280, 720);

    // 1. Render PS2 CGI scene plate + real-time 60fps Canvas VFX + PS2 dialogue HUD
    if (cs.id === '2_end') renderRace2OutroBeat(ctx, cs, bt, seg, reducedMotion);
    else if (cs.level === 2) renderRace2Beat(ctx, cs, bt, seg, reducedMotion);
    else renderRace1Beat(ctx, cs, bt, seg, reducedMotion);

    // 2. Subtle PS2 FMV CRT scanline sheen + soft widescreen vignette
    if (!reducedMotion) {
        ctx.fillStyle = getScanlines(ctx);
        ctx.fillRect(0, 56, 1280, 590);
    }

    const vig = ctx.createRadialGradient(640, 351, 290, 640, 351, 760);
    vig.addColorStop(0, 'rgba(0, 0, 0, 0)');
    vig.addColorStop(1, 'rgba(2, 5, 16, 0.56)');
    ctx.fillStyle = vig;
    ctx.fillRect(0, 56, 1280, 590);

    // 3. Smooth cinematic flash/fade ONLY on actual scene camera cuts (not same-scene dialogue handoffs)
    if (st < 0.42) {
        const fade = 1 - st / 0.42;
        ctx.fillStyle = `rgba(4, 7, 18, ${(fade * 0.85).toFixed(2)})`;
        ctx.fillRect(0, 56, 1280, 590);
        if (!reducedMotion && cs.beatIndex > 0) {
            drawAnamorphicFlare(ctx, 640, 351, 560, isEnding ? '#fde047' : (cs.level === 2 ? '#d946ef' : '#38bdf8'), fade * 0.65);
        }
    }

    // 4. Glossy PS2 Widescreen Letterbox Cinema Bars
    ctx.fillStyle = '#040712';
    ctx.fillRect(0, 0, 1280, 58);
    ctx.fillRect(0, 646, 1280, 74);

    const accent = isEnding ? '#fde047' : (cs.level === 2 ? '#c084fc' : '#53e6ff');
    ctx.fillStyle = accent;
    ctx.fillRect(0, 56, 1280, 2);
    ctx.fillRect(0, 646, 1280, 2);

    // Top bar: Level tag, scene title & manual step indicator
    ctx.textAlign = 'left';
    ctx.fillStyle = accent;
    ctx.font = '900 15px Arial, sans-serif';
    ctx.fillText(
        isEnding
            ? 'LEVEL 02  //  ENDING'
            : (cs.level === 2 ? 'LEVEL 02  //  ALIEN NOS' : 'LEVEL 01  //  STREET RACING'),
        36,
        35
    );

    ctx.textAlign = 'center';
    ctx.fillStyle = '#f8fafc';
    ctx.font = 'italic 900 19px Arial, sans-serif';
    ctx.fillText(seg.title, 640, 36);

    const totalSteps = cs.timeline.length;
    ctx.textAlign = 'right';
    ctx.fillStyle = '#94a3b8';
    ctx.font = 'bold 14px monospace';
    ctx.fillText(`${cs.beatIndex + 1}/${totalSteps}`, 1006, 34);

    const stripX = 1018;
    const stripW = 226;
    const gap = totalSteps > 4 ? 7 : 9;
    const pillW = (stripW - gap * (totalSteps - 1)) / totalSteps;
    const activePulse = reducedMotion ? 1 : 0.72 + 0.28 * Math.sin(cs.t * 3.8);

    for (let i = 0; i < totalSteps; i++) {
        const bx = stripX + i * (pillW + gap);
        ctx.fillStyle = '#1e293b';
        ctx.beginPath();
        ctx.roundRect(bx, 24, pillW, 10, 5);
        ctx.fill();

        if (i < cs.beatIndex) {
            ctx.fillStyle = accent;
            ctx.globalAlpha = 0.55;
            ctx.beginPath();
            ctx.roundRect(bx, 24, pillW, 10, 5);
            ctx.fill();
            ctx.globalAlpha = 1;
        } else if (i === cs.beatIndex) {
            ctx.fillStyle = accent;
            ctx.beginPath();
            ctx.roundRect(bx, 24, pillW, 10, 5);
            ctx.fill();
            ctx.fillStyle = `rgba(255, 255, 255, ${(0.55 * activePulse).toFixed(2)})`;
            ctx.beginPath();
            ctx.roundRect(bx + 2, 26, pillW - 4, 6, 3);
            ctx.fill();
        }
    }

    // Bottom-left GARAGE button
    ctx.fillStyle = '#0d1528';
    ctx.strokeStyle = '#64748b';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.roundRect(34, 658, 168, 42, 6);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#e2e8f0';
    ctx.font = 'bold 15px Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('ESC   GARAGE', 118, 684);

    // Bottom center prompt
    ctx.fillStyle = '#e2e8f0';
    ctx.font = 'bold 15px Arial, sans-serif';
    ctx.fillText(
        isLastStep
            ? (isEnding ? 'TAP ENTER / SPACE / CLICK: CONTINUE' : 'TAP ENTER / SPACE / CLICK: START RACE')
            : 'TAP ENTER / SPACE / CLICK: NEXT',
        512,
        684
    );

    // Bottom-right SKIP button (cleanly left of the #music toggle)
    const skipGrad = ctx.createLinearGradient(822, 658, 1014, 700);
    if (isEnding) {
        skipGrad.addColorStop(0, '#ca8a04');
        skipGrad.addColorStop(1, '#713f12');
    } else if (cs.level === 2) {
        skipGrad.addColorStop(0, '#9333ea');
        skipGrad.addColorStop(1, '#4c1d95');
    } else {
        skipGrad.addColorStop(0, '#ed1559');
        skipGrad.addColorStop(1, '#991b1b');
    }
    ctx.fillStyle = skipGrad;
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.roundRect(822, 658, 192, 42, 6);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.font = 'italic 900 18px Impact, "Arial Black", sans-serif';
    ctx.fillText(isEnding ? 'SKIP TO SUMMARY  »' : 'SKIP TO RACE  »', 918, 685);

    ctx.restore();
}
