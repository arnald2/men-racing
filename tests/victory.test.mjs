import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { CAR_TYPES } from '../web_build/utils.js';
import {
    WACHINEO_SEQUENCE,
    WACHINEO_STEP_SECONDS,
    getWachineoPoseIndex,
    getVoidLine
} from '../web_build/victory-state.js';

test('Level 1 wachineo dance loops smoothly through all 4 PS2 CGI poses and freezes under reduced motion', () => {
    const seen = new Set();
    for (let step = 0; step < WACHINEO_SEQUENCE.length; step++) {
        const pose = getWachineoPoseIndex(step * WACHINEO_STEP_SECONDS + 0.01, false);
        assert.equal(pose, WACHINEO_SEQUENCE[step]);
        seen.add(pose);
    }
    assert.deepEqual([...seen].sort((a, b) => a - b), [0, 1, 2, 3]);

    // Wraps cleanly after full 8-step sequence
    assert.equal(
        getWachineoPoseIndex(WACHINEO_SEQUENCE.length * WACHINEO_STEP_SECONDS + 0.01, false),
        WACHINEO_SEQUENCE[0]
    );

    // Reduced motion holds pose 0 calmly
    assert.equal(getWachineoPoseIndex(2.5, true), WACHINEO_SEQUENCE[0]);
});

test('Every Meng has distinct Level 2 void caption and valid WebP victory artwork on disk', () => {
    assert.ok(fs.existsSync('web_build/cutscenes/v1_stage.webp'));
    const lines = new Set();
    for (const car of CAR_TYPES) {
        const id = car.driver.id;
        assert.ok(fs.existsSync(`web_build/cutscenes/v1_dance_${id}.webp`), `Missing v1_dance_${id}.webp`);
        assert.ok(fs.existsSync(`web_build/cutscenes/v2_void_${id}.webp`), `Missing v2_void_${id}.webp`);
        const line = getVoidLine(id);
        assert.ok(line.length > 10);
        lines.add(line);
    }
    assert.equal(lines.size, 3);
});
