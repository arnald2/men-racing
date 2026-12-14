# Meng Racing - HTML5 Edition

A single-player street drag racing game down W 49th St with rocket NOS boosters, traffic weaving, and rival drivers!
Ported from Godot to native HTML5 Canvas + ES Modules.

**WARNING: Don't overheat your rocket boosters or your car will EXPLODE!**

## Play Online

Deployed to GitHub Pages: `https://arnald2.github.io/meng-racing/`

## How to Play Locally

Because the game uses native JavaScript ES modules (`<script type="module">`), serve `web_build/` over HTTP:

```bash
python3 -m http.server 8000 --directory web_build
```

Then open `http://localhost:8000` in your browser.

### Controls

- **Driver selection** — Click a driver or cycle through the lineup with the arrow keys or WASD. Click Start Race or press Enter.
- **R / music button** — Play or pause “El especulador” by algoandamal. Each page load starts silent. The game fetches the MP3 only when you turn music on, then loops it at 25% volume through races and rematches.
- **Arrow Keys / WASD**: Drive, brake, and weave between lanes
- **Shift** — Hold to fire NOS. Release to cool the engine. You can boost throughout the race.
- **Enter**: Start race / rematch
- **M / Esc**: Return to driver selection menu

## Game Features

- **Heat warning** — A gauge appears behind your car at 45% heat. The hood glows and the car starts shaking above 60%. At 75% the red warning tells you to release Shift. At 100% the engine blows. Reduced motion turns off the heat shake.
- **Rival drivers** — The rival looks ahead for gaps in traffic, covers your lane when you close in, and times its NOS bursts around engine heat. Both drivers share the same physics and heat limits.
- **Custom Canvas Effects**: Particle flames, speed blur, and animated driver reactions.
- **Night racing** — Steerable headlights, reflections on wet asphalt, neon storefronts and moving shadows under streetlights.
- **W 49th St / NW 103rd St** — Look for Hialeah landmarks, café patios and domino tables. The Palmetto cutaway shows all four lanes, with bright red reflections behind traffic in the shadow and cars stopped at red lights.
- **Blocking** — Get a full car length ahead and cover the rival’s lane. Even with NOS, the trailing car has to steer clear before it can pass. Your rival can block you too.
- **Victory dance** — The winner takes the podium. If you wreck or overheat, the surviving rival celebrates after the windshield gag. Press Enter to rematch or M to switch drivers.

## Testing

Run `node --test tests/*.test.mjs` with Node.js to check blocking, overtaking, side contact, traffic avoidance, and NOS decisions.

## Project Structure

- `web_build/index.html`: Entry point and HUD markup
- `web_build/style.css`: Viewport layout and HUD styling
- `web_build/main.js` — Game loop, world rendering, and camera scaling
- `web_build/menu.js` — Driver selection and the Hialeah backdrop
- `web_build/lighting.js` — Cached Canvas 2D light sprites, pavement texture, and car lighting
- `web_build/roadside.js` — Storefronts, landmarks, patios, and intersection signs
- `web_build/music.js` — Opt-in soundtrack and playback controls
- `web_build/car.js`: Car physics, boost/overheat logic, and car renderer
- `web_build/contact.js` — Bumper and side contact between racers
- `web_build/motion.js` — Shared acceleration, braking, steering, and drag
- `web_build/ai.js` — Rival path selection and NOS strategy
- `web_build/drivers.js`: Driver portraits and reaction animations
- `web_build/input.js`: Keyboard and iframe focus handling
- `web_build/particles.js`: Exhaust, smoke, and explosion particle system
- `web_build/utils.js`: Driver/car configs and math helpers
- `.github/workflows/static.yml`: GitHub Actions workflow deploying `web_build/` to GitHub Pages
