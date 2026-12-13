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

- **Arrow Keys / WASD**: Drive, brake, and weave between lanes
- **Shift**: Fire NOS rocket boost (watch your engine temperature!)
- **Enter**: Start race / rematch
- **M / Esc**: Return to driver selection menu

## Game Features

- **Overheat System**: Boosting heats up your engine—push to 100% and you explode!
- **Rival Drivers & Traffic**: Race against AI rivals through cross-streets, traffic, and an overpass.
- **Custom Canvas Effects**: Particle flames, speed blur, and animated driver reactions.

## Project Structure

- `web_build/index.html`: Entry point and HUD markup
- `web_build/style.css`: Viewport layout and HUD styling
- `web_build/main.js`: Game loop, menu, world rendering, and camera scaling
- `web_build/car.js`: Car physics, boost/overheat logic, and car renderer
- `web_build/ai.js`: Rival AI controller
- `web_build/drivers.js`: Driver portraits and reaction animations
- `web_build/input.js`: Keyboard and iframe focus handling
- `web_build/particles.js`: Exhaust, smoke, and explosion particle system
- `web_build/utils.js`: Driver/car configs and math helpers
- `.github/workflows/static.yml`: GitHub Actions workflow deploying `web_build/` to GitHub Pages
