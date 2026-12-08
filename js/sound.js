/**
 * Sintetizador retrô GBA (Web Audio API) — zero arquivos externos.
 * Gera efeitos sonoros 8-bit/16-bit autênticos para cartas, ataques,
 * iniciativa elemental, explosões, abertura de boosters e vitória.
 */

class RetroSoundEngine {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.volume = 0.22;
    this.unlocked = false;

    const unlock = () => {
      this.ensureContext();
      this.unlocked = true;
      window.removeEventListener("pointerdown", unlock);
      window.removeEventListener("keydown", unlock);
    };
    window.addEventListener("pointerdown", unlock, { passive: true });
    window.addEventListener("keydown", unlock, { passive: true });
  }

  ensureContext() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (AudioCtx) this.ctx = new AudioCtx();
    }
    if (this.ctx && this.ctx.state === "suspended") {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  setMuted(muted) {
    this.muted = Boolean(muted);
  }

  toggleMute() {
    this.muted = !this.muted;
    if (!this.muted) this.playUiClick();
    return this.muted;
  }

  canPlay() {
    if (this.muted || !this.unlocked) return false;
    const ctx = this.ensureContext();
    return Boolean(ctx && ctx.state === "running");
  }

  tone({ type = "square", freq = 440, freqEnd = null, duration = 0.1, delay = 0, gain = 1 }) {
    if (!this.canPlay()) return;
    const ctx = this.ctx;
    const now = ctx.currentTime + delay;

    const osc = ctx.createOscillator();
    const amp = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (freqEnd !== null) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), now + duration);
    }

    const peak = this.volume * gain;
    amp.gain.setValueAtTime(0.0001, now);
    amp.gain.linearRampToValueAtTime(peak, now + 0.01);
    amp.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(amp);
    amp.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  noise({ duration = 0.12, delay = 0, gain = 0.8, filterFreq = 1800, filterType = "bandpass" }) {
    if (!this.canPlay()) return;
    const ctx = this.ctx;
    const now = ctx.currentTime + delay;
    const sampleCount = Math.floor(ctx.sampleRate * duration);
    const buffer = ctx.createBuffer(1, sampleCount, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < sampleCount; i++) {
      data[i] = Math.random() * 2 - 1;
    }

    const src = ctx.createBufferSource();
    src.buffer = buffer;

    const filter = ctx.createBiquadFilter();
    filter.type = filterType;
    filter.frequency.setValueAtTime(filterFreq, now);

    const amp = ctx.createGain();
    const peak = this.volume * gain;
    amp.gain.setValueAtTime(peak, now);
    amp.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    src.connect(filter);
    filter.connect(amp);
    amp.connect(ctx.destination);
    src.start(now);
    src.stop(now + duration + 0.02);
  }

  playUiClick() {
    this.tone({ type: "square", freq: 720, freqEnd: 960, duration: 0.045, gain: 0.45 });
  }

  playSummon() {
    this.noise({ duration: 0.06, filterFreq: 2400, gain: 0.35 });
    this.tone({ type: "triangle", freq: 180, freqEnd: 95, duration: 0.09, gain: 0.85 });
    this.tone({ type: "square", freq: 520, freqEnd: 780, duration: 0.07, delay: 0.03, gain: 0.3 });
  }

  playSpell() {
    const notes = [523, 659, 784, 1046];
    notes.forEach((f, i) => {
      this.tone({ type: "triangle", freq: f, duration: 0.11, delay: i * 0.045, gain: 0.65 });
    });
  }

  playTrap() {
    this.tone({ type: "sawtooth", freq: 440, freqEnd: 170, duration: 0.16, gain: 0.55 });
    this.tone({ type: "square", freq: 290, freqEnd: 110, duration: 0.18, delay: 0.05, gain: 0.45 });
  }

  playFirstStrike() {
    this.tone({ type: "sawtooth", freq: 980, freqEnd: 1960, duration: 0.09, gain: 0.55 });
    this.noise({ duration: 0.08, filterFreq: 4200, filterType: "highpass", gain: 0.45 });
  }

  playHit(heavy = false) {
    this.noise({ duration: heavy ? 0.16 : 0.1, filterFreq: heavy ? 650 : 1200, filterType: "lowpass", gain: heavy ? 1.1 : 0.7 });
    this.tone({
      type: "triangle",
      freq: heavy ? 160 : 210,
      freqEnd: 42,
      duration: heavy ? 0.18 : 0.11,
      gain: heavy ? 1.2 : 0.85,
    });
  }

  playDestroy() {
    this.noise({ duration: 0.24, filterFreq: 900, filterType: "lowpass", gain: 1.0 });
    this.tone({ type: "sawtooth", freq: 240, freqEnd: 55, duration: 0.22, gain: 0.75 });
  }

  playDirectAttack() {
    this.tone({ type: "square", freq: 330, freqEnd: 190, duration: 0.12, gain: 0.55 });
    this.noise({ duration: 0.08, filterFreq: 2000, gain: 0.45, delay: 0.04 });
  }

  playSynergy() {
    const chord = [440, 554, 659, 880];
    chord.forEach((f, i) => {
      this.tone({ type: "triangle", freq: f, duration: 0.22, delay: i * 0.04, gain: 0.45 });
    });
  }

  playWin() {
    const melody = [523, 659, 784, 1046];
    melody.forEach((f, i) => {
      this.tone({
        type: "square",
        freq: f,
        duration: i === 3 ? 0.34 : 0.11,
        delay: i * 0.09,
        gain: 0.55,
      });
    });
  }

  playLose() {
    const melody = [392, 349, 311, 261];
    melody.forEach((f, i) => {
      this.tone({
        type: "sawtooth",
        freq: f,
        duration: i === 3 ? 0.32 : 0.13,
        delay: i * 0.11,
        gain: 0.45,
      });
    });
  }

  playPackTear() {
    this.noise({ duration: 0.25, filterFreq: 3400, filterType: "bandpass", gain: 1.0 });
    this.tone({ type: "triangle", freq: 140, freqEnd: 55, duration: 0.26, delay: 0.08, gain: 1.1 });
    [523, 659, 784, 1046, 1318].forEach((f, i) => {
      this.tone({ type: "triangle", freq: f, duration: 0.14, delay: 0.12 + i * 0.035, gain: 0.45 });
    });
  }

  playRaigeki() {
    this.noise({ duration: 0.36, filterFreq: 2600, filterType: "highpass", gain: 1.1 });
    this.noise({ duration: 0.45, delay: 0.06, filterFreq: 380, filterType: "lowpass", gain: 1.25 });
    this.tone({ type: "sawtooth", freq: 1200, freqEnd: 180, duration: 0.24, gain: 0.6 });
  }

  playReborn() {
    const harp = [392, 494, 587, 784, 988, 1175];
    harp.forEach((f, i) => {
      this.tone({ type: "triangle", freq: f, duration: 0.24, delay: i * 0.05, gain: 0.55 });
    });
  }

  playEquip() {
    this.tone({ type: "square", freq: 880, freqEnd: 1320, duration: 0.07, gain: 0.55 });
    this.tone({ type: "triangle", freq: 1320, freqEnd: 1760, duration: 0.14, delay: 0.06, gain: 0.6 });
    this.noise({ duration: 0.05, delay: 0.05, filterFreq: 4500, filterType: "highpass", gain: 0.4 });
  }

  playFireball() {
    this.noise({ duration: 0.24, filterFreq: 950, filterType: "bandpass", gain: 0.95 });
    this.tone({ type: "sawtooth", freq: 260, freqEnd: 70, duration: 0.25, gain: 0.85 });
  }

  playHeal() {
    const notes = [523, 659, 784, 988, 1318];
    notes.forEach((f, i) => {
      this.tone({ type: "sine", freq: f, duration: 0.16, delay: i * 0.045, gain: 0.55 });
    });
  }

  playElementalLock(hasAdvantage) {
    if (hasAdvantage) {
      this.tone({ type: "square", freq: 740, freqEnd: 1110, duration: 0.08, gain: 0.45 });
      this.tone({ type: "square", freq: 1110, freqEnd: 1480, duration: 0.1, delay: 0.06, gain: 0.5 });
    } else {
      this.tone({ type: "triangle", freq: 440, freqEnd: 520, duration: 0.06, gain: 0.3 });
    }
  }

  playCardFlip(rarity = "common") {
    this.noise({ duration: 0.05, filterFreq: 2800, gain: 0.45 });
    if (rarity === "legend") {
      // Fanfarra épica lendária!
      this.tone({ type: "triangle", freq: 130, freqEnd: 55, duration: 0.3, gain: 1.1 });
      const fanfare = [523, 659, 784, 1046, 988, 1046, 1318, 1568];
      fanfare.forEach((f, i) => {
        this.tone({
          type: i >= 6 ? "square" : "sawtooth",
          freq: f,
          duration: i === fanfare.length - 1 ? 0.42 : 0.12,
          delay: i * 0.06,
          gain: 0.52,
        });
      });
    } else if (rarity === "super") {
      [523, 659, 784, 1046, 1318].forEach((f, i) => {
        this.tone({ type: "square", freq: f, duration: 0.17, delay: i * 0.05, gain: 0.48 });
      });
    } else if (rarity === "rare") {
      [587, 784, 1175].forEach((f, i) => {
        this.tone({ type: "triangle", freq: f, duration: 0.13, delay: i * 0.045, gain: 0.55 });
      });
    } else {
      this.tone({ type: "square", freq: 480, freqEnd: 660, duration: 0.06, gain: 0.35 });
    }
  }
}

export const sound = new RetroSoundEngine();
