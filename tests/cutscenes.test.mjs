import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { CAR_TYPES } from '../web_build/utils.js';
import {
    SKIP_GRACE_SECONDS,
    createCutscene,
    advanceCutscene,
    nextCutsceneBeat,
    skipCutscene,
    cutsceneHit,
    getCutsceneLines,
    getOutroVoidLine
} from '../web_build/cutscene-state.js';

test('Cutscenes keep animating smoothly without auto-advancing until the player taps next', () => {
    const expectedSteps = { 1: 4, 2: 6 };
    for (const level of [1, 2]) {
        const cs = createCutscene(level, CAR_TYPES[0], CAR_TYPES[1]);
        assert.equal(cs.level, level);
        assert.equal(cs.timeline.length, expectedSteps[level]);
        assert.equal(cs.beatIndex, 0);
        assert.equal(cs.done, false);

        // Waiting 30 seconds must animate clocks but NEVER auto-advance or finish!
        for (let i = 0; i < 60; i++) {
            assert.equal(advanceCutscene(cs, 0.5), false);
        }
        assert.equal(cs.beatIndex, 0);
        assert.equal(cs.done, false);
        assert.equal(cs.t, 30);
        assert.equal(cs.beatTime, 30);
        assert.equal(cs.sceneTime, 30);

        // Manually stepping through every beat completes on the final step
        for (let step = 0; step < expectedSteps[level] - 1; step++) {
            advanceCutscene(cs, SKIP_GRACE_SECONDS + 0.05);
            assert.equal(nextCutsceneBeat(cs), false);
            assert.equal(cs.beatIndex, step + 1);
            assert.equal(cs.beatTime, 0);
            assert.equal(cs.done, false);
        }

        advanceCutscene(cs, SKIP_GRACE_SECONDS + 0.05);
        assert.equal(nextCutsceneBeat(cs), true);
        assert.equal(cs.done, true);
    }
});

test('Same-scene dialogue handoffs preserve sceneTime while camera cuts reset sceneTime', () => {
    const cs = createCutscene(1, CAR_TYPES[0], CAR_TYPES[1]);
    advanceCutscene(cs, 2.0);
    // r1_0 -> r1_1 is a scene change: sceneTime resets to 0
    assert.equal(nextCutsceneBeat(cs), false);
    assert.equal(cs.timeline[cs.beatIndex].scene, 'r1_1');
    assert.equal(cs.sceneTime, 0);

    advanceCutscene(cs, 1.5);
    // r1_1 (clapback) -> r1_1 (bet) stays on the same scene: sceneTime keeps drifting smoothly!
    assert.equal(nextCutsceneBeat(cs), false);
    assert.equal(cs.timeline[cs.beatIndex].scene, 'r1_1');
    assert.equal(cs.sceneTime, 1.5);
    assert.equal(cs.beatTime, 0);

    advanceCutscene(cs, 1.0);
    // r1_1 -> r1_2 is a scene change: sceneTime resets to 0
    assert.equal(nextCutsceneBeat(cs), false);
    assert.equal(cs.timeline[cs.beatIndex].scene, 'r1_2');
    assert.equal(cs.sceneTime, 0);
});

test('Grace period blocks accidental double-tap while deliberate step/skip finishes cleanly', () => {
    const cs = createCutscene(1, CAR_TYPES[0], CAR_TYPES[1]);
    assert.equal(skipCutscene(cs), false);
    assert.equal(nextCutsceneBeat(cs), false);
    assert.equal(cs.beatIndex, 0);

    advanceCutscene(cs, SKIP_GRACE_SECONDS + 0.05);
    assert.equal(nextCutsceneBeat(cs), false);
    assert.equal(cs.beatIndex, 1);

    // Immediate second tap right after advancing is absorbed by per-step grace period
    assert.equal(nextCutsceneBeat(cs), false);
    assert.equal(cs.beatIndex, 1);

    // Explicit force (click) advances immediately
    assert.equal(nextCutsceneBeat(cs, true), false);
    assert.equal(cs.beatIndex, 2);

    const cs2 = createCutscene(2, CAR_TYPES[2], CAR_TYPES[0]);
    advanceCutscene(cs2, SKIP_GRACE_SECONDS + 0.05);
    assert.equal(skipCutscene(cs2), true);
    assert.equal(cs2.done, true);
});

test('Each Meng gets distinct trash talk and clapback lines', () => {
    const trash = new Set();
    const claps = new Set();
    for (let i = 0; i < CAR_TYPES.length; i++) {
        const rival = CAR_TYPES[(i + 1) % CAR_TYPES.length];
        const cs = createCutscene(1, CAR_TYPES[i], rival);
        const lines = getCutsceneLines(cs);
        assert.ok(lines.rivalTrash.length > 10);
        assert.ok(lines.playerClapback.length > 10);
        trash.add(lines.rivalTrash);
        claps.add(lines.playerClapback);
    }
    assert.equal(trash.size, 3);
    assert.equal(claps.size, 3);
});

test('Cutscene click targets map garage, skip, and next cleanly without overlapping music button', () => {
    assert.equal(cutsceneHit(100, 680), 'menu');
    assert.equal(cutsceneHit(910, 680), 'skip');
    assert.equal(cutsceneHit(640, 360), 'next');
    // Music button area (bottom-right around x: 1080..1250, y: 655..695) must stay clear
    assert.equal(cutsceneHit(1150, 680), null);
});

test('Level 2 ending cutscene (2_end) steps manually through God intervention and preserves same-scene time', () => {
    const cs = createCutscene('2_end', CAR_TYPES[0], CAR_TYPES[1]);
    assert.equal(cs.id, '2_end');
    assert.equal(cs.mode, 'ending');
    assert.equal(cs.level, 2);
    assert.equal(cs.timeline.length, 5);
    assert.equal(cs.done, false);

    // Waiting must never auto-advance
    assert.equal(advanceCutscene(cs, 15.0), false);
    assert.equal(cs.beatIndex, 0);
    assert.equal(cs.timeline[0].scene, 'r2_outro0');

    // r2_outro0 -> r2_outro1 resets sceneTime
    assert.equal(nextCutsceneBeat(cs), false);
    assert.equal(cs.timeline[cs.beatIndex].scene, 'r2_outro1');
    assert.equal(cs.sceneTime, 0);

    // r2_outro1 -> r2_outro1 keeps sceneTime intact
    advanceCutscene(cs, 1.4);
    assert.equal(nextCutsceneBeat(cs), false);
    assert.equal(cs.timeline[cs.beatIndex].scene, 'r2_outro1');
    assert.equal(cs.sceneTime, 1.4);
    assert.equal(cs.beatTime, 0);

    // r2_outro1 -> r2_outro2 resets sceneTime
    advanceCutscene(cs, 1.0);
    assert.equal(nextCutsceneBeat(cs), false);
    assert.equal(cs.timeline[cs.beatIndex].scene, 'r2_outro2');
    assert.equal(cs.sceneTime, 0);

    // r2_outro2 -> r2_outro2 (title slam) keeps sceneTime intact
    advanceCutscene(cs, 1.2);
    assert.equal(nextCutsceneBeat(cs), false);
    assert.equal(cs.timeline[cs.beatIndex].scene, 'r2_outro2');
    assert.equal(cs.sceneTime, 1.2);

    // Final advance finishes the ending cutscene
    advanceCutscene(cs, SKIP_GRACE_SECONDS + 0.05);
    assert.equal(nextCutsceneBeat(cs), true);
    assert.equal(cs.done, true);

    // Skip also finishes cleanly
    const csSkip = createCutscene('2_end', CAR_TYPES[0], CAR_TYPES[1]);
    advanceCutscene(csSkip, SKIP_GRACE_SECONDS + 0.05);
    assert.equal(skipCutscene(csSkip), true);
    assert.equal(csSkip.done, true);
});

test('Outro void dialogue lines are distinct and all new PS2 CGI WebP assets exist on disk', () => {
    const lines = new Set(CAR_TYPES.map(car => getOutroVoidLine(car.driver.id)));
    assert.equal(lines.size, 3);

    for (const file of [
        'web_build/cutscenes/r2_beat1.webp',
        'web_build/cutscenes/r2_outro0.webp',
        'web_build/cutscenes/r2_outro1.webp',
        'web_build/cutscenes/r2_outro2.webp',
        'web_build/cutscenes/god_portrait.webp',
        'web_build/cutscenes/crash_chad.webp',
        'web_build/cutscenes/crash_ricky.webp'
    ]) {
        assert.ok(fs.existsSync(file), `Missing asset: ${file}`);
        assert.ok(fs.statSync(file).size > 1000, `Empty asset: ${file}`);
    }
});
