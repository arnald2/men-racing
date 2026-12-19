// Keep one player for the whole page. Choosing a level while muted must not
// request an audio file or opt the player in.
const street = { title: 'El especulador', url: './El%20especulador.mp3' };
const alien = { title: 'Sin Frenos', url: './sin-frenos.mp3' };
const button = document.getElementById('music');
const label = button.querySelector('span');
const track = new Audio();
track.loop = true;
track.volume = 0.25;
let song = street;
let loadedSong;
let drop = 0;

// Engine cues share the music switch. Unlock Web Audio only on a user
// gesture, and keep music usable even in browsers without Web Audio.
let audio, effects;
function enableEffects() {
    if (!window.AudioContext) return;
    try {
        audio ??= new window.AudioContext();
        if (!effects) {
            effects = audio.createGain();
            effects.connect(audio.destination);
        }
        if (audio.state === 'suspended') audio.resume().catch(() => {});
    } catch {
        effects = null;
    }
}

function enginePulse(startHz, endHz, duration, volume, type) {
    if (!effects || audio.state !== 'running' || song !== alien || track.paused || track.error) return;
    const start = audio.currentTime;
    const tone = audio.createOscillator();
    const envelope = audio.createGain();
    tone.type = type;
    tone.frequency.setValueAtTime(startHz, start);
    tone.frequency.exponentialRampToValueAtTime(endHz, start + duration);
    envelope.gain.setValueAtTime(0, start);
    envelope.gain.linearRampToValueAtTime(volume, start + .009);
    envelope.gain.exponentialRampToValueAtTime(.0001, start + duration);
    tone.connect(envelope).connect(effects);
    tone.start(start);
    tone.stop(start + duration);
}

export function sputter() {
    enginePulse(149, 31, .18, .14, 'triangle');
    enginePulse(240, 47, .105, .048, 'sawtooth');
}

// A short crack that rolls off into a low rumble. Reuse the sample on retry.
let blast;
function ignitionBoom() {
    if (!effects || audio.state !== 'running') return;
    if (!blast) {
        const rate = audio.sampleRate;
        blast = audio.createBuffer(1, Math.floor(rate * .8), rate);
        const samples = blast.getChannelData(0);
        let rumble = 0;
        for (let i = 0; i < samples.length; i++) {
            const t = i / rate;
            const noise = Math.random() * 2 - 1;
            rumble += (noise - rumble) * (1 - Math.exp(-900 / rate));
            samples[i] = (.17 * noise * Math.exp(-25 * t) + 1.2 * rumble * Math.exp(-6 * t))
                * Math.min(1, t * 500);
        }
    }
    const source = audio.createBufferSource();
    source.buffer = blast;
    source.connect(effects);
    source.start();
}

function showState(state) {
    label.textContent = state;
    button.setAttribute('aria-pressed', String(!track.paused && !track.error));
}

async function playSong() {
    if (song !== loadedSong || track.error) {
        track.src = song.url;
        loadedSong = song;
    }
    try {
        await track.play();
    } catch (error) {
        // Pausing or changing songs while buffering cancels the old play().
        if (error.name !== 'AbortError') showState('Retry music');
    }
}

export function selectMusic(level) {
    const next = level === 2 ? alien : street;
    if (next === song) return;
    song = next;
    button.title = `Toggle ${song.title} (R)`;
    button.setAttribute('aria-label', `Music — ${song.title}`);
    if (!track.paused && !track.error) playSong();
    else showState('Music off');
}

// Each take contains four bars each at 124, 133 and 145 BPM. Cue once on
// rocket lock, never from a render loop or on an ordinary pause/resume.
const drops = [15.484, 52.548];
export function rocketDrop() {
    if (song !== alien || track.paused || track.error || !track.readyState) return;
    ignitionBoom();
    enginePulse(128, 30, .85, .21, 'sine');
    enginePulse(96, 960, .86, .07, 'triangle');
    track.currentTime = drops[drop];
    drop = (drop + 1) % drops.length;
}

function toggleMusic() {
    if (!track.paused && !track.error) track.pause();
    else {
        enableEffects();
        playSong();
    }
}

track.addEventListener('play', () => showState('Loading…'));
track.addEventListener('playing', () => {
    if (effects) effects.gain.value = 1;
    showState(song.title);
});
track.addEventListener('pause', () => {
    if (effects) effects.gain.value = 0;
    showState('Music off');
});
track.addEventListener('error', () => showState('Retry music'));
button.addEventListener('click', () => {
    toggleMusic();
    button.blur(); // Return Enter to the racing controls.
});
window.addEventListener('keydown', event => {
    if (event.key.toLowerCase() === 'r' && !event.repeat &&
        !event.ctrlKey && !event.metaKey && !event.altKey) toggleMusic();
});
