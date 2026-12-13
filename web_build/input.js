// --- input.js ---
export const Input = {
    keys: {},
    isPressed(key) {
        return this.keys[key.toLowerCase()] || false;
    }
};

window.addEventListener('keydown', e => {
    if (e.target instanceof HTMLButtonElement && ['Enter', ' '].includes(e.key)) return;
    if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(e.key.toLowerCase())) {
        e.preventDefault();
    }
    Input.keys[e.key.toLowerCase()] = true;
});

window.addEventListener('keyup', e => {
    Input.keys[e.key.toLowerCase()] = false;
});

window.addEventListener('blur', () => {
    Input.keys = {};
});

window.addEventListener('pointerdown', () => {
    window.focus();
});
