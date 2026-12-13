// --- main.js ---
import './music.js?v=8';
import { drawMenu, menuHit } from './menu.js?v=8';
import { glow, lightStreet, makeRoad, reflect } from './lighting.js?v=8';
import { CAR_TYPES, randRange, clamp } from './utils.js?v=7';
import { Input } from './input.js?v=8';
import { Car } from './car.js?v=8';
import { AIController } from './ai.js?v=7';
import { ParticleSystem } from './particles.js?v=8';
import {
    drawFlyingAccessory,
    drawDriverFlying,
    drawDriverSplatOnGlass
} from './drivers.js?v=7';

class Game {
    constructor() {
        this.canvas = document.getElementById('gameCanvas');
        this.ctx = this.canvas.getContext('2d');

        // States: MENU, RACING, FINISHED
        this.gameState = 'MENU';

        // Menu Selection
        this.selectedCarIndex = 0;
        this.lastInputTime = 0; // Debounce
        const hitTest = event => {
            if (this.gameState !== 'MENU') return null;
            const rect = this.canvas.getBoundingClientRect();
            return menuHit((event.clientX - rect.left) * this.canvas.width / rect.width,
                (event.clientY - rect.top) * this.canvas.height / rect.height);
        };
        this.canvas.addEventListener('pointermove', event => {
            this.canvas.style.cursor = hitTest(event) === null ? '' : 'pointer';
        });
        this.canvas.addEventListener('click', event => {
            const hit = hitTest(event);
            if (hit === 'race') this.startRace();
            else if (hit === 'prev') this.cycleDriver(-1);
            else if (hit === 'next') this.cycleDriver(1);
            else if (hit !== null) this.selectedCarIndex = hit;
        });

        this.raceStarted = false;
        this.raceFinished = false;
        this.countdownTime = 3.0; // Seconds

        // Game World & 4-Lane W 49th Street Dimensions
        this.finishLineY = -12000;
        this.roadWidth = 340;
        this.asphalt = this.ctx.createPattern(makeRoad(this.roadWidth), 'repeat');
        this.vignette = this.ctx.createRadialGradient(640, 370, 205, 640, 370, 760);
        this.vignette.addColorStop(0, '#01051900');
        this.vignette.addColorStop(0.7, '#0308203a');
        this.vignette.addColorStop(1, '#010418bc');
        this.roadX = this.canvas.width / 2 - this.roadWidth / 2;
        this.overpassY = -4580;
        this.overpassHeight = 310;

        // Entities will be init after selection
        this.car1 = null;
        this.car2 = null;
        this.aiController = null;
        this.playerDriver = CAR_TYPES[0].driver;
        this.aiDriver = CAR_TYPES[1].driver;

        // Landscape, Traffic, Overpass & Cross-Street objects
        this.envObjects = [];
        this.groundDetails = [];
        this.sideStreets = [];
        this.trafficCars = [];
        this.overpassCars = [];
        this.worldParticles = new ParticleSystem();

        // High-Speed & NOS Screen Blur / Camera Feel
        this.speedBlurAmount = 0.0;
        this.cameraLeadOffset = 0.0;
        this.carTrailHistory = [];

        // Funny Driver Camera-Splat (Player) & Fast Non-Distracting Camera-Bounce (Opponent)
        this.driverSplat = null;
        this.opponentBounce = null;
        this.pendingEndMessage = null;

        // UI Elements
        this.ui = {
            p1: {
                title: document.querySelector('#p1-panel h2'),
                speed: document.getElementById('p1-speed'),
                fuel: document.getElementById('p1-fuel'),
                temp: document.getElementById('p1-temp')
            },
            p2: {
                title: document.querySelector('#p2-panel h2'),
                speed: document.getElementById('p2-speed'),
                fuel: document.getElementById('p2-fuel'),
                temp: document.getElementById('p2-temp')
            },
            centerMsg: document.getElementById('center-message'),
            countLabel: document.querySelector('#ui-layer h2')
        };

        // Hide UI initially
        document.getElementById('ui-layer').style.display = 'none';

        this.lastTime = 0;

        // Bind loop
        this.loop = this.loop.bind(this);
        requestAnimationFrame(this.loop);
    }

    startRace() {
        this.canvas.style.cursor = '';
        this.gameState = 'RACING';
        this.raceStarted = false;
        this.raceFinished = false;
        this.countdownTime = 3.0;
        this.speedBlurAmount = 0.0;
        this.cameraLeadOffset = 0.0;
        this.carTrailHistory = [];
        this.driverSplat = null;
        this.opponentBounce = null;
        this.pendingEndMessage = null;

        // Show UI
        document.getElementById('ui-layer').style.display = 'flex';
        this.ui.centerMsg.textContent = "";
        this.ui.centerMsg.style.fontSize = "5em";

        // Init Cars & Selected Douchey Meng Drivers
        const startY = 600;
        const playerStats = CAR_TYPES[this.selectedCarIndex];
        this.playerDriver = playerStats.driver;

        // Player (Left-center lane)
        this.car1 = new Car(this, this.canvas.width / 2 - 80, startY, false, playerStats.color);

        // Rival Meng (Right-center lane)
        const aiIndex = (this.selectedCarIndex + 1) % CAR_TYPES.length;
        const aiStats = CAR_TYPES[aiIndex];
        this.aiDriver = aiStats.driver;
        this.car2 = new Car(this, this.canvas.width / 2 + 36, startY, true, aiStats.color);

        // Update HUD panel titles with the racers' names
        if (this.ui.p1.title) this.ui.p1.title.textContent = `YOU: ${this.playerDriver.firstName}`;
        if (this.ui.p2.title) this.ui.p2.title.textContent = `RIVAL: ${this.aiDriver.firstName}`;

        this.aiController = new AIController(this.car2);

        // Generate dynamic roadside environment, traffic & red-light intersections
        this.generateEnvironment();
    }

    returnToMenu() {
        this.gameState = 'MENU';
        this.raceStarted = false;
        this.raceFinished = false;
        this.driverSplat = null;
        this.opponentBounce = null;
        this.pendingEndMessage = null;
        this.lastInputTime = 0;
        this.ui.centerMsg.textContent = "";
        document.getElementById('ui-layer').style.display = 'none';
    }

    cycleDriver(step) {
        this.selectedCarIndex = (this.selectedCarIndex + step + CAR_TYPES.length) % CAR_TYPES.length;
        this.lastInputTime = 0;
    }

    updateMenu(dt) {
        this.lastInputTime += dt;
        if (this.lastInputTime < 0.15) return;

        if (Input.keys['arrowleft'] || Input.keys['arrowup'] || Input.keys['a'] || Input.keys['w']) {
            this.cycleDriver(-1);
        }
        if (Input.keys['arrowright'] || Input.keys['arrowdown'] || Input.keys['d'] || Input.keys['s']) {
            this.cycleDriver(1);
        }
        if (Input.keys['enter']) {
            this.startRace();
            this.lastInputTime = 0;
        }
    }

    onCarExploded(car, reason = "OVERHEAT") {
        if (this.raceFinished) return;

        const isPlayer = (car === this.car1);
        const cameraY = this.car1.y - (this.canvas.height * 0.72) - this.cameraLeadOffset;

        if (isPlayer) {
            const rivalName = this.aiDriver ? this.aiDriver.firstName : "COMPUTER";
            const msg = reason === "CRASH"
                ? `💥 TRAFFIC WRECK! 💥\n\nYOU CRASHED & EXPLODED!\n${rivalName} WINS!`
                : `💥 KABOOM! 💥\n\nENGINE OVERHEATED!\n${rivalName} WINS!`;

            // Trigger the hilarious player-driver camera-splat & comical slide-down animation!
            const screenX = this.car1.x + this.car1.width / 2;
            const screenY = (this.car1.y + this.car1.height / 2) - cameraY;
            this.triggerDriverSplat(screenX, screenY, this.playerDriver, reason);

            // End race immediately (so Enter restarts anytime), reveal big banner after the splat slides down!
            this.raceFinished = true;
            this.gameState = 'FINISHED';
            this.statusBannerTimer = 0;
            this.ui.centerMsg.textContent = "";
            this.pendingEndMessage = msg + "\n\nENTER: RESTART  |  M: SWITCH MENG";
        } else {
            // Rival crashed or overheated: do NOT end the race early!
            // Trigger a FAST, off-center, non-distracting rival camera bounce ("BOING!") while you keep driving!
            const screenX = clamp(this.car2.x + this.car2.width / 2, 180, this.canvas.width - 180);
            const screenY = clamp((this.car2.y + this.car2.height / 2) - cameraY, 80, this.canvas.height - 60);
            this.triggerOpponentBounce(screenX, screenY, this.aiDriver, reason);

            const rivalName = this.aiDriver ? this.aiDriver.firstName : "RIVAL";
            this.ui.centerMsg.style.fontSize = "2.1em";
            this.ui.centerMsg.textContent = reason === "CRASH"
                ? `💥 ${rivalName} WRECKED IN TRAFFIC!\nREACH THE FINISH TO WIN! 🏁`
                : `💥 ${rivalName} BLEW HIS ENGINE!\nREACH THE FINISH TO WIN! 🏁`;
            this.statusBannerTimer = 2.4;
        }
    }

    triggerOpponentBounce(startX, startY, driver, reason = "CRASH") {
        // Fast, punchy, off-center camera bounce so it's hilarious WITHOUT distracting your driving!
        const impactX = this.canvas.width * 0.77;
        const impactY = this.canvas.height * 0.30;

        // Compact mini glass crack that fades right after they bounce off
        const cracks = [];
        for (let i = 0; i < 6; i++) {
            const a = (i / 6) * Math.PI * 2 + randRange(-0.2, 0.2);
            const len = randRange(45, 95);
            cracks.push([
                { x: impactX, y: impactY },
                { x: impactX + Math.cos(a + 0.1) * len * 0.5, y: impactY + Math.sin(a + 0.1) * len * 0.5 },
                { x: impactX + Math.cos(a) * len, y: impactY + Math.sin(a) * len }
            ]);
        }

        this.opponentBounce = {
            active: true,
            t: 0,
            launchDur: 0.22,  // Snappy zoom-in!
            stickDur: 0.26,   // Quick hilarious squish against the side of the lens!
            bounceDur: 0.56,  // Rapid comical spring-ricochet off the right edge!
            startX,
            startY,
            impactX,
            impactY,
            driver: driver || CAR_TYPES[1].driver,
            reason,
            impactTap: 0,
            hitTriggered: false,
            cracks,
            prop: {
                type: (driver && driver.propType) || "aviators",
                x: startX,
                y: startY,
                vx: -260,
                vy: -240,
                rot: 0,
                vrot: 13,
                scale: 0.25
            }
        };
    }

    updateOpponentBounce(dt) {
        const ob = this.opponentBounce;
        if (!ob || !ob.active) return;

        ob.t += dt;

        // Flying douchey shades/cap
        if (ob.t > 0.04) {
            ob.prop.x += ob.prop.vx * dt;
            ob.prop.y += ob.prop.vy * dt;
            ob.prop.vy += 680 * dt;
            ob.prop.rot += ob.prop.vrot * dt;
            ob.prop.scale = Math.min(0.85, ob.prop.scale + dt * 1.6);
        }

        if (ob.t >= ob.launchDur && !ob.hitTriggered) {
            ob.hitTriggered = true;
            ob.impactTap = 4.5; // Tiny gentle screen tap so steering isn't disrupted!
        }

        if (ob.impactTap > 0) {
            ob.impactTap = Math.max(0, ob.impactTap - dt * 28);
        }

        if (ob.t >= ob.launchDur + ob.stickDur + ob.bounceDur) {
            ob.active = false;
        }
    }

    triggerDriverSplat(startX, startY, driver, reason) {
        const impactX = clamp(this.canvas.width * 0.5 + randRange(-35, 35), 420, 860);
        const impactY = this.canvas.height * 0.40;

        // Pre-generate jagged radial glass-crack spiderweb on the camera lens
        const cracks = [];
        const rayCount = 11;
        for (let i = 0; i < rayCount; i++) {
            const baseAngle = (i / rayCount) * Math.PI * 2 + randRange(-0.18, 0.18);
            const len = randRange(95, 240);
            const pts = [{ x: impactX, y: impactY }];
            const segs = 4;
            for (let s = 1; s <= segs; s++) {
                const frac = s / segs;
                const jitterAng = baseAngle + randRange(-0.14, 0.14);
                pts.push({
                    x: impactX + Math.cos(jitterAng) * len * frac,
                    y: impactY + Math.sin(jitterAng) * len * frac
                });
            }
            cracks.push(pts);
        }

        // Pre-generate 2 jagged concentric fracture rings around impact center
        const ringCracks = [];
        for (const ringR of [48, 96]) {
            const ringPts = [];
            const steps = 12;
            for (let i = 0; i <= steps; i++) {
                const a = (i / steps) * Math.PI * 2;
                const r = ringR + randRange(-10, 10);
                ringPts.push({
                    x: impactX + Math.cos(a) * r,
                    y: impactY + Math.sin(a) * r
                });
            }
            ringCracks.push(ringPts);
        }

        const activeDriver = driver || this.playerDriver || CAR_TYPES[0].driver;

        this.driverSplat = {
            active: true,
            t: 0,
            launchDur: 0.42,
            stuckDur: 0.85,
            startX,
            startY,
            impactX,
            impactY,
            driver: activeDriver,
            reason,
            slideDist: 0,
            slideVy: 0,
            impactShake: 0,
            hitTriggered: false,
            bannerShown: false,
            cracks,
            ringCracks,
            smokePuffs: [],
            smokeTimer: 0,
            // Signature douchey prop (shades / backwards snapback!) flying off mid-air
            prop: {
                type: activeDriver.propType || "pitvipers",
                x: startX,
                y: startY,
                vx: randRange(190, 290) * (Math.random() < 0.5 ? 1 : -1),
                vy: -360,
                rot: 0,
                vrot: randRange(9, 14),
                scale: 0.25
            }
        };
    }

    updateDriverSplat(dt) {
        const ds = this.driverSplat;
        if (!ds || !ds.active) return;

        ds.t += dt;

        // Animate ejected douchey shades/snapback flying away
        if (ds.t > 0.05 && ds.prop) {
            ds.prop.x += ds.prop.vx * dt;
            ds.prop.y += ds.prop.vy * dt;
            ds.prop.vy += 680 * dt;
            ds.prop.rot += ds.prop.vrot * dt;
            ds.prop.scale = Math.min(1.15, ds.prop.scale + dt * 1.4);
        }

        // Trigger heavy camera impact shake the exact moment the driver face-plants the lens!
        if (ds.t >= ds.launchDur && !ds.hitTriggered) {
            ds.hitTriggered = true;
            ds.impactShake = 20;
        }

        // Decay camera impact shake
        if (ds.impactShake > 0) {
            ds.impactShake = Math.max(0, ds.impactShake - dt * 52);
        }

        const st = ds.t - ds.launchDur; // Time since splatting onto camera glass
        if (st >= 0) {
            // Emit rising wisps of charred smoke from singed hair while on screen
            const currentY = ds.impactY + ds.slideDist;
            if (currentY < this.canvas.height + 160) {
                ds.smokeTimer += dt;
                if (ds.smokeTimer > 0.09) {
                    ds.smokeTimer = 0;
                    ds.smokePuffs.push({
                        x: ds.impactX + randRange(-48, 48),
                        y: currentY - 68 + randRange(-12, 12),
                        vx: randRange(-18, 18),
                        vy: randRange(-65, -35),
                        r: randRange(7, 15),
                        life: 1.0
                    });
                }
            }

            for (let i = ds.smokePuffs.length - 1; i >= 0; i--) {
                const p = ds.smokePuffs[i];
                p.x += p.vx * dt;
                p.y += p.vy * dt;
                p.r += dt * 14;
                p.life -= dt * 0.85;
                if (p.life <= 0) ds.smokePuffs.splice(i, 1);
            }

            // Tiny suction-creep during stuck pause, then hilarious sticky squeak-stutter slide!
            if (st < ds.stuckDur) {
                ds.slideDist += 4.5 * dt;
            } else {
                const sl = st - ds.stuckDur;
                if (sl < 1.55) {
                    // Sticky rubber-on-glass squeak-stutter slide!
                    const squeakPulse = Math.pow(Math.sin(sl * 7.2), 2);
                    ds.slideVy = (28 + sl * 105) * (0.18 + 0.82 * squeakPulse);
                } else {
                    // Suction finally gives out -> accelerates comically off the bottom of the screen!
                    ds.slideVy += 780 * dt;
                }
                ds.slideDist += ds.slideVy * dt;
            }
        }

        // Reveal the centered Game Over banner once the driver has slid mostly off the bottom of the screen
        if (!ds.bannerShown && this.pendingEndMessage && (ds.impactY + ds.slideDist > this.canvas.height - 40 || ds.t >= 3.4)) {
            ds.bannerShown = true;
            this.ui.centerMsg.textContent = this.pendingEndMessage;
            this.ui.centerMsg.style.fontSize = "3em";
        }
    }

    checkFinish() {
        if (this.raceFinished) return;

        const rivalName = this.aiDriver ? this.aiDriver.firstName : "COMPUTER";
        if (this.car1.y < this.finishLineY && !this.car1.hasExploded) {
            this.car1.hasFinished = true;
            // Funny salty-loser camera bounce when you beat the rival Meng across the finish line!
            if (!this.opponentBounce || !this.opponentBounce.active) {
                const cameraY = this.car1.y - (this.canvas.height * 0.72) - this.cameraLeadOffset;
                const sx = clamp(this.car2.x + this.car2.width / 2, 220, this.canvas.width - 220);
                const sy = clamp((this.car2.y + this.car2.height / 2) - cameraY, 120, this.canvas.height - 80);
                this.triggerOpponentBounce(sx, sy, this.aiDriver, "LOST");
            }
            this.endRace(`YOU SMOKED ${rivalName}! 🏁`);
        } else if (this.car2.y < this.finishLineY && !this.car2.hasExploded) {
            this.car2.hasFinished = true;
            this.endRace(`${rivalName} WINS! 🏁`);
        }
    }

    endRace(message) {
        this.raceFinished = true;
        this.gameState = 'FINISHED';
        this.statusBannerTimer = 0;
        this.ui.centerMsg.textContent = message + "\n\nENTER: RESTART  |  M: SWITCH MENG";
        this.ui.centerMsg.style.fontSize = "2.8em";
    }

    reset() {
        this.gameState = 'RACING';
        this.raceStarted = false;
        this.raceFinished = false;
        this.countdownTime = 3.0;
        this.statusBannerTimer = 0;
        this.speedBlurAmount = 0.0;
        this.cameraLeadOffset = 0.0;
        this.carTrailHistory = [];
        this.driverSplat = null;
        this.opponentBounce = null;
        this.pendingEndMessage = null;

        const startY = 600;
        const playerStats = CAR_TYPES[this.selectedCarIndex];
        this.playerDriver = playerStats.driver;
        this.car1 = new Car(this, this.canvas.width / 2 - 80, startY, false, playerStats.color);

        const aiIndex = (this.selectedCarIndex + 1) % CAR_TYPES.length;
        const aiStats = CAR_TYPES[aiIndex];
        this.aiDriver = aiStats.driver;
        this.car2 = new Car(this, this.canvas.width / 2 + 36, startY, true, aiStats.color);

        if (this.ui.p1.title) this.ui.p1.title.textContent = `YOU: ${this.playerDriver.firstName}`;
        if (this.ui.p2.title) this.ui.p2.title.textContent = `RIVAL: ${this.aiDriver.firstName}`;

        this.aiController = new AIController(this.car2);

        this.ui.centerMsg.textContent = "";
        this.ui.centerMsg.style.fontSize = "5em";

        this.generateEnvironment();
    }

    updateTrafficAndCollisions(dt) {
        this.worldParticles.update(dt);

        // 0. Always animate elevated SR-826 Palmetto Expressway overhead traffic
        for (const oc of this.overpassCars) {
            oc.x += oc.dir * oc.speed * dt;
            oc.wheelPhase = (oc.wheelPhase || 0) + oc.speed * 0.45 * dt;
            if (oc.dir === 1 && oc.x > this.canvas.width + 280) {
                oc.x = -280;
            } else if (oc.dir === -1 && oc.x < -280) {
                oc.x = this.canvas.width + 280;
            }
        }

        if (!this.raceStarted) return;

        // 1. Update forward-moving civilian traffic cars on W 49th Street
        // (They yield before red-light intersections so they don't pile into cross-traffic)
        for (const tc of this.trafficCars) {
            if (tc.exploded) continue;
            let blockedByRedLight = false;
            for (const cs of this.sideStreets) {
                const distToStopBar = tc.y - (cs.y + cs.h + 18);
                if (distToStopBar > 0 && distToStopBar < 45) {
                    blockedByRedLight = true;
                    break;
                }
            }
            if (!blockedByRedLight) {
                tc.y -= tc.speed * dt;
                tc.wheelPhase += tc.speed * 0.42 * dt;
            }
        }

        // 2. Update horizontal cross-traffic cars blowing through green side-streets (our red lights!)
        for (const cs of this.sideStreets) {
            if (!cs.crossCars) continue;
            for (const cc of cs.crossCars) {
                if (cc.exploded) continue;
                cc.x += cc.dir * cc.speed * dt;
                cc.wheelPhase = (cc.wheelPhase || 0) + cc.speed * 0.42 * dt;
                // Wide wrap span so there are generous open gaps across the intersection
                if (cc.dir === 1 && cc.x > this.canvas.width + 260) {
                    cc.x = -260;
                } else if (cc.dir === -1 && cc.x < -260) {
                    cc.x = this.canvas.width + 260;
                }
            }
        }

        // 3. Check Player vs AI side-by-side bump
        if (!this.car1.hasExploded && !this.car2.hasExploded) {
            const dx = (this.car1.x + this.car1.width / 2) - (this.car2.x + this.car2.width / 2);
            const dy = Math.abs((this.car1.y + this.car1.height / 2) - (this.car2.y + this.car2.height / 2));
            if (Math.abs(dx) < 38 && dy < 70) {
                const push = dx >= 0 ? 1 : -1;
                this.car1.x += push * 4;
                this.car2.x -= push * 4;
                this.car1.velocity.x = push * 90;
                this.car2.velocity.x = -push * 90;
            }
        }

        // 4. Check Race Cars vs Traffic Cars & Cross-Street Cars (Forgiving inner hitbox)
        const racers = [this.car1, this.car2];
        const padX = 10;
        const padY = 10;

        for (const racer of racers) {
            if (!racer || racer.hasExploded || racer.hasFinished) continue;

            const rx1 = racer.x + padX;
            const ry1 = racer.y + padY;
            const rx2 = racer.x + racer.width - padX;
            const ry2 = racer.y + racer.height - padY;

            // Check against forward traffic cars (42x80)
            for (const tc of this.trafficCars) {
                if (tc.exploded) continue;
                const tx1 = tc.x + padX;
                const ty1 = tc.y + padY;
                const tx2 = tc.x + tc.w - padX;
                const ty2 = tc.y + tc.h - padY;

                if (rx1 < tx2 && rx2 > tx1 && ry1 < ty2 && ry2 > ty1) {
                    tc.exploded = true;
                    this.worldParticles.emit(tc.x + tc.w / 2, tc.y + tc.h / 2, 55, {
                        color: '#ff6b00',
                        speedMin: 50,
                        speedMax: 280,
                        sizeMin: 4,
                        sizeMax: 10,
                        lifeMin: 0.4,
                        lifeMax: 1.0
                    });
                    racer.explode("CRASH");
                    break;
                }
            }

            if (racer.hasExploded) continue;

            // Check against horizontal cross-street traffic cars (forgiving inner core)
            for (const cs of this.sideStreets) {
                if (!cs.crossCars) continue;
                if (ry2 < cs.y - 20 || ry1 > cs.y + cs.h + 20) continue;

                for (const cc of cs.crossCars) {
                    if (cc.exploded) continue;
                    const cx1 = cc.x - 28;
                    const cy1 = cc.y - 13;
                    const cx2 = cc.x + 28;
                    const cy2 = cc.y + 13;

                    if (rx1 < cx2 && rx2 > cx1 && ry1 < cy2 && ry2 > cy1) {
                        cc.exploded = true;
                        this.worldParticles.emit(cc.x, cc.y, 55, {
                            color: '#ff6b00',
                            speedMin: 50,
                            speedMax: 280,
                            sizeMin: 4,
                            sizeMax: 10,
                            lifeMin: 0.4,
                            lifeMax: 1.0
                        });
                        racer.explode("CRASH");
                        break;
                    }
                }
                if (racer.hasExploded) break;
            }
        }
    }

    update(dt) {
        if (this.gameState === 'MENU') {
            this.updateMenu(dt);
            return;
        }

        // Restart or Switch Character Logic (Finished State)
        if (this.gameState === 'FINISHED' || this.raceFinished) {
            if (Input.isPressed('enter')) {
                this.reset();
                return;
            }
            if (Input.isPressed('m') || Input.isPressed('escape')) {
                this.returnToMenu();
                return;
            }
        }

        // Clear temporary status banner (e.g. when AI crashes mid-race)
        if (this.statusBannerTimer > 0 && !this.raceFinished) {
            this.statusBannerTimer -= dt;
            if (this.statusBannerTimer <= 0) {
                this.ui.centerMsg.textContent = "";
                this.ui.centerMsg.style.fontSize = "5em";
            }
        }

        // Countdown
        if (this.gameState === 'RACING' && !this.raceStarted && !this.raceFinished) {
            this.countdownTime -= dt;
            if (this.countdownTime <= 0) {
                this.raceStarted = true;
                this.ui.centerMsg.textContent = "";
            } else {
                const count = Math.ceil(this.countdownTime);
                this.ui.centerMsg.textContent = count > 0 ? count : "GO!";
            }
        }

        // Entities
        if (this.car1) this.car1.update(dt);
        if (this.car2) this.car2.update(dt);
        if (this.aiController) this.aiController.update(dt);

        this.updateTrafficAndCollisions(dt);

        if (this.driverSplat && this.driverSplat.active) {
            this.updateDriverSplat(dt);
        }
        if (this.opponentBounce && this.opponentBounce.active) {
            this.updateOpponentBounce(dt);
        }

        // Update High-Speed Blur & NOS Afterimage Trail
        if (this.car1) {
            const p1Speed = this.car1.getSpeed();
            const targetBlur = this.car1.isBoosting
                ? clamp((p1Speed - 280) / 520, 0.45, 1.0)
                : clamp((p1Speed - 420) / 350, 0.0, 0.35);
            this.speedBlurAmount += (targetBlur - this.speedBlurAmount) * Math.min(1, dt * 8.0);

            const targetCamLead = this.car1.isBoosting ? 75.0 : clamp((p1Speed - 250) * 0.12, 0, 35);
            this.cameraLeadOffset += (targetCamLead - this.cameraLeadOffset) * Math.min(1, dt * 5.0);

            if (this.car1.isBoosting && !this.car1.hasExploded) {
                this.carTrailHistory.unshift({
                    x: this.car1.x,
                    y: this.car1.y,
                    steerAngle: this.car1.steerAngle,
                    wheelieAmount: this.car1.wheelieAmount
                });
                if (this.carTrailHistory.length > 4) {
                    this.carTrailHistory.pop();
                }
            } else if (this.carTrailHistory.length > 0) {
                this.carTrailHistory.pop();
            }
        }

        this.checkFinish();

        // UI Updates
        if (this.car1) {
            this.updateUI(this.car1, this.ui.p1);
            this.updateUI(this.car2, this.ui.p2);
        }
    }

    updateUI(car, uiElements) {
        // Convert pixel speed to exciting street MPH readout
        const mph = Math.floor(car.getSpeed() * 0.24);
        uiElements.speed.textContent = mph;
        uiElements.fuel.style.width = `${car.rocketFuel}%`;
        uiElements.temp.style.width = `${car.temperature}%`;

        // Fuel Bar Warning (Empty or Low Fuel)
        if (car.rocketFuel <= 0) {
            uiElements.fuel.parentElement.style.border = "2px solid #ff4757";
        } else if (car.rocketFuel <= 22) {
            uiElements.fuel.parentElement.style.border = "2px solid #ffa502";
        } else {
            uiElements.fuel.parentElement.style.border = "none";
        }

        // Temp Bar Color Warning
        if (car.temperature > car.dangerTemperature) {
            uiElements.temp.parentElement.style.border = "2px solid red";
        } else {
            uiElements.temp.parentElement.style.border = "none";
        }
    }

    generatePalmData(x, y, side, species = null) {
        const chosenSpecies = species || (Math.random() < 0.55 ? 'royal' : 'coconut');
        const frondCount = chosenSpecies === 'royal' ? 13 : 11;
        const leafRadius = chosenSpecies === 'royal' ? randRange(31, 38) : randRange(27, 34);
        const fronds = [];

        for (let f = 0; f < frondCount; f++) {
            const baseAngle = (f / frondCount) * Math.PI * 2 + randRange(-0.14, 0.14);
            const lenMult = randRange(0.84, 1.15);
            const curveBend = randRange(-0.28, 0.28);
            const layer = f % 3;
            fronds.push({ baseAngle, lenMult, curveBend, layer });
        }

        return {
            x,
            y,
            w: 58,
            h: chosenSpecies === 'royal' ? randRange(82, 102) : randRange(72, 92),
            type: 'tree_palm',
            side,
            species: chosenSpecies,
            curveDirection: (Math.random() < 0.5 ? -1 : 1) * (chosenSpecies === 'royal' ? 0.35 : 1.0),
            rotationOffset: Math.random() * Math.PI * 2,
            leafRadius,
            fronds,
            hasPlanter: Math.random() < 0.7
        };
    }

    createStripMallObject(side, yTop, height, roadX, roadWidth, storeBrands, plazaNames) {
        // Scaled 1:1 with real 80x42 ground-level cars:
        // 20px colonnade walkway + 94px parking stalls + 96px drive aisle = 210px lot
        const parkW = 210;
        const bldgW = 195;
        const parkX = side === 'left' ? (roadX - 35 - parkW) : (roadX + roadWidth + 35);
        const bldgX = side === 'left' ? (parkX - bldgW) : (parkX + parkW);

        const stuccoPalettes = [
            { wall: '#f7efe1', trim: '#c85a32', roof: '#d5d8dc', tile: '#b84a27' },
            { wall: '#f5d6c6', trim: '#a93226', roof: '#cbd0d6', tile: '#a04000' },
            { wall: '#f9ebae', trim: '#b7950b', roof: '#d0d3d4', tile: '#ba4a00' },
            { wall: '#eaecee', trim: '#2471a3', roof: '#bfc9ca', tile: '#c0392b' },
            { wall: '#f2e3c6', trim: '#1e8449', roof: '#cfd4d8', tile: '#af4625' }
        ];
        const palette = stuccoPalettes[Math.floor(Math.random() * stuccoPalettes.length)];

        const numBays = height >= 415 ? 4 : 3;
        const shuffled = [...storeBrands].sort(() => 0.5 - Math.random());
        const bays = [];
        for (let b = 0; b < numBays; b++) {
            bays.push(shuffled[b % shuffled.length]);
        }

        // Full-size stalls (56px wide x 94px deep) to fit full 42x80 parked cars cleanly
        const stallStep = 56;
        const startStallY = yTop + 66;
        const endStallY = yTop + height - 66;
        const parkedCars = [];
        const parkedColors = [
            '#95a5a6', '#7f8c8d', '#dcdde1', '#c8b89a', '#57606f',
            '#4a6984', '#b33939', '#218c74', '#d1ccc0', '#40407a',
            '#cc8e35', '#34495e'
        ];
        const parkedBodyTypes = ['sedan', 'sedan', 'suv', 'pickup', 'minivan'];

        const totalStalls = Math.max(1, Math.floor((endStallY - startStallY) / stallStep));
        let stallIndex = 0;
        for (let sy = startStallY; sy <= endStallY - stallStep + 2; sy += stallStep) {
            const isHandicap = (stallIndex === Math.floor(totalStalls / 2));
            if (Math.random() < 0.72) {
                parkedCars.push({
                    stallY: sy,
                    color: parkedColors[Math.floor(Math.random() * parkedColors.length)],
                    bodyType: parkedBodyTypes[Math.floor(Math.random() * parkedBodyTypes.length)],
                    facingIn: Math.random() < 0.80,
                    lightsOn: Math.random() < 0.14,
                    isHandicap
                });
            }
            stallIndex++;
        }

        const plazaName = plazaNames[Math.floor(Math.random() * plazaNames.length)];

        return {
            x: side === 'left' ? bldgX : parkX,
            y: yTop,
            w: parkW + bldgW,
            h: height,
            parkX,
            parkW,
            bldgX,
            bldgW,
            type: 'strip_mall',
            side,
            palette,
            bays,
            parkedCars,
            plazaName,
            driveways: [
                { y: yTop + 12, h: 46 },
                { y: yTop + height - 58, h: 46 }
            ]
        };
    }

    generateEnvironment() {
        this.envObjects = [];
        this.groundDetails = [];
        this.sideStreets = [];
        this.trafficCars = [];
        this.overpassCars = [];
        this.worldParticles = new ParticleSystem();

        const roadX = this.roadX;
        const roadWidth = this.roadWidth;

        // 1. Generate organic ground patches
        const trackLength = 600 - (this.finishLineY - 1000);
        const detailCount = Math.floor(trackLength / 35);

        for (let i = 0; i < detailCount; i++) {
            const side = Math.random() < 0.5 ? 'left' : 'right';
            const x = side === 'left'
                ? randRange(15, roadX - 45)
                : randRange(roadX + roadWidth + 45, this.canvas.width - 15);
            const y = randRange(this.finishLineY - 1000, 700);
            const size = randRange(3, 9);
            const type = Math.random() < 0.4 ? 'sand_patch' : 'grass_patch';
            const color = type === 'grass_patch'
                ? (Math.random() < 0.5 ? '#0e2d2b' : '#0b272a')
                : (Math.random() < 0.5 ? '#344140' : '#26393c');

            this.groundDetails.push({ x, y, size, color, type });
        }

        // Authentic W 49th Street (Hialeah) Storefront Brands
        const storeBrands = [
            { name: "ÑOO QUE BARATO", sub: "DISCOUNT DEPT", neonColor: "#ffeb3b", awningColor: "#d32f2f", striped: true },
            { name: "LA CARRETA", sub: "CUBAN CUISINE", neonColor: "#ff5252", awningColor: "#b71c1c", hasVentanita: true },
            { name: "CAFE CUBANO", sub: "VENTANITA 24H", neonColor: "#ff9f43", awningColor: "#d35400", hasVentanita: true },
            { name: "FLANIGAN'S", sub: "SEAFOOD BAR", neonColor: "#2ed573", awningColor: "#1b5e20", striped: false },
            { name: "SEDANO'S", sub: "SUPERMARKET", neonColor: "#ff4757", awningColor: "#1565c0", striped: true },
            { name: "PANADERIA", sub: "PASTELITOS & PAN", neonColor: "#ffd180", awningColor: "#e65100", striped: true },
            { name: "BOTANICA", sub: "SAN LAZARO", neonColor: "#e056fd", awningColor: "#6a1b9a", striped: false },
            { name: "PELUQUERIA", sub: "BARBER SHOP", neonColor: "#54a0ff", awningColor: "#2c3e50", isBarber: true },
            { name: "JOYERIA ORO", sub: "14K & 18K GOLD", neonColor: "#feca57", awningColor: "#8d6e63", striped: false },
            { name: "ENVIO EXPRESS", sub: "GIROS & PAQUETES", neonColor: "#00d2d3", awningColor: "#006266", striped: true },
            { name: "FARMACIA", sub: "DISCOUNT MEDS", neonColor: "#1dd1a1", awningColor: "#10ac84", striped: false }
        ];

        const plazaNames = [
            "PALM SPRINGS MILE",
            "PLAZA W 49TH ST",
            "HIALEAH PLAZA",
            "CENTRO COMERCIAL",
            "LAS PALMAS PLAZA",
            "EL SOL SHOPPING"
        ];

        const billboardSlogans = [
            "W 49TH STREET", "HIALEAH DRAGS", "CAFE CON LECHE", "PALM SPRINGS MILE",
            "ÑOO QUE BARATO!", "MAX BOOST!", "LA VENTANITA", "DANGER ZONE", "NO SPEED LIMIT"
        ];

        // 2. Intersecting Hialeah Cross-Avenues with RED LIGHTS & Active Cross-Traffic!
        const crossStreetDefs = [
            { y: -900, name: "W 4TH AVE" },
            { y: -2650, name: "W 8TH AVE" },
            { y: -4100, name: "W 12TH AVE" },
            // (-4500 is the Palmetto SR-826 Highway Overpass)
            { y: -6400, name: "W 16TH AVE" },
            { y: -8500, name: "W 18TH AVE" },
            { y: -10500, name: "W 20TH AVE" }
        ];

        // Muted everyday commuter colors & body styles (sedan, suv, pickup, minivan)
        const trafficPalette = [
            '#95a5a6', '#7f8c8d', '#dcdde1', '#c8b89a', '#57606f',
            '#4a6984', '#6d3b3b', '#445c4c', '#84817a', '#b2bec3'
        ];
        const bodyTypes = ['sedan', 'sedan', 'suv', 'pickup', 'minivan'];

        for (const cs of crossStreetDefs) {
            const streetH = 148;
            const crossCars = [];

            // Active cross-traffic cars driving across W 49th Street through the intersection!
            // 1 Westbound car (top half) and 1 Eastbound car (bottom half) per intersection for fair gaps
            crossCars.push({
                x: randRange(250, 950),
                y: cs.y + streetH * 0.27,
                dir: -1,
                speed: randRange(125, 160),
                color: trafficPalette[Math.floor(Math.random() * trafficPalette.length)],
                bodyType: bodyTypes[Math.floor(Math.random() * bodyTypes.length)],
                wheelPhase: Math.random() * 50,
                exploded: false
            });

            crossCars.push({
                x: randRange(250, 950),
                y: cs.y + streetH * 0.73,
                dir: 1,
                speed: randRange(125, 160),
                color: trafficPalette[Math.floor(Math.random() * trafficPalette.length)],
                bodyType: bodyTypes[Math.floor(Math.random() * bodyTypes.length)],
                wheelPhase: Math.random() * 50,
                exploded: false
            });

            this.sideStreets.push({
                y: cs.y,
                h: streetH,
                name: cs.name,
                crossCars
            });

            // Corner Royal Palms flanking the cross-street intersection
            this.envObjects.push(this.generatePalmData(roadX - 75, cs.y - 45, 'left', 'royal'));
            this.envObjects.push(this.generatePalmData(roadX - 75, cs.y + streetH - 25, 'left', 'royal'));
            this.envObjects.push(this.generatePalmData(roadX + roadWidth + 25, cs.y - 45, 'right', 'royal'));
            this.envObjects.push(this.generatePalmData(roadX + roadWidth + 25, cs.y + streetH - 25, 'right', 'royal'));
        }

        // 3. Generate Civilian Traffic Cars driving along W 49th Street (spaced for smooth weaving!)
        const laneWidth = roadWidth / 4;
        const laneCenters = [
            roadX + laneWidth * 0.5,
            roadX + laneWidth * 1.5,
            roadX + laneWidth * 2.5,
            roadX + laneWidth * 3.5
        ];

        for (let ty = -300; ty > this.finishLineY + 700; ty -= randRange(700, 1020)) {
            // Skip spawning near intersections
            let nearIntersection = false;
            for (const cs of this.sideStreets) {
                if (ty > cs.y - 240 && ty < cs.y + cs.h + 240) {
                    nearIntersection = true;
                    break;
                }
            }
            if (nearIntersection) continue;

            // Spawn 1 civilian traffic car in a random lane (leaving 3 lanes open to weave!)
            const laneIdx = Math.floor(Math.random() * 4);
            const carW = 42;
            const carH = 80;
            const carX = laneCenters[laneIdx] - carW / 2 + randRange(-3, 3);

            this.trafficCars.push({
                x: carX,
                y: ty,
                w: carW,
                h: carH,
                speed: randRange(110, 155),
                color: trafficPalette[Math.floor(Math.random() * trafficPalette.length)],
                bodyType: bodyTypes[Math.floor(Math.random() * bodyTypes.length)],
                wheelPhase: Math.random() * 50,
                exploded: false
            });
        }

        // 3b. Generate Elevated Highway Traffic on the SR-826 Palmetto Expressway Overpass!
        // Closer to the overhead camera -> drawn at 1.32x perspective scale (106x56 cars & 186x62 semi-truck!)
        const overpassLanes = [
            { yOffset: 52, dir: -1, speedMin: 310, speedMax: 390 },  // Outer Westbound
            { yOffset: 116, dir: -1, speedMin: 360, speedMax: 440 }, // Inner Fast Westbound
            { yOffset: 194, dir: 1, speedMin: 360, speedMax: 440 },  // Inner Fast Eastbound
            { yOffset: 258, dir: 1, speedMin: 290, speedMax: 360 }   // Outer Eastbound (semi-truck lane)
        ];
        const highwayColors = [
            '#dcdde1', '#7f8c8d', '#2c3e50', '#c0392b', '#2980b9',
            '#d35400', '#57606f', '#e1b12c', '#ecf0f1', '#445c4c'
        ];
        // Populate 3 vehicles per lane spaced across the full bridge span so overhead traffic is always visible!
        overpassLanes.forEach((lane, laneIdx) => {
            const laneSpeed = randRange(lane.speedMin, lane.speedMax);
            for (let k = 0; k < 3; k++) {
                const startX = -180 + k * 560 + randRange(-55, 55);
                const isSemi = (laneIdx === 3 && k === 0) || (laneIdx === 0 && k === 1);
                this.overpassCars.push({
                    x: startX,
                    yOffset: lane.yOffset,
                    dir: lane.dir,
                    speed: laneSpeed,
                    isSemi,
                    color: highwayColors[Math.floor(Math.random() * highwayColors.length)],
                    bodyType: bodyTypes[Math.floor(Math.random() * bodyTypes.length)],
                    wheelPhase: Math.random() * 50
                });
            }
        });

        // Helper to check if a Y range collides with any Side Street or the Overpass
        const isZoneClear = (yTop, yBottom) => {
            if (yBottom > this.overpassY - 90 && yTop < this.overpassY + this.overpassHeight + 90) return false;
            for (const cs of this.sideStreets) {
                if (yBottom > cs.y - 45 && yTop < cs.y + cs.h + 45) return false;
            }
            return true;
        };

        // 4. Populate City Blocks along both sides of W 49th Street (starting right beside the starting line!)
        for (const side of ['left', 'right']) {
            let cursorY = 760;
            let blockCounter = 0;

            while (cursorY > this.finishLineY - 600) {
                const roll = (blockCounter % 3 !== 2) ? 0.1 : Math.random();

                if (roll < 0.65) {
                    const mallH = Math.floor(randRange(380, 445));
                    const yTop = cursorY - mallH;

                    if (isZoneClear(yTop, cursorY)) {
                        const mallObj = this.createStripMallObject(
                            side, yTop, mallH, roadX, roadWidth, storeBrands, plazaNames
                        );
                        this.envObjects.push(mallObj);

                        // Royal palms in the top & bottom landscaped planter islands of the parking lot
                        const islandPalmX = side === 'left'
                            ? mallObj.parkX + mallObj.parkW - 52
                            : mallObj.parkX - 6;

                        this.envObjects.push(this.generatePalmData(islandPalmX, yTop - 44, side, 'royal'));
                        this.envObjects.push(this.generatePalmData(islandPalmX, yTop + mallH - 58, side, 'royal'));

                        // Coconut palm flanking the lot corner between strip malls
                        const gapPalmX = side === 'left'
                            ? mallObj.bldgX + 45
                            : mallObj.bldgX + mallObj.bldgW - 105;
                        this.envObjects.push(this.generatePalmData(gapPalmX, yTop - 68, side, 'coconut'));

                        cursorY = yTop - randRange(65, 95);
                        blockCounter++;
                        continue;
                    }
                } else if (roll < 0.84) {
                    const standH = 95;
                    const standW = 125;
                    const yTop = cursorY - standH;
                    if (isZoneClear(yTop, cursorY)) {
                        const x = side === 'left' ? roadX - standW - 45 : roadX + roadWidth + 45;
                        this.envObjects.push({
                            x, y: yTop, w: standW, h: standH,
                            type: 'spectator_stand', side,
                            flashes: []
                        });
                        const palmX = side === 'left' ? x - 55 : x + standW + 10;
                        this.envObjects.push(this.generatePalmData(palmX, yTop, side, 'coconut'));
                        cursorY = yTop - randRange(50, 80);
                        blockCounter++;
                        continue;
                    }
                } else {
                    const billH = 64;
                    const billW = 108;
                    const yTop = cursorY - billH;
                    if (isZoneClear(yTop, cursorY)) {
                        const x = side === 'left' ? roadX - billW - 48 : roadX + roadWidth + 48;
                        this.envObjects.push({
                            x, y: yTop, w: billW, h: billH,
                            type: 'billboard', side,
                            slogan: billboardSlogans[Math.floor(Math.random() * billboardSlogans.length)]
                        });
                        for (let p = 0; p < 2; p++) {
                            const px = side === 'left'
                                ? randRange(40, roadX - 180)
                                : randRange(roadX + roadWidth + 130, this.canvas.width - 80);
                            this.envObjects.push(this.generatePalmData(px, yTop - p * 35, side));
                        }
                        cursorY = yTop - randRange(55, 85);
                        blockCounter++;
                        continue;
                    }
                }

                let inStreetAsphalt = false;
                for (const cs of this.sideStreets) {
                    if (cursorY > cs.y - 20 && cursorY < cs.y + cs.h + 30) {
                        inStreetAsphalt = true;
                        break;
                    }
                }
                if (!inStreetAsphalt && !(cursorY < this.overpassY + this.overpassHeight + 70 && cursorY > this.overpassY - 90)) {
                    const px = side === 'left'
                        ? randRange(45, roadX - 95)
                        : randRange(roadX + roadWidth + 45, this.canvas.width - 95);
                    this.envObjects.push(this.generatePalmData(px, cursorY - 60, side));
                }

                cursorY -= 85;
            }
        }

        // 5. Generate Utility Poles & Streetlights
        let lightCounter = 0;
        for (let py = 580; py > this.finishLineY - 900; py -= 310) {
            let onCrossStreet = false;
            for (const cs of this.sideStreets) {
                if (py > cs.y - 25 && py < cs.y + cs.h + 25) {
                    onCrossStreet = true;
                    break;
                }
            }
            if (!onCrossStreet && !(py < this.overpassY + this.overpassHeight + 40 && py > this.overpassY - 40)) {
                this.envObjects.push({
                    x: roadX - 38, y: py, w: 20, h: 70, type: 'utility_pole', side: 'left'
                });
                this.envObjects.push({
                    x: roadX + roadWidth + 38, y: py, w: 20, h: 70, type: 'utility_pole', side: 'right'
                });
            }
        }

        for (let sy = 520; sy > this.finishLineY - 800; sy -= 175) {
            let onCrossStreet = false;
            for (const cs of this.sideStreets) {
                if (sy > cs.y - 20 && sy < cs.y + cs.h + 20) {
                    onCrossStreet = true;
                    break;
                }
            }
            if (!onCrossStreet && !(sy < this.overpassY + this.overpassHeight + 50 && sy > this.overpassY - 50)) {
                if (lightCounter % 2 === 0) {
                    this.envObjects.push({
                        x: roadX - 15, y: sy, w: 25, h: 40, type: 'streetlight', side: 'left', color: '#888'
                    });
                } else {
                    this.envObjects.push({
                        x: roadX + roadWidth + 15, y: sy, w: 25, h: 40, type: 'streetlight', side: 'right', color: '#888'
                    });
                }
                lightCounter++;
            }
        }

        this.streetlights = this.envObjects.filter(obj => obj.type === 'streetlight');
        const layerPriority = {
            strip_mall: 1,
            spectator_stand: 2,
            billboard: 3,
            utility_pole: 4,
            tree_palm: 5,
            streetlight: 6
        };
        this.envObjects.sort((a, b) => {
            const pa = layerPriority[a.type] || 3;
            const pb = layerPriority[b.type] || 3;
            if (pa !== pb) return pa - pb;
            return b.y - a.y;
        });
    }

    drawHorizontalCar(ctx, cx, cy, dir, color, lightsOn = false) {
        const carLen = 36;
        const carWid = 18;

        ctx.save();
        ctx.translate(cx, cy);
        if (dir === -1) {
            ctx.scale(-1, 1);
        }

        if (lightsOn) {
            ctx.save();
            ctx.globalCompositeOperation = 'screen';
            const beamGrad = ctx.createLinearGradient(carLen / 2, 0, carLen / 2 + 80, 0);
            beamGrad.addColorStop(0, 'rgba(255, 248, 200, 0.42)');
            beamGrad.addColorStop(1, 'rgba(255, 248, 200, 0)');
            ctx.fillStyle = beamGrad;
            ctx.beginPath();
            ctx.moveTo(carLen / 2, -6);
            ctx.lineTo(carLen / 2 + 80, -24);
            ctx.lineTo(carLen / 2 + 80, 24);
            ctx.lineTo(carLen / 2, 6);
            ctx.closePath();
            ctx.fill();
            ctx.restore();
        }

        // Drop shadow
        ctx.fillStyle = "rgba(0, 0, 0, 0.42)";
        ctx.beginPath();
        ctx.roundRect(-carLen / 2 - 1, -carWid / 2 + 1, carLen + 2, carWid + 1, 4);
        ctx.fill();

        // 4 Tires
        ctx.fillStyle = "#111318";
        ctx.fillRect(-carLen * 0.35, -carWid / 2 - 1.5, 7, 2.5);
        ctx.fillRect(carLen * 0.18, -carWid / 2 - 1.5, 7, 2.5);
        ctx.fillRect(-carLen * 0.35, carWid / 2 - 1.0, 7, 2.5);
        ctx.fillRect(carLen * 0.18, carWid / 2 - 1.0, 7, 2.5);

        // Main painted chassis
        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.roundRect(-carLen / 2, -carWid / 2, carLen, carWid, 4.5);
        ctx.fill();
        ctx.strokeStyle = "rgba(0, 0, 0, 0.55)";
        ctx.lineWidth = 0.8;
        ctx.stroke();

        // Windshield & Rear Window
        ctx.fillStyle = "#1e293b";
        ctx.beginPath();
        ctx.moveTo(carLen * 0.08, -carWid * 0.38);
        ctx.lineTo(carLen * 0.26, -carWid * 0.33);
        ctx.lineTo(carLen * 0.26, carWid * 0.33);
        ctx.lineTo(carLen * 0.08, carWid * 0.38);
        ctx.closePath();
        ctx.fill();

        ctx.beginPath();
        ctx.moveTo(-carLen * 0.32, -carWid * 0.34);
        ctx.lineTo(-carLen * 0.16, -carWid * 0.38);
        ctx.lineTo(-carLen * 0.16, carWid * 0.38);
        ctx.lineTo(-carLen * 0.32, carWid * 0.34);
        ctx.closePath();
        ctx.fill();

        // Roof panel highlight
        ctx.fillStyle = "rgba(255, 255, 255, 0.16)";
        ctx.fillRect(-carLen * 0.15, -carWid * 0.34, carLen * 0.22, carWid * 0.68);

        // Headlight lenses (+X) & Taillight lenses (-X)
        ctx.fillStyle = lightsOn ? "#fff9c4" : "#cbd5e1";
        ctx.fillRect(carLen / 2 - 1.8, -carWid / 2 + 2, 1.8, 3.2);
        ctx.fillRect(carLen / 2 - 1.8, carWid / 2 - 5.2, 1.8, 3.2);

        ctx.fillStyle = lightsOn ? "#ff1744" : "#991b1b";
        ctx.fillRect(-carLen / 2, -carWid / 2 + 2, 1.6, 3.5);
        ctx.fillRect(-carLen / 2, carWid / 2 - 5.5, 1.6, 3.5);

        ctx.restore();
    }

    drawSideStreet(ctx, cs) {
        const roadX = this.roadX;
        const roadWidth = this.roadWidth;
        const swWidth = 14;

        // 1. Concrete sidewalks bordering top & bottom of the cross street
        ctx.fillStyle = "#45526d";
        ctx.fillRect(0, cs.y - swWidth, roadX - 10, swWidth);
        ctx.fillRect(0, cs.y + cs.h, roadX - 10, swWidth);
        ctx.fillRect(roadX + roadWidth + 10, cs.y - swWidth, this.canvas.width - (roadX + roadWidth + 10), swWidth);
        ctx.fillRect(roadX + roadWidth + 10, cs.y + cs.h, this.canvas.width - (roadX + roadWidth + 10), swWidth);

        // 2. Asphalt cross-street surface extending all the way across W 49th St
        ctx.fillStyle = this.asphalt;
        ctx.fillRect(0, cs.y, this.canvas.width, cs.h);

        // Curved concrete curb corners at the 4 intersection quadrants
        ctx.strokeStyle = "#d1d8e0";
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(0, cs.y);
        ctx.lineTo(roadX - 10, cs.y);
        ctx.moveTo(0, cs.y + cs.h);
        ctx.lineTo(roadX - 10, cs.y + cs.h);
        ctx.moveTo(roadX + roadWidth + 10, cs.y);
        ctx.lineTo(this.canvas.width, cs.y);
        ctx.moveTo(roadX + roadWidth + 10, cs.y + cs.h);
        ctx.lineTo(this.canvas.width, cs.y + cs.h);
        ctx.stroke();

        // 3. Double Yellow Center Divider Lines on Cross Street
        const midY = cs.y + cs.h / 2;
        ctx.strokeStyle = "#f1c40f";
        ctx.lineWidth = 1.8;
        ctx.setLineDash([]);
        ctx.beginPath();
        ctx.moveTo(0, midY - 2);
        ctx.lineTo(roadX - 58, midY - 2);
        ctx.moveTo(0, midY + 2);
        ctx.lineTo(roadX - 58, midY + 2);
        ctx.moveTo(roadX + roadWidth + 58, midY - 2);
        ctx.lineTo(this.canvas.width, midY - 2);
        ctx.moveTo(roadX + roadWidth + 58, midY + 2);
        ctx.lineTo(this.canvas.width, midY + 2);
        ctx.stroke();

        // 4. White Stop Bars on W 49th Street (Red light stop line!) & Cross Street
        ctx.fillStyle = "#f1f2f6";
        ctx.fillRect(roadX + 6, cs.y + cs.h + 14, roadWidth - 12, 5);
        ctx.fillRect(roadX - 56, midY + 4, 4, cs.h / 2 - 8);
        ctx.fillRect(roadX + roadWidth + 52, cs.y + 4, 4, cs.h / 2 - 8);

        // 5. Continental White Zebra Crosswalks on all 4 sides of the intersection
        ctx.fillStyle = "rgba(241, 242, 246, 0.85)";
        for (let cy = cs.y + 8; cy < cs.y + cs.h - 8; cy += 14) {
            ctx.fillRect(roadX - 38, cy, 22, 7);
            ctx.fillRect(roadX + roadWidth + 16, cy, 22, 7);
        }
        for (let cx = roadX + 12; cx < roadX + roadWidth - 12; cx += 18) {
            ctx.fillRect(cx, cs.y + cs.h + 2, 9, 10);
            ctx.fillRect(cx, cs.y - 12, 9, 10);
        }

        // 6. Green Miami-Dade Street Name Signs on the intersection corners
        const drawStreetSign = (sx, sy, label) => {
            ctx.save();
            ctx.fillStyle = "rgba(0, 0, 0, 0.35)";
            ctx.fillRect(sx - 24, sy + 2, 52, 13);
            ctx.fillStyle = "#0b6623";
            ctx.fillRect(sx - 26, sy - 6, 52, 13);
            ctx.strokeStyle = "#ffffff";
            ctx.lineWidth = 1;
            ctx.strokeRect(sx - 26, sy - 6, 52, 13);
            ctx.fillStyle = "#ffffff";
            ctx.font = "bold 7.5px 'Segoe UI', sans-serif";
            ctx.textAlign = "center";
            ctx.fillText(label, sx, sy + 3);
            ctx.restore();
        };

        drawStreetSign(roadX - 52, cs.y - 11, cs.name);
        drawStreetSign(roadX + roadWidth + 52, cs.y + cs.h + 11, cs.name);
    }

    drawTrafficSignalsAndCrossCars(ctx, cs) {
        const roadX = this.roadX;
        const roadWidth = this.roadWidth;

        // 1. Draw Active Cross-Traffic Cars driving across the intersection (Full 80x42 size!)
        if (cs.crossCars) {
            for (const cc of cs.crossCars) {
                if (cc.exploded) continue;
                Car.drawCivilianCar(ctx, {
                    x: cc.x - 21,
                    y: cc.y - 40,
                    width: 42,
                    height: 80,
                    color: cc.color,
                    bodyType: cc.bodyType || 'sedan',
                    wheelPhase: cc.wheelPhase || 0,
                    angle: cc.dir === 1 ? Math.PI / 2 : -Math.PI / 2,
                    lightsOn: true
                });
            }
        }

        // 2. Overhead Traffic Signal Gantry across W 49th Street (GLOWING RED LIGHTS!)
        const gantryY = cs.y - 6;
        // Steel mast poles on corners
        ctx.fillStyle = "#57606f";
        ctx.fillRect(roadX - 18, gantryY - 4, 6, 10);
        ctx.fillRect(roadX + roadWidth + 12, gantryY - 4, 6, 10);

        // Horizontal mast cable/arm spanning across W 49th Street
        ctx.strokeStyle = "#2f3542";
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(roadX - 15, gantryY);
        ctx.lineTo(roadX + roadWidth + 15, gantryY);
        ctx.stroke();

        // 4 Traffic Signal Heads (1 per lane) showing bright RED lights!
        const laneStep = roadWidth / 4;
        for (let i = 0; i < 4; i++) {
            const lx = roadX + laneStep * (i + 0.5);

            // Yellow signal housing box
            ctx.fillStyle = "#f39c12";
            ctx.fillRect(lx - 5, gantryY - 8, 10, 18);
            ctx.fillStyle = "#111";
            ctx.fillRect(lx - 3.5, gantryY - 6.5, 7, 15);

            // Dim yellow & green lenses
            ctx.fillStyle = "#332200";
            ctx.beginPath();
            ctx.arc(lx, gantryY + 1, 2.0, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = "#002b11";
            ctx.beginPath();
            ctx.arc(lx, gantryY + 5.5, 2.0, 0, Math.PI * 2);
            ctx.fill();

            glow(ctx, lx, gantryY - 3.5, 59, 66, '#ff1031', 0.64);
            glow(ctx, lx, gantryY - 3.5, 15, 15, '#ff2841', 1);
            ctx.fillStyle = "#fff2dd";
            ctx.beginPath();
            ctx.arc(lx, gantryY - 3.5, 2.6, 0, Math.PI * 2);
            ctx.fill();
        }
    }

    drawPalmTree(ctx, obj) {
        const baseX = obj.x + obj.w / 2;
        const baseY = obj.y + obj.h;
        const cpX = baseX + obj.curveDirection * 14;
        const cpY = baseY - obj.h * 0.52;
        const crownX = baseX + obj.curveDirection * 6;
        const crownY = obj.y + 18;
        const swayTime = performance.now() * 0.0016 + obj.rotationOffset;

        if (obj.hasPlanter) {
            ctx.fillStyle = "#95a5a6";
            ctx.beginPath();
            ctx.ellipse(baseX, baseY, 15, 10, 0, 0, Math.PI * 2);
            ctx.fill();

            ctx.fillStyle = "#3e2723";
            ctx.beginPath();
            ctx.ellipse(baseX, baseY, 12.5, 8, 0, 0, Math.PI * 2);
            ctx.fill();

            const bushColors = ['#2d6a4f', '#52b788', '#e67e22', '#f1c40f'];
            for (let b = 0; b < 5; b++) {
                const ang = (b / 5) * Math.PI * 2 + obj.rotationOffset;
                const bx = baseX + Math.cos(ang) * 7.5;
                const by = baseY + Math.sin(ang) * 4.5;
                ctx.fillStyle = bushColors[b % bushColors.length];
                ctx.beginPath();
                ctx.arc(bx, by, 3.2, 0, Math.PI * 2);
                ctx.fill();
            }
        }

        ctx.save();
        ctx.fillStyle = "rgba(0, 0, 0, 0.26)";
        const shadowCenterX = crownX + 14;
        const shadowCenterY = baseY - 6;
        ctx.beginPath();
        ctx.ellipse(shadowCenterX, shadowCenterY, obj.leafRadius * 0.72, obj.leafRadius * 0.48, 0.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();

        const isRoyal = obj.species === 'royal';
        const trunkBaseColor = isRoyal ? "#605666" : "#664852";
        const trunkRingColor = isRoyal ? "#392d41" : "#372539";

        const segments = 10;
        for (let s = 0; s < segments; s++) {
            const t0 = s / segments;
            const t1 = (s + 1) / segments;

            const x0 = (1 - t0) * (1 - t0) * baseX + 2 * (1 - t0) * t0 * cpX + t0 * t0 * crownX;
            const y0 = (1 - t0) * (1 - t0) * baseY + 2 * (1 - t0) * t0 * cpY + t0 * t0 * crownY;
            const x1 = (1 - t1) * (1 - t1) * baseX + 2 * (1 - t1) * t1 * cpX + t1 * t1 * crownX;
            const y1 = (1 - t1) * (1 - t1) * baseY + 2 * (1 - t1) * t1 * cpY + t1 * t1 * crownY;

            const isCrownshaft = isRoyal && t0 >= 0.75;
            const widthSeg = (isRoyal ? 7.2 : 6.0) * (1 - t0 * 0.48);

            ctx.strokeStyle = isCrownshaft ? "#388e3c" : trunkBaseColor;
            ctx.lineWidth = widthSeg;
            ctx.lineCap = "round";
            ctx.beginPath();
            ctx.moveTo(x0, y0);
            ctx.lineTo(x1, y1);
            ctx.stroke();

            if (!isCrownshaft && s > 0) {
                ctx.strokeStyle = trunkRingColor;
                ctx.lineWidth = 1.1;
                ctx.beginPath();
                ctx.moveTo(x0 - widthSeg * 0.48, y0);
                ctx.lineTo(x0 + widthSeg * 0.48, y0);
                ctx.stroke();
            }
        }

        const layerPalettes = [
            { leaf: "#09282b", stem: "#176150" },
            { leaf: "#19564a", stem: "#439479" },
            { leaf: "#32946c", stem: "#80d4ad" }
        ];

        for (let targetLayer = 0; targetLayer < 3; targetLayer++) {
            if (targetLayer === 1) {
                const nutOffsets = [
                    { dx: -3.2, dy: 2.0 },
                    { dx: 3.0, dy: 2.2 },
                    { dx: 0.2, dy: 4.0 },
                    { dx: -1.8, dy: -1.2 }
                ];
                for (const nut of nutOffsets) {
                    ctx.fillStyle = isRoyal ? "#689f38" : "#5c3d28";
                    ctx.beginPath();
                    ctx.arc(crownX + nut.dx, crownY + nut.dy, 2.6, 0, Math.PI * 2);
                    ctx.fill();
                }
            }

            const pal = layerPalettes[targetLayer];
            for (let f = 0; f < obj.fronds.length; f++) {
                const frond = obj.fronds[f];
                if (frond.layer !== targetLayer) continue;

                const sway = Math.sin(swayTime + f * 0.7) * 0.045;
                const angle = frond.baseAngle + sway;
                const len = obj.leafRadius * frond.lenMult * (targetLayer === 2 ? 0.88 : 1.0);

                const perpAngle = angle + Math.PI * 0.5;
                const bendDist = len * frond.curveBend;
                const midX = crownX + Math.cos(angle) * (len * 0.52) + Math.cos(perpAngle) * bendDist;
                const midY = crownY + Math.sin(angle) * (len * 0.52) + Math.sin(perpAngle) * bendDist + 2.5;
                const tipX = crownX + Math.cos(angle) * len + Math.cos(perpAngle) * (bendDist * 1.4);
                const tipY = crownY + Math.sin(angle) * len + Math.sin(perpAngle) * (bendDist * 1.4) + 5.5;

                const leafletPairs = 9;
                ctx.strokeStyle = pal.leaf;
                ctx.lineWidth = 1.6;
                ctx.beginPath();

                for (let p = 1; p <= leafletPairs; p++) {
                    const t = p / (leafletPairs + 1);
                    const invT = 1 - t;
                    const sx = invT * invT * crownX + 2 * invT * t * midX + t * t * tipX;
                    const sy = invT * invT * crownY + 2 * invT * t * midY + t * t * tipY;

                    const tx = 2 * invT * (midX - crownX) + 2 * t * (tipX - midX);
                    const ty = 2 * invT * (midY - crownY) + 2 * t * (tipY - midY);
                    const tangAngle = Math.atan2(ty, tx);

                    const env = Math.sin(t * Math.PI);
                    const leafletLen = (3.5 + 6.8 * env) * (isRoyal ? 1.1 : 0.95);

                    const sweepA = tangAngle + 0.95;
                    const sweepB = tangAngle - 0.95;

                    ctx.moveTo(sx, sy);
                    ctx.lineTo(sx + Math.cos(sweepA) * leafletLen, sy + Math.sin(sweepA) * leafletLen);

                    ctx.moveTo(sx, sy);
                    ctx.lineTo(sx + Math.cos(sweepB) * leafletLen, sy + Math.sin(sweepB) * leafletLen);
                }
                ctx.stroke();

                ctx.strokeStyle = pal.stem;
                ctx.lineWidth = 1.5;
                ctx.beginPath();
                ctx.moveTo(crownX, crownY);
                ctx.quadraticCurveTo(midX, midY, tipX, tipY);
                ctx.stroke();
            }
        }

        ctx.fillStyle = "#74c69d";
        ctx.beginPath();
        ctx.arc(crownX, crownY, 2.5, 0, Math.PI * 2);
        ctx.fill();
    }

    drawStripMall(ctx, obj) {
        // Include space for driveways, neon spill and parked headlights.
        const x = obj.x - 88;
        const y = Math.floor(obj.y) - 88;
        if (!obj.layer) {
            const layer = document.createElement('canvas');
            layer.width = obj.w + 176;
            layer.height = obj.h + 176;
            const paint = layer.getContext('2d');
            paint.translate(-x, -y);
            this.paintStripMall(paint, obj);
            obj.layer = layer;
        }
        ctx.drawImage(obj.layer, x, y);
    }

    paintStripMall(ctx, obj) {
        const roadX = this.roadX;
        const roadWidth = this.roadWidth;
        const isLeft = obj.side === 'left';
        const { parkX, parkW, bldgX, bldgW, palette, bays, parkedCars, plazaName, driveways } = obj;

        // 1. Paved Parking Lot & Driveway Aprons
        ctx.fillStyle = this.asphalt;
        ctx.fillRect(parkX, obj.y, parkW, obj.h);

        ctx.strokeStyle = "rgba(255, 255, 255, 0.04)";
        ctx.lineWidth = 1;
        ctx.strokeRect(parkX + 2, obj.y + 2, parkW - 4, obj.h - 4);

        for (const dw of driveways) {
            const apronX = isLeft ? (parkX + parkW) : (roadX + roadWidth);
            const apronW = isLeft ? (roadX - (parkX + parkW)) : (parkX - (roadX + roadWidth));

            ctx.fillStyle = "#2b3038";
            ctx.fillRect(apronX, dw.y, apronW, dw.h);

            ctx.strokeStyle = "#ced6e0";
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.moveTo(apronX, dw.y);
            ctx.lineTo(apronX + apronW, dw.y);
            ctx.moveTo(apronX, dw.y + dw.h);
            ctx.lineTo(apronX + apronW, dw.y + dw.h);
            ctx.stroke();

            ctx.strokeStyle = "#f1c40f";
            ctx.lineWidth = 1.2;
            ctx.beginPath();
            ctx.moveTo(apronX + 4, dw.y + dw.h / 2);
            ctx.lineTo(apronX + apronW - 4, dw.y + dw.h / 2);
            ctx.stroke();
        }

        // 2. Landscaped Planter Islands
        const drawPlanterIsland = (iy, ih) => {
            const ix = parkX + 8;
            const iw = parkW - 16;
            ctx.fillStyle = "#b2bec3";
            ctx.beginPath();
            ctx.roundRect(ix, iy, iw, ih, 4);
            ctx.fill();
            ctx.fillStyle = "#213a25";
            ctx.beginPath();
            ctx.roundRect(ix + 2, iy + 2, iw - 4, ih - 4, 3);
            ctx.fill();
            ctx.fillStyle = "#2d6a4f";
            for (let bx = ix + 10; bx < ix + iw - 10; bx += 16) {
                ctx.beginPath();
                ctx.arc(bx, iy + ih / 2, 3.2, 0, Math.PI * 2);
                ctx.fill();
            }
        };
        drawPlanterIsland(obj.y, 7);
        drawPlanterIsland(obj.y + obj.h - 7, 7);

        // 3. Covered Concrete Colonnade Walkway
        const walkW = 20;
        const walkX = isLeft ? bldgX + bldgW : bldgX - walkW;
        ctx.fillStyle = "#d1ccc0";
        ctx.fillRect(walkX, obj.y, walkW, obj.h);

        ctx.strokeStyle = "rgba(90, 95, 105, 0.35)";
        ctx.lineWidth = 0.8;
        ctx.beginPath();
        for (let wy = obj.y; wy <= obj.y + obj.h; wy += 20) {
            ctx.moveTo(walkX, wy);
            ctx.lineTo(walkX + walkW, wy);
        }
        ctx.stroke();

        // 4. Full-Scale Parking Stalls (56x94) & 1:1 Ground-Scale Parked Cars (80x42!)
        const stallStep = 56;
        const stallLen = 94;
        const stallStartX = isLeft ? (walkX + walkW) : (walkX - stallLen);
        const startStallY = obj.y + 66;
        const endStallY = obj.y + obj.h - 66;

        // Subtle dashed aisle centerline in the parking lot drive lane
        const aisleCenterX = isLeft
            ? (stallStartX + stallLen + (parkX + parkW - (stallStartX + stallLen)) * 0.5)
            : (parkX + (stallStartX - parkX) * 0.5);
        ctx.strokeStyle = "rgba(255, 255, 255, 0.14)";
        ctx.lineWidth = 1.4;
        ctx.setLineDash([12, 14]);
        ctx.beginPath();
        ctx.moveTo(aisleCenterX, obj.y + 30);
        ctx.lineTo(aisleCenterX, obj.y + obj.h - 30);
        ctx.stroke();
        ctx.setLineDash([]);

        ctx.strokeStyle = "#f1c40f";
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        for (let sy = startStallY; sy <= endStallY + 2; sy += stallStep) {
            ctx.moveTo(stallStartX, sy);
            ctx.lineTo(stallStartX + stallLen, sy);
        }
        ctx.stroke();

        // Concrete parking wheel-stops
        ctx.fillStyle = "#b2bec3";
        const stopX = isLeft ? (walkX + walkW + 5) : (walkX - 9);
        for (let sy = startStallY; sy <= endStallY - stallStep + 2; sy += stallStep) {
            ctx.fillRect(stopX, sy + 9, 4, stallStep - 18);
        }

        for (const pc of parkedCars) {
            const carCenterX = stallStartX + (isLeft ? stallLen * 0.53 : stallLen * 0.47);
            const carCenterY = pc.stallY + stallStep * 0.5;
            const faceStoreDir = isLeft ? -1 : 1;
            const dir = pc.facingIn ? faceStoreDir : -faceStoreDir;

            if (pc.isHandicap) {
                ctx.fillStyle = "rgba(41, 128, 185, 0.38)";
                ctx.fillRect(stallStartX + 6, pc.stallY + 4, stallLen - 12, stallStep - 8);
            }

            Car.drawCivilianCar(ctx, {
                x: carCenterX - 21,
                y: carCenterY - 40,
                width: 42,
                height: 80,
                color: pc.color,
                bodyType: pc.bodyType || 'sedan',
                wheelPhase: 0,
                angle: dir === 1 ? Math.PI / 2 : -Math.PI / 2,
                lightsOn: pc.lightsOn
            });
        }

        ctx.fillStyle = '#030c21a0';
        ctx.fillRect(parkX, obj.y, parkW, obj.h);

        // 5. Main Strip Mall Building & Storefront Bays
        ctx.fillStyle = "rgba(0, 0, 0, 0.38)";
        ctx.fillRect(bldgX - 4, obj.y + 5, bldgW + 8, obj.h + 3);

        ctx.fillStyle = palette.wall;
        ctx.fillRect(bldgX, obj.y, bldgW, obj.h);

        const parapetThickness = 10;
        const roofInsetX = isLeft ? (bldgX + parapetThickness) : (bldgX + 26);
        const roofInsetW = bldgW - parapetThickness - 26;
        ctx.fillStyle = palette.roof;
        ctx.fillRect(roofInsetX, obj.y + parapetThickness, roofInsetW, obj.h - parapetThickness * 2);
        ctx.strokeStyle = "rgba(0, 0, 0, 0.22)";
        ctx.lineWidth = 1;
        ctx.strokeRect(roofInsetX, obj.y + parapetThickness, roofInsetW, obj.h - parapetThickness * 2);

        ctx.fillStyle = '#07152acd';
        ctx.fillRect(bldgX, obj.y, bldgW, obj.h);

        const bayHeight = obj.h / bays.length;
        const storefrontEdgeX = isLeft ? (bldgX + bldgW) : bldgX;

        for (let i = 0; i < bays.length; i++) {
            const bay = bays[i];
            const bayY = obj.y + i * bayHeight;

            ctx.fillStyle = "rgba(255, 225, 150, 0.16)";
            ctx.fillRect(walkX - 2, bayY + 4, walkW + 4, bayHeight - 8);

            const glassW = 6;
            const glassX = isLeft ? (storefrontEdgeX - glassW) : storefrontEdgeX;
            ctx.fillStyle = "#ffecb3";
            ctx.fillRect(glassX, bayY + 8, glassW, bayHeight - 16);
            ctx.strokeStyle = "#2f3542";
            ctx.lineWidth = 1;
            ctx.strokeRect(glassX, bayY + 8, glassW, bayHeight - 16);

            if (bay.hasVentanita) {
                const counterX = isLeft ? walkX + 2 : walkX + walkW - 8;
                ctx.fillStyle = "#d35400";
                ctx.fillRect(counterX, bayY + bayHeight * 0.38, 6, 20);
                ctx.fillStyle = "#f5f6fa";
                ctx.beginPath();
                ctx.arc(walkX + walkW * 0.55, bayY + bayHeight * 0.44, 3.2, 0, Math.PI * 2);
                ctx.arc(walkX + walkW * 0.65, bayY + bayHeight * 0.60, 3.2, 0, Math.PI * 2);
                ctx.fill();
            }

            if (bay.isBarber) {
                const poleX = isLeft ? storefrontEdgeX + 2 : storefrontEdgeX - 5;
                ctx.fillStyle = "#ff4757";
                ctx.fillRect(poleX, bayY + 12, 3, 8);
                ctx.fillStyle = "#ffffff";
                ctx.fillRect(poleX, bayY + 14.5, 3, 2.5);
                ctx.fillStyle = "#1e90ff";
                ctx.fillRect(poleX, bayY + 17, 3, 2.5);
            }

            const awningW = 13;
            const awningX = isLeft ? storefrontEdgeX : (storefrontEdgeX - awningW);
            ctx.fillStyle = bay.awningColor;
            ctx.fillRect(awningX, bayY + 5, awningW, bayHeight - 10);

            if (bay.striped) {
                ctx.fillStyle = "rgba(255, 255, 255, 0.78)";
                for (let sy = bayY + 8; sy < bayY + bayHeight - 8; sy += 9) {
                    ctx.fillRect(awningX, sy, awningW, 3.5);
                }
            }

            const pillarX = isLeft ? (walkX + walkW - 4.5) : walkX + 0.5;
            ctx.fillStyle = palette.wall;
            ctx.fillRect(pillarX, bayY - 2, 4, 4);

            if (i > 0) {
                ctx.strokeStyle = "rgba(0, 0, 0, 0.25)";
                ctx.lineWidth = 1.4;
                ctx.beginPath();
                ctx.moveTo(bldgX, bayY);
                ctx.lineTo(bldgX + bldgW, bayY);
                ctx.stroke();
            }

            const acX = roofInsetX + roofInsetW * 0.22 + (i % 2) * 22;
            const acY = bayY + bayHeight * 0.34;
            ctx.fillStyle = "rgba(0, 0, 0, 0.25)";
            ctx.fillRect(acX + 2, acY + 2, 24, 19);
            ctx.fillStyle = "#95a5a6";
            ctx.fillRect(acX, acY, 24, 19);
            ctx.strokeStyle = "#57606f";
            ctx.lineWidth = 1;
            ctx.strokeRect(acX, acY, 24, 19);
            ctx.fillStyle = "#2f3542";
            ctx.beginPath();
            ctx.arc(acX + 12, acY + 9.5, 6.2, 0, Math.PI * 2);
            ctx.fill();

            ctx.fillStyle = '#091533aa';
            ctx.fillRect(acX, acY, 24, 19);

            const signCenterX = isLeft ? (bldgX + bldgW - 76) : (bldgX + 76);
            const signCenterY = bayY + bayHeight * 0.5;
            const signBoxW = 104;
            const signBoxH = 28;

            const neon = bay.neonColor;
            const lightX = storefrontEdgeX + (isLeft ? 18 : -18);
            glow(ctx, lightX, signCenterY, 178, bayHeight, neon, 0.28);
            glow(ctx, lightX, signCenterY, 46, bayHeight, neon, 0.41);
            ctx.fillStyle = neon;
            ctx.fillRect(lightX - 2, bayY + 4, 4, bayHeight - 8);
            ctx.fillStyle = '#ffffffbe';
            ctx.fillRect(lightX - 1, bayY + 5, 2, bayHeight - 10);
            glow(ctx, signCenterX, signCenterY, 106, 51, neon, 0.36);
            ctx.fillStyle = "#08101e";
            ctx.beginPath();
            ctx.roundRect(signCenterX - signBoxW / 2, signCenterY - signBoxH / 2, signBoxW, signBoxH, 4);
            ctx.fill();
            ctx.strokeStyle = bay.neonColor;
            ctx.lineWidth = 1.2;
            ctx.stroke();

            ctx.fillStyle = bay.neonColor;
            ctx.font = "bold 10.5px 'Courier New', monospace";
            ctx.textAlign = "center";
            ctx.fillText(bay.name, signCenterX, signCenterY - 1.5);

            ctx.fillStyle = "#dfe6e9";
            ctx.font = "7.5px 'Segoe UI', sans-serif";
            ctx.fillText(bay.sub, signCenterX, signCenterY + 9.5);
        }

        // 6. Spanish Terracotta Barrel-Tile Mansard Roof Overhang
        const mansardW = 20;
        const mansardX = isLeft ? (storefrontEdgeX - mansardW) : storefrontEdgeX;
        ctx.fillStyle = palette.tile;
        ctx.fillRect(mansardX, obj.y - 2, mansardW, obj.h + 4);

        ctx.strokeStyle = "rgba(60, 20, 5, 0.45)";
        ctx.lineWidth = 1.1;
        ctx.beginPath();
        for (let ty = obj.y; ty < obj.y + obj.h; ty += 6) {
            ctx.moveTo(mansardX, ty);
            ctx.lineTo(mansardX + mansardW, ty);
        }
        ctx.stroke();

        ctx.fillStyle = palette.trim;
        ctx.fillRect(isLeft ? mansardX - 2.5 : mansardX + mansardW, obj.y - 2, 3, obj.h + 4);

        ctx.fillStyle = '#08153396';
        ctx.fillRect(mansardX - 3, obj.y - 2, mansardW + 6, obj.h + 4);
        // 7. Roadside Plaza Monument Sign (curbside planter island)
        const pylonX = isLeft ? (parkX + parkW - 26) : (parkX + 26);
        const pylonY = obj.y + obj.h * 0.5;
        ctx.fillStyle = "rgba(0, 0, 0, 0.4)";
        ctx.fillRect(pylonX - 22, pylonY - 14, 48, 32);
        glow(ctx, pylonX, pylonY, 95, 85, bays[0].neonColor, 0.32);
        ctx.fillStyle = '#768aa6';
        ctx.fillRect(pylonX - 24, pylonY - 16, 48, 32);
        ctx.strokeStyle = palette.trim;
        ctx.lineWidth = 1.6;
        ctx.strokeRect(pylonX - 24, pylonY - 16, 48, 32);

        ctx.fillStyle = "#1e272e";
        ctx.fillRect(pylonX - 20, pylonY - 12, 40, 24);
        ctx.fillStyle = "#feca57";
        ctx.font = "bold 6.2px sans-serif";
        ctx.textAlign = "center";
        ctx.fillText(plazaName, pylonX, pylonY - 3.5);

        for (let b = 0; b < Math.min(3, bays.length); b++) {
            ctx.fillStyle = bays[b].neonColor;
            ctx.fillRect(pylonX - 16, pylonY + b * 4, 32, 2.5);
        }
    }

    drawGrandstand(ctx, obj) {
        ctx.fillStyle = "#4b4f56";
        ctx.fillRect(obj.x, obj.y, obj.w, obj.h);

        ctx.fillStyle = "#1e272e";
        ctx.fillRect(obj.x - 5, obj.y, obj.w + 10, 10);

        const rows = 4;
        const rowHeight = 12;
        const seatColors = ['#ff4757', '#2ed573', '#1e90ff', '#ffa502', '#ffffff'];

        for (let r = 0; r < rows; r++) {
            const ry = obj.y + 16 + r * rowHeight;
            ctx.fillStyle = "#718093";
            ctx.fillRect(obj.x + 4, ry, obj.w - 8, 4);

            for (let s = 10; s < obj.w - 10; s += 8) {
                const cIdx = Math.abs(Math.sin(s * 1.5 + r * 3) * 10) % seatColors.length;
                ctx.fillStyle = seatColors[Math.floor(cIdx)];
                ctx.beginPath();
                ctx.arc(obj.x + s, ry - 3, 2.5, 0, Math.PI * 2);
                ctx.fill();
            }
        }

        const frameDt = 0.016;
        if (Math.random() < 0.22) {
            const fx = obj.x + randRange(10, obj.w - 10);
            const fy = obj.y + randRange(15, obj.h - 10);
            obj.flashes.push({ x: fx, y: fy, life: 0.12 });
        }

        ctx.fillStyle = "#ffffff";
        for (let i = obj.flashes.length - 1; i >= 0; i--) {
            const f = obj.flashes[i];

            ctx.beginPath();
            ctx.arc(f.x, f.y, 4, 0, Math.PI * 2);
            ctx.fill();

            ctx.strokeStyle = "#ffffc0";
            ctx.lineWidth = 1.5;
            ctx.beginPath();
            ctx.moveTo(f.x - 8, f.y);
            ctx.lineTo(f.x + 8, f.y);
            ctx.moveTo(f.x, f.y - 8);
            ctx.lineTo(f.x, f.y + 8);
            ctx.stroke();

            f.life -= frameDt;
            if (f.life <= 0) {
                obj.flashes.splice(i, 1);
            }
        }
    }

    drawBillboard(ctx, obj) {
        ctx.fillStyle = "#57606f";
        ctx.fillRect(obj.x + obj.w * 0.2 - 3, obj.y + obj.h, 6, 22);
        ctx.fillRect(obj.x + obj.w * 0.8 - 3, obj.y + obj.h, 6, 22);

        ctx.fillStyle = "#1e272e";
        ctx.fillRect(obj.x, obj.y, obj.w, obj.h);

        ctx.fillStyle = "#0a0a0c";
        ctx.fillRect(obj.x + 4, obj.y + 4, obj.w - 8, obj.h - 8);

        let neonColor = '#ff007f';
        if (obj.slogan.includes('BOOST')) neonColor = '#ff9f43';
        if (obj.slogan.includes('LIMIT')) neonColor = '#10ac84';
        if (obj.slogan.includes('BARATO')) neonColor = '#ffeb3b';
        if (obj.slogan.includes('STREET') || obj.slogan.includes('HIALEAH') || obj.slogan.includes('MILE')) {
            neonColor = '#00d2d3';
        }

        glow(ctx, obj.x + obj.w / 2, obj.y + obj.h / 2, 100, 60, neonColor, 0.25);
        ctx.fillStyle = neonColor;
        ctx.font = "bold 9px monospace";
        ctx.textAlign = "center";
        ctx.fillText(obj.slogan, obj.x + obj.w / 2, obj.y + obj.h / 2 + 3);
    }

    drawUtilityPole(ctx, obj) {
        ctx.fillStyle = "#5c4033";
        ctx.fillRect(obj.x - 3, obj.y, 6, obj.h);
        ctx.fillRect(obj.x - 16, obj.y + 10, 32, 4);

        ctx.fillStyle = "#ffe66d";
        ctx.fillRect(obj.x - 12, obj.y + 6, 2, 4);
        ctx.fillRect(obj.x + 10, obj.y + 6, 2, 4);
    }

    drawPowerLines(ctx, viewTop, viewBottom) {
        ctx.strokeStyle = "rgba(10, 10, 15, 0.65)";
        ctx.lineWidth = 1;

        let prevLeft = null;
        let prevRight = null;

        for (let i = 0; i < this.envObjects.length; i++) {
            const obj = this.envObjects[i];
            if (obj.type !== 'utility_pole') continue;

            if (obj.side === 'left') {
                if (prevLeft && Math.max(prevLeft.y, obj.y) > viewTop - 350 && Math.min(prevLeft.y, obj.y) < viewBottom + 350) {
                    ctx.beginPath();
                    ctx.moveTo(prevLeft.x - 11, prevLeft.y + 10);
                    ctx.quadraticCurveTo((prevLeft.x + obj.x) / 2, (prevLeft.y + obj.y) / 2 + 10, obj.x - 11, obj.y + 10);
                    ctx.moveTo(prevLeft.x + 11, prevLeft.y + 10);
                    ctx.quadraticCurveTo((prevLeft.x + obj.x) / 2, (prevLeft.y + obj.y) / 2 + 10, obj.x + 11, obj.y + 10);
                    ctx.stroke();
                }
                prevLeft = obj;
            } else {
                if (prevRight && Math.max(prevRight.y, obj.y) > viewTop - 350 && Math.min(prevRight.y, obj.y) < viewBottom + 350) {
                    ctx.beginPath();
                    ctx.moveTo(prevRight.x - 11, prevRight.y + 10);
                    ctx.quadraticCurveTo((prevRight.x + obj.x) / 2, (prevRight.y + obj.y) / 2 + 10, obj.x - 11, obj.y + 10);
                    ctx.moveTo(prevRight.x + 11, prevRight.y + 10);
                    ctx.quadraticCurveTo((prevRight.x + obj.x) / 2, (prevRight.y + obj.y) / 2 + 10, obj.x + 11, obj.y + 10);
                    ctx.stroke();
                }
                prevRight = obj;
            }
        }
    }

    drawOverpassPillars(ctx, viewTop, viewBottom) {
        const roadX = this.roadX;
        const roadWidth = this.roadWidth;
        const overpassY = this.overpassY;
        const overpassHeight = this.overpassHeight;

        // Deep cast shadow on W 49th Street & sidewalks beneath the elevated expressway
        // Shifted slightly downward to sell height above ground
        ctx.fillStyle = "rgba(0, 0, 0, 0.58)";
        ctx.fillRect(0, overpassY + 26, this.canvas.width, overpassHeight + 14);

        // Soft outer shadow penumbra
        ctx.fillStyle = "rgba(0, 0, 0, 0.24)";
        ctx.fillRect(0, overpassY + 12, this.canvas.width, overpassHeight + 42);

        // Heavy reinforced concrete bridge piers flanking W 49th Street
        const pierXList = [roadX - 78, roadX + roadWidth + 46];
        for (const px of pierXList) {
            // Pier cap beam
            ctx.fillStyle = "#636e72";
            ctx.fillRect(px, overpassY + 18, 32, overpassHeight - 36);
            ctx.strokeStyle = "#2d3436";
            ctx.lineWidth = 2;
            ctx.strokeRect(px, overpassY + 18, 32, overpassHeight - 36);

            // Round concrete support columns along the pier
            for (let cy = overpassY + 46; cy < overpassY + overpassHeight - 36; cy += 74) {
                ctx.fillStyle = "#2d3436";
                ctx.beginPath();
                ctx.arc(px + 18, cy + 4, 13, 0, Math.PI * 2);
                ctx.fill();
                ctx.fillStyle = "#95a5a6";
                ctx.beginPath();
                ctx.arc(px + 16, cy, 12, 0, Math.PI * 2);
                ctx.fill();
            }
        }
    }

    drawOverpassTruck(ctx, cx, cy, dir, cabColor) {
        // Elevated 18-wheeler / freight semi-truck at 1.32x overhead perspective scale (186x60)!
        ctx.save();
        ctx.translate(cx, cy);
        if (dir === -1) {
            ctx.scale(-1, 1);
        }

        const trailerLen = 132;
        const trailerW = 58;
        const cabLen = 44;
        const cabW = 52;
        const gap = 7;
        const totalHalf = (trailerLen + gap + cabLen) / 2;
        const trailerX = -totalHalf;
        const cabX = trailerX + trailerLen + gap;

        // Warm halogen highway headlights ahead of cab (+X)
        ctx.fillStyle = "rgba(255, 245, 195, 0.22)";
        ctx.beginPath();
        ctx.moveTo(cabX + cabLen, -cabW * 0.36);
        ctx.lineTo(cabX + cabLen + 115, -cabW * 0.95);
        ctx.lineTo(cabX + cabLen + 115, cabW * 0.95);
        ctx.lineTo(cabX + cabLen, cabW * 0.36);
        ctx.closePath();
        ctx.fill();

        // Elevated drop shadow on highway deck
        ctx.fillStyle = "rgba(0, 0, 0, 0.45)";
        ctx.beginPath();
        ctx.roundRect(trailerX - 2, -trailerW / 2 + 5, trailerLen + 4, trailerW + 2, 4);
        ctx.roundRect(cabX - 2, -cabW / 2 + 5, cabLen + 4, cabW + 2, 6);
        ctx.fill();

        // Hitch coupler plate between trailer and tractor
        ctx.fillStyle = "#1e272e";
        ctx.fillRect(trailerX + trailerLen - 2, -12, gap + 6, 24);

        // Dual heavy-duty rear trailer tires & tractor tires
        ctx.fillStyle = "#111318";
        for (const tx of [trailerX + 14, trailerX + 34, cabX + 4, cabX + cabLen - 16]) {
            ctx.fillRect(tx, -trailerW / 2 - 2.5, 14, 4);
            ctx.fillRect(tx, trailerW / 2 - 1.5, 14, 4);
        }

        // Long white aluminum cargo box trailer
        ctx.fillStyle = "#e8ecef";
        ctx.beginPath();
        ctx.roundRect(trailerX, -trailerW / 2, trailerLen, trailerW, 3);
        ctx.fill();
        ctx.strokeStyle = "#7f8c8d";
        ctx.lineWidth = 1.6;
        ctx.stroke();

        // Roof structural ribs along trailer top
        ctx.strokeStyle = "rgba(120, 130, 140, 0.45)";
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        for (let rx = trailerX + 14; rx < trailerX + trailerLen - 8; rx += 16) {
            ctx.moveTo(rx, -trailerW / 2 + 3);
            ctx.lineTo(rx, trailerW / 2 - 3);
        }
        ctx.stroke();

        // Subtle red/blue freight stripe along trailer edges
        ctx.fillStyle = "#c0392b";
        ctx.fillRect(trailerX + 3, -trailerW / 2 + 2, trailerLen - 6, 3);
        ctx.fillRect(trailerX + 3, trailerW / 2 - 5, trailerLen - 6, 3);

        // Rear red trailer brake lights (-X)
        ctx.fillStyle = "#ff1744";
        ctx.fillRect(trailerX, -trailerW / 2 + 5, 3, 10);
        ctx.fillRect(trailerX, trailerW / 2 - 15, 3, 10);

        // Tractor cab body
        ctx.fillStyle = cabColor;
        ctx.beginPath();
        ctx.roundRect(cabX, -cabW / 2, cabLen, cabW, 6);
        ctx.fill();
        ctx.strokeStyle = "rgba(0, 0, 0, 0.5)";
        ctx.lineWidth = 1.4;
        ctx.stroke();

        // Sleeper cab fairing & dark wrap-around windshield
        ctx.fillStyle = "rgba(255, 255, 255, 0.2)";
        ctx.fillRect(cabX + 4, -cabW * 0.36, 15, cabW * 0.72);

        ctx.fillStyle = "#182026";
        ctx.beginPath();
        ctx.roundRect(cabX + 21, -cabW * 0.40, 10, cabW * 0.80, 2);
        ctx.fill();

        // Chrome exhaust stacks & front chrome grille bumper
        ctx.fillStyle = "#dfe6e9";
        ctx.fillRect(cabX + 2, -cabW / 2 - 2, 4, 4);
        ctx.fillRect(cabX + 2, cabW / 2 - 2, 4, 4);
        ctx.fillRect(cabX + cabLen - 3, -cabW * 0.38, 3, cabW * 0.76);

        // Bright front headlights (+X)
        ctx.fillStyle = "#fef08a";
        ctx.fillRect(cabX + cabLen - 2.5, -cabW * 0.44, 3, 7);
        ctx.fillRect(cabX + cabLen - 2.5, cabW * 0.44 - 7, 3, 7);

        ctx.restore();
    }

    drawOverpassDeck(ctx, viewTop, viewBottom) {
        const baseY = this.overpassY;
        const overpassHeight = this.overpassHeight;
        const w = this.canvas.width;

        // Subtle 3D elevation parallax because the overpass sits closer to the overhead camera!
        const viewCenterY = (viewTop + viewBottom) * 0.5;
        const bridgeCenterY = baseY + overpassHeight * 0.5;
        const parallaxY = clamp((bridgeCenterY - viewCenterY) * 0.08, -26, 26);
        const y = baseY + parallaxY;

        ctx.save();

        // 1. Concrete bridge edge fascia & elevated highway asphalt deck
        ctx.fillStyle = this.asphalt;
        ctx.fillRect(0, y, w, overpassHeight);

        // Subtle darker tire-wear tracks in the 4 highway lanes
        ctx.fillStyle = "rgba(20, 24, 30, 0.28)";
        for (const laneOff of [52, 116, 194, 258]) {
            ctx.fillRect(0, y + laneOff - 16, w, 32);
        }

        // Steel bridge expansion joints across the full deck
        ctx.strokeStyle = "#222730";
        ctx.lineWidth = 3;
        ctx.beginPath();
        for (let x = 120; x < w; x += 260) {
            ctx.moveTo(x, y + 18);
            ctx.lineTo(x, y + overpassHeight - 18);
        }
        ctx.stroke();

        // 2. Outer Concrete Jersey Parapet Walls (top & bottom, thicker for closer-to-camera scale)
        ctx.fillStyle = "#9aa5b1";
        ctx.fillRect(0, y, w, 18);
        ctx.fillRect(0, y + overpassHeight - 18, w, 18);
        ctx.fillStyle = "#cbd2d9";
        ctx.fillRect(0, y + 3, w, 5);
        ctx.fillRect(0, y + overpassHeight - 8, w, 5);
        ctx.fillStyle = "#52606d";
        ctx.fillRect(0, y + 16, w, 3);
        ctx.fillRect(0, y + overpassHeight - 19, w, 3);

        // 3. Center Concrete Median Barrier & Yellow Inside Shoulder Lines
        const midY = y + overpassHeight * 0.5;
        ctx.fillStyle = "#9aa5b1";
        ctx.fillRect(0, midY - 7, w, 14);
        ctx.fillStyle = "#cbd2d9";
        ctx.fillRect(0, midY - 2, w, 4);

        ctx.strokeStyle = "#f1c40f";
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.moveTo(0, midY - 10);
        ctx.lineTo(w, midY - 10);
        ctx.moveTo(0, midY + 10);
        ctx.lineTo(w, midY + 10);
        ctx.stroke();

        // Outer white shoulder lines
        ctx.strokeStyle = "rgba(241, 242, 246, 0.85)";
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.moveTo(0, y + 22);
        ctx.lineTo(w, y + 22);
        ctx.moveTo(0, y + overpassHeight - 22);
        ctx.lineTo(w, y + overpassHeight - 22);
        ctx.stroke();

        // Dashed white highway lane dividers (larger dashes for closer-to-camera perspective)
        ctx.strokeStyle = "rgba(255, 255, 255, 0.72)";
        ctx.lineWidth = 3;
        ctx.setLineDash([40, 38]);
        ctx.beginPath();
        ctx.moveTo(0, y + 84);
        ctx.lineTo(w, y + 84);
        ctx.moveTo(0, y + 226);
        ctx.lineTo(w, y + 226);
        ctx.stroke();
        ctx.setLineDash([]);

        for (let x = 60; x < w; x += 250) {
            for (const edge of [y + 10, y + overpassHeight - 10]) {
                glow(ctx, x, edge, 155, 125, '#ff9944', 0.4);
                glow(ctx, x, edge, 29, 26, '#ffa147', 1);
                ctx.fillStyle = '#fffcd7';
                ctx.fillRect(x - 6, edge - 2, 12, 4);
            }
        }

        // 4. Perspective-Enlarged Overhead Highway Vehicles (1.32x larger than ground cars!)
        // Ground cars = 42x80; Elevated overpass cars = 56x106 (horizontal 106x56) + 186x60 semi-trucks!
        const elevatedCarW = 56;
        const elevatedCarH = 106;
        for (const oc of this.overpassCars) {
            const carY = y + oc.yOffset;
            if (oc.isSemi) {
                this.drawOverpassTruck(ctx, oc.x, carY, oc.dir, oc.color);
            } else {
                Car.drawCivilianCar(ctx, {
                    x: oc.x - elevatedCarW / 2,
                    y: carY - elevatedCarH / 2,
                    width: elevatedCarW,
                    height: elevatedCarH,
                    color: oc.color,
                    bodyType: oc.bodyType || 'sedan',
                    wheelPhase: oc.wheelPhase || 0,
                    angle: oc.dir === 1 ? Math.PI / 2 : -Math.PI / 2,
                    lightsOn: true,
                    shadowOffsetX: 2,
                    shadowOffsetY: 5
                });
            }
        }

        // 5. Elevated Green Florida Highway Overhead Sign Gantry ("SR 826 PALMETTO EXPY")
        const gantryX = this.canvas.width * 0.5;
        ctx.fillStyle = "rgba(0, 0, 0, 0.35)";
        ctx.fillRect(gantryX - 18, y + 10, 42, overpassHeight - 20);
        ctx.fillStyle = "#b2bec3";
        ctx.fillRect(gantryX - 6, y, 12, overpassHeight);
        ctx.strokeStyle = "#636e72";
        ctx.lineWidth = 1.5;
        ctx.strokeRect(gantryX - 6, y, 12, overpassHeight);

        // Two iconic green highway exit panels mounted on the gantry
        const signPanels = [
            { py: y + 76, title: "SR 826 N", sub: "PALMETTO EXPY" },
            { py: y + 234, title: "W 49TH ST", sub: "HIALEAH EXIT" }
        ];
        for (const sp of signPanels) {
            ctx.fillStyle = "#0b6623";
            ctx.beginPath();
            ctx.roundRect(gantryX - 24, sp.py - 52, 48, 104, 4);
            ctx.fill();
            ctx.strokeStyle = "#ffffff";
            ctx.lineWidth = 2;
            ctx.stroke();

            ctx.save();
            ctx.translate(gantryX, sp.py);
            ctx.rotate(-Math.PI / 2);
            ctx.fillStyle = "#ffffff";
            ctx.textAlign = "center";
            ctx.font = "bold 11px 'Segoe UI', sans-serif";
            ctx.fillText(sp.title, 0, -4);
            ctx.font = "bold 8px 'Segoe UI', sans-serif";
            ctx.fillStyle = "#feca57";
            ctx.fillText(sp.sub, 0, 10);
            ctx.restore();
        }

        ctx.restore();
    }

    drawSpeedBlurOverlay(ctx) {
        if (this.speedBlurAmount <= 0.04) return;

        const w = this.canvas.width;
        const h = this.canvas.height;
        const intensity = this.speedBlurAmount;
        const isBoosting = this.car1 && this.car1.isBoosting;
        const time = performance.now() * 0.025;

        ctx.save();

        const edge = ctx.createLinearGradient(0, 0, w, 0);
        const tint = isBoosting ? '#006bff' : '#030819';
        edge.addColorStop(0, tint);
        edge.addColorStop(0.32, tint + '00');
        edge.addColorStop(0.68, tint + '00');
        edge.addColorStop(1, tint);
        ctx.globalAlpha = intensity * 0.45;
        ctx.fillStyle = edge;
        ctx.fillRect(0, 0, w, h);
        ctx.globalAlpha = 1;

        // 2. High-Speed Vertical Motion Blur Streaks whipping down the sides & road
        const streakCount = Math.floor(20 * intensity);
        ctx.lineWidth = isBoosting ? 2.4 : 1.5;

        for (let i = 0; i < streakCount; i++) {
            const seed = (i * 97.3 + time * 35) % 1000;
            const side = i % 2 === 0 ? -1 : 1;
            const distFromCenter = 150 + ((i * 53) % 460);
            const sx = w / 2 + side * distFromCenter;
            const sy = ((seed * 1.9) % (h + 260)) - 130;
            const sLen = (90 + (i % 5) * 45) * intensity;

            const isBlueStreak = isBoosting && i % 3 === 0;
            ctx.strokeStyle = isBlueStreak
                ? `rgba(100, 220, 255, ${(0.28 * intensity).toFixed(2)})`
                : `rgba(255, 255, 255, ${(0.22 * intensity).toFixed(2)})`;
            ctx.beginPath();
            ctx.moveTo(sx, sy);
            ctx.lineTo(sx, sy + sLen);
            ctx.stroke();
        }

        ctx.restore();
    }

    drawOpponentBounce(ctx) {
        const ob = this.opponentBounce;
        if (!ob || !ob.active) return;

        const w = this.canvas.width;
        const h = this.canvas.height;
        const driver = ob.driver;

        // Phase 1: Snappy launch toward upper-right corner of camera lens!
        if (ob.t < ob.launchDur) {
            const p = clamp(ob.t / ob.launchDur, 0, 1);
            const scale = 0.14 + 0.50 * Math.pow(p, 1.9);
            const x = ob.startX + (ob.impactX - ob.startX) * p;
            const y = ob.startY + (ob.impactY - ob.startY) * p - Math.sin(p * Math.PI) * 70;
            const spin = (1 - p) * Math.PI * 2.2;

            drawFlyingAccessory(ctx, ob.prop, w, h);
            drawDriverFlying(ctx, driver, x, y, scale, spin, ob.t);
            return;
        }

        const st = ob.t - ob.launchDur; // Time since hitting the side of the lens
        const bouncePhase = st - ob.stickDur;

        ctx.save();

        // Subtle quick-fading mini crack on the side of the camera lens (never blocks your road lanes!)
        const crackAlpha = st < ob.stickDur ? 0.65 : clamp(0.65 * (1 - bouncePhase / ob.bounceDur), 0, 0.65);
        if (crackAlpha > 0.02) {
            ctx.save();
            ctx.globalAlpha = crackAlpha;
            ctx.strokeStyle = "rgba(235, 248, 255, 0.85)";
            ctx.lineWidth = 1.6;
            ctx.lineCap = "round";
            for (const pts of ob.cracks) {
                ctx.beginPath();
                ctx.moveTo(pts[0].x, pts[0].y);
                for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
                ctx.stroke();
            }
            ctx.restore();
        }

        if (st < ob.stickDur) {
            // Phase 2: Quick hilarious squish against the upper-right glass ("BOING!")
            const bounce = Math.exp(-st * 11) * Math.cos(st * 28);
            const squashX = 1.0 + 0.30 * bounce;
            const squashY = 1.0 - 0.25 * bounce;

            drawDriverSplatOnGlass(ctx, driver, {
                faceX: ob.impactX,
                faceY: ob.impactY,
                squashX,
                squashY,
                baseScale: 0.62,
                handDragY: 0,
                t: ob.t,
                st,
                isSliding: false,
                sl: 0
            });
        } else {
            // Phase 3: Comical fast spring-ricochet bouncing right back off the glass & spinning off-screen!
            const bp = clamp(bouncePhase / ob.bounceDur, 0, 1);
            const bx = ob.impactX + bp * 310;
            const by = ob.impactY - Math.sin(bp * Math.PI) * 60 + bp * bp * 340;
            const bScale = 0.62 * (1 - bp * 0.48);
            const bSpin = bp * Math.PI * 3.4;

            ctx.save();
            ctx.globalAlpha = clamp(1 - Math.max(0, bp - 0.45) / 0.55, 0, 1);
            drawDriverFlying(ctx, driver, bx, by, bScale, bSpin, ob.t);
            ctx.restore();
        }

        // Flying douchey shades/cap
        drawFlyingAccessory(ctx, ob.prop, w, h);

        // Quick funny comic callout badge ("NOT COOL BRO!" / "AY MENG!!" / "RIGGED BRO!!")
        if (st < 0.58) {
            const alpha = st < 0.35 ? 1 : (1 - (st - 0.35) / 0.23);
            const pop = Math.min(1.05, 0.5 + st * 5.2);
            const label = ob.reason === "LOST" ? "NO WAY BRO!!" : (driver.bounceWord || "BRUH!!");
            ctx.save();
            ctx.translate(ob.impactX - 95, ob.impactY - 72);
            ctx.rotate(-0.14);
            ctx.scale(pop, pop);
            ctx.globalAlpha = clamp(alpha, 0, 1);

            ctx.fillStyle = "#fde047";
            ctx.strokeStyle = "#dc2626";
            ctx.lineWidth = 3.5;
            ctx.beginPath();
            ctx.roundRect(-86, -22, 172, 42, 12);
            ctx.fill();
            ctx.stroke();

            ctx.font = "900 20px 'Segoe UI', Impact, sans-serif";
            ctx.textAlign = "center";
            ctx.lineWidth = 4;
            ctx.strokeStyle = "#111";
            ctx.strokeText(label, 0, 7);
            ctx.fillStyle = "#ffffff";
            ctx.fillText(label, 0, 7);
            ctx.restore();
        }

        ctx.restore();
    }

    drawDriverSplat(ctx) {
        const ds = this.driverSplat;
        if (!ds || !ds.active) return;

        const w = this.canvas.width;
        const h = this.canvas.height;
        const driver = ds.driver || this.playerDriver || CAR_TYPES[0].driver;

        // ============================================================
        // PHASE 1: DRIVER HURTLING FACE-FIRST TOWARD THE CAMERA LENS!
        // ============================================================
        if (ds.t < ds.launchDur) {
            const p = clamp(ds.t / ds.launchDur, 0, 1);
            // Perspective 1/z zoom: starts small at the burning wreck, explodes huge into the camera!
            const scale = 0.18 + 1.02 * Math.pow(p, 2.2);
            const x = ds.startX + (ds.impactX - ds.startX) * p;
            const y = ds.startY + (ds.impactY - ds.startY) * p - Math.sin(p * Math.PI) * 95;
            const spin = (1 - p) * Math.PI * 2.5;

            // Radial wind zoom lines as they fly straight into the camera
            if (p > 0.35) {
                ctx.save();
                ctx.strokeStyle = `rgba(255, 255, 255, ${((p - 0.35) * 0.45).toFixed(2)})`;
                ctx.lineWidth = 3;
                for (let i = 0; i < 12; i++) {
                    const a = (i / 12) * Math.PI * 2 + ds.t * 4;
                    ctx.beginPath();
                    ctx.moveTo(x + Math.cos(a) * (70 * scale), y + Math.sin(a) * (70 * scale));
                    ctx.lineTo(x + Math.cos(a) * (190 * scale), y + Math.sin(a) * (190 * scale));
                    ctx.stroke();
                }
                ctx.restore();
            }

            drawFlyingAccessory(ctx, ds.prop, w, h);
            drawDriverFlying(ctx, driver, x, y, scale, spin, ds.t);
            return;
        }

        // ============================================================
        // PHASE 2 & 3: SPLAT AGAINST CAMERA LENS -> COMICAL SLIDE DOWN!
        // ============================================================
        const st = ds.t - ds.launchDur; // Seconds since smashing into the glass
        const isSliding = st >= ds.stuckDur;
        const sl = Math.max(0, st - ds.stuckDur);
        const squeakJitter = (isSliding && sl < 1.55)
            ? Math.sin(sl * 46) * (1 - Math.pow(Math.sin(sl * 7.2), 2)) * 3.2
            : 0;

        // Elastic cartoon squash-and-stretch on impact!
        let squashX = 1.0;
        let squashY = 1.0;
        if (st < 0.5) {
            const bounce = Math.exp(-st * 8.5) * Math.cos(st * 24);
            squashX = 1.0 + 0.28 * bounce;
            squashY = 1.0 - 0.24 * bounce;
        }

        const faceX = ds.impactX + squeakJitter;
        const faceY = ds.impactY + ds.slideDist;
        // Hands trail comically upward on the glass as gravity pulls the driver down!
        const handDragY = -Math.min(58, ds.slideDist * 0.24);

        ctx.save();

        // 1. Greasy Hair-Gel & Soot Smear Trails left behind on the camera lens as they slide down!
        if (ds.slideDist > 6) {
            const smearEnd = Math.min(h + 40, faceY);
            const smearH = Math.max(0, smearEnd - ds.impactY);
            if (smearH > 0) {
                ctx.fillStyle = "rgba(180, 160, 145, 0.22)";
                ctx.beginPath();
                ctx.roundRect(ds.impactX - 66, ds.impactY - 35, 132, smearH + 35, 45);
                ctx.fill();

                ctx.fillStyle = "rgba(65, 55, 50, 0.16)";
                ctx.beginPath();
                ctx.roundRect(ds.impactX - 38, ds.impactY - 20, 76, smearH + 20, 28);
                ctx.fill();

                const handSmearH = Math.max(0, (faceY + handDragY) - ds.impactY);
                if (handSmearH > 4) {
                    ctx.fillStyle = "rgba(140, 135, 130, 0.18)";
                    for (const side of [-1, 1]) {
                        const hx = ds.impactX + side * 124;
                        ctx.beginPath();
                        ctx.roundRect(hx - 24, ds.impactY - 10, 48, handSmearH + 10, 20);
                        ctx.fill();
                        ctx.strokeStyle = "rgba(255, 255, 255, 0.14)";
                        ctx.lineWidth = 4;
                        for (let f = -16; f <= 16; f += 8) {
                            ctx.beginPath();
                            ctx.moveTo(hx + f, ds.impactY - 12);
                            ctx.lineTo(hx + f, ds.impactY + handSmearH);
                            ctx.stroke();
                        }
                    }
                }
            }
        }

        // 2. Cracked Camera Lens Spiderweb (stays fixed where their face smashed the glass!)
        ctx.save();
        ctx.lineCap = "round";
        ctx.lineJoin = "round";
        ctx.strokeStyle = "rgba(15, 23, 42, 0.42)";
        ctx.lineWidth = 3.2;
        for (const pts of ds.cracks) {
            ctx.beginPath();
            ctx.moveTo(pts[0].x + 1.5, pts[0].y + 1.5);
            for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x + 1.5, pts[i].y + 1.5);
            ctx.stroke();
        }
        ctx.strokeStyle = "rgba(235, 248, 255, 0.72)";
        ctx.lineWidth = 1.8;
        for (const pts of ds.cracks) {
            ctx.beginPath();
            ctx.moveTo(pts[0].x, pts[0].y);
            for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
            ctx.stroke();
        }
        ctx.strokeStyle = "rgba(235, 248, 255, 0.48)";
        ctx.lineWidth = 1.3;
        for (const ring of ds.ringCracks) {
            ctx.beginPath();
            ctx.moveTo(ring[0].x, ring[0].y);
            for (let i = 1; i < ring.length; i++) ctx.lineTo(ring[i].x, ring[i].y);
            ctx.stroke();
        }
        ctx.restore();

        // 3. Draw the Squished Douchey Driver Pasted Against the Camera Lens!
        if (faceY < h + 320) {
            for (const p of ds.smokePuffs) {
                ctx.fillStyle = `rgba(90, 95, 105, ${(p.life * 0.42).toFixed(2)})`;
                ctx.beginPath();
                ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
                ctx.fill();
            }

            drawDriverSplatOnGlass(ctx, driver, {
                faceX,
                faceY,
                squashX,
                squashY,
                baseScale: 1.0,
                handDragY,
                t: ds.t,
                st,
                isSliding,
                sl
            });

            // Comic "*squeeeak!*" friction caption during the sticky window-slide stutter phase!
            if (isSliding && sl > 0.08 && sl < 1.55) {
                const squeakAlpha = clamp(1 - Math.pow(Math.sin(sl * 7.2), 2), 0, 1);
                if (squeakAlpha > 0.35) {
                    ctx.save();
                    ctx.translate(faceX + 172, faceY + handDragY - 12);
                    ctx.rotate(-0.14);
                    ctx.globalAlpha = squeakAlpha;
                    ctx.font = "italic 900 22px 'Segoe UI', sans-serif";
                    ctx.textAlign = "center";
                    ctx.lineWidth = 5;
                    ctx.strokeStyle = "#111";
                    ctx.strokeText("*squeeeak!*", 0, 0);
                    ctx.fillStyle = "#fef08a";
                    ctx.fillText("*squeeeak!*", 0, 0);
                    ctx.restore();
                }
            }
        }

        // Still draw ejected shades/snapback if it's flying through the corner of the screen
        drawFlyingAccessory(ctx, ds.prop, w, h);

        // 4. Impact Comic Flash & Character-Specific Splat Callout ("MY HAIR!!" / "MY CHAIN!!" / "BRUUUH!!")
        if (st < 0.16) {
            ctx.fillStyle = `rgba(255, 255, 255, ${((1 - st / 0.16) * 0.55).toFixed(2)})`;
            ctx.fillRect(0, 0, w, h);
        }
        if (st < 0.72) {
            const burstAlpha = st < 0.40 ? 1 : (1 - (st - 0.40) / 0.32);
            const popScale = Math.min(1.12, 0.5 + st * 4.5);
            const callout = driver.splatWord || "SPLAT!";
            ctx.save();
            ctx.translate(ds.impactX + 165, ds.impactY - 110);
            ctx.rotate(-0.15);
            ctx.scale(popScale, popScale);
            ctx.globalAlpha = clamp(burstAlpha, 0, 1);

            ctx.beginPath();
            const spikes = 14;
            for (let i = 0; i < spikes * 2; i++) {
                const r = i % 2 === 0 ? 86 : 56;
                const a = (i / (spikes * 2)) * Math.PI * 2;
                const bx = Math.cos(a) * r;
                const by = Math.sin(a) * r * 0.56;
                if (i === 0) ctx.moveTo(bx, by);
                else ctx.lineTo(bx, by);
            }
            ctx.closePath();
            ctx.fillStyle = "#ffdd00";
            ctx.fill();
            ctx.strokeStyle = "#dc2626";
            ctx.lineWidth = 4;
            ctx.stroke();

            ctx.font = "900 26px 'Segoe UI', Impact, sans-serif";
            ctx.textAlign = "center";
            ctx.lineWidth = 5.5;
            ctx.strokeStyle = "#111";
            ctx.strokeText(callout, 0, 9);
            ctx.fillStyle = "#ffffff";
            ctx.fillText(callout, 0, 9);
            ctx.restore();
        }

        // Subtle bottom restart/switch hint before the full centered Game Over banner appears
        if (!ds.bannerShown && ds.t > 0.7) {
            ctx.save();
            ctx.font = "bold 18px monospace";
            ctx.textAlign = "center";
            ctx.fillStyle = "rgba(0, 0, 0, 0.68)";
            ctx.beginPath();
            ctx.roundRect(w / 2 - 225, h - 54, 450, 34, 8);
            ctx.fill();
            ctx.fillStyle = "#ffffff";
            ctx.fillText("ENTER: RESTART  |  M: SWITCH MENG", w / 2, h - 31);
            ctx.restore();
        }

        ctx.restore();
    }

    draw() {
        if (this.gameState === 'MENU') {
            drawMenu(this.ctx, this.selectedCarIndex);
            return;
        }

        // 1. Moonlit grass
        this.ctx.fillStyle = "#0a2025";
        this.ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);

        // High-speed camera shake, NOS lead offset, player splat jolt & gentle rival bounce tap!
        const splatShake = (this.driverSplat && this.driverSplat.impactShake) ? this.driverSplat.impactShake : 0;
        const bounceTap = (this.opponentBounce && this.opponentBounce.impactTap) ? this.opponentBounce.impactTap : 0;
        const speedShake = (this.car1 && this.car1.isBoosting) ? 2.8 : (this.speedBlurAmount * 1.2);
        const shakeAmp = Math.max(speedShake, splatShake, bounceTap);
        const shakeX = shakeAmp > 0.1 ? (Math.random() - 0.5) * shakeAmp * 2 : 0;
        const shakeY = shakeAmp > 0.1 ? (Math.random() - 0.5) * shakeAmp * 2 : 0;

        const cameraY = this.car1.y - (this.canvas.height * 0.72) - this.cameraLeadOffset + shakeY;
        const viewTop = cameraY;
        const viewBottom = cameraY + this.canvas.height;
        const roadX = this.roadX;
        const roadWidth = this.roadWidth;

        this.ctx.save();
        this.ctx.translate(shakeX, -cameraY);

        // 2. Draw ground details
        for (const gd of this.groundDetails) {
            if (gd.y > viewTop - 100 && gd.y < viewBottom + 100) {
                this.ctx.fillStyle = gd.color;
                if (gd.type === 'grass_patch') {
                    this.ctx.beginPath();
                    this.ctx.arc(gd.x, gd.y, gd.size, 0, Math.PI * 2);
                    this.ctx.arc(gd.x + gd.size * 0.6, gd.y - gd.size * 0.4, gd.size * 0.8, 0, Math.PI * 2);
                    this.ctx.arc(gd.x - gd.size * 0.5, gd.y - gd.size * 0.3, gd.size * 0.7, 0, Math.PI * 2);
                    this.ctx.fill();
                } else {
                    this.ctx.fillRect(gd.x, gd.y, gd.size * 1.5, gd.size);
                }
            }
        }

        // 3. Draw concrete sidewalks along W 49th St margins (clipped to viewport!)
        const stripTopY = viewTop - 80;
        const stripHeight = this.canvas.height + 160;
        this.ctx.fillStyle = "#45526d";
        this.ctx.fillRect(roadX - 35, stripTopY, 25, stripHeight);
        this.ctx.fillRect(roadX + roadWidth + 10, stripTopY, 25, stripHeight);

        this.ctx.strokeStyle = "#263249";
        this.ctx.lineWidth = 1;
        this.ctx.beginPath();
        const startJointY = Math.floor(stripTopY / 60) * 60;
        const endJointY = viewBottom + 80;
        for (let jy = startJointY; jy < endJointY; jy += 60) {
            this.ctx.moveTo(roadX - 35, jy);
            this.ctx.lineTo(roadX - 10, jy);
            this.ctx.moveTo(roadX + roadWidth + 10, jy);
            this.ctx.lineTo(roadX + roadWidth + 35, jy);
        }
        this.ctx.stroke();

        // 4. Draw Main Road (4-lane W 49th Street asphalt, clipped to viewport!)
        this.ctx.save();
        this.ctx.translate(roadX, 0);
        this.ctx.fillStyle = this.asphalt;
        this.ctx.fillRect(0, stripTopY, roadWidth, stripHeight);
        this.ctx.restore();

        // Storm drains only along the main road shoulders.
        for (let y = Math.floor(stripTopY / 512) * 512; y < viewBottom + 80; y += 512) {
            const x = roadX + (y % 1024 ? 4 : roadWidth - 17);
            this.ctx.fillStyle = '#38435a';
            this.ctx.fillRect(x, y, 13, 34);
            this.ctx.fillStyle = '#060c19';
            for (let j = 0; j < 8; j++) this.ctx.fillRect(x + 1, y + j * 4 + 1, 11, 3);
        }

        // 5. Draw alternating red/white curbs along road edges
        const curbWidth = 10;
        const segmentLength = 35;
        const startCurbY = Math.floor(stripTopY / segmentLength) * segmentLength;
        const endCurbY = viewBottom + 80;

        for (let cy = startCurbY; cy < endCurbY; cy += segmentLength) {
            const isRed = Math.abs(Math.floor(cy / segmentLength)) % 2 === 0;
            this.ctx.fillStyle = isRed ? "#ac273e" : "#8598b8";
            this.ctx.fillRect(roadX - curbWidth, cy, curbWidth, segmentLength);
            this.ctx.fillRect(roadX + roadWidth, cy, curbWidth, segmentLength);
        }

        // 6. Draw Intersecting Side Streets (pavement & crosswalks)
        for (const cs of this.sideStreets) {
            if (cs.y + cs.h + 80 > viewTop && cs.y - 80 < viewBottom) {
                this.drawSideStreet(this.ctx, cs);
            }
        }

        // 7. Draw 4-Lane Markings on W 49th Street (clipped to viewport & phase-locked to world Y)
        const laneW = roadWidth / 4;
        const dashPeriod = 60;
        const dashStartY = Math.floor(stripTopY / dashPeriod) * dashPeriod;
        const dashEndY = viewBottom + 80;

        this.ctx.strokeStyle = "rgba(255, 255, 255, 0.55)";
        this.ctx.setLineDash([28, 32]);
        this.ctx.lineWidth = 2;
        this.ctx.beginPath();
        this.ctx.moveTo(roadX + laneW, dashStartY);
        this.ctx.lineTo(roadX + laneW, dashEndY);
        this.ctx.moveTo(roadX + laneW * 3, dashStartY);
        this.ctx.lineTo(roadX + laneW * 3, dashEndY);
        this.ctx.stroke();

        // Center divider & side margins (clipped to viewport)
        this.ctx.strokeStyle = "#c8973b";
        this.ctx.setLineDash([]);
        this.ctx.lineWidth = 2;
        this.ctx.beginPath();
        this.ctx.moveTo(this.canvas.width / 2 - 2, stripTopY);
        this.ctx.lineTo(this.canvas.width / 2 - 2, dashEndY);
        this.ctx.moveTo(this.canvas.width / 2 + 2, stripTopY);
        this.ctx.lineTo(this.canvas.width / 2 + 2, dashEndY);
        this.ctx.moveTo(roadX + 2, stripTopY);
        this.ctx.lineTo(roadX + 2, dashEndY);
        this.ctx.moveTo(roadX + roadWidth - 2, stripTopY);
        this.ctx.lineTo(roadX + roadWidth - 2, dashEndY);
        this.ctx.stroke();

        // Retroreflective road studs between the stripes.
        for (let y = Math.floor(stripTopY / 120) * 120; y < dashEndY; y += 120) {
            this.ctx.fillStyle = '#ffe79c';
            this.ctx.fillRect(roadX + roadWidth / 2 - 1, y, 2, 3);
            this.ctx.fillStyle = '#bcd8fb';
            for (const x of [roadX + 5, roadX + roadWidth - 7]) this.ctx.fillRect(x, y, 2, 3);
        }

        for (const cs of this.sideStreets) {
            if (cs.y < viewTop - 200 || cs.y > viewBottom + 120) continue;
            for (let i = 0; i < 4; i++) {
                const x = roadX + laneW * (i + 0.5);
                glow(this.ctx, x, cs.y + 24, 64, 110, '#ff1334', 0.18);
                reflect(this.ctx, x, cs.y - 24, 58, 130, 'red', 0.62);
            }
        }

        // 8. Draw Highway Overpass pillars & shadow UNDER the cars
        if (this.overpassY + this.overpassHeight + 120 > viewTop && this.overpassY - 120 < viewBottom) {
            this.drawOverpassPillars(this.ctx, viewTop, viewBottom);
        }

        // 9. Draw side landscape objects
        for (const obj of this.envObjects) {
            if (obj.y + obj.h + 120 > viewTop && obj.y - 120 < viewBottom) {
                if (obj.type === 'strip_mall') {
                    this.drawStripMall(this.ctx, obj);
                } else if (obj.type === 'spectator_stand') {
                    this.drawGrandstand(this.ctx, obj);
                } else if (obj.type === 'billboard') {
                    this.drawBillboard(this.ctx, obj);
                } else if (obj.type === 'utility_pole') {
                    this.drawUtilityPole(this.ctx, obj);
                } else if (obj.type === 'tree_palm') {
                    this.drawPalmTree(this.ctx, obj);
                }
            } else if (obj.layer) {
                obj.layer = null; // Release cached storefronts as they leave the viewport.
            }
        }

        // 10. Draw power lines (culled to viewport)
        this.drawPowerLines(this.ctx, viewTop, viewBottom);

        for (const lamp of this.streetlights) {
            if (lamp.y > viewTop - 280 && lamp.y < viewBottom + 180) lightStreet(this.ctx, lamp);
        }

        // 11. Draw Civilian Traffic Cars on W 49th Street (Everyday sedans, SUVs, pickups, minivans)
        for (const tc of this.trafficCars) {
            if (tc.exploded) continue;
            if (tc.y + tc.h + 150 > viewTop && tc.y - 150 < viewBottom) {
                Car.drawCivilianCar(this.ctx, {
                    x: tc.x,
                    y: tc.y,
                    width: tc.w,
                    height: tc.h,
                    color: tc.color,
                    bodyType: tc.bodyType || 'sedan',
                    wheelPhase: tc.wheelPhase,
                    angle: 0,
                    lightsOn: true
                });
            }
        }

        // 12. Draw Cross-Street Traffic Cars & Overhead Red Traffic Light Gantries!
        for (const cs of this.sideStreets) {
            if (cs.y + cs.h + 120 > viewTop && cs.y - 120 < viewBottom) {
                this.drawTrafficSignalsAndCrossCars(this.ctx, cs);
            }
        }

        // 13. Checkerboard Finish Line Visuals
        this.ctx.fillStyle = "#FFF";
        const checkCount = 10;
        const checkW = roadWidth / checkCount;
        for (let i = 0; i < checkCount; i++) {
            let color = (i % 2 === 0) ? "#FFF" : "#000";
            this.ctx.fillStyle = color;
            this.ctx.fillRect(roadX + (i * checkW), this.finishLineY, checkW, 20);
            this.ctx.fillStyle = (color === "#FFF") ? "#000" : "#FFF";
            this.ctx.fillRect(roadX + (i * checkW), this.finishLineY + 20, checkW, 20);
        }

        this.ctx.fillStyle = "#ddd";
        this.ctx.fillRect(roadX - 20, this.finishLineY - 300, 20, 320);
        this.ctx.fillRect(roadX + roadWidth, this.finishLineY - 300, 20, 320);
        this.ctx.fillStyle = "#cc0000";
        this.ctx.fillRect(roadX - 20, this.finishLineY - 300, roadWidth + 40, 60);

        this.ctx.fillStyle = "white";
        this.ctx.font = "bold 40px 'Segoe UI', sans-serif";
        this.ctx.textAlign = "center";
        this.ctx.fillText("FINISH", this.canvas.width / 2, this.finishLineY - 255);

        // 14. Draw NOS Motion Afterimage Trail behind Player Car
        if (this.carTrailHistory.length > 0 && !this.car1.hasExploded) {
            for (let t = this.carTrailHistory.length - 1; t >= 0; t--) {
                const ghost = this.carTrailHistory[t];
                this.ctx.save();
                this.ctx.globalAlpha = (1 - t / this.carTrailHistory.length) * 0.25;
                Car.drawDetailedCar(this.ctx, {
                    x: ghost.x,
                    y: ghost.y,
                    width: this.car1.width,
                    height: this.car1.height,
                    color: this.car1.color,
                    wheelPhase: this.car1.wheelPhase,
                    speed: this.car1.getSpeed(),
                    isAccelerating: true,
                    isBoosting: false,
                    steerAngle: ghost.steerAngle,
                    wheelieAmount: ghost.wheelieAmount,
                    lightsOn: false
                });
                this.ctx.restore();
            }
        }

        // 15. Draw Race Cars & World Explosion Particles
        this.car1.draw(this.ctx);
        this.car2.draw(this.ctx);
        this.worldParticles.draw(this.ctx);

        // 16. Draw Highway Overpass Deck & Perspective-Enlarged Overhead Cars OVER the racers
        if (this.overpassY + this.overpassHeight + 120 > viewTop && this.overpassY - 120 < viewBottom) {
            this.drawOverpassDeck(this.ctx, viewTop, viewBottom);
        }

        this.ctx.restore();

        this.ctx.fillStyle = this.vignette;
        this.ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);

        // 17. Draw High-Speed Motion Blur Streaks & Warp Tunnel Overlay
        this.drawSpeedBlurOverlay(this.ctx);

        // 18. Distance Indicator (UI Overlay)
        const distPixels = this.car1.y - this.finishLineY;
        const distMeters = Math.max(0, Math.floor(distPixels / 20));

        this.ctx.fillStyle = "#050919de";
        this.ctx.fillRect(28, 648, 186, 46);
        this.ctx.fillStyle = "#55e4ff";
        this.ctx.fillRect(28, 648, 4, 46);
        this.ctx.fillStyle = "white";
        this.ctx.font = "italic bold 21px Arial";
        this.ctx.textAlign = "left";
        this.ctx.fillText(`${distMeters} m  TO GO`, 48, this.canvas.height - 41);

        // 19. Fast Non-Distracting Rival Meng Camera-Bounce & Player Driver Camera-Splat!
        if (this.opponentBounce && this.opponentBounce.active) {
            this.drawOpponentBounce(this.ctx);
        }
        if (this.driverSplat && this.driverSplat.active) {
            this.drawDriverSplat(this.ctx);
        }
    }

    loop(timestamp) {
        const dt = (timestamp - this.lastTime) / 1000;
        this.lastTime = timestamp;

        if (dt < 0.2) {
            this.update(dt);
            this.draw();
        }

        requestAnimationFrame(this.loop);
    }
}

// Responsive viewport scaler so the entire 1280x720 game (strip malls, parked cars, HUD, overpass)
// always fits cleanly inside any browser window or side pane without clipping!
function fitGameToViewport() {
    const container = document.getElementById('game-container');
    if (!container) return;
    const scale = Math.min(window.innerWidth / 1280, window.innerHeight / 720);
    container.style.transform = `scale(${scale})`;
}

// Start Game
window.onload = () => {
    fitGameToViewport();
    window.addEventListener('resize', fitGameToViewport);
    const game = new Game();
};
