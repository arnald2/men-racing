// --- victory-state.js ---
// Pure DOM-free choreography and caption logic for Level 1 & Level 2 PS2 CGI victory endings.

// 8-beat Cuban reggaeton / wachineo choreography sequence over the 2x2 pose sheet:
// 0 = Dembow bounce, 1 = Deep wachineo squat, 2 = Double-hand swagger wave, 3 = Reparto knee-hop point
export const WACHINEO_SEQUENCE = [0, 1, 2, 1, 0, 3, 2, 3];
export const WACHINEO_STEP_SECONDS = 0.42;

export const VICTORY_VOID_LINES = {
    chad:  '"...BRO? WHERE\'S W 49TH STREET?!"',
    ricky: '"...AY MENG, I HAVE ZERO BARS OUT HERE."',
    kyle:  '"...BRUH. DID WE JUST PASS THE BIG BANG?"'
};

export function getWachineoPoseIndex(time, reducedMotion = false) {
    if (reducedMotion || time <= 0) return WACHINEO_SEQUENCE[0];
    const step = Math.floor(time / WACHINEO_STEP_SECONDS) % WACHINEO_SEQUENCE.length;
    return WACHINEO_SEQUENCE[step];
}

export function getVoidLine(driverId) {
    return VICTORY_VOID_LINES[driverId] || VICTORY_VOID_LINES.chad;
}
