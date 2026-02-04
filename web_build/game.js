/**
 * Meng Racing - HTML5 Protocol
 * Ported from Godot Source
 */

// --- Constants ---
const GRAVITY = 0;
const FRICTION = 0.98;
const DRAG = 0.99;

// --- Helper Functions ---
function clamp(num, min, max) {
    return Math.min(Math.max(num, min), max);
}

function randRange(min, max) {
    return Math.random() * (max - min) + min;
}

// --- Particle System ---
class Particle {
    constructor(x, y, color, velocity, lifetime, size) {
        this.x = x;
        this.y = y;
        this.color = color;
        this.vx = velocity.x;
        this.vy = velocity.y;
        this.lifetime = lifetime;
        this.maxLifetime = lifetime;
        this.size = size;
        this.alpha = 1.0;
    }

    update(dt) {
        this.x += this.vx * dt;
        this.y += this.vy * dt;
        this.lifetime -= dt;
        this.alpha = this.lifetime / this.maxLifetime;
    }

    draw(ctx) {
        ctx.globalAlpha = this.alpha;
        ctx.fillStyle = this.color;
        ctx.beginPath();
        ctx.arc(this.x, this.y, this.size, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 1.0;
    }
}

class ParticleSystem {
    constructor() {
        this.particles = [];
    }

    emit(x, y, count, options = {}) {
        const {
            color = "#ff6600",
            speedMin = 50,
            speedMax = 150,
            angleMin = 0,
            angleMax = Math.PI * 2,
            sizeMin = 2,
            sizeMax = 5,
            lifeMin = 0.5,
            lifeMax = 1.0
        } = options;

        for (let i = 0; i < count; i++) {
            const angle = randRange(angleMin, angleMax);
            const speed = randRange(speedMin, speedMax);
            const vx = Math.cos(angle) * speed;
            const vy = Math.sin(angle) * speed;
            const lifetime = randRange(lifeMin, lifeMax);
            const size = randRange(sizeMin, sizeMax);

            this.particles.push(new Particle(x, y, color, { x: vx, y: vy }, lifetime, size));
        }
    }

    update(dt) {
        for (let i = this.particles.length - 1; i >= 0; i--) {
            const p = this.particles[i];
            p.update(dt);
            if (p.lifetime <= 0) {
                this.particles.splice(i, 1);
            }
        }
    }

    draw(ctx) {
        // Draw additive for fire/explosion effect
        const oldComposite = ctx.globalCompositeOperation;
        ctx.globalCompositeOperation = 'lighter';
        for (const p of this.particles) {
            p.draw(ctx);
        }
        ctx.globalCompositeOperation = oldComposite;
    }
}

// --- Navigation / Input ---
const Input = {
    keys: {},
    isPressed(key) {
        return this.keys[key.toLowerCase()] || false;
    }
};

window.addEventListener('keydown', e => {
    Input.keys[e.key.toLowerCase()] = true;
});

window.addEventListener('keyup', e => {
    Input.keys[e.key.toLowerCase()] = false;
});


// --- Car Class ---
class Car {
    constructor(game, x, y, isAI = false, color = "#0088ff") {
        this.game = game;
        this.x = x;
        this.y = y;
        this.width = 40;
        this.height = 70;
        this.color = color;
        this.isAI = isAI;

        // Physics
        this.velocity = { x: 0, y: 0 };
        this.baseAcceleration = 300.0;
        this.maxSpeed = 400.0;

        // Boost
        this.rocketBoostPower = 800.0;
        this.rocketFuel = 100.0;
        this.maxRocketFuel = 100.0;
        this.rocketConsumption = 30.0;
        this.rocketRecharge = 15.0;

        // Temperature
        this.temperature = 0.0;
        this.maxTemperature = 100.0;
        this.dangerTemperature = 60.0;
        this.heatBuildupRate = 50.0;
        this.coolingRate = 12.0;

        // State
        this.hasFinished = false;
        this.hasExploded = false;

        // AI Controls
        this.aiAccelerate = false;
        this.aiBoost = false;

        // Visuals
        this.particles = new ParticleSystem();
    }

    update(dt) {
        this.particles.update(dt);

        if (this.hasFinished || this.hasExploded || !this.game.raceStarted) return;

        let isAccelerating = false;
        let wantsBoost = false;

        if (this.isAI) {
            isAccelerating = this.aiAccelerate;
            wantsBoost = this.aiBoost;
        } else {
            isAccelerating = Input.isPressed('w'); // W key
            wantsBoost = Input.isPressed('Shift'); // Shift
        }

        // Handle Boost Logic
        let isBoosting = false;
        if (wantsBoost && this.rocketFuel > 0) {
            isBoosting = true;
            this.rocketFuel -= this.rocketConsumption * dt;
            this.rocketFuel = Math.max(0, this.rocketFuel);

            // Heat up
            this.temperature += this.heatBuildupRate * dt;
        } else {
            // Recharge fuel
            this.rocketFuel += this.rocketRecharge * dt;
            this.rocketFuel = Math.min(this.maxRocketFuel, this.rocketFuel);

            // Cool down
            this.temperature -= this.coolingRate * dt;
        }

        // Clamp Temp
        this.temperature = Math.max(0, Math.min(this.maxTemperature, this.temperature));

        // Check Explosion
        if (this.temperature >= this.maxTemperature) {
            this.explode();
            return;
        }

        // Acceleration
        let accel = 0;
        if (isAccelerating) {
            accel = this.baseAcceleration;
        }
        if (isBoosting) {
            accel += this.rocketBoostPower;
        }

        // Apply Forces
        this.velocity.y -= accel * dt;
        this.velocity.y *= FRICTION;
        this.velocity.y *= DRAG;

        // Limit Speed
        const speed = Math.abs(this.velocity.y);
        if (speed > this.maxSpeed) {
            this.velocity.y = (this.velocity.y / speed) * this.maxSpeed;
        }

        // Move
        this.y += this.velocity.y * dt; // Moving UP means decreasing Y

        // Emitter
        if (isBoosting) {
            // Emit from bottom of car
            this.particles.emit(
                this.x + this.width / 2,
                this.y + this.height,
                2,
                {
                    color: '#ffaa00',
                    angleMin: Math.PI * 0.4,
                    angleMax: Math.PI * 0.6,
                    speedMin: 100,
                    speedMax: 200
                }
            );
        }
    }

    draw(ctx) {
        this.particles.draw(ctx);

        if (this.hasExploded) return;

        // Draw Car Body
        ctx.fillStyle = this.color;
        // Simple car shape
        ctx.fillRect(this.x, this.y, this.width, this.height);

        // Windshield
        ctx.fillStyle = "#333";
        ctx.fillRect(this.x + 5, this.y + 10, this.width - 10, 15);

        // Rear Spoiler
        ctx.fillStyle = "#555";
        ctx.fillRect(this.x, this.y + this.height - 10, this.width, 10);

        // Overheat Warning
        if (this.temperature > this.dangerTemperature) {
            ctx.strokeStyle = `rgba(255, 0, 0, ${(this.temperature - 60) / 40})`;
            ctx.lineWidth = 4;
            ctx.strokeRect(this.x - 5, this.y - 5, this.width + 10, this.height + 10);
        }
    }

    explode() {
        this.hasExploded = true;
        this.velocity.y = 0;

        // Massive Explosion Particles
        this.particles.emit(
            this.x + this.width / 2,
            this.y + this.height / 2,
            300,
            {
                color: '#ff4400',
                speedMin: 50,
                speedMax: 400,
                sizeMin: 4,
                sizeMax: 15,
                lifeMin: 1.0,
                lifeMax: 2.5
            }
        );

        this.game.onCarExploded(this);
    }

    getSpeed() {
        return Math.abs(this.velocity.y);
    }
}

// --- AI Controller ---
class AIController {
    constructor(car) {
        this.car = car;
        this.aggression = 0.7 + (Math.random() * 0.2 - 0.1); // 0.6 to 0.8
        this.boostThresholdMin = 60.0;
        this.boostThresholdMax = 80.0;
        this.reactionTime = 0.1;
        this.timer = 0;

        this.shouldAccelerate = true;
        this.shouldBoost = false;
    }

    update(dt) {
        if (this.car.hasFinished || this.car.hasExploded) return;

        this.timer += dt;
        if (this.timer >= this.reactionTime) {
            this.timer = 0;
            this.makeDecision();
        }

        this.car.aiAccelerate = this.shouldAccelerate;
        this.car.aiBoost = this.shouldBoost;
    }

    makeDecision() {
        const fuel = this.car.rocketFuel; // 0-100
        const temp = this.car.temperature; // 0-100

        this.shouldAccelerate = true;

        // Safety Cutoff
        if (temp > 70.0) {
            this.shouldBoost = false;
            return;
        }

        // Logic
        if (fuel < 20.0) {
            this.shouldBoost = false;
        } else if (temp > 40.0) {
            // Too warm, cool down
            this.shouldBoost = false;
        } else if (fuel > this.boostThresholdMax && temp < 25.0) {
            // Use excess fuel
            this.shouldBoost = true;
        } else if (fuel > this.boostThresholdMin && temp < 30.0) {
            // Chance to boost
            let chance = this.aggression * 0.5 + Math.random() * 0.3;
            this.shouldBoost = (chance > 0.6);
        } else {
            this.shouldBoost = false;
        }

        // Occasional mistake (rare)
        if (Math.random() < 0.03 && temp < 35.0) {
            this.shouldBoost = !this.shouldBoost;
        }
    }
}

// --- Main Game Class ---
class Game {
    constructor() {
        this.canvas = document.getElementById('gameCanvas');
        this.ctx = this.canvas.getContext('2d');

        this.raceStarted = false;
        this.raceFinished = false;
        this.countdownTime = 3.0; // Seconds

        // Game World
        // We move the camera up as cars move up. 
        // Track is static conceptual length.
        this.finishLineY = -12000; // Finish line position (Up is negative Y)

        // Entities
        // Start cars at bottom of screen
        const startY = 600;
        this.car1 = new Car(this, 1280 / 2 - 100, startY, false, '#0088ff'); // Player (Blue)
        this.car2 = new Car(this, 1280 / 2 + 60, startY, true, '#ff0044');   // AI (Red)

        this.aiController = new AIController(this.car2);

        // UI Elements
        this.ui = {
            p1: {
                speed: document.getElementById('p1-speed'),
                fuel: document.getElementById('p1-fuel'),
                temp: document.getElementById('p1-temp')
            },
            p2: {
                speed: document.getElementById('p2-speed'),
                fuel: document.getElementById('p2-fuel'),
                temp: document.getElementById('p2-temp')
            },
            centerMsg: document.getElementById('center-message'),
            countLabel: document.querySelector('#ui-layer h2') // Just hijack or use center msg
        };

        this.lastTime = 0;

        // Bind loop
        this.loop = this.loop.bind(this);
        requestAnimationFrame(this.loop);
    }

    onCarExploded(car) {
        if (this.raceFinished) return;

        const isPlayer = (car === this.car1);
        let msg = "";

        if (isPlayer) {
            msg = "💥 KABOOM! 💥\n\nYOU EXPLODED!\nCOMPUTER WINS!";
        } else {
            msg = "AI EXPLODED! 💥\n\nYOU WIN!";
        }

        this.endRace(msg);
    }

    checkFinish() {
        if (this.raceFinished) return;

        // Cars Y position decreases as they go UP. Finish line Y is a large negative number.
        // If car.y < finishLineY, they finished.

        if (this.car1.y < this.finishLineY && !this.car1.hasExploded) {
            this.car1.hasFinished = true;
            this.endRace("YOU WIN! 🏁");
        } else if (this.car2.y < this.finishLineY && !this.car2.hasExploded) {
            this.car2.hasFinished = true;
            this.endRace("COMPUTER WINS! 🏁");
        }
    }

    endRace(message) {
        this.raceFinished = true;
        this.ui.centerMsg.textContent = message;
    }

    update(dt) {
        // Countdown
        if (!this.raceStarted && !this.raceFinished) {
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
        this.car1.update(dt);
        this.car2.update(dt);
        this.aiController.update(dt);

        this.checkFinish();

        // UI Updates
        this.updateUI(this.car1, this.ui.p1);
        this.updateUI(this.car2, this.ui.p2);
    }

    updateUI(car, uiElements) {
        uiElements.speed.textContent = Math.floor(car.getSpeed());
        uiElements.fuel.style.width = `${car.rocketFuel}%`;
        uiElements.temp.style.width = `${car.temperature}%`;

        // Temp Bar Color Warning
        if (car.temperature > car.dangerTemperature) {
            uiElements.temp.parentElement.style.border = "2px solid red";
        } else {
            uiElements.temp.parentElement.style.border = "none";
        }
    }

    draw() {
        // Clear
        this.ctx.fillStyle = "#222";
        this.ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);

        // Camera Logic: Keep the leading car centered vertically, but clamp to start
        // Actually, for a drag racer, let's just scroll the track down relative to the viewport.
        // We'll base the 'camera y' on the players.

        // const avgY = (this.car1.y + this.car2.y) / 2;
        // Focus primarily on player (car1)

        const cameraY = this.car1.y - (this.canvas.height * 0.7);

        this.ctx.save();
        this.ctx.translate(0, -cameraY);

        // Draw Track (Infinite strip)
        this.ctx.fillStyle = "#333";
        this.ctx.fillRect(this.canvas.width / 2 - 150, cameraY, 300, this.canvas.height + 20000); // Simple gray road

        // Road Markings (Stripes)
        this.ctx.strokeStyle = "#FFF";
        this.ctx.setLineDash([40, 40]);
        this.ctx.lineWidth = 4;
        this.ctx.beginPath();
        this.ctx.moveTo(this.canvas.width / 2, cameraY - 100);
        this.ctx.lineTo(this.canvas.width / 2, this.finishLineY + 20000); // Draw far enough
        this.ctx.stroke();

        // Finish Line
        this.ctx.fillStyle = "#FFF";
        for (let i = 0; i < 10; i++) {
            let color = (i % 2 === 0) ? "#FFF" : "#000";
            this.ctx.fillStyle = color;
            this.ctx.fillRect(this.canvas.width / 2 - 150 + (i * 30), this.finishLineY, 30, 20);
            this.ctx.fillStyle = (color === "#FFF") ? "#000" : "#FFF";
            this.ctx.fillRect(this.canvas.width / 2 - 150 + (i * 30), this.finishLineY + 20, 30, 20);
        }

        // Draw Cars
        this.car1.draw(this.ctx);
        this.car2.draw(this.ctx);

        this.ctx.restore();
    }

    loop(timestamp) {
        const dt = (timestamp - this.lastTime) / 1000;
        this.lastTime = timestamp;

        // Prevent huge delta steps (e.g. if tab switched)
        if (dt < 0.2) {
            this.update(dt);
            this.draw();
        }

        requestAnimationFrame(this.loop);
    }
}

// Start Game
window.onload = () => {
    const game = new Game();
};
