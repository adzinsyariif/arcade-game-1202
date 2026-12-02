// Synthesized sound effects with WebAudio: no audio files, nothing to load. The context is
// created lazily on the first user gesture (browser autoplay rules) and every call is guarded
// so a silent or blocked context can never break the game.

export function createAudio() {
  let context = null;
  let master = null;
  let noiseBuffer = null;
  let muted = false;
  let lastShoot = 0;

  function ensure() {
    if (context !== null) {
      if (context.state === 'suspended') context.resume().catch(() => {});
      return true;
    }
    try {
      const Ctor = window.AudioContext || window.webkitAudioContext;
      if (!Ctor) return false;
      context = new Ctor();
      master = context.createGain();
      master.gain.value = 0.35;
      master.connect(context.destination);
      noiseBuffer = context.createBuffer(1, context.sampleRate * 0.5, context.sampleRate);
      const data = noiseBuffer.getChannelData(0);
      for (let i = 0; i < data.length; i += 1) data[i] = Math.random() * 2 - 1;
      return true;
    } catch {
      return false;
    }
  }

  function tone(freq, endFreq, seconds, type, gain, delay = 0) {
    if (muted || !ensure()) return;
    try {
      const start = context.currentTime + delay;
      const osc = context.createOscillator();
      const env = context.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, start);
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), start + seconds);
      env.gain.setValueAtTime(gain, start);
      env.gain.exponentialRampToValueAtTime(0.001, start + seconds);
      osc.connect(env);
      env.connect(master);
      osc.start(start);
      osc.stop(start + seconds + 0.02);
    } catch {
      // Sound is decoration; never let it break play.
    }
  }

  function noise(seconds, gain, filterFreq, delay = 0) {
    if (muted || !ensure()) return;
    try {
      const start = context.currentTime + delay;
      const src = context.createBufferSource();
      src.buffer = noiseBuffer;
      const filter = context.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = filterFreq;
      const env = context.createGain();
      env.gain.setValueAtTime(gain, start);
      env.gain.exponentialRampToValueAtTime(0.001, start + seconds);
      src.connect(filter);
      filter.connect(env);
      env.connect(master);
      src.start(start);
      src.stop(start + seconds + 0.02);
    } catch {
      // Sound is decoration; never let it break play.
    }
  }

  return {
    unlock() {
      ensure();
    },
    setMuted(value) {
      muted = value;
    },
    isMuted() {
      return muted;
    },
    shoot() {
      const now = performance.now();
      if (now - lastShoot < 45) return;
      lastShoot = now;
      tone(880, 420, 0.07, 'square', 0.10);
    },
    explosion(big) {
      noise(big ? 0.45 : 0.22, big ? 0.5 : 0.3, big ? 900 : 1600);
      tone(big ? 160 : 220, 40, big ? 0.4 : 0.2, 'triangle', 0.25);
    },
    hit() {
      noise(0.3, 0.45, 700);
      tone(200, 50, 0.3, 'sawtooth', 0.3);
    },
    shieldBreak() {
      tone(1200, 300, 0.18, 'triangle', 0.25);
      noise(0.15, 0.2, 3000);
    },
    powerup() {
      tone(660, 660, 0.07, 'square', 0.16);
      tone(880, 880, 0.07, 'square', 0.16, 0.07);
      tone(1320, 1320, 0.1, 'square', 0.16, 0.14);
    },
    waveClear() {
      tone(523, 523, 0.1, 'triangle', 0.2);
      tone(659, 659, 0.1, 'triangle', 0.2, 0.1);
      tone(784, 784, 0.16, 'triangle', 0.2, 0.2);
    },
    gameOver() {
      tone(392, 392, 0.16, 'triangle', 0.22);
      tone(330, 330, 0.16, 'triangle', 0.22, 0.16);
      tone(262, 196, 0.34, 'triangle', 0.22, 0.32);
    },
  };
}
