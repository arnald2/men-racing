import test from 'node:test';
import assert from 'node:assert/strict';
import { createCourse, dragSpeed, equipRocket, updateRocket, updateTimeRun, racerAt, eraAt, laneOffset, visibleHazard,
    yearsAgo, ERAS, PORTALS, PIXELS_PER_METER, DRAG_CAR_WIDTH, HAZARD_HALF_WIDTH, RUN_METERS,
    previewHazard, SIGHT_DISTANCE, hazardAt } from '../web_build/time-course.js';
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

test('Okeechobee reaches 200 mph in a quarter second while NOS stays off', () => {
    const car = setup();
    for (let i = 0; i < 15; i++) tick(car);
    assert.ok(car.getSpeed() * .24 >= 200);
    assert.ok(car.y < 500);
    assert.equal(car.isBoosting, false);
});

test('The rival trades the lead and stays alongside until the rocket fires', () => {
    const car = setup();
    const rival = { isAI: true, speed: 0, y: car.y, getSpeed() { return this.speed; } };
    const gaps = [];
    while (!car.flight.locked && car.flight.elapsed < 5) {
        tick(car);
        rival.speed = dragSpeed(rival, dt, car.flight);
        rival.y -= rival.speed * dt;
        if (!car.flight.locked) gaps.push((rival.y - car.y) / PIXELS_PER_METER);
    }
    assert.ok(car.flight.locked);
    assert.ok(Math.min(...gaps) < -.5 && Math.max(...gaps) > .5);
    assert.ok(gaps.every(gap => Math.abs(gap) < 3));
    assert.ok(car.speed > rival.speed * 1.6);
});

test('Early, held and buffered Shift cough immediately without giving a normal boost', () => {
    for (const [tap, held] of [[true, false], [false, true], [false, false]]) {
        const car = setup();
        for (let n = 0; n < 60; n++) tick(car);
        const speed = car.speed;
        car.flight.tapped = tap;
        tick(car, !tap);
        assert.equal(car.flight.puffAt, car.flight.elapsed);
        assert.ok(car.speed < speed);
        for (let n = 0; n < 105; n++) {
            tick(car, held);
            assert.ok(!car.isBoosting && car.flight.misfireAt === null);
            assert.equal(car.flight.meters, 0);
        }
        launch(car, held);
        assert.ok(car.flight.elapsed >= 3.76 && car.flight.elapsed < 3.81);
    }
});

test('An unattended run coughs three times, pauses and ignites even with the brakes held', () => {
    for (const brake of [false, true]) {
        const car = setup();
        const puffs = new Set();
        for (let i = 0; i < 480 && !car.flight.locked; i++) {
            tick(car, false, brake);
            if (Number.isFinite(car.flight.puffAt)) puffs.add(car.flight.puffAt);
            assert.equal(car.isBoosting, car.flight.locked);
        }
        assert.equal(puffs.size, 3);
        assert.ok(car.flight.misfireAt >= 3.9);
        assert.ok(car.flight.elapsed - car.flight.puffAt > .5);
        assert.ok(car.flight.locked && car.flight.elapsed >= 4.86 && car.flight.elapsed < 4.91);
    }
});

test('An armed tap sputters, then ignites once even if the driver repeatedly presses Shift', () => {
    const car = setup();
    for (let i = 0; i < 190; i++) tick(car);
    tick(car, true);
    const first = car.flight.misfireAt;
    assert.equal(car.flight.puffAt, first);
    for (let i = 0; i < 57; i++) {
        tick(car, i % 2 === 0);
        assert.ok(!car.isBoosting && !car.flight.locked);
        assert.equal(car.flight.meters, 0);
        assert.ok(car.speed <= 1080);
    }
    tick(car);
    assert.ok(car.isBoosting && car.flight.locked);
    assert.equal(car.flight.misfireAt, first);
    assert.equal(car.flight.originY, car.y + car.speed * dt);
    assert.equal(car.game.finishLineY, car.flight.originY - RUN_METERS * PIXELS_PER_METER);
    assert.ok(car.flight.meters > 0 && car.flight.meters < 1.6);
});

test('After launch neither brakes nor Shift interrupt thrust or add heat', () => {
    const car = setup();
    car.game.timeCourse.hazards = [];
    launch(car);
    assert.ok(car.speed * .24 > 420);
    for (let i = 0; i < 125; i++) {
        const speed = car.speed;
        tick(car, i % 3 === 0, i % 2 === 0);
        assert.ok(car.speed >= speed && car.isBoosting && !car.isBraking);
        assert.equal(car.temperature, 0);
    }
    assert.ok(car.speed > 2100);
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
    for (let frame = 0; frame < 210 && car.flight.meters < PORTALS[0].at; frame++) {
        assert.equal(car.game.car2, rival);
        tick(car);
    }
    assert.equal(car.game.car2, null);
    assert.equal(car.game.aiDriver, null);
    assert.equal(car.game.winner, undefined);
});

test('Three seconds per wormhole preserve the pace between obstacles and the final surge', () => {
    const car = setup();
    const hazards = car.game.timeCourse.hazards;
    const last = hazards.at(-1).meters;
    car.game.timeCourse.hazards = [];
    launch(car);
    const ignition = car.flight.elapsed;
    const transit = PORTALS.map(() => 0);
    const mph = [];
    let beforeSurge;
    for (let frame = 0; frame < 1800 && !car.hasFinished; frame++) {
        const previousSpeed = car.speed;
        const m = car.flight.meters;
        const i = PORTALS.findIndex(era => m >= era.opensAt && m < era.at);
        if (i >= 0) transit[i] += dt;
        tick(car);
        if (car.flight.meters >= hazards[mph.length]?.meters) mph.push(car.speed * .24);
        assert.ok(car.speed > previousSpeed);
        if (car.flight.meters <= last) beforeSurge = car.speed;
    }
    assert.equal(car.hasFinished, true);
    for (const time of transit) assert.ok(time > 2.8 && time < 3.3);
    assert.ok(car.flight.elapsed - ignition < 22);
    // Check the actual pace of every crossing, independent of tunnel length.
    const target = [565,585,605,625,753,773,794,815,836,980,1003,1025,1049,1072];
    assert.equal(mph.length, target.length);
    assert.ok(mph.every((speed,i) => Math.abs(speed - target[i]) < 3));
    assert.ok(car.speed > beforeSurge * 1.35);
});

test('Each crossing has one big obstacle, two clear lanes and time to steer', () => {
    const rows = new Map();
    for (const h of createCourse().hazards) {
        assert.equal(h.kind, ERAS[eraAt(h.meters)].hazard);
        assert.ok(PORTALS.every(g => Math.abs(g.at - h.meters) >= 100));
        assert.ok(PORTALS.every(g => h.meters < g.opensAt || h.meters > g.at));
        if (!rows.has(h.meters)) rows.set(h.meters, []);
        rows.get(h.meters).push(h);
    }
    let last = 0;
    for (const [m, lanes] of rows) {
        assert.ok(m - last >= 90);
        assert.equal(lanes.length, 1);
        const exits = [0, 1, 2, 3].filter(i =>
            Math.abs(laneOffset(i) - laneOffset(lanes[0].lane)) >= lanes[0].halfWidth + DRAG_CAR_WIDTH / 2);
        assert.equal(exits.length, 2);
        last = m;
    }
});

test('Carriages and dinosaurs advance at different speeds while the stars stay put', () => {
    const { hazards } = createCourse();
    const carts = hazards.filter(h => h.kind === 'carriage');
    const dinos = hazards.filter(h => h.kind === 'dinosaur');
    assert.deepEqual(carts.map(h => h.burning), [false, true, false, true]);
    assert.deepEqual(new Set(dinos.map(h => h.species)), new Set(['rex', 'triceratops', 'sauropod']));
    assert.ok(Math.max(...dinos.map(h => h.pace)) < Math.min(...carts.map(h => h.pace)));
    for (const h of hazards) {
        const a = hazardAt(h, h.meters - 160);
        const b = hazardAt(h, h.meters - 60);
        const moved = 100 + b.gap - a.gap;
        assert.equal(hazardAt(h, h.meters).x, laneOffset(h.lane));
        if (h.kind === 'star') {
            assert.equal(moved, 0);
            assert.equal(a.x, b.x);
        } else {
            assert.ok(moved > 0 && moved < 100);
            assert.notEqual(a.x, b.x);
        }
    }
});

test('Dinosaurs cross both ways and can clip a car that cuts back too soon', () => {
    const crossings = createCourse().hazards.filter(h => h.crossing);
    assert.deepEqual(new Set(crossings.map(h => h.crossing)), new Set([-1, 1]));
    for (const h of crossings) {
        const entry = hazardAt(h, h.meters - 215);
        assert.equal(Math.sign(entry.x), -h.crossing);
        assert.ok(Math.abs(entry.x) > 170);
        for (const cutBack of [false, true]) {
            const car = setup();
            launch(car);
            car.flight.meters = h.meters;
            car.y = car.flight.originY - (h.meters + 8) * PIXELS_PER_METER;
            const clear = h.halfWidth + car.width / 2 + 2;
            car.prevX = 640 + laneOffset(h.lane) - h.crossing * clear - car.width / 2;
            car.x = car.prevX + (cutBack ? 12 * h.crossing : 0);
            updateTimeRun(car.game);
            assert.equal(!!car.hasExploded, cutBack);
            assert.equal(car.flight.species, cutBack ? h.species : undefined);
        }
    }
});

test('The nearest obstacle keeps its brackets until it passes the bumper', () => {
    const course = createCourse();
    for (const h of course.hazards) {
        const era = ERAS[eraAt(h.meters)];
        for (const distance of [80, 20, 0, -6]) {
            assert.equal(visibleHazard(course, era, h.meters - distance), h);
        }
        assert.notEqual(visibleHazard(course, era, h.meters + 10), h);
    }
});

test('A distant preview becomes the next threat without disappearing or crossing eras', () => {
    const course = createCourse();
    for (const era of PORTALS) {
        const objects = course.hazards.filter(h => h.kind === era.hazard);
        assert.equal(visibleHazard(course, era, objects[0].meters - SIGHT_DISTANCE - 1), undefined);
        for (const [i, h] of objects.entries()) {
            const next = objects[i+1];
            if (!next) {
                assert.equal(previewHazard(course, h, h.meters), undefined);
                continue;
            }
            // The previous row must clear the bumper before a third one enters.
            const firstSight = Math.max(next.meters - SIGHT_DISTANCE, i ? objects[i-1].meters + 9 : 0);
            assert.ok(firstSight < h.meters - 110);
            const previous = visibleHazard(course, era, firstSight - 1);
            assert.notEqual(previewHazard(course, previous, firstSight - 1), next);
            for (let m=firstSight; m<h.meters+9; m++) {
                const active = visibleHazard(course,era,m);
                assert.equal(active,h);
                assert.equal(previewHazard(course,active,m),next);
            }
            assert.equal(visibleHazard(course,era,h.meters+9),next);
        }
    }
});

test('Crossing any obstructed lane is fatal even when a step skips past the obstacle', () => {
    for (const h of createCourse().hazards) {
        const car = setup();
        launch(car);
        car.flight.meters = h.meters - 0.25;
        car.y = car.flight.originY - (h.meters + 1.75) * PIXELS_PER_METER;
        car.prevX = 640 + laneOffset(h.lane) + h.halfWidth - 2;
        car.x = car.prevX + 6;
        updateTimeRun(car.game);
        assert.equal(car.reason, 'CRASH');
        assert.equal(car.flight.hit, h.kind);
        assert.equal(car.flight.species, h.species);
        assert.equal(car.flight.burning, h.burning);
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

test('A driver reacting after 250 ms can still finish as the time to dodge shrinks', () => {
    const car = setup();
    launch(car);
    const rows = [...new Set(car.game.timeCourse.hazards.map(h => h.meters))];
    const route = [2, 1, 0, 2, 1, 2, 3, 1, 2, 1, 2, 3, 1, 2];
    let seen = -1, firstFrame;
    const windows = {carriage: [], dinosaur: [], star: []};
    for (let frame = 0; frame < 1800 && !car.hasFinished; frame++) {
        const i = rows.findIndex(m => m > car.flight.meters);
        const h = car.game.timeCourse.hazards[i];
        const visible = visibleHazard(car.game.timeCourse, ERAS[eraAt(car.flight.meters)], car.flight.meters);
        if (h && h === visible && i !== seen) {
            firstFrame = frame;
            seen = i;
        }
        const target = 640 + laneOffset(route[i]);
        const dx = target - car.x - car.width / 2 - (car.vx || 0) * 0.07;
        const steer = seen === i && (frame - firstFrame) * dt >= .25 && Math.abs(dx) > 9 ? Math.sign(dx) : 0;
        tick(car, false, false, steer);
        assert.ok(!car.hasExploded, 'hit obstacle ' + i);
        if (h && car.flight.meters >= rows[i]) windows[h.kind].push((frame - firstFrame) * dt);
    }
    assert.equal(car.game.winner, car.game.playerDriver);
    const mean = times => times.reduce((a, b) => a + b, 0) / times.length;
    assert.ok(mean(windows.carriage) > mean(windows.dinosaur) + .25);
    assert.ok(mean(windows.dinosaur) > mean(windows.star) + .15);
    // Leave half a second for the tightest dodge, including the driver's reaction.
    const tightest = Math.min(...windows.star);
    assert.ok(tightest >= .5 && tightest <= .55);
    assert.ok(car.speed * .24 > 1500);
});

test('The knight passes through gaps and all dinosaurs are traffic', () => {
    const course = createCourse();
    assert.deepEqual(PORTALS.map(e => e.hazard), ['carriage', 'dinosaur', 'star']);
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
