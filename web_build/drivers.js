// --- drivers.js ---
// Expressive driver renderer with PS2 3D CGI crash sprite sheets and vector fallbacks.

const CRASH_FILES = {
    chad: './cutscenes/crash_chad.webp',
    ricky: './cutscenes/crash_ricky.webp'
};

const crashCache = {};

function getCrashImage(driverId) {
    const id = driverId && CRASH_FILES[driverId] ? driverId : 'chad';
    if (crashCache[id]) return crashCache[id];
    if (typeof Image === 'undefined') return null;
    const img = new Image();
    img.decoding = 'async';
    img.src = new URL(CRASH_FILES[id], import.meta.url);
    crashCache[id] = img;
    img.decode?.().catch(() => {});
    return img;
}

export function loadCrashArt() {
    getCrashImage('chad');
    getCrashImage('ricky');
}

function drawGlintStar(ctx, sx, sy, radius, rot, alpha = 1) {
    ctx.save();
    ctx.translate(sx, sy);
    ctx.rotate(rot);
    ctx.globalAlpha = alpha;
    ctx.globalCompositeOperation = 'lighter';
    const g = ctx.createRadialGradient(0, 0, 0, 0, 0, radius * 1.4);
    g.addColorStop(0, '#fffbeb');
    g.addColorStop(0.35, 'rgba(253, 224, 71, 0.85)');
    g.addColorStop(1, 'rgba(253, 224, 71, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, 0, radius * 1.4, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    for (let i = 0; i < 8; i++) {
        const r = i % 2 === 0 ? radius * 1.15 : radius * 0.28;
        const a = (i / 8) * Math.PI * 2;
        if (i === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
        else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    ctx.closePath();
    ctx.fill();
    ctx.restore();
}

function drawStar(ctx, sx, sy, outerR, innerR, rot) {
    ctx.save();
    ctx.translate(sx, sy);
    ctx.rotate(rot);
    ctx.beginPath();
    for (let i = 0; i < 10; i++) {
        const r = i % 2 === 0 ? outerR : innerR;
        const a = (i / 10) * Math.PI * 2 - Math.PI / 2;
        if (i === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
        else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    ctx.closePath();
    ctx.fillStyle = "#ffe600";
    ctx.fill();
    ctx.strokeStyle = "#b45309";
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.restore();
}

function drawDizzySpiral(ctx, ex, ey, maxR, spinAngle, dir) {
    ctx.strokeStyle = "#111";
    ctx.lineWidth = 3;
    ctx.beginPath();
    const turns = 2.6;
    const steps = 36;
    for (let i = 0; i <= steps; i++) {
        const frac = i / steps;
        const r = frac * maxR;
        const a = spinAngle * dir + frac * Math.PI * 2 * turns * dir;
        const px = ex + Math.cos(a) * r;
        const py = ey + Math.sin(a) * r;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
    }
    ctx.stroke();
}

function drawHairBack(ctx, driver, radiusX, radiusY, isMussed = false) {
    if (driver.hairStyle === "frosted_spikes") {
        // Tall glossy dark gel-spikes with bleached blonde frosted tips!
        const spikes = 11;
        ctx.fillStyle = "#1c1917";
        ctx.strokeStyle = "#09090b";
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        for (let i = 0; i <= spikes; i++) {
            const a = Math.PI * 0.92 + (i / spikes) * Math.PI * 1.16;
            const tall = (i % 2 === 0) ? (isMussed ? 1.50 : 1.46) : 1.04;
            const sx = Math.cos(a) * radiusX * tall;
            const sy = -radiusY * 0.14 + Math.sin(a) * radiusY * tall * 1.06;
            if (i === 0) ctx.moveTo(sx, sy);
            else ctx.lineTo(sx, sy);
        }
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        // Bleached blonde frosted tips on each tall spike!
        ctx.fillStyle = "#fef08a";
        ctx.strokeStyle = "#ca8a04";
        ctx.lineWidth = 1.4;
        for (let i = 0; i <= spikes; i += 2) {
            const a = Math.PI * 0.92 + (i / spikes) * Math.PI * 1.16;
            const tipX = Math.cos(a) * radiusX * (isMussed ? 1.50 : 1.46);
            const tipY = -radiusY * 0.14 + Math.sin(a) * radiusY * (isMussed ? 1.50 : 1.46) * 1.06;
            const midR = 1.18;
            const b1x = Math.cos(a - 0.11) * radiusX * midR;
            const b1y = -radiusY * 0.14 + Math.sin(a - 0.11) * radiusY * midR * 1.06;
            const b2x = Math.cos(a + 0.11) * radiusX * midR;
            const b2y = -radiusY * 0.14 + Math.sin(a + 0.11) * radiusY * midR * 1.06;
            ctx.beginPath();
            ctx.moveTo(tipX, tipY);
            ctx.lineTo(b1x, b1y);
            ctx.lineTo(b2x, b2y);
            ctx.closePath();
            ctx.fill();
            ctx.stroke();
        }
    } else if (driver.hairStyle === "greasy_pompadour") {
        // Huge slicked-back greasy Miami blowout / pompadour!
        ctx.fillStyle = "#141418";
        ctx.strokeStyle = "#000";
        ctx.lineWidth = 2.8;
        ctx.beginPath();
        ctx.moveTo(-radiusX * 0.98, -radiusY * 0.1);
        ctx.bezierCurveTo(
            -radiusX * 1.18, -radiusY * 1.28,
            -radiusX * 0.25, -radiusY * 1.56,
            radiusX * 0.45, -radiusY * 1.40
        );
        ctx.bezierCurveTo(
            radiusX * 1.24, -radiusY * 1.16,
            radiusX * 1.12, -radiusY * 0.35,
            radiusX * 0.98, -radiusY * 0.08
        );
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        // Glossy wet hair-gel shine streaks!
        ctx.strokeStyle = "rgba(255, 255, 255, 0.34)";
        ctx.lineWidth = 4.5;
        ctx.lineCap = "round";
        ctx.beginPath();
        ctx.moveTo(-radiusX * 0.56, -radiusY * 0.98);
        ctx.quadraticCurveTo(-radiusX * 0.05, -radiusY * 1.26, radiusX * 0.46, -radiusY * 1.04);
        ctx.stroke();

        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.moveTo(-radiusX * 0.35, -radiusY * 0.80);
        ctx.quadraticCurveTo(radiusX * 0.08, -radiusY * 1.02, radiusX * 0.55, -radiusY * 0.82);
        ctx.stroke();

        // If mussed (splatted!), a funny loose greasy curl hangs over his forehead!
        if (isMussed) {
            ctx.strokeStyle = "#141418";
            ctx.lineWidth = 6.5;
            ctx.beginPath();
            ctx.moveTo(radiusX * 0.1, -radiusY * 0.82);
            ctx.quadraticCurveTo(radiusX * 0.32, -radiusY * 0.52, radiusX * 0.06, -radiusY * 0.40);
            ctx.stroke();
        }
    } else {
        // Kyle: messy skater/tuner hair (on menu he wears a backwards cap over it; on splat the cap flew off!)
        const tufts = 13;
        ctx.fillStyle = "#5c3a21";
        ctx.strokeStyle = "#29180d";
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        for (let i = 0; i <= tufts; i++) {
            const a = Math.PI * 0.88 + (i / tufts) * Math.PI * 1.24;
            const rMult = (i % 2 === 0) ? (isMussed ? 1.38 : 1.18) : 0.98;
            const sx = Math.cos(a) * radiusX * rMult;
            const sy = -radiusY * 0.1 + Math.sin(a) * radiusY * rMult;
            if (i === 0) ctx.moveTo(sx, sy);
            else ctx.lineTo(sx, sy);
        }
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
    }
}

function drawBackwardsCap(ctx, radiusX, radiusY) {
    // Iconic backwards neon-green & black flat-brim snapback cap!
    ctx.save();
    // Sideways-jutting flat brim sticking out the back/right
    ctx.fillStyle = "#00cc44";
    ctx.strokeStyle = "#0a0a0a";
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.roundRect(radiusX * 0.55, -radiusY * 0.72, radiusX * 0.78, radiusY * 0.28, 6);
    ctx.fill();
    ctx.stroke();

    // Shiny gold holographic flat-brim sticker (never peeled off!)
    ctx.fillStyle = "#ffd700";
    ctx.beginPath();
    ctx.arc(radiusX * 1.06, -radiusY * 0.58, radiusX * 0.11, 0, Math.PI * 2);
    ctx.fill();

    // Main black cap crown
    ctx.fillStyle = "#18181b";
    ctx.beginPath();
    ctx.arc(0, -radiusY * 0.44, radiusX * 0.98, Math.PI * 1.02, Math.PI * 1.98);
    ctx.lineTo(radiusX * 0.96, -radiusY * 0.42);
    ctx.lineTo(-radiusX * 0.96, -radiusY * 0.42);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Neon-green snapback forehead cutout arch + plastic snaps in front (since it's worn backwards!)
    ctx.fillStyle = "#00cc44";
    ctx.fillRect(-radiusX * 0.98, -radiusY * 0.52, radiusX * 1.96, radiusY * 0.14);
    ctx.fillStyle = "#5c3a21"; // Hair peeking through the backwards snapback hole
    ctx.beginPath();
    ctx.arc(0, -radiusY * 0.48, radiusX * 0.28, Math.PI, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "#111";
    ctx.lineWidth = 2;
    ctx.stroke();

    // Neon energy-claw marks on the side of the cap
    ctx.strokeStyle = "#39ff14";
    ctx.lineWidth = 3;
    ctx.lineCap = "round";
    for (const ox of [-0.55, -0.40, -0.25]) {
        ctx.beginPath();
        ctx.moveTo(radiusX * ox, -radiusY * 0.95);
        ctx.lineTo(radiusX * (ox - 0.05), -radiusY * 0.62);
        ctx.stroke();
    }
    ctx.restore();
}

function drawFacialHairAndDetails(ctx, driver, rx, ry) {
    // Facial hair
    if (driver.facialHair === "chinstrap") {
        // Razor-thin douchey pencil chinstrap beard hugging the jawline!
        ctx.strokeStyle = "#1c1917";
        ctx.lineWidth = Math.max(3, rx * 0.09);
        ctx.lineCap = "round";
        ctx.beginPath();
        ctx.arc(0, ry * 0.06, rx * 0.90, Math.PI * 0.16, Math.PI * 0.84);
        ctx.stroke();
    } else if (driver.facialHair === "pencil_stache") {
        // Thin groomed club-promoter pencil mustache + neat chin goatee!
        ctx.strokeStyle = "#141418";
        ctx.lineWidth = Math.max(2.6, rx * 0.065);
        ctx.lineCap = "round";
        ctx.beginPath();
        ctx.moveTo(-rx * 0.34, ry * 0.30);
        ctx.quadraticCurveTo(-rx * 0.14, ry * 0.22, -rx * 0.02, ry * 0.27);
        ctx.moveTo(rx * 0.34, ry * 0.30);
        ctx.quadraticCurveTo(rx * 0.14, ry * 0.22, rx * 0.02, ry * 0.27);
        ctx.stroke();

        // Chin goatee triangle
        ctx.fillStyle = "#141418";
        ctx.beginPath();
        ctx.moveTo(-rx * 0.16, ry * 0.72);
        ctx.lineTo(rx * 0.16, ry * 0.72);
        ctx.lineTo(0, ry * 0.94);
        ctx.closePath();
        ctx.fill();
    } else if (driver.facialHair === "soul_patch") {
        // Classic bro soul patch under lower lip!
        ctx.fillStyle = "#4a2e19";
        ctx.beginPath();
        ctx.moveTo(-rx * 0.12, ry * 0.66);
        ctx.lineTo(rx * 0.12, ry * 0.66);
        ctx.lineTo(0, ry * 0.88);
        ctx.closePath();
        ctx.fill();
    }

    // Cheek band-aid (Kyle)
    if (driver.hasBandAid) {
        ctx.save();
        ctx.translate(rx * 0.48, ry * 0.20);
        ctx.rotate(-0.22);
        ctx.fillStyle = "#f5d0a9";
        ctx.strokeStyle = "#a16207";
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.roundRect(-rx * 0.18, -ry * 0.07, rx * 0.36, ry * 0.14, 3);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = "#fef3c7";
        ctx.fillRect(-rx * 0.06, -ry * 0.05, rx * 0.12, ry * 0.10);
        ctx.restore();
    }

    // Gold hoop earring + Bluetooth earpiece (Ricky)
    if (driver.hasEarring) {
        // Chunky gold hoop on left ear
        ctx.strokeStyle = "#ffd700";
        ctx.lineWidth = Math.max(2.6, rx * 0.065);
        ctx.beginPath();
        ctx.arc(-rx * 1.06, ry * 0.28, rx * 0.14, 0, Math.PI * 2);
        ctx.stroke();

        // Blinking 2006-era Bluetooth earpiece on right ear!
        ctx.fillStyle = "#1e293b";
        ctx.strokeStyle = "#94a3b8";
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.roundRect(rx * 0.90, -ry * 0.04, rx * 0.22, ry * 0.32, 4);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = "#38bdf8";
        ctx.beginPath();
        ctx.arc(rx * 1.01, ry * 0.08, Math.max(2.2, rx * 0.045), 0, Math.PI * 2);
        ctx.fill();
    }
}

function drawShades(ctx, driver, rx, ry, time = 0) {
    const sheenShift = ((time * 1.4) % 2.2) - 0.6;
    ctx.save();

    if (driver.shadesStyle === "pitvipers") {
        // White-frame wraparound neon-blue Pit-Viper bro shades!
        ctx.fillStyle = "#ffffff";
        ctx.strokeStyle = "#111";
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.roundRect(-rx * 0.92, -ry * 0.34, rx * 1.84, ry * 0.42, 7);
        ctx.fill();
        ctx.stroke();

        // Iridescent cyan/blue shield visor lens
        const grad = ctx.createLinearGradient(-rx * 0.8, -ry * 0.3, rx * 0.8, ry * 0.05);
        grad.addColorStop(0, "#0284c7");
        grad.addColorStop(0.5, "#38bdf8");
        grad.addColorStop(1, "#6366f1");
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.roundRect(-rx * 0.82, -ry * 0.26, rx * 1.64, ry * 0.28, 4);
        ctx.fill();

        // Animated glossy diagonal glare streak
        ctx.save();
        ctx.beginPath();
        ctx.roundRect(-rx * 0.82, -ry * 0.26, rx * 1.64, ry * 0.28, 4);
        ctx.clip();
        ctx.fillStyle = "rgba(255, 255, 255, 0.55)";
        const gx = sheenShift * rx * 1.2;
        ctx.beginPath();
        ctx.moveTo(gx - 12, -ry * 0.35);
        ctx.lineTo(gx + 6, -ry * 0.35);
        ctx.lineTo(gx - 16, ry * 0.15);
        ctx.lineTo(gx - 34, ry * 0.15);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
    } else if (driver.shadesStyle === "gold_aviators") {
        // Flashy gold-rimmed dark amber Miami club aviators!
        ctx.strokeStyle = "#ffd700";
        ctx.lineWidth = 3.2;
        // Double gold nose bridge
        ctx.beginPath();
        ctx.moveTo(-rx * 0.14, -ry * 0.26);
        ctx.lineTo(rx * 0.14, -ry * 0.26);
        ctx.moveTo(-rx * 0.10, -ry * 0.16);
        ctx.lineTo(rx * 0.10, -ry * 0.16);
        ctx.stroke();

        for (const side of [-1, 1]) {
            ctx.fillStyle = "rgba(35, 18, 8, 0.92)";
            ctx.beginPath();
            ctx.moveTo(side * rx * 0.10, -ry * 0.26);
            ctx.lineTo(side * rx * 0.84, -ry * 0.26);
            ctx.quadraticCurveTo(side * rx * 0.88, ry * 0.16, side * rx * 0.44, ry * 0.16);
            ctx.quadraticCurveTo(side * rx * 0.10, ry * 0.14, side * rx * 0.10, -ry * 0.26);
            ctx.closePath();
            ctx.fill();
            ctx.stroke();

            // Golden lens shine
            ctx.fillStyle = "rgba(255, 220, 120, 0.38)";
            ctx.beginPath();
            ctx.ellipse(side * rx * 0.42, -ry * 0.12, rx * 0.18, ry * 0.06, -0.35 * side, 0, Math.PI * 2);
            ctx.fill();
        }
    } else {
        // Neon-green sport shades (Kyle)
        ctx.fillStyle = "#18181b";
        ctx.strokeStyle = "#39ff14";
        ctx.lineWidth = 3;
        for (const side of [-1, 1]) {
            ctx.beginPath();
            ctx.roundRect(side === -1 ? -rx * 0.86 : rx * 0.08, -ry * 0.30, rx * 0.78, ry * 0.36, 6);
            ctx.fill();
            ctx.stroke();

            // Green mirror tint reflection
            ctx.fillStyle = "rgba(57, 255, 20, 0.35)";
            ctx.fillRect(side === -1 ? -rx * 0.76 : rx * 0.18, -ry * 0.22, rx * 0.24, ry * 0.18);
            ctx.fillStyle = "#18181b";
        }
        ctx.strokeStyle = "#39ff14";
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(-rx * 0.08, -ry * 0.16);
        ctx.lineTo(rx * 0.08, -ry * 0.16);
        ctx.stroke();
    }

    ctx.restore();
}

function drawDoucheyTorso(ctx, driver, torsoW, torsoH) {
    const hw = torsoW / 2;
    ctx.save();

    if (driver.outfitStyle === "popped_polo") {
        // Electric blue bro polo with GIANT popped-up collar + V-neck + gold "$" chain!
        ctx.fillStyle = driver.suitColor;
        ctx.strokeStyle = "#111";
        ctx.lineWidth = 3.2;
        ctx.beginPath();
        ctx.roundRect(-hw, 0, torsoW, torsoH, 20);
        ctx.fill();
        ctx.stroke();

        // White racing stripes
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(-14, 18, 9, torsoH - 22);
        ctx.fillRect(5, 18, 9, torsoH - 22);

        // Exposed bronze tan V-neck chest + tiny chest hair curls
        ctx.fillStyle = driver.skin;
        ctx.beginPath();
        ctx.moveTo(-22, 0);
        ctx.lineTo(22, 0);
        ctx.lineTo(0, 34);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        // GIANT popped-up polo collar flaps sticking way up around neck!
        ctx.fillStyle = "#0066cc";
        ctx.strokeStyle = "#111";
        ctx.lineWidth = 2.8;
        for (const side of [-1, 1]) {
            ctx.beginPath();
            ctx.moveTo(side * 16, 4);
            ctx.lineTo(side * 46, -24);
            ctx.lineTo(side * 32, 16);
            ctx.closePath();
            ctx.fill();
            ctx.stroke();
        }

        // Chunky gold "$" chain hanging over chest!
        ctx.strokeStyle = "#ffd700";
        ctx.lineWidth = 5;
        ctx.beginPath();
        ctx.arc(0, 2, 24, Math.PI * 0.14, Math.PI * 0.86);
        ctx.stroke();
        ctx.strokeStyle = "#b45309";
        ctx.lineWidth = 1.4;
        ctx.stroke();

        // Big gold "$" pendant
        ctx.fillStyle = "#ffd700";
        ctx.strokeStyle = "#78350f";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(0, 34, 12, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = "#78350f";
        ctx.font = "900 15px sans-serif";
        ctx.textAlign = "center";
        ctx.fillText("$", 0, 39.5);
    } else if (driver.outfitStyle === "open_silk") {
        // Unbuttoned red Miami silk shirt + MASSIVE thick Cuban-link gold chain & medallion!
        ctx.fillStyle = driver.suitColor;
        ctx.strokeStyle = "#111";
        ctx.lineWidth = 3.2;
        ctx.beginPath();
        ctx.roundRect(-hw, 0, torsoW, torsoH, 20);
        ctx.fill();
        ctx.stroke();

        // Wide unbuttoned V-chest exposing tan chest
        ctx.fillStyle = driver.skin;
        ctx.beginPath();
        ctx.moveTo(-26, 0);
        ctx.lineTo(26, 0);
        ctx.lineTo(14, torsoH * 0.65);
        ctx.lineTo(-14, torsoH * 0.65);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        // Dramatic wide disco/club shirt lapels
        ctx.fillStyle = "#cc0036";
        for (const side of [-1, 1]) {
            ctx.beginPath();
            ctx.moveTo(side * 24, 0);
            ctx.lineTo(side * 46, 16);
            ctx.lineTo(side * 20, 44);
            ctx.closePath();
            ctx.fill();
            ctx.stroke();
        }

        // THICK Cuban-link gold chain (chunky beads/links!)
        ctx.strokeStyle = "#b45309";
        ctx.lineWidth = 9;
        ctx.beginPath();
        ctx.arc(0, 4, 28, Math.PI * 0.12, Math.PI * 0.88);
        ctx.stroke();
        ctx.strokeStyle = "#ffd700";
        ctx.lineWidth = 6.5;
        ctx.setLineDash([6, 3]);
        ctx.stroke();
        ctx.setLineDash([]);

        // Giant iced-out octagonal gold medallion!
        ctx.fillStyle = "#ffd700";
        ctx.strokeStyle = "#78350f";
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.arc(0, 42, 15, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = "#fffbeb";
        ctx.beginPath();
        ctx.arc(-3, 38, 4.5, 0, Math.PI * 2);
        ctx.fill();
    } else {
        // Kyle: Sleeveless black & neon-green bro tank top + muscular tan shoulders + tribal tattoos + silver chain!
        // Exposed tan bro shoulders on left & right
        ctx.fillStyle = driver.skin;
        ctx.strokeStyle = "#111";
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.roundRect(-hw, 0, torsoW, torsoH, 20);
        ctx.fill();
        ctx.stroke();

        // Tribal flame shoulder tattoos on exposed arms!
        ctx.strokeStyle = "#18181b";
        ctx.lineWidth = 3.2;
        for (const side of [-1, 1]) {
            ctx.beginPath();
            ctx.moveTo(side * (hw - 6), 14);
            ctx.lineTo(side * (hw - 19), 24);
            ctx.lineTo(side * (hw - 8), 32);
            ctx.lineTo(side * (hw - 20), 44);
            ctx.stroke();
        }

        // Black bro-tank body with neon-green side trim
        ctx.fillStyle = "#18181b";
        ctx.strokeStyle = "#00cc44";
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(-hw * 0.56, 0);
        ctx.lineTo(-hw * 0.36, 0);
        ctx.quadraticCurveTo(0, 22, hw * 0.36, 0);
        ctx.lineTo(hw * 0.56, 0);
        ctx.lineTo(hw * 0.72, torsoH);
        ctx.lineTo(-hw * 0.72, torsoH);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        // Neon green claw logo on tank chest
        ctx.strokeStyle = "#39ff14";
        ctx.lineWidth = 3.2;
        ctx.lineCap = "round";
        for (const cx of [-11, 0, 11]) {
            ctx.beginPath();
            ctx.moveTo(cx - 2, 26);
            ctx.lineTo(cx + 3, 52);
            ctx.stroke();
        }

        // Thick silver chain around neck
        ctx.strokeStyle = "#e2e8f0";
        ctx.lineWidth = 4.5;
        ctx.beginPath();
        ctx.arc(0, 0, 21, Math.PI * 0.14, Math.PI * 0.86);
        ctx.stroke();
    }

    // Belt at waist for full-body splat
    ctx.fillStyle = "#1e272e";
    ctx.fillRect(-hw + 4, torsoH - 20, torsoW - 8, 12);
    ctx.fillStyle = "#f1c40f";
    ctx.fillRect(-11, torsoH - 22, 22, 16);

    ctx.restore();
}

function drawSmugHead(ctx, driver, time) {
    ctx.fillStyle = driver.skin;
    ctx.fillRect(-14, 24, 28, 18);

    // Head group centered slightly above middle
    ctx.save();
    ctx.translate(0, -8);
    const rx = 38;
    const ry = 42;

    // Hair behind head
    drawHairBack(ctx, driver, rx, ry, false);

    // Ears
    ctx.fillStyle = driver.skin;
    ctx.strokeStyle = "#111";
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.ellipse(-rx * 0.96, 2, 8, 13, -0.1, 0, Math.PI * 2);
    ctx.ellipse(rx * 0.96, 2, 8, 13, 0.1, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Face shape (strong chiseled douchey jaw!)
    ctx.fillStyle = driver.skin;
    ctx.strokeStyle = "#111";
    ctx.lineWidth = 2.8;
    ctx.beginPath();
    ctx.moveTo(-rx, -ry * 0.25);
    ctx.quadraticCurveTo(-rx, -ry, 0, -ry);
    ctx.quadraticCurveTo(rx, -ry, rx, -ry * 0.25);
    ctx.lineTo(rx * 0.84, ry * 0.52);
    ctx.quadraticCurveTo(0, ry * 1.06, -rx * 0.84, ry * 0.52);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Backwards cap on top for Kyle
    if (driver.hairStyle === "backwards_cap") {
        drawBackwardsCap(ctx, rx, ry);
    }

    // Facial hair, earring, Bluetooth earpiece, cheek band-aid
    drawFacialHairAndDetails(ctx, driver, rx, ry);

    // Cocky raised eyebrow peeking above shades
    ctx.strokeStyle = "#1a1412";
    ctx.lineWidth = 3.8;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(-rx * 0.68, -ry * 0.42);
    ctx.lineTo(-rx * 0.18, -ry * 0.36);
    ctx.moveTo(rx * 0.18, -ry * 0.46);
    ctx.quadraticCurveTo(rx * 0.46, -ry * 0.62, rx * 0.72, -ry * 0.42);
    ctx.stroke();

    // Douchey signature sunglasses with animated glare!
    drawShades(ctx, driver, rx, ry, time);

    // Nose
    ctx.strokeStyle = "#8a4b2a";
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(0, -ry * 0.04);
    ctx.lineTo(5, ry * 0.18);
    ctx.lineTo(-3, ry * 0.20);
    ctx.stroke();

    // Ultra-smug asymmetrical cocky grin!
    ctx.fillStyle = "#ffffff";
    ctx.strokeStyle = "#111";
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(-rx * 0.40, ry * 0.42);
    ctx.quadraticCurveTo(rx * 0.06, ry * 0.46, rx * 0.48, ry * 0.30);
    ctx.quadraticCurveTo(rx * 0.28, ry * 0.64, -rx * 0.26, ry * 0.58);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Chad's glinting gold tooth!
    if (driver.hasGoldTooth) {
        ctx.fillStyle = "#ffd700";
        ctx.fillRect(rx * 0.12, ry * 0.40, 8, 9);
        ctx.strokeRect(rx * 0.12, ry * 0.40, 8, 9);

        // Animated sparkle glint on the gold tooth!
        const sparkle = 0.5 + 0.5 * Math.sin(time * 8);
        ctx.strokeStyle = `rgba(255, 255, 220, ${sparkle.toFixed(2)})`;
        ctx.lineWidth = 2;
        const gx = rx * 0.16;
        const gy = ry * 0.44;
        ctx.beginPath();
        ctx.moveTo(gx - 8, gy);
        ctx.lineTo(gx + 8, gy);
        ctx.moveTo(gx, gy - 8);
        ctx.lineTo(gx, gy + 8);
        ctx.stroke();
    }

    ctx.restore(); // End head group
}

// Expressive head with cutscene reactions (shocked dropped-shades, big laugh, or zapped hair!).
function drawActingHead(ctx, driver, time, expression = 'smug') {
    if (expression === 'smug') {
        drawSmugHead(ctx, driver, time);
        return;
    }

    ctx.fillStyle = driver.skin;
    ctx.fillRect(-14, 24, 28, 18);

    ctx.save();
    ctx.translate(0, -8);
    const rx = 38;
    const ry = 42;

    // Hair puffs out wildly if zapped by the alien rocket!
    drawHairBack(ctx, driver, rx, ry, expression === 'zapped');

    // Ears
    ctx.fillStyle = driver.skin;
    ctx.strokeStyle = "#111";
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.ellipse(-rx * 0.96, 2, 8, 13, -0.1, 0, Math.PI * 2);
    ctx.ellipse(rx * 0.96, 2, 8, 13, 0.1, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Face
    ctx.fillStyle = driver.skin;
    ctx.strokeStyle = "#111";
    ctx.lineWidth = 2.8;
    ctx.beginPath();
    ctx.moveTo(-rx, -ry * 0.25);
    ctx.quadraticCurveTo(-rx, -ry, 0, -ry);
    ctx.quadraticCurveTo(rx, -ry, rx, -ry * 0.25);
    ctx.lineTo(rx * 0.84, ry * 0.52);
    ctx.quadraticCurveTo(0, ry * 1.06, -rx * 0.84, ry * 0.52);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    if (driver.hairStyle === "backwards_cap") {
        ctx.save();
        if (expression === 'shock' || expression === 'zapped') ctx.translate(0, -6);
        drawBackwardsCap(ctx, rx, ry);
        ctx.restore();
    }

    drawFacialHairAndDetails(ctx, driver, rx, ry);

    if (expression === 'shock' || expression === 'zapped') {
        // Wide shocked eyes peeking OVER slipped-down shades!
        for (const ex of [-15, 15]) {
            ctx.fillStyle = '#ffffff';
            ctx.strokeStyle = '#111';
            ctx.lineWidth = 2.2;
            ctx.beginPath();
            ctx.ellipse(ex, -14, 10, 12, 0, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();
            ctx.fillStyle = '#111';
            ctx.beginPath();
            ctx.arc(ex, -14, 3.2, 0, Math.PI * 2);
            ctx.fill();
        }
        // High alarmed eyebrows
        ctx.strokeStyle = '#1a1412';
        ctx.lineWidth = 3.5;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(-25, -28); ctx.quadraticCurveTo(-15, -36, -5, -29);
        ctx.moveTo(5, -29); ctx.quadraticCurveTo(15, -36, 25, -28);
        ctx.stroke();

        // Shades slipped hilariously down onto the nose!
        ctx.save();
        ctx.translate(0, 14);
        ctx.rotate(expression === 'zapped' ? 0.16 : 0.06);
        drawShades(ctx, driver, rx * 0.88, ry * 0.78, time);
        ctx.restore();

        // Open shocked "O" mouth (or crooked zapped teeth!)
        ctx.fillStyle = '#6b1520';
        ctx.strokeStyle = '#111';
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.ellipse(0, 24, expression === 'zapped' ? 16 : 12, 13, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        if (expression === 'zapped') {
            ctx.fillStyle = '#fff';
            ctx.fillRect(-11, 16, 22, 6);
            ctx.fillRect(-10, 26, 20, 5);
            // Crackling electric purple sparks around head!
            ctx.strokeStyle = '#e879f9';
            ctx.lineWidth = 2.6;
            for (let i = 0; i < 6; i++) {
                const a = i * Math.PI / 3 + time * 9;
                const r1 = 48, r2 = 66 + (i % 2) * 10;
                ctx.beginPath();
                ctx.moveTo(Math.cos(a) * r1, -6 + Math.sin(a) * r1);
                ctx.lineTo(Math.cos(a + 0.14) * ((r1 + r2) / 2), -6 + Math.sin(a + 0.14) * ((r1 + r2) / 2));
                ctx.lineTo(Math.cos(a) * r2, -6 + Math.sin(a) * r2);
                ctx.stroke();
            }
        }
    } else {
        // Obnoxious laughing expression!
        drawShades(ctx, driver, rx, ry, time);
        ctx.strokeStyle = "#8a4b2a";
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.moveTo(0, -ry * 0.04); ctx.lineTo(5, ry * 0.15); ctx.lineTo(-3, ry * 0.17);
        ctx.stroke();

        ctx.fillStyle = '#6b1520';
        ctx.strokeStyle = '#111';
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.arc(0, 14, 18, 0.08 * Math.PI, 0.92 * Math.PI);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#fff';
        ctx.fillRect(-14, 15, 28, 6);
        if (driver.hasGoldTooth) {
            ctx.fillStyle = '#ffd700';
            ctx.fillRect(4, 15, 7, 6);
        }
    }

    ctx.restore();
}

export function drawStandingDriver(ctx, driver, opts = {}) {
    const {
        x = 0,
        y = 0,
        scale = 1,
        facing = 1,          // 1 = faces right, -1 = faces left
        pose = 'idle',       // 'idle' | 'sip' | 'point' | 'flex' | 'cash' | 'shock' | 'laugh'
        expression = 'smug', // 'smug' | 'shock' | 'laugh' | 'zapped'
        time = 0,
        reducedMotion = false
    } = opts;

    const bob = reducedMotion ? 0 : Math.sin(time * (pose === 'laugh' ? 14 : 4.2)) * (pose === 'laugh' ? 5 : 3);
    const pantsColor = driver.outfitStyle === 'open_silk' ? '#e2e8f0' : '#283b59';
    const shoeColor = driver.outfitStyle === 'open_silk' ? '#ffffff' : '#f5fcff';

    ctx.save();
    ctx.translate(x, y);
    ctx.scale(facing * scale, scale);
    ctx.lineCap = 'round';

    // Ground shadow
    ctx.fillStyle = 'rgba(0, 0, 0, 0.42)';
    ctx.beginPath();
    ctx.ellipse(0, 4, 62, 11, 0, 0, Math.PI * 2);
    ctx.fill();

    // Confident wide street-racer stance legs
    for (const side of [-1, 1]) {
        const kneeX = side * 26;
        const kneeY = -44;
        const ankleX = side * 32;
        const ankleY = -8;
        limb(ctx, side * 18, -86 + bob, kneeX, kneeY + bob * 0.4, 28, pantsColor);
        limb(ctx, kneeX, kneeY + bob * 0.4, ankleX, ankleY, 24, pantsColor);
        limb(ctx, ankleX - 4, ankleY, ankleX + 18, ankleY, 15, shoeColor);
        limb(ctx, ankleX - 6, ankleY + 5, ankleX + 20, ankleY + 5, 4, driver.suitColor);
    }

    // Upper body (torso + expressive arms + head)
    ctx.translate(0, -168 + bob);
    if (pose === 'laugh') ctx.rotate(-0.08);
    else if (pose === 'point') ctx.rotate(0.07);
    else if (pose === 'shock') ctx.rotate(-0.06);

    const drawArm = (side, elbowX, elbowY, wristX, wristY) => {
        limb(ctx, side * 42, 16, elbowX, elbowY, 22, driver.skin);
        if (driver.outfitStyle !== 'bro_tank') {
            limb(ctx, side * 42, 16, side * 42 + (elbowX - side * 42) * 0.46, 16 + (elbowY - 16) * 0.46, 25, driver.suitColor);
        }
        limb(ctx, elbowX, elbowY, wristX, wristY, 18, driver.skin);
        // Gold watch or wristband
        limb(ctx, wristX - side * 4, wristY + 3, wristX + side * 4, wristY - 2, 6,
            driver.outfitStyle === 'bro_tank' ? '#39ff14' : '#ffd700');
        ctx.fillStyle = driver.skin;
        ctx.strokeStyle = '#070b16';
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        ctx.arc(wristX, wristY, 10, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
    };

    // Back arm (left side = -1)
    if (pose === 'flex') {
        drawArm(-1, -78, 10, -64, -30);
    } else if (pose === 'shock') {
        drawArm(-1, -74, 4, -84, -44);
    } else if (pose === 'laugh') {
        drawArm(-1, -66, 44, -22, 58); // Holding belly laughing!
    } else {
        drawArm(-1, -66, 44, -48, 76); // Hand on hip
    }

    // Torso
    drawDoucheyTorso(ctx, driver, 102, 87);

    // Front expressive arm (right side = +1, towards whoever they're facing!)
    if (pose === 'sip') {
        const sipLift = reducedMotion ? 0 : Math.sin(time * 3.2) * 5;
        drawArm(1, 68, 40, 56, -8 + sipLift);
        // Tiny iconic white plastic Hialeah cafecito cup + rising aroma steam!
        ctx.save();
        ctx.translate(64, -18 + sipLift);
        ctx.fillStyle = '#ffffff';
        ctx.strokeStyle = '#111';
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.moveTo(-9, -10); ctx.lineTo(9, -10); ctx.lineTo(6, 12); ctx.lineTo(-6, 12);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#3b1d0a';
        ctx.fillRect(-7, -10, 14, 4);
        // Steam curls
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.72)';
        ctx.lineWidth = 2;
        for (const sx of [-4, 3]) {
            ctx.beginPath();
            ctx.moveTo(sx, -14);
            ctx.quadraticCurveTo(sx + Math.sin(time * 5 + sx) * 5, -24, sx, -34);
            ctx.stroke();
        }
        ctx.restore();
    } else if (pose === 'point' || pose === 'laugh') {
        const jab = reducedMotion ? 0 : Math.sin(time * 9) * 5;
        drawArm(1, 76, 18, 124 + jab, 8);
        // Pointing finger
        limb(ctx, 124 + jab, 8, 144 + jab, 5, 7, driver.skin);
    } else if (pose === 'flex') {
        drawArm(1, 78, 10, 64, -30);
    } else if (pose === 'cash') {
        const wave = reducedMotion ? 0 : Math.sin(time * 7) * 5;
        drawArm(1, 74, 30, 114, 14 + wave);
        // Thick fanned wad of "$305" green cash bills!
        ctx.save();
        ctx.translate(124, 8 + wave);
        for (const ang of [-0.32, -0.1, 0.14]) {
            ctx.save();
            ctx.rotate(ang);
            ctx.fillStyle = '#22c55e';
            ctx.strokeStyle = '#14532d';
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.roundRect(-8, -22, 34, 20, 3);
            ctx.fill();
            ctx.stroke();
            ctx.fillStyle = '#dcfce7';
            ctx.font = 'bold 11px Arial';
            ctx.textAlign = 'center';
            ctx.fillText('$', 9, -8);
            ctx.restore();
        }
        ctx.restore();
    } else if (pose === 'shock') {
        drawArm(1, 74, 4, 84, -44);
    } else {
        drawArm(1, 66, 44, 50, 76);
    }

    // Head
    ctx.save();
    ctx.translate(0, -32);
    ctx.rotate(reducedMotion ? 0 : Math.sin(time * 3.5) * 0.06);
    ctx.scale(1.06, 1.06);
    drawActingHead(ctx, driver, time, expression);
    ctx.restore();

    ctx.restore();
}

export function drawFlyingAccessory(ctx, prop, canvasW, canvasH) {
    if (!prop) return;
    if (prop.x < -140 || prop.x > canvasW + 140 || prop.y < -140 || prop.y > canvasH + 160) return;

    ctx.save();
    ctx.translate(prop.x, prop.y);
    ctx.rotate(prop.rot);
    ctx.scale(prop.scale, prop.scale);

    if (prop.type === "snapback") {
        // Kyle's flying neon-green & black flat-brim snapback cap!
        ctx.fillStyle = "#00cc44";
        ctx.strokeStyle = "#000";
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.roundRect(14, -10, 34, 14, 5);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = "#ffd700";
        ctx.beginPath();
        ctx.arc(36, -3, 4.5, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = "#18181b";
        ctx.beginPath();
        ctx.arc(0, 4, 28, Math.PI, Math.PI * 2);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = "#39ff14";
        ctx.fillRect(-26, -2, 52, 6);
    } else if (prop.type === "aviators") {
        // Ricky's flying gold-rimmed aviator shades!
        ctx.strokeStyle = "#ffd700";
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(-10, -8);
        ctx.lineTo(10, -8);
        ctx.stroke();
        for (const s of [-1, 1]) {
            ctx.fillStyle = "rgba(35, 18, 8, 0.92)";
            ctx.beginPath();
            ctx.ellipse(s * 20, 0, 16, 13, s * 0.15, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();
        }
    } else {
        // Chad's flying white-frame neon Pit-Viper shades!
        ctx.fillStyle = "#ffffff";
        ctx.strokeStyle = "#111";
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.roundRect(-38, -14, 76, 26, 7);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = "#38bdf8";
        ctx.beginPath();
        ctx.roundRect(-32, -9, 64, 16, 4);
        ctx.fill();
    }

    ctx.restore();
}

export function drawDriverFlying(ctx, driver, x, y, scale, spin, t) {
    const crashImg = getCrashImage(driver?.id);
    if (crashImg && crashImg.complete && crashImg.naturalWidth > 0) {
        const cw = crashImg.naturalWidth / 2;
        const ch = crashImg.naturalHeight;
        const size = 256 * scale;
        const wobble = 1 + Math.sin(t * 28) * 0.03;

        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(spin);
        ctx.scale(wobble, 1 / wobble);

        // Soft rim backlight so the flying driver pops over night asphalt or space
        const rim = ctx.createRadialGradient(0, 0, size * 0.12, 0, 0, size * 0.56);
        rim.addColorStop(0, 'rgba(255, 220, 140, 0.28)');
        rim.addColorStop(1, 'rgba(255, 180, 60, 0)');
        ctx.fillStyle = rim;
        ctx.beginPath();
        ctx.arc(0, 0, size * 0.56, 0, Math.PI * 2);
        ctx.fill();

        ctx.imageSmoothingQuality = 'high';
        ctx.drawImage(crashImg, 0, 0, cw, ch, -size / 2, -size / 2, size, size);
        ctx.restore();
        return;
    }

    const flail = Math.sin(t * 42);
    const suit = driver.suitColor;
    const armSkin = driver.outfitStyle === "bro_tank" ? driver.skin : suit;

    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(spin);
    ctx.scale(scale, scale);

    // Flailing legs & shoes
    ctx.lineCap = "round";
    for (const side of [-1, 1]) {
        const kick = flail * side * 22;
        ctx.strokeStyle = "#111";
        ctx.lineWidth = 24;
        ctx.beginPath();
        ctx.moveTo(side * 18, 52);
        ctx.lineTo(side * 44, 108 + kick);
        ctx.stroke();
        ctx.strokeStyle = "#1e293b";
        ctx.lineWidth = 18;
        ctx.stroke();

        ctx.fillStyle = driver.outfitStyle === "open_silk" ? "#ffffff" : "#18181b";
        ctx.strokeStyle = "#000";
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.ellipse(side * 48, 118 + kick, 16, 11, side * 0.3, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
    }

    // Douchey signature torso (popped polo / open silk + Cuban chain / bro tank!)
    ctx.save();
    ctx.translate(0, 4);
    drawDoucheyTorso(ctx, driver, 76, 68);
    ctx.restore();

    // Wildly flailing outstretched arms
    for (const side of [-1, 1]) {
        const wave = flail * side * 26;
        ctx.strokeStyle = "#111";
        ctx.lineWidth = 22;
        ctx.beginPath();
        ctx.moveTo(side * 34, 18);
        ctx.lineTo(side * 84, -22 + wave);
        ctx.stroke();
        ctx.strokeStyle = armSkin;
        ctx.lineWidth = 16;
        ctx.stroke();

        ctx.fillStyle = driver.skin;
        ctx.beginPath();
        ctx.arc(side * 88, -26 + wave, 13, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = "#000";
        ctx.lineWidth = 2.5;
        ctx.stroke();
    }

    // Hair & terrified screaming face!
    ctx.save();
    ctx.translate(0, -24);
    drawHairBack(ctx, driver, 48, 50, true);

    ctx.fillStyle = driver.skin;
    ctx.strokeStyle = "#111";
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.ellipse(0, 0, 48, 50, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    drawFacialHairAndDetails(ctx, driver, 48, 50);

    // Huge panicked eyes (their shades flew off!)
    for (const ex of [-18, 18]) {
        ctx.fillStyle = "#ffffff";
        ctx.beginPath();
        ctx.ellipse(ex, -10, 13, 16, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = "#111";
        ctx.beginPath();
        ctx.arc(ex, -10, 4.5, 0, Math.PI * 2);
        ctx.fill();
    }

    // Giant screaming "O" mouth
    ctx.fillStyle = "#7f1d1d";
    ctx.beginPath();
    ctx.ellipse(0, 22, 16, 20, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = "#fb7185";
    ctx.beginPath();
    ctx.ellipse(0, 32, 10, 6.5, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
    ctx.restore();
}

export function drawDriverSplatOnGlass(ctx, driver, opts) {
    const {
        faceX,
        faceY,
        squashX = 1,
        squashY = 1,
        baseScale = 1,
        handDragY = 0,
        t = 0,
        st = 0,
        isSliding = false,
        sl = 0
    } = opts;

    const crashImg = getCrashImage(driver?.id);
    if (crashImg && crashImg.complete && crashImg.naturalWidth > 0) {
        const cw = crashImg.naturalWidth / 2;
        const ch = crashImg.naturalHeight;
        const drawSize = 420 * baseScale;
        const dragStretch = 1 + Math.min(0.14, Math.abs(handDragY) / 360);

        ctx.save();
        ctx.translate(faceX, faceY + 26 * baseScale);
        ctx.scale(squashX, squashY * dragStretch);

        // Subtle glass contact shadow + cold lens reflection halo
        const shadow = ctx.createRadialGradient(0, 10, drawSize * 0.14, 0, 10, drawSize * 0.48);
        shadow.addColorStop(0, 'rgba(2, 6, 18, 0.46)');
        shadow.addColorStop(1, 'rgba(2, 6, 18, 0)');
        ctx.fillStyle = shadow;
        ctx.beginPath();
        ctx.arc(0, 10, drawSize * 0.48, 0, Math.PI * 2);
        ctx.fill();

        ctx.imageSmoothingQuality = 'high';
        ctx.drawImage(crashImg, cw, 0, cw, ch, -drawSize / 2, -drawSize / 2, drawSize, drawSize);

        // Subtle pressed-glass condensation sheen over nose & palms
        const sheen = ctx.createRadialGradient(0, -18, 4, 0, -18, 125 * baseScale);
        sheen.addColorStop(0, 'rgba(255, 255, 255, 0.14)');
        sheen.addColorStop(0.55, 'rgba(220, 240, 255, 0.05)');
        sheen.addColorStop(1, 'rgba(255, 255, 255, 0)');
        ctx.fillStyle = sheen;
        ctx.beginPath();
        ctx.ellipse(0, -16, 120 * baseScale, 82 * baseScale, 0, 0, Math.PI * 2);
        ctx.fill();

        // Sleek golden PS2 glint stars orbiting overhead while dizzy
        if (st > 0.18) {
            for (let s = 0; s < 3; s++) {
                const ang = t * 4.2 + (s / 3) * Math.PI * 2;
                const sx = Math.cos(ang) * 96 * baseScale;
                const sy = (-168 + Math.sin(ang) * 18) * baseScale;
                const r = (9 + Math.sin(ang) * 3) * baseScale;
                drawGlintStar(ctx, sx, sy, r, t * 5 + s, 0.92);
            }
        }

        ctx.restore();
        return;
    }

    const armColor = driver.outfitStyle === "bro_tank" ? driver.skin : driver.suitColor;

    // Helper: draw one hand slapped flat against the camera glass (with inward thumbs & connected arms!)
    const drawPressedHand = (hx, hy, sideSign) => {
        ctx.save();
        ctx.translate(hx, hy);
        ctx.scale(sideSign, 1);

        // Forearm connecting inward from the driver's shoulder behind the head to the pressed palm
        const shoulderX = 68;
        const shoulderY = 66 - handDragY;
        ctx.strokeStyle = "#111";
        ctx.lineWidth = 28;
        ctx.lineCap = "round";
        ctx.beginPath();
        ctx.moveTo(shoulderX, shoulderY);
        ctx.lineTo(4, 14);
        ctx.stroke();

        ctx.strokeStyle = armColor;
        ctx.lineWidth = 22;
        ctx.beginPath();
        ctx.moveTo(shoulderX, shoulderY);
        ctx.lineTo(4, 14);
        ctx.stroke();

        // Character-specific wrist bling / tattoo / sweatband!
        if (driver.outfitStyle === "open_silk") {
            // Giant flashy gold watch on wrist!
            ctx.strokeStyle = "#ffd700";
            ctx.lineWidth = 9;
            ctx.beginPath();
            ctx.moveTo(19, 27);
            ctx.lineTo(9, 17);
            ctx.stroke();
        } else if (driver.outfitStyle === "bro_tank") {
            // Black tuner wristband + tribal forearm ink
            ctx.strokeStyle = "#111";
            ctx.lineWidth = 8;
            ctx.beginPath();
            ctx.moveTo(19, 27);
            ctx.lineTo(9, 17);
            ctx.stroke();
            ctx.strokeStyle = "#39ff14";
            ctx.lineWidth = 2.5;
            ctx.stroke();
        } else {
            // White sporty cuff
            ctx.strokeStyle = "#ffffff";
            ctx.lineWidth = 5;
            ctx.beginPath();
            ctx.moveTo(16, 24);
            ctx.lineTo(6, 15);
            ctx.stroke();
        }

        ctx.rotate(-0.12);

        // 5 splayed fingers pressed flat onto the camera lens (thumb inward +X, pinky outward -X)
        const fingers = [
            { fx: 23, fy: -6, ang: 0.78, len: 30, fw: 12 },
            { fx: 13, fy: -28, ang: 0.30, len: 38, fw: 11.5 },
            { fx: -1, fy: -34, ang: 0.02, len: 42, fw: 12 },
            { fx: -15, fy: -28, ang: -0.26, len: 38, fw: 11.5 },
            { fx: -26, fy: -15, ang: -0.54, len: 30, fw: 10.5 }
        ];

        for (let idx = 0; idx < fingers.length; idx++) {
            const f = fingers[idx];
            ctx.save();
            ctx.translate(f.fx, f.fy);
            ctx.rotate(f.ang);

            // Bare tan hand pressed flat on glass (extra comedic!), with gold ring for Ricky!
            ctx.fillStyle = driver.skin;
            ctx.strokeStyle = "#111";
            ctx.lineWidth = 2.6;
            ctx.beginPath();
            ctx.roundRect(-f.fw / 2, -f.len * 0.5, f.fw, f.len, f.fw * 0.5);
            ctx.fill();
            ctx.stroke();

            // Pale flattened fingertip pressure pad squished against glass!
            ctx.fillStyle = "rgba(255, 242, 234, 0.65)";
            ctx.beginPath();
            ctx.ellipse(0, -f.len * 0.32, f.fw * 0.36, f.fw * 0.44, 0, 0, Math.PI * 2);
            ctx.fill();

            // Ricky's gaudy gold pinky ring!
            if (driver.hasEarring && idx === 4) {
                ctx.fillStyle = "#ffd700";
                ctx.strokeStyle = "#78350f";
                ctx.lineWidth = 1.4;
                ctx.fillRect(-f.fw * 0.52, 2, f.fw * 1.04, 5);
                ctx.strokeRect(-f.fw * 0.52, 2, f.fw * 1.04, 5);
            }
            ctx.restore();
        }

        // Big flattened palm squished against the glass
        ctx.fillStyle = driver.skin;
        ctx.strokeStyle = "#111";
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.ellipse(2, 4, 28, 25, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        // Pale pressed-against-glass palm pad highlight
        ctx.fillStyle = "rgba(255, 240, 232, 0.52)";
        ctx.beginPath();
        ctx.ellipse(2, 6, 18, 15, 0, 0, Math.PI * 2);
        ctx.fill();

        ctx.restore();
    };

    ctx.save();
    ctx.translate(faceX, faceY);
    ctx.scale(baseScale * squashX, baseScale * squashY);

    // 1. Foreshortened Douchey Outfit Torso & Dangling Legs behind the head
    const legTwitch = Math.sin(t * 11) * 10;
    ctx.save();
    ctx.translate(0, 72);
    for (const side of [-1, 1]) {
        ctx.strokeStyle = "#111";
        ctx.lineWidth = 22;
        ctx.lineCap = "round";
        ctx.beginPath();
        ctx.moveTo(side * 22, 62);
        ctx.lineTo(side * 34 + legTwitch * side, 128 + legTwitch * side * 0.5);
        ctx.stroke();

        // Pants / boardshorts / jeans
        ctx.strokeStyle = driver.outfitStyle === "open_silk" ? "#f8fafc" : "#1e293b";
        ctx.lineWidth = 16;
        ctx.stroke();

        // Shoes (white club loafers for Ricky, chunky sneakers for Chad & Kyle)
        ctx.fillStyle = driver.outfitStyle === "open_silk" ? "#ffffff" : "#18181b";
        ctx.strokeStyle = "#000";
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.ellipse(side * 38 + legTwitch * side, 138 + legTwitch * side * 0.5, 18, 12, side * 0.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
    }

    ctx.save();
    ctx.translate(0, -16);
    drawDoucheyTorso(ctx, driver, 124, 92);
    ctx.restore();
    ctx.restore();

    // 2. Both Hands Slapped Flat Against the Glass
    drawPressedHand(-124, 8 + handDragY, 1);
    drawPressedHand(124, 8 + handDragY, -1);

    // 3. Signature Douchey Hair (frosted spikes / greasy pompadour / bed-head!)
    drawHairBack(ctx, driver, 92, 80, true);

    // Squashed Ears
    ctx.fillStyle = driver.skin;
    ctx.strokeStyle = "#111";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.ellipse(-92, 4, 16, 24, -0.15, 0, Math.PI * 2);
    ctx.ellipse(92, 4, 16, 24, 0.15, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // 4. Giant Squished Face Pressed Flat Against Camera Glass!
    ctx.fillStyle = driver.skin;
    ctx.strokeStyle = "#111";
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.ellipse(0, 0, 92, 80, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Rosy compressed cheek zones & pale flat glass-pressure glare
    ctx.fillStyle = "rgba(244, 114, 114, 0.42)";
    ctx.beginPath();
    ctx.ellipse(-54, 18, 28, 22, -0.2, 0, Math.PI * 2);
    ctx.ellipse(54, 18, 28, 22, 0.2, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = "rgba(255, 244, 232, 0.42)";
    ctx.beginPath();
    ctx.ellipse(0, -48, 38, 16, 0, 0, Math.PI * 2);
    ctx.ellipse(-52, 16, 15, 11, 0, 0, Math.PI * 2);
    ctx.ellipse(52, 16, 15, 11, 0, 0, Math.PI * 2);
    ctx.fill();

    // Blast soot smudges
    ctx.fillStyle = "rgba(25, 25, 28, 0.30)";
    ctx.beginPath();
    ctx.ellipse(-34, -46, 24, 11, -0.25, 0, Math.PI * 2);
    ctx.ellipse(46, -32, 16, 9, 0.3, 0, Math.PI * 2);
    ctx.ellipse(-56, 36, 18, 10, 0.2, 0, Math.PI * 2);
    ctx.fill();

    // Character facial hair, gold hoop earring, Bluetooth earpiece, cheek band-aid!
    drawFacialHairAndDetails(ctx, driver, 92, 80);

    // Crooked shocked/dizzy eyebrows
    ctx.strokeStyle = "#1f1b18";
    ctx.lineWidth = 6;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(-58, -38);
    ctx.quadraticCurveTo(-36, -54, -14, -40);
    ctx.moveTo(14, -36);
    ctx.quadraticCurveTo(36, -50, 58, -32);
    ctx.stroke();

    // 5. Bulging Shocked -> Spinning Dizzy Spiral Eyes
    const leftEyeR = 23;
    const rightEyeR = 19;
    ctx.fillStyle = "#ffffff";
    ctx.strokeStyle = "#111";
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.ellipse(-34, -16, leftEyeR, leftEyeR * 0.92, -0.08, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.beginPath();
    ctx.ellipse(34, -14, rightEyeR, rightEyeR * 1.05, 0.1, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    if (st < 0.22) {
        ctx.fillStyle = "#111";
        ctx.beginPath();
        ctx.arc(-34, -16, 5, 0, Math.PI * 2);
        ctx.arc(34, -14, 4, 0, Math.PI * 2);
        ctx.fill();
    } else {
        drawDizzySpiral(ctx, -34, -16, 16, t * 7.5, 1);
        drawDizzySpiral(ctx, 34, -14, 13.5, t * 7.5, -1);

        if (isSliding) {
            const droop = Math.min(1, sl * 1.4);
            ctx.fillStyle = driver.skin;
            ctx.strokeStyle = "#111";
            ctx.lineWidth = 2.5;
            ctx.beginPath();
            ctx.arc(-34, -16, leftEyeR, Math.PI, Math.PI * 2);
            ctx.lineTo(-34 + leftEyeR, -16 - (1 - droop) * 14);
            ctx.lineTo(-34 - leftEyeR, -16 - (1 - droop) * 14);
            ctx.closePath();
            ctx.fill();
            ctx.stroke();

            ctx.beginPath();
            ctx.arc(34, -14, rightEyeR, Math.PI, Math.PI * 2);
            ctx.lineTo(34 + rightEyeR, -14 - (1 - droop) * 12);
            ctx.lineTo(34 - rightEyeR, -14 - (1 - droop) * 12);
            ctx.closePath();
            ctx.fill();
            ctx.stroke();
        }
    }

    // 6. Pancake-Squished Flat Nose Pressed Directly onto Camera Lens!
    ctx.fillStyle = "#f29e8e";
    ctx.strokeStyle = "#7c2d12";
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.ellipse(0, 12, 23, 15, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = "#ffe5d9";
    ctx.beginPath();
    ctx.ellipse(0, 10, 14, 9, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#451a03";
    ctx.beginPath();
    ctx.ellipse(-9, 16, 4.5, 2.8, -0.3, 0, Math.PI * 2);
    ctx.ellipse(9, 16, 4.5, 2.8, 0.3, 0, Math.PI * 2);
    ctx.fill();

    // 7. Wide Smooshed Mouth + Teeth (incl. Chad's Gold Tooth!) + Sideways Tongue!
    ctx.fillStyle = "#6b1520";
    ctx.strokeStyle = "#111";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(-42, 42);
    ctx.bezierCurveTo(-24, 30, 24, 32, 44, 44);
    ctx.bezierCurveTo(34, 66, -32, 66, -42, 42);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.strokeStyle = "#222";
    ctx.lineWidth = 1.6;
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(-20, 36, 12, 11);
    ctx.strokeRect(-20, 36, 12, 11);
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(-5, 36, 13, 12);
    ctx.strokeRect(-5, 36, 13, 12);
    // Chad's iconic gold tooth shines even when face-planted on the glass!
    ctx.fillStyle = driver.hasGoldTooth ? "#ffd700" : "#ffffff";
    ctx.fillRect(10, 38, 11, 9);
    ctx.strokeRect(10, 38, 11, 9);

    // Squished pink cartoon tongue mashed sideways against the lens
    ctx.fillStyle = "#fb7185";
    ctx.strokeStyle = "#881337";
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.ellipse(22, 56, 17, 11, 0.25, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = "rgba(255, 228, 230, 0.55)";
    ctx.beginPath();
    ctx.ellipse(23, 55, 9, 5, 0.25, 0, Math.PI * 2);
    ctx.fill();

    // 8. Orbiting Dizzy Cartoon Stars around Top of Head!
    for (let s = 0; s < 3; s++) {
        const ang = t * 4.2 + (s / 3) * Math.PI * 2;
        const sx = Math.cos(ang) * 98;
        const sy = -96 + Math.sin(ang) * 20;
        const starSize = 11 + Math.sin(ang) * 3;
        drawStar(ctx, sx, sy, starSize, starSize * 0.45, t * 6 + s);
    }

    ctx.restore();
}

// Rounded sleeves, limbs and fingers share an ink outline.
function limb(ctx, x, y, ex, ey, width, color) {
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(ex, ey);
    ctx.strokeStyle = '#070b16';
    ctx.lineWidth = width + 5;
    ctx.stroke();
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.stroke();
}

function dance(ctx, driver, time) {
    // One full weight transfer every two beats. Plant one sneaker while the other kicks.
    const phase = time * Math.PI * 2;
    const sway = Math.sin(phase);
    const hipX = sway * 23;
    const hipY = -83 - Math.cos(phase * 2) * 6;
    ctx.save();
    ctx.lineCap = 'round';
    for (const side of [-1, 1]) {
        const kick = Math.max(0, -side * sway) ** 2;
        const ankleX = side * (42 + 31 * kick);
        const ankleY = -9 - kick * 24;
        const kneeX = side * (48 + kick * 14) + hipX * 0.65;
        const kneeY = (hipY + ankleY) / 2 - kick * 26;
        limb(ctx, hipX + side * 19, hipY - 8, kneeX, kneeY, 30, '#354769');
        limb(ctx, kneeX, kneeY, ankleX, ankleY, 25, '#283b59');
        ctx.save();
        ctx.translate(ankleX, ankleY);
        ctx.rotate(-side * kick * 0.42);
        limb(ctx, 0, 0, side * 18, 0, 17, '#f5fcff');
        limb(ctx, -side * 4, 6, side * 23, 6, 4, driver.suitColor);
        ctx.restore();
    }

    ctx.translate(hipX, hipY);
    ctx.rotate(-sway * 0.19);
    ctx.translate(0, -82);
    for (const side of [-1, 1]) {
        // Alternate between a flex and a double pump pointing at the sky.
        const pump = Math.max(0, side * sway);
        const elbowX = side * (83 + 9 * pump);
        const elbowY = 36 - 62 * pump;
        const wristX = elbowX + side * (38 * pump - 17);
        const wristY = elbowY - 40;
        limb(ctx, side * 40, 16, elbowX, elbowY, 23, driver.skin);
        if (driver.outfitStyle !== 'bro_tank') {
            limb(ctx, side * 42, 16, side * 60, 24 - 25 * pump, 26, driver.suitColor);
        }
        limb(ctx, elbowX, elbowY, wristX, wristY, 19, driver.skin);
        ctx.save();
        ctx.translate(wristX, wristY);
        ctx.rotate(side * (pump * 0.9 - 0.42));
        limb(ctx, -side * 5, 11, side * 6, 11, 6, '#ffcc35');
        if (pump > 0.35) limb(ctx, -side * 5, -3, -side * 6, -24, 8, driver.skin);
        limb(ctx, -5, -2, 5, -2, 18, driver.skin);
        limb(ctx, -side * 9, 2, -side * 6, -3, 7, driver.skin);
        ctx.restore();
    }
    drawDoucheyTorso(ctx, driver, 102, 87);
    ctx.translate(0, -32 + Math.sin(phase * 2) * 4);
    ctx.rotate(Math.sin(phase - 0.58) * 0.31);
    ctx.scale(1.1, 1.1);
    drawSmugHead(ctx, driver, time);
    ctx.restore();
}

export function drawVictory(ctx, driver, rival, time, playerWon, crashReason, level = 1) {
    const headline = playerWon ? 'YOU WIN!' : `${driver.firstName} WINS!`;
    const subtitle = level === 2 && playerWon ? 'GOOD LUCK GETTING HOME.' :
        crashReason === 'CRASH' ? 'YOU WRECKED IN TRAFFIC!' :
        crashReason === 'OVERHEAT' ? 'YOUR ENGINE OVERHEATED!' :
        `${driver.firstName} SMOKED ${rival.firstName}!`;
    const { width, height } = ctx.canvas;
    ctx.save();
    ctx.translate(width / 2, 0);
    ctx.fillStyle = '#020616cf';
    ctx.fillRect(-width / 2, 0, width, height);
    const spot = ctx.createRadialGradient(0, 365, 12, 0, 365, 335);
    spot.addColorStop(0, driver.suitColor + 'c0');
    spot.addColorStop(1, driver.suitColor + '00');
    ctx.fillStyle = spot;
    ctx.fillRect(-340, 25, 680, 680);
    const colors = ['#fb3469', '#ffd039', '#f8ffff', '#64dfff', driver.suitColor];
    for (let i = 0; i < 96; i++) {
        const x = (i * 307 % width) - width / 2 + Math.sin(time * 3 + i) * 30;
        const y = ((i * 137 + time * (99 + i % 7 * 21)) % (height + 24)) - 12;
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(i + time * 4);
        ctx.fillStyle = colors[i % colors.length];
        ctx.fillRect(-5, -2, 10, 5 * Math.cos(time * 7 + i));
        ctx.restore();
    }

    ctx.textAlign = 'center';
    ctx.font = 'italic 90px Impact, "Arial Black", sans-serif';
    ctx.fillStyle = '#fa195b';
    ctx.fillText(headline, 3, 105, 620);
    ctx.fillStyle = '#fff';
    ctx.fillText(headline, 0, 100, 620);
    ctx.font = 'italic 900 21px Arial, sans-serif';
    ctx.fillStyle = '#ffe779';
    ctx.fillText(subtitle, 0, 138);

    ctx.save();
    ctx.translate(0, 538);
    ctx.fillStyle = '#000a';
    ctx.beginPath();
    ctx.ellipse(0, 4, 133, 12, 0, 0, 2 * Math.PI);
    ctx.fill();
    ctx.scale(1.24, 1.24);
    dance(ctx, driver, time);
    ctx.restore();

    for (let i = 0; i < 28; i++) {
        ctx.fillStyle = i % 2 ? '#f1fcff' : '#0c1324';
        ctx.fillRect(-196 + i * 14, 556, 14, 14);
        ctx.fillRect(182 - i * 14, 570, 14, 14);
    }
    ctx.fillStyle = '#060e21';
    ctx.fillRect(-245, 605, 490, 56);
    ctx.font = 'bold 18px Arial, sans-serif';
    ctx.fillStyle = '#56e8ff';
    const enterAction = level === 2 ? 'RUN AGAIN' : playerWon ? 'NEXT LEVEL' : 'REMATCH';
    ctx.fillText(`ENTER   ${enterAction}`, -113, 640);
    ctx.fillStyle = '#fff';
    ctx.fillText('M   GARAGE', 111, 640);
    if (level === 1 && playerWon) {
        ctx.fillStyle = '#7329c9';
        ctx.fillRect(-175, 667, 350, 43);
        ctx.fillStyle = '#fff';
        ctx.fillText('[ 2 ]     LEVEL 2    /    ALIEN NOS   »', 0, 695);
    }
    ctx.restore();
}
