// Rocket ignition starts the solo course. The timing of the first NOS
// attempt must not change the distance to the first obstacle.
export const PIXELS_PER_METER = 20;
// Each tunnel gets about three seconds of clear track. Successive tunnels
// cover more ground since the rocket is moving faster at each entrance.
export const ERAS = [
    { at: 0, name: 'OKEECHOBEE RD', color: '#4eeaff' },
    { opensAt: 0, at: 320, coast: 248, thrust: 200,
        name: 'MEDIEVAL FOREST', color: '#65ffc7', art: 'kingdom', hazard: 'carriage', racer: 'gallop',
        rows: [[132, .5, 3], [266, 2.5, 1], [398, 1.5, 0], [528, .5, 2]] },
    { opensAt: 873, at: 1320, coast: 372, thrust: 370,
        name: 'CRETACEOUS', color: '#ff9949', art: 'valley', hazard: 'rock', racer: 'pursuit',
        rows: [[143, 2.5, 1], [268, .5, 2], [393, 1.5, 3], [517, 2.5, 1], [640, .5, 2]] },
    { opensAt: 1972, at: 2520, coast: 460, thrust: 425,
        name: 'THE BIG BANG', color: '#efacff', art: 'genesis', hazard: 'star',
        rows: [[140, 2.5], [265, .5], [390, 1.5], [515, 2.5], [640, .5]] }
];
export const PORTALS = ERAS.slice(1);
export const EXIT_PHASE = .72;
const lastEra = ERAS.at(-1);
const LAST_STAR = lastEra.at + lastEra.rows.at(-1)[0];
export const RUN_METERS = LAST_STAR + 120;
const ACCELERATION_METERS = RUN_METERS - PORTALS.reduce((sum, gate) => sum + gate.coast, 0);
export const LANE_WIDTH = 85;
export const DRAG_CAR_WIDTH = 64;
export const HAZARD_HALF_WIDTH = 55;
export const laneOffset = i => (i - 1.5) * LANE_WIDTH;
export const eraAt = m => ERAS.findLastIndex(era => m >= era.at);

// Years before the start. Compress the gaps between eras inside the portals.
const clock = [
    [0, 0], [PORTALS[0].at, 626],
    [PORTALS[1].opensAt, 1500], [PORTALS[1].at, 66e6],
    [PORTALS[2].opensAt, 145e6], [PORTALS[2].at, 4.6e9], [RUN_METERS, 13.8e9]
];
export function yearsAgo(m) {
    for (let i = 1; i < clock.length; i++) {
        const [end, to] = clock[i];
        if (m > end) continue;
        const [start, from] = clock[i - 1];
        return from + (to - from) * (m - start) / (end - start);
    }
    return clock.at(-1)[1];
}

export function createCourse() {
    const hazards = [];
    const routes = { gallop: [], pursuit: [] };
    // A single wide object straddles two adjacent lanes. Give the local
    // racer an open lane at each crossing. The animal is safe to pass.
    for (const era of PORTALS) {
        for (const [offset, lane, passingLane] of era.rows) {
            const meters = era.at + offset;
            if (era.racer) routes[era.racer].push({ meters, x: laneOffset(passingLane) });
            hazards.push({ kind: era.hazard, lane, meters });
        }
    }
    return { hazards, routes, entryLanes: {} };
}

// Only the nearest object is an immediate threat. A second, much smaller
// silhouette follows it from the horizon, including through a tunnel exit.
export const SIGHT_DISTANCE = 260;
export function visibleHazard(course, era, meters) {
    return course.hazards.find(obj => obj.kind === era.hazard &&
        obj.meters > meters - 9 && obj.meters <= meters + SIGHT_DISTANCE);
}

export function previewHazard(course, current, meters) {
    if (!current) return;
    const next = course.hazards[course.hazards.indexOf(current) + 1];
    if (next?.kind === current.kind && next.meters <= meters + SIGHT_DISTANCE) return next;
}

function smooth(t) {
    t = Math.max(0, Math.min(1, t));
    return t * t * (3 - 2 * t);
}

// The local racer starts alongside, pulls ahead, then loses ground to the
// accelerating car. Steer between gaps using the racer's own world distance.
export function racerAt(course, era, meters) {
    if (!era.racer) return null;
    const route = course.routes[era.racer];
    const start = Math.max(0, meters - era.at);
    const remaining = route.at(-1).meters - meters;
    const lead = -4 + 21 * smooth(start / 175) - 45 * smooth(1 - remaining / 172)
        + 3 * Math.sin(start / 49);
    const distance = meters + lead;
    let x = route[0].x;
    for (let i = 1; i < route.length; i++) {
        const a = route[i-1], b = route[i];
        const turn = smooth((distance - a.meters - 10) / (b.meters - a.meters - 34));
        x = a.x + (b.x - a.x) * turn;
        if (distance < b.meters) break;
    }
    const entry = laneOffset(course.entryLanes[era.racer] ?? (era.racer === 'gallop' ? 3 : 0));
    x = entry + (x - entry) * smooth((start - 32) / 80);
    return { x, lead, distance, name: era.racer };
}

export const NOS_READY = 2.8;
const AUTO_START = 3.9;
const IGNITION_DELAY = .96;
const COUGHS = [0, .19, .43];

export function equipRocket(car) {
    car.alienRocket = true;
    car.flight = {
        elapsed: 0, meters: 0, locked: false, held: false, tapped: false,
        requested: false, misfireAt: null, puffAt: -Infinity
    };
}

// A short press between two ticks, a held key and the automatic starter
// all use the same igniter. Repeated presses cannot postpone ignition.
function tryIgnition(f, shift, dt) {
    const pressed = f.tapped || (shift && !f.held);
    f.tapped = false;
    f.held = shift;
    if (f.misfireAt === null) {
        if (pressed) {
            f.requested = true;
            if (f.elapsed - f.puffAt >= .18) f.puffAt = f.elapsed;
        }
        if (f.elapsed < (f.requested ? NOS_READY : AUTO_START)) return false;
        f.misfireAt = f.elapsed;
    }
    const age = f.elapsed - f.misfireAt;
    for (const at of COUGHS) {
        if (age >= at && age - dt < at && f.elapsed - f.puffAt >= .15) f.puffAt = f.elapsed;
    }
    return age >= IGNITION_DELAY;
}

// Both cars launch together. A short lead changes hands as the rival
// shifts gears, without a separate speed limiter slowing the rival down.
export function dragSpeed(car, dt, flight) {
    const { elapsed, puffAt } = flight;
    const pace = 860 + 220 * Math.min(1, elapsed / 4);
    const dip = Math.max(0, 1 - (elapsed - puffAt) / .14);
    const offset = car.isAI ? 59 * Math.cos(elapsed * 2.5) : -82 * dip;
    return Math.min(car.getSpeed() + dt * 4700, pace + offset);
}

export function updateRocket(car, dt, shift) {
    const f = car.flight;
    f.elapsed += dt;
    if (!f.locked && tryIgnition(f, shift, dt)) {
        f.locked = true;
        car.blocked = false;
        f.originY = car.y;
        car.game.finishLineY = car.y - RUN_METERS * PIXELS_PER_METER;
        car.steerPower = 5800;
        car.maxSteerSpeed = 595;
    }
    car.isAccelerating = true;
    car.isBoosting = f.locked;
    car.isBraking = false;
    if (!f.locked) return dragSpeed(car, dt, f);

    // Spread each portal's acceleration over the longer flight. Discount
    // the extra coasting distance to keep the speed at each dodge unchanged.
    let distance = f.meters, boost = 0;
    for (const gate of PORTALS) {
        const phase = Math.max(0, Math.min(1, (f.meters - gate.opensAt) / (gate.at - gate.opensAt)));
        distance -= phase * gate.coast;
        boost += smooth(phase) * gate.thrust;
    }
    const progress = distance / ACCELERATION_METERS;
    const surge = Math.max(0, (f.meters - LAST_STAR) / (RUN_METERS - LAST_STAR));
    const target = 2030 + progress * (1310 + 230 * progress) + boost + 2000 * surge * surge;
    return Math.min(target, Math.max(1800, car.getSpeed()) + dt * (2850 + 12000 * surge));
}

export function updateTimeRun(game) {
    const car = game.car1;
    const f = car.flight;
    if (!f.locked || car.hasExploded || car.hasFinished) return;
    const previous = f.meters;
    f.meters = (f.originY - car.y) / PIXELS_PER_METER;
    // The driver can change lanes inside the tunnel. Choose the racer's
    // side when the exit opens, then stick with it as the road comes closer.
    for (const era of PORTALS) {
        const reveal = era.opensAt + (era.at - era.opensAt) * EXIT_PHASE;
        if (era.racer && previous <= reveal && f.meters > reveal) {
            const left = car.x + car.width / 2 < game.roadX + game.roadWidth / 2;
            game.timeCourse.entryLanes[era.racer] = left ? 3 : 0;
        }
    }
    // The other driver stays in Hialeah and can't win a time run.
    if (game.car2 && f.meters >= PORTALS[0].at) {
        game.car2 = null;
        game.aiDriver = null;
    }
    // Sweep through each obstacle row at the front bumper. Interpolate lateral
    // position at the crossing even on a frame with multiple physics updates.
    for (const obj of game.timeCourse.hazards) {
        if (obj.meters <= previous || obj.meters > f.meters) continue;
        const t = (obj.meters - previous) / (f.meters - previous);
        const x = car.prevX + (car.x - car.prevX) * t + car.width / 2;
        const center = game.roadX + game.roadWidth / 2 + laneOffset(obj.lane);
        if (Math.abs(x - center) < HAZARD_HALF_WIDTH + car.width / 2) {
            f.hit = obj.kind;
            car.explode('CRASH');
            return;
        }
    }
    if (f.meters >= RUN_METERS) {
        car.hasFinished = true;
        game.endRace(game.playerDriver);
    }
}
