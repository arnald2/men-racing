import test from 'node:test';
import assert from 'node:assert/strict';
import { engineHeat, HEAT_VISIBLE, HEAT_CRITICAL } from '../web_build/heat.js';

test('The body starts cold and gets progressively hotter through the release warning', () => {
    const car = { temperature: 0, maxTemperature: 100 };
    assert.equal(engineHeat(car), 0);
    car.temperature = HEAT_VISIBLE;
    assert.equal(engineHeat(car), 0);
    let previous = 0;
    while (++car.temperature <= car.maxTemperature) {
        const heat = engineHeat(car);
        assert.ok(heat > previous && heat <= 1);
        if (car.temperature === HEAT_CRITICAL) assert.equal(heat, .5);
        previous = heat;
    }
    assert.equal(previous, 1);
});

test('Releasing NOS leaves the glow until the body cools, with no glow after a crash or finish', () => {
    const car = { temperature: 92, maxTemperature: 100, isBoosting: true };
    const peak = engineHeat(car);
    car.isBoosting = false;
    assert.equal(engineHeat(car), peak);
    car.temperature = 68;
    assert.ok(engineHeat(car) > 0 && engineHeat(car) < peak);
    assert.equal(engineHeat({ ...car, hasExploded: true }), 0);
    assert.equal(engineHeat({ ...car, hasFinished: true }), 0);
    assert.equal(engineHeat({ ...car, alienRocket: true }), 0);
    car.temperature = 42;
    assert.equal(engineHeat(car), 0);
});
