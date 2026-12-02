// NEON RIFT DEFENDER — the rules and state, with no drawing and no browser in it: the player's
// ship, pooled bullets, enemies, particles, powerups and popups, wave spawning, collisions,
// score, lives, combo multiplier and danger bonus. step() advances one fixed step and returns
// what happened as bit flags so the caller can react (sound, screens) without the world knowing.
// Nothing here allocates after createWorld returns.
import {
  COMBO, ENEMIES, FIELD, KIND_DART, KIND_SPLITTER, KIND_TANK, KIND_WEAVER,
  PLAYER, POOLS, POWER_DROP_CHANCE, POWER_LIFE, POWER_LIFE_CHANCE, POWER_RAPID,
  POWER_SHIELD, POWER_SPREAD, WAVE,
} from './config.js';
import { range } from './random.js';

export const EVENT_SHOOT = 1;
export const EVENT_KILL = 2;
export const EVENT_BIG_KILL = 4;
export const EVENT_HIT = 8;
export const EVENT_SHIELD_BREAK = 16;
export const EVENT_POWERUP = 32;
export const EVENT_WAVE_CLEAR = 64;
export const EVENT_OVER = 128;

function makePool(size, factory) {
  const pool = [];
  for (let i = 0; i < size; i += 1) pool.push(factory());
  return pool;
}

function freeSlot(pool) {
  for (let i = 0; i < pool.length; i += 1) if (!pool[i].active) return pool[i];
  return null;
}

export function createWorld(random) {
  const player = {
    x: FIELD.width / 2, y: FIELD.height - 120, vx: 0, vy: 0, angle: -Math.PI / 2,
    radius: PLAYER.radius, invulnerable: 0, fireTimer: 0, rapidT: 0, spreadT: 0, shield: false,
  };
  const bullets = makePool(POOLS.bullets, () => ({ active: false, x: 0, y: 0, vx: 0, vy: 0 }));
  const enemyBullets = makePool(POOLS.enemyBullets, () => ({ active: false, x: 0, y: 0, vx: 0, vy: 0 }));
  const enemies = makePool(POOLS.enemies, () => ({
    active: false, kind: KIND_DART, x: 0, y: 0, vx: 0, vy: 0, hp: 1, maxHp: 1,
    radius: 12, age: 0, phase: 0, fireTimer: 0, flash: 0, baseX: 0,
  }));
  const particles = makePool(POOLS.particles, () => ({
    active: false, x: 0, y: 0, vx: 0, vy: 0, life: 0, maxLife: 1, size: 2, color: 0,
  }));
  const popups = makePool(POOLS.popups, () => ({ active: false, x: 0, y: 0, text: '', life: 0, kind: 0 }));
  const powerups = makePool(POOLS.powerups, () => ({ active: false, kind: POWER_RAPID, x: 0, y: 0, vy: 0, age: 0 }));

  const state = {
    player, bullets, enemyBullets, enemies, particles, popups, powerups,
    score: 0, lives: PLAYER.startLives, wave: 1, kills: 0, shots: 0, hits: 0,
    combo: 0, comboT: 0, multiplier: 1, elapsed: 0, shake: 0, flashRed: 0,
    waveSpawned: 0, waveQuota: 0, spawnTimer: 0, bannerT: 0, bannerWave: 1, surge: false,
    newBest: false,
  };

  function waveQuota(wave) {
    const base = WAVE.baseQuota + WAVE.quotaPerWave * (wave - 1);
    return wave % WAVE.surgeEvery === 0 ? Math.ceil(base * 1.5) : base;
  }

  function spawnInterval(wave) {
    const scaled = WAVE.spawnInterval * WAVE.intervalScale ** (wave - 1);
    const clamped = Math.max(WAVE.minInterval, scaled);
    return wave % WAVE.surgeEvery === 0 ? clamped * 0.55 : clamped;
  }

  function startWave(wave) {
    state.wave = wave;
    state.waveSpawned = 0;
    state.waveQuota = waveQuota(wave);
    state.spawnTimer = 0.4;
    state.bannerT = WAVE.bannerSeconds;
    state.bannerWave = wave;
    state.surge = wave % WAVE.surgeEvery === 0;
  }

  function reset() {
    player.x = FIELD.width / 2;
    player.y = FIELD.height - 120;
    player.vx = 0;
    player.vy = 0;
    player.angle = -Math.PI / 2;
    player.invulnerable = 0;
    player.fireTimer = 0;
    player.rapidT = 0;
    player.spreadT = 0;
    player.shield = false;
    for (const pool of [bullets, enemyBullets, enemies, particles, popups, powerups]) {
      for (const item of pool) item.active = false;
    }
    state.score = 0;
    state.lives = PLAYER.startLives;
    state.kills = 0;
    state.shots = 0;
    state.hits = 0;
    state.combo = 0;
    state.comboT = 0;
    state.multiplier = 1;
    state.elapsed = 0;
    state.shake = 0;
    state.flashRed = 0;
    state.newBest = false;
    startWave(1);
  }

  function burst(x, y, count, color, speed, size) {
    for (let i = 0; i < count; i += 1) {
      const p = freeSlot(particles);
      if (p === null) return;
      const angle = random() * Math.PI * 2;
      const v = range(random, speed * 0.25, speed);
      p.active = true;
      p.x = x;
      p.y = y;
      p.vx = Math.cos(angle) * v;
      p.vy = Math.sin(angle) * v;
      p.maxLife = range(random, 0.3, 0.8);
      p.life = p.maxLife;
      p.size = range(random, size * 0.5, size * 1.4);
      p.color = color;
    }
  }

  function popup(x, y, text, kind) {
    const p = freeSlot(popups);
    if (p === null) return;
    p.active = true;
    p.x = x;
    p.y = y;
    p.text = text;
    p.life = 0.9;
    p.kind = kind;
  }

  function pickKind(wave) {
    const roll = random();
    if (wave >= ENEMIES[KIND_TANK].unlockWave && roll < 0.10) return KIND_TANK;
    if (wave >= ENEMIES[KIND_SPLITTER].unlockWave && roll < 0.26) return KIND_SPLITTER;
    if (wave >= ENEMIES[KIND_WEAVER].unlockWave && roll < 0.52) return KIND_WEAVER;
    return KIND_DART;
  }

  function spawnEnemy(kind, x, y) {
    const e = freeSlot(enemies);
    if (e === null) return null;
    const def = ENEMIES[kind];
    e.active = true;
    e.kind = kind;
    e.x = x;
    e.y = y;
    e.baseX = x;
    e.vx = 0;
    e.vy = 0;
    e.hp = def.hp + (kind === KIND_TANK ? Math.floor(state.wave / 3) : 0);
    e.maxHp = e.hp;
    e.radius = def.radius;
    e.age = 0;
    e.phase = random() * Math.PI * 2;
    e.fireTimer = range(random, 1.2, 2.4);
    e.flash = 0;
    return e;
  }

  function spawnFromWave() {
    const kind = pickKind(state.wave);
    const def = ENEMIES[kind];
    const x = range(random, def.radius + 20, FIELD.width - def.radius - 20);
    spawnEnemy(kind, x, -def.radius - 10);
    state.waveSpawned += 1;
  }

  function dropPowerup(x, y) {
    if (random() > POWER_DROP_CHANCE) return;
    const p = freeSlot(powerups);
    if (p === null) return;
    const roll = random();
    p.kind = roll < POWER_LIFE_CHANCE ? POWER_LIFE : roll < 0.42 ? POWER_RAPID : roll < 0.74 ? POWER_SPREAD : POWER_SHIELD;
    p.active = true;
    p.x = x;
    p.y = y;
    p.vy = 90;
    p.age = 0;
  }

  function fireBullet(angle) {
    const b = freeSlot(bullets);
    if (b === null) return;
    b.active = true;
    b.x = player.x + Math.cos(angle) * (player.radius + 6);
    b.y = player.y + Math.sin(angle) * (player.radius + 6);
    b.vx = Math.cos(angle) * PLAYER.bulletSpeed;
    b.vy = Math.sin(angle) * PLAYER.bulletSpeed;
    state.shots += 1;
  }

  function killEnemy(e, events) {
    e.active = false;
    state.kills += 1;
    state.combo += 1;
    state.comboT = COMBO.window;
    state.multiplier = Math.min(COMBO.maxMultiplier, 1 + Math.floor(state.combo / COMBO.killsPerStep));
    const dx = e.x - player.x;
    const dy = e.y - player.y;
    const dist = Math.sqrt(dx * dx + dy * dy);
    const danger = dist < COMBO.dangerRange;
    let points = ENEMIES[e.kind].score * state.multiplier;
    if (danger) points = Math.round(points * COMBO.dangerBonus);
    state.score += points;
    popup(e.x, e.y - e.radius, (danger ? 'DANGER +' : '+') + points, danger ? 2 : 0);
    burst(e.x, e.y, e.kind === KIND_TANK ? 42 : 20, e.kind, e.kind === KIND_TANK ? 320 : 240, e.kind === KIND_TANK ? 5 : 3.5);
    if (e.kind === KIND_SPLITTER) {
      for (let i = 0; i < 3; i += 1) {
        const child = spawnEnemy(KIND_DART, e.x + range(random, -16, 16), e.y + range(random, -10, 10));
        if (child !== null) child.age = 0.4;
      }
    }
    dropPowerup(e.x, e.y);
    return events | EVENT_KILL | (e.kind === KIND_TANK ? EVENT_BIG_KILL : 0);
  }

  function hitPlayer(events) {
    if (player.shield) {
      player.shield = false;
      player.invulnerable = PLAYER.invulnerable;
      burst(player.x, player.y, 26, 4, 280, 3.5);
      popup(player.x, player.y - 30, 'SHIELD DOWN', 1);
      return events | EVENT_SHIELD_BREAK;
    }
    state.lives -= 1;
    state.combo = 0;
    state.comboT = 0;
    state.multiplier = 1;
    player.rapidT = 0;
    player.spreadT = 0;
    player.invulnerable = PLAYER.invulnerable;
    state.shake = 14;
    state.flashRed = 0.35;
    burst(player.x, player.y, 40, 5, 340, 4);
    if (state.lives <= 0) {
      burst(player.x, player.y, 70, 5, 420, 5);
      return events | EVENT_HIT | EVENT_OVER;
    }
    return events | EVENT_HIT;
  }

  function applyPowerup(kind) {
    if (kind === POWER_RAPID) player.rapidT = 8;
    else if (kind === POWER_SPREAD) player.spreadT = 10;
    else if (kind === POWER_SHIELD) player.shield = true;
    else if (kind === POWER_LIFE) state.lives = Math.min(PLAYER.maxLives, state.lives + 1);
  }

  function stepEnemies(dt) {
    const speedScale = 1 + Math.min(0.9, (state.wave - 1) * 0.07);
    for (const e of enemies) {
      if (!e.active) continue;
      e.age += dt;
      if (e.flash > 0) e.flash = Math.max(0, e.flash - dt * 6);
      const def = ENEMIES[e.kind];
      const dx = player.x - e.x;
      const dy = player.y - e.y;
      const dist = Math.max(1, Math.sqrt(dx * dx + dy * dy));
      if (e.kind === KIND_DART) {
        const dive = e.age > 0.5 ? 1 : 0.4;
        e.vx += ((dx / dist) * def.speed * speedScale * dive - e.vx) * Math.min(1, dt * 2.2);
        e.vy += ((dy / dist) * def.speed * speedScale * dive + 30 - e.vy) * Math.min(1, dt * 2.2);
      } else if (e.kind === KIND_WEAVER) {
        e.vy = def.speed * speedScale;
        e.vx = Math.sin(e.age * 3.2 + e.phase) * 130;
      } else if (e.kind === KIND_TANK) {
        e.vy = def.speed * speedScale;
        e.vx = Math.sin(e.age * 0.7 + e.phase) * 26;
        e.fireTimer -= dt;
        if (e.fireTimer <= 0 && e.y > 10) {
          e.fireTimer = range(random, 1.6, 2.6);
          const b = freeSlot(enemyBullets);
          if (b !== null) {
            b.active = true;
            b.x = e.x;
            b.y = e.y + e.radius;
            b.vx = (dx / dist) * 240;
            b.vy = (dy / dist) * 240;
          }
        }
      } else {
        e.vy = def.speed * speedScale;
        e.vx = Math.sin(e.age * 1.6 + e.phase) * 60;
      }
      e.x += e.vx * dt;
      e.y += e.vy * dt;
      if (e.x < e.radius) e.x = e.radius;
      if (e.x > FIELD.width - e.radius) e.x = FIELD.width - e.radius;
      if (e.y > FIELD.height + e.radius + 30) e.active = false;
    }
  }

  function stepFx(dt) {
    for (const p of particles) {
      if (!p.active) continue;
      p.life -= dt;
      if (p.life <= 0) { p.active = false; continue; }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= 1 - dt * 2.4;
      p.vy *= 1 - dt * 2.4;
    }
    for (const p of popups) {
      if (!p.active) continue;
      p.life -= dt;
      p.y -= 42 * dt;
      if (p.life <= 0) p.active = false;
    }
    if (state.shake > 0) state.shake = Math.max(0, state.shake - dt * 26);
    if (state.flashRed > 0) state.flashRed = Math.max(0, state.flashRed - dt);
  }

  /**
   * One fixed step. `control` is { moveX, moveY, aimX, aimY, firing }. With `harmless` set
   * (the title screen's backdrop) enemies drift but nothing shoots, hits or scores.
   */
  function step(dt, control, harmless) {
    let events = 0;
    state.elapsed += dt;
    if (state.bannerT > 0) state.bannerT = Math.max(0, state.bannerT - dt);

    // Player movement: accelerate toward the held direction, friction when released.
    if (!harmless) {
      player.vx += control.moveX * PLAYER.accel * dt;
      player.vy += control.moveY * PLAYER.accel * dt;
      const damp = Math.max(0, 1 - PLAYER.friction * dt);
      player.vx *= damp;
      player.vy *= damp;
      const speed = Math.sqrt(player.vx * player.vx + player.vy * player.vy);
      if (speed > PLAYER.speed) {
        player.vx = (player.vx / speed) * PLAYER.speed;
        player.vy = (player.vy / speed) * PLAYER.speed;
      }
      player.x = Math.min(FIELD.width - player.radius, Math.max(player.radius, player.x + player.vx * dt));
      player.y = Math.min(FIELD.height - player.radius, Math.max(player.radius, player.y + player.vy * dt));
      player.angle = Math.atan2(control.aimY - player.y, control.aimX - player.x);
      if (player.invulnerable > 0) player.invulnerable = Math.max(0, player.invulnerable - dt);
      if (player.rapidT > 0) player.rapidT = Math.max(0, player.rapidT - dt);
      if (player.spreadT > 0) player.spreadT = Math.max(0, player.spreadT - dt);

      // Firing.
      player.fireTimer -= dt;
      if (control.firing && player.fireTimer <= 0) {
        player.fireTimer = PLAYER.fireInterval * (player.rapidT > 0 ? 0.5 : 1);
        fireBullet(player.angle);
        if (player.spreadT > 0) {
          fireBullet(player.angle - 0.16);
          fireBullet(player.angle + 0.16);
        }
        events |= EVENT_SHOOT;
      }

      // Combo decay.
      if (state.comboT > 0) {
        state.comboT -= dt;
        if (state.comboT <= 0) {
          state.combo = 0;
          state.multiplier = 1;
        }
      }
    }

    // Wave spawning and clearing.
    if (!harmless) {
      if (state.waveSpawned < state.waveQuota) {
        state.spawnTimer -= dt;
        if (state.spawnTimer <= 0) {
          spawnFromWave();
          state.spawnTimer += spawnInterval(state.wave);
        }
      } else {
        let alive = 0;
        for (const e of enemies) if (e.active) alive += 1;
        if (alive === 0) {
          const bonus = WAVE.clearBonusPerWave * state.wave;
          state.score += bonus;
          popup(FIELD.width / 2, FIELD.height / 2 - 60, 'WAVE BONUS +' + bonus, 1);
          events |= EVENT_WAVE_CLEAR;
          startWave(state.wave + 1);
        }
      }
    } else if (state.waveSpawned < 6) {
      state.spawnTimer -= dt;
      if (state.spawnTimer <= 0) {
        spawnFromWave();
        state.spawnTimer += 0.9;
      }
    }

    stepEnemies(dt);

    // Bullets.
    for (const b of bullets) {
      if (!b.active) continue;
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      if (b.x < -20 || b.x > FIELD.width + 20 || b.y < -20 || b.y > FIELD.height + 20) b.active = false;
    }
    for (const b of enemyBullets) {
      if (!b.active) continue;
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      if (b.x < -20 || b.x > FIELD.width + 20 || b.y < -20 || b.y > FIELD.height + 20) b.active = false;
    }

    // Powerups drift down and bob.
    for (const p of powerups) {
      if (!p.active) continue;
      p.age += dt;
      p.y += p.vy * dt;
      if (p.y > FIELD.height + 30) p.active = false;
    }

    if (!harmless) {
      // Bullet vs enemy.
      for (const b of bullets) {
        if (!b.active) continue;
        for (const e of enemies) {
          if (!e.active) continue;
          const dx = b.x - e.x;
          const dy = b.y - e.y;
          const rr = e.radius + PLAYER.bulletRadius;
          if (dx * dx + dy * dy > rr * rr) continue;
          b.active = false;
          state.hits += 1;
          e.hp -= 1;
          e.flash = 1;
          burst(b.x, b.y, 3, e.kind, 140, 2);
          if (e.hp <= 0) events = killEnemy(e, events);
          break;
        }
      }
      // Enemy vs player, enemy bullet vs player, powerup vs player.
      if (player.invulnerable === 0) {
        for (const e of enemies) {
          if (!e.active) continue;
          const dx = e.x - player.x;
          const dy = e.y - player.y;
          const rr = e.radius + player.radius - 4;
          if (dx * dx + dy * dy > rr * rr) continue;
          e.active = false;
          burst(e.x, e.y, 24, e.kind, 260, 3.5);
          events = hitPlayer(events);
          break;
        }
      }
      if (!(events & EVENT_OVER) && player.invulnerable === 0) {
        for (const b of enemyBullets) {
          if (!b.active) continue;
          const dx = b.x - player.x;
          const dy = b.y - player.y;
          const rr = player.radius + 5;
          if (dx * dx + dy * dy > rr * rr) continue;
          b.active = false;
          events = hitPlayer(events);
          break;
        }
      }
      for (const p of powerups) {
        if (!p.active) continue;
        const dx = p.x - player.x;
        const dy = p.y - player.y;
        if (dx * dx + dy * dy > 34 * 34) continue;
        p.active = false;
        applyPowerup(p.kind);
        popup(player.x, player.y - 34, p.kind === POWER_LIFE ? '+1 LIFE' : p.kind === POWER_SHIELD ? 'SHIELD UP' : p.kind === POWER_RAPID ? 'RAPID FIRE' : 'TRIPLE SHOT', 1);
        burst(player.x, player.y, 14, 4, 180, 2.5);
        events |= EVENT_POWERUP;
      }
    }

    stepFx(dt);
    return events;
  }

  reset();
  return { state, reset, step };
}
