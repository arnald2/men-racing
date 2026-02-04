# Meng Racing - 2D Drag Racing Game

A single-player drag racing game with rocket boosters where you race against a computer opponent! Built with Godot Engine.

**⚠️ WARNING: Don't overheat your rocket boosters or your car will EXPLODE! ⚠️**

## How to Run

1. Open Godot Engine (installed via Homebrew)
2. Click "Import" and select the `project.godot` file in this directory
3. Once imported, click "Run" (F5) or the play button

Alternatively, from command line:
```bash
godot /Users/arnaldo/video_games/meng_racing
```

## Game Concept

Race against an AI opponent in a straight drag race! Both cars compete side-by-side on a drag strip. Use your rocket boosters strategically to gain speed, but **be careful** - continuous boosting builds up heat! If your temperature reaches 100%, your car will **EXPLODE** and you'll lose the race!

This adds a strategic risk/reward element: boost for speed, but manage your temperature or face explosive consequences!

## Controls

### Player (Blue Car - Left Lane)
- **W**: Accelerate
- **Left Shift**: Fire Rocket Boost (⚠️ Watch your temperature!)

Controls are displayed prominently on the left side during gameplay!

### Computer (Red Car - Right Lane)
- Fully AI controlled
- Uses strategic boost management
- Monitors temperature to avoid overheating
- Adjusts difficulty with some randomness

## Features

- **🔥 OVERHEAT SYSTEM**: New risk/reward mechanic!
  - Boosting heats up your engine
  - Temperature bar turns **RED** when dangerously hot (70%+)
  - Reach 100% temperature = **EXPLOSION** = Instant loss!
  - Cool down by not boosting
- **3-2-1 Countdown**: Race starts with an exciting countdown timer (3...2...1...GO!)
- **Large Control Display**: Easy-to-read controls shown on screen in big fonts
- **AI Opponent**: Race against a computer-controlled car with intelligent boost AND temperature management
- **Rocket Boost Mechanic**: Both cars have rocket boosters that provide extra speed
- **Fuel Management**: Rocket fuel depletes when boosting and recharges over time
- **Strategic AI**: The AI decides when to boost based on fuel levels, temperature, and aggression
- **Top-Down View**: See both cars from above as they race to the finish line
- **Visual Rocket Effects**: Orange particle effects show when rockets are firing
- **Explosion Effects**: Dramatic particle explosion when cars overheat
- **Finish Line Detection**: First car to cross the checkered flag wins!
- **Real-time UI**: Speed, fuel, and **temperature** indicators for both you and the computer

## Gameplay

1. Game starts with a **3-2-1-GO!** countdown
2. During countdown, cars are frozen in place
3. Once "GO!" appears, the race begins!
4. Hold **W** to accelerate and build up speed
5. Press **Shift** to activate your rocket boost for extra speed bursts
6. **⚠️ MANAGE YOUR TEMPERATURE!**
   - Watch the temperature bar (turns red when dangerous)
   - Heat builds up when boosting
   - Cool down by releasing the boost button
   - If you hit 100% temperature, you EXPLODE and lose!
7. Watch the AI opponent - it will boost strategically AND manage temperature!
8. Manage both fuel AND temperature carefully - poor management = explosion!
9. First car to cross the checkered finish line wins (or last car standing if opponent explodes)!

## Strategy Tips

- **NEVER hold boost for more than 1-2 seconds!** You'll explode instantly!
- Use **ultra-short burst boosting**: Tap Shift quickly, then let it cool
- Watch your **temperature bar** - if it's turning red (60%+), STOP boosting immediately
- The **danger zone is 60%+** temperature - anything above this is very risky
- **Temperature heats up MUCH faster than it cools** - be very conservative!
- Ideal pattern: Boost for 0.5-1 second → Cool for 3-4 seconds → Repeat
- The AI is smart about temperature and will use careful burst patterns
- Balance speed vs. safety: Sometimes it's better to go slower than to explode!
- **One mistake = explosion = instant loss!**

## AI Strategy

The computer opponent uses intelligent racing logic:
- Always accelerates (never stops moving forward)
- **Temperature-aware boost management** (VERY CONSERVATIVE):
  - Stops boosting at 70% temperature (critical safety)
  - Gets conservative at 40% temperature
  - Only boosts when very cool (<25-30% temperature)
  - Uses short burst patterns to avoid overheating
- Conserves fuel when low (under 20%)
- Uses boost carefully when fuel is high AND temperature is very low
- Makes strategic decisions based on fuel, temperature, and aggression levels
- Adds some randomness to feel more human-like
- Occasionally makes mistakes (3% chance) but not when warm
- Will NOT explode easily - you need to outplay it with smart boost management!

## UI Layout

- **Top Left**: Your car stats
  - Speed display
  - Rocket fuel bar
  - **Temperature bar** (turns RED when overheating!)
- **Middle Left**: Large control display (W and SHIFT keys)
- **Top Right**: Computer car stats
  - Speed display
  - Rocket fuel bar
  - **Temperature bar** (watch the AI manage heat!)
- **Center**: Countdown timer (3-2-1-GO!)
- **Center**: Win/loss message (including explosion messages!)

## Win Conditions

You win if:
- ✅ You cross the finish line first
- ✅ The AI car overheats and explodes

You lose if:
- ❌ The AI crosses the finish line first
- ❌ YOUR car overheats and explodes

## Project Structure

- `scenes/` - Godot scene files (.tscn)
  - `main.tscn` - Main game scene with both cars and UI
  - `car.tscn` - Car scene with physics and rocket particles
  - `track.tscn` - Straight drag racing track with finish line
- `scripts/` - GDScript files (.gd)
  - `car.gd` - Car physics, rocket boost mechanics, temperature system, and explosion logic
  - `main.gd` - Race logic, countdown system, temperature monitoring, and UI updates
  - `ai_controller.gd` - AI opponent logic with temperature-aware decision-making
- `project.godot` - Godot project configuration

## Technical Details

### Car Physics
- Top-down vertical movement only (no steering)
- Acceleration and friction system
- Velocity-based movement with drag
- Rocket boost provides extra acceleration
- Fuel system with consumption and recharge rates

### Overheat System (NEW!)
- **Temperature builds up at 50°/sec** when boosting (VERY FAST!)
- **Temperature cools down at 12°/sec** when not boosting
- **Continuous boosting for ~2 seconds = EXPLOSION!**
- **Danger threshold: 60%** (temperature bar turns red)
- **Explosion at 100%** temperature
- Visual feedback through red temperature bar
- Dramatic explosion with particle effects
- Car disappears when exploded
- **CRITICAL**: You CANNOT hold boost continuously - you will explode!

### AI System
- Decision-making every 0.1 seconds (reaction time)
- **Temperature-based strategy** with multiple thresholds
- Fuel-based strategy with thresholds
- Randomized aggression level (0.5-1.0)
- Mistake simulation for balance (but not when overheating)
- Direct variable control (no input simulation)
- Safety checks prevent AI from exploding easily

## Next Steps

Ideas for expanding the game:
- Adjustable AI difficulty levels (Easy/Medium/Hard)
- Multiple race tracks with different lengths
- Track obstacles and hazards
- Cooling power-ups on the track
- Better graphics and car designs
- Sound effects (engine, rocket boost, explosion, crowd cheers)
- Background music
- Best of 3 races championship mode
- Leaderboard with best times
- Multiplayer mode (two human players)
- Different car types with varying heat tolerances
- Enhanced visual effects (smoke, flames, skid marks)
- Turbocharged mode with even more power but faster heating
- Temperature warning sounds/alarms
- Replay system with explosion highlights
