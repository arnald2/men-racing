// The soundtrack belongs to the page, so rematches never restart it.
const button = document.getElementById('music');
const label = button.querySelector('span');
const track = new Audio();
track.loop = true;
track.volume = 0.25;

function showState(state) {
    label.textContent = state;
    button.setAttribute('aria-pressed', String(!track.paused && !track.error));
}

async function toggleMusic() {
    if (!track.paused && !track.error) {
        track.pause();
        return;
    }
    // Don't even request the MP3 before the first explicit gesture.
    if (!track.src || track.error) track.src = './El%20especulador.mp3';
    try {
        await track.play();
    } catch (error) {
        // Turning it off while buffering also rejects the pending play().
        if (error.name !== 'AbortError') showState('Retry music');
    }
}

track.addEventListener('play', () => showState('Loading…'));
track.addEventListener('playing', () => showState('El especulador'));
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
