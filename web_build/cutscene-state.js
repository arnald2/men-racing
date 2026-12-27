// --- cutscene-state.js ---
// Pure manual-advance cutscene steps, dialogue selection, skip guard, and hit-test logic for race intros and endings.

export const SKIP_GRACE_SECONDS = 0.22;

export const CUTSCENE_BEATS = {
    1: [
        { id: 'ventanita_beef', scene: 'r1_0', title: 'W 49TH ST  •  LA VENTANITA 24H' },
        { id: 'showdown_clapback', scene: 'r1_1', title: 'HIALEAH STREET CHALLENGE' },
        { id: 'showdown_bet', scene: 'r1_1', title: 'HIALEAH STREET CHALLENGE' },
        { id: 'street_staging', scene: 'r1_2', title: 'W 49TH ST SHOWDOWN' }
    ],
    2: [
        { id: 'okeechobee_pitch', scene: 'r2_0', title: 'OKEECHOBEE RD  •  2:14 AM' },
        { id: 'okeechobee_question', scene: 'r2_0', title: 'OKEECHOBEE RD  •  2:14 AM' },
        { id: 'duct_tape_ufo', scene: 'r2_1', title: 'PRECISION ROOF INSTALLATION' },
        { id: 'alien_rival_shock', scene: 'r2_2', title: 'OKEECHOBEE DRAG STRIP' },
        { id: 'alien_player_smug', scene: 'r2_2', title: 'OKEECHOBEE DRAG STRIP' },
        { id: 'alien_title_slam', scene: 'r2_2', title: 'OKEECHOBEE DRAG STRIP' }
    ],
    '2_end': [
        { id: 'void_drift', scene: 'r2_outro0', title: 'EDGE OF SPACE-TIME  •  NOWHERE' },
        { id: 'god_arrives', scene: 'r2_outro1', title: 'DIVINE INTERVENTION' },
        { id: 'god_scolds', scene: 'r2_outro1', title: 'DIVINE INTERVENTION' },
        { id: 'god_fling', scene: 'r2_outro2', title: 'OVERSHOT BY 979 YEARS' },
        { id: 'robot_future_slam', scene: 'r2_outro2', title: 'YEAR 3005 AD  •  ROBOT TAKEOVER' }
    ]
};

export const RIVAL_TRASH_TALK = {
    chad: "BRO, THAT THING RUNS ON NOS OR CAFECITO?!",
    ricky: "AY MENG, MY CHAIN HAS MORE HORSEPOWER THAN THAT!",
    kyle: "AHAHA! MY ABUELA'S COROLLA SMOKES THAT RIDE, BRO!"
};

export const PLAYER_CLAPBACK = {
    chad: "TALK IS CHEAP, BRO! LOSER PAYS THE CROQUETA TAB!",
    ricky: "DON'T CRY WHEN I DUST YOU, MENG! WATCH THE PAINT!",
    kyle: "HOLD MY ENERGY DRINK, MENG! SEE YOU AT THE PALMETTO!"
};

export const OUTRO_VOID_LINES = {
    chad: "...BRO? ONLY DARKNESS. NO W 49TH, NO SIGNAL, NOTHING.",
    ricky: "...AY MENG, ZERO BARS OUT HERE. NOT EVEN A VENTANITA.",
    kyle: "...BRUH. I THINK WE DROVE PAST THE END OF TIME."
};

export function getOutroVoidLine(driverId) {
    return OUTRO_VOID_LINES[driverId] || OUTRO_VOID_LINES.chad;
}

export function createCutscene(key, playerCar, aiCar) {
    const isEnding = key === '2_end';
    const id = isEnding ? '2_end' : (key === 2 ? '2' : '1');
    const raceLevel = isEnding || key === 2 ? 2 : 1;
    const mode = isEnding ? 'ending' : 'intro';
    const beats = CUTSCENE_BEATS[id] || CUTSCENE_BEATS[1];
    const timeline = beats.map((step, index) => ({ ...step, index }));

    return {
        id,
        mode,
        level: raceLevel,
        t: 0,
        beatIndex: 0,
        beatTime: 0,
        sceneTime: 0,
        done: false,
        timeline,
        playerCar,
        aiCar,
        playerDriver: playerCar.driver,
        aiDriver: aiCar.driver
    };
}

// Advances live animation clocks only — never auto-advances or auto-finishes steps.
export function advanceCutscene(cs, dt) {
    if (!cs || cs.done) return true;
    const stepDt = Math.max(0, dt);
    cs.t += stepDt;
    cs.beatTime += stepDt;
    cs.sceneTime += stepDt;
    return false;
}

export function nextCutsceneBeat(cs, force = false) {
    if (!cs || cs.done) return true;
    if (!force && cs.beatTime < SKIP_GRACE_SECONDS) return false;
    const prev = cs.timeline[cs.beatIndex];
    const nextIdx = cs.beatIndex + 1;
    if (nextIdx >= cs.timeline.length) {
        cs.done = true;
        return true;
    }
    const next = cs.timeline[nextIdx];
    cs.beatIndex = nextIdx;
    cs.beatTime = 0;
    // Keep camera drift seamless across consecutive dialogue lines in the same scene.
    if (!prev || next.scene !== prev.scene) {
        cs.sceneTime = 0;
    }
    return false;
}

export function skipCutscene(cs, force = false) {
    if (!cs || cs.done) return true;
    if (!force && cs.t < SKIP_GRACE_SECONDS) return false;
    cs.beatIndex = cs.timeline.length - 1;
    cs.done = true;
    return true;
}

export function cutsceneHit(x, y) {
    // Bottom-right SKIP button placed cleanly left of the #music toggle (x: 822..1014, y: 656..702)
    if (x >= 822 && x <= 1014 && y >= 656 && y <= 702) return 'skip';
    // Bottom-left GARAGE / BACK button (x: 34..202, y: 656..702)
    if (x >= 34 && x <= 202 && y >= 656 && y <= 702) return 'menu';
    // Keep the fixed #music button zone clear
    if (x >= 1030 && y >= 646) return null;
    // Clicking anywhere else on the scene advances to the next step
    if (x >= 0 && x <= 1280 && y >= 0 && y <= 720) return 'next';
    return null;
}

export function getCutsceneLines(cs) {
    const pId = cs.playerDriver?.id || 'chad';
    const aId = cs.aiDriver?.id || 'ricky';
    return {
        rivalTrash: RIVAL_TRASH_TALK[aId] || RIVAL_TRASH_TALK.ricky,
        playerClapback: PLAYER_CLAPBACK[pId] || PLAYER_CLAPBACK.chad
    };
}
