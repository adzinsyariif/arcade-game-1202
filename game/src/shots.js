// Screenshot scenes behind ?shot=start|play|surge|end. Each one plays the real rules forward
// from a fresh world with a simple autopilot (aim at the nearest hostile, keep distance from
// the closest threat, strafe toward the middle), so every frame is what a short game really
// looks like and the same seed always gives the same frame.
import { FIELD, STEP } from './config.js';
import { EVENT_OVER } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const START_SECONDS = 4;
const PLAY_TARGET_WAVE = 2;
const PLAY_MIN_ALIVE = 4;
const PLAY_MIN_SCORE = 800;
const SURGE_TARGET_WAVE = 5;
const SURGE_MIN_ALIVE = 6;
const SURGE_EXTRA_SECONDS = 1.5;
const END_FIGHT_SECONDS = 14;
const END_LIMIT_SECONDS = 240;

function aliveCount(state) {
  let alive = 0;
  for (const e of state.enemies) if (e.active) alive += 1;
  return alive;
}

/** Enemies well inside the visible field (spawned ones above the top edge do not count). */
function visibleCount(state) {
  let visible = 0;
  for (const e of state.enemies) if (e.active && e.y > 90 && e.y < FIELD.height - 60) visible += 1;
  return visible;
}

function nearestEnemy(state) {
  const p = state.player;
  let best = null;
  let bestDist = Infinity;
  for (const e of state.enemies) {
    if (!e.active) continue;
    const dx = e.x - p.x;
    const dy = e.y - p.y;
    const d = dx * dx + dy * dy;
    if (d < bestDist) {
      bestDist = d;
      best = e;
    }
  }
  return { enemy: best, dist: Math.sqrt(bestDist) };
}

function autopilot(state, mode) {
  const p = state.player;
  const { enemy, dist } = nearestEnemy(state);
  let moveX = 0;
  let moveY = 0;
  let aimX = p.x;
  let aimY = p.y - 200;
  let firing = false;
  if (enemy !== null) {
    const lead = Math.min(0.35, dist / 720);
    aimX = enemy.x + enemy.vx * lead;
    aimY = enemy.y + enemy.vy * lead;
    firing = true;
    const dx = p.x - enemy.x;
    const dy = p.y - enemy.y;
    if (mode === 'kamikaze') {
      moveX = dx < -20 ? 1 : dx > 20 ? -1 : 0;
      moveY = dy < -20 ? 1 : dy > 20 ? -1 : 0;
      firing = false;
    } else if (dist < 230) {
      moveX = dx > 0 ? 1 : -1;
      moveY = dy > 0 ? 1 : -1;
    } else {
      moveX = p.x < FIELD.width / 2 - 60 ? 1 : p.x > FIELD.width / 2 + 60 ? -1 : 0;
      moveY = p.y < FIELD.height - 190 ? 1 : p.y > FIELD.height - 110 ? -1 : 0;
    }
  } else {
    moveX = p.x < FIELD.width / 2 - 40 ? 1 : p.x > FIELD.width / 2 + 40 ? -1 : 0;
    moveY = p.y < FIELD.height - 170 ? 1 : p.y > FIELD.height - 130 ? -1 : 0;
  }
  // Chase powerups when nothing is close.
  if (mode !== 'kamikaze' && dist > 260) {
    for (const pw of state.powerups) {
      if (!pw.active) continue;
      moveX = pw.x > p.x + 16 ? 1 : pw.x < p.x - 16 ? -1 : 0;
      moveY = pw.y > p.y + 16 ? 1 : pw.y < p.y - 16 ? -1 : 0;
      break;
    }
  }
  return { moveX, moveY, aimX, aimY, firing };
}

function runUntil(world, predicate, limitSeconds, modeAt) {
  const steps = Math.floor(limitSeconds / STEP);
  for (let i = 0; i < steps; i += 1) {
    const mode = modeAt(world.state.elapsed);
    const events = world.step(STEP, autopilot(world.state, mode), false);
    if (events & EVENT_OVER) return true;
    if (predicate(world.state)) return false;
  }
  return false;
}

/**
 * Set `world` to the named scene (start, play, surge or end; any other name is start) and
 * return the screen to draw over it and the best score to show.
 */
export function stageShot(name, world) {
  world.reset();
  const idle = { moveX: 0, moveY: 0, aimX: FIELD.width / 2, aimY: 100, firing: false };
  if (name !== 'play' && name !== 'surge' && name !== 'end') {
    for (let i = 0; i < START_SECONDS / STEP; i += 1) world.step(STEP, idle, true);
    return { screen: SCREEN_TITLE, best: 0 };
  }
  if (name === 'play') {
    // Stop mid-fight: wave 2 under way, several hostiles well inside the field, score banked.
    runUntil(world, (s) => s.wave >= PLAY_TARGET_WAVE && visibleCount(s) >= PLAY_MIN_ALIVE && s.score >= PLAY_MIN_SCORE, 90, () => 'fight');
    return { screen: world.state.lives <= 0 ? SCREEN_OVER : SCREEN_PLAY, best: world.state.score };
  }
  if (name === 'surge') {
    // Stop inside the wave-5 surge with a crowded field, so every enemy kind is in frame.
    runUntil(world, (s) => s.wave >= SURGE_TARGET_WAVE && visibleCount(s) >= SURGE_MIN_ALIVE - 1, 240, () => 'fight');
    runUntil(world, () => false, SURGE_EXTRA_SECONDS, () => 'fight');
    return { screen: world.state.lives <= 0 ? SCREEN_OVER : SCREEN_PLAY, best: world.state.score };
  }
  // end: fight properly for a few seconds (so the score is real), then stop firing and fly
  // into the swarm like a hurried player, until the last life is gone.
  runUntil(world, () => false, END_FIGHT_SECONDS, () => 'fight');
  runUntil(world, () => false, END_LIMIT_SECONDS, () => 'kamikaze');
  return { screen: SCREEN_OVER, best: world.state.score };
}
