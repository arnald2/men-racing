import test from 'node:test';
import assert from 'node:assert/strict';
import { AIController } from '../web_build/ai.js';
import { PHYSICS_STEP, STREET_ACCELERATION, cruiseSpeed, nextSpeed, nextLateralSpeed } from '../web_build/motion.js';

function setup() {
    const player = { x: 560, y: 1200, width: 44, height: 82, velocity: { x: 0, y: 0 } };
    const game = {
        car1: player, roadX: 470, roadWidth: 340, startY: 600, finishLineY: -12000,
        trafficCars: [], sideStreets: []
    };
    const car = {
        game, x: 660.5, y: 600, width: 44, height: 82, velocity: { x: 0, y: -400 },
        maxSpeed: 520, boostMaxSpeed: 880, baseAcceleration: STREET_ACCELERATION, brakeDeceleration: 1100,
        maxSteerSpeed: 290, steerPower: 1800, rocketBoostPower: 1250,
        temperature: 0, heatBuildupRate: 50,
        getSpeed() { return -this.velocity.y; }
    };
    const ai = new AIController(car);
    const tick = () => {
        ai.update(PHYSICS_STEP);
        const speed = nextSpeed(car, car.getSpeed(), PHYSICS_STEP, car.aiAccelerate, car.aiBrake, car.aiBoost);
        car.velocity.y = -speed;
        car.velocity.x = nextLateralSpeed(car, car.velocity.x, speed, car.aiSteer, PHYSICS_STEP);
        car.x += car.velocity.x * PHYSICS_STEP;
        car.y -= speed * PHYSICS_STEP;
    };
    return { ai, car, game, player, tick };
}

test('The rival avoids steering around stopped cars into moving cross traffic', () => {
    const { ai, car, game, tick } = setup();
    game.trafficCars = [661, 747].map(x => ({ x, y: 382, w: 42, h: 80, isBraking: true }));
    const cross = { x: 438, y: 307, speed: 150, dir: 1 };
    game.sideStreets = [{ y: 264, h: 148, crossCars: [cross] }];
    ai.makeDecision();
    for (let i = 0; i < 200; i++) {
        tick();
        cross.x += cross.dir * cross.speed * PHYSICS_STEP;
        for (const obstacle of game.trafficCars) {
            assert.ok(Math.abs(car.x + 22 - (obstacle.x + 21)) >= 23 || Math.abs(car.y + 41 - (obstacle.y + 40)) >= 61);
        }
        assert.ok(Math.abs(car.x + 22 - cross.x) >= 40 || Math.abs(car.y + 41 - cross.y) >= 44);
    }
    assert.ok(car.y + car.height < cross.y);
});

test('The rival brakes for a closed road and accelerates once a lane opens', () => {
    const { ai, car, game } = setup();
    game.trafficCars = [490, 532, 574, 616, 658, 700, 742].map(x =>
        ({ x, y: 340, w: 42, h: 80, isBraking: true }));
    ai.makeDecision();
    assert.equal(car.aiBrake, true);
    assert.equal(car.aiBoost, false);
    game.trafficCars.length = 0;
    ai.makeDecision();
    assert.equal(car.aiBrake, false);
    assert.equal(car.aiAccelerate, true);
});

test('The rival covers a closing player and gives space once alongside', () => {
    const { ai, car, player } = setup();
    player.y = car.y + 190;
    player.velocity.y = -610;
    ai.makeDecision();
    assert.ok(car.aiSteer < 0);
    player.y = car.y + 30;
    ai.makeDecision();
    assert.equal(car.aiSteer, 0);
});

test('The rival pulls out before catching a slower player', () => {
    const { ai, car, player } = setup();
    player.x = car.x;
    player.y = car.y - 200;
    player.velocity.y = -100;
    ai.makeDecision();
    assert.ok(Math.abs(ai.targetX - player.x) >= player.width);
});

test('The rival lets each NOS burst wear off and saves heat for a chase', () => {
    const { ai, car, player } = setup();
    car.velocity.y = -398;
    ai.makeDecision();
    assert.equal(car.aiBoost, true);
    car.isBoosting = true;
    car.velocity.y = -830;
    ai.makeDecision();
    assert.equal(car.aiBoost, false);

    car.isBoosting = false;
    car.velocity.y = -495;
    ai.makeDecision();
    assert.equal(car.aiBoost, false);
    car.velocity.y = -398;
    car.temperature = 38;
    ai.makeDecision();
    assert.equal(car.aiBoost, false);
    player.y = car.y - 200;
    ai.makeDecision();
    assert.equal(car.aiBoost, true);
});

test('NOS use respects heat and an actual block even in the final sprint', () => {
    const { ai, car, game } = setup();
    car.y = game.finishLineY + 900;
    ai.makeDecision();
    assert.equal(car.aiBoost, true);
    car.temperature = 91;
    ai.makeDecision();
    assert.equal(car.aiBoost, false);
    car.temperature = 0;
    ai.makeDecision();
    assert.equal(car.aiBoost, true);
    car.blocked = true;
    ai.makeDecision();
    assert.equal(car.aiBoost, false);
});

test('Flat-out cruising sustains 95 mph and NOS can still more than double it', () => {
    const { car } = setup();
    let speed = 0;
    for (let i=0; i<360; i++) speed = nextSpeed(car, speed, PHYSICS_STEP, true, false, false);
    assert.ok(Math.abs(speed - cruiseSpeed(car)) < 0.05);
    assert.equal(Math.floor(speed * 0.24), 95);
    const cruise = speed;
    for (let i=0; i<60; i++) speed = nextSpeed(car, speed, PHYSICS_STEP, true, false, true);
    assert.ok(speed > 2 * cruise);
});

test('Both drivers gain pace down W 49th and the rival still uses NOS at the faster cruise', () => {
    const { car, game, ai, player } = setup();
    game.level = 1;
    const start = cruiseSpeed(car);
    const boost = () => nextSpeed(car, 1100, PHYSICS_STEP, true, false, true);
    const launch = boost();
    car.y = game.finishLineY + 1500;
    const late = cruiseSpeed(car);
    assert.ok(late > start * 1.1);
    assert.ok(boost() > launch * 1.1);
    car.velocity.y = -late;
    assert.equal(ai.wantsBoost(player), true);
});
