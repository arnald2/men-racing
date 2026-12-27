import { FRICTION, DRAG, clamp } from './utils.js?v=7';

export const PHYSICS_STEP = 1 / 60;
export const STREET_ACCELERATION = 735;

// Both street racers pick up speed down the straight, including on gas.
// The rival uses this same multiplier in its traffic prediction.
function streetPace(car) {
    const game = car.game;
    if (game?.level !== 1) return 1;
    return 1 + .14 * clamp((game.startY - car.y) / (game.startY - game.finishLineY), 0, 1);
}

// Equilibrium speed under continuous gas, before the speed limiter.
export function cruiseSpeed(car) {
    const retained = FRICTION * DRAG;
    return Math.min(car.maxSpeed, car.baseAcceleration * streetPace(car) * PHYSICS_STEP * retained / (1 - retained));
}

// Used by both racers and by the rival's short look ahead. Speeds here are
// positive in the direction of the finish line, which is up the screen.
export function nextSpeed(car, speed, dt, throttle, brake, boost) {
    const thrust = (throttle && !brake ? car.baseAcceleration : 0) + (boost ? car.rocketBoostPower : 0);
    const pace = streetPace(car);
    speed += thrust * pace * dt;
    if (brake) speed = Math.max(0, speed - car.brakeDeceleration * dt);
    speed *= throttle || boost || brake ? FRICTION * DRAG : 0.986;

    if (boost) return Math.min(speed, car.boostMaxSpeed * pace);
    // Bleed excess speed gradually when the driver lets go of NOS.
    return speed - Math.max(0, speed - car.maxSpeed) * Math.min(1, dt * 4.5);
}

export function nextLateralSpeed(car, vx, speed, steer, dt) {
    // Keyboard steering is full lock or neutral. Settle sooner on release
    // and scrub lateral momentum when the player changes direction. The
    // rival uses proportional steering and predicts its own braking.
    const player = car.game?.car1 === car;
    const rocket = car.flight?.locked;
    if (steer === 0) {
        const retention = player ? (rocket ? .76 : .735) : .82;
        vx *= retention ** (dt / PHYSICS_STEP);
        return Math.abs(vx) < 2 ? 0 : vx;
    }
    const authority = clamp(speed / 90, 0.25, 1);
    const response = player ? (rocket ? 1.06 : 1.14) : 1;
    const change = steer * car.steerPower * authority * dt;
    if (player && steer * vx < 0) {
        // Spend the extra grip only on stopping, never on the new turn.
        const grip = rocket ? 1.45 : 1.75;
        vx += Math.sign(steer) * Math.min(Math.abs(vx), Math.abs(change) * (grip - response));
    }
    return clamp(vx + change * response, -car.maxSteerSpeed, car.maxSteerSpeed);
}
