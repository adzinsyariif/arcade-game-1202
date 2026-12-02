// NEON RIFT DEFENDER — every tuning number, colour and label in one place.
// The playfield is a fixed 1280x720 logical area; the renderer scales it to the window,
// so no rule here depends on the screen size.

export const FIELD = { width: 1280, height: 720 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display rate. */
export const STEP = 1 / 60;

export const PLAYER = {
  radius: 16,
  speed: 350,
  accel: 2400,
  friction: 6.5,
  fireInterval: 0.16,
  bulletSpeed: 720,
  bulletRadius: 4,
  invulnerable: 2.0,
  startLives: 3,
  maxLives: 5,
};

/** Enemy kinds. */
export const KIND_DART = 0;
export const KIND_WEAVER = 1;
export const KIND_TANK = 2;
export const KIND_SPLITTER = 3;

export const ENEMIES = {
  [KIND_DART]: { radius: 13, hp: 1, speed: 150, score: 50, unlockWave: 1 },
  [KIND_WEAVER]: { radius: 16, hp: 2, speed: 105, score: 100, unlockWave: 2 },
  [KIND_TANK]: { radius: 34, hp: 10, speed: 42, score: 300, unlockWave: 4 },
  [KIND_SPLITTER]: { radius: 20, hp: 3, speed: 80, score: 150, unlockWave: 3 },
};

/** Powerup kinds. */
export const POWER_RAPID = 0;
export const POWER_SPREAD = 1;
export const POWER_SHIELD = 2;
export const POWER_LIFE = 3;

export const POWERUPS = {
  [POWER_RAPID]: { label: 'RAPID', letter: 'R', duration: 8 },
  [POWER_SPREAD]: { label: 'SPREAD', letter: 'S', duration: 10 },
  [POWER_SHIELD]: { label: 'SHIELD', letter: 'O', duration: 0 },
  [POWER_LIFE]: { label: 'EXTRA LIFE', letter: '+', duration: 0 },
};

export const POWER_DROP_CHANCE = 0.16;
export const POWER_LIFE_CHANCE = 0.08;

export const WAVE = {
  baseQuota: 7,
  quotaPerWave: 3,
  spawnInterval: 1.15,
  intervalScale: 0.92,
  minInterval: 0.32,
  bannerSeconds: 2.2,
  clearBonusPerWave: 250,
  surgeEvery: 5,
};

export const COMBO = {
  window: 2.5,
  killsPerStep: 4,
  maxMultiplier: 5,
  dangerRange: 150,
  dangerBonus: 1.5,
};

export const POOLS = { bullets: 160, enemyBullets: 80, enemies: 48, particles: 320, popups: 24, powerups: 12 };

export const PALETTE = {
  backdrop: '#05060f',
  deep: '#0a0d24',
  nebulaA: 'rgba(88, 40, 180, 0.30)',
  nebulaB: 'rgba(0, 120, 190, 0.22)',
  grid: 'rgba(70, 110, 255, 0.10)',
  player: '#35f1ff',
  playerCore: '#e8feff',
  bullet: '#ffe45e',
  enemyBullet: '#ff5e7a',
  dart: '#ff4d6d',
  weaver: '#ff9f1c',
  tank: '#c77dff',
  splitter: '#3ddc84',
  shield: '#7df9ff',
  power: '#ffd60a',
  text: '#f4f7ff',
  muted: '#9aa7c7',
  panel: 'rgba(10, 14, 36, 0.92)',
  panelEdge: '#35f1ff',
  danger: '#ff3355',
  good: '#3ddc84',
};

export const FONT = '"Segoe UI", system-ui, -apple-system, sans-serif';
export const FONT_DISPLAY = '"Arial Black", "Segoe UI", system-ui, sans-serif';

/** Where the best score is kept between visits (this browser only). */
export const BEST_KEY = 'neon-rift-defender.best';
