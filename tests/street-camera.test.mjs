import test from 'node:test';
import assert from 'node:assert/strict';
import { StreetCamera, floorAt, scaleAt, depthAt, HORIZON, REAR } from '../web_build/street-camera.js';

test('Road strips and racers agree on the same projected depth', () => {
    for (const z of [-95, 0, 82, 365, 1000]) {
        const y = floorAt(scaleAt(z));
        assert.ok(y>HORIZON);
        assert.ok(Math.abs(depthAt(y)-z)<1e-8);
    }
    assert.equal(floorAt(1), REAR);
    assert.ok(floorAt(scaleAt(82)) < REAR-70, 'a blocking rival stays above the player');
});

test('Gas, NOS and releasing NOS preserve lane order and player height', () => {
    const view = new StreetCamera();
    const car = { width: 44, x: 600, getSpeed: () => 780 };
    let cruising;
    for (const boosting of [false, true, false]) {
        car.isBoosting = boosting;
        for (let frame=0; frame<90; frame++) {
            view.update(car,1/60,false);
            assert.equal(view.project(0,0).y, REAR);
            for (const z of [0, 220, 880]) {
                const { x, s } = view.project(-42.5,z);
                assert.ok(x>view.x(-85,s) && x<view.x(0,s));
            }
        }
        if (boosting) {
            assert.ok(view.boost>.98 && view.width<cruising);
        } else {
            assert.ok(view.boost<.01);
            cruising=view.width;
        }
    }
});

test('Blocking settles the boost effect and reduced motion keeps the view fixed', () => {
    const view = new StreetCamera();
    const car = { width:44, x:476, isBoosting:true, getSpeed:()=>770 };
    const stopped = view.project(-142,0);
    for (let frame=0; frame<100; frame++) view.update(car,1/60,true);
    assert.deepEqual(view.project(-142,0),stopped);
    car.blocked=true;
    for (let frame=0; frame<100; frame++) view.update(car,1/60,false);
    assert.ok(view.boost<.01);
    view.reset();
    assert.deepEqual(view.project(-142,0),stopped);
});
