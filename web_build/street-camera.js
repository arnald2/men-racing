// World coordinates are the same pixels as the collision system. Rear tires
// sit on the ground plane. A car one length ahead clears the player's roof.
export const HORIZON = 254;
export const REAR = 588;
export const FOCAL = 258;
const WIDTH = 2.62;
export const scaleAt = z => FOCAL / (FOCAL + z);
export const floorAt = s => HORIZON + (REAR - HORIZON) * s;
export const depthAt = y => FOCAL * ((REAR - HORIZON) / (y - HORIZON) - 1);

export class StreetCamera {
    constructor() {
        this.reset();
    }

    reset() {
        this.boost = 0;
        this.speed = 0;
        this.shift = 0;
        this.width = WIDTH;
    }

    update(car, dt, reduced) {
        const speed = car.getSpeed();
        const throttle = Math.min(1, speed / 395);
        const target = !car.blocked && car.isBoosting ? Math.min(1, speed / 525) : 0;
        this.boost += (target - this.boost) * Math.min(1, dt * (target ? 10 : 5));
        this.speed = throttle;
        this.width = reduced ? WIDTH : WIDTH - 0.055 * throttle - 0.20 * this.boost;
        const center = car.x + car.width / 2 - 640;
        this.shift += ((reduced ? 0 : center * 0.5) - this.shift) * Math.min(1, dt * 6);
    }

    x(offset, s) {
        return 640 + (offset * this.width - this.shift) * s;
    }

    project(offset, z) {
        const s = scaleAt(Math.max(-FOCAL + 1, z));
        return { x: this.x(offset, s), y: floorAt(s), s };
    }
}
