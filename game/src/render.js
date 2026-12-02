// NEON RIFT DEFENDER — drawing only: the world's state and the current screen in, pixels out.
// The 1280x720 playfield is scaled to fit the window and centred. Neon vector ships over a
// parallax starfield and drifting nebulae, particle bursts, floating score popups, screen
// shake, and a HUD that always shows score (top centre), wave (top left) and lives (top right).
import {
  FIELD, FONT, FONT_DISPLAY, KIND_DART, KIND_SPLITTER, KIND_TANK, KIND_WEAVER,
  PALETTE, PLAYER, POWERUPS,
} from './config.js';
import { createRandom } from './random.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

const ENEMY_COLORS = { [KIND_DART]: PALETTE.dart, [KIND_WEAVER]: PALETTE.weaver, [KIND_TANK]: PALETTE.tank, [KIND_SPLITTER]: PALETTE.splitter };
const PARTICLE_COLORS = [PALETTE.dart, PALETTE.weaver, PALETTE.tank, PALETTE.splitter, PALETTE.shield, PALETTE.playerCore];

function makeStars() {
  const rng = createRandom(987654321);
  const stars = [];
  for (let i = 0; i < 150; i += 1) {
    stars.push({ x: rng() * FIELD.width, y: rng() * FIELD.height, layer: 1 + Math.floor(rng() * 3), size: 1 + rng() * 2 });
  }
  return stars;
}

export function createRenderer(canvas) {
  const context = canvas.getContext('2d');
  const view = { scale: 1, x: 0, y: 0 };
  const stars = makeStars();

  function resize() {
    const ratio = window.devicePixelRatio || 1;
    const width = Math.round(window.innerWidth * ratio);
    const height = Math.round(window.innerHeight * ratio);
    canvas.width = width;
    canvas.height = height;
    view.scale = Math.min(width / FIELD.width, height / FIELD.height);
    view.x = (width - FIELD.width * view.scale) / 2;
    view.y = (height - FIELD.height * view.scale) / 2;
  }

  function toField(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    const ratio = window.devicePixelRatio || 1;
    const px = (clientX - rect.left) * ratio;
    const py = (clientY - rect.top) * ratio;
    return { x: (px - view.x) / view.scale, y: (py - view.y) / view.scale };
  }

  function text(value, x, y, size, color, align, display) {
    context.font = (display ? '900 ' : '700 ') + size + 'px ' + (display ? FONT_DISPLAY : FONT);
    context.fillStyle = color;
    context.textAlign = align;
    context.fillText(value, x, y);
  }

  function drawBackground(state) {
    const grad = context.createLinearGradient(0, 0, 0, FIELD.height);
    grad.addColorStop(0, PALETTE.deep);
    grad.addColorStop(0.55, '#070a1e');
    grad.addColorStop(1, PALETTE.backdrop);
    context.fillStyle = grad;
    context.fillRect(0, 0, FIELD.width, FIELD.height);

    const t = state.elapsed;
    const blobs = [
      { x: 300 + Math.sin(t * 0.05) * 60, y: 180 + Math.cos(t * 0.04) * 40, r: 340, c: PALETTE.nebulaA },
      { x: 980 + Math.cos(t * 0.045) * 70, y: 480 + Math.sin(t * 0.05) * 50, r: 380, c: PALETTE.nebulaB },
      { x: 640 + Math.sin(t * 0.03 + 2) * 80, y: 620, r: 300, c: PALETTE.nebulaA },
    ];
    for (const b of blobs) {
      const g = context.createRadialGradient(b.x, b.y, 0, b.x, b.y, b.r);
      g.addColorStop(0, b.c);
      g.addColorStop(1, 'rgba(0,0,0,0)');
      context.fillStyle = g;
      context.fillRect(b.x - b.r, b.y - b.r, b.r * 2, b.r * 2);
    }

    const px = (state.player.x - FIELD.width / 2) * 0.02;
    const py = (state.player.y - FIELD.height / 2) * 0.02;
    for (const s of stars) {
      const drift = (s.y + t * s.layer * 7) % FIELD.height;
      const alpha = 0.25 + s.layer * 0.2;
      context.globalAlpha = alpha;
      context.fillStyle = '#cfe6ff';
      context.fillRect(s.x - px * s.layer, drift - py * s.layer, s.size, s.size);
    }
    context.globalAlpha = 1;

    context.strokeStyle = PALETTE.grid;
    context.lineWidth = 1;
    context.beginPath();
    for (let x = 0; x <= FIELD.width; x += 80) {
      context.moveTo(x, 0);
      context.lineTo(x, FIELD.height);
    }
    for (let y = 0; y <= FIELD.height; y += 80) {
      context.moveTo(0, y);
      context.lineTo(FIELD.width, y);
    }
    context.stroke();
  }

  function drawDart(e, color) {
    const angle = Math.atan2(e.vy, e.vx);
    context.save();
    context.translate(e.x, e.y);
    context.rotate(angle);
    context.fillStyle = color;
    context.beginPath();
    context.moveTo(16, 0);
    context.lineTo(-10, 9);
    context.lineTo(-6, 0);
    context.lineTo(-10, -9);
    context.closePath();
    context.fill();
    context.fillStyle = '#ffffff';
    context.fillRect(6, -2, 4, 4);
    context.restore();
  }

  function drawWeaver(e, color) {
    context.save();
    context.translate(e.x, e.y);
    context.rotate(Math.sin(e.age * 3.2 + e.phase) * 0.35);
    context.fillStyle = color;
    context.beginPath();
    context.moveTo(0, 18);
    context.lineTo(15, 0);
    context.lineTo(0, -18);
    context.lineTo(-15, 0);
    context.closePath();
    context.fill();
    context.fillStyle = '#3a2200';
    context.beginPath();
    context.arc(0, 0, 5, 0, Math.PI * 2);
    context.fill();
    context.restore();
  }

  function drawTank(e, color) {
    context.save();
    context.translate(e.x, e.y);
    context.rotate(e.age * 0.4);
    context.fillStyle = color;
    context.beginPath();
    for (let i = 0; i < 6; i += 1) {
      const a = (i / 6) * Math.PI * 2;
      const x = Math.cos(a) * e.radius;
      const y = Math.sin(a) * e.radius;
      if (i === 0) context.moveTo(x, y);
      else context.lineTo(x, y);
    }
    context.closePath();
    context.fill();
    context.rotate(-e.age * 0.8);
    context.strokeStyle = '#ffffff';
    context.lineWidth = 3;
    context.beginPath();
    context.arc(0, 0, e.radius * 0.55, 0, Math.PI * 2);
    context.stroke();
    context.restore();
    const w = e.radius * 2;
    context.fillStyle = 'rgba(255,255,255,0.25)';
    context.fillRect(e.x - e.radius, e.y - e.radius - 12, w, 5);
    context.fillStyle = PALETTE.good;
    context.fillRect(e.x - e.radius, e.y - e.radius - 12, w * Math.max(0, e.hp / e.maxHp), 5);
  }

  function drawSplitter(e, color) {
    context.save();
    context.translate(e.x, e.y);
    const pulse = 1 + Math.sin(e.age * 5) * 0.08;
    context.scale(pulse, pulse);
    context.fillStyle = color;
    context.beginPath();
    context.arc(0, 0, e.radius, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = '#06351d';
    for (const [ox, oy] of [[-7, -4], [7, -4], [0, 7]]) {
      context.beginPath();
      context.arc(ox, oy, 4.5, 0, Math.PI * 2);
      context.fill();
    }
    context.restore();
  }

  function drawEnemies(state) {
    for (const e of state.enemies) {
      if (!e.active) continue;
      const color = e.flash > 0.4 ? '#ffffff' : ENEMY_COLORS[e.kind];
      // Soft neon halo so every hostile pops against the starfield.
      context.globalAlpha = 0.16;
      context.fillStyle = ENEMY_COLORS[e.kind];
      context.beginPath();
      context.arc(e.x, e.y, e.radius * 1.8, 0, Math.PI * 2);
      context.fill();
      context.globalAlpha = 1;
      if (e.kind === KIND_DART) drawDart(e, color);
      else if (e.kind === KIND_WEAVER) drawWeaver(e, color);
      else if (e.kind === KIND_TANK) drawTank(e, color);
      else drawSplitter(e, color);
    }
  }

  function drawPlayer(state) {
    const p = state.player;
    if (state.lives <= 0) return;
    if (p.invulnerable > 0 && Math.floor(p.invulnerable * 12) % 2 === 0) return;
    context.save();
    context.translate(p.x, p.y);
    context.rotate(p.angle);
    context.scale(1.35, 1.35);
    const flame = 10 + Math.sin(state.elapsed * 30) * 4 + Math.sqrt(p.vx * p.vx + p.vy * p.vy) * 0.03;
    context.fillStyle = '#ff9f1c';
    context.beginPath();
    context.moveTo(-14, 5);
    context.lineTo(-14 - flame, 0);
    context.lineTo(-14, -5);
    context.closePath();
    context.fill();
    context.fillStyle = PALETTE.player;
    context.beginPath();
    context.moveTo(22, 0);
    context.lineTo(-12, 13);
    context.lineTo(-7, 0);
    context.lineTo(-12, -13);
    context.closePath();
    context.fill();
    context.fillStyle = PALETTE.playerCore;
    context.beginPath();
    context.arc(4, 0, 5, 0, Math.PI * 2);
    context.fill();
    context.restore();
    if (p.shield) {
      context.strokeStyle = PALETTE.shield;
      context.lineWidth = 2.5;
      context.globalAlpha = 0.65 + Math.sin(state.elapsed * 6) * 0.25;
      context.beginPath();
      context.arc(p.x, p.y, p.radius + 10, 0, Math.PI * 2);
      context.stroke();
      context.globalAlpha = 1;
    }
  }

  function drawBullets(state) {
    context.lineWidth = 3.5;
    context.strokeStyle = PALETTE.bullet;
    context.beginPath();
    for (const b of state.bullets) {
      if (!b.active) continue;
      context.moveTo(b.x - b.vx * 0.03, b.y - b.vy * 0.03);
      context.lineTo(b.x, b.y);
    }
    context.stroke();
    context.fillStyle = PALETTE.enemyBullet;
    for (const b of state.enemyBullets) {
      if (!b.active) continue;
      context.beginPath();
      context.arc(b.x, b.y, 5, 0, Math.PI * 2);
      context.fill();
      context.fillStyle = '#ffd7de';
      context.beginPath();
      context.arc(b.x, b.y, 2, 0, Math.PI * 2);
      context.fill();
      context.fillStyle = PALETTE.enemyBullet;
    }
  }

  function drawPowerups(state) {
    for (const p of state.powerups) {
      if (!p.active) continue;
      const bob = Math.sin(p.age * 4) * 3;
      const pulse = 1 + Math.sin(p.age * 6) * 0.1;
      context.save();
      context.translate(p.x, p.y + bob);
      context.scale(pulse, pulse);
      context.fillStyle = PALETTE.power;
      context.beginPath();
      context.roundRect(-13, -13, 26, 26, 6);
      context.fill();
      context.fillStyle = '#3a2e00';
      context.font = '900 16px ' + FONT_DISPLAY;
      context.textAlign = 'center';
      context.textBaseline = 'middle';
      context.fillText(POWERUPS[p.kind].letter, 0, 1);
      context.restore();
    }
    context.textBaseline = 'alphabetic';
  }

  function drawFx(state) {
    for (const p of state.particles) {
      if (!p.active) continue;
      context.globalAlpha = Math.max(0, p.life / p.maxLife);
      context.fillStyle = PARTICLE_COLORS[p.color] || '#ffffff';
      context.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
    }
    context.globalAlpha = 1;
    for (const p of state.popups) {
      if (!p.active) continue;
      context.globalAlpha = Math.min(1, p.life * 2);
      const color = p.kind === 2 ? PALETTE.danger : p.kind === 1 ? PALETTE.good : PALETTE.text;
      text(p.text, p.x, p.y, p.kind === 0 ? 16 : 19, color, 'center', false);
    }
    context.globalAlpha = 1;
  }

  function drawLifeIcon(x, y, active) {
    context.save();
    context.translate(x, y);
    context.rotate(-Math.PI / 2);
    context.fillStyle = active ? PALETTE.player : 'rgba(120,135,170,0.35)';
    context.beginPath();
    context.moveTo(11, 0);
    context.lineTo(-7, 7);
    context.lineTo(-4, 0);
    context.lineTo(-7, -7);
    context.closePath();
    context.fill();
    context.restore();
  }

  function drawHud(state, best) {
    // Dark backing strip: score, wave and lives stay readable over any action behind them.
    context.fillStyle = 'rgba(3, 4, 12, 0.55)';
    context.fillRect(0, 0, FIELD.width, 104);
    context.textBaseline = 'top';
    text('SCORE', FIELD.width / 2, 10, 15, PALETTE.muted, 'center', false);
    text(String(state.score).padStart(6, '0'), FIELD.width / 2, 28, 36, PALETTE.text, 'center', true);
    if (state.multiplier > 1) {
      text('COMBO x' + state.multiplier, FIELD.width / 2, 68, 17, PALETTE.power, 'center', true);
      const w = 160;
      context.fillStyle = 'rgba(255,255,255,0.18)';
      context.fillRect(FIELD.width / 2 - w / 2, 92, w, 5);
      context.fillStyle = PALETTE.power;
      context.fillRect(FIELD.width / 2 - w / 2, 92, w * Math.max(0, state.comboT / 2.5), 5);
    }
    text('WAVE ' + state.wave, 24, 16, 28, PALETTE.text, 'left', true);
    let alive = 0;
    for (const e of state.enemies) if (e.active) alive += 1;
    const remaining = alive + (state.waveQuota - state.waveSpawned);
    text(remaining + ' HOSTILES LEFT', 24, 50, 15, PALETTE.muted, 'left', false);
    text('BEST ' + best, 24, 70, 15, PALETTE.muted, 'left', false);

    text('LIVES', FIELD.width - 24, 16, 15, PALETTE.muted, 'right', false);
    for (let i = 0; i < PLAYER.maxLives; i += 1) {
      drawLifeIcon(FIELD.width - 36 - i * 30, 52, i < state.lives);
    }

    let ty = FIELD.height - 30;
    if (state.player.rapidT > 0) {
      text('RAPID ' + state.player.rapidT.toFixed(1), 24, ty, 16, PALETTE.power, 'left', true);
      ty -= 24;
    }
    if (state.player.spreadT > 0) {
      text('SPREAD ' + state.player.spreadT.toFixed(1), 24, ty, 16, PALETTE.power, 'left', true);
      ty -= 24;
    }
    if (state.player.shield) text('SHIELD READY', 24, ty, 16, PALETTE.shield, 'left', true);
    context.textBaseline = 'alphabetic';
  }

  function drawBanner(state) {
    if (state.bannerT <= 0) return;
    const alpha = Math.min(1, state.bannerT);
    context.globalAlpha = alpha;
    const label = state.surge ? 'RIFT SURGE — WAVE ' + state.bannerWave : 'WAVE ' + state.bannerWave;
    text(label, FIELD.width / 2, FIELD.height / 2 - 40, 54, state.surge ? PALETTE.danger : PALETTE.player, 'center', true);
    if (state.surge) text('DOUBLE SPAWN RATE', FIELD.width / 2, FIELD.height / 2 + 4, 20, PALETTE.text, 'center', false);
    context.globalAlpha = 1;
  }

  function drawPanel(width, height) {
    const x = (FIELD.width - width) / 2;
    const y = (FIELD.height - height) / 2;
    context.fillStyle = PALETTE.panel;
    context.beginPath();
    context.roundRect(x, y, width, height, 16);
    context.fill();
    context.strokeStyle = PALETTE.panelEdge;
    context.lineWidth = 2;
    context.stroke();
    return { x, y };
  }

  function drawTitle(state, best) {
    const { y } = drawPanel(760, 470);
    const cx = FIELD.width / 2;
    text('NEON RIFT', cx, y + 78, 58, PALETTE.player, 'center', true);
    text('DEFENDER', cx, y + 132, 58, PALETTE.text, 'center', true);
    text('Hold the rift. Chain kills for combo. Kill close for DANGER bonus.', cx, y + 168, 18, PALETTE.muted, 'center', false);
    text('MOVE  WASD / ARROWS      AIM  MOUSE      FIRE  HOLD CLICK / SPACE', cx, y + 204, 17, PALETTE.text, 'center', false);
    text('PAUSE  P      MUTE  M      Survive the waves — every 5th is a RIFT SURGE', cx, y + 230, 17, PALETTE.text, 'center', false);
    const legend = [
      { kind: KIND_DART, name: 'DART 50', x: cx - 270 },
      { kind: KIND_WEAVER, name: 'WEAVER 100', x: cx - 90 },
      { kind: KIND_SPLITTER, name: 'SPLITTER 150', x: cx + 90 },
      { kind: KIND_TANK, name: 'TANK 300', x: cx + 270 },
    ];
    for (const item of legend) {
      const fake = { kind: item.kind, x: item.x, y: y + 282, vx: 60, vy: 40, age: 1.2, phase: 0, radius: item.kind === KIND_TANK ? 24 : 15, hp: 6, maxHp: 10, flash: 0 };
      if (item.kind === KIND_DART) drawDart(fake, ENEMY_COLORS[item.kind]);
      else if (item.kind === KIND_WEAVER) drawWeaver(fake, ENEMY_COLORS[item.kind]);
      else if (item.kind === KIND_TANK) drawTank(fake, ENEMY_COLORS[item.kind]);
      else drawSplitter(fake, ENEMY_COLORS[item.kind]);
      text(item.name, item.x, y + 322, 14, PALETTE.muted, 'center', false);
    }
    text('BEST ' + best, cx, y + 364, 20, PALETTE.power, 'center', true);
    text('PRESS SPACE OR CLICK TO LAUNCH', cx, y + 418, 24, PALETTE.good, 'center', true);
  }

  function drawPaused() {
    const { y } = drawPanel(480, 210);
    text('PAUSED', FIELD.width / 2, y + 86, 44, PALETTE.text, 'center', true);
    text('The rift waits for you.', FIELD.width / 2, y + 122, 18, PALETTE.muted, 'center', false);
    text('PRESS P TO RESUME', FIELD.width / 2, y + 168, 20, PALETTE.good, 'center', true);
  }

  function drawGameOver(state, best) {
    const { y } = drawPanel(640, 430);
    const cx = FIELD.width / 2;
    text('GAME OVER', cx, y + 76, 52, PALETTE.danger, 'center', true);
    text('FINAL SCORE', cx, y + 118, 17, PALETTE.muted, 'center', false);
    text(String(state.score).padStart(6, '0'), cx, y + 168, 56, PALETTE.text, 'center', true);
    if (state.newBest) text('NEW BEST!', cx, y + 204, 22, PALETTE.power, 'center', true);
    else text('BEST ' + best, cx, y + 204, 20, PALETTE.power, 'center', true);
    const accuracy = state.shots > 0 ? Math.round((state.hits / state.shots) * 100) : 0;
    text('WAVE REACHED  ' + state.wave, cx, y + 252, 20, PALETTE.text, 'center', false);
    text('KILLS  ' + state.kills + '      ACCURACY  ' + accuracy + '%', cx, y + 284, 20, PALETTE.text, 'center', false);
    text('PRESS SPACE OR CLICK TO FLY AGAIN', cx, y + 360, 22, PALETTE.good, 'center', true);
  }

  function draw(state, screen, best) {
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.fillStyle = PALETTE.backdrop;
    context.fillRect(0, 0, canvas.width, canvas.height);
    const shakeX = state.shake > 0 ? (Math.random() - 0.5) * state.shake : 0;
    const shakeY = state.shake > 0 ? (Math.random() - 0.5) * state.shake : 0;
    context.setTransform(view.scale, 0, 0, view.scale, view.x + shakeX * view.scale, view.y + shakeY * view.scale);
    drawBackground(state);
    drawPowerups(state);
    drawEnemies(state);
    drawBullets(state);
    drawPlayer(state);
    drawFx(state);
    if (state.flashRed > 0) {
      context.fillStyle = 'rgba(255, 40, 70,' + (state.flashRed * 0.5).toFixed(3) + ')';
      context.fillRect(0, 0, FIELD.width, FIELD.height);
    }
    if (screen === SCREEN_TITLE) {
      drawTitle(state, best);
      return;
    }
    drawHud(state, best);
    drawBanner(state);
    if (screen === SCREEN_PAUSED) drawPaused();
    else if (screen === SCREEN_OVER) drawGameOver(state, best);
  }

  resize();
  window.addEventListener('resize', resize);
  return { draw, toField };
}
