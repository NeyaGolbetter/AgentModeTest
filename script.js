/**
 * ═══════════════════════════════════════════════════════════════════════
 * script.js — Crystal Rush
 * A complete 2D top-down survival game built with Canvas API.
 * No external dependencies — pure vanilla JavaScript.
 * ═══════════════════════════════════════════════════════════════════════
 */

'use strict';

/* ── Constants & Configuration ──────────────────────────────────────── */

/** Central game settings — tweak these to customize difficulty & feel. */
const CONFIG = {
  // Player
  PLAYER_RADIUS: 16,
  PLAYER_SPEED: 220,          // pixels / second
  PLAYER_MAX_HP: 100,
  PLAYER_INVULN_TIME: 1.0,    // seconds of invulnerability after hit
  PLAYER_BASE_COLOR: '#7c4dff',

  // Crystals
  CRYSTAL_RADIUS: 10,
  CRYSTAL_VALUE: 5,
  CRYSTAL_SPAWN_INTERVAL: 1.8, // seconds between spawns
  CRYSTAL_MAX: 15,

  // Enemies
  ENEMY_RADIUS: 14,
  ENEMY_SPEED: 90,
  ENEMY_HP: 1,
  ENEMY_DAMAGE: 10,
  ENEMY_SPAWN_INTERVAL: 2.5,
  ENEMY_MAX: 30,
  SPEED_INCREASE_PER_WAVE: 12,
  SPAWN_RATE_MULTIPLIER: 0.92, // lower = faster spawns

  // Bosses
  BOSS_COUNT_TO_WIN: 3,
  BOSS_SPAWN_SCORE_INTERVAL: 100,

  // Power-ups
  POWERUP_RADIUS: 12,
  POWERUP_SPAWN_INTERVAL: 8,
  POWERUP_DURATION: 8,        // seconds
  SPEED_BOOST_MULT: 1.6,
  MAGNET_RADIUS: 150,

  // Combo
  COMBO_WINDOW: 2.0,           // seconds to maintain combo
  COMBO_INCREMENT: 0.1,        // added per collect

  // Difficulty
  DIFFICULTY_SCORE_INTERVAL: 20,

  // Particles
  PARTICLE_POOL_SIZE: 500,

  // World
  WORLD_WIDTH: 2400,
  WORLD_HEIGHT: 2400,
};

/** Achievement definitions */
const ACHIEVEMENTS = [
  { id: 'first_crystal',  name: 'First Sparkle',      desc: 'Collect your first crystal.',         icon: '💎', check: s => s.crystalsCollected >= 1 },
  { id: 'crystals_50',    name: 'Crystal Hoarder',     desc: 'Collect 50 crystals in one run.',      icon: '💎', check: s => s.crystalsCollected >= 50 },
  { id: 'score_100',      name: 'Century Club',        desc: 'Reach a score of 100.',               icon: '⭐', check: s => s.score >= 100 },
  { id: 'score_500',      name: 'Score Master',        desc: 'Reach a score of 500.',               icon: '🌟', check: s => s.score >= 500 },
  { id: 'combo_5',        name: 'Combo King',          desc: 'Reach a combo of x5.',                icon: '🔥', check: s => s.bestCombo >= 5 },
  { id: 'combo_10',       name: 'Unstoppable',         desc: 'Reach a combo of x10.',               icon: '💥', check: s => s.bestCombo >= 10 },
  { id: 'boss_first',     name: 'Boss Slayer',         desc: 'Defeat your first boss.',             icon: '⚔️', check: s => s.bossesDefeated >= 1 },
  { id: 'boss_all',       name: 'Champion',            desc: 'Defeat all 3 bosses.',                icon: '👑', check: s => s.bossesDefeated >= CONFIG.BOSS_COUNT_TO_WIN },
  { id: 'enemies_100',    name: 'Exterminator',        desc: 'Defeat 100 enemies.',                 icon: '💀', check: s => s.enemiesKilled >= 100 },
  { id: 'survive_5min',   name: 'Survivor',            desc: 'Survive for 5 minutes.',              icon: '⏱️', check: s => s.timeAlive >= 300 },
  { id: 'powerup_10',     name: 'Power Collector',     desc: 'Collect 10 power-ups.',               icon: '⚡', check: s => s.powerupsCollected >= 10 },
  { id: 'no_hit_30s',     name: 'Untouchable',         desc: 'Survive 30 seconds without taking damage.', icon: '🛡️', check: s => s.noDamageStreak >= 30 },
  { id: 'daily_play',     name: 'Daily Devotee',       desc: 'Complete a daily challenge.',         icon: '📅', check: s => s.dailyCompleted },
  { id: 'speed_demon',    name: 'Speed Demon',         desc: 'Collect a Speed Boost power-up.',     icon: '👟', check: s => s.speedBoostsUsed >= 1 },
  { id: 'magnet_man',     name: 'Magnet Man',          desc: 'Collect a Magnet power-up.',          icon: '🧲', check: s => s.magnetsUsed >= 1 },
];

/* ── Utility Helpers ────────────────────────────────────────────────── */

/** Clamp value between min and max */
function clamp(v, min, max) { return Math.max(min, Math.min(max, v)); }

/** Distance between two points */
function dist(x1, y1, x2, y2) {
  const dx = x2 - x1, dy = y2 - y1;
  return Math.sqrt(dx * dx + dy * dy);
}

/** Normalize a vector, return {x, y} */
function normalize(x, y) {
  const len = Math.sqrt(x * x + y * y);
  return len === 0 ? { x: 0, y: 0 } : { x: x / len, y: y / len };
}

/** Random float in range [min, max) */
function rand(min, max) { return Math.random() * (max - min) + min; }

/** Random integer in range [min, max] inclusive */
function randInt(min, max) { return Math.floor(rand(min, max + 1)); }

/** Random item from array */
function randChoice(arr) { return arr[randInt(0, arr.length - 1)]; }

/** Angle between two points (radians) */
function angleTo(x1, y1, x2, y2) { return Math.atan2(y2 - y1, x2 - x1); }

/** Simple seeded PRNG (mulberry32) for daily challenges */
function seededRandom(seed) {
  let s = seed | 0;
  return function () {
    s = (s + 0x6D2B79F5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Format seconds as m:ss */
function formatTime(sec) {
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${m}:${s < 10 ? '0' : ''}${s}`;
}

/** Lerp */
function lerp(a, b, t) { return a + (b - a) * t; }

/** Ease out cubic */
function easeOutCubic(t) { return 1 - Math.pow(1 - t, 3); }

/** Collision: circle-circle */
function circlesCollide(ax, ay, ar, bx, by, br) {
  const d = dist(ax, ay, bx, by);
  return d < ar + br;
}

/* ══════════════════════════════════════════════════════════════════════
   AudioManager — Generates all sounds & music with Web Audio API
   ══════════════════════════════════════════════════════════════════════ */

class AudioManager {
  constructor() {
    this.ctx = null;
    this.sfxVolume = 0.7;
    this.musicVolume = 0.5;
    this.musicEnabled = true;
    this.musicPlaying = false;
    this.musicGain = null;
    this.masterGain = null;
    this._musicNodes = [];
  }

  /** Lazily initialize AudioContext (must be called from user gesture). */
  init() {
    if (this.ctx) return;
    this.ctx = new (window.AudioContext || window.webkitAudioContext)();
    this.masterGain = this.ctx.createGain();
    this.masterGain.connect(this.ctx.destination);
    this.musicGain = this.ctx.createGain();
    this.musicGain.gain.value = this.musicVolume;
    this.musicGain.connect(this.masterGain);
  }

  /** Resume context if suspended (required on iOS). */
  resume() {
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume();
    }
  }

  setSfxVolume(v) { this.sfxVolume = clamp(v, 0, 1); }
  setMusicVolume(v) {
    this.musicVolume = clamp(v, 0, 1);
    if (this.musicGain) this.musicGain.gain.value = this.musicVolume;
  }

  /* ── Sound Effect Generators ─────────────────────────────────────── */

  /** Crystal collect: bright ping */
  playCrystalCollect() {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(880, t);
    osc.frequency.exponentialRampToValueAtTime(1760, t + 0.08);
    gain.gain.setValueAtTime(this.sfxVolume * 0.3, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.2);
    osc.connect(gain).connect(this.masterGain);
    osc.start(t);
    osc.stop(t + 0.2);
  }

  /** Player hit: distorted thud */
  playHit() {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(120, t);
    osc.frequency.exponentialRampToValueAtTime(40, t + 0.15);
    gain.gain.setValueAtTime(this.sfxVolume * 0.4, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.25);
    osc.connect(gain).connect(this.masterGain);
    osc.start(t);
    osc.stop(t + 0.25);
  }

  /** Enemy death: pop */
  playEnemyDeath() {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(300, t);
    osc.frequency.exponentialRampToValueAtTime(80, t + 0.1);
    gain.gain.setValueAtTime(this.sfxVolume * 0.25, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.15);
    osc.connect(gain).connect(this.masterGain);
    osc.start(t);
    osc.stop(t + 0.15);
  }

  /** Power-up collect: ascending chime */
  playPowerup() {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const notes = [523, 659, 784, 1047];
    notes.forEach((freq, i) => {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.value = freq;
      const start = t + i * 0.07;
      gain.gain.setValueAtTime(0.001, start);
      gain.gain.linearRampToValueAtTime(this.sfxVolume * 0.2, start + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, start + 0.25);
      osc.connect(gain).connect(this.masterGain);
      osc.start(start);
      osc.stop(start + 0.25);
    });
  }

  /** Boss appear: dramatic low rumble */
  playBossAppear() {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    for (let i = 0; i < 3; i++) {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(50 + i * 15, t);
      osc.frequency.linearRampToValueAtTime(30, t + 1.5);
      gain.gain.setValueAtTime(this.sfxVolume * 0.15, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 1.8);
      osc.connect(gain).connect(this.masterGain);
      osc.start(t);
      osc.stop(t + 1.8);
    }
  }

  /** Boss defeat: triumphant chord */
  playBossDefeat() {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    [261, 329, 392, 523].forEach((freq, i) => {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.value = freq;
      const start = t + i * 0.1;
      gain.gain.setValueAtTime(this.sfxVolume * 0.2, start);
      gain.gain.exponentialRampToValueAtTime(0.001, start + 1.0);
      osc.connect(gain).connect(this.masterGain);
      osc.start(start);
      osc.stop(start + 1.0);
    });
  }

  /** Game over: descending tone */
  playGameOver() {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(440, t);
    osc.frequency.exponentialRampToValueAtTime(110, t + 1.0);
    gain.gain.setValueAtTime(this.sfxVolume * 0.3, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 1.2);
    osc.connect(gain).connect(this.masterGain);
    osc.start(t);
    osc.stop(t + 1.2);
  }

  /** UI click */
  playClick() {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.value = 600;
    gain.gain.setValueAtTime(this.sfxVolume * 0.15, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.06);
    osc.connect(gain).connect(this.masterGain);
    osc.start(t);
    osc.stop(t + 0.06);
  }

  /* ── Procedural Background Music ─────────────────────────────────── */

  startMusic() {
    if (!this.ctx || this.musicPlaying || !this.musicEnabled) return;
    this.musicPlaying = true;
    this._playMusicLoop();
  }

  stopMusic() {
    this.musicPlaying = false;
    this._musicNodes.forEach(n => { try { n.stop(); } catch (_) {} });
    this._musicNodes = [];
  }

  /** Internal: schedule one bar of ambient music, then repeat. */
  _playMusicLoop() {
    if (!this.musicPlaying || !this.ctx) return;
    const t = this.ctx.currentTime;
    const bar = 4; // seconds per bar
    // Pentatonic scale notes (Hz) for an ethereal feel
    const scale = [130.81, 146.83, 164.81, 196.00, 220.00, 261.63, 293.66, 329.63];

    // Pad chord: two soft oscillators
    for (let i = 0; i < 2; i++) {
      const note = scale[randInt(0, 3)];
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = i === 0 ? 'sine' : 'triangle';
      osc.frequency.value = note * (i === 0 ? 1 : 0.5);
      gain.gain.setValueAtTime(0.001, t);
      gain.gain.linearRampToValueAtTime(this.musicVolume * 0.08, t + 0.5);
      gain.gain.linearRampToValueAtTime(this.musicVolume * 0.05, t + bar - 0.5);
      gain.gain.linearRampToValueAtTime(0.001, t + bar);
      osc.connect(gain).connect(this.musicGain);
      osc.start(t);
      osc.stop(t + bar);
      this._musicNodes.push(osc);
    }

    // Gentle arpeggiated notes
    for (let beat = 0; beat < 4; beat++) {
      const note = scale[randInt(2, scale.length - 1)];
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.value = note * 2;
      const bt = t + beat * 1.0 + 0.1;
      gain.gain.setValueAtTime(0.001, bt);
      gain.gain.linearRampToValueAtTime(this.musicVolume * 0.06, bt + 0.05);
      gain.gain.exponentialRampToValueAtTime(0.001, bt + 0.6);
      osc.connect(gain).connect(this.musicGain);
      osc.start(bt);
      osc.stop(bt + 0.7);
      this._musicNodes.push(osc);
    }

    // Schedule next bar
    setTimeout(() => {
      this._musicNodes = [];
      this._playMusicLoop();
    }, bar * 1000 - 100);
  }
}

/* ══════════════════════════════════════════════════════════════════════
   InputManager — Keyboard + Touch Joystick
   ══════════════════════════════════════════════════════════════════════ */

class InputManager {
  constructor() {
    this.keys = {};
    this.joystick = { x: 0, y: 0, active: false };
    this.isMobile = 'ontouchstart' in window || navigator.maxTouchPoints > 0;

    // Keyboard
    window.addEventListener('keydown', e => {
      this.keys[e.code] = true;
      // Prevent scrolling with arrow keys / space
      if (['ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Space'].includes(e.code)) {
        e.preventDefault();
      }
    });
    window.addEventListener('keyup', e => { this.keys[e.code] = false; });

    // Joystick elements
    this.zone = document.getElementById('joystick-zone');
    this.base = document.getElementById('joystick-base');
    this.knob = document.getElementById('joystick-knob');
    this._touchId = null;
    this._baseCenter = { x: 0, y: 0 };
    this._maxDist = 50; // max distance knob can move from center

    this._setupTouch();
  }

  _setupTouch() {
    const zone = this.zone;
    zone.addEventListener('touchstart', e => this._onTouchStart(e), { passive: false });
    zone.addEventListener('touchmove', e => this._onTouchMove(e), { passive: false });
    zone.addEventListener('touchend', e => this._onTouchEnd(e), { passive: false });
    zone.addEventListener('touchcancel', e => this._onTouchEnd(e), { passive: false });
  }

  _onTouchStart(e) {
    e.preventDefault();
    if (this._touchId !== null) return;
    const touch = e.changedTouches[0];
    this._touchId = touch.identifier;
    const rect = this.base.getBoundingClientRect();
    this._baseCenter = {
      x: rect.left + rect.width / 2,
      y: rect.top + rect.height / 2,
    };
    this._updateKnob(touch.clientX, touch.clientY);
  }

  _onTouchMove(e) {
    e.preventDefault();
    for (const touch of e.changedTouches) {
      if (touch.identifier === this._touchId) {
        this._updateKnob(touch.clientX, touch.clientY);
      }
    }
  }

  _onTouchEnd(e) {
    for (const touch of e.changedTouches) {
      if (touch.identifier === this._touchId) {
        this._touchId = null;
        this.joystick = { x: 0, y: 0, active: false };
        this.knob.style.transform = 'translate(0,0)';
      }
    }
  }

  _updateKnob(cx, cy) {
    let dx = cx - this._baseCenter.x;
    let dy = cy - this._baseCenter.y;
    const d = Math.sqrt(dx * dx + dy * dy);
    if (d > this._maxDist) {
      dx = (dx / d) * this._maxDist;
      dy = (dy / d) * this._maxDist;
    }
    this.knob.style.transform = `translate(${dx}px,${dy}px)`;
    this.joystick = {
      x: dx / this._maxDist,
      y: dy / this._maxDist,
      active: true,
    };
  }

  /** Get combined movement vector from keyboard + joystick. */
  getMovement() {
    let mx = 0, my = 0;

    // Keyboard
    if (this.keys['KeyW'] || this.keys['ArrowUp'])    my -= 1;
    if (this.keys['KeyS'] || this.keys['ArrowDown'])  my += 1;
    if (this.keys['KeyA'] || this.keys['ArrowLeft'])  mx -= 1;
    if (this.keys['KeyD'] || this.keys['ArrowRight']) mx += 1;

    // Joystick
    if (this.joystick.active) {
      mx += this.joystick.x;
      my += this.joystick.y;
    }

    // Normalize
    const len = Math.sqrt(mx * mx + my * my);
    if (len > 1) { mx /= len; my /= len; }

    return { x: mx, y: my };
  }
}

/* ══════════════════════════════════════════════════════════════════════
   Particle System — lightweight pooled particles
   ══════════════════════════════════════════════════════════════════════ */

class Particle {
  constructor() { this.active = false; }
  init(x, y, vx, vy, life, color, size, fade = true, shrink = true) {
    this.x = x; this.y = y;
    this.vx = vx; this.vy = vy;
    this.life = life; this.maxLife = life;
    this.color = color; this.size = size; this.baseSize = size;
    this.fade = fade; this.shrink = shrink;
    this.active = true;
  }
  update(dt) {
    if (!this.active) return;
    this.x += this.vx * dt;
    this.y += this.vy * dt;
    this.life -= dt;
    if (this.life <= 0) { this.active = false; return; }
    const t = this.life / this.maxLife;
    if (this.shrink) this.size = this.baseSize * t;
  }
  draw(ctx) {
    if (!this.active) return;
    const alpha = this.fade ? this.life / this.maxLife : 1;
    ctx.globalAlpha = alpha;
    ctx.fillStyle = this.color;
    ctx.beginPath();
    ctx.arc(this.x, this.y, Math.max(0.5, this.size), 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
  }
}

class ParticleSystem {
  constructor(maxParticles) {
    this.pool = [];
    for (let i = 0; i < maxParticles; i++) {
      this.pool.push(new Particle());
    }
  }

  /** Spawn particles in a burst pattern. */
  burst(x, y, count, color, speed, life, size) {
    for (let i = 0; i < count; i++) {
      const p = this.pool.find(p => !p.active);
      if (!p) return;
      const angle = rand(0, Math.PI * 2);
      const spd = rand(speed * 0.3, speed);
      p.init(x, y, Math.cos(angle) * spd, Math.sin(angle) * spd, life, color, size);
    }
  }

  /** Spawn particles in a line/direction. */
  emit(x, y, vx, vy, color, life, size) {
    const p = this.pool.find(p => !p.active);
    if (!p) return;
    p.init(x, y, vx, vy, life, color, size);
  }

  update(dt) {
    for (const p of this.pool) p.update(dt);
  }

  draw(ctx, camX, camY) {
    for (const p of this.pool) {
      if (p.active) {
        p.x -= camX; p.y -= camY;
        p.draw(ctx);
        p.x += camX; p.y += camY;
      }
    }
  }
}

/* ══════════════════════════════════════════════════════════════════════
   Camera — follows player with optional screen shake
   ══════════════════════════════════════════════════════════════════════ */

class Camera {
  constructor() {
    this.x = 0; this.y = 0;
    this.shakeX = 0; this.shakeY = 0;
    this.shakeIntensity = 0;
    this.shakeDuration = 0;
  }

  follow(targetX, targetY, canvasW, canvasH) {
    this.x = targetX - canvasW / 2;
    this.y = targetY - canvasH / 2;
  }

  shake(intensity, duration) {
    this.shakeIntensity = intensity;
    this.shakeDuration = duration;
  }

  update(dt) {
    if (this.shakeDuration > 0) {
      this.shakeDuration -= dt;
      this.shakeX = (Math.random() - 0.5) * 2 * this.shakeIntensity;
      this.shakeY = (Math.random() - 0.5) * 2 * this.shakeIntensity;
    } else {
      this.shakeX = 0; this.shakeY = 0;
    }
  }

  get offsetX() { return Math.round(this.x + this.shakeX); }
  get offsetY() { return Math.round(this.y + this.shakeY); }
}

/* ══════════════════════════════════════════════════════════════════════
   Game Entities
   ══════════════════════════════════════════════════════════════════════ */

/* ── Player ─────────────────────────────────────────────────────────── */

class Player {
  constructor(x, y) {
    this.x = x; this.y = y;
    this.radius = CONFIG.PLAYER_RADIUS;
    this.hp = CONFIG.PLAYER_MAX_HP;
    this.maxHp = CONFIG.PLAYER_MAX_HP;
    this.speed = CONFIG.PLAYER_SPEED;
    this.alive = true;
    this.invulnTimer = 0;
    this.angle = 0; // facing direction (for drawing)

    // Power-up states
    this.speedBoostTimer = 0;
    this.shieldTimer = 0;
    this.magnetTimer = 0;
    this.invincibilityTimer = 0;

    // Visual
    this.color = CONFIG.PLAYER_BASE_COLOR;
    this.pulsePhase = 0;
  }

  get currentSpeed() {
    return this.speed * (this.speedBoostTimer > 0 ? CONFIG.SPEED_BOOST_MULT : 1);
  }

  get isInvulnerable() {
    return this.invulnTimer > 0 || this.invincibilityTimer > 0;
  }

  get hasShield() { return this.shieldTimer > 0; }
  get hasMagnet() { return this.magnetTimer > 0; }

  update(dt, movement, worldW, worldH) {
    this.pulsePhase += dt * 3;
    this.x += movement.x * this.currentSpeed * dt;
    this.y += movement.y * this.currentSpeed * dt;

    // Clamp to world bounds
    this.x = clamp(this.x, this.radius, worldW - this.radius);
    this.y = clamp(this.y, this.radius, worldH - this.radius);

    // Facing angle
    if (Math.abs(movement.x) > 0.01 || Math.abs(movement.y) > 0.01) {
      this.angle = Math.atan2(movement.y, movement.x);
    }

    // Timers
    if (this.invulnTimer > 0) this.invulnTimer -= dt;
    if (this.speedBoostTimer > 0) this.speedBoostTimer -= dt;
    if (this.shieldTimer > 0) this.shieldTimer -= dt;
    if (this.magnetTimer > 0) this.magnetTimer -= dt;
    if (this.invincibilityTimer > 0) this.invincibilityTimer -= dt;
  }

  takeDamage(amount) {
    if (this.isInvulnerable) return false;
    if (this.hasShield) {
      this.shieldTimer = 0;
      this.invulnTimer = CONFIG.PLAYER_INVULN_TIME;
      return true; // absorbed
    }
    this.hp -= amount;
    this.invulnTimer = CONFIG.PLAYER_INVULN_TIME;
    if (this.hp <= 0) {
      this.hp = 0;
      this.alive = false;
    }
    return true;
  }

  heal(amount) {
    this.hp = Math.min(this.maxHp, this.hp + amount);
  }

  draw(ctx, camX, camY) {
    const dx = this.x - camX;
    const dy = this.y - camY;
    const pulse = 1 + Math.sin(this.pulsePhase) * 0.05;

    ctx.save();

    // Invulnerability flash
    if (this.isInvulnerable && Math.floor(this.invulnTimer * 10) % 2 === 0) {
      ctx.globalAlpha = 0.4;
    }

    // Glow
    const gradient = ctx.createRadialGradient(dx, dy, 0, dx, dy, this.radius * 2.5 * pulse);
    gradient.addColorStop(0, this.invincibilityTimer > 0 ? 'rgba(255,215,0,0.3)' : 'rgba(124,77,255,0.25)');
    gradient.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = gradient;
    ctx.beginPath();
    ctx.arc(dx, dy, this.radius * 2.5 * pulse, 0, Math.PI * 2);
    ctx.fill();

    // Shield visual
    if (this.hasShield) {
      ctx.strokeStyle = 'rgba(0,200,255,0.5)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(dx, dy, this.radius * 1.6, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Body
    ctx.translate(dx, dy);
    ctx.rotate(this.angle);

    // Main body — diamond / crystal shape
    const r = this.radius * pulse;
    ctx.fillStyle = this.invincibilityTimer > 0
      ? '#ffd740'
      : (this.speedBoostTimer > 0 ? '#00e5ff' : this.color);
    ctx.beginPath();
    ctx.moveTo(r, 0);
    ctx.lineTo(0, -r * 0.7);
    ctx.lineTo(-r * 0.7, 0);
    ctx.lineTo(0, r * 0.7);
    ctx.closePath();
    ctx.fill();

    // Inner highlight
    ctx.fillStyle = 'rgba(255,255,255,0.25)';
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.35, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }
}

/* ── Enemy ──────────────────────────────────────────────────────────── */

class Enemy {
  constructor(x, y, speed, hp) {
    this.x = x; this.y = y;
    this.radius = CONFIG.ENEMY_RADIUS;
    this.speed = speed;
    this.hp = hp;
    this.maxHp = hp;
    this.alive = true;
    this.angle = 0;
    this.flashTimer = 0;
  }

  update(dt, targetX, targetY, worldW, worldH) {
    const dx = targetX - this.x;
    const dy = targetY - this.y;
    const d = Math.sqrt(dx * dx + dy * dy);
    if (d > 0) {
      this.x += (dx / d) * this.speed * dt;
      this.y += (dy / d) * this.speed * dt;
      this.angle = Math.atan2(dy, dx);
    }
    // Clamp to world
    this.x = clamp(this.x, this.radius, worldW - this.radius);
    this.y = clamp(this.y, this.radius, worldH - this.radius);
    if (this.flashTimer > 0) this.flashTimer -= dt;
  }

  hit(dmg) {
    this.hp -= dmg;
    this.flashTimer = 0.1;
    if (this.hp <= 0) this.alive = false;
  }

  draw(ctx, camX, camY) {
    const dx = this.x - camX;
    const dy = this.y - camY;

    ctx.save();

    // Glow
    const grad = ctx.createRadialGradient(dx, dy, 0, dx, dy, this.radius * 1.8);
    grad.addColorStop(0, 'rgba(255,40,80,0.15)');
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(dx, dy, this.radius * 1.8, 0, Math.PI * 2);
    ctx.fill();

    // Body — triangle pointing at player
    ctx.translate(dx, dy);
    ctx.rotate(this.angle);
    ctx.fillStyle = this.flashTimer > 0 ? '#fff' : '#ff2255';
    ctx.beginPath();
    ctx.moveTo(this.radius, 0);
    ctx.lineTo(-this.radius * 0.6, -this.radius * 0.7);
    ctx.lineTo(-this.radius * 0.6, this.radius * 0.7);
    ctx.closePath();
    ctx.fill();

    // Eye
    ctx.fillStyle = '#fff';
    ctx.beginPath();
    ctx.arc(this.radius * 0.25, 0, 3, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }
}

/* ── Boss ───────────────────────────────────────────────────────────── */

class Boss {
  constructor(x, y, bossIndex) {
    this.x = x; this.y = y;
    this.bossIndex = bossIndex;
    this.radius = 36 + bossIndex * 6;
    this.speed = 60 + bossIndex * 15;
    this.hp = 30 + bossIndex * 25;
    this.maxHp = this.hp;
    this.alive = true;
    this.angle = 0;
    this.attackTimer = 0;
    this.attackCooldown = 2.0 - bossIndex * 0.3;
    this.phase = 0;
    this.phaseTimer = 0;
    this.flashTimer = 0;
    this.projectiles = [];
    this.summonTimer = 0;

    // Boss-specific colors
    const colors = ['#ff2255', '#aa44ff', '#ff8800'];
    this.color = colors[bossIndex] || colors[0];
    this.name = ['Crystal Guardian', 'Shadow Beast', 'Void Lord'][bossIndex] || 'Boss';
  }

  update(dt, playerX, playerY, worldW, worldH) {
    // Move toward player but maintain distance
    const dx = playerX - this.x;
    const dy = playerY - this.y;
    const d = Math.sqrt(dx * dx + dy * dy);
    const desiredDist = 150 + this.bossIndex * 30;

    if (d > desiredDist + 20) {
      this.x += (dx / d) * this.speed * dt;
      this.y += (dy / d) * this.speed * dt;
    } else if (d < desiredDist - 20) {
      this.x -= (dx / d) * this.speed * 0.5 * dt;
      this.y -= (dy / d) * this.speed * 0.5 * dt;
    } else {
      // Strafe
      this.x += (-dy / d) * this.speed * 0.4 * dt;
      this.y += (dx / d) * this.speed * 0.4 * dt;
    }

    this.angle = Math.atan2(dy, dx);
    this.x = clamp(this.x, this.radius, worldW - this.radius);
    this.y = clamp(this.y, this.radius, worldH - this.radius);

    // Attack logic
    this.attackTimer -= dt;
    this.phaseTimer += dt;
    this.summonTimer -= dt;

    if (this.attackTimer <= 0) {
      this._attack(playerX, playerY);
      this.attackTimer = this.attackCooldown;
    }

    // Update projectiles
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const p = this.projectiles[i];
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.life -= dt;
      if (p.life <= 0 || p.x < -50 || p.x > worldW + 50 || p.y < -50 || p.y > worldH + 50) {
        this.projectiles.splice(i, 1);
      }
    }

    if (this.flashTimer > 0) this.flashTimer -= dt;
  }

  _attack(px, py) {
    const angle = angleTo(this.x, this.y, px, py);
    const projSpeed = 200 + this.bossIndex * 40;

    if (this.bossIndex === 0) {
      // Boss 1: Spread shot
      for (let i = -2; i <= 2; i++) {
        const a = angle + i * 0.25;
        this.projectiles.push({
          x: this.x, y: this.y,
          vx: Math.cos(a) * projSpeed,
          vy: Math.sin(a) * projSpeed,
          radius: 6, life: 3, damage: 12
        });
      }
    } else if (this.bossIndex === 1) {
      // Boss 2: Spiral burst
      const count = 8;
      for (let i = 0; i < count; i++) {
        const a = angle + (i / count) * Math.PI * 2;
        this.projectiles.push({
          x: this.x, y: this.y,
          vx: Math.cos(a) * projSpeed * 0.8,
          vy: Math.sin(a) * projSpeed * 0.8,
          radius: 7, life: 2.5, damage: 15
        });
      }
    } else {
      // Boss 3: Aimed + random
      for (let i = 0; i < 5; i++) {
        const a = angle + rand(-0.4, 0.4);
        const spd = projSpeed * rand(0.7, 1.3);
        this.projectiles.push({
          x: this.x, y: this.y,
          vx: Math.cos(a) * spd,
          vy: Math.sin(a) * spd,
          radius: 8, life: 3, damage: 18
        });
      }
    }
  }

  hit(dmg) {
    this.hp -= dmg;
    this.flashTimer = 0.12;
    if (this.hp <= 0) { this.hp = 0; this.alive = false; }
  }

  draw(ctx, camX, camY) {
    const dx = this.x - camX;
    const dy = this.y - camY;

    ctx.save();

    // Large glow
    const grad = ctx.createRadialGradient(dx, dy, 0, dx, dy, this.radius * 2.5);
    const glowColor = this.color + '30';
    grad.addColorStop(0, glowColor);
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(dx, dy, this.radius * 2.5, 0, Math.PI * 2);
    ctx.fill();

    // Body
    ctx.translate(dx, dy);
    ctx.rotate(this.angle);

    // Hexagonal shape
    const r = this.radius;
    ctx.fillStyle = this.flashTimer > 0 ? '#fff' : this.color;
    ctx.beginPath();
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 - Math.PI / 6;
      const px = Math.cos(a) * r;
      const py = Math.sin(a) * r;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();

    // Inner decoration
    ctx.fillStyle = 'rgba(255,255,255,0.15)';
    ctx.beginPath();
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const px = Math.cos(a) * r * 0.5;
      const py = Math.sin(a) * r * 0.5;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();

    // Eye
    ctx.fillStyle = '#fff';
    ctx.beginPath();
    ctx.arc(r * 0.2, 0, r * 0.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = this.color;
    ctx.beginPath();
    ctx.arc(r * 0.25, 0, r * 0.1, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();

    // Draw projectiles
    for (const p of this.projectiles) {
      const px = p.x - camX;
      const py = p.y - camY;
      ctx.save();
      const pGrad = ctx.createRadialGradient(px, py, 0, px, py, p.radius * 2);
      pGrad.addColorStop(0, this.color);
      pGrad.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = pGrad;
      ctx.beginPath();
      ctx.arc(px, py, p.radius * 2, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fff';
      ctx.beginPath();
      ctx.arc(px, py, p.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }
}

/* ── Crystal ────────────────────────────────────────────────────────── */

class Crystal {
  constructor(x, y, value) {
    this.x = x; this.y = y;
    this.radius = CONFIG.CRYSTAL_RADIUS;
    this.value = value || CONFIG.CRYSTAL_VALUE;
    this.alive = true;
    this.phase = rand(0, Math.PI * 2);
    this.bobSpeed = rand(2, 4);
  }

  update(dt) {
    this.phase += dt * this.bobSpeed;
  }

  draw(ctx, camX, camY) {
    const dx = this.x - camX;
    const bobY = this.y - camY + Math.sin(this.phase) * 3;

    ctx.save();

    // Glow
    const grad = ctx.createRadialGradient(dx, bobY, 0, dx, bobY, this.radius * 2.5);
    grad.addColorStop(0, 'rgba(0,229,255,0.3)');
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(dx, bobY, this.radius * 2.5, 0, Math.PI * 2);
    ctx.fill();

    // Diamond shape
    const r = this.radius;
    ctx.fillStyle = '#00e5ff';
    ctx.beginPath();
    ctx.moveTo(dx, bobY - r);
    ctx.lineTo(dx + r * 0.7, bobY);
    ctx.lineTo(dx, bobY + r);
    ctx.lineTo(dx - r * 0.7, bobY);
    ctx.closePath();
    ctx.fill();

    // Highlight
    ctx.fillStyle = 'rgba(255,255,255,0.4)';
    ctx.beginPath();
    ctx.moveTo(dx, bobY - r * 0.5);
    ctx.lineTo(dx + r * 0.3, bobY);
    ctx.lineTo(dx, bobY + r * 0.2);
    ctx.lineTo(dx - r * 0.3, bobY - r * 0.1);
    ctx.closePath();
    ctx.fill();

    ctx.restore();
  }
}

/* ── PowerUp ────────────────────────────────────────────────────────── */

const POWERUP_TYPES = [
  { id: 'speed',        name: 'Speed Boost',   color: '#00e5ff', icon: '⚡', duration: CONFIG.POWERUP_DURATION },
  { id: 'shield',       name: 'Shield',         color: '#4488ff', icon: '🛡', duration: CONFIG.POWERUP_DURATION },
  { id: 'magnet',       name: 'Magnet',         color: '#ff44aa', icon: '🧲', duration: CONFIG.POWERUP_DURATION },
  { id: 'health',       name: 'Health Pack',    color: '#44ff88', icon: '❤️',  duration: 0 },
  { id: 'invincibility', name: 'Invincibility', color: '#ffd740', icon: '⭐', duration: 6 },
];

class PowerUp {
  constructor(x, y, type) {
    this.x = x; this.y = y;
    this.type = type;
    this.radius = CONFIG.POWERUP_RADIUS;
    this.alive = true;
    this.phase = rand(0, Math.PI * 2);
    this.lifetime = 12; // despawn after this many seconds
  }

  update(dt) {
    this.phase += dt * 3;
    this.lifetime -= dt;
    if (this.lifetime <= 0) this.alive = false;
  }

  draw(ctx, camX, camY) {
    const dx = this.x - camX;
    const dy = this.y - camY + Math.sin(this.phase) * 4;

    ctx.save();

    // Blink when about to despawn
    if (this.lifetime < 3 && Math.floor(this.lifetime * 4) % 2 === 0) {
      ctx.globalAlpha = 0.4;
    }

    // Glow
    const grad = ctx.createRadialGradient(dx, dy, 0, dx, dy, this.radius * 2.5);
    grad.addColorStop(0, this.type.color + '40');
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(dx, dy, this.radius * 2.5, 0, Math.PI * 2);
    ctx.fill();

    // Circle body
    ctx.fillStyle = this.type.color;
    ctx.beginPath();
    ctx.arc(dx, dy, this.radius, 0, Math.PI * 2);
    ctx.fill();

    // Border
    ctx.strokeStyle = 'rgba(255,255,255,0.3)';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    // Icon (use a simple shape instead of emoji for canvas compat)
    ctx.fillStyle = '#fff';
    ctx.font = `${this.radius}px sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(this.type.icon, dx, dy + 1);

    ctx.restore();
  }
}

/* ══════════════════════════════════════════════════════════════════════
   Game — Main controller
   ══════════════════════════════════════════════════════════════════════ */

class Game {
  constructor() {
    /* ── Canvas setup ─────────────────────────────────────────────── */
    this.canvas = document.getElementById('gameCanvas');
    this.ctx = this.canvas.getContext('2d');
    this.dpr = window.devicePixelRatio || 1;
    this.resize();
    window.addEventListener('resize', () => this.resize());
    window.addEventListener('orientationchange', () => setTimeout(() => this.resize(), 100));

    /* ── Subsystems ───────────────────────────────────────────────── */
    this.audio = new AudioManager();
    this.input = new InputManager();
    this.particles = new ParticleSystem(CONFIG.PARTICLE_POOL_SIZE);
    this.camera = new Camera();

    /* ── Game state ───────────────────────────────────────────────── */
    this.state = 'menu'; // menu | playing | paused | settings | gameover | victory
    this.isDailyChallenge = false;
    this.dailySeed = 0;
    this.dailyRng = null;

    this.player = null;
    this.enemies = [];
    this.boss = null;
    this.crystals = [];
    this.powerups = [];

    this.score = 0;
    this.highScore = this._loadHighScore();
    this.combo = 1;
    this.comboTimer = 0;
    this.bestCombo = 1;
    this.wave = 0;
    this.bossesDefeated = 0;
    this.gameTime = 0;
    this.crystalsCollected = 0;
    this.enemiesKilled = 0;
    this.powerupsCollected = 0;
    this.noDamageTimer = 0;
    this.noDamageStreak = 0;
    this.speedBoostsUsed = 0;
    this.magnetsUsed = 0;
    this.dailyCompleted = false;

    // Spawn timers
    this.crystalTimer = 0;
    this.enemyTimer = 0;
    this.powerupTimer = 0;

    // Settings
    this.settings = this._loadSettings();

    // FPS tracking
    this.fps = 60;
    this.fpsFrames = 0;
    this.fpsTime = 0;

    // Background animation
    this.bgPhase = 0;

    /* ── DOM refs ─────────────────────────────────────────────────── */
    this._cacheDom();

    /* ── Event bindings ───────────────────────────────────────────── */
    this._bindEvents();

    /* ── Prevent body scroll ──────────────────────────────────────── */
    document.body.addEventListener('touchmove', e => e.preventDefault(), { passive: false });

    /* ── Register Service Worker ──────────────────────────────────── */
    this._registerSW();

    /* ── Start loop ───────────────────────────────────────────────── */
    this.lastTime = performance.now();
    this._loop = this._loop.bind(this);
    requestAnimationFrame(this._loop);

    // Show high score on menu
    this._updateMenuHighScore();
  }

  /* ── Canvas Resize (DPI-aware) ────────────────────────────────────── */
  resize() {
    this.canvas.width = window.innerWidth * this.dpr;
    this.canvas.height = window.innerHeight * this.dpr;
    this.canvas.style.width = window.innerWidth + 'px';
    this.canvas.style.height = window.innerHeight + 'px';
    this.width = window.innerWidth;
    this.height = window.innerHeight;
    this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
  }

  /* ── DOM Cache ────────────────────────────────────────────────────── */
  _cacheDom() {
    const $ = id => document.getElementById(id);
    this.dom = {
      hud:           $('hud'),
      scoreDisplay:  $('score-display'),
      comboDisplay:  $('combo-display'),
      comboValue:    $('combo-value'),
      fpsCounter:    $('fps-counter'),
      healthFill:    $('health-bar-fill'),
      healthText:    $('health-text'),
      bossHud:       $('boss-hud'),
      bossName:      $('boss-name'),
      bossHealthFill:$('boss-health-fill'),
      activePowerups:$('active-powerups'),
      joystickZone:  $('joystick-zone'),
      // Screens
      menuScreen:     $('menu-screen'),
      settingsScreen: $('settings-screen'),
      achievementsScreen: $('achievements-screen'),
      pauseScreen:    $('pause-screen'),
      gameoverScreen: $('gameover-screen'),
      victoryScreen:  $('victory-screen'),
      // Menu
      menuHighscore: $('menu-highscore'),
      // Game over
      goScore:       $('go-score'),
      goCombo:       $('go-combo'),
      goCrystals:    $('go-crystals'),
      goEnemies:     $('go-enemies'),
      goTime:        $('go-time'),
      goHighscoreMsg:$('go-highscore-msg'),
      // Victory
      vScore:        $('v-score'),
      vTime:         $('v-time'),
      // Settings
      sliderSfx:     $('slider-sfx'),
      sliderMusic:   $('slider-music'),
      sliderParticles:$('slider-particles'),
      sfxVal:        $('sfx-val'),
      musicVal:      $('music-val'),
      btnToggleFps:  $('btn-toggle-fps'),
      btnToggleShake:$('btn-toggle-shake'),
      btnToggleMusic:$('btn-toggle-music'),
      // Achievements
      achievementList:$('achievement-list'),
      // Toast
      toast:         $('achievement-toast'),
      toastIcon:     $('toast-icon'),
      toastTitle:    $('toast-title'),
      toastDesc:     $('toast-desc'),
    };
  }

  /* ── Event Bindings ───────────────────────────────────────────────── */
  _bindEvents() {
    const d = this.dom;

    // Menu buttons
    document.getElementById('btn-play').addEventListener('click', () => { this.audio.init(); this.audio.resume(); this.audio.playClick(); this.startGame(false); });
    document.getElementById('btn-daily').addEventListener('click', () => { this.audio.init(); this.audio.resume(); this.audio.playClick(); this.startGame(true); });
    document.getElementById('btn-achievements').addEventListener('click', () => { this.audio.playClick(); this.showScreen('achievements'); });
    document.getElementById('btn-settings-menu').addEventListener('click', () => { this.audio.playClick(); this.showScreen('settings'); });

    // Pause
    document.getElementById('btn-pause').addEventListener('click', () => { this.audio.playClick(); this.pause(); });
    document.getElementById('btn-resume').addEventListener('click', () => { this.audio.playClick(); this.resume(); });
    document.getElementById('btn-pause-settings').addEventListener('click', () => { this.audio.playClick(); this.showScreen('settings'); });
    document.getElementById('btn-quit').addEventListener('click', () => { this.audio.playClick(); this.quitToMenu(); });

    // Fullscreen
    document.getElementById('btn-fullscreen').addEventListener('click', () => this.toggleFullscreen());

    // Game over
    document.getElementById('btn-restart').addEventListener('click', () => { this.audio.playClick(); this.startGame(this.isDailyChallenge); });
    document.getElementById('btn-go-menu').addEventListener('click', () => { this.audio.playClick(); this.quitToMenu(); });

    // Victory
    document.getElementById('btn-v-play').addEventListener('click', () => { this.audio.playClick(); this.startGame(false); });
    document.getElementById('btn-v-menu').addEventListener('click', () => { this.audio.playClick(); this.quitToMenu(); });

    // Settings
    document.getElementById('btn-settings-back').addEventListener('click', () => {
      this.audio.playClick();
      if (this.state === 'paused') this.showScreen('pause');
      else this.showScreen('menu');
    });
    d.sliderSfx.addEventListener('input', () => {
      const v = d.sliderSfx.value;
      d.sfxVal.textContent = v + '%';
      this.settings.sfxVolume = v / 100;
      this.audio.setSfxVolume(v / 100);
      this._saveSettings();
    });
    d.sliderMusic.addEventListener('input', () => {
      const v = d.sliderMusic.value;
      d.musicVal.textContent = v + '%';
      this.settings.musicVolume = v / 100;
      this.audio.setMusicVolume(v / 100);
      this._saveSettings();
    });
    d.sliderParticles.addEventListener('change', () => {
      this.settings.particleQuality = d.sliderParticles.value;
      this._saveSettings();
    });

    // Toggle buttons
    [d.btnToggleFps, d.btnToggleShake, d.btnToggleMusic].forEach(btn => {
      btn.addEventListener('click', () => {
        this.audio.playClick();
        const key = btn.dataset.key;
        this.settings[key] = !this.settings[key];
        btn.textContent = this.settings[key] ? 'ON' : 'OFF';
        btn.classList.toggle('active', this.settings[key]);
        if (key === 'musicEnabled') {
          if (this.settings.musicEnabled) this.audio.startMusic();
          else this.audio.stopMusic();
        }
        this._saveSettings();
      });
    });

    // Achievements back
    document.getElementById('btn-achievements-back').addEventListener('click', () => {
      this.audio.playClick();
      this.showScreen('menu');
    });

    // Keyboard shortcuts
    window.addEventListener('keydown', e => {
      if (e.code === 'Escape' || e.code === 'KeyP') {
        if (this.state === 'playing') this.pause();
        else if (this.state === 'paused') this.resume();
      }
    });
  }

  /* ── Screen Management ────────────────────────────────────────────── */
  showScreen(name) {
    const screens = ['menu', 'settings', 'achievements', 'pause', 'gameover', 'victory'];
    const domMap = {
      menu: this.dom.menuScreen,
      settings: this.dom.settingsScreen,
      achievements: this.dom.achievementsScreen,
      pause: this.dom.pauseScreen,
      gameover: this.dom.gameoverScreen,
      victory: this.dom.victoryScreen,
    };
    screens.forEach(s => domMap[s].classList.add('hidden'));
    if (domMap[name]) domMap[name].classList.remove('hidden');

    if (name === 'achievements') this._renderAchievements();
    if (name === 'settings') this._syncSettingsUI();
  }

  hideAllOverlays() {
    [this.dom.menuScreen, this.dom.settingsScreen, this.dom.achievementsScreen,
     this.dom.pauseScreen, this.dom.gameoverScreen, this.dom.victoryScreen]
      .forEach(el => el.classList.add('hidden'));
  }

  _syncSettingsUI() {
    const d = this.dom;
    d.sliderSfx.value = Math.round(this.settings.sfxVolume * 100);
    d.sfxVal.textContent = d.sliderSfx.value + '%';
    d.sliderMusic.value = Math.round(this.settings.musicVolume * 100);
    d.musicVal.textContent = d.sliderMusic.value + '%';
    d.sliderParticles.value = this.settings.particleQuality;
    [d.btnToggleFps, d.btnToggleShake, d.btnToggleMusic].forEach(btn => {
      const key = btn.dataset.key;
      btn.textContent = this.settings[key] ? 'ON' : 'OFF';
      btn.classList.toggle('active', this.settings[key]);
    });
  }

  /* ── Game Lifecycle ───────────────────────────────────────────────── */

  startGame(daily) {
    this.audio.init();
    this.audio.resume();

    this.isDailyChallenge = daily;
    if (daily) {
      const now = new Date();
      this.dailySeed = now.getFullYear() * 10000 + (now.getMonth() + 1) * 100 + now.getDate();
      this.dailyRng = seededRandom(this.dailySeed);
    } else {
      this.dailyRng = null;
    }

    // Reset state
    this.player = new Player(CONFIG.WORLD_WIDTH / 2, CONFIG.WORLD_HEIGHT / 2);
    this.enemies = [];
    this.boss = null;
    this.crystals = [];
    this.powerups = [];
    this.score = 0;
    this.combo = 1;
    this.comboTimer = 0;
    this.bestCombo = 1;
    this.wave = 0;
    this.bossesDefeated = 0;
    this.gameTime = 0;
    this.crystalsCollected = 0;
    this.enemiesKilled = 0;
    this.powerupsCollected = 0;
    this.noDamageTimer = 0;
    this.noDamageStreak = 0;
    this.speedBoostsUsed = 0;
    this.magnetsUsed = 0;
    this.crystalTimer = 0;
    this.enemyTimer = 0;
    this.powerupTimer = 0;

    this.hideAllOverlays();
    this.dom.hud.classList.remove('hidden');
    this.dom.joystickZone.classList.remove('hidden');
    this.dom.bossHud.classList.add('hidden');
    this.state = 'playing';

    this.audio.startMusic();

    // Load auto-saved progress if exists and not daily
    if (!daily) this._loadAutoSave();
  }

  pause() {
    if (this.state !== 'playing') return;
    this.state = 'paused';
    this.showScreen('pause');
    this.audio.stopMusic();
  }

  resume() {
    if (this.state !== 'paused') return;
    this.state = 'playing';
    this.hideAllOverlays();
    this.lastTime = performance.now();
    if (this.settings.musicEnabled) this.audio.startMusic();
  }

  quitToMenu() {
    this.state = 'menu';
    this.dom.hud.classList.add('hidden');
    this.dom.joystickZone.classList.add('hidden');
    this.dom.bossHud.classList.add('hidden');
    this.audio.stopMusic();
    this.showScreen('menu');
    this._updateMenuHighScore();
  }

  gameOver() {
    this.state = 'gameover';
    this.audio.stopMusic();
    this.audio.playGameOver();

    // Check high score
    const isNewHigh = this.score > this.highScore;
    if (isNewHigh) {
      this.highScore = this.score;
      this._saveHighScore();
    }

    // Update stats
    this.dom.goScore.textContent = this.score;
    this.dom.goCombo.textContent = 'x' + this.bestCombo.toFixed(1);
    this.dom.goCrystals.textContent = this.crystalsCollected;
    this.dom.goEnemies.textContent = this.enemiesKilled;
    this.dom.goTime.textContent = formatTime(this.gameTime);
    this.dom.goHighscoreMsg.classList.toggle('hidden', !isNewHigh);

    this.dom.hud.classList.add('hidden');
    this.dom.joystickZone.classList.add('hidden');
    this.showScreen('gameover');

    // Check achievements
    this._checkAchievements();
    this._clearAutoSave();
  }

  victory() {
    this.state = 'victory';
    this.audio.stopMusic();
    this.audio.playBossDefeat();

    this.dom.vScore.textContent = this.score;
    this.dom.vTime.textContent = formatTime(this.gameTime);

    if (this.score > this.highScore) {
      this.highScore = this.score;
      this._saveHighScore();
    }

    this.dom.hud.classList.add('hidden');
    this.dom.joystickZone.classList.add('hidden');
    this.dom.bossHud.classList.add('hidden');
    this.showScreen('victory');

    this._checkAchievements();
    this._clearAutoSave();
  }

  toggleFullscreen() {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen?.()
        || document.documentElement.webkitRequestFullscreen?.();
    } else {
      document.exitFullscreen?.() || document.webkitExitFullscreen?.();
    }
  }

  /* ── Main Loop ────────────────────────────────────────────────────── */

  _loop(now) {
    requestAnimationFrame(this._loop);

    let dt = (now - this.lastTime) / 1000;
    this.lastTime = now;
    dt = Math.min(dt, 0.05); // cap to avoid spiral of death

    // FPS
    this.fpsFrames++;
    this.fpsTime += dt;
    if (this.fpsTime >= 0.5) {
      this.fps = Math.round(this.fpsFrames / this.fpsTime);
      this.fpsFrames = 0;
      this.fpsTime = 0;
    }

    if (this.state === 'playing') {
      this._update(dt);
    }

    this._draw(dt);
    this._updateHUD();
  }

  /* ── Update (gameplay logic) ──────────────────────────────────────── */

  _update(dt) {
    this.gameTime += dt;
    this.bgPhase += dt * 0.3;

    // Player movement
    const mov = this.input.getMovement();
    this.player.update(dt, mov, CONFIG.WORLD_WIDTH, CONFIG.WORLD_HEIGHT);

    // Camera
    this.camera.follow(this.player.x, this.player.y, this.width, this.height);
    this.camera.update(dt);

    // Combo timer
    if (this.comboTimer > 0) {
      this.comboTimer -= dt;
      if (this.comboTimer <= 0) {
        this.combo = 1;
      }
    }

    // No-damage streak
    this.noDamageTimer += dt;

    // Spawn crystals
    this.crystalTimer -= dt;
    if (this.crystalTimer <= 0 && this.crystals.length < CONFIG.CRYSTAL_MAX) {
      this._spawnCrystal();
      this.crystalTimer = CONFIG.CRYSTAL_SPAWN_INTERVAL * (this.dailyRng ? this.dailyRng() : Math.random() < 0.5 ? 1 : 1.5);
    }

    // Spawn enemies
    this.enemyTimer -= dt;
    const spawnInterval = CONFIG.ENEMY_SPAWN_INTERVAL * Math.pow(CONFIG.SPAWN_RATE_MULTIPLIER, this.wave);
    if (this.enemyTimer <= 0 && this.enemies.length < CONFIG.ENEMY_MAX && !this.boss) {
      this._spawnEnemy();
      this.enemyTimer = spawnInterval;
    }

    // Spawn power-ups
    this.powerupTimer -= dt;
    if (this.powerupTimer <= 0 && this.powerups.length < 3) {
      this._spawnPowerup();
      this.powerupTimer = CONFIG.POWERUP_SPAWN_INTERVAL + rand(-2, 2);
    }

    // Update entities
    for (const c of this.crystals) c.update(dt);
    for (const e of this.enemies) e.update(dt, this.player.x, this.player.y, CONFIG.WORLD_WIDTH, CONFIG.WORLD_HEIGHT);
    for (const p of this.powerups) p.update(dt);
    if (this.boss) this.boss.update(dt, this.player.x, this.player.y, CONFIG.WORLD_WIDTH, CONFIG.WORLD_HEIGHT);

    // Magnet: attract crystals
    if (this.player.hasMagnet) {
      for (const c of this.crystals) {
        const d = dist(this.player.x, this.player.y, c.x, c.y);
        if (d < CONFIG.MAGNET_RADIUS && d > 0) {
          const angle = angleTo(c.x, c.y, this.player.x, this.player.y);
          const pull = (1 - d / CONFIG.MAGNET_RADIUS) * 300;
          c.x += Math.cos(angle) * pull * dt;
          c.y += Math.sin(angle) * pull * dt;
        }
      }
    }

    // Collision: player <-> crystals
    for (let i = this.crystals.length - 1; i >= 0; i--) {
      const c = this.crystals[i];
      if (circlesCollide(this.player.x, this.player.y, this.player.radius, c.x, c.y, c.radius)) {
        this._collectCrystal(c);
        this.crystals.splice(i, 1);
      }
    }

    // Collision: player <-> enemies
    for (const e of this.enemies) {
      if (!e.alive) continue;
      if (circlesCollide(this.player.x, this.player.y, this.player.radius, e.x, e.y, e.radius)) {
        // Contact kills the enemy (risk/reward: you take damage, they die)
        e.alive = false;
        this.enemiesKilled++;
        this.audio.playEnemyDeath();
        this.particles.burst(e.x, e.y, 10, '#ff2255', 180, 0.5, 3);

        // Player takes damage (unless invulnerable)
        if (this.player.takeDamage(CONFIG.ENEMY_DAMAGE)) {
          this.noDamageStreak = Math.max(this.noDamageStreak, this.noDamageTimer);
          this.noDamageTimer = 0;
          this.audio.playHit();
          if (this.settings.screenShake) this.camera.shake(6, 0.2);
          this.particles.burst(this.player.x, this.player.y, 8, '#ff2255', 150, 0.4, 3);
        }

        // If invincible, grant bonus score for each kill
        if (this.player.invincibilityTimer > 0) {
          this.score += 3;
        }
      }
    }

    // Collision: player <-> power-ups
    for (let i = this.powerups.length - 1; i >= 0; i--) {
      const p = this.powerups[i];
      if (!p.alive) { this.powerups.splice(i, 1); continue; }
      if (circlesCollide(this.player.x, this.player.y, this.player.radius, p.x, p.y, p.radius)) {
        this._collectPowerup(p);
        this.powerups.splice(i, 1);
      }
    }

    // Collision: boss projectiles <-> player
    if (this.boss && this.boss.alive) {
      for (let i = this.boss.projectiles.length - 1; i >= 0; i--) {
        const p = this.boss.projectiles[i];
        if (circlesCollide(this.player.x, this.player.y, this.player.radius, p.x, p.y, p.radius)) {
          if (this.player.takeDamage(p.damage)) {
            this.noDamageStreak = Math.max(this.noDamageStreak, this.noDamageTimer);
            this.noDamageTimer = 0;
            this.audio.playHit();
            if (this.settings.screenShake) this.camera.shake(8, 0.3);
            this.particles.burst(this.player.x, this.player.y, 12, '#ff4466', 200, 0.5, 4);
          }
          this.boss.projectiles.splice(i, 1);
        }
      }

      // Collision: player <-> boss body — player can damage boss on contact
      if (circlesCollide(this.player.x, this.player.y, this.player.radius, this.boss.x, this.boss.y, this.boss.radius)) {
        // Player damages boss on contact
        this.boss.hit(2);
        this.particles.burst(this.boss.x, this.boss.y, 5, this.boss.color, 120, 0.3, 3);
        this.audio.playEnemyDeath();

        // Player takes damage from boss contact
        if (this.player.takeDamage(15)) {
          this.noDamageStreak = Math.max(this.noDamageStreak, this.noDamageTimer);
          this.noDamageTimer = 0;
          this.audio.playHit();
          if (this.settings.screenShake) this.camera.shake(10, 0.4);
          this.particles.burst(this.player.x, this.player.y, 12, '#ff4466', 200, 0.5, 4);
        }
        // Push player away
        const angle = angleTo(this.boss.x, this.boss.y, this.player.x, this.player.y);
        this.player.x += Math.cos(angle) * 80;
        this.player.y += Math.sin(angle) * 80;
      }
    }

    // Clean dead enemies
    this.enemies = this.enemies.filter(e => e.alive);

    // Clean dead crystals
    this.crystals = this.crystals.filter(c => c.alive);

    // Boss death
    if (this.boss && !this.boss.alive) {
      this.bossesDefeated++;
      this.audio.playBossDefeat();
      if (this.settings.screenShake) this.camera.shake(12, 0.5);
      this.particles.burst(this.boss.x, this.boss.y, 40, this.boss.color, 300, 1.0, 5);
      this.score += 50;
      this.boss = null;
      this.dom.bossHud.classList.add('hidden');

      if (this.bossesDefeated >= CONFIG.BOSS_COUNT_TO_WIN) {
        this.victory();
        return;
      }
    }

    // Difficulty scaling
    const newWave = Math.floor(this.score / CONFIG.DIFFICULTY_SCORE_INTERVAL);
    if (newWave > this.wave) {
      this.wave = newWave;
    }

    // Boss spawning
    const bossIndex = this.bossesDefeated;
    if (!this.boss && bossIndex < CONFIG.BOSS_COUNT_TO_WIN &&
        this.score >= (bossIndex + 1) * CONFIG.BOSS_SPAWN_SCORE_INTERVAL) {
      this._spawnBoss(bossIndex);
    }

    // Player death
    if (!this.player.alive) {
      this.gameOver();
    }

    // Auto-save every 10 seconds
    if (Math.floor(this.gameTime) % 10 === 0 && Math.floor(this.gameTime) !== Math.floor(this.gameTime - dt)) {
      this._autoSave();
    }

    // Particles
    this.particles.update(dt);

    // Ambient particles from player
    if (Math.random() < 0.3) {
      this.particles.emit(
        this.player.x + rand(-10, 10),
        this.player.y + rand(-10, 10),
        rand(-20, 20), rand(-30, -10),
        this.player.invincibilityTimer > 0 ? '#ffd740' : '#7c4dff55',
        rand(0.3, 0.8), rand(1, 3)
      );
    }
  }

  /* ── Spawners ─────────────────────────────────────────────────────── */

  _spawnCrystal() {
    const margin = 50;
    const x = rand(margin, CONFIG.WORLD_WIDTH - margin);
    const y = rand(margin, CONFIG.WORLD_HEIGHT - margin);
    // Don't spawn too close to player
    if (dist(x, y, this.player.x, this.player.y) < 100) return;
    this.crystals.push(new Crystal(x, y, CONFIG.CRYSTAL_VALUE + this.wave));
  }

  _spawnEnemy() {
    // Spawn from edges, away from player
    const side = randInt(0, 3);
    let x, y;
    const margin = 80;
    switch (side) {
      case 0: x = rand(margin, CONFIG.WORLD_WIDTH - margin); y = -margin; break;
      case 1: x = CONFIG.WORLD_WIDTH + margin; y = rand(margin, CONFIG.WORLD_HEIGHT - margin); break;
      case 2: x = rand(margin, CONFIG.WORLD_WIDTH - margin); y = CONFIG.WORLD_HEIGHT + margin; break;
      default: x = -margin; y = rand(margin, CONFIG.WORLD_HEIGHT - margin); break;
    }
    const speed = CONFIG.ENEMY_SPEED + this.wave * CONFIG.SPEED_INCREASE_PER_WAVE;
    const hp = CONFIG.ENEMY_HP + Math.floor(this.wave / 3);
    this.enemies.push(new Enemy(x, y, speed, hp));
  }

  _spawnBoss(index) {
    const angle = rand(0, Math.PI * 2);
    const d = 400;
    const x = this.player.x + Math.cos(angle) * d;
    const y = this.player.y + Math.sin(angle) * d;
    this.boss = new Boss(
      clamp(x, 100, CONFIG.WORLD_WIDTH - 100),
      clamp(y, 100, CONFIG.WORLD_HEIGHT - 100),
      index
    );
    this.audio.playBossAppear();
    this.dom.bossHud.classList.remove('hidden');
    this.dom.bossName.textContent = this.boss.name;
    if (this.settings.screenShake) this.camera.shake(8, 0.6);
  }

  _spawnPowerup() {
    const margin = 60;
    const x = rand(margin, CONFIG.WORLD_WIDTH - margin);
    const y = rand(margin, CONFIG.WORLD_HEIGHT - margin);
    if (dist(x, y, this.player.x, this.player.y) < 80) return;
    const type = randChoice(POWERUP_TYPES);
    this.powerups.push(new PowerUp(x, y, type));
  }

  /* ── Collectors ───────────────────────────────────────────────────── */

  _collectCrystal(crystal) {
    // Combo
    this.comboTimer = CONFIG.COMBO_WINDOW;
    this.combo += CONFIG.COMBO_INCREMENT;
    if (this.combo > this.bestCombo) this.bestCombo = this.combo;

    const points = Math.round(crystal.value * this.combo);
    this.score += points;
    this.crystalsCollected++;

    this.audio.playCrystalCollect();
    this.particles.burst(crystal.x, crystal.y, 6, '#00e5ff', 120, 0.4, 2);
  }

  _collectPowerup(powerup) {
    this.powerupsCollected++;
    this.audio.playPowerup();
    this.particles.burst(powerup.x, powerup.y, 15, powerup.type.color, 200, 0.6, 3);

    switch (powerup.type.id) {
      case 'speed':
        this.player.speedBoostTimer = powerup.type.duration;
        this.speedBoostsUsed++;
        break;
      case 'shield':
        this.player.shieldTimer = powerup.type.duration;
        break;
      case 'magnet':
        this.player.magnetTimer = powerup.type.duration;
        this.magnetsUsed++;
        break;
      case 'health':
        this.player.heal(35);
        break;
      case 'invincibility':
        this.player.invincibilityTimer = powerup.type.duration;
        break;
    }
  }

  /* ── Drawing ──────────────────────────────────────────────────────── */

  _draw(dt) {
    const ctx = this.ctx;
    const w = this.width;
    const h = this.height;
    const cx = this.camera.offsetX;
    const cy = this.camera.offsetY;

    // Clear
    ctx.fillStyle = '#0a0a1a';
    ctx.fillRect(0, 0, w, h);

    if (this.state === 'menu' || this.state === 'settings' || this.state === 'achievements') {
      this._drawMenuBackground(ctx, w, h);
      return;
    }

    // Animated background
    this._drawGameBackground(ctx, w, h, cx, cy);

    // World border
    this._drawWorldBorder(ctx, cx, cy);

    // Crystals
    for (const c of this.crystals) c.draw(ctx, cx, cy);

    // Power-ups
    for (const p of this.powerups) p.draw(ctx, cx, cy);

    // Enemies
    for (const e of this.enemies) e.draw(ctx, cx, cy);

    // Boss
    if (this.boss) this.boss.draw(ctx, cx, cy);

    // Player
    this.player.draw(ctx, cx, cy);

    // Particles
    this.particles.draw(ctx, cx, cy);

    // Vignette
    this._drawVignette(ctx, w, h);

    // Low health warning
    if (this.player.hp < 30 && this.player.alive) {
      const alpha = (Math.sin(this.gameTime * 6) * 0.5 + 0.5) * 0.15;
      ctx.fillStyle = `rgba(255,0,0,${alpha})`;
      ctx.fillRect(0, 0, w, h);
    }
  }

  /** Animated starfield background for menus */
  _drawMenuBackground(ctx, w, h) {
    ctx.save();
    const t = performance.now() / 1000;
    for (let i = 0; i < 60; i++) {
      const x = ((i * 137.5 + t * 10 * (i % 3 + 1)) % (w + 20)) - 10;
      const y = ((i * 213.7 + t * 5 * (i % 2 + 1)) % (h + 20)) - 10;
      const s = (Math.sin(t * 2 + i) * 0.5 + 0.5) * 2 + 0.5;
      ctx.fillStyle = `rgba(124,77,255,${0.15 + Math.sin(t + i) * 0.1})`;
      ctx.beginPath();
      ctx.arc(x, y, s, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  /** Grid + subtle glow background for gameplay */
  _drawGameBackground(ctx, w, h, cx, cy) {
    ctx.save();

    // Grid
    const gridSize = 80;
    const startX = Math.floor(cx / gridSize) * gridSize;
    const startY = Math.floor(cy / gridSize) * gridSize;

    ctx.strokeStyle = 'rgba(108,60,224,0.06)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let x = startX; x < cx + w + gridSize; x += gridSize) {
      ctx.moveTo(x - cx, 0);
      ctx.lineTo(x - cx, h);
    }
    for (let y = startY; y < cy + h + gridSize; y += gridSize) {
      ctx.moveTo(0, y - cy);
      ctx.lineTo(w, y - cy);
    }
    ctx.stroke();

    // Subtle radial glow at center of world
    const worldCx = CONFIG.WORLD_WIDTH / 2 - cx;
    const worldCy = CONFIG.WORLD_HEIGHT / 2 - cy;
    const grad = ctx.createRadialGradient(worldCx, worldCy, 0, worldCx, worldCy, 400);
    grad.addColorStop(0, 'rgba(108,60,224,0.04)');
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    ctx.restore();
  }

  /** Draw world boundary */
  _drawWorldBorder(ctx, cx, cy) {
    ctx.save();
    ctx.strokeStyle = 'rgba(124,77,255,0.4)';
    ctx.lineWidth = 3;
    ctx.setLineDash([12, 8]);
    ctx.strokeRect(-cx, -cy, CONFIG.WORLD_WIDTH, CONFIG.WORLD_HEIGHT);
    ctx.setLineDash([]);
    ctx.restore();
  }

  /** Vignette effect */
  _drawVignette(ctx, w, h) {
    const grad = ctx.createRadialGradient(w / 2, h / 2, w * 0.3, w / 2, h / 2, w * 0.75);
    grad.addColorStop(0, 'rgba(0,0,0,0)');
    grad.addColorStop(1, 'rgba(0,0,0,0.4)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);
  }

  /* ── HUD Updates ──────────────────────────────────────────────────── */

  _updateHUD() {
    if (this.state !== 'playing') return;

    // Score
    this.dom.scoreDisplay.textContent = this.score;

    // Combo
    if (this.combo > 1.05) {
      this.dom.comboDisplay.classList.remove('hidden');
      this.dom.comboValue.textContent = this.combo.toFixed(1);
    } else {
      this.dom.comboDisplay.classList.add('hidden');
    }

    // FPS
    if (this.settings.showFPS) {
      this.dom.fpsCounter.classList.remove('hidden');
      this.dom.fpsCounter.textContent = this.fps + ' FPS';
    } else {
      this.dom.fpsCounter.classList.add('hidden');
    }

    // Health
    const hpPct = (this.player.hp / this.player.maxHp) * 100;
    this.dom.healthFill.style.width = hpPct + '%';
    this.dom.healthText.textContent = Math.ceil(this.player.hp);

    // Boss health
    if (this.boss && this.boss.alive) {
      const bPct = (this.boss.hp / this.boss.maxHp) * 100;
      this.dom.bossHealthFill.style.width = bPct + '%';
    }

    // Active power-ups
    this._renderActivePowerups();
  }

  _renderActivePowerups() {
    const container = this.dom.activePowerups;
    const p = this.player;
    const entries = [
      { timer: p.speedBoostTimer, max: CONFIG.POWERUP_DURATION, icon: '⚡', color: '#00e5ff' },
      { timer: p.shieldTimer, max: CONFIG.POWERUP_DURATION, icon: '🛡', color: '#4488ff' },
      { timer: p.magnetTimer, max: CONFIG.POWERUP_DURATION, icon: '🧲', color: '#ff44aa' },
      { timer: p.invincibilityTimer, max: 6, icon: '⭐', color: '#ffd740' },
    ];
    const active = entries.filter(e => e.timer > 0);

    // Only rebuild DOM if count changed
    if (active.length !== container.childElementCount) {
      container.innerHTML = '';
      for (const e of active) {
        const div = document.createElement('div');
        div.className = 'powerup-icon';
        div.style.background = e.color + '30';
        div.style.borderColor = e.color + '60';
        div.textContent = e.icon;
        const bar = document.createElement('div');
        bar.className = 'pw-timer';
        div.appendChild(bar);
        container.appendChild(div);
      }
    }

    // Update timers
    const children = container.children;
    for (let i = 0; i < active.length && i < children.length; i++) {
      const bar = children[i].querySelector('.pw-timer');
      if (bar) bar.style.width = ((active[i].timer / active[i].max) * 100) + '%';
    }
  }

  /* ── Achievements ─────────────────────────────────────────────────── */

  _checkAchievements() {
    const stats = {
      score: this.score,
      crystalsCollected: this.crystalsCollected,
      bestCombo: this.bestCombo,
      bossesDefeated: this.bossesDefeated,
      enemiesKilled: this.enemiesKilled,
      timeAlive: this.gameTime,
      powerupsCollected: this.powerupsCollected,
      noDamageStreak: this.noDamageStreak,
      dailyCompleted: this.isDailyChallenge && this.state === 'victory',
      speedBoostsUsed: this.speedBoostsUsed,
      magnetsUsed: this.magnetsUsed,
    };

    const unlocked = this._loadAchievements();
    let newUnlock = false;

    for (const ach of ACHIEVEMENTS) {
      if (!unlocked.includes(ach.id) && ach.check(stats)) {
        unlocked.push(ach.id);
        this._showToast(ach.icon, ach.name, ach.desc);
        newUnlock = true;
      }
    }

    if (newUnlock) this._saveAchievements(unlocked);
  }

  _renderAchievements() {
    const unlocked = this._loadAchievements();
    const list = this.dom.achievementList;
    list.innerHTML = '';

    for (const ach of ACHIEVEMENTS) {
      const isUnlocked = unlocked.includes(ach.id);
      const item = document.createElement('div');
      item.className = 'achievement-item ' + (isUnlocked ? 'unlocked' : 'locked');
      item.innerHTML = `
        <span class="achievement-icon">${ach.icon}</span>
        <div class="achievement-info">
          <div class="ach-name">${ach.name}</div>
          <div class="ach-desc">${ach.desc}</div>
        </div>
      `;
      list.appendChild(item);
    }
  }

  _showToast(icon, title, desc) {
    this.dom.toastIcon.textContent = icon;
    this.dom.toastTitle.textContent = title;
    this.dom.toastDesc.textContent = desc;
    this.dom.toast.classList.remove('hidden');
    this.dom.toast.classList.add('show');
    setTimeout(() => {
      this.dom.toast.classList.remove('show');
      setTimeout(() => this.dom.toast.classList.add('hidden'), 400);
    }, 3000);
  }

  /* ── localStorage Persistence ─────────────────────────────────────── */

  _loadHighScore() {
    try { return parseInt(localStorage.getItem('cr_highscore')) || 0; } catch { return 0; }
  }

  _saveHighScore() {
    try { localStorage.setItem('cr_highscore', this.highScore); } catch {}
  }

  _loadAchievements() {
    try { return JSON.parse(localStorage.getItem('cr_achievements')) || []; } catch { return []; }
  }

  _saveAchievements(list) {
    try { localStorage.setItem('cr_achievements', JSON.stringify(list)); } catch {}
  }

  _loadSettings() {
    const defaults = {
      sfxVolume: 0.7,
      musicVolume: 0.5,
      particleQuality: 'medium',
      showFPS: true,
      screenShake: true,
      musicEnabled: true,
    };
    try {
      const saved = JSON.parse(localStorage.getItem('cr_settings'));
      return { ...defaults, ...saved };
    } catch { return defaults; }
  }

  _saveSettings() {
    try { localStorage.setItem('cr_settings', JSON.stringify(this.settings)); } catch {}
  }

  _autoSave() {
    if (this.isDailyChallenge) return;
    try {
      const data = {
        score: this.score,
        wave: this.wave,
        bossesDefeated: this.bossesDefeated,
        gameTime: this.gameTime,
        crystalsCollected: this.crystalsCollected,
        enemiesKilled: this.enemiesKilled,
        playerHp: this.player.hp,
        playerX: this.player.x,
        playerY: this.player.y,
        combo: this.combo,
        bestCombo: this.bestCombo,
      };
      localStorage.setItem('cr_autosave', JSON.stringify(data));
    } catch {}
  }

  _loadAutoSave() {
    try {
      const data = JSON.parse(localStorage.getItem('cr_autosave'));
      if (!data) return;
      // Only load if it was a meaningful save
      if (data.score > 0) {
        this.score = data.score;
        this.wave = data.wave;
        this.bossesDefeated = data.bossesDefeated;
        this.gameTime = data.gameTime;
        this.crystalsCollected = data.crystalsCollected;
        this.enemiesKilled = data.enemiesKilled;
        this.player.hp = data.playerHp;
        this.player.x = data.playerX;
        this.player.y = data.playerY;
        this.combo = data.combo;
        this.bestCombo = data.bestCombo;
      }
    } catch {}
  }

  _clearAutoSave() {
    try { localStorage.removeItem('cr_autosave'); } catch {}
  }

  _updateMenuHighScore() {
    this.dom.menuHighscore.textContent = this.highScore;
  }

  /* ── Service Worker ───────────────────────────────────────────────── */

  _registerSW() {
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.register('./service-worker.js')
        .then(reg => console.log('[App] SW registered:', reg.scope))
        .catch(err => console.warn('[App] SW registration failed:', err));
    }
  }
}

/* ══════════════════════════════════════════════════════════════════════
   Boot
   ══════════════════════════════════════════════════════════════════════ */

window.addEventListener('DOMContentLoaded', () => {
  window.game = new Game();
});
