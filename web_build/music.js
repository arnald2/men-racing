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
    track.currentTime = drops[drop];
    drop = (drop + 1) % drops.length;
}

function toggleMusic() {
    if (!track.paused && !track.error) track.pause();
    else playSong();
}

track.addEventListener('play', () => showState('Loading…'));
track.addEventListener('playing', () => showState(song.title));
track.addEventListener('pause', () => showState('Music off'));
track.addEventListener('error', () => showState('Retry music'));
button.addEventListener('click', () => {
    toggleMusic();
    button.blur(); // Return Enter to the racing controls.
});
window.addEventListener('keydown', event => {
    if (event.key.toLowerCase() === 'r' && !event.repeat &&
        !event.ctrlKey && !event.metaKey && !event.altKey) toggleMusic();
});
