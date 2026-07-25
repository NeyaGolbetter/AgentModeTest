# 💎 Crystal Rush

A complete, polished 2D top-down survival game built entirely with HTML, CSS, and vanilla JavaScript (Canvas API). Works as a Progressive Web App (PWA) — installable on Android and iPhone.

---

## 📁 Folder Structure

```
Crystal-Rush/
├── index.html          # Main HTML page — canvas, UI overlays, HUD
├── style.css           # All styling — responsive, dark theme, animations
├── script.js           # Entire game engine — entities, logic, audio, input
├── manifest.json       # PWA Web App Manifest
├── service-worker.js   # Service Worker for offline caching
├── icons/
│   ├── icon-192.png    # PWA icon (192×192)
│   └── icon-512.png    # PWA icon (512×512)
└── README.md           # This file
```

---

## 🔧 How Each File Works

### `index.html`
- Sets up the full-viewport `<canvas>` element with retina/DPI-aware scaling.
- Contains all UI overlays as positioned `<div>` elements: Main Menu, Settings, Achievements, Pause, Game Over, Victory, and Achievement Toast.
- The HUD layer sits on top of the canvas during gameplay showing score, combo, health bar, boss health bar, FPS counter, pause/fullscreen buttons.
- The virtual joystick zone is a transparent touch area on the left side of the screen.
- Meta tags ensure PWA installability, prevent iOS safari chrome, and disable viewport zooming.

### `style.css`
- Dark, modern, minimalist design with purple accent colors.
- Full CSS reset prevents scrolling, selection, and tap-highlight artifacts.
- Responsive breakpoints handle phones (≤420px) and landscape mode.
- All overlays use `backdrop-filter: blur()` for frosted glass effect.
- CSS animations for combo pulse, fade-slide-in transitions, and toast notifications.
- Uses `env(safe-area-inset-*)` for notch-aware safe areas on modern phones.
- Joystick knob uses hardware-accelerated `transform` for 60fps touch tracking.

### `script.js`
The entire game engine in one file, organized into these major classes:

| Class | Purpose |
|---|---|
| `AudioManager` | Web Audio API — generates all SFX (crystal ping, hit thud, enemy pop, power-up chime, boss rumble, game over tone) and procedural background music using oscillators. No external audio files needed. |
| `InputManager` | Handles keyboard (WASD / Arrow Keys) and multi-touch virtual joystick. Normalizes combined input into a unit direction vector. |
| `ParticleSystem` | Object pool of 500 particles. `burst()` for explosions, `emit()` for trails. Each particle has position, velocity, lifetime, color, and size with optional fade/shrink. |
| `Camera` | Follows the player with screen-center tracking. Supports screen shake (intensity + duration). |
| `Player` | Diamond-shaped ship with facing direction. Tracks HP, invulnerability timer, and all power-up states (speed boost, shield, magnet, invincibility). Visual pulse animation. |
| `Enemy` | Red triangles that chase the player. Flash white on hit. Speed and HP scale with difficulty wave. |
| `Boss` | Large hexagonal bosses (3 types: Crystal Guardian, Shadow Beast, Void Lord) with unique attack patterns — spread shot, spiral burst, and aimed volleys. Fires projectiles that can hit the player. Maintains strategic distance and strafes. |
| `Crystal` | Cyan diamonds that bob up and down. Collected for points with combo multiplier. |
| `PowerUp` | 5 types (Speed Boost, Shield, Magnet, Health Pack, Invincibility). Blink when about to despawn. Apply effects on collection. |
| `Game` | Main controller — manages game loop (`requestAnimationFrame`), state machine (menu/playing/paused/settings/gameover/victory), spawning, collision detection, difficulty scaling, boss spawning, achievement checking, auto-save, and all DOM UI updates. |

**Key systems:**
- **Difficulty scaling**: Every 20 points increases enemy speed and spawn rate. Bosses spawn at 100-point intervals.
- **Combo system**: Collecting crystals within 2 seconds of each other increases the combo multiplier (×0.1 per collect). Combo resets when the timer expires.
- **Daily challenge**: Uses a seeded PRNG (mulberry32) derived from today's date, so all players get the same crystal/enemy/power-up sequence.
- **Achievements**: 15 achievements tracked in localStorage. Toast notification pops up on unlock.
- **Auto-save**: Game state is saved to localStorage every 10 seconds and restored on restart (except in daily challenge mode).

### `manifest.json`
- Standard PWA manifest with app name, icons, fullscreen display, any orientation, and theme colors.
- Pointed to by `<link rel="manifest">` in the HTML.

### `service-worker.js`
- Implements a **cache-first** strategy: pre-caches all app shell files on install.
- On fetch, serves from cache if available, otherwise fetches from network and caches the response.
- Cleans up old caches on activation when a new version is deployed.
- Provides full offline support — the game works without an internet connection after first load.

---

## ▶ How to Run Locally

### Option 1: Simple HTTP Server (Python)
```bash
cd Crystal-Rush
python3 -m http.server 8000
# Open http://localhost:8000 in your browser
```

### Option 2: Node.js
```bash
npx serve .
# or
npx http-server .
```

### Option 3: VS Code Live Server
1. Install the "Live Server" extension in VS Code.
2. Right-click `index.html` → "Open with Live Server".

> **Note:** Service Workers require HTTPS or localhost. The game works without SW on local file:// but PWA features (offline mode, install prompt) need a proper server.

---

## 🌐 How to Deploy Online

### GitHub Pages (free)
1. Push the `Crystal-Rush/` folder to a GitHub repository.
2. Go to **Settings → Pages** → select branch `main` and folder `/ (root)` or `/docs`.
3. Your game will be live at `https://yourusername.github.io/repo-name/`.

### Netlify (free)
1. Drag and drop the `Crystal-Rush/` folder onto [netlify.com/drop](https://app.netlify.com/drop).
2. Instant deployment with HTTPS.

### Vercel (free)
```bash
npx vercel --prod
```

### Any Static Host
The game is 100% static HTML/CSS/JS. Upload the folder to any web host (Apache, Nginx, S3, Firebase Hosting, etc.) and it just works. Make sure:
- MIME types are correct (`.js` → `application/javascript`, `.json` → `application/json`)
- HTTPS is enabled (required for PWA install and Service Worker)

---

## 🎮 How to Customize

### Gameplay

Open `script.js` and find the `CONFIG` object at the top (line ~14):

```javascript
const CONFIG = {
  PLAYER_SPEED: 220,        // ← Change player movement speed
  PLAYER_MAX_HP: 100,       // ← Starting health
  CRYSTAL_VALUE: 5,         // ← Points per crystal
  ENEMY_SPEED: 90,          // ← Base enemy speed
  ENEMY_DAMAGE: 10,         // ← Damage per enemy hit
  BOSS_SPAWN_SCORE_INTERVAL: 100,  // ← Score threshold for boss spawn
  // ... etc
};
```

**To make the game easier:**
- Increase `PLAYER_MAX_HP` (e.g., 200)
- Decrease `ENEMY_SPEED` (e.g., 60)
- Decrease `ENEMY_DAMAGE` (e.g., 5)
- Increase `POWERUP_SPAWN_INTERVAL` (more frequent power-ups)

**To make it harder:**
- Decrease `PLAYER_MAX_HP`
- Increase `ENEMY_SPEED` and `SPEED_INCREASE_PER_WAVE`
- Decrease `ENEMY_SPAWN_INTERVAL`
- Increase `COMBO_WINDOW` (harder to maintain combo)

### Graphics

All rendering is done in Canvas 2D. Key locations in `script.js`:

- **Player shape**: `Player.draw()` — currently a diamond. Change the `ctx.moveTo/lineTo` calls to draw any shape.
- **Enemy shape**: `Enemy.draw()` — currently a triangle. Customize colors in the `fillStyle` property.
- **Boss shape**: `Boss.draw()` — hexagonal. Change the loop count and radius to alter the polygon.
- **Crystal shape**: `Crystal.draw()` — diamond shape.
- **Particle colors**: Change the color strings passed to `particles.burst()` calls.
- **Background**: `Game._drawGameBackground()` — grid pattern. Change `gridSize`, stroke color, or add more layers.
- **Vignette**: `Game._drawVignette()` — adjust gradient stops for stronger/weaker effect.
- **Glow effects**: Each entity's `draw()` method creates `RadialGradient` for glows. Change the color and radius.

### Sounds

All in `AudioManager` class:

- **Crystal collect**: `playCrystalCollect()` — change `osc.frequency` values for different pitch.
- **Player hit**: `playHit()` — change oscillator type (`sine`, `sawtooth`, `square`, `triangle`) and frequency for different character.
- **Boss appear**: `playBossAppear()` — add/remove oscillators for richer/sparser rumble.
- **Background music**: `_playMusicLoop()` — change the `scale` array for different musical mood. Use minor scale notes for darker feel.

### Difficulty

The wave-based difficulty system:
```javascript
// In CONFIG:
DIFFICULTY_SCORE_INTERVAL: 20,   // Difficulty increases every N points
SPEED_INCREASE_PER_WAVE: 12,     // Enemy speed boost per wave
SPAWN_RATE_MULTIPLIER: 0.92,     // Multiply spawn interval (lower = harder)
```

Also adjust `Enemy` and `Boss` constructors for HP/speed scaling.

### Adding New Power-Up Types

1. Add a new entry to the `POWERUP_TYPES` array:
```javascript
{ id: 'doubleScore', name: 'Double Score', color: '#ffd740', icon: '2×', duration: 10 },
```

2. Handle it in `Game._collectPowerup()`:
```javascript
case 'doubleScore':
  this.player.doubleScoreTimer = powerup.type.duration;
  break;
```

3. Apply the effect in `Game._collectCrystal()`:
```javascript
const multiplier = this.player.doubleScoreTimer > 0 ? 2 : 1;
const points = Math.round(crystal.value * this.combo * multiplier);
```

4. Add the timer property to `Player` constructor and decrement it in `Player.update()`.

### Adding New Achievements

Add entries to the `ACHIEVEMENTS` array:
```javascript
{ id: 'custom_id', name: 'Display Name', desc: 'Description text.', icon: '🎯',
  check: s => s.someStat >= value },
```

The `check` function receives a stats object built in `Game._checkAchievements()`. Add new stat properties there if needed.

---

## 📱 Mobile Testing Tips

1. **Chrome DevTools**: Toggle device toolbar (Ctrl+Shift+M) → select iPhone or Android preset.
2. **USB Debugging**: Enable USB debugging on Android → `chrome://inspect` → inspect the tab.
3. **iOS Safari**: Connect iPhone to Mac → Safari → Develop menu → select the device.
4. **PWA Install**: On mobile, tap "Add to Home Screen" from the browser menu. The app will launch in fullscreen mode.

---

## License

Free to use, modify, and distribute.
