# Meng Racing - HTML5 Edition

A two-level street racer set in Hialeah. Race down W 49th Street, then strap an alien rocket to your roof on Okeechobee Road and tear through time.
Ported from Godot to HTML5 Canvas and ES modules. Three.js powers the default 3D Chase view in both levels.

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

- **Start Story / Enter** — Drive Chad’s blue coupe against Ricky’s red coupe. Press Enter, Space or Right to advance the story, or click Skip to race.
- **R / music button** — Music starts off. The first press loads the current song at 25% volume. The garage and Level 1 play “El especulador” by algoandamal. Entering Level 2 switches to “Sin Frenos”, an original Latin electronic instrumental. This switch also controls the rocket’s sound effects. Your on/off choice carries across levels and rematches until you reload.
- **Left and Right / A and D** — Steer in both levels. In Level 1, use Up and Down or W and S for gas and brakes.
- **Shift** — Hold to fire NOS in Level 1. Release to cool the engine. In Level 2, a tap makes the roof rocket sputter. Keep steering while it tries to start.
- **Enter** — Advance after winning Level 1, retry after a loss, or replay Level 2 after finishing it.
- **M / Esc** — Return to the garage.

## Level 2 — Alien NOS

Press **Enter** after winning Level 1 to open the Alien NOS launch screen. The **2** shortcut also works from the garage or the victory screen. Press **Enter** or click **Launch** to continue Chad’s story.

Level 2 opens in **3D Chase**. If WebGL 2 is unavailable or the graphics context is lost, the game switches to **Classic**. Both views use the same steering, course, timing and hitboxes.

With music playing, the rocket malfunction cues one of two versions of the hook. Each accelerates from 124 to 133 to 145 BPM over the three eras. The full track loops while you play.

- Race a rival on Okeechobee Road, with the canal on your right and the illuminated Hialeah gateway and fountain across the median on your left. The car accelerates automatically to 200 mph in a quarter second. Press Shift to make the rocket sputter. The final misfires start as early as 2.8 seconds into the race, or automatically at 3.9 seconds. About a second later, a fireball bursts from the roof rocket and opens the first wormhole. Reduced motion skips the blast, flash and zoom blur. The boom plays only with music on.
- Steer through three wormholes. Each gives you about three seconds to watch galaxies fly past and line up for the next era. Reduced motion keeps the tunnel still.
- Dodge the obstacle inside the red brackets. A gold arrow marks the next one near the horizon so you can plan your turn. Each obstacle leaves two lanes open. Each wormhole adds thrust and the rocket keeps accelerating even if you brake. One hit ends the 3,280-meter run.
- In the medieval forest, weave past slower horse carriages as they drift between lanes. Two are on fire. Hitting any carriage blows up the car. The knight is safe to pass.
- In the Cretaceous, overtake the T. rexes and watch for a Triceratops and a long-necked sauropod crossing from opposite sides. Gold chevrons show which way they’re walking. Give them room until you’re past them. Even a sideswipe blows up the car.
- At the Big Bang, dodge the newborn stars. After the last star, the rocket surges into darkness.

## Level 1 — Street racing

Level 1 opens in [3D Chase](http://127.0.0.1:8173/?camera=3d). Look left between W 16th and W 18th Avenues for the turquoise Westland Mall sign and yellow entrance. [Chase Cam](http://127.0.0.1:8173/?camera=chase) uses the same 600 m course, AI, steering and collision rules.

**3D Chase** takes you past striped plaza awnings, palms and neon shops at sunset. Hit Shift to widen the view and watch the exhaust jets follow the tailpipes through a turn. Reduced motion disables the opening sweep, camera roll and boost zoom. Three.js loads locally when you select this view. If WebGL 2 is unavailable or the graphics context is lost, the game switches to Chase Cam without restarting the race.

Both 3D levels can lower the scene resolution from 1280×720 to 1120×630 or 960×540 when frames consistently run long. The HUD stays at full resolution and the simulation keeps its 60 Hz steering and collision steps.

- **Speed** — Both cars gain pace along the course. Holding the gas starts you cruising around 95 mph and builds toward 109 mph. NOS pushes the car past 200 mph. The chase view widens during a burst and adds longer light trails. Reduced motion keeps the camera fixed and removes the streaks.
- **Heat warning** — The gauge appears at 45% heat. The bodywork turns cherry red and throws sparks as it heats up. At 75% the warning tells you to release Shift. You have half a second of continuous NOS left before the engine blows at 100%. The glow fades as you cool down. Reduced motion keeps the colour warning without the pulsing glow or spark trails.
- **Rival drivers** — The rival looks ahead for gaps in traffic, covers your lane when you close in, and times its NOS bursts around engine heat. Keyboard steering settles quickly on release. The rival uses proportional steering with the same speed and heat limits.
- **Custom Canvas Effects**: Particle flames, speed blur, and animated driver reactions.
- **Night racing** — Steerable headlights, reflections on wet asphalt, neon storefronts and moving shadows under streetlights.
- **W 49th St / NW 103rd St** — Look for Hialeah landmarks, café patios and domino tables. The Palmetto cutaway shows all four lanes, with bright red reflections behind traffic in the shadow and cars stopped at red lights.
- **Blocking** — Get a full car length ahead and cover the rival’s lane. Even with NOS, the trailing car has to steer clear before it can pass. Your rival can block you too.
- **Victory dance** — The winner takes the podium. If you wreck or overheat, the surviving rival celebrates after the windshield gag. Press Enter to advance after a win or rematch after a loss. Press M to return to the garage.

## Testing

Run `node --test tests/*.test.mjs` with Node.js to check music selection, camera projection, blocking, overtaking, side contact, traffic avoidance, NOS decisions, rocket lock, the timeline, collisions and a complete solo run.

## Project Structure

- `web_build/index.html`: Entry point and HUD markup
- `web_build/style.css`: Viewport layout and HUD styling
- `web_build/main.js` — Game loop, world rendering, and camera scaling
- `web_build/street-run.js` and `web_build/street-camera.js` — Level 1 chase view and perspective
- `web_build/street-3d.js` and `web_build/three/` — 3D chase camera, car meshes, city blocks, and wet-road rendering
- `web_build/models/` — Local GLB assets for the coupe and roof rocket. Both levels share the coupe download.
- `web_build/three/race-view.js` — WebGL and HUD layers with adaptive scene resolution
- `web_build/vendor/three/` — Browser modules from Three.js 0.180.0 and the [MIT license](web_build/vendor/three/LICENSE). No bundler or CDN is required.
- `web_build/surge.js` — Zoom blur for NOS and portal ignition
- `web_build/street-surfaces.js` — Shared street textures and storefront projection
- `web_build/street/` — W 49th Street background and traffic, with [art prompts](docs/street-art.md)
- `web_build/time-course.js` — Level 2 rocket physics, timeline and collisions
- `web_build/time-3d.js`, `web_build/three/flight-*.js` and `web_build/three/time-tunnel.js` — Level 2 camera, rocket car, roads, obstacles and wormholes
- `web_build/wormhole.js` and `web_build/tunnel-motion.js` — Spiral galaxies and tunnel movement shared by Classic and 3D
- `web_build/era-skies.js` and `web_build/wreckage.js` — Dragon, meteor shower and burning obstacles
- `web_build/time-art.js` and `web_build/alien-rocket.js` — Launch screen, portals, HUD and rocket
- `web_build/warp-road.js` and `web_build/era-motion.js` — Projected terrain, moving scenery and character animation
- `web_build/time/` — Level 2 illustrations, with [generation prompts](docs/alien-nos-art.md)
- `web_build/menu.js` — Story title screen, camera controls and Level 2 shortcut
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
