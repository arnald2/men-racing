import test from 'node:test';
import assert from 'node:assert/strict';
import {
    createCourse, DRAG_CAR_WIDTH, hazardAt, laneOffset, PORTALS,
    previewHazard, SIGHT_DISTANCE, visibleHazard
} from '../web_build/time-course.js';
import {
    carDepth, flightCamera, flightX, hazardPose, HORIZON, project
} from '../web_build/three/flight-camera.js';

const close = (a, b) => assert.ok(Math.abs(a - b) < 1e-6, `${a} differs from ${b}`);

test('Alien NOS brackets match both edges of each collision at the front bumper', () => {
    const camera = flightCamera();
    for (const obj of createCourse().hazards) {
        const { ground, r } = hazardPose(camera, obj, obj.meters);
        for (const side of [-1, 1]) {
            const safeCenter = laneOffset(obj.lane) + side * (obj.halfWidth + DRAG_CAR_WIDTH / 2);
            const nearEdge = flightX(safeCenter) - side * flightX(DRAG_CAR_WIDTH / 2);
            close(ground.x + side * r, project(camera, nearEdge, 0, 0).x);
        }
    }
});

test('The perspective halves a hazard at 40 m and leaves all lanes on screen', () => {
    const camera = flightCamera();
    for (const obj of createCourse().hazards) {
        const at = gap => hazardPose(camera, obj, obj.meters - gap);
        close(at(40 / (1 - obj.pace)).r * 2, at(0).r);
        for (const gap of [0, 40, SIGHT_DISTANCE]) {
            const { ground, r } = at(gap);
            assert.ok(ground.x - r > 0 && ground.x + r < 1280);
            assert.ok(ground.y > HORIZON && ground.y < 720);
        }
    }
    for (const lane of [0, 3]) {
        const x = flightX(laneOffset(lane) + Math.sign(lane - 1.5) * DRAG_CAR_WIDTH / 2);
        const rear = project(camera, x, 0, carDepth);
        assert.ok(rear.x > 0 && rear.x < 1280 && rear.y < 720);
    }
});

test('Markers follow the live edges of drifting carts and crossing animals', () => {
    const camera = flightCamera();
    for (const obj of createCourse().hazards) {
        for (let m = obj.meters - SIGHT_DISTANCE; m <= obj.meters; m += 4) {
            const { x, gap } = hazardAt(obj, m);
            const pose = hazardPose(camera, obj, m);
            close(pose.gap, gap);
            for (const side of [-1, 1]) {
                const atEdge = project(camera, flightX(x + side * obj.halfWidth), 0, pose.z);
                close(atEdge.x, pose.ground.x + side * pose.r);
            }
        }
    }
});

test('Each portal reveals the first hazard and the next preview projects farther away', () => {
    const course = createCourse(), camera = flightCamera();
    for (const era of PORTALS) {
        const first = visibleHazard(course, era, era.at);
        assert.equal(first.kind, era.hazard);
        assert.ok(hazardPose(camera, first, era.at).ground.y > HORIZON);
        const meters = first.meters - 40;
        const current = hazardPose(camera, first, meters);
        const next = hazardPose(camera, previewHazard(course, first, meters), meters);
        assert.ok(next.ground.y > HORIZON && next.ground.y < current.ground.y);
        assert.ok(next.r < current.r);
    }
});
