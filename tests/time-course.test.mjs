import test from 'node:test';
import assert from 'node:assert/strict';
import { createCourse, equipRocket, updateRocket, updateTimeRun, racerAt, eraAt, laneOffset, visibleHazard,
    yearsAgo, ERAS, PORTALS, PIXELS_PER_METER, DRAG_CAR_WIDTH, HAZARD_HALF_WIDTH, RUN_METERS } from '../web_build/time-course.js';
import { nextLateralSpeed, PHYSICS_STEP as dt } from '../web_build/motion.js';

function setup() {
    const game = {
        timeCourse: createCourse(), roadX: 470, roadWidth: 340,
        playerDriver: {}, endRace(driver) { this.winner = driver; }
    };
    const car = game.car1 = {
        game, x: 640 + laneOffset(1) - DRAG_CAR_WIDTH / 2, y: 600, width: DRAG_CAR_WIDTH, speed: 0, temperature: 0,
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
        car.x = Math.max(476, Math.min(804 - car.width, car.x + car.vx * dt));
    }
    car.y -= car.speed * dt;
    updateTimeRun(car.game);
}

function launch(car, shift = false, brake = false) {
    for (let n = 0; n < 500 && !car.flight.locked; n++) tick(car, shift, brake);
    assert.ok(car.flight.locked);
}

test('Okeechobee reaches racing speed immediately on gas while NOS stays off', () => {
    const car = setup();
    for (let i = 0; i < 20; i++) tick(car);
    assert.ok(car.getSpeed() * .24 >= 145);
    assert.ok(car.y < 500);
    assert.equal(car.isBoosting, false);
});

test('The opening race lasts five seconds even if Shift is already held or tapped', () => {
    for (const [tap, shift, brake] of [[true,false,false], [false,true,false], [false,true,true]]) {
        const car = setup();
        car.flight.tapped = tap;
        for (let i = 0; i < 299; i++) {
            tick(car, shift, brake);
            assert.ok(!car.isBoosting && !car.flight.locked);
            assert.equal(car.flight.meters, 0);
        }
        tick(car, shift, brake);
        tick(car, shift, brake);
        assert.ok(car.isBoosting && !car.flight.auto);
        launch(car, shift, brake);
        assert.ok(car.flight.elapsed >= 6.1 && car.flight.elapsed < 6.9);
    }
});

test('With no input the starter fires once, then the engine sputters before lock', () => {
    for (const brake of [false, true]) {
        const car = setup();
        for (let n = 0; n < 374; n++) tick(car, false, brake);
        assert.equal(car.isBoosting, false);
        for (let n = 0; n < 3; n++) tick(car, false, brake);
        assert.ok(car.flight.auto && car.isBoosting);
        launch(car, false, brake);
        assert.ok(car.flight.elapsed >= 7.4 && car.flight.elapsed < 7.8);
    }
});

test('A fresh NOS tap fires immediately once ready. A second tap cannot cancel the cutoff', () => {
    const car = setup();
    for (let i = 0; i < 330; i++) tick(car);
    tick(car, true);
    assert.ok(car.isBoosting);
    for (let i = 0; i < 40; i++) tick(car);
    assert.ok(car.flight.cutoff && !car.isBoosting);
    const speed = car.speed;
    for (let i = 0; i < 22; i++) {
        tick(car, true);
        assert.ok(!car.isBoosting && !car.flight.locked);
        assert.equal(car.flight.meters, 0);
    }
    assert.ok(car.speed < speed);
    launch(car, true);
    assert.ok(car.flight.elapsed - car.flight.cutoff >= .6);
    assert.equal(car.flight.originY, car.y + car.speed * dt);
    assert.equal(car.game.finishLineY, car.flight.originY - RUN_METERS * PIXELS_PER_METER);
    assert.ok(car.flight.meters > 0 && car.flight.meters < 1);
});

test('After launch neither brakes nor Shift interrupt thrust or add heat', () => {
    const car = setup();
    launch(car);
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
    launch(car);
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
    launch(car);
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

test('Each crossing has one big obstacle, two clear lanes and time to steer', () => {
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
        assert.ok(m - last >= 90);
        assert.equal(lanes.length, 1);
        const exits = [0, 1, 2, 3].filter(i =>
            Math.abs(laneOffset(i) - laneOffset(lanes[0])) >= HAZARD_HALF_WIDTH + DRAG_CAR_WIDTH / 2);
        assert.equal(exits.length, 2);
        last = m;
    }
});

test('Only the nearest obstacle is shown until it clears the car', () => {
    const course = createCourse();
    for (const h of course.hazards) {
        const era = ERAS[eraAt(h.meters)];
        for (const distance of [80, 20, 0, -6]) {
            assert.equal(visibleHazard(course, era, h.meters - distance), h);
        }
        assert.notEqual(visibleHazard(course, era, h.meters + 10), h);
    }
});

test('Crossing any obstructed lane is fatal even when a step skips past the obstacle', () => {
    for (const h of createCourse().hazards) {
        const car = setup();
        launch(car);
        car.flight.meters = h.meters - 0.25;
        car.y = car.flight.originY - (h.meters + 1.75) * PIXELS_PER_METER;
        car.prevX = 640 + laneOffset(h.lane) + HAZARD_HALF_WIDTH - 2;
        car.x = car.prevX + 6;
        updateTimeRun(car.game);
        assert.equal(car.reason, 'CRASH');
        assert.equal(car.flight.hit, h.kind);
        assert.equal(car.game.winner, undefined);
    }
});

test('Both sides of a wide obstacle allow a clean pass just outside its edge', () => {
    for (const lane of [.5, 1.5, 2.5]) {
        for (const side of [-1, 1]) {
            const car = setup();
            launch(car);
            const h = car.game.timeCourse.hazards.find(obj => obj.lane === lane);
            const offset = HAZARD_HALF_WIDTH + car.width / 2 + 1;
            car.x = 640 + laneOffset(lane) + side * offset - car.width / 2;
            if (car.x < 476 || car.x > 804 - car.width) continue;
            car.prevX = car.x;
            car.flight.meters = h.meters - .5;
            car.y = car.flight.originY - h.meters * PIXELS_PER_METER;
            updateTimeRun(car.game);
            assert.ok(!car.hasExploded);
        }
    }
});

test('The solo course can be completed using steering at full rocket speed', () => {
    const car = setup();
    launch(car);
    const rows = [...new Set(car.game.timeCourse.hazards.map(h => h.meters))];
    const route = [2, 1, 0, 2, 1, 2, 1, 0, 2, 1, 2, 1, 2, 3];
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
                    assert.ok(Math.abs(laneOffset(h.lane) - r.x) >= HAZARD_HALF_WIDTH + 30);
                }
            }
            prev = r.distance;
        }
        assert.ok(racerAt(course, era, era.at + 170).lead > 0);
        assert.ok(racerAt(course, era, route.at(-1).meters).lead < 0);
    }
});
