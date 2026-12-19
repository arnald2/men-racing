# Meng Racing - HTML5 Edition

A two-level street racer set in Hialeah. Race down W 49th Street, then strap an alien rocket to your roof on Okeechobee Road and tear through time.
Ported from Godot to native HTML5 Canvas + ES Modules.

In Level 1, watch your engine heat. In Level 2, watch the road. One hit ends the run.

## Play Online

Deployed to GitHub Pages: `https://arnald2.github.io/meng-racing/`

## How to Play Locally

Because the game uses native JavaScript ES modules (`<script type="module">`), serve `web_build/` over HTTP:

```bash
python3 -m http.server 8173 --bind 127.0.0.1 --directory web_build
```

Then open [Meng Racing](http://127.0.0.1:8173/) in your browser. Opening `web_build/index.html` from disk also provides this link when the browser blocks local modules.

### Controls

- **Driver selection** — Click a driver or cycle through the lineup with the arrow keys or WASD. Click Start Race or press Enter.
- **R / music button** — Music starts off. The first press loads the current song at 25% volume. The garage and Level 1 play “El especulador” by algoandamal. Entering Level 2 switches to “Sin Frenos”, an original Latin electronic instrumental. This switch also controls the rocket’s sound effects. Your on/off choice carries across levels and rematches until you reload.
- **Left and Right / A and D** — Steer in both levels. In Level 1, use Up and Down or W and S for gas and brakes.
- **Shift** — Hold to fire NOS in Level 1. Release to cool the engine. In Level 2, a tap makes the roof rocket sputter. Keep steering while it tries to start.
- **Enter**: Start race / rematch
- **M / Esc**: Return to driver selection menu

## Level 2 — Alien NOS

Press **2** in the garage or after winning Level 1. Press **Enter** or click **Launch** to start with your chosen driver. **Enter** after a crash or finish retries the same level. **Esc** returns to the garage.

With music playing, the rocket malfunction cues one of two versions of the hook. Each accelerates from 124 to 133 to 145 BPM over the three eras. The full track loops while you play.

- Race a rival on Okeechobee Road. The car accelerates automatically to 200 mph in a quarter second. Press Shift to make the rocket sputter. The final misfires start as early as 2.8 seconds into the race, or automatically at 3.9 seconds. About a second later, a fireball bursts from the roof rocket and opens the first wormhole. Reduced motion skips the blast, flash and zoom blur. The boom plays only with music on.
- Steer around the object inside the red brackets. One large obstacle appears at a time and always leaves two open lanes. Each portal adds thrust and leaves less time to dodge the next obstacle. The rocket keeps accelerating even if you brake. One hit ends the 2,200-meter run.
- Race a mounted knight on a torchlit bridge and a T. rex on the jungle floor. Follow their line or pass them. The red brackets mark dangerous carriages, boulders and newborn stars. After the last star, the rocket surges into darkness before the victory dance.

## Level 1 — Street racing

Level 1 opens in the overhead view. Press **V** in the garage or click the view button in the upper right to switch cameras. Open [the chase view](http://127.0.0.1:8173/?camera=chase) to start with the camera behind the car. Both views use the same 600 m course, speed limits, steering and collision rules.

- **Speed** — Both cars gain pace along the course. Holding the gas starts you cruising around 95 mph and builds toward 109 mph. NOS pushes the car past 200 mph. The chase view widens during a burst and adds longer light trails. Reduced motion keeps the camera fixed and removes the streaks.
- **Heat warning** — A gauge appears behind your car at 45% heat. The car glows and starts to shake as the engine gets hotter. At 75% the red warning tells you to release Shift. At 100% the engine blows. Reduced motion turns off the heat shake.
- **Rival drivers** — The rival looks ahead for gaps in traffic, covers your lane when you close in, and times its NOS bursts around engine heat. Both drivers share the same physics and heat limits.
- **Custom Canvas Effects**: Particle flames, speed blur, and animated driver reactions.
- **Night racing** — Steerable headlights, reflections on wet asphalt, neon storefronts and moving shadows under streetlights.
- **W 49th St / NW 103rd St** — Look for Hialeah landmarks, café patios and domino tables. The Palmetto cutaway shows all four lanes, with bright red reflections behind traffic in the shadow and cars stopped at red lights.
- **Blocking** — Get a full car length ahead and cover the rival’s lane. Even with NOS, the trailing car has to steer clear before it can pass. Your rival can block you too.
- **Victory dance** — The winner takes the podium. If you wreck or overheat, the surviving rival celebrates after the windshield gag. Press Enter to rematch or M to switch drivers.

## Testing

Run `node --test tests/*.test.mjs` with Node.js to check music selection, camera projection, blocking, overtaking, side contact, traffic avoidance, NOS decisions, rocket lock, the timeline, collisions and a complete solo run.

## Project Structure

- `web_build/index.html`: Entry point and HUD markup
- `web_build/style.css`: Viewport layout and HUD styling
- `web_build/main.js` — Game loop, world rendering, and camera scaling
- `web_build/street-run.js` and `web_build/street-camera.js` — Level 1 chase view and perspective
- `web_build/surge.js` — Zoom blur for NOS and portal ignition
- `web_build/street-surfaces.js` — Shared street textures and storefront projection
- `web_build/street/` — W 49th Street background and traffic, with [art prompts](docs/street-art.md)
- `web_build/time-course.js` — Level 2 rocket physics, timeline and collisions
- `web_build/time-art.js` and `web_build/alien-rocket.js` — Launch screen, portals, HUD and rocket
- `web_build/warp-road.js` and `web_build/era-motion.js` — Projected terrain, moving scenery and character animation
- `web_build/time/` — Level 2 illustrations, with [generation prompts](docs/alien-nos-art.md)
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
