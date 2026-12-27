import test from 'node:test';
import assert from 'node:assert/strict';
import { nextLateralSpeed, PHYSICS_STEP as dt } from '../web_build/motion.js';
import { RenderScale } from '../web_build/three/race-view.js';
import { tunnelTravel, tunnelBend } from '../web_build/tunnel-motion.js';

for (const rocket of [false,true]) {
    const level = rocket ? 'Alien NOS' : 'W 49th';
    const car = rocket
        ? { steerPower:5800, maxSteerSpeed:595, flight:{locked:true} }
        : { steerPower:1800, maxSteerSpeed:290 };
    car.game = {car1:car};
    const step = (vx, steer) => nextLateralSpeed(car, vx, 900, steer, dt);

    test(`${level} settles on release without sliding into another lane`, () => {
        for (const dir of [-1,1]) {
            let vx = 0, drift = 0;
            for (let i=0; i<24; i++) vx = step(vx, dir);
            assert.equal(vx, dir*car.maxSteerSpeed);
            for (let i=0; i<30; i++) {
                vx = step(vx, 0);
                drift += vx*dt;
            }
            assert.equal(vx, 0);
            assert.ok(dir*drift > 0 && dir*drift < (rocket ? 33 : 14));
        }
    });

    test(`${level} reverses within 100 ms without exceeding the steering cap`, () => {
        for (const dir of [-1,1]) {
            let vx = -dir*car.maxSteerSpeed;
            for (let i=0; i<6; i++) vx = step(vx, dir);
            assert.ok(vx*dir > 0);
            for (let i=0; i<20; i++) vx = step(vx, dir);
            assert.equal(vx, dir*car.maxSteerSpeed);
        }
    });
}

test('All three flybys move more slowly and freeze in reduced motion', () => {
    assert.equal(tunnelBend(.5,true),0);
    assert.ok(Math.abs(tunnelBend(1,false)) < 1e-6);
    for (let stage=0; stage<3; stage++) {
        const previous = 2.65 + stage*.36;
        const travel = tunnelTravel(1,stage,false);
        assert.ok(travel > previous*.7 && travel < previous*.8);
        assert.equal(tunnelTravel(0,stage,true), tunnelTravel(1,stage,true));
    }
});

test('Scale ignores stalls, drops under sustained load and recovers gradually', () => {
    const controller = new RenderScale();
    let t = 0;
    const frames = (n,ms) => {
        for (let i=0; i<n; i++) controller.update(t+=ms);
        return controller.scale;
    };
    assert.equal(frames(1,500),1);
    assert.equal(frames(45,16.67),1);
    assert.equal(frames(45,30),.875);
    assert.equal(frames(90,30),.75);
    assert.equal(frames(45,16.67),.75);
    assert.equal(frames(45*15,16.67),1);
});
