import test from 'node:test';
import assert from 'node:assert/strict';
import { createCourse, equipRocket, updateRocket, updateTimeRun, racerAt, eraAt, laneOffset,
    yearsAgo, ERAS, PORTALS, PIXELS_PER_METER, RUN_METERS } from '../web_build/time-course.js';
import { nextLateralSpeed, PHYSICS_STEP as dt } from '../web_build/motion.js';

function setup() {
    const game = {
        timeCourse: createCourse(), roadX: 470, roadWidth: 340,
        playerDriver: {}, endRace(driver) { this.winner = driver; }
    };
    const car = game.car1 = {
        game, x: 560, y: 600, width: 44, speed: 0, temperature: 0,
        getSpeed() { return this.speed; },
        explode(reason) { this.hasExploded = true; this.reason = reason; }
    };
    equipRocket(car);
    return car;
}

function tick(car, shift = false, brake = false, steer = 0) {
    car.speed = updateRocket(car, dt, shift, brake);
    car.prevX = car.x;
    if (car.flight.locked) {
        car.vx = nextLateralSpeed(car, car.vx || 0, car.speed, steer, dt);
        car.x = Math.max(476, Math.min(760, car.x + car.vx * dt));
    }
    car.y -= car.speed * dt;
    updateTimeRun(car.game);
}

test('The first NOS shutoff launches the rocket, regardless of runway distance', () => {
    for (const frames of [1, 22, 55]) {
        const car = setup();
        for (let i = 0; i < frames; i++) tick(car, true);
        assert.equal(car.flight.locked, false);
        assert.equal(car.flight.meters, 0);
        const origin = car.y;
        tick(car);
        assert.equal(car.flight.locked, true);
        assert.equal(car.flight.originY, origin);
        assert.equal(car.game.finishLineY, origin - RUN_METERS * PIXELS_PER_METER);
        assert.ok(car.flight.meters > 0 && car.flight.meters < 1);
    }
});

test('A buffered tap, holding NOS, braking and doing nothing all lead to a malfunction', () => {
    for (const [tap, shift, brake, frames] of [
        [true, false, false, 2], [false, true, false, 74], [false, true, true, 2],
        [false, false, true, 110], [false, false, false, 155]
    ]) {
        const car = setup();
        car.flight.tapped = tap;
        for (let i = 0; i < frames; i++) tick(car, shift, brake);
        assert.equal(car.flight.locked, true);
    }
});

test('Releasing Shift during the automatic starter burst triggers immediate lock', () => {
    const car = setup();
    for (let i = 0; i < 105; i++) tick(car);
    assert.equal(car.flight.auto, true);
    tick(car, true);
    assert.equal(car.flight.locked, false);
    tick(car);
    assert.equal(car.flight.locked, true);
});

test('After launch neither brakes nor Shift interrupt thrust or add heat', () => {
    const car = setup();
    tick(car, true);
    tick(car);
    for (let i = 0; i < 125; i++) {
        const speed = car.speed;
        tick(car, i % 3 === 0, i % 2 === 0);
        assert.ok(car.speed >= speed && car.isBoosting && !car.isBraking);
        assert.equal(car.temperature, 0);
    }
    assert.ok(car.speed > 1500);
});

test('The timeline always moves farther into the past, ending at the Big Bang', () => {
    assert.deepEqual(ERAS.map(e => e.name), ['OKEECHOBEE RD', 'MEDIEVAL FOREST', 'CRETACEOUS', 'THE BIG BANG']);
    for (const gate of PORTALS) assert.equal(ERAS[eraAt(gate.at)], gate);
    for (let m = 1; m <= RUN_METERS; m++) assert.ok(yearsAgo(m) > yearsAgo(m - 1));
    assert.equal(yearsAgo(0), 0);
    assert.equal(yearsAgo(RUN_METERS), 13.8e9);
});

test('The rival stays on the street when the rocket leaves Hialeah', () => {
    const car = setup();
    const rival = car.game.car2 = {};
    car.game.aiDriver = {};
    tick(car, true);
    for (let frame = 0; frame < 60 && car.flight.meters < PORTALS[0].at; frame++) {
        assert.equal(car.game.car2, rival);
        tick(car);
    }
    assert.equal(car.game.car2, null);
    assert.equal(car.game.aiDriver, null);
    assert.equal(car.game.winner, undefined);
});

test('Each era gets faster and the final surge follows the last star', () => {
    const car = setup();
    const last = car.game.timeCourse.hazards.at(-1).meters;
    car.game.timeCourse.hazards = [];
    tick(car, true);
    let beforeSurge;
    for (let frame = 0; frame < 1800 && !car.hasFinished; frame++) {
        const previousSpeed = car.speed;
        tick(car);
        assert.ok(car.speed > previousSpeed);
        if (car.flight.meters <= last) beforeSurge = car.speed;
    }
    assert.equal(car.hasFinished, true);
    assert.ok(car.speed > beforeSurge * 1.35);
});

test('Obstacle rows leave two or more exits and space for the wormhole transitions', () => {
    const rows = new Map();
    for (const h of createCourse().hazards) {
        assert.equal(h.kind, ERAS[eraAt(h.meters)].hazard);
        assert.ok(PORTALS.every(g => Math.abs(g.at - h.meters) >= 100));
        assert.ok(PORTALS.every(g => h.meters < g.opensAt || h.meters > g.at));
        if (!rows.has(h.meters)) rows.set(h.meters, []);
        rows.get(h.meters).push(h.lane);
    }
    let last = 0;
    for (const [m, lanes] of rows) {
        assert.ok(m - last >= 90 && lanes.length <= 2);
        last = m;
    }
});

test('Crossing any obstructed lane is fatal even when a step skips past the obstacle', () => {
    for (const h of createCourse().hazards) {
        const car = setup();
        tick(car, true);
        tick(car);
        car.flight.meters = h.meters - 0.25;
        car.y = car.flight.originY - (h.meters + 1.75) * PIXELS_PER_METER;
        car.prevX = 640 + laneOffset(h.lane) - car.width / 2 + 41;
        car.x = car.prevX + 6;
        updateTimeRun(car.game);
        assert.equal(car.reason, 'CRASH');
        assert.equal(car.flight.hit, h.kind);
        assert.equal(car.game.winner, undefined);
    }
});

test('The solo course can be completed using steering at full rocket speed', () => {
    const car = setup();
    tick(car, true);
    const rows = [...new Set(car.game.timeCourse.hazards.map(h => h.meters))];
    const route = [2, 1, 0, 1, 2, 3, 1, 1, 2, 2, 3, 3, 2, 2, 1, 1, 0];
    for (let frame = 0; frame < 1800 && !car.hasFinished; frame++) {
        const i = rows.findIndex(m => m > car.flight.meters);
        const target = 640 + laneOffset(route[i]);
        const dx = target - car.x - car.width / 2 - (car.vx || 0) * 0.07;
        const steer = rows[i] - car.flight.meters < 88 && Math.abs(dx) > 9 ? Math.sign(dx) : 0;
        tick(car, false, false, steer);
        assert.ok(!car.hasExploded);
    }
    assert.equal(car.game.winner, car.game.playerDriver);
    assert.ok(car.speed > 2350);
});

test('The horse and T. rex race on the course and pass through open gaps', () => {
    const course = createCourse();
    assert.deepEqual(PORTALS.map(e => e.hazard), ['carriage', 'rock', 'star']);
    for (const era of PORTALS) {
        if (!era.racer) {
            assert.equal(racerAt(course, era, era.at), null);
            continue;
        }
        const route = course.routes[era.racer];
        let prev = -Infinity;
        for (let m = era.at; m <= route.at(-1).meters + 32; m++) {
            const r = racerAt(course, era, m);
            assert.ok(r.distance > prev && Math.abs(r.x) <= 128);
            for (const h of course.hazards) {
                if (h.meters > prev && h.meters <= r.distance && h.kind === era.hazard) {
                    assert.ok(Math.abs(laneOffset(h.lane) - r.x) >= 80);
                }
            }
            prev = r.distance;
        }
        assert.ok(racerAt(course, era, era.at + 170).lead > 0);
        assert.ok(racerAt(course, era, route.at(-1).meters).lead < 0);
    }
});
