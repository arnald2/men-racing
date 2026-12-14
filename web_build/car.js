// --- car.js ---
import { carLight, glow, headlights, reflect } from './lighting.js?v=10';
import { nextSpeed, nextLateralSpeed } from './motion.js?v=11';
import { randRange, clamp } from './utils.js?v=7';
import { ParticleSystem } from './particles.js?v=10';
import { Input } from './input.js?v=8';

const reducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)');
const HEAT_VISIBLE = 45;
const HEAT_CRITICAL = 75;

// Helper to manipulate hex colors for realistic metallic paint gradients
function adjustColor(hex, amount) {
    let c = hex.replace('#', '');
    if (c.length === 3) {
        c = c[0] + c[0] + c[1] + c[1] + c[2] + c[2];
    }
    const num = parseInt(c, 16);
    let r = Math.min(255, Math.max(0, (num >> 16) + amount));
    let g = Math.min(255, Math.max(0, ((num >> 8) & 0x00FF) + amount));
    let b = Math.min(255, Math.max(0, (num & 0x0000FF) + amount));
    return `rgb(${r}, ${g}, ${b})`;
}

function roundedRectPath(ctx, x, y, w, h, r) {
    const radius = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + radius, y);
    ctx.lineTo(x + w - radius, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + radius);
    ctx.lineTo(x + w, y + h - radius);
    ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
    ctx.lineTo(x + radius, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - radius);
    ctx.lineTo(x, y + radius);
    ctx.quadraticCurveTo(x, y, x + radius, y);
    ctx.closePath();
}

export class Car {
    constructor(game, x, y, isAI = false, color = "#0088ff") {
        this.game = game;
        this.x = this.prevX = x;
        this.y = this.prevY = y;
        this.width = 44;
        this.height = 82;
        this.color = color;
        this.isAI = isAI;

        // Physics (High-Speed Drag & Street Weaving)
        this.velocity = { x: 0, y: 0 };
        this.baseAcceleration = 460.0;
        this.brakeDeceleration = 780.0;
        this.maxSpeed = 520.0;
        this.boostMaxSpeed = 880.0;
        this.steerPower = 1800.0;
        this.maxSteerSpeed = 290.0;

        // Fuel & Boost (Finite tank - does NOT recharge)
        this.rocketBoostPower = 1250.0;
        this.rocketFuel = 100.0;
        this.maxRocketFuel = 100.0;
        this.driveFuelConsumption = 0.45; // Slow drain while driving (Up Arrow / W)
        this.rocketConsumption = 13.5;    // Fast drain while boosting (Shift)
        this.outOfFuelTriggered = false;
        this.wantsBoostEmpty = false;

        // Temperature
        this.temperature = 0.0;
        this.maxTemperature = 100.0;
        this.dangerTemperature = 60.0;
        this.heatBuildupRate = 50.0;
        this.coolingRate = 14.0;

        // State
        this.blocked = false;
        this.hasFinished = false;
        this.hasExploded = false;
        this.isAccelerating = false;
        this.isBraking = false;
        this.isBoosting = false;

        // Wheel, Steering & Wheelie Animation State
        this.wheelPhase = 0.0;
        this.visualTime = 0.0;
        this.steerAngle = 0.0;     // Visual body/wheel turn angle (-1 to 1)
        this.wheelieAmount = 0.0;  // 0.0 (flat) to 1.0 (full NOS front-wheel tilt-up wheelie!)

        // AI Controls
        this.aiAccelerate = false;
        this.aiBrake = false;
        this.aiBoost = false;
        this.aiSteer = 0; // -1 (left) to +1 (right)

        // Visuals
        this.particles = new ParticleSystem();
    }

    update(dt) {
        this.particles.update(dt);
        this.visualTime += dt;

        if (this.hasFinished || this.hasExploded) {
            this.isAccelerating = false;
            this.isBraking = false;
            this.isBoosting = false;
            this.wheelieAmount += (0 - this.wheelieAmount) * Math.min(1, dt * 8);
            this.steerAngle += (0 - this.steerAngle) * Math.min(1, dt * 8);
            return;
        }

        // Pre-race staging / revving on the start line
        if (!this.game.raceStarted) {
            const stagingRev = !this.isAI && (Input.isPressed('arrowup') || Input.isPressed('w'));
            this.isAccelerating = stagingRev;
            this.isBraking = false;
            this.isBoosting = false;
            if (stagingRev) {
                // Rear tires spin in place for burnout effect on the line
                this.wheelPhase += 110 * dt;
                if (Math.random() < 0.4) {
                    this.emitTireSmoke(true);
                }
            }
            return;
        }

        let isAccelerating = false;
        let isBraking = false;
        let wantsBoost = false;
        let steerInput = 0;

        if (this.isAI) {
            isAccelerating = this.aiAccelerate;
            isBraking = this.aiBrake;
            wantsBoost = this.aiBoost;
            steerInput = this.aiSteer;
        } else {
            isAccelerating = Input.isPressed('arrowup') || Input.isPressed('w');
            isBraking = Input.isPressed('arrowdown') || Input.isPressed('s');
            wantsBoost = Input.isPressed('shift');
            if (Input.isPressed('arrowleft') || Input.isPressed('a')) steerInput -= 1;
            if (Input.isPressed('arrowright') || Input.isPressed('d')) steerInput += 1;
        }

        // Finite Fuel Tank & NOS Boost Logic (Fuel does NOT recharge!)
        let isBoosting = false;
        this.wantsBoostEmpty = false;

        if (isAccelerating && this.rocketFuel > 0) {
            this.rocketFuel = Math.max(0, this.rocketFuel - this.driveFuelConsumption * dt);
        }

        if (wantsBoost && !isBraking) {
            if (this.rocketFuel > 0) {
                isBoosting = true;
                this.rocketFuel = Math.max(0, this.rocketFuel - this.rocketConsumption * dt);

                // Heat up engine while firing NOS
                this.temperature += this.heatBuildupRate * dt;
            } else {
                // Trying to boost with an empty tank
                this.wantsBoostEmpty = true;
                this.temperature -= this.coolingRate * dt;
                if (Math.random() < 0.25) {
                    this.emitExhaustSputter();
                }
            }
        } else {
            // Cool down engine when not boosting (fuel does NOT recharge)
            this.temperature -= this.coolingRate * dt;
        }

        // Trigger sputter puff the moment the tank runs dry
        if (this.rocketFuel <= 0 && !this.outOfFuelTriggered) {
            this.outOfFuelTriggered = true;
            this.emitExhaustSputter();
        }

        this.isAccelerating = isAccelerating;
        this.isBraking = isBraking;
        this.isBoosting = isBoosting;

        // Clamp Temp
        this.temperature = Math.max(0, Math.min(this.maxTemperature, this.temperature));

        // Check Explosion from Overheat
        if (this.temperature >= this.maxTemperature) {
            this.explode("OVERHEAT");
            return;
        }

        const speed = nextSpeed(this, this.getSpeed(), dt, isAccelerating, isBraking, isBoosting);
        this.velocity.y = -speed;
        if (isBraking && speed > 120 && Math.random() < 0.45) this.emitTireSmoke(false);
        this.velocity.x = nextLateralSpeed(this, this.velocity.x, speed, steerInput, dt);

        // Record the approach to the other racer before moving.
        this.prevX = this.x;
        this.prevY = this.y;
        this.x += this.velocity.x * dt;
        this.y += this.velocity.y * dt; // Moving UP means decreasing Y

        // Clamp Car X within W 49th Street road boundaries
        const roadLeft = this.game && this.game.roadX ? this.game.roadX : (1280 / 2 - 170);
        const roadRight = roadLeft + (this.game && this.game.roadWidth ? this.game.roadWidth : 340);
        if (this.x < roadLeft + 6) {
            this.x = roadLeft + 6;
            this.velocity.x = 0;
        } else if (this.x + this.width > roadRight - 6) {
            this.x = roadRight - 6 - this.width;
            this.velocity.x = 0;
        }

        // Update Visual Steering Angle & NOS Wheelie Tilt-Up
        const targetSteerAngle = clamp(this.velocity.x / this.maxSteerSpeed, -1, 1);
        this.steerAngle += (targetSteerAngle - this.steerAngle) * Math.min(1, dt * 12);

        const targetWheelie = isBoosting ? 1.0 : ((isAccelerating && speed < 170 && speed > 15) ? 0.28 : 0.0);
        const wheelieRate = isBoosting ? 7.5 : 5.5;
        this.wheelieAmount += (targetWheelie - this.wheelieAmount) * Math.min(1, dt * wheelieRate);

        // Advance spinning wheel phase based on linear speed + launch/boost wheelspin
        const launchSlip = (isAccelerating && speed < 160) ? 65 : 0;
        const boostSlip = isBoosting ? 120 : 0;
        this.wheelPhase += (speed * 0.45 + launchSlip + boostSlip) * dt;

        // Tire launch smoke when accelerating hard from low speed
        if (isAccelerating && speed < 160 && Math.random() < 0.4) {
            this.emitTireSmoke(false);
        }

        // Dual Exhaust Booster Emitter + Wheelie Tail Sparks
        if (isBoosting) {
            const leftNozzleX = this.x + this.width * 0.34;
            const rightNozzleX = this.x + this.width * 0.66;
            const nozzleY = this.y + this.height + 2;

            for (const nx of [leftNozzleX, rightNozzleX]) {
                this.particles.emit(
                    nx,
                    nozzleY,
                    3,
                    {
                        color: Math.random() < 0.4 ? '#60efff' : '#ffaa00',
                        angleMin: Math.PI * 0.42,
                        angleMax: Math.PI * 0.58,
                        speedMin: 150,
                        speedMax: 300,
                        sizeMin: 2.2,
                        sizeMax: 5.0,
                        lifeMin: 0.25,
                        lifeMax: 0.55
                    }
                );
            }

            // Rear bumper titanium sparks when doing a steep NOS wheelie
            if (this.wheelieAmount > 0.55 && Math.random() < 0.65) {
                this.particles.emit(
                    this.x + this.width * 0.5 + randRange(-12, 12),
                    this.y + this.height,
                    2,
                    {
                        color: '#fff200',
                        angleMin: Math.PI * 0.32,
                        angleMax: Math.PI * 0.68,
                        speedMin: 90,
                        speedMax: 220,
                        sizeMin: 1.5,
                        sizeMax: 3.0,
                        lifeMin: 0.15,
                        lifeMax: 0.35
                    }
                );
            }
        }

        // Overheat smoke/sparks from engine bay when dangerously hot
        if (this.temperature > this.dangerTemperature && Math.random() < 0.45) {
            this.particles.emit(
                this.x + this.width * 0.5 + randRange(-8, 8),
                this.y + this.height * 0.22,
                1,
                {
                    color: Math.random() < 0.5 ? '#ff5500' : '#aaaaaa',
                    angleMin: Math.PI * 0.35,
                    angleMax: Math.PI * 0.65,
                    speedMin: 40,
                    speedMax: 90,
                    sizeMin: 2,
                    sizeMax: 4,
                    lifeMin: 0.3,
                    lifeMax: 0.6
                }
            );
        }
    }

    emitTireSmoke(isStaging) {
        const rearWheelY = this.y + this.height * 0.78;
        const leftWheelX = this.x - 2;
        const rightWheelX = this.x + this.width + 2;
        for (const wx of [leftWheelX, rightWheelX]) {
            this.particles.emit(
                wx,
                rearWheelY,
                1,
                {
                    color: isStaging ? '#99a3ad' : '#7f8c8d',
                    angleMin: Math.PI * 0.35,
                    angleMax: Math.PI * 0.65,
                    speedMin: 20,
                    speedMax: 60,
                    sizeMin: 2.5,
                    sizeMax: 5.5,
                    lifeMin: 0.25,
                    lifeMax: 0.5
                }
            );
        }
    }

    emitExhaustSputter() {
        const leftNozzleX = this.x + this.width * 0.34;
        const rightNozzleX = this.x + this.width * 0.66;
        const nozzleY = this.y + this.height + 2;
        for (const nx of [leftNozzleX, rightNozzleX]) {
            this.particles.emit(
                nx,
                nozzleY,
                2,
                {
                    color: '#636e72',
                    angleMin: Math.PI * 0.4,
                    angleMax: Math.PI * 0.6,
                    speedMin: 40,
                    speedMax: 90,
                    sizeMin: 2.5,
                    sizeMax: 5.0,
                    lifeMin: 0.25,
                    lifeMax: 0.45
                }
            );
        }
    }

    drawAfterimage(ctx, pose) {
        // A single unlit silhouette per car, pitched and steered at each recorded pose.
        if (!this.afterimage) {
            const layer = document.createElement('canvas');
            layer.width = this.width + 24;
            layer.height = this.height + 24;
            Car.drawDetailedCar(layer.getContext('2d'), {
                x: 12, y: 12, width: this.width, height: this.height,
                color: this.color, speed: 500, isAccelerating: true, lightsOn: false
            });
            this.afterimage = layer;
        }
        const lift = pose.wheelieAmount;
        ctx.translate(pose.x + this.width / 2, pose.y + this.height / 2);
        ctx.rotate(pose.steerAngle * 0.12);
        ctx.scale(1 + lift * 0.08, 1 - lift * 0.06);
        ctx.drawImage(this.afterimage, -this.afterimage.width / 2, -this.afterimage.height / 2 - lift * 12);
    }

    draw(ctx, viewTop, viewBottom) {
        this.particles.draw(ctx, viewTop, viewBottom);

        if (this.hasExploded) return;

        // Tremor is local to the hot car. Keep steering, contact and the camera stable.
        const heat = clamp((this.temperature - this.dangerTemperature) /
            (this.maxTemperature - this.dangerTemperature), 0, 1);
        const shake = reducedMotion?.matches ? 0 : Math.sqrt(heat) * (this.isBoosting ? 3.6 : 1.8);
        Car.drawDetailedCar(ctx, {
            x: this.x + shake * Math.sin(this.visualTime * 71),
            y: this.y + shake * 0.55 * Math.sin(this.visualTime * 53),
            width: this.width,
            height: this.height,
            color: this.color,
            wheelPhase: this.wheelPhase,
            speed: this.getSpeed(),
            isAccelerating: this.isAccelerating,
            isBraking: this.isBraking,
            isBoosting: this.isBoosting,
            temperature: this.temperature,
            dangerTemperature: this.dangerTemperature,
            visualTime: this.visualTime,
            steerAngle: this.steerAngle,
            wheelieAmount: this.blocked ? 0 : this.wheelieAmount,
            light: carLight(this, this.game.streetlights),
            lightsOn: true
        });

        // Floating indicator when out of NOS fuel
        if (this.rocketFuel <= 0 && this.game.raceStarted && !this.hasFinished) {
            ctx.save();
            ctx.font = "bold 11px monospace";
            ctx.textAlign = "center";
            ctx.fillStyle = this.wantsBoostEmpty ? "#ff4757" : "rgba(255, 165, 2, 0.85)";
            ctx.fillText("NO NOS!", this.x + this.width / 2, this.y - 12);
            ctx.restore();
        }
    }

    drawHeatWarning(ctx, rearY) {
        if (this.hasExploded || this.hasFinished || this.temperature < HEAT_VISIBLE) return;

        const fraction = this.temperature / this.maxTemperature;
        const critical = this.temperature >= HEAT_CRITICAL;
        const hot = this.temperature >= this.dangerTemperature;
        const accent = critical ? '#ff3651' : hot ? '#ff852e' : '#ffcd44';
        const release = critical && this.isBoosting;
        const label = release ? 'RELEASE SHIFT' : `HEAT  ${Math.floor(fraction * 100)}%`;
        // Stay behind the car, clear of the traffic ahead, even at full camera lead.
        const x = Math.round(this.x + this.width / 2);
        const y = Math.min(ctx.canvas.height - 28, Math.round(rearY + 37));
        ctx.save();
        ctx.translate(x, y);
        ctx.beginPath();
        ctx.moveTo(-79, 18);
        ctx.lineTo(-71, -18);
        ctx.lineTo(79, -18);
        ctx.lineTo(71, 18);
        ctx.closePath();
        ctx.fillStyle = release ? '#980e28' : '#080d1b';
        ctx.fill();
        ctx.lineWidth = 2;
        ctx.strokeStyle = accent;
        ctx.stroke();

        // Thermometer and segmented gauge stay legible while the chassis shakes.
        ctx.fillStyle = ctx.strokeStyle = release ? '#fff' : accent;
        ctx.lineWidth = 3;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(-57, -11);
        ctx.lineTo(-57, 0);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(-57, 1, 4, 0, Math.PI * 2);
        ctx.fill();
        ctx.textAlign = 'center';
        ctx.font = 'italic 900 16px Arial, sans-serif';
        ctx.fillStyle = '#fff';
        ctx.fillText(label, 9, 2, 111);
        ctx.transform(1, 0, -0.22, 1, 0, 0);
        for (let i = 0; i < 10; i++) {
            const offset = -64 + i * 13;
            ctx.fillStyle = '#ffffff36';
            ctx.fillRect(offset, 8, 11, 4);
            ctx.fillStyle = release ? '#fff' : accent;
            ctx.fillRect(offset, 8, 11 * clamp(fraction * 10 - i, 0, 1), 4);
        }
        ctx.restore();
    }

    static drawDetailedCar(ctx, opts) {
        const {
            x,
            y,
            width = 44,
            height = 82,
            color = "#0088ff",
            wheelPhase = 0,
            speed = 0,
            isAccelerating = false,
            isBraking = false,
            isBoosting = false,
            temperature = 0,
            dangerTemperature = 60,
            visualTime = 0,
            steerAngle = 0,
            wheelieAmount = 0,
            lightsOn = true,
            light = null,
            isTraffic = false
        } = opts;

        // Canonical local dimensions (44 x 82)
        const W = 44;
        const H = 82;
        const scaleX = width / W;
        const scaleY = height / H;

        const isBrakingOrIdle = isBraking || (!isAccelerating && !isBoosting && !isTraffic);
        const heatRatio = Math.max(0, Math.min(1, (temperature - 35) / 65));
        const dangerRatio = temperature > dangerTemperature
            ? Math.max(0, Math.min(1, (temperature - dangerTemperature) / (100 - dangerTemperature)))
            : 0;

        // Wheelie pitch lift calculation (front nose lifts up & scales slightly toward camera)
        const noseLift = wheelieAmount * 14.0;

        ctx.save();
        ctx.translate(x + width / 2, y + height / 2);
        // Apply subtle body yaw rotation when weaving left/right
        if (steerAngle !== 0) {
            ctx.rotate(steerAngle * 0.12);
        }
        ctx.scale(scaleX, scaleY);
        ctx.translate(-W / 2, -H / 2);

        // =========================================================================
        // 1. PROJECTED LIGHT BEAMS (HEADLIGHTS, TAILLIGHTS, BOOST GLOW)
        // =========================================================================
        if (lightsOn) {
            ctx.save();
            ctx.globalCompositeOperation = 'lighter';

            headlights(ctx, W / 2, 5 - noseLift, wheelieAmount, isTraffic);
            const intensity = isBraking ? 1 : (isBrakingOrIdle ? 0.74 : 0.42);
            for (const tx of [10, W - 10]) {
                glow(ctx, tx, H + 7, 26, 51, '#ff082e', intensity * 0.6);
                reflect(ctx, tx, H - 10, 32, 96, 'red', intensity);
            }

            // --- Boost Afterburner Ground Illumination ---
            if (isBoosting) {
                const boostGlow = ctx.createRadialGradient(W / 2, H + 12, 4, W / 2, H + 24, 62);
                boostGlow.addColorStop(0, 'rgba(120, 225, 255, 0.75)');
                boostGlow.addColorStop(0.35, 'rgba(255, 145, 30, 0.52)');
                boostGlow.addColorStop(1, 'rgba(255, 50, 0, 0)');
                ctx.fillStyle = boostGlow;
                ctx.beginPath();
                ctx.arc(W / 2, H + 18, 62, 0, Math.PI * 2);
                ctx.fill();
            }

            ctx.restore();
        }

        // =========================================================================
        // 2. GROUND SHADOW & EXPOSED FRONT UNDERCARRIAGE DURING WHEELIE
        // =========================================================================
        if (light) {
            ctx.save();
            ctx.globalAlpha *= light.strength * 0.78;
            ctx.fillStyle = '#020611';
            roundedRectPath(ctx, -4 + light.dx * 0.13, 2 + light.dy * 0.13, W + 8, H + 2, 12);
            ctx.fill();
            ctx.restore();
        }
        // Ground shadow stays on the asphalt even when the nose lifts up!
        ctx.fillStyle = "rgba(0, 0, 0, 0.52)";
        roundedRectPath(ctx, -2.5, 4 + wheelieAmount * 4, W + 5, H + 1, 10);
        ctx.fill();

        // When doing a wheelie (wheelieAmount > 0.05), draw the front wheel shadows on the ground
        // and the exposed front undercarriage/axle beneath the lifted nose!
        if (wheelieAmount > 0.05) {
            // Airborne front wheel shadows on the asphalt below
            ctx.fillStyle = `rgba(0, 0, 0, ${0.42 * wheelieAmount})`;
            roundedRectPath(ctx, -5.0, 14 + wheelieAmount * 4, 7.0, 14, 2);
            ctx.fill();
            roundedRectPath(ctx, W - 2.0, 14 + wheelieAmount * 4, 7.0, 14, 2);
            ctx.fill();

            // Apply pitch transform for the lifted car chassis & wheels (pivoting around rear axle y=64)
            ctx.save();
            ctx.translate(W / 2, 64);
            ctx.scale(1 + wheelieAmount * 0.08, 1 - wheelieAmount * 0.06);
            ctx.translate(-W / 2, -64 - noseLift);

            // Exposed Front Undercarriage / Skidplate & Chrome Front Axle visible under lifted nose
            ctx.fillStyle = "#0f1319";
            roundedRectPath(ctx, 5, 2, W - 10, 14 + wheelieAmount * 8, 3);
            ctx.fill();
            // Chrome front tie-rod / axle beam
            ctx.fillStyle = "#94a3b8";
            ctx.fillRect(0, 16, W, 2.8);
            // Gold/copper oil Sump & twin header pipes
            ctx.fillStyle = "#d97706";
            ctx.fillRect(W / 2 - 5, 10, 10, 6);
        } else {
            ctx.save();
        }

        // =========================================================================
        // 3. FOUR SPINNING WHEELS (WITH FRONT STEERING & WHEELIE TILT-UP!)
        // =========================================================================
        const wheels = [
            // Front Left & Front Right (tilt up & inward when wheelieAmount > 0!)
            { wx: -4.2, wy: 12, ww: 6.5, wh: 15, side: 'left', isRear: false },
            { wx: W - 2.3, wy: 12, ww: 6.5, wh: 15, side: 'right', isRear: false },
            // Rear Left & Rear Right (squat wider under NOS load!)
            {
                wx: -5.0 - wheelieAmount * 1.2,
                wy: 53,
                ww: 7.5 + wheelieAmount * 1.2,
                wh: 18,
                side: 'left',
                isRear: true
            },
            {
                wx: W - 2.5,
                wy: 53,
                ww: 7.5 + wheelieAmount * 1.2,
                wh: 18,
                side: 'right',
                isRear: true
            }
        ];

        for (let i = 0; i < wheels.length; i++) {
            const w = wheels[i];

            ctx.save();
            const wheelCenterX = w.wx + w.ww / 2;
            const wheelCenterY = w.wy + w.wh / 2;
            ctx.translate(wheelCenterX, wheelCenterY);

            // Front wheels turn with steering AND tilt sharply upward/inward during a NOS wheelie!
            if (!w.isRear) {
                const steerTurn = steerAngle * 0.26;
                const wheelieTilt = (w.side === 'left' ? -1 : 1) * wheelieAmount * 0.26;
                ctx.rotate(steerTurn + wheelieTilt);
                // Foreshorten front wheel vertically as it tilts up into the air
                ctx.scale(1 + wheelieAmount * 0.14, 1 - wheelieAmount * 0.22);
            }
            ctx.translate(-wheelCenterX, -wheelCenterY);

            // Axle / suspension strut connecting wheel to chassis
            ctx.fillStyle = "#334155";
            ctx.fillRect(w.side === 'left' ? w.wx + 3 : w.wx - 2, w.wy + w.wh * 0.35, 5, w.wh * 0.3);

            // Tire base shape
            roundedRectPath(ctx, w.wx, w.wy, w.ww, w.wh, 2.2);
            ctx.fillStyle = "#121418";
            ctx.fill();
            ctx.clip();

            // Subtle rubber tire crown shading
            const tireGrad = ctx.createLinearGradient(w.wx, w.wy, w.wx, w.wy + w.wh);
            tireGrad.addColorStop(0.0, "#090a0d");
            tireGrad.addColorStop(0.25, "#22262e");
            tireGrad.addColorStop(0.5, "#2c323c");
            tireGrad.addColorStop(0.75, "#22262e");
            tireGrad.addColorStop(1.0, "#090a0d");
            ctx.fillStyle = tireGrad;
            ctx.fillRect(w.wx, w.wy, w.ww, w.wh);

            // Animated revolving tread blocks (scrolls down +Y as car drives forward -Y)
            const treadStep = 4.5;
            const treadOffset = ((wheelPhase % treadStep) + treadStep) % treadStep;

            for (let ty = w.wy - treadStep + treadOffset; ty < w.wy + w.wh + treadStep; ty += treadStep) {
                ctx.fillStyle = "#07080a";
                ctx.fillRect(w.wx, ty, w.ww, 1.6);

                ctx.fillStyle = "#475569";
                ctx.fillRect(w.wx + 0.8, ty + 1.6, w.ww - 1.6, 1.3);
            }

            // Revolving sidewall tire marker
            const orbitAngle = wheelPhase * 0.32 + (w.isRear ? 1.2 : 0.0);
            const markerY = w.wy + w.wh * 0.5 + Math.sin(orbitAngle) * (w.wh * 0.42);
            const markerVisibility = Math.cos(orbitAngle);
            if (markerVisibility > -0.2) {
                ctx.fillStyle = w.isRear ? "rgba(250, 204, 21, 0.85)" : "rgba(248, 250, 252, 0.8)";
                const markerX = w.side === 'left' ? w.wx + 0.6 : w.wx + w.ww - 2.2;
                ctx.fillRect(markerX, markerY - 1.3, 1.6, 2.6);
            }

            // Outer Metallic Alloy Rim Lip & Revolving Spokes
            const rimX = w.side === 'left' ? w.wx : w.wx + w.ww - 1.8;
            ctx.fillStyle = "#64748b";
            ctx.fillRect(rimX, w.wy + 1.5, 1.8, w.wh - 3);

            // Glowing red brake caliper peek behind rim
            ctx.fillStyle = "#ef4444";
            ctx.fillRect(rimX, w.wy + w.wh * 0.3, 1.5, 3.2);

            // Revolving alloy spoke flashes along the rim edge
            const spokeStep = 3.8;
            const spokeOffset = (((wheelPhase * 1.15) % spokeStep) + spokeStep) % spokeStep;
            ctx.fillStyle = "#f8fafc";
            for (let sy = w.wy + 1.5 + spokeOffset - spokeStep; sy < w.wy + w.wh - 1.5; sy += spokeStep) {
                if (sy >= w.wy + 1.5 && sy <= w.wy + w.wh - 2.5) {
                    ctx.fillRect(rimX, sy, 1.8, 1.3);
                }
            }

            // High-speed motion sheen when spinning fast
            if (speed > 220 || isBoosting) {
                ctx.fillStyle = "rgba(255, 255, 255, 0.14)";
                ctx.fillRect(w.wx + 1.5, w.wy + 2, w.ww - 3, w.wh - 4);
            }

            ctx.restore();

            // Crisp tire outline
            ctx.save();
            ctx.translate(wheelCenterX, wheelCenterY);
            if (!w.isRear) {
                ctx.rotate(steerAngle * 0.26 + (w.side === 'left' ? -1 : 1) * wheelieAmount * 0.26);
                ctx.scale(1 + wheelieAmount * 0.14, 1 - wheelieAmount * 0.22);
            }
            ctx.translate(-wheelCenterX, -wheelCenterY);
            ctx.strokeStyle = "#090a0f";
            ctx.lineWidth = 0.8;
            roundedRectPath(ctx, w.wx, w.wy, w.ww, w.wh, 2.2);
            ctx.stroke();
            ctx.restore();
        }

        // =========================================================================
        // 4. FRONT CARBON SPLITTER & REAR DIFFUSER + EXHAUST NOZZLES
        // =========================================================================
        ctx.fillStyle = "#181c22";
        roundedRectPath(ctx, 4, 0, W - 8, 6, 2.5);
        ctx.fill();
        ctx.strokeStyle = adjustColor(color, 50);
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(6, 1);
        ctx.lineTo(W - 6, 1);
        ctx.stroke();

        // Splitter tie rods
        ctx.strokeStyle = "#cbd5e1";
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(14, 0.5);
        ctx.lineTo(14, 3.5);
        ctx.moveTo(W - 14, 0.5);
        ctx.lineTo(W - 14, 3.5);
        ctx.stroke();

        // Rear Carbon Diffuser
        ctx.fillStyle = "#161920";
        roundedRectPath(ctx, 5, H - 6, W - 10, 6.5, 2);
        ctx.fill();

        // Diffuser aero strakes
        ctx.fillStyle = "#475569";
        for (const fx of [9, 19, W - 20, W - 10]) {
            ctx.fillRect(fx, H - 4, 1.2, 4.5);
        }

        // Dual Titanium Rocket / Exhaust Nozzles
        const nozzlePositions = [14.5, W - 14.5];
        for (const nx of nozzlePositions) {
            ctx.fillStyle = "#64748b";
            ctx.fillRect(nx - 2.6, H - 3.5, 5.2, 5.0);

            ctx.fillStyle = isBoosting ? "#fffbeb" : (heatRatio > 0.2 ? "#ff6b35" : "#0f172a");
            ctx.fillRect(nx - 1.6, H - 1.5, 3.2, 3.0);

            // Procedural Afterburner Shock-Diamond Flame Plume when Boosting
            if (isBoosting) {
                const flicker = 1.0 + Math.sin(visualTime * 65 + nx) * 0.22;
                const flameLen = 28 * flicker;

                ctx.save();
                ctx.globalCompositeOperation = 'lighter';

                const outerFlame = ctx.createLinearGradient(nx, H + 1, nx, H + 1 + flameLen);
                outerFlame.addColorStop(0.0, 'rgba(255, 255, 255, 0.98)');
                outerFlame.addColorStop(0.25, 'rgba(56, 189, 248, 0.92)');
                outerFlame.addColorStop(0.6, 'rgba(255, 140, 0, 0.8)');
                outerFlame.addColorStop(1.0, 'rgba(255, 30, 0, 0)');

                ctx.fillStyle = outerFlame;
                ctx.beginPath();
                ctx.moveTo(nx - 3.6, H + 1);
                ctx.lineTo(nx + 3.6, H + 1);
                ctx.lineTo(nx, H + 1 + flameLen);
                ctx.closePath();
                ctx.fill();

                ctx.fillStyle = "rgba(224, 242, 254, 0.95)";
                ctx.beginPath();
                ctx.moveTo(nx - 1.8, H + 1);
                ctx.lineTo(nx + 1.8, H + 1);
                ctx.lineTo(nx, H + 1 + flameLen * 0.58);
                ctx.closePath();
                ctx.fill();

                ctx.restore();
            }
        }

        // =========================================================================
        // 5. CONTOURED AERODYNAMIC CAR CHASSIS / BODY SHELL
        // =========================================================================
        ctx.fillStyle = "#181b22";
        ctx.fillRect(0.8, 27, W - 1.6, 26);

        ctx.beginPath();
        ctx.moveTo(W / 2, 2.0);
        ctx.quadraticCurveTo(W - 6, 2.2, W - 4.5, 6.0);
        ctx.bezierCurveTo(W - 0.5, 9.0, W - 0.5, 24.0, W - 2.5, 28.0);
        ctx.bezierCurveTo(W - 3.8, 33.0, W - 3.8, 46.0, W - 2.0, 51.0);
        ctx.bezierCurveTo(W + 0.2, 55.0, W + 0.2, 71.0, W - 3.5, 76.5);
        ctx.quadraticCurveTo(W - 4.5, 79.0, W - 11.0, 79.2);
        ctx.lineTo(11.0, 79.2);
        ctx.quadraticCurveTo(4.5, 79.0, 3.5, 76.5);
        ctx.bezierCurveTo(-0.2, 71.0, -0.2, 55.0, 2.0, 51.0);
        ctx.bezierCurveTo(3.8, 46.0, 3.8, 33.0, 2.5, 28.0);
        ctx.bezierCurveTo(0.5, 24.0, 0.5, 9.0, 4.5, 6.0);
        ctx.quadraticCurveTo(6.0, 2.2, W / 2, 2.0);
        ctx.closePath();

        const paintGrad = ctx.createLinearGradient(0, 0, W, 0);
        const darkEdge = adjustColor(color, -65);
        const midColor = color;
        const brightSpec = adjustColor(color, 55);
        const deepCenter = adjustColor(color, -18);

        paintGrad.addColorStop(0.0, darkEdge);
        paintGrad.addColorStop(0.14, midColor);
        paintGrad.addColorStop(0.27, brightSpec);
        paintGrad.addColorStop(0.50, deepCenter);
        paintGrad.addColorStop(0.73, brightSpec);
        paintGrad.addColorStop(0.86, midColor);
        paintGrad.addColorStop(1.0, darkEdge);

        ctx.fillStyle = paintGrad;
        ctx.fill();

        ctx.save();
        ctx.clip();

        const lengthGrad = ctx.createLinearGradient(0, 0, 0, H);
        lengthGrad.addColorStop(0.0, "rgba(255, 255, 255, 0.14)");
        lengthGrad.addColorStop(0.35, "rgba(255, 255, 255, 0.0)");
        lengthGrad.addColorStop(0.75, "rgba(0, 0, 0, 0.08)");
        lengthGrad.addColorStop(1.0, "rgba(0, 0, 0, 0.30)");
        ctx.fillStyle = lengthGrad;
        ctx.fillRect(0, 0, W, H);

        // Dual Pearl-White Racing Stripes (on race cars)
        if (!isTraffic) {
            ctx.fillStyle = "rgba(248, 250, 252, 0.85)";
            ctx.fillRect(W / 2 - 4.5, 2, 3.2, H - 4);
            ctx.fillRect(W / 2 + 1.3, 2, 3.2, H - 4);

            ctx.fillStyle = "rgba(15, 23, 42, 0.35)";
            ctx.fillRect(W / 2 - 5.3, 2, 0.8, H - 4);
            ctx.fillRect(W / 2 + 4.5, 2, 0.8, H - 4);
        }

        // =========================================================================
        // 6. SCULPTED HOOD LINES & HEAT-EXTRACTOR VENTS
        // =========================================================================
        ctx.strokeStyle = "rgba(0, 0, 0, 0.35)";
        ctx.lineWidth = 1.0;
        ctx.beginPath();
        ctx.moveTo(8, 24);
        ctx.quadraticCurveTo(10, 14, 12, 5);
        ctx.moveTo(W - 8, 24);
        ctx.quadraticCurveTo(W - 10, 14, W - 12, 5);
        ctx.stroke();

        if (!isTraffic) {
            const ventBoxes = [
                { vx: 11.5, vy: 11, vw: 6.5, vh: 8.5 },
                { vx: W - 18.0, vy: 11, vw: 6.5, vh: 8.5 }
            ];
            for (const v of ventBoxes) {
                ctx.fillStyle = "#11161f";
                roundedRectPath(ctx, v.vx, v.vy, v.vw, v.vh, 1.5);
                ctx.fill();

                if (heatRatio > 0.05) {
                    const pulse = 0.75 + 0.25 * Math.sin(visualTime * 18);
                    ctx.fillStyle = `rgba(255, ${Math.floor(120 * (1 - dangerRatio))}, 0, ${heatRatio * pulse})`;
                    ctx.fill();
                }

                ctx.strokeStyle = "#334155";
                ctx.lineWidth = 0.9;
                for (let ly = v.vy + 2; ly < v.vy + v.vh - 1; ly += 2.2) {
                    ctx.beginPath();
                    ctx.moveTo(v.vx + 0.8, ly);
                    ctx.lineTo(v.vx + v.vw - 0.8, ly + 0.5);
                    ctx.stroke();
                }
            }
        }

        ctx.restore(); // End body clip

        ctx.strokeStyle = "rgba(10, 14, 22, 0.75)";
        ctx.lineWidth = 1.0;
        ctx.stroke();

        // =========================================================================
        // 7. CABIN GREENHOUSE (WINDSHIELD, ROOF, SIDE WINDOWS, REAR ENGINE LOUVERS)
        // =========================================================================
        ctx.beginPath();
        ctx.moveTo(7.5, 24.5);
        ctx.quadraticCurveTo(W / 2, 22.0, W - 7.5, 24.5);
        ctx.lineTo(W - 9.0, 35.5);
        ctx.quadraticCurveTo(W / 2, 34.0, 9.0, 35.5);
        ctx.closePath();

        const glassGrad = ctx.createLinearGradient(6, 22, W - 6, 36);
        glassGrad.addColorStop(0.0, "#090d16");
        glassGrad.addColorStop(0.35, "#1e293b");
        glassGrad.addColorStop(0.55, "#334155");
        glassGrad.addColorStop(0.75, "#0f172a");
        glassGrad.addColorStop(1.0, "#090d16");
        ctx.fillStyle = glassGrad;
        ctx.fill();

        ctx.save();
        ctx.clip();
        ctx.fillStyle = "rgba(255, 255, 255, 0.18)";
        ctx.beginPath();
        ctx.moveTo(10, 22);
        ctx.lineTo(16, 22);
        ctx.lineTo(11, 36);
        ctx.lineTo(6, 36);
        ctx.closePath();
        ctx.fill();
        ctx.restore();

        ctx.strokeStyle = "#0f172a";
        ctx.lineWidth = 1.1;
        ctx.stroke();

        // Side Windows
        ctx.fillStyle = "#111827";
        ctx.beginPath();
        ctx.moveTo(6.5, 26.5);
        ctx.lineTo(8.3, 36.0);
        ctx.lineTo(8.3, 53.0);
        ctx.lineTo(6.2, 57.5);
        ctx.quadraticCurveTo(4.8, 42.0, 6.5, 26.5);
        ctx.closePath();
        ctx.fill();

        ctx.beginPath();
        ctx.moveTo(W - 6.5, 26.5);
        ctx.lineTo(W - 8.3, 36.0);
        ctx.lineTo(W - 8.3, 53.0);
        ctx.lineTo(W - 6.2, 57.5);
        ctx.quadraticCurveTo(W - 4.8, 42.0, W - 6.5, 26.5);
        ctx.closePath();
        ctx.fill();

        // Contoured Roof Panel
        roundedRectPath(ctx, 9.0, 35.0, W - 18.0, 18.5, 3.5);
        const roofGrad = ctx.createLinearGradient(9, 35, W - 9, 35);
        roofGrad.addColorStop(0.0, adjustColor(color, -20));
        roofGrad.addColorStop(0.3, adjustColor(color, 35));
        roofGrad.addColorStop(0.5, color);
        roofGrad.addColorStop(0.7, adjustColor(color, 35));
        roofGrad.addColorStop(1.0, adjustColor(color, -20));
        ctx.fillStyle = roofGrad;
        ctx.fill();

        if (!isTraffic) {
            ctx.save();
            ctx.clip();
            ctx.fillStyle = "rgba(248, 250, 252, 0.88)";
            ctx.fillRect(W / 2 - 4.5, 34, 3.2, 20);
            ctx.fillRect(W / 2 + 1.3, 34, 3.2, 20);
            ctx.restore();
        }

        ctx.strokeStyle = "rgba(15, 23, 42, 0.5)";
        ctx.lineWidth = 0.9;
        ctx.stroke();

        // Rear Fastback Window & Engine Bay
        ctx.beginPath();
        ctx.moveTo(9.5, 53.5);
        ctx.lineTo(W - 9.5, 53.5);
        ctx.lineTo(W - 11.0, 68.5);
        ctx.lineTo(11.0, 68.5);
        ctx.closePath();
        ctx.fillStyle = "#0b0f17";
        ctx.fill();

        if (!isTraffic) {
            ctx.save();
            ctx.clip();
            ctx.fillStyle = "#475569";
            ctx.fillRect(14.5, 55.5, W - 29.0, 11.0);
            ctx.fillStyle = "#94a3b8";
            ctx.fillRect(16.5, 56.5, 4.0, 9.0);
            ctx.fillRect(W - 20.5, 56.5, 4.0, 9.0);

            if (isBoosting || heatRatio > 0.1) {
                const coreColor = isBoosting
                    ? "rgba(56, 189, 248, 0.9)"
                    : `rgba(255, ${Math.floor(100 * (1 - dangerRatio))}, 20, ${Math.min(1, heatRatio * 1.2)})`;
                ctx.fillStyle = coreColor;
                ctx.fillRect(W / 2 - 2.2, 56.0, 4.4, 10.0);
            }

            ctx.fillStyle = "#161d2a";
            for (let ly = 55.0; ly <= 66.5; ly += 2.8) {
                ctx.fillRect(9.5, ly, W - 19.0, 1.3);
            }
            ctx.restore();
        }

        ctx.strokeStyle = "#1e293b";
        ctx.lineWidth = 0.9;
        ctx.stroke();

        // =========================================================================
        // 8. AERODYNAMIC SIDE WING MIRRORS
        // =========================================================================
        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.moveTo(3.2, 26.5);
        ctx.lineTo(-2.8, 27.8);
        ctx.lineTo(-2.2, 30.2);
        ctx.lineTo(3.2, 29.2);
        ctx.closePath();
        ctx.fill();

        ctx.beginPath();
        ctx.moveTo(W - 3.2, 26.5);
        ctx.lineTo(W + 2.8, 27.8);
        ctx.lineTo(W + 2.2, 30.2);
        ctx.lineTo(W - 3.2, 29.2);
        ctx.closePath();
        ctx.fill();

        // =========================================================================
        // 9. MULTI-ELEMENT CARBON GT REAR SPOILER / WING (FOR RACE CARS)
        // =========================================================================
        if (!isTraffic) {
            ctx.fillStyle = "#0f172a";
            ctx.fillRect(13.5, 68.5, 2.2, 6.0);
            ctx.fillRect(W - 15.7, 68.5, 2.2, 6.0);

            const wingGrad = ctx.createLinearGradient(0, 70.5, 0, 76.0);
            wingGrad.addColorStop(0.0, "#334155");
            wingGrad.addColorStop(0.3, "#181c24");
            wingGrad.addColorStop(1.0, "#090b10");
            ctx.fillStyle = wingGrad;
            roundedRectPath(ctx, 1.5, 70.5, W - 3.0, 5.2, 1.5);
            ctx.fill();
            ctx.strokeStyle = "#0f172a";
            ctx.lineWidth = 0.8;
            ctx.stroke();

            ctx.fillStyle = adjustColor(color, 20);
            ctx.fillRect(0.8, 69.5, 2.0, 7.2);
            ctx.fillRect(W - 2.8, 69.5, 2.0, 7.2);
        }

        // =========================================================================
        if (light) {
            ctx.save();
            roundedRectPath(ctx, 2, 2, W - 4, H - 6, 9);
            ctx.clip();
            const highlightY = H / 2 - light.dy * 0.48;
            const nearEdge = light.dx > 0 ? 3 : W - 3;
            glow(ctx, nearEdge, highlightY, 46, 42, light.color, light.strength * 0.56);
            glow(ctx, nearEdge, highlightY, 58, 5, light.color, light.strength * 0.7);
            ctx.restore();
        }

        // 10. HEADLIGHT & TAILLIGHT ASSEMBLIES ON BODY
        // =========================================================================
        ctx.fillStyle = "#090d16";
        ctx.beginPath();
        ctx.moveTo(4.8, 5.8);
        ctx.lineTo(13.5, 4.0);
        ctx.lineTo(14.2, 8.2);
        ctx.lineTo(5.2, 9.2);
        ctx.closePath();
        ctx.fill();

        ctx.beginPath();
        ctx.moveTo(W - 4.8, 5.8);
        ctx.lineTo(W - 13.5, 4.0);
        ctx.lineTo(W - 14.2, 8.2);
        ctx.lineTo(W - 5.2, 9.2);
        ctx.closePath();
        ctx.fill();

        ctx.fillStyle = "#e0f2fe";
        ctx.beginPath();
        ctx.arc(7.8, 6.8, 1.4, 0, Math.PI * 2);
        ctx.arc(11.4, 6.2, 1.2, 0, Math.PI * 2);
        ctx.arc(W - 7.8, 6.8, 1.4, 0, Math.PI * 2);
        ctx.arc(W - 11.4, 6.2, 1.2, 0, Math.PI * 2);
        ctx.fill();

        ctx.strokeStyle = "#ffffff";
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(5.2, 6.0);
        ctx.lineTo(13.2, 4.4);
        ctx.moveTo(W - 5.2, 6.0);
        ctx.lineTo(W - 13.2, 4.4);
        ctx.stroke();

        // Rear LED Taillight & Brake Light Bar
        ctx.fillStyle = "#090b10";
        roundedRectPath(ctx, 4.5, 76.2, W - 9.0, 3.0, 1.2);
        ctx.fill();

        if (lightsOn) {
            for (const tx of [9, W - 9]) {
                glow(ctx, tx, 5, 18, 22, '#84dfff', 0.72);
                glow(ctx, tx, 5, 23, 2, '#bbfaff', 0.87);
                glow(ctx, tx, 77, 17, 14, '#ff173b', isBraking ? 1 : 0.6);
            }
            ctx.fillStyle = isBraking ? "rgba(255, 23, 68, 0.42)" : "rgba(255, 23, 68, 0.22)";
            roundedRectPath(ctx, 3.5, 75.0, 14.0, 5.2, 2.5);
            ctx.fill();
            roundedRectPath(ctx, W - 17.5, 75.0, 14.0, 5.2, 2.5);
            ctx.fill();
        }

        const tailGlowColor = isBrakingOrIdle ? "#ff1744" : "#d50000";
        ctx.fillStyle = tailGlowColor;
        roundedRectPath(ctx, 5.0, 76.5, 11.0, 2.4, 1.0);
        ctx.fill();
        roundedRectPath(ctx, W - 16.0, 76.5, 11.0, 2.4, 1.0);
        ctx.fill();
        ctx.fillRect(16.0, 77.2, W - 32.0, 1.0);

        ctx.fillStyle = isBraking ? "#ffffff" : (isBrakingOrIdle ? "#ffebee" : "#ff8a80");
        ctx.fillRect(6.2, 77.0, 8.5, 1.2);
        ctx.fillRect(W - 14.7, 77.0, 8.5, 1.2);

        // =========================================================================
        // 11. OVERHEAT THERMAL DANGER SHIMMER
        // =========================================================================
        if (temperature >= HEAT_VISIBLE) {
            const intensity = (0.28 + heatRatio * 0.72) *
                (reducedMotion?.matches ? 1 : 0.9 + Math.sin(visualTime * 12) * 0.1);
            const tint = temperature >= HEAT_CRITICAL ? '#ff1425' : '#ff690c';
            glow(ctx, W / 2, 14, 50, 40, tint, intensity);
            for (const x of [2, W - 2]) {
                glow(ctx, x, 23, 22, 51, tint, intensity * 0.8);
            }
            if (dangerRatio > 0) {
                ctx.strokeStyle = `rgba(255, 60, 18, ${intensity})`;
                ctx.lineWidth = 2.5;
                roundedRectPath(ctx, -2, -1, W + 4, H + 2, 8);
                ctx.stroke();
            }
        }

        ctx.restore(); // End wheelie pitch transform
        ctx.restore(); // End car transform
    }

    static drawCivilianCar(ctx, opts) {
        const {
            x,
            y,
            width = 42,
            height = 80,
            color = "#95a5a6",
            bodyType = "sedan", // 'sedan' | 'suv' | 'pickup' | 'minivan'
            wheelPhase = 0,
            angle = 0, // 0 = up (-Y), Math.PI/2 = right (+X), -Math.PI/2 = left (-X)
            lightsOn = true,
            shadowOffsetX = 0,
            shadowOffsetY = 3
        } = opts;

        const W = 42;
        const H = 80;
        const scaleX = width / W;
        const scaleY = height / H;

        ctx.save();
        // Translate to center of car so rotation (vertical or horizontal) is seamless
        ctx.translate(x + width / 2, y + height / 2);
        if (angle !== 0) {
            ctx.rotate(angle);
        }
        ctx.scale(scaleX, scaleY);
        ctx.translate(-W / 2, -H / 2);

        // 1. Soft Warm Halogen Headlight Beams & Basic Taillight Glow
        if (lightsOn) {
            ctx.save();
            ctx.globalCompositeOperation = 'lighter';

            headlights(ctx, W / 2, 4, 0, true);

            // Subtle rear red taillight glow
            for (const tx of [8, W - 8]) {
                const tailGrad = ctx.createRadialGradient(tx, H + 1, 1, tx, H + 4, 12);
                tailGrad.addColorStop(0, 'rgba(220, 30, 50, 0.28)');
                tailGrad.addColorStop(1, 'rgba(220, 30, 50, 0)');
                ctx.fillStyle = tailGrad;
                ctx.beginPath();
                ctx.arc(tx, H + 3, 12, 0, Math.PI * 2);
                ctx.fill();
            }

            ctx.restore();
        }

        // 2. Ground Shadow
        ctx.fillStyle = "rgba(0, 0, 0, 0.42)";
        roundedRectPath(ctx, -1.5 + shadowOffsetX, shadowOffsetY, W + 3, H, 6);
        ctx.fill();

        // 3. Four Tucked-In Everyday Commuter Tires (with subtle spinning tread)
        const tireSpecs = [
            { tx: -1.8, ty: 12, tw: 4.0, th: 13 },
            { tx: W - 2.2, ty: 12, tw: 4.0, th: 13 },
            { tx: -1.8, ty: 54, tw: 4.0, th: 14 },
            { tx: W - 2.2, ty: 54, tw: 4.0, th: 14 }
        ];
        for (const t of tireSpecs) {
            ctx.save();
            roundedRectPath(ctx, t.tx, t.ty, t.tw, t.th, 1.5);
            ctx.fillStyle = "#16181d";
            ctx.fill();
            ctx.clip();

            const step = 4.0;
            const offset = ((wheelPhase % step) + step) % step;
            ctx.fillStyle = "#374151";
            for (let gy = t.ty - step + offset; gy < t.ty + t.th; gy += step) {
                ctx.fillRect(t.tx + 0.5, gy, t.tw - 1.0, 1.2);
            }
            ctx.restore();
        }

        // 4. Boxy Everyday Chassis & Plastic Bumpers
        // Dark grey plastic front & rear bumper trim
        ctx.fillStyle = "#2d3436";
        roundedRectPath(ctx, 3, 1, W - 6, 6, 3);
        ctx.fill();
        roundedRectPath(ctx, 3, H - 6, W - 6, 6, 3);
        ctx.fill();

        // Main painted commuter body shell (simple boxy rounded rectangle)
        const bodyGrad = ctx.createLinearGradient(0, 0, W, 0);
        bodyGrad.addColorStop(0.0, adjustColor(color, -35));
        bodyGrad.addColorStop(0.2, color);
        bodyGrad.addColorStop(0.5, adjustColor(color, 12));
        bodyGrad.addColorStop(0.8, color);
        bodyGrad.addColorStop(1.0, adjustColor(color, -35));

        ctx.fillStyle = bodyGrad;
        roundedRectPath(ctx, 1.5, 3, W - 3, H - 6, 5.5);
        ctx.fill();
        ctx.strokeStyle = "rgba(15, 20, 25, 0.65)";
        ctx.lineWidth = 1.0;
        ctx.stroke();

        // Subtle plain hood seam lines
        ctx.strokeStyle = "rgba(0, 0, 0, 0.22)";
        ctx.lineWidth = 0.8;
        ctx.beginPath();
        ctx.moveTo(6, 22);
        ctx.lineTo(7, 5);
        ctx.moveTo(W - 6, 22);
        ctx.lineTo(W - 7, 5);
        ctx.stroke();

        // Small plain side mirrors
        ctx.fillStyle = adjustColor(color, -15);
        ctx.fillRect(-1.0, 24, 3.0, 2.5);
        ctx.fillRect(W - 2.0, 24, 3.0, 2.5);

        // 5. Cabin, Windows & Roof by Body Style ('sedan', 'suv', 'pickup', 'minivan')
        if (bodyType === 'pickup') {
            // --- WORK PICKUP TRUCK (Cab + Open Rear Cargo Bed) ---
            // Front Windshield
            ctx.fillStyle = "#1e272e";
            roundedRectPath(ctx, 5.5, 21, W - 11, 10, 2);
            ctx.fill();

            // Truck Cab Roof
            ctx.fillStyle = adjustColor(color, 8);
            roundedRectPath(ctx, 6.0, 29, W - 12, 17, 2);
            ctx.fill();
            ctx.strokeStyle = "rgba(0,0,0,0.3)";
            ctx.stroke();

            // Open Rear Cargo Bed with Dark Bedliner & Wheel-Well Humps
            ctx.fillStyle = "#1e2229";
            roundedRectPath(ctx, 4.5, 47.5, W - 9, 27.5, 1.5);
            ctx.fill();
            ctx.strokeStyle = adjustColor(color, -30);
            ctx.lineWidth = 1.5;
            ctx.stroke();

            // Bedliner ribs
            ctx.strokeStyle = "#2f3640";
            ctx.lineWidth = 0.9;
            for (let bx = 8; bx < W - 7; bx += 4) {
                ctx.beginPath();
                ctx.moveTo(bx, 49);
                ctx.lineTo(bx, 73.5);
                ctx.stroke();
            }

            // Silver aluminum diamond-plate toolbox behind cab
            ctx.fillStyle = "#bdc3c7";
            ctx.fillRect(6, 48.5, W - 12, 6.5);
            ctx.strokeStyle = "#7f8c8d";
            ctx.strokeRect(6, 48.5, W - 12, 6.5);
        } else if (bodyType === 'suv' || bodyType === 'minivan') {
            // --- FAMILY SUV / MINIVAN (Long Boxy Station-Wagon Roof + Roof Rack) ---
            const noseEnd = bodyType === 'minivan' ? 18 : 22;
            // Dark tinted greenhouse base
            ctx.fillStyle = "#182026";
            roundedRectPath(ctx, 5.0, noseEnd, W - 10, 54 - (noseEnd - 18), 3);
            ctx.fill();

            // Long flat roof panel
            ctx.fillStyle = adjustColor(color, 10);
            roundedRectPath(ctx, 7.0, noseEnd + 10, W - 14, 38 - (noseEnd - 18), 2.5);
            ctx.fill();

            // Black Roof Rack Rails & Crossbars
            ctx.strokeStyle = "#1e272e";
            ctx.lineWidth = 1.6;
            ctx.beginPath();
            ctx.moveTo(9.5, noseEnd + 13);
            ctx.lineTo(9.5, 68);
            ctx.moveTo(W - 9.5, noseEnd + 13);
            ctx.lineTo(W - 9.5, 68);
            // Crossbars
            ctx.moveTo(9.5, noseEnd + 18);
            ctx.lineTo(W - 9.5, noseEnd + 18);
            ctx.moveTo(9.5, 62);
            ctx.lineTo(W - 9.5, 62);
            ctx.stroke();
        } else {
            // --- BORING 4-DOOR COMMUTER SEDAN ---
            // Dark glass greenhouse (windshield + side windows + rear glass)
            ctx.fillStyle = "#1b242c";
            roundedRectPath(ctx, 5.5, 22, W - 11, 41, 3);
            ctx.fill();

            // Flat sedan roof panel
            ctx.fillStyle = adjustColor(color, 8);
            roundedRectPath(ctx, 7.5, 32, W - 15, 21, 2);
            ctx.fill();
            ctx.strokeStyle = "rgba(0, 0, 0, 0.25)";
            ctx.lineWidth = 0.8;
            ctx.stroke();

            // Plain B-pillar door divider lines
            ctx.strokeStyle = adjustColor(color, -15);
            ctx.lineWidth = 1.4;
            ctx.beginPath();
            ctx.moveTo(5.5, 42.5);
            ctx.lineTo(7.8, 42.5);
            ctx.moveTo(W - 5.5, 42.5);
            ctx.lineTo(W - 7.8, 42.5);
            ctx.stroke();

            // Flat trunk deck crease
            ctx.strokeStyle = "rgba(0, 0, 0, 0.22)";
            ctx.lineWidth = 0.8;
            ctx.strokeRect(7.5, 64, W - 15, 11);
        }

        // 6. Plain Halogen Headlights & Standard Red Taillights
        // Warm yellowish-white halogen headlights (dim glass when parked with lights off)
        ctx.fillStyle = lightsOn ? "#fef08a" : "#cbd5e1";
        ctx.fillRect(4.5, 3.2, 7.0, 2.5);
        ctx.fillRect(W - 11.5, 3.2, 7.0, 2.5);

        // Front radiator grille bar
        ctx.fillStyle = "#1e272e";
        ctx.fillRect(13.0, 3.4, W - 26.0, 2.2);

        if (lightsOn) {
            for (const tx of [8, W - 8]) {
                glow(ctx, tx, 4, 15, 16, '#ffd889', 0.65);
                glow(ctx, tx, H - 2, 15, 16, '#ff2635', 0.47);
            }
        }
        // Standard red corner taillights + amber turn signal tips
        ctx.fillStyle = lightsOn ? "#e11d48" : "#7f1d1d";
        ctx.fillRect(4.5, H - 5.2, 8.0, 2.4);
        ctx.fillRect(W - 12.5, H - 5.2, 8.0, 2.4);
        ctx.fillStyle = lightsOn ? "#f39c12" : "#92400e";
        ctx.fillRect(4.5, H - 5.2, 2.2, 2.4);
        ctx.fillRect(W - 6.7, H - 5.2, 2.2, 2.4);

        ctx.restore();
    }

    explode(reason = "OVERHEAT") {
        if (this.hasExploded) return;
        this.hasExploded = true;
        this.explosionReason = reason;
        this.velocity.x = 0;
        this.velocity.y = 0;

        // Explosion Particles (capped for smooth performance)
        this.particles.emit(
            this.x + this.width / 2,
            this.y + this.height / 2,
            85,
            {
                color: '#ff4400',
                speedMin: 60,
                speedMax: 380,
                sizeMin: 4,
                sizeMax: 14,
                lifeMin: 0.7,
                lifeMax: 1.5
            }
        );

        this.game.onCarExploded(this, reason);
    }

    getSpeed() {
        return Math.abs(this.velocity.y);
    }
}
