import test from 'node:test';
import assert from 'node:assert/strict';
import { stat } from 'node:fs/promises';

test('Soundtrack follows level changes only after opting in', async t => {
    const button = new EventTarget();
    const label = {};
    const attrs = {};
    button.querySelector = () => label;
    button.setAttribute = (key, value) => attrs[key] = value;
    button.blur = () => {};
    globalThis.document = { getElementById: () => button };
    globalThis.window = new EventTarget();
    const effects = [];
    const blasts = [];
    const param = { setValueAtTime() {}, linearRampToValueAtTime() {}, exponentialRampToValueAtTime() {} };
    window.AudioContext = class {
        state = 'running';
        currentTime = 0;
        sampleRate = 48000;
        createBuffer(channels, size) {
            const samples = new Float32Array(size);
            return { getChannelData: () => samples };
        }
        createBufferSource() {
            return { connect() {}, start() { blasts.push(this.buffer); } };
        }
        createGain() { return { gain: { ...param }, connect: node => node }; }
        createOscillator() {
            return { frequency: param, connect: node => node, start() { effects.push(this.type); }, stop() {} };
        }
    };
    const audio = new EventTarget();
    const requests = [];
    Object.defineProperty(audio, 'src', { set(url) { requests.push(url); } });
    audio.paused = true;
    audio.play = () => {
        audio.paused = false;
        audio.readyState = 4;
        audio.dispatchEvent(new Event('playing'));
    };
    audio.pause = () => {
        audio.paused = true;
        audio.dispatchEvent(new Event('pause'));
    };
    globalThis.Audio = class { constructor() { return audio; } };
    t.after(() => {
        delete globalThis.document;
        delete globalThis.window;
        delete globalThis.Audio;
    });
    const { selectMusic, rocketDrop, sputter } = await import('../web_build/music.js');
    const toggle = () => button.dispatchEvent(new Event('click'));
    selectMusic(2);
    sputter();
    rocketDrop();
    selectMusic(1);
    assert.deepEqual(requests, []);
    assert.equal(blasts.length, 0);
    assert.equal(audio.paused, true);

    toggle();
    sputter();
    assert.deepEqual(effects, []);
    assert.equal(label.textContent, 'El especulador');
    selectMusic(2);
    assert.equal(label.textContent, 'Sin Frenos');
    assert.equal(audio.volume, 0.25);
    assert.ok(audio.loop);
    assert.equal(attrs['aria-pressed'], 'true');
    sputter();
    rocketDrop();
    assert.deepEqual(effects, ['triangle', 'sawtooth', 'sine', 'triangle']);
    assert.equal(blasts.length, 1);
    assert.ok(blasts[0].getChannelData(0).some(sample => Math.abs(sample) > .01));
    const first = audio.currentTime;
    assert.ok(first > 0);
    toggle();
    sputter();
    rocketDrop();
    assert.equal(effects.length, 4);
    assert.equal(blasts.length, 1);
    assert.equal(audio.currentTime, first);
    window.dispatchEvent(Object.assign(new Event('keydown'), { key: 'R' }));
    assert.equal(audio.currentTime, first);
    rocketDrop();
    assert.ok(audio.currentTime > first);
    assert.equal(blasts.length, 2);
    assert.equal(blasts[0], blasts[1]);
    selectMusic(1);
    assert.equal(label.textContent, 'El especulador');
    toggle();
    selectMusic(2);
    assert.equal(label.textContent, 'Music off');
    assert.equal(attrs['aria-pressed'], 'false');
    assert.deepEqual(requests, ['./El%20especulador.mp3', './sin-frenos.mp3', './El%20especulador.mp3']);
    for (const url of requests) assert.ok((await stat(new URL('../web_build/' + url, import.meta.url))).size);
});
