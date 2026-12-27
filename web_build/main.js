// --- main.js ---
import { selectMusic, rocketDrop, sputter } from './music.js?v=27';
import { drawSurge } from './surge.js?v=42';
import { shopsForBlock, paintShops, paintFoodTruck, streetSigns } from './roadside.js?v=21';
import { StreetRun } from './street-run.js?v=44';
import { drawMenu, menuHit } from './menu.js?v=37';
import { createCourse, equipRocket, updateTimeRun, DRAG_CAR_WIDTH, laneOffset, RUN_METERS, PIXELS_PER_METER } from './time-course.js?v=30';
import { TimeRun, drawPrologue, prologueHit, loadTimeArt } from './time-art.js?v=44';
import {
    createCutscene,
    advanceCutscene,
    nextCutsceneBeat,
    skipCutscene,
    cutsceneHit,
    drawCutscene,
    loadCutsceneArt
} from './cutscenes.js?v=44';
import { glow, lightStreet, makeRoad, reflect } from './lighting.js?v=10';
import { CAR_TYPES, randRange, clamp } from './utils.js?v=7';
import { Input } from './input.js?v=8';
import { PHYSICS_STEP } from './motion.js?v=42';
import { resolveRacerContact } from './contact.js?v=10';
import { Car } from './car.js?v=42';
import { AIController } from './ai.js?v=42';
import { ParticleSystem } from './particles.js?v=10';
import {
    drawVictory,
    loadVictoryArt
} from './victory.js?v=43';
import {
    drawFlyingAccessory,
    drawDriverFlying,
    drawDriverSplatOnGlass,
    loadCrashArt
} from './drivers.js?v=43';

// The opening films follow Chad's blue coupe and Ricky's red coupe in both chapters.
const [PLAYER, RIVAL] = CAR_TYPES;
const RACE_METERS = 600;
const BLACKOUT_SECONDS = 1.4;
const TILE_HEIGHT = 512;
const TILE_MARGIN = 24; // Allow for horizontal camera shake.

class Game {
    constructor() {
        this.canvas = document.getElementById('gameCanvas');
        this.ctx = this.canvas.getContext('2d', { alpha: false });

        this.level = 1;
        this.gameState = 'MENU';
        this.useTime3D = true;

        this.prologueTime = 0;
        const hitTest = event => {
            if (this.gameState !== 'MENU' && this.gameState !== 'PROLOGUE' &&
                this.gameState !== 'CUTSCENE' && !this.canAdvance() && !this.canReplayEnding()) return null;
            const rect = this.canvas.getBoundingClientRect();
            const x = (event.clientX - rect.left) * this.canvas.width / rect.width;
            const y = (event.clientY - rect.top) * this.canvas.height / rect.height;
            if (this.gameState === 'MENU') return menuHit(x, y, this.cameraMode, this.cameraNotice);
            if (this.gameState === 'PROLOGUE') return prologueHit(x, y);
            if (this.gameState === 'CUTSCENE') return cutsceneHit(x, y);
            if (this.canAdvance() && x >= 465 && x <= 815 && y >= 667 && y <= 710) return 'level2';
            if (this.canReplayEnding() && x >= 465 && x <= 815 && y >= 676 && y <= 714) return 'replayEnding';
            return null;
        };
        this.canvas.addEventListener('pointermove', event => {
            this.canvas.style.cursor = hitTest(event) === null ? '' : 'pointer';
        });
        this.canvas.addEventListener('click', event => {
            const hit = hitTest(event);
            if (this.gameState === 'CUTSCENE') {
                if (hit === 'skip' && skipCutscene(this.cutscene, true)) this.finishCutscene();
                else if (hit === 'next' && nextCutsceneBeat(this.cutscene, true)) this.finishCutscene();
                else if (hit === 'menu') this.returnToMenu();
                return;
            }
            if (hit === 'race') this.startCutscene(this.gameState === 'PROLOGUE' ? 2 : 1);
            else if (hit === 'level2') this.showPrologue();
            else if (hit === 'replayEnding') this.startCutscene('2_end');
            else if (hit === 'timeView') this.setTimeView(!this.useTime3D);
            else if (hit === 'camera') this.toggleCamera();
            else if (hit === '3d') this.setCamera('3d');
            else if (hit === 'menu') this.returnToMenu();
        });

        // Handle single taps here so a short press between two renders still works.
        window.addEventListener('keydown', event => {
            if (event.repeat || event.ctrlKey || event.metaKey || event.altKey ||
                event.target instanceof HTMLButtonElement) return;
            if (this.gameState === 'CUTSCENE') {
                const lower = event.key.toLowerCase();
                if (event.key === 'Enter' || event.key === ' ' || event.key === 'ArrowRight') {
                    if (event.key === ' ') event.preventDefault();
                    if (nextCutsceneBeat(this.cutscene)) this.finishCutscene();
                } else if (event.key === 'Escape' || lower === 'm') {
                    this.returnToMenu();
                }
                return;
            }
            if (this.gameState === 'PROLOGUE' && event.key.toLowerCase() === 'v') {
                this.setTimeView(!this.useTime3D);
            } else if (this.gameState === 'MENU' && event.key === 'Enter') {
                this.startCutscene(1);
            } else if (this.gameState === 'MENU' && event.key.toLowerCase() === 'v') {
                this.toggleCamera();
            } else if (event.key === '2' && (this.gameState === 'MENU' || this.canAdvance())) {
                this.showPrologue();
            } else if (event.key.toLowerCase() === 'c' && this.canReplayEnding()) {
                this.startCutscene('2_end');
            } else if (event.key === 'Enter' && this.gameState === 'PROLOGUE') {
                this.startCutscene(2);
            } else if (event.key === 'Enter' && this.raceFinished) {
                if (this.canAdvance()) this.showPrologue();
                else this.startRace();
            } else if (this.level === 2 && this.raceStarted && !this.raceFinished && event.key === 'Shift') {
                if (!this.car1.flight.locked) this.car1.flight.tapped = true;
            } else if ((this.gameState === 'RACING' || this.gameState === 'PROLOGUE') &&
                (event.key === 'Escape' || event.key.toLowerCase() === 'm')) {
                this.returnToMenu();
            }
        });

        this.raceStarted = false;
        this.raceFinished = false;
        this.countdownTime = 3.0; // Seconds

        // Game World & 4-Lane W 49th Street Dimensions
        this.startY = 600;
        this.finishLineY = this.startY - RACE_METERS * PIXELS_PER_METER;
        this.gridQueue = null;
        // At most three tiles intersect the 720px view. Keep one more ahead.
        this.roadTiles = new Array(4);
        this.roadWidth = 340;
        this.vignette = this.ctx.createRadialGradient(640, 370, 205, 640, 370, 760);
        this.vignette.addColorStop(0, '#01051900');
        this.vignette.addColorStop(0.7, '#0308203a');
        this.vignette.addColorStop(1, '#010418bc');
        this.roadX = this.canvas.width / 2 - this.roadWidth / 2;
        this.reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
        this.setCamera(new URLSearchParams(location.search).get('camera'));
        this.overpassY = -4580;
        this.overpassHeight = 310;

        // Entities will be init at launch
        this.car1 = null;
        this.car2 = null;
        this.aiController = null;
        this.playerDriver = PLAYER.driver;
        this.aiDriver = RIVAL.driver;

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

        // Funny Driver Camera-Splat (Player), Rival Bounce & Opening/Ending Cutscenes
        this.driverSplat = null;
        this.opponentBounce = null;
        this.cutscene = null;
        this.l2OutroShown = false;
        this.winner = null;
        this.victoryFrame = null;

        // UI Elements
        this.ui = {
            p1: {
                title: document.querySelector('#p1-panel h2'),
                speed: document.getElementById('p1-speed'),
                temp: document.getElementById('p1-temp')
            },
            p2: {
                title: document.querySelector('#p2-panel h2'),
                speed: document.getElementById('p2-speed'),
                temp: document.getElementById('p2-temp')
            },
            centerMsg: document.getElementById('center-message'),
            countLabel: document.querySelector('#ui-layer h2')
        };

        // Hide UI initially
        document.getElementById('ui-layer').style.display = 'none';

        this.lastTime = null;
        this.accumulator = 0;

        // Bind loop
        this.loop = this.loop.bind(this);
        requestAnimationFrame(this.loop);
    }

    canAdvance() {
        return this.level === 1 && this.winner === this.playerDriver;
    }

    canReplayEnding() {
        return this.level === 2 && !!this.winner && this.gameState === 'FINISHED';
    }

    showPrologue() {
        this.level = 2;
        selectMusic(this.level);
        this.gameState = 'PROLOGUE';
        this.cutscene = null;
        this.l2OutroShown = false;
        this.raceFinished = false;
        this.raceStarted = false;
        this.canvas.style.cursor = '';
        this.prologueTime = 0;
        this.gridQueue = null;
        this.victoryFrame = null;
        this.winner = null;
        document.getElementById('ui-layer').style.display = 'none';
        loadTimeArt();
        this.setTimeView(this.useTime3D);
        loadCutsceneArt(2);
    }

    setTimeView(enabled) {
        this.useTime3D = enabled;
        this.timeViewNotice = '';
        if (!enabled || this.time3D) return;
        this.timeViewNotice = 'LOADING 3D';
        const fallback = error => {
            console.warn('Alien NOS switching to Classic', error);
            this.useTime3D = false;
            this.timeViewNotice = '3D UNAVAILABLE';
            this.time3D?.dispose();
            this.time3D = null;
        };
        import('./time-3d.js?v=44').then(({ Time3D }) => {
            if (!this.useTime3D || this.time3D) return;
            this.time3D = new Time3D(this, loadTimeArt(), fallback);
            this.timeViewNotice = '';
        }).catch(fallback);
    }

    startCutscene(key = this.level) {
        const isEnding = key === '2_end';
        this.level = isEnding || key === 2 ? 2 : 1;
        loadCutsceneArt(isEnding ? '2_end' : this.level);
        selectMusic(this.level);
        document.body.classList.remove('blackout');
        this.gameState = 'CUTSCENE';
        this.raceStarted = false;
        this.driverSplat = null;
        this.opponentBounce = null;
        if (!isEnding) {
            this.raceFinished = false;
            this.winner = null;
            this.victoryFrame = null;
        }
        this.canvas.style.cursor = '';
        this.ui.centerMsg.textContent = '';
        document.getElementById('ui-layer').style.display = 'none';

        this.playerDriver = PLAYER.driver;
        this.aiDriver = RIVAL.driver;
        this.cutscene = createCutscene(isEnding ? '2_end' : this.level, PLAYER, RIVAL);

        // Clear launch keys so holding Enter from the menu or prologue doesn't insta-skip.
        Input.keys['enter'] = false;
        Input.keys[' '] = false;
        if (this.level === 2 && !isEnding) loadTimeArt();
    }

    finishCutscene() {
        if (this.cutscene?.mode === 'ending') {
            this.cutscene = null;
            this.gameState = 'FINISHED';
            this.raceFinished = true;
            this.winner = this.playerDriver;
            this.victoryTime = BLACKOUT_SECONDS;
            document.body.classList.remove('blackout');
            return;
        }
        this.startRace(this.level);
    }

    startRace(level = this.level) {
        this.boostAge = Infinity;
        document.body.classList.remove('blackout');
        this.level = level;
        this.cutscene = null;
        this.l2OutroShown = false;
        this.finishLineY = this.startY - (level === 2 ? RUN_METERS : RACE_METERS) * PIXELS_PER_METER;
        this.canvas.style.cursor = '';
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
        this.winner = null;
        this.victoryFrame = null;
        loadCrashArt();

        // Show UI
        const hud = document.getElementById('ui-layer');
        hud.style.display = 'flex';
        hud.classList.toggle('time-run', this.level === 2 || !!this.streetRun);
        this.ui.centerMsg.textContent = "";
        this.ui.centerMsg.style.fontSize = "5em";

        // Restore both story drivers after a solo rocket run.
        const startY = this.startY;
        this.playerDriver = PLAYER.driver;

        // Player (Left-center lane)
        this.car1 = new Car(this, this.canvas.width / 2 - 80, startY, false, PLAYER.color);
        this.aiDriver = RIVAL.driver;
        this.car2 = new Car(this, this.canvas.width / 2 + 36, startY, true, RIVAL.color);

        if (this.level === 2) {
            // A drag start on Okeechobee. The rival stays on regular gas.
            this.aiController = null;
            this.car1.width = this.car2.width = DRAG_CAR_WIDTH;
            this.car1.x = 640 + laneOffset(1) - DRAG_CAR_WIDTH / 2;
            this.car2.x = 640 + laneOffset(2) - DRAG_CAR_WIDTH / 2;
            equipRocket(this.car1);
            this.generateEnvironment();
            this.timeRun = new TimeRun(this);
            loadVictoryArt(2, this.playerDriver.id);
            loadCutsceneArt('2_end');
        } else {
            this.streetRun?.reset();
            this.aiController = new AIController(this.car2);
            this.ui.p1.title.textContent = `YOU: ${this.playerDriver.firstName}`;
            this.ui.p2.title.textContent = `RIVAL: ${this.aiDriver.firstName}`;
            loadVictoryArt(1);
            if (!this.gridQueue) this.generateEnvironment();
        }
        this.gridQueue = null;
    }

    returnToMenu() {
        document.body.classList.remove('blackout');
        this.level = 1;
        selectMusic(this.level);
        this.timeRun = null;
        this.timeCourse = null;
        this.finishLineY = this.startY - RACE_METERS * PIXELS_PER_METER;
        this.canvas.style.cursor = '';
        this.gameState = 'MENU';
        this.cutscene = null;
        this.l2OutroShown = false;
        this.raceStarted = false;
        this.raceFinished = false;
        this.driverSplat = null;
        this.opponentBounce = null;
        this.winner = null;
        this.victoryFrame = null;
        this.prologueTime = 0;
        this.ui.centerMsg.textContent = "";
        document.getElementById('ui-layer').style.display = 'none';
    }

    setCamera(mode) {
        this.gridQueue = null;
        this.cameraMode = mode === '3d' || mode === 'chase' ? mode : 'top';
        this.cameraNotice = '';
        if (this.cameraMode === 'top') {
            this.asphalt ??= this.ctx.createPattern(makeRoad(this.roadWidth), 'repeat');
            this.streetRun = null;
            return;
        }
        this.chaseView ??= new StreetRun(this);
        this.streetRun = this.chaseView;
        if (mode !== '3d') return;
        if (this.threeView) {
            this.streetRun = this.threeView;
            return;
        }
        // Keep both Canvas modes independent of WebGL and the optional download.
        this.cameraNotice = 'LOADING 3D…';
        this.loading3d ??= Promise.all([
            import('./street-3d.js?v=44'),
            this.chaseView.sky.decode().catch(() => {}) // The procedural sky can stand alone.
        ]);
        this.loading3d.then(([{ Street3D }]) => {
            if (this.cameraMode !== '3d' || this.threeView) return;
            this.threeView = new Street3D(this, error => this.fallbackToChase(error));
            this.cameraNotice = '';
            this.attachChaseView(this.threeView);
        }).catch(error => this.fallbackToChase(error));
    }

    // A late module load or context loss can also happen during the crash
    // animation. Bind to the live cars and traffic without re-rolling the grid.
    attachChaseView(view) {
        this.streetRun = view;
        if (this.level !== 1) return;
        const onTrack = this.gameState === 'RACING' || this.gameState === 'FINISHED';
        if (this.gridQueue || onTrack) view.buildScenery();
        if (onTrack) view.reset();
    }

    fallbackToChase(error) {
        console.warn('3D chase unavailable', error);
        this.threeView?.dispose();
        this.threeView = null;
        if (this.cameraMode !== '3d') return;
        this.cameraMode = 'chase';
        this.cameraNotice = '3D UNAVAILABLE';
        this.attachChaseView(this.chaseView);
    }

    toggleCamera() {
        // A failed attempt at 3D must not trap the selector in chase mode.
        const next = { top: 'chase', chase: this.cameraNotice ? 'top' : '3d', '3d': 'top' };
        this.setCamera(next[this.cameraMode]);
    }

    onCarExploded(car, reason = "OVERHEAT") {
        if (this.raceFinished) return;

        const isPlayer = (car === this.car1);
        const cameraY = this.car1.y - (this.canvas.height * 0.72) - this.cameraLeadOffset;

        if (isPlayer) {
            const screenX = this.level === 2 ? this.timeRun.playerX() :
                this.streetRun?.position(car).x ?? this.car1.x + this.car1.width / 2;
            const screenY = this.level === 2 || this.streetRun ? 552 : (this.car1.y + this.car1.height / 2) - cameraY;
            this.triggerDriverSplat(screenX, screenY, this.playerDriver, reason);

            // Rematch is available immediately. Finish the crash animation before the podium.
            this.raceFinished = true;
            this.gameState = 'FINISHED';
            this.statusBannerTimer = 0;
            this.ui.centerMsg.textContent = "";
            this.opponentBounce = null;
        } else {
            // Rival crashed or overheated: do NOT end the race early!
            // Trigger a FAST, off-center, non-distracting rival camera bounce ("BOING!") while you keep driving!
            const pos = this.streetRun?.position(car);
            const screenX = clamp(pos?.x ?? car.x + car.width / 2, 180, this.canvas.width - 180);
            const screenY = clamp(pos?.y ?? car.y + car.height / 2 - cameraY, 80, this.canvas.height - 60);
            this.triggerOpponentBounce(screenX, screenY, this.aiDriver);

            if (this.streetRun) return; // The chase HUD already marks the rival out.
            const rivalName = this.aiDriver ? this.aiDriver.firstName : "RIVAL";
            this.ui.centerMsg.style.fontSize = "2.1em";
            this.ui.centerMsg.textContent = reason === "CRASH"
                ? `💥 ${rivalName} WRECKED IN TRAFFIC!\nREACH THE FINISH TO WIN! 🏁`
                : `💥 ${rivalName} BLEW HIS ENGINE!\nREACH THE FINISH TO WIN! 🏁`;
            this.statusBannerTimer = 2.4;
        }
    }

    triggerOpponentBounce(startX, startY, driver) {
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
            driver: driver || RIVAL.driver,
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

        const activeDriver = driver || this.playerDriver || PLAYER.driver;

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

        if (ds.impactY + ds.slideDist > this.canvas.height - 40 || ds.t >= 3.4) {
            this.driverSplat = null;
            this.endRace(this.level === 1 && !this.car2.hasExploded ? this.aiDriver : null);
        }
    }

    checkFinish() {
        if (this.raceFinished) return;

        const crossed = car => car.y < this.finishLineY && !car.hasExploded;
        if (!crossed(this.car1) && !crossed(this.car2)) return;
        // If both noses cross in one tick, compare when each reached the stripe.
        const crossingTime = car => (car.prevY - this.finishLineY) / (car.prevY - car.y);
        const playerWon = crossed(this.car1) && (!crossed(this.car2) ||
            crossingTime(this.car1) <= crossingTime(this.car2));
        const winner = playerWon ? this.car1 : this.car2;
        winner.hasFinished = true;
        this.endRace(playerWon ? this.playerDriver : this.aiDriver);
    }

    endRace(driver) {
        this.raceFinished = true;
        this.gameState = 'FINISHED';
        this.statusBannerTimer = 0;
        this.opponentBounce = null;
        this.winner = driver;
        this.victoryTime = 0;
        if (this.level === 2 && driver) document.body.classList.add('blackout');
        if (driver || this.level === 2) {
            this.ui.centerMsg.textContent = '';
            document.getElementById('ui-layer').style.display = 'none';
        } else {
            this.ui.centerMsg.style.fontSize = '2.8em';
            this.ui.centerMsg.textContent = 'BOTH WRECKED!\n\nENTER: REMATCH  |  M: GARAGE';
        }
    }

    updateTrafficAndCollisions(dt) {
        this.worldParticles.update(dt);

        // 0. Always animate elevated SR-826 Palmetto Expressway overhead traffic
        for (const oc of this.overpassCars) {
            oc.x += oc.dir * oc.speed * dt;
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
            tc.isBraking = blockedByRedLight;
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

        resolveRacerContact(this.car1, this.car2);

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
        if (this.gameState === 'MENU') return;

        if (this.gameState === 'PROLOGUE') {
            this.prologueTime += dt;
            if (Input.isPressed('m')) this.returnToMenu();
            return;
        }
        if (this.gameState === 'CUTSCENE') {
            if (advanceCutscene(this.cutscene, dt)) this.finishCutscene();
            return;
        }
        if (this.gameState === 'FINISHED' || this.raceFinished) {
            if (Input.isPressed('m') || Input.isPressed('escape')) {
                this.returnToMenu();
                return;
            }
            // Freeze the race for either winner. Only the crash effects or dance advance.
            if (this.driverSplat) {
                this.car1.particles.update(dt);
                this.car2?.particles.update(dt);
                this.worldParticles.update(dt);
                this.updateDriverSplat(dt);
            } else if (this.winner) {
                this.victoryTime += dt;
                if (this.level === 2 && this.victoryTime >= BLACKOUT_SECONDS) {
                    if (!this.l2OutroShown) {
                        this.l2OutroShown = true;
                        document.body.classList.remove('blackout');
                        this.startCutscene('2_end');
                        return;
                    }
                    document.body.classList.remove('blackout');
                }
            }
            return;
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
            this.countdownTime -= this.level === 2 ? 2.5 * dt : dt;
            if (this.countdownTime <= 0) {
                this.raceStarted = true;
                this.ui.centerMsg.textContent = "";
            } else {
                const count = Math.ceil(this.countdownTime);
                if (this.ui.centerMsg.textContent !== String(count)) this.ui.centerMsg.textContent = count;
            }
        }

        // Entities
        const wasBoosting = this.car1.isBoosting;
        const previousPuff = this.car1.flight?.puffAt;
        this.car1.update(dt);
        if (this.level === 2) {
            if (previousPuff !== this.car1.flight.puffAt) sputter();
            if (!wasBoosting && this.car1.flight.locked) rocketDrop();
            if (this.car2) {
                this.car2.update(dt);
                if (!this.car1.flight.locked) resolveRacerContact(this.car1, this.car2);
            }
            if (this.raceStarted) updateTimeRun(this);
            return;
        }
        this.boostAge += dt;
        if (!wasBoosting && this.car1.isBoosting && this.boostAge > .8) this.boostAge = 0;
        this.car2.update(dt);
        this.updateTrafficAndCollisions(dt);
        if (this.aiController && !this.raceFinished) this.aiController.update(dt);

        if (this.opponentBounce && this.opponentBounce.active) {
            this.updateOpponentBounce(dt);
        }

        // Update High-Speed Blur & NOS Afterimage Trail
        if (this.streetRun) {
            this.streetRun.update(dt);
        } else {
            const p1Speed = this.car1.getSpeed();
            const boosting = this.car1.isBoosting && !this.car1.blocked;
            const targetBlur = this.reducedMotion.matches ? 0 : boosting
                ? clamp((p1Speed - 280) / 520, 0.45, 1.0)
                : clamp((p1Speed - 75) / 1020, 0, 0.34);
            this.speedBlurAmount += (targetBlur - this.speedBlurAmount) * Math.min(1, dt * 8.0);

            const targetCamLead = boosting ? 75.0 : clamp((p1Speed - 250) * 0.12, 0, 35);
            this.cameraLeadOffset += (targetCamLead - this.cameraLeadOffset) * Math.min(1, dt * 5.0);

            if (boosting && !this.car1.hasExploded) {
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
    }

    updateUI(car, uiElements) {
        // Convert pixel speed to exciting street MPH readout
        const mph = Math.floor(car.getSpeed() * 0.24);
        if (uiElements.mph !== mph) {
            uiElements.speed.textContent = mph;
            uiElements.mph = mph;
        }
        const temp = Math.floor(car.temperature);
        if (uiElements.tempPercent !== temp) {
            uiElements.temp.style.transform = `translateX(${temp}%)`;
            uiElements.tempPercent = temp;
        }
        const hot = car.temperature > car.dangerTemperature;
        if (uiElements.hot !== hot) {
            uiElements.temp.parentElement.classList.toggle('hot', hot);
            uiElements.hot = hot;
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

    createStripMallObject(side, yTop, height, roadX, roadWidth, bays) {
        // Scaled 1:1 with real 80x42 ground-level cars:
        // 20px colonnade walkway + 94px parking stalls + 96px drive aisle = 210px lot
        const parkW = 210;
        const bldgW = 195;
        const parkX = side === 'left' ? (roadX - 35 - parkW) : (roadX + roadWidth + 35);
        const bldgX = side === 'left' ? (parkX - bldgW) : (parkX + parkW);

        const patio = ['cafe', 'juice'].includes(bays[0].style);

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
            if ((!patio || stallIndex >= 2) && Math.random() < 0.78) {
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
            patio,
            bays,
            parkedCars,
            driveways: [
                { y: yTop + 12, h: 46 },
                { y: yTop + height - 58, h: 46 }
            ]
        };
    }

    prepareGrid() {
        // Warm the starting grid a section at a time on the title screen.
        if (!this.gridQueue) {
            this.generateEnvironment();
            if (this.streetRun) {
                this.gridQueue = [];
                return;
            }
            const first = Math.floor((this.startY - this.canvas.height * 0.72) / TILE_HEIGHT);
            this.gridQueue = [first, first + 1, first - 1];
        }
        if (this.streetRun) return;
        if (this.gridQueue.length) this.roadTile(this.gridQueue.shift());
        else if (!this.deckLayer) this.prepareOverpass();
    }

    generateEnvironment() {
        for (const tile of this.roadTiles) {
            if (tile) tile.index = null;
        }
        this.envObjects = [];
        this.groundDetails = [];
        this.sideStreets = [];
        this.trafficCars = [];
        this.overpassCars = [];
        this.worldParticles = new ParticleSystem();

        const roadX = this.roadX;
        const roadWidth = this.roadWidth;

        if (this.level === 2) {
            this.timeCourse = createCourse();
            this.palms = [];
            this.streetlights = [];
            return;
        }

        // 1. Generate organic ground patches
        const trackLength = this.startY - (this.finishLineY - 1000);
        const detailCount = this.streetRun ? 0 : Math.floor(trackLength / 35);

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

        const billboardSlogans = [
            'PERO LIKE…', '¿Y EL CAFÉ?', 'DALE, MENG!', 'POWERED BY COLADA',
            '305 TILL I DIE', 'NO HAY BREAK', '¡ASERE, FRENA!'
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
            if (this.streetRun) continue;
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

        // Only the original overhead camera uses the painted map tiles.
        if (this.streetRun) {
            this.streetRun.buildScenery();
            return;
        }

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
            let mallIndex = 0;
            let lastCrossing = null;

            while (cursorY > this.finishLineY - 600) {
                // Reserve the first shopping plaza after each crossing for its landmark.
                const crossing = this.sideStreets.findLast(cs => cs.y > cursorY);
                const newDistrict = crossing && crossing !== lastCrossing;
                const roll = newDistrict || blockCounter % 3 !== 2 ? 0.1 : Math.random();

                if (roll < 0.65) {
                    let mallH = Math.floor(randRange(370, 445));
                    // Trim the last block to fill out the approach to an intersection.
                    for (const cs of this.sideStreets) {
                        const space = Math.floor(cursorY - cs.y - cs.h - 46);
                        if (space >= 300) mallH = Math.min(mallH, space);
                    }
                    const yTop = cursorY - mallH;

                    if (isZoneClear(yTop, cursorY)) {
                        const shops = shopsForBlock(side, mallIndex++, newDistrict ? crossing.name : null);
                        lastCrossing = crossing;
                        const mallObj = this.createStripMallObject(side, yTop, mallH, roadX, roadWidth, shops);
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
                    const lotW = 192;
                    const lotH = 95;
                    const yTop = cursorY - lotH;
                    if (isZoneClear(yTop, cursorY)) {
                        const x = side === 'left' ? roadX - lotW - 45 : roadX + roadWidth + 45;
                        this.envObjects.push({
                            x, y: yTop, w: lotW, h: lotH, type: 'food_truck', side,
                            menuIndex: Math.floor(blockCounter / 3) + (side === 'left' ? 0 : 1)
                        });
                        const palmX = side === 'left' ? x - 80 : x + lotW + 10;
                        this.envObjects.push(this.generatePalmData(palmX, yTop, side, 'coconut'));
                        cursorY = yTop - randRange(50, 80);
                        blockCounter++;
                        continue;
                    }
                } else {
                    const billH = 64;
                    const billW = 172;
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
                                ? randRange(40, x - 88)
                                : randRange(x + billW + 28, this.canvas.width - 80);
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
            food_truck: 2,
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
        this.palms = this.envObjects.filter(obj => obj.type === 'tree_palm');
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

    }

    drawTrafficSignalsAndCrossCars(ctx, cs) {
        const roadX = this.roadX;
        const roadWidth = this.roadWidth;

        streetSigns(ctx, roadX, roadWidth, cs);

        // 1. Draw Active Cross-Traffic Cars driving across the intersection (Full 80x42 size!)
        if (cs.crossCars) {
            for (const cc of cs.crossCars) {
                if (cc.exploded || cc.x < -170 || cc.x > this.canvas.width + 170) continue;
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
        // Only the swaying palms need a separate layer from the street.
        if (!obj.layer) {
            const layer = document.createElement('canvas');
            layer.width = 136;
            layer.height = Math.ceil(obj.h) + 72;
            const paint = layer.getContext('2d');
            paint.translate(68 - (obj.x + obj.w / 2), layer.height - 24 - (obj.y + obj.h));
            this.paintPalmTree(paint, obj);
            obj.layer = layer;
        }
        const x = obj.x + obj.w / 2;
        const y = obj.y + obj.h;
        const sway = Math.sin(performance.now() * 0.0016 + obj.rotationOffset) * 0.028;
        ctx.save();
        ctx.transform(1, 0, sway, 1, x, y);
        ctx.drawImage(obj.layer, -68, 24 - obj.layer.height);
        ctx.restore();
    }

    paintPalmTree(ctx, obj) {
        const baseX = obj.x + obj.w / 2;
        const baseY = obj.y + obj.h;
        const cpX = baseX + obj.curveDirection * 14;
        const cpY = baseY - obj.h * 0.52;
        const crownX = baseX + obj.curveDirection * 6;
        const crownY = obj.y + 18;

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

                const angle = frond.baseAngle;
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

    paintStripMall(ctx, obj) {
        const roadX = this.roadX;
        const roadWidth = this.roadWidth;
        const isLeft = obj.side === 'left';
        const { parkX, parkW, bldgX, bldgW, parkedCars, driveways } = obj;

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

        paintShops(ctx, obj);
    }

    drawBillboard(ctx, obj) {
        ctx.fillStyle = "#57606f";
        ctx.fillRect(obj.x + obj.w * 0.2 - 3, obj.y + obj.h, 6, 22);
        ctx.fillRect(obj.x + obj.w * 0.8 - 3, obj.y + obj.h, 6, 22);

        ctx.fillStyle = "#1e272e";
        ctx.fillRect(obj.x, obj.y, obj.w, obj.h);

        ctx.fillStyle = "#0a0a0c";
        ctx.fillRect(obj.x + 4, obj.y + 4, obj.w - 8, obj.h - 8);

        const cx = obj.x + obj.w / 2;
        const cy = obj.y + obj.h / 2;
        const tint = obj.side === 'left' ? '#ff3565' : '#47daee';
        glow(ctx, cx, cy, 168, 84, tint, 0.28);
        ctx.fillStyle = tint;
        ctx.fillRect(obj.x + 6, obj.y + 6, obj.w - 12, 2);
        ctx.font = "italic 24px Impact, sans-serif";
        ctx.textAlign = "center";
        ctx.fillStyle = '#fff6dd';
        ctx.fillText(obj.slogan, cx, cy + 4, obj.w - 20);
        ctx.fillStyle = tint;
        ctx.font = "bold 10px Arial";
        ctx.fillText('H I A L E A H    •    F L', cx, cy + 19);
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

    drawUnderpass(ctx, y) {
        const h = this.overpassHeight;
        const shade = ctx.createLinearGradient(0, y - 30, 0, y + h + 40);
        shade.addColorStop(0, '#01041300');
        shade.addColorStop(0.14, '#01041399');
        shade.addColorStop(0.85, '#01041399');
        shade.addColorStop(1, '#01041300');
        ctx.fillStyle = shade;
        ctx.fillRect(0, y - 30, this.canvas.width, h + 70);
        for (const edge of [this.roadX - 10, this.roadX + this.roadWidth + 10]) {
            ctx.fillStyle = '#1d2636';
            ctx.fillRect(edge - 10, y, 20, h);
            ctx.fillStyle = '#6e7790';
            ctx.fillRect(edge - 6, y, 12, h);
            for (let i = 0; i < 5; i++) {
                const cy = y + 21 + i * (h - 42) / 4;
                ctx.fillStyle = '#191e28';
                ctx.fillRect(edge - 8, cy - 16, 16, 32);
                glow(ctx, edge, cy, 124, 66, '#ff973a', 0.3);
                glow(ctx, edge, cy, 24, 38, '#ffad45', 0.95);
                ctx.fillStyle = '#fff2b9';
                ctx.fillRect(edge - 3, cy - 11, 6, 22);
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

    prepareOverpass() {
        // The deck moves with parallax. Cache its structure separately from
        // the ground and keep a narrow sign layer above moving highway cars.
        const w = this.canvas.width;
        const overpassHeight = this.overpassHeight;
        const left = this.roadX - 20;
        const right = this.roadX + this.roadWidth + 20;
        const y = 130;
        this.deckLayer = document.createElement('canvas');
        this.deckLayer.width = w;
        this.deckLayer.height = overpassHeight + 260;
        const ctx = this.deckLayer.getContext('2d');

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

        // The four playable lanes must remain visible at their true positions.
        ctx.clearRect(left, 0, right - left, this.deckLayer.height);
        // Faint continuous edges connect the two halves of the elevated expressway.
        ctx.save();
        const girder = ctx.createLinearGradient(left, 0, right, 0);
        girder.addColorStop(0, '#bbd1df99');
        girder.addColorStop(0.16, '#bbd1df19');
        girder.addColorStop(0.84, '#bbd1df19');
        girder.addColorStop(1, '#bbd1df99');
        ctx.fillStyle = girder;
        for (const beamY of [y, y + overpassHeight - 18]) {
            ctx.fillRect(left, beamY, right - left, 18);
            ctx.fillRect(left, beamY + 3, right - left, 2);
        }
        ctx.restore();
        this.signLayer = document.createElement('canvas');
        this.signLayer.width = 56;
        this.signLayer.height = overpassHeight + 4;
        this.paintOverpassSign(this.signLayer.getContext('2d'));
    }

    paintOverpassSign(ctx) {
        const overpassHeight = this.overpassHeight;
        const y = 2;
        const gantryX = this.signLayer.width / 2;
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
    }

    prepareHighwayVehicle(car) {
        // These background vehicles only translate. Bake each one with its
        // headlights so crossing the bridge costs a single image per vehicle.
        const layer = document.createElement('canvas');
        const rear = car.isSemi ? 96 : 80;
        const front = 216;
        layer.width = front + rear;
        layer.height = 168;
        const cx = car.dir === 1 ? rear : front;
        const cy = layer.height / 2;
        const ctx = layer.getContext('2d');
        if (car.isSemi) {
            this.drawOverpassTruck(ctx, cx, cy, car.dir, car.color);
        } else {
            Car.drawCivilianCar(ctx, {
                x: cx - 28, y: cy - 53, width: 56, height: 106,
                color: car.color, bodyType: car.bodyType, wheelPhase: car.wheelPhase,
                angle: car.dir * Math.PI / 2, lightsOn: true,
                shadowOffsetX: 2, shadowOffsetY: 5
            });
        }
        car.layer = layer;
        car.centerX = cx;
    }

    drawOverpassDeck(ctx, y, viewTop, viewBottom) {
        if (!this.deckLayer) this.prepareOverpass();
        ctx.drawImage(this.deckLayer, 0, y - 130);
        const left = this.roadX - 20;
        const right = this.roadX + this.roadWidth + 20;
        for (const car of this.overpassCars) {
            const cy = y + car.yOffset;
            if (cy + 84 < viewTop || cy - 84 > viewBottom) continue;
            if (!car.layer) this.prepareHighwayVehicle(car);
            const { layer, centerX } = car;
            const x = car.x - centerX;
            // A vehicle is narrower than the cutaway. Crop its image at the
            // nearer edge so even the headlight beam stays off the race lanes.
            const start = x < left ? x : Math.max(x, right);
            const end = x < left ? Math.min(x + layer.width, left) : x + layer.width;
            const width = end - start;
            if (width <= 0 || start >= this.canvas.width || end <= 0) continue;
            ctx.drawImage(layer, start - x, 0, width, layer.height,
                start, cy - layer.height / 2, width, layer.height);
        }
        ctx.drawImage(this.signLayer, right + 80 - this.signLayer.width / 2, y - 2);
    }

    drawSpeedBlurOverlay(ctx) {
        if (this.speedBlurAmount <= 0.04) return;

        const w = this.canvas.width;
        const h = this.canvas.height;
        const intensity = this.speedBlurAmount;
        const isBoosting = this.car1 && this.car1.isBoosting;
        const distance = this.startY - this.car1.y;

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
            const seed = i * 97.3 + distance * 1.4;
            const side = i % 2 === 0 ? -1 : 1;
            const distFromCenter = 186 + ((i * 53) % 440);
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

        // PS2 beveled HUD callout pill ("NOT COOL BRO!" / "AY MENG!!" / "RIGGED BRO!!")
        if (st < 0.62) {
            const alpha = st < 0.38 ? 1 : (1 - (st - 0.38) / 0.24);
            const pop = Math.min(1.04, 0.55 + st * 4.8);
            const label = driver.bounceWord || "BRUH!!";
            ctx.save();
            ctx.translate(ob.impactX - 95, ob.impactY - 72);
            ctx.rotate(-0.08);
            ctx.scale(pop, pop);
            ctx.globalAlpha = clamp(alpha, 0, 1);

            ctx.beginPath();
            ctx.moveTo(-88, -22); ctx.lineTo(96, -22); ctx.lineTo(88, 22); ctx.lineTo(-96, 22);
            ctx.closePath();
            const bg = ctx.createLinearGradient(-96, -22, 96, 22);
            bg.addColorStop(0, 'rgba(5, 10, 24, 0.92)');
            bg.addColorStop(1, 'rgba(18, 26, 52, 0.92)');
            ctx.fillStyle = bg;
            ctx.fill();
            ctx.strokeStyle = '#ff3b5c';
            ctx.lineWidth = 2.4;
            ctx.stroke();

            ctx.font = 'italic 900 20px Impact, "Arial Black", sans-serif';
            ctx.textAlign = "center";
            ctx.fillStyle = "#fde047";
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
        const driver = ds.driver || this.playerDriver || PLAYER.driver;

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

        // 4. Impact Flash & PS2 Beveled HUD Callout ("MY HAIR!!" / "MY CHAIN!!" / "BRUUUH!!")
        if (st < 0.16) {
            ctx.fillStyle = `rgba(255, 255, 255, ${((1 - st / 0.16) * 0.45).toFixed(2)})`;
            ctx.fillRect(0, 0, w, h);
        }
        if (st < 0.78) {
            const burstAlpha = st < 0.45 ? 1 : (1 - (st - 0.45) / 0.33);
            const popScale = Math.min(1.06, 0.55 + st * 4.2);
            const callout = driver.splatWord || "SPLAT!";
            ctx.save();
            ctx.translate(ds.impactX + 185, ds.impactY - 120);
            ctx.rotate(-0.07);
            ctx.scale(popScale, popScale);
            ctx.globalAlpha = clamp(burstAlpha, 0, 1);

            ctx.beginPath();
            ctx.moveTo(-100, -28); ctx.lineTo(108, -28); ctx.lineTo(98, 28); ctx.lineTo(-110, 28);
            ctx.closePath();
            const bg = ctx.createLinearGradient(-110, -28, 108, 28);
            bg.addColorStop(0, 'rgba(6, 10, 26, 0.92)');
            bg.addColorStop(0.5, 'rgba(18, 26, 54, 0.94)');
            bg.addColorStop(1, 'rgba(6, 10, 26, 0.92)');
            ctx.fillStyle = bg;
            ctx.fill();
            ctx.strokeStyle = driver.suitColor || '#53e6ff';
            ctx.lineWidth = 2.6;
            ctx.stroke();

            ctx.fillStyle = 'rgba(255, 255, 255, 0.10)';
            ctx.fillRect(-98, -26, 200, 10);

            ctx.font = 'italic 900 28px Impact, "Arial Black", sans-serif';
            ctx.textAlign = "center";
            ctx.lineWidth = 5;
            ctx.strokeStyle = "#030712";
            ctx.strokeText(callout, 0, 10);
            ctx.fillStyle = "#fde047";
            ctx.fillText(callout, 0, 10);
            ctx.restore();
        }

        // Allow an immediate rematch during the crash reaction.
        if (ds.t > 0.7) {
            ctx.save();
            ctx.font = "bold 18px monospace";
            ctx.textAlign = "center";
            ctx.fillStyle = "rgba(0, 0, 0, 0.68)";
            ctx.beginPath();
            ctx.roundRect(w / 2 - 225, h - 54, 450, 34, 8);
            ctx.fill();
            ctx.fillStyle = "#ffffff";
            ctx.fillText("ENTER: RESTART  |  M: GARAGE", w / 2, h - 31);
            ctx.restore();
        }

        ctx.restore();
    }

    draw() {
        const onTrack = !this.winner && (this.gameState === 'RACING' || this.gameState === 'FINISHED');
        if (!onTrack || this.level !== 1 || this.streetRun !== this.threeView) this.threeView?.hide();
        if (!onTrack || this.level !== 2 || !this.useTime3D) this.time3D?.hide();
        if (this.gameState === 'PROLOGUE') {
            drawPrologue(this.ctx, this.prologueTime, this.useTime3D, this.timeViewNotice);
            return;
        }
        if (this.gameState === 'CUTSCENE') {
            drawCutscene(this.ctx, this.cutscene, this.reducedMotion.matches);
            if (this.level === 1) this.prepareGrid();
            return;
        }
        if (this.gameState === 'MENU') {
            drawMenu(this.ctx, this.cameraMode, this.cameraNotice);
            loadCutsceneArt(1);
            this.prepareGrid();
            return;
        }

        // Beyond the Big Bang: concerned zero-G float in pure nothingness.
        if (this.level === 2 && this.winner) {
            this.ctx.fillStyle = '#000';
            this.ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);
            const time = this.victoryTime - BLACKOUT_SECONDS;
            if (time >= 0) {
                drawVictory(this.ctx, this.winner, null, time, true, null, 2, this.reducedMotion.matches);
            }
            return;
        }

        // Level 1 Victory: full-screen PS2 CGI W 49th St wachineo victory party!
        if (this.winner) {
            const playerWon = this.winner === this.playerDriver;
            const other = playerWon ? this.aiDriver : this.playerDriver;
            drawVictory(
                this.ctx, this.winner, other, this.victoryTime,
                playerWon, this.car1.explosionReason, this.level, this.reducedMotion.matches
            );
            return;
        }

        // Catch-up ticks share one HUD update and one canvas render.
        if (this.level === 1 && !this.winner && !this.streetRun) {
            this.updateUI(this.car1, this.ui.p1);
            this.updateUI(this.car2, this.ui.p2);
        }
        this.drawRace();
    }

    roadTile(index) {
        // Recycle the canvases as the camera moves toward negative world Y.
        const count = this.roadTiles.length;
        const slot = ((index % count) + count) % count;
        let tile = this.roadTiles[slot];
        if (!tile) {
            const canvas = document.createElement('canvas');
            canvas.width = this.canvas.width + TILE_MARGIN * 2;
            canvas.height = TILE_HEIGHT + 2; // Overlap to cover fractional scroll positions.
            tile = this.roadTiles[slot] = { canvas, ctx: canvas.getContext('2d', { alpha: false }) };
        }
        if (tile.index !== index) {
            const top = index * TILE_HEIGHT;
            const { ctx, canvas } = tile;
            ctx.save();
            ctx.fillStyle = '#0a2025';
            ctx.fillRect(0, 0, canvas.width, canvas.height);
            ctx.translate(TILE_MARGIN, -top);
            this.paintStreet(ctx, top, top + canvas.height);
            ctx.restore();
            tile.index = index;
        }
        return tile.canvas;
    }

    paintStreet(ctx, viewTop, viewBottom) {
        const roadX = this.roadX;
        const roadWidth = this.roadWidth;
        // Draw ground details
        for (const gd of this.groundDetails) {
            if (gd.y > viewTop - 100 && gd.y < viewBottom + 100) {
                ctx.fillStyle = gd.color;
                if (gd.type === 'grass_patch') {
                    ctx.beginPath();
                    ctx.arc(gd.x, gd.y, gd.size, 0, Math.PI * 2);
                    ctx.arc(gd.x + gd.size * 0.6, gd.y - gd.size * 0.4, gd.size * 0.8, 0, Math.PI * 2);
                    ctx.arc(gd.x - gd.size * 0.5, gd.y - gd.size * 0.3, gd.size * 0.7, 0, Math.PI * 2);
                    ctx.fill();
                } else {
                    ctx.fillRect(gd.x, gd.y, gd.size * 1.5, gd.size);
                }
            }
        }

        // Draw concrete sidewalks along W 49th St margins (clipped to viewport!)
        const stripTopY = viewTop - 80;
        const stripHeight = viewBottom - viewTop + 160;
        ctx.fillStyle = "#45526d";
        ctx.fillRect(roadX - 35, stripTopY, 25, stripHeight);
        ctx.fillRect(roadX + roadWidth + 10, stripTopY, 25, stripHeight);

        ctx.strokeStyle = "#263249";
        ctx.lineWidth = 1;
        ctx.beginPath();
        const startJointY = Math.floor(stripTopY / 60) * 60;
        const endJointY = viewBottom + 80;
        for (let jy = startJointY; jy < endJointY; jy += 60) {
            ctx.moveTo(roadX - 35, jy);
            ctx.lineTo(roadX - 10, jy);
            ctx.moveTo(roadX + roadWidth + 10, jy);
            ctx.lineTo(roadX + roadWidth + 35, jy);
        }
        ctx.stroke();

        // Draw Main Road (4-lane W 49th Street asphalt, clipped to viewport!)
        ctx.save();
        ctx.translate(roadX, 0);
        ctx.fillStyle = this.asphalt;
        ctx.fillRect(0, stripTopY, roadWidth, stripHeight);
        ctx.restore();

        // Storm drains only along the main road shoulders.
        for (let y = Math.floor(stripTopY / 512) * 512; y < viewBottom + 80; y += 512) {
            const x = roadX + (y % 1024 ? 4 : roadWidth - 17);
            ctx.fillStyle = '#38435a';
            ctx.fillRect(x, y, 13, 34);
            ctx.fillStyle = '#060c19';
            for (let j = 0; j < 8; j++) ctx.fillRect(x + 1, y + j * 4 + 1, 11, 3);
        }

        // Draw alternating red/white curbs along road edges
        const curbWidth = 10;
        const segmentLength = 35;
        const startCurbY = Math.floor(stripTopY / segmentLength) * segmentLength;
        const endCurbY = viewBottom + 80;

        for (let cy = startCurbY; cy < endCurbY; cy += segmentLength) {
            const isRed = Math.abs(Math.floor(cy / segmentLength)) % 2 === 0;
            ctx.fillStyle = isRed ? "#ac273e" : "#8598b8";
            ctx.fillRect(roadX - curbWidth, cy, curbWidth, segmentLength);
            ctx.fillRect(roadX + roadWidth, cy, curbWidth, segmentLength);
        }

        // Draw Intersecting Side Streets (pavement & crosswalks)
        for (const cs of this.sideStreets) {
            if (cs.y + cs.h + 80 > viewTop && cs.y - 80 < viewBottom) {
                this.drawSideStreet(ctx, cs);
            }
        }

        // Draw 4-Lane Markings on W 49th Street (clipped to viewport & phase-locked to world Y)
        const laneW = roadWidth / 4;
        const dashPeriod = 60;
        const dashStartY = Math.floor(stripTopY / dashPeriod) * dashPeriod;
        const dashEndY = viewBottom + 80;

        ctx.strokeStyle = "rgba(255, 255, 255, 0.55)";
        ctx.setLineDash([28, 32]);
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(roadX + laneW, dashStartY);
        ctx.lineTo(roadX + laneW, dashEndY);
        ctx.moveTo(roadX + laneW * 3, dashStartY);
        ctx.lineTo(roadX + laneW * 3, dashEndY);
        ctx.stroke();

        // Center divider & side margins (clipped to viewport)
        ctx.strokeStyle = "#c8973b";
        ctx.setLineDash([]);
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(this.canvas.width / 2 - 2, stripTopY);
        ctx.lineTo(this.canvas.width / 2 - 2, dashEndY);
        ctx.moveTo(this.canvas.width / 2 + 2, stripTopY);
        ctx.lineTo(this.canvas.width / 2 + 2, dashEndY);
        ctx.moveTo(roadX + 2, stripTopY);
        ctx.lineTo(roadX + 2, dashEndY);
        ctx.moveTo(roadX + roadWidth - 2, stripTopY);
        ctx.lineTo(roadX + roadWidth - 2, dashEndY);
        ctx.stroke();

        // Retroreflective road studs between the stripes.
        for (let y = Math.floor(stripTopY / 120) * 120; y < dashEndY; y += 120) {
            ctx.fillStyle = '#ffe79c';
            ctx.fillRect(roadX + roadWidth / 2 - 1, y, 2, 3);
            ctx.fillStyle = '#bcd8fb';
            for (const x of [roadX + 5, roadX + roadWidth - 7]) ctx.fillRect(x, y, 2, 3);
        }

        for (const cs of this.sideStreets) {
            if (cs.y < viewTop - 200 || cs.y > viewBottom + 120) continue;
            for (let i = 0; i < 4; i++) {
                const x = roadX + laneW * (i + 0.5);
                glow(ctx, x, cs.y + 24, 64, 110, '#ff1334', 0.18);
                reflect(ctx, x, cs.y - 24, 58, 130, 'red', 0.62);
            }
        }

        for (const obj of this.envObjects) {
            if (obj.y + obj.h + 120 <= viewTop || obj.y - 120 >= viewBottom) continue;
            if (obj.type === 'strip_mall') this.paintStripMall(ctx, obj);
            else if (obj.type === 'food_truck') paintFoodTruck(ctx, obj);
            else if (obj.type === 'billboard') this.drawBillboard(ctx, obj);
            else if (obj.type === 'utility_pole') this.drawUtilityPole(ctx, obj);
        }
        this.drawPowerLines(ctx, viewTop, viewBottom);
        for (const lamp of this.streetlights) {
            if (lamp.y > viewTop - 280 && lamp.y < viewBottom + 180) lightStreet(ctx, lamp);
        }

        if (this.finishLineY + 40 < viewTop || this.finishLineY - 300 > viewBottom) return;
        // Checkerboard Finish Line Visuals
        ctx.fillStyle = "#FFF";
        const checkCount = 10;
        const checkW = roadWidth / checkCount;
        for (let i = 0; i < checkCount; i++) {
            let color = (i % 2 === 0) ? "#FFF" : "#000";
            ctx.fillStyle = color;
            ctx.fillRect(roadX + (i * checkW), this.finishLineY, checkW, 20);
            ctx.fillStyle = (color === "#FFF") ? "#000" : "#FFF";
            ctx.fillRect(roadX + (i * checkW), this.finishLineY + 20, checkW, 20);
        }

        ctx.fillStyle = "#ddd";
        ctx.fillRect(roadX - 20, this.finishLineY - 300, 20, 320);
        ctx.fillRect(roadX + roadWidth, this.finishLineY - 300, 20, 320);
        ctx.fillStyle = "#cc0000";
        ctx.fillRect(roadX - 20, this.finishLineY - 300, roadWidth + 40, 60);

        ctx.fillStyle = "white";
        ctx.font = "bold 40px 'Segoe UI', sans-serif";
        ctx.textAlign = "center";
        ctx.fillText("FINISH", this.canvas.width / 2, this.finishLineY - 255);
    }

    drawCity(viewTop, viewBottom, bridgeVisible, deckY) {
        const first = Math.floor(viewTop / TILE_HEIGHT);
        for (let i = first; i * TILE_HEIGHT < viewBottom; i++) {
            this.ctx.drawImage(this.roadTile(i), -TILE_MARGIN, i * TILE_HEIGHT);
        }
        // Prepare the next section before it reaches the screen.
        if (viewTop - first * TILE_HEIGHT < 160) this.roadTile(first - 1);

        if (bridgeVisible) this.drawUnderpass(this.ctx, deckY);

        for (const palm of this.palms) {
            if (palm.y + palm.h + 80 > viewTop && palm.y - 80 < viewBottom) {
                this.drawPalmTree(this.ctx, palm);
            } else if (palm.layer) {
                palm.layer = null;
            }
        }

        // Draw Civilian Traffic Cars on W 49th Street (Everyday sedans, SUVs, pickups, minivans)
        for (const tc of this.trafficCars) {
            if (tc.exploded) continue;
            if (tc.y + tc.h + 150 > viewTop && tc.y - 150 < viewBottom) {
                // Taillight spill builds before the car enters the bridge shadow.
                const rear = tc.y + tc.h;
                const distance = Math.max(deckY - rear, tc.y - deckY - this.overpassHeight);
                const spill = tc.isBraking ? 1 : clamp(1 - distance / 100, 0, 1);
                if (spill > 0) {
                    for (const x of [tc.x + 8, tc.x + tc.w - 8]) {
                        glow(this.ctx, x, rear + 2, 26, 44, '#ff103a', spill * 0.86);
                        reflect(this.ctx, x, rear - 14, 37, 97, 'red', spill * 0.84);
                    }
                }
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

        // Draw Cross-Street Traffic Cars & Overhead Red Traffic Light Gantries!
        for (const cs of this.sideStreets) {
            if (cs.y + cs.h + 120 > viewTop && cs.y - 120 < viewBottom) {
                this.drawTrafficSignalsAndCrossCars(this.ctx, cs);
            }
        }
    }

    drawRace() {
        if (this.level === 2) {
            this.timeRun.draw(this.ctx);
            if (this.driverSplat?.active) this.drawDriverSplat(this.useTime3D && this.time3D ? this.time3D.hud : this.ctx);
            return;
        }
        if (this.streetRun) {
            this.streetRun.draw(this.ctx);
            const hud = this.streetRun.hud ?? this.ctx;
            if (this.opponentBounce?.active) this.drawOpponentBounce(hud);
            if (this.driverSplat?.active) this.drawDriverSplat(hud);
            return;
        }

        // Keep the roadway readable on NOS. Reserve sudden jolts for impacts.
        const impact = Math.max(this.driverSplat?.impactShake || 0, this.opponentBounce?.impactTap || 0);
        const vibration = this.raceFinished ? 0 : this.speedBlurAmount;
        const shakeX = impact ? (Math.random() * 2 - 1) * impact : 0;
        const shakeY = impact ? (Math.random() * 2 - 1) * impact :
            Math.sin(this.car1.visualTime * 46) * vibration * 0.9;

        const cameraY = this.car1.y - (this.canvas.height * 0.72) - this.cameraLeadOffset + shakeY;
        const viewTop = cameraY;
        const viewBottom = cameraY + this.canvas.height;

        this.ctx.save();
        this.ctx.translate(shakeX, -cameraY);

        // Keep the lower lighting and upper deck in sync through the parallax shift.
        const offset = this.overpassY + this.overpassHeight / 2 - (viewTop + viewBottom) / 2;
        const deckY = this.overpassY + clamp(offset * 0.08, -26, 26);
        const bridgeVisible = deckY + this.overpassHeight + 130 > viewTop && deckY - 130 < viewBottom;

        this.drawCity(viewTop, viewBottom, bridgeVisible, deckY);

        if (this.boostAge < .35 && !this.reducedMotion.matches && !this.raceFinished) {
            this.ctx.save();
            this.ctx.resetTransform();
            drawSurge(this.ctx, this.car1.x + this.car1.width / 2, this.car1.y - cameraY,
                this.boostAge / .35, '#338fff', .35);
            this.ctx.restore();
        }
        // Draw NOS Motion Afterimage Trail behind Player Car
        if (this.carTrailHistory.length > 0 && !this.car1.hasExploded) {
            for (let t = this.carTrailHistory.length - 1; t >= 0; t--) {
                const ghost = this.carTrailHistory[t];
                this.ctx.save();
                this.ctx.globalAlpha = (1 - t / this.carTrailHistory.length) * 0.25;
                this.car1.drawAfterimage(this.ctx, ghost);
                this.ctx.restore();
            }
        }

        // Draw Race Cars & World Explosion Particles
        this.car1.draw(this.ctx, viewTop, viewBottom);
        // Allow headlight throw ahead and the full exhaust trail behind the rival.
        if (this.car2.y < viewBottom + 260 && this.car2.y > viewTop - 420) {
            this.car2.draw(this.ctx, viewTop, viewBottom);
        }
        this.worldParticles.draw(this.ctx, viewTop, viewBottom);

        // Draw Highway Overpass Deck & Perspective-Enlarged Overhead Cars OVER the racers
        if (bridgeVisible) this.drawOverpassDeck(this.ctx, deckY, viewTop, viewBottom);

        this.ctx.restore();

        this.ctx.fillStyle = this.vignette;
        this.ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);

        if (this.winner) return;

        // Draw High-Speed Motion Blur Streaks & Warp Tunnel Overlay
        if (!this.raceFinished) {
            this.drawSpeedBlurOverlay(this.ctx);
            this.car1.drawHeatWarning(this.ctx, this.car1.y + this.car1.height - cameraY + shakeY);
        }

        const distPixels = this.car1.y - this.finishLineY;
        const distMeters = Math.max(0, Math.floor(distPixels / PIXELS_PER_METER));

        this.ctx.fillStyle = "#050919de";
        this.ctx.fillRect(28, 648, 186, 46);
        this.ctx.fillStyle = "#55e4ff";
        this.ctx.fillRect(28, 648, 4, 46);
        this.ctx.fillStyle = "white";
        this.ctx.font = "italic bold 21px Arial";
        this.ctx.textAlign = "left";
        this.ctx.fillText(`${distMeters} m  TO GO`, 48, this.canvas.height - 41);

        // Crash reactions
        if (this.opponentBounce && this.opponentBounce.active) {
            this.drawOpponentBounce(this.ctx);
        }
        if (this.driverSplat && this.driverSplat.active) {
            this.drawDriverSplat(this.ctx);
        }
    }

    loop(timestamp) {
        // Drag, steering and contacts are tuned for 60 Hz. Bound catch-up after
        // a Chrome stall or background tab so cars never jump through each other.
        const step = PHYSICS_STEP;
        const elapsed = this.lastTime === null ? step : (timestamp - this.lastTime) / 1000;
        this.lastTime = timestamp;
        this.accumulator += Math.min(elapsed, 4 * step);
        // Tolerate sub-millisecond rounding of animation frame timestamps.
        const ticks = Math.floor((this.accumulator + 0.0001) / step);
        if (ticks > 0) {
            this.accumulator -= ticks * step;
            for (let i = 0; i < ticks; i++) this.update(step);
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
    // Some browsers allow the modules to load directly from disk.
    if (location.protocol === 'file:') {
        document.getElementById('local-launch').hidden = true;
        document.getElementById('game-container').hidden = false;
    }
};
