import { clamp } from './utils.js?v=7';
import { PHYSICS_STEP as STEP, nextSpeed, nextLateralSpeed } from './motion.js?v=11';

const DECISION_TICKS = 5;
const REACTION = STEP * DECISION_TICKS;
const SPRINT_DISTANCE = 1200;
const HORIZON = DECISION_TICKS * 16; // Look ahead 1.33 seconds at 60 physics ticks per second.
const WITH_BOOST = ['boost', 'drive', 'brake'];
const WITHOUT_BOOST = ['drive', 'brake'];

// Aim for a gap and unwind the steering as we reach it.
function steerTo(car, x, vx, target) {
    const desired = clamp((target - x) * 6, -car.maxSteerSpeed, car.maxSteerSpeed);
    if (Math.abs(desired) === car.maxSteerSpeed) return Math.sign(desired);
    if (Math.abs(desired) < 16 && Math.abs(vx) < 40) return 0;
    return clamp((desired - vx) / (car.steerPower * REACTION), -1, 1);
}

export class AIController {
    constructor(car) {
        this.car = car;
        this.timer = 0;
        this.blockedTime = 0;
        this.targetX = car.x;
        this.burstSpeed = 570 + Math.random() * 120;
        this.speeds = new Float64Array(HORIZON);
        this.positions = new Float64Array(HORIZON);
    }

    update(dt) {
        const car = this.car;
        if (car.hasFinished || car.hasExploded) return;
        this.blockedTime = car.blocked ? this.blockedTime + dt : 0;
        if (car.blocked) car.aiBoost = false;
        this.timer += dt;
        if (this.timer >= REACTION) {
            this.timer -= REACTION;
            this.makeDecision();
        }
    }

    wantsBoost(player) {
        const car = this.car;
        if (car.rocketFuel <= 0 || car.temperature >= 90 || car.blocked) return false;
        const remaining = car.y - car.game.finishLineY;
        if (remaining < SPRINT_DISTANCE) return true;

        // Short bursts preserve speed and leave fuel and cooling time for the finish.
        const pace = 4 + 96 * remaining / (car.game.startY - car.game.finishLineY);
        const chasing = !player.hasExploded && player.y < car.y;
        const budget = car.rocketFuel - pace + (chasing ? 3 : 0);
        return car.isBoosting
            ? car.getSpeed() < this.burstSpeed && budget > -9 && car.temperature < 78
            : car.getSpeed() < 395 && budget >= -0.5 && car.temperature < 54;
    }

    tryPass(player) {
        const car = this.car;
        const game = car.game;
        // A successful block costs time. Don't burn NOS or force a pass through traffic.
        if (this.blockedTime < 0.3) return;
        const left = player.x - car.width - 8;
        const right = player.x + player.width + 8;
        const open = x => x >= game.roadX + 6 && x + car.width <= game.roadX + game.roadWidth - 6 &&
            !game.trafficCars.some(t => !t.exploded && t.y < car.y + car.height && t.y + t.h > car.y - 240 &&
                t.x < x + car.width + 5 && t.x + t.w > x - 5);
        const leftOpen = open(left);
        const rightOpen = open(right);
        if (leftOpen || rightOpen) {
            this.targetX = leftOpen && (!rightOpen || car.x < player.x) ? left : right;
            car.aiSteer = Math.sign(this.targetX - car.x);
        }
    }

    nearbyTraffic() {
        const car = this.car;
        const game = car.game;
        // Half extents include both vehicles' collision boxes plus a clearance
        // margin. Track each row of cross traffic at its own crossing point.
        const hazards = [];
        for (const t of game.trafficCars) {
            if (t.exploded || t.y + t.h < car.y - 760 || t.y > car.y + car.height + 40) continue;
            hazards.push({ x: t.x + t.w / 2, y: t.y + t.h / 2, vx: 0,
                vy: t.isBraking ? 0 : -t.speed, halfX: 34, halfY: 74 });
        }
        for (const s of game.sideStreets) {
            if (s.y + s.h < car.y - 760 || s.y > car.y + car.height) continue;
            for (const t of s.crossCars) {
                if (!t.exploded) hazards.push({ x: t.x, y: t.y, vx: t.dir * t.speed, vy: 0, halfX: 49, halfY: 55 });
            }
        }
        return hazards;
    }

    makeDecision() {
        const car = this.car;
        const game = car.game;
        const player = game.car1;
        car.aiBrake = false;
        car.aiAccelerate = true;
        car.aiBoost = false;
        car.aiSteer = 0;

        if (car.blocked) {
            this.tryPass(player);
            return;
        }

        const hazards = this.nearbyTraffic();
        const gap = player.y - car.y;
        // Cover an approaching player only when there's room to get fully ahead.
        const defend = !player.hasExploded && gap > car.height + 12 && gap < 300 &&
            -player.velocity.y > car.getSpeed() + 25;
        const lane = game.roadWidth / 4;
        let best = Infinity;
        let target = this.targetX;
        // Try the fastest line first. Lift or brake if every path is risky.
        const modes = this.wantsBoost(player) ? WITH_BOOST : WITHOUT_BOOST;
        for (const mode of modes) {
            if (best < 100) break;
            this.predictSpeed(mode);
            // Four lane centers and the three spaces between them. A small
            // change penalty prevents weaving between equally safe choices.
            for (let i = 1; i <= 7; i++) {
                const x = game.roadX + lane * i / 2 - car.width / 2;
                const cost = Math.abs(x - car.x) * 0.18 + (Math.abs(x - this.targetX) > 5 ? 9 : 0) +
                    (i % 2 ? 0 : 4) + (defend ? Math.abs(player.x - x) * 0.6 : 0) +
                    this.pathRisk(x, hazards, player) + (mode === 'brake' ? 90 : 0);
                if (cost < best) {
                    best = cost;
                    target = x;
                    car.aiBoost = mode === 'boost';
                    car.aiBrake = mode === 'brake';
                }
            }
        }
        this.targetX = target;
        car.aiSteer = steerTo(car, car.x, car.velocity.x, target);
        car.aiAccelerate = !car.aiBrake;
    }

    // Forecast once per throttle choice, then reuse it across all seven paths.
    predictSpeed(mode) {
        const car = this.car;
        let speed = car.getSpeed();
        let y = car.y + car.height / 2;
        const sprint = car.y - car.game.finishLineY < SPRINT_DISTANCE;
        let boost = mode === 'boost';
        for (let i = 0; i < HORIZON; i++) {
            const elapsed = i * STEP;
            const brake = mode === 'brake' && elapsed < 1 / 3;
            if (car.rocketFuel <= elapsed * car.rocketConsumption ||
                car.temperature + elapsed * car.heatBuildupRate >= (sprint ? 90 : 78) ||
                (!sprint && speed >= this.burstSpeed)) boost = false;
            speed = nextSpeed(car, speed, STEP, !brake, brake, boost);
            y -= speed * STEP;
            this.speeds[i] = speed;
            this.positions[i] = y;
        }
    }

    pathRisk(target, hazards, player) {
        const car = this.car;
        let x = car.x, vx = car.velocity.x;
        let risk = 0;
        let steer = 0;
        for (let i = 0; i < HORIZON; i++) {
            const t = (i + 1) * STEP;
            // Hold each steering decision for five ticks, checking the gaps between them.
            if (i % DECISION_TICKS === 0) steer = steerTo(car, x, vx, target);
            vx = nextLateralSpeed(car, vx, this.speeds[i], steer, STEP);
            x += vx * STEP;
            const y = this.positions[i];
            for (const h of hazards) {
                if (Math.abs(h.y + h.vy * t - y) > h.halfY) continue;
                const clearance = Math.abs(h.x + h.vx * t - (x + car.width / 2)) - h.halfX;
                // Reject collisions before weighing comfort or lane preference.
                if (clearance < 0) return 1000 + (HORIZON - i) * 20 - clearance;
                risk = Math.max(risk, 2 * (18 - clearance));
            }
            // Prefer getting around a slower player before reaching their bumper.
            if (!player.hasExploded && player.y <= car.y &&
                Math.abs(player.y + player.height / 2 + player.velocity.y * t - y) < car.height + 10 &&
                Math.abs(player.x - x) < car.width + 10) risk = Math.max(risk, 80);
        }
        return risk;
    }
}
