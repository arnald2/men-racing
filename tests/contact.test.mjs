import test from 'node:test';
import assert from 'node:assert/strict';
import { resolveRacerContact } from '../web_build/contact.js';
import { AIController } from '../web_build/ai.js';

function car(x, y, vx = 0, vy = 0) {
    return { x, y, width: 44, height: 82, velocity: { x: vx, y: vy } };
}

function tick(a, b) {
    for (const c of [a, b]) {
        c.prevX = c.x;
        c.prevY = c.y;
        c.x += c.velocity.x / 60;
        c.y += c.velocity.y / 60;
    }
    resolveRacerContact(a, b);
}

for (const playerLeads of [true, false]) {
    test(`${playerLeads ? 'Player' : 'Rival'} can block a boosting car, brake and be passed on the side`, () => {
        const leader = car(560, 500, 0, -240);
        const follower = car(560, 584);
        const advance = () => playerLeads ? tick(leader, follower) : tick(follower, leader);
        for (let i = 0; i < 60; i++) {
            if (i === 30) leader.velocity.y = 0;
            follower.velocity.y = -880;
            advance();
            assert.equal(follower.blocked, true);
            assert.equal(follower.y, leader.y + leader.height);
            assert.equal(follower.velocity.y, leader.velocity.y);
            assert.equal(leader.x, 560);
            assert.equal(follower.x, 560);
        }

        follower.velocity.x = 240;
        for (let i = 0; i < 20; i++) {
            follower.velocity.y = -880;
            advance();
            if (follower.x < leader.x + leader.width) assert.equal(follower.y, leader.y + leader.height);
        }
        assert.ok(follower.y < leader.y);
        assert.equal(follower.blocked, false);
    });
}

test('Side contact at a curb preserves forward speed and leaves the stationary car in place', () => {
    const curb = car(476, 500);
    const passing = car(521, 512, -240, -420);
    tick(curb, passing);
    assert.equal(curb.x, 476);
    assert.equal(passing.x, 520);
    assert.deepEqual(passing.velocity, { x: 0, y: -420 });
});

test('A corner clips the bumper only if the leader moved across before the pass started', () => {
    const early = car(560, 500, 240);
    const back = car(605, 589, 0, -600);
    tick(early, back);
    assert.equal(back.y, 582);
    const late = car(560, 500, 240);
    const side = car(607, 583, 0, -600);
    tick(late, side);
    assert.equal(side.y, 573);
    assert.equal(late.x, 563);
});

test('Finished and wrecked cars no longer block racers', () => {
    for (const state of ['hasExploded', 'hasFinished']) {
        const leader = car(560, 500);
        leader[state] = true;
        const follower = car(560, 582, 0, -600);
        tick(leader, follower);
        assert.equal(follower.y, 572);
    }
});

test('A blocked AI waits, avoids the curb and traffic, then steers for the open side', () => {
    const rival = car(476, 582);
    rival.getSpeed = () => 0;
    rival.rocketFuel = 100;
    rival.temperature = 0;
    rival.game = {
        car1: car(476, 500), roadX: 470, roadWidth: 340, finishLineY: -12000,
        trafficCars: [], sideStreets: []
    };
    tick(rival.game.car1, rival);
    const ai = new AIController(rival);
    const step = n => { for (let i = 0; i < n; i++) ai.update(1 / 60); };
    step(15);
    assert.equal(rival.aiSteer, 0);
    assert.equal(rival.aiBoost, false);
    rival.game.trafficCars.push({ x: 546, y: 450, w: 42, h: 80 });
    step(15);
    assert.equal(rival.aiSteer, 0);
    rival.game.trafficCars.length = 0;
    step(5);
    assert.equal(rival.aiSteer, 1);
});
