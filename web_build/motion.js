import { FRICTION, DRAG, clamp } from './utils.js?v=7';

export const PHYSICS_STEP = 1 / 60;

// Used by both racers and by the rival's short look ahead. Speeds here are
// positive in the direction of the finish line, which is up the screen.
export function nextSpeed(car, speed, dt, throttle, brake, boost) {
    const thrust = (throttle && !brake ? car.baseAcceleration : 0) + (boost ? car.rocketBoostPower : 0);
    speed += thrust * dt;
    if (brake) speed = Math.max(0, speed - car.brakeDeceleration * dt);
    speed *= throttle || boost || brake ? FRICTION * DRAG : 0.986;

    if (boost) return Math.min(speed, car.boostMaxSpeed);
    // Bleed excess speed gradually when the driver lets go of NOS.
    return speed - Math.max(0, speed - car.maxSpeed) * Math.min(1, dt * 4.5);
}

export function nextLateralSpeed(car, vx, speed, steer, dt) {
    if (steer === 0) {
        vx *= 0.82;
        return Math.abs(vx) < 2 ? 0 : vx;
    }
    const authority = clamp(speed / 90, 0.25, 1);
    return clamp(vx + steer * car.steerPower * authority * dt, -car.maxSteerSpeed, car.maxSteerSpeed);
}
