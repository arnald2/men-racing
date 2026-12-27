import test from 'node:test';
import assert from 'node:assert/strict';
import { ChaseRig, centerX, centerZ, roadX, roadZ } from '../web_build/three/camera.js';
import { Group, Matrix4, Vector3 } from '../web_build/vendor/three/three.module.min.js';
import { tailpipes } from '../web_build/three/cars.js?v=39';
import { exhaust } from '../web_build/three/exhaust.js';
import { PIXELS_PER_METER } from '../web_build/time-course.js';

function startingGrid() {
    const game = {
        car1: { x:560, y:600, width:44, height:82, steerAngle:0, getSpeed:()=>0 },
        startY:600, countdownTime:3, boostAge:Infinity, reducedMotion:{matches:false}
    };
    const rig = new ChaseRig();
    rig.reset(game);
    return { game, rig };
}

test('3D world and simulation use the same lane centres and finish line', () => {
    const {game} = startingGrid();
    assert.equal(roadX(640),0);
    assert.equal(roadZ(game,600-600*PIXELS_PER_METER),-600);
    assert.equal(centerX(game.car1),-2.9);
    const traffic = {x:619,y:-340,w:42,h:80};
    assert.equal(centerX(traffic),0);
    assert.equal(centerZ(game,traffic),-45);
    assert.equal(centerZ(game,game.car1),2.05);
});

test('Countdown and first launch without NOS produce finite camera and HUD positions', () => {
    const {game,rig} = startingGrid();
    for (let i=0;i<=180;i++) {
        game.countdownTime=3-i/60;
        rig.update(game,1/60);
        const z=roadZ(game,game.car1.y+game.car1.height);
        const player=rig.project(centerX(game.car1),0,z);
        const rival=rig.project(2.9,0,z);
        assert.ok(player.x>120 && rival.x<1160 && player.x<rival.x);
        assert.ok(player.y>550 && player.y<650);
        assert.ok(rig.project(0,0,z-4.1).y < player.y-64);
    }
});

test('A full-speed weave during boost keeps the player and heat warning on screen', () => {
    const {game,rig} = startingGrid();
    const car=game.car1;
    game.countdownTime=0;
    car.getSpeed=()=>888;
    for (const dir of [1,-1,1]) {
        car.steerAngle=dir;
        car.isBoosting=true;
        for(let frame=0;frame<75;frame++) {
            game.boostAge=frame/60;
            car.x=Math.max(476,Math.min(760,car.x+dir*290/60));
            car.y-=car.getSpeed()/60;
            rig.update(game,1/60);
            const z=roadZ(game,car.y+car.height);
            const p=rig.project(centerX(car),0,z);
            assert.ok(p.x>132 && p.x<1148 && p.y+86<720);
            assert.ok(rig.project(-2,0,z-12).x < rig.project(2,0,z-12).x);
        }
    }
    assert.ok(rig.camera.fov>64);
    car.blocked=true;
    for(let i=0;i<90;i++) rig.update(game,1/60);
    assert.ok(rig.boost<.01);
});

test('Reduced motion skips the countdown sweep, steering roll and NOS zoom', () => {
    const {game,rig} = startingGrid();
    game.reducedMotion.matches=true;
    rig.reset(game);
    const initial=rig.camera.matrixWorld.toArray();
    const fov=rig.camera.fov;
    game.countdownTime=0;
    game.car1.isBoosting=true;
    game.car1.getSpeed=()=>800;
    game.car1.steerAngle=.93;
    game.boostAge=.18;
    rig.update(game,1/60);
    assert.deepEqual(rig.camera.matrixWorld.toArray(),initial);
    assert.equal(rig.camera.fov,fov);
});

test('All four jets stay on the pipes and point back through a turn and wheelie', () => {
    const chassis = new Group(), jets = exhaust();
    chassis.add(jets);
    const { offsets, y, z } = tailpipes;
    const positions = [-1,1].flatMap(side => offsets.map(x => side * x));
    assert.equal(jets.count, 4);
    for (const turn of [-.16, 0, .16]) {
        const pitch = .054;
        chassis.rotation.set(pitch, -turn, turn * .095, 'YXZ');
        jets.update({ isBoosting:true, visualTime:1 }, pitch, false);
        chassis.updateMatrixWorld();
        const direction = new Vector3(0,0,1).transformDirection(jets.matrixWorld);
        assert.ok(Math.abs(direction.y) < .001);
        assert.ok(direction.z > .98);
        assert.ok(Math.abs(direction.x + Math.sin(turn)) < .001);
        for (const [i, x] of positions.entries()) {
            const transform = new Matrix4();
            jets.getMatrixAt(i, transform);
            const origin = new Vector3().setFromMatrixPosition(transform).applyMatrix4(jets.matrixWorld);
            const mouth = new Vector3(x,y,z).applyMatrix4(chassis.matrixWorld);
            assert.ok(origin.distanceTo(mouth) < .002);
        }
    }
});

test('Exhaust respects reduced motion, release, blocking and crashes', () => {
    const jets = exhaust(), car = { isBoosting:true, visualTime:2 };
    jets.update(car, 0, false);
    assert.ok(jets.visible);
    assert.equal(jets.material.uniforms.clock.value, 2);
    jets.update(car, 0, true);
    assert.ok(jets.visible);
    assert.equal(jets.material.uniforms.clock.value, 0);
    for (const state of [{ isBoosting:false }, { blocked:true }, { hasExploded:true }]) {
        jets.update({ ...car, ...state }, 0, false);
        assert.equal(jets.visible, false);
    }
});
