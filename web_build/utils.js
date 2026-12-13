// --- utils.js ---
export const GRAVITY = 0;
export const FRICTION = 0.98;
export const DRAG = 0.99;

export const CAR_TYPES = [
    {
        name: "Blue Bolt",
        color: "#0088ff",
        accel: 300,
        maxSpeed: 400,
        driver: {
            id: "chad",
            firstName: "CHAD",
            nickname: '"BRO-FORCE"',
            fullName: 'CHAD "BRO-FORCE"',
            tagline: '"DO YOU EVEN BOOST, BRO?"',
            splatWord: "MY HAIR!!",
            bounceWord: "NOT COOL BRO!",
            skin: "#e8a57a",       // Spray-tan bronze
            hairStyle: "frosted_spikes",
            facialHair: "chinstrap",
            shadesStyle: "pitvipers",
            outfitStyle: "popped_polo",
            suitColor: "#0088ff",
            accentColor: "#ffffff",
            chainStyle: "dollar_gold",
            hasGoldTooth: true,
            hasEarring: false,
            hasBandAid: false,
            propType: "pitvipers"
        }
    },
    {
        name: "Red Rocket",
        color: "#ff0044",
        accel: 320,
        maxSpeed: 420,
        driver: {
            id: "ricky",
            firstName: "RICKY",
            nickname: '"EL BLING"',
            fullName: 'RICKY "EL BLING"',
            tagline: '"MY CHAIN COSTS MORE THAN YOUR CAR, MENG"',
            splatWord: "MY CHAIN!!",
            bounceWord: "AY MENG!!",
            skin: "#df9d73",       // Miami tan
            hairStyle: "greasy_pompadour",
            facialHair: "pencil_stache",
            shadesStyle: "gold_aviators",
            outfitStyle: "open_silk",
            suitColor: "#ff0044",
            accentColor: "#ffd700",
            chainStyle: "cuban_medallion",
            hasGoldTooth: false,
            hasEarring: true,
            hasBandAid: false,
            propType: "aviators"
        }
    },
    {
        name: "Green Machine",
        color: "#00cc44",
        accel: 290,
        maxSpeed: 390,
        driver: {
            id: "kyle",
            firstName: "KYLE",
            nickname: '"MAX TURBO"',
            fullName: 'KYLE "MAX TURBO"',
            tagline: '"HOLD MY ENERGY DRINK, MENG!"',
            splatWord: "BRUUUH!!",
            bounceWord: "RIGGED BRO!!",
            skin: "#f0be9b",
            hairStyle: "backwards_cap",
            facialHair: "soul_patch",
            shadesStyle: "neon_shades",
            outfitStyle: "bro_tank",
            suitColor: "#00cc44",
            accentColor: "#111111",
            chainStyle: "silver_link",
            hasGoldTooth: false,
            hasEarring: false,
            hasBandAid: true,
            propType: "snapback"
        }
    }
];

export function clamp(num, min, max) {
    return Math.min(Math.max(num, min), max);
}

export function randRange(min, max) {
    return Math.random() * (max - min) + min;
}
