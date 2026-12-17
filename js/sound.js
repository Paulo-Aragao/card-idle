/**
 * Sintetizador retrô estilo GBA via Web Audio API (sem arquivos de áudio).
 *
 * - Barramentos separados para efeitos (sfx) e música, com volume/mudo independentes.
 * - Throttle por chave: o mesmo efeito não toca mais de uma vez a cada ~55 ms (a 4x vira ruído).
 * - Música: sequenciador com look-ahead tocando um loop de duelo em canais quadrado/triângulo/ruído.
 */

const NOTE = (n) => 440 * Math.pow(2, (n - 69) / 12); // MIDI -> Hz

class RetroSoundEngine {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.sfxBus = null;
    this.musicBus = null;
    this.sfxMuted = false;
    this.musicMuted = false;
    this.sfxVolume = 0.55;
    this.musicVolume = 0.22;
    this.lastPlay = new Map();
    this.music = { playing: false, timer: null, step: 0, nextTime: 0, track: "duel" };
  }

  ensureContext() {
    if (this.ctx) {
      if (this.ctx.state === "suspended") this.ctx.resume();
      return true;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return false;
    this.ctx = new AC();
    this.master = this.ctx.createGain();
    this.master.gain.value = 0.9;
    const comp = this.ctx.createDynamicsCompressor();
    comp.threshold.value = -14;
    comp.ratio.value = 4;
    this.master.connect(comp).connect(this.ctx.destination);
    this.sfxBus = this.ctx.createGain();
    this.musicBus = this.ctx.createGain();
    this.sfxBus.connect(this.master);
    this.musicBus.connect(this.master);
    this.applyVolumes();
    return true;
  }

  applyVolumes() {
    if (!this.ctx) return;
    this.sfxBus.gain.value = this.sfxMuted ? 0 : this.sfxVolume;
    this.musicBus.gain.value = this.musicMuted ? 0 : this.musicVolume;
  }

  configure({ sfxMuted, musicMuted }) {
    if (typeof sfxMuted === "boolean") this.sfxMuted = sfxMuted;
    if (typeof musicMuted === "boolean") this.musicMuted = musicMuted;
    this.applyVolumes();
    if (this.musicMuted) this.stopMusic();
  }

  canPlay(key) {
    if (this.sfxMuted || !this.ensureContext()) return false;
    if (key) {
      const now = performance.now();
      if (now - (this.lastPlay.get(key) || 0) < 55) return false;
      this.lastPlay.set(key, now);
    }
    return true;
  }

  // ---------- primitivas ----------

  tone({ type = "square", freq = 440, freqEnd = null, duration = 0.1, delay = 0, gain = 0.5, bus = null, attack = 0.005 }) {
    const t0 = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (freqEnd) osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), t0 + duration);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(gain, t0 + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + duration);
    osc.connect(g).connect(bus || this.sfxBus);
    osc.start(t0);
    osc.stop(t0 + duration + 0.02);
  }

  noise({ duration = 0.12, delay = 0, gain = 0.5, filterFreq = 1800, filterType = "bandpass", sweepTo = null, bus = null }) {
    const t0 = this.ctx.currentTime + delay;
    const len = Math.max(1, Math.floor(this.ctx.sampleRate * duration));
    const buffer = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    // ruído "LFSR" grosso, mais GBA do que ruído branco puro
    let v = 0;
    for (let i = 0; i < len; i++) {
      if (i % 4 === 0) v = Math.random() * 2 - 1;
      data[i] = v;
    }
    const src = this.ctx.createBufferSource();
    src.buffer = buffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = filterType;
    filter.frequency.setValueAtTime(filterFreq, t0);
    if (sweepTo) filter.frequency.exponentialRampToValueAtTime(sweepTo, t0 + duration);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(gain, t0);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + duration);
    src.connect(filter).connect(g).connect(bus || this.sfxBus);
    src.start(t0);
  }

  arp(notes, { type = "square", step = 0.05, duration = 0.09, gain = 0.32, delay = 0 } = {}) {
    notes.forEach((n, i) => this.tone({ type, freq: NOTE(n), duration, delay: delay + i * step, gain }));
  }

  // ---------- UI ----------

  playUiClick() {
    if (!this.canPlay("ui")) return;
    this.tone({ freq: 880, freqEnd: 1320, duration: 0.05, gain: 0.22 });
  }
  playUiBack() {
    if (!this.canPlay("uiback")) return;
    this.tone({ freq: 660, freqEnd: 440, duration: 0.06, gain: 0.2 });
  }
  playError() {
    if (!this.canPlay("err")) return;
    this.tone({ freq: 196, duration: 0.09, gain: 0.3 });
    this.tone({ freq: 185, duration: 0.12, delay: 0.09, gain: 0.3 });
  }
  /** DP perdido: duas notas descendo, graves. */
  playDpLoss() {
    if (!this.canPlay("dploss")) return;
    this.tone({ type: "triangle", freq: NOTE(76), duration: 0.07, gain: 0.25 });
    this.tone({ type: "triangle", freq: NOTE(69), duration: 0.16, delay: 0.07, gain: 0.25 });
  }
  playCoin() {
    if (!this.canPlay("coin")) return;
    this.tone({ freq: NOTE(83), duration: 0.05, gain: 0.25 });
    this.tone({ freq: NOTE(88), duration: 0.12, delay: 0.05, gain: 0.25 });
  }
  // ---------- mercado ----------
  /** Anunciou: carimbo de papel + duas notas subindo. */
  playMarketList() {
    if (!this.canPlay("mk-list")) return;
    this.noise({ duration: 0.06, gain: 0.3, filterFreq: 900, filterType: "lowpass" });
    this.tone({ type: "triangle", freq: NOTE(67), duration: 0.08, delay: 0.06, gain: 0.3 });
    this.tone({ type: "triangle", freq: NOTE(74), duration: 0.14, delay: 0.13, gain: 0.3 });
  }
  /** Comprou: moeda + arpejo que cresce com a raridade. */
  playMarketBuy(rarity = "common") {
    if (!this.canPlay("mk-buy")) return;
    const n = { common: 3, rare: 4, super: 5, legend: 6, secret: 7 }[rarity] || 3;
    this.tone({ freq: NOTE(83), duration: 0.05, gain: 0.25 });
    this.arp([72, 76, 79, 84, 88, 91, 96].slice(0, n), { step: 0.05, gain: 0.28 });
  }
  /** Vendeu: caixa registradora (sino + moedas). */
  playMarketSold() {
    if (!this.canPlay("mk-sold")) return;
    this.tone({ type: "square", freq: NOTE(88), duration: 0.06, gain: 0.22 });
    this.tone({ type: "square", freq: NOTE(95), duration: 0.3, delay: 0.06, gain: 0.22 });
    this.noise({ duration: 0.18, delay: 0.1, gain: 0.16, filterFreq: 7000, filterType: "highpass" });
  }

  // ---------- conquistas ----------
  /** Resgatou conquista/coleção: fanfarra curta (arpejo maior + acorde final com brilho). */
  playAchievement(big = false) {
    if (!this.canPlay("achievement")) return;
    this.arp([67, 72, 76, 79], { type: "square", step: 0.07, duration: 0.1, gain: 0.26 });
    [84, 88, 91].forEach((n) => this.tone({ type: "triangle", freq: NOTE(n), duration: big ? 0.6 : 0.4, delay: 0.3, gain: 0.2 }));
    this.noise({ duration: 0.25, delay: 0.3, gain: 0.1, filterFreq: 8000, filterType: "highpass" });
    if (big) this.arp([96, 100, 103, 108], { type: "square", step: 0.05, duration: 0.07, gain: 0.14, delay: 0.55 });
  }

  // ---------- duelo ----------

  playDraw() {
    if (!this.canPlay("draw")) return;
    this.noise({ duration: 0.07, gain: 0.18, filterFreq: 4200, filterType: "highpass" });
  }
  playSummon(rarity = "common") {
    if (!this.canPlay("summon")) return;
    const base = { common: 60, rare: 64, super: 67, legend: 72, secret: 74 }[rarity] || 60;
    this.arp([base, base + 7, base + 12], { step: 0.04, duration: 0.07, gain: 0.26 });
    if (rarity === "legend" || rarity === "secret") this.noise({ duration: 0.4, gain: 0.25, filterFreq: 900, sweepTo: 5000 });
    if (rarity === "secret") {
      // fanfarra de entrada dos Deuses / fusões extremas
      this.arp([62, 69, 74, 78, 81, 86], { type: "triangle", step: 0.07, duration: 0.22, gain: 0.32, delay: 0.12 });
      this.tone({ type: "sawtooth", freq: NOTE(38), duration: 0.9, gain: 0.18, delay: 0.1 });
    }
  }
  playHold() {
    if (!this.canPlay("hold")) return;
    this.arp([64, 59], { type: "triangle", step: 0.05, duration: 0.07, gain: 0.16 });
  }

  playSpell() {
    if (!this.canPlay("spell")) return;
    this.arp([72, 76, 79, 84], { type: "triangle", step: 0.05, duration: 0.12, gain: 0.4 });
    this.tone({ type: "square", freq: NOTE(96), duration: 0.18, delay: 0.2, gain: 0.12 });
  }
  playTrap() {
    if (!this.canPlay("trap")) return;
    this.tone({ freq: NOTE(70), duration: 0.09, gain: 0.32 });
    this.tone({ freq: NOTE(64), duration: 0.09, delay: 0.09, gain: 0.32 });
    this.tone({ freq: NOTE(63), freqEnd: NOTE(51), duration: 0.22, delay: 0.18, gain: 0.32 });
  }
  playCalc(hasAdvantage) {
    if (!this.canPlay("calc")) return;
    if (hasAdvantage) this.arp([76, 83], { step: 0.06, duration: 0.08, gain: 0.22 });
    else this.tone({ freq: NOTE(69), duration: 0.08, gain: 0.18 });
  }
  /** power 0..2 (comum, forte, letal) */
  playHit(power = 0, crit = false) {
    if (!this.canPlay(`hit${power}`)) return;
    const g = [0.35, 0.5, 0.65][power];
    this.noise({ duration: 0.08 + power * 0.05, gain: g, filterFreq: 1400 - power * 300, filterType: "lowpass" });
    this.tone({ freq: 180 - power * 30, freqEnd: 50, duration: 0.12 + power * 0.06, gain: g * 0.8 });
    if (crit) this.tone({ freq: NOTE(91), freqEnd: NOTE(79), duration: 0.1, gain: 0.22 });
  }
  playWhoosh() {
    if (!this.canPlay("whoosh")) return;
    this.noise({ duration: 0.14, gain: 0.16, filterFreq: 600, sweepTo: 3600 });
  }
  playShatter() {
    if (!this.canPlay("shatter")) return;
    this.noise({ duration: 0.4, gain: 0.45, filterFreq: 5200, sweepTo: 600, filterType: "bandpass" });
    for (let i = 0; i < 5; i++) this.tone({ type: "square", freq: NOTE(96 - i * 3), duration: 0.04, delay: i * 0.035, gain: 0.08 });
  }
  playDirect() {
    if (!this.canPlay("direct")) return;
    this.tone({ freq: NOTE(76), freqEnd: NOTE(64), duration: 0.14, gain: 0.3 });
    this.noise({ duration: 0.12, gain: 0.2, filterFreq: 2400, delay: 0.08 });
  }
  playMill() {
    if (!this.canPlay("mill")) return;
    this.noise({ duration: 0.09, gain: 0.2, filterFreq: 3000, filterType: "highpass" });
    this.tone({ type: "triangle", freq: NOTE(57), freqEnd: NOTE(45), duration: 0.12, gain: 0.25 });
  }
  playSynergy() {
    if (!this.canPlay("syn")) return;
    this.arp([67, 71, 74, 79, 83], { type: "triangle", step: 0.05, duration: 0.14, gain: 0.32 });
  }
  /** Blip de 2 notas com timbre próprio por keyword. */
  playKeyword(kw) {
    if (!this.canPlay(`kw-${kw}`)) return;
    const map = {
      sturdy: [[60, 67], "square"],
      deathtouch: [[58, 46], "sawtooth"],
      piercing: [[84, 91], "square"],
      reflect: [[79, 86], "triangle"],
      lifesteal: [[64, 71], "triangle"],
      fury: [[55, 67], "sawtooth"],
      recruit: [[72, 79], "square"],
      rescue: [[67, 76], "triangle"],
      first_strike: [[88, 95], "square"],
      direct_strike: [[81, 69], "triangle"],
      negate_traps: [[50, 50], "square"],
      aura: [[76, 83], "triangle"],
      spellproof: [[69, 76], "square"],
      grave_power: [[52, 59], "sawtooth"],
      slayer: [[62, 74], "sawtooth"],
      weaken: [[72, 55], "sawtooth"],
      legacy: [[64, 71, 79], "triangle"],
      channel: [[79, 84, 88], "square"],
    };
    const [notes, type] = map[kw] || [[72, 76], "square"];
    this.arp(notes, { type, step: 0.06, duration: 0.09, gain: type === "sawtooth" ? 0.16 : 0.26 });
    if (kw === "negate_traps") this.noise({ duration: 0.2, gain: 0.3, filterFreq: 300, filterType: "lowpass" });
  }

  /** 📣 Recrutar: dedilhado rápido no deck (cartas passando) antes da revelação. */
  playRecruitSearch() {
    if (!this.canPlay("rec-search")) return;
    for (let i = 0; i < 6; i++) this.noise({ duration: 0.03, delay: i * 0.045, gain: 0.16, filterFreq: 5200 - i * 400, filterType: "highpass" });
    this.tone({ type: "triangle", freq: NOTE(67), freqEnd: NOTE(79), duration: 0.26, gain: 0.14 });
  }
  /** Revelação da carta encontrada: acorde que sobe mais alto quanto maior a raridade. */
  playRecruitFound(rarity = "common") {
    if (!this.canPlay("rec-found")) return;
    const top = { common: 79, rare: 83, super: 86, legend: 91, secret: 96 }[rarity] || 79;
    this.arp([67, 72, 76, top], { type: "square", step: 0.045, duration: 0.1, gain: 0.24 });
  }
  /** Entrada do recrutado no turno seguinte: fanfarrinha de "chegou reforço". */
  playRecruitEnter() {
    if (!this.canPlay("rec-enter")) return;
    this.arp([72, 79, 84], { type: "triangle", step: 0.06, duration: 0.14, gain: 0.3 });
    this.noise({ duration: 0.3, gain: 0.14, filterFreq: 1200, sweepTo: 5000 });
  }

  // ---------- magias assinatura ----------

  playRaigeki() {
    if (!this.canPlay("raigeki")) return;
    for (let i = 0; i < 4; i++) this.noise({ duration: 0.18, delay: i * 0.08, gain: 0.5, filterFreq: 5000, sweepTo: 400 });
    this.tone({ type: "sawtooth", freq: 90, freqEnd: 40, duration: 0.5, gain: 0.25 });
  }
  playDarkHole() {
    if (!this.canPlay("darkhole")) return;
    this.tone({ type: "sawtooth", freq: 220, freqEnd: 30, duration: 1.0, gain: 0.25 });
    this.noise({ duration: 1.0, gain: 0.3, filterFreq: 2000, sweepTo: 80, filterType: "lowpass" });
  }
  playReborn() {
    if (!this.canPlay("reborn")) return;
    this.arp([60, 64, 67, 72, 76, 79, 84], { type: "triangle", step: 0.06, duration: 0.2, gain: 0.32 });
  }
  /** 🔮 Ritual jogável: banimento grave descendo + arpejo de invocação azul subindo. */
  playRitualSummon() {
    if (!this.canPlay("ritual")) return;
    this.noise({ duration: 0.45, gain: 0.28, filterFreq: 2400, sweepTo: 300, filterType: "lowpass" });
    this.tone({ type: "sawtooth", freq: NOTE(43), duration: 0.5, gain: 0.22 });
    this.arp([57, 62, 66, 69, 74, 78, 81, 86], { type: "triangle", step: 0.07, duration: 0.24, gain: 0.34, delay: 0.25 });
  }
  playEquip() {
    if (!this.canPlay("equip")) return;
    this.tone({ freq: NOTE(84), duration: 0.05, gain: 0.3 });
    this.noise({ duration: 0.06, gain: 0.3, filterFreq: 6000, filterType: "highpass", delay: 0.02 });
    this.tone({ freq: NOTE(91), duration: 0.16, delay: 0.08, gain: 0.25 });
  }
  playFireball() {
    if (!this.canPlay("fireball")) return;
    this.noise({ duration: 0.35, gain: 0.35, filterFreq: 400, sweepTo: 2600, filterType: "lowpass" });
  }
  /** Magia de time (Lâmina Vorpal, Vento Cortante…): acorde ascendente com brilho de lâmina. */
  playTeamBuff() {
    if (!this.canPlay("teambuff")) return;
    this.arp([60, 64, 67, 72, 76], { type: "sawtooth", step: 0.05, duration: 0.16, gain: 0.22 });
    this.noise({ duration: 0.2, gain: 0.18, filterFreq: 2000, sweepTo: 6000, filterType: "highpass" });
  }
  playHeal() {
    if (!this.canPlay("heal")) return;
    this.arp([72, 79, 84, 88], { type: "triangle", step: 0.07, duration: 0.18, gain: 0.3 });
  }
  playMindControl() {
    if (!this.canPlay("mind")) return;
    for (let i = 0; i < 6; i++) this.tone({ type: "triangle", freq: NOTE(i % 2 ? 70 : 74), duration: 0.08, delay: i * 0.07, gain: 0.22 });
  }

  // ---------- partida / boosters ----------

  playWin() {
    if (!this.canPlay("win")) return;
    const seq = [72, 72, 72, 76, 79, 84];
    const dur = [0.1, 0.1, 0.1, 0.2, 0.2, 0.5];
    let t = 0;
    seq.forEach((n, i) => {
      this.tone({ freq: NOTE(n), duration: dur[i], delay: t, gain: 0.35 });
      this.tone({ type: "triangle", freq: NOTE(n - 12), duration: dur[i], delay: t, gain: 0.3 });
      t += dur[i] * 0.95;
    });
  }
  /** Carta caiu de um duelista: arpejo que cresce com a raridade. */
  playDrop(rarity = "common") {
    if (!this.canPlay("drop")) return;
    const n = { common: 1, rare: 2, super: 3, legend: 4, secret: 5 }[rarity] || 1;
    for (let i = 0; i < n + 1; i++) this.tone({ type: "square", freq: NOTE(79 + i * 3), duration: 0.09, delay: i * 0.07, gain: 0.22 });
    if (n >= 3) this.tone({ type: "triangle", freq: NOTE(91), duration: 0.35, delay: (n + 1) * 0.07, gain: 0.25 });
  }
  playLose() {
    if (!this.canPlay("lose")) return;
    [67, 66, 65, 64].forEach((n, i) => this.tone({ type: "triangle", freq: NOTE(n), duration: 0.3, delay: i * 0.26, gain: 0.32 }));
  }
  playPackShake() {
    if (!this.canPlay("packshake")) return;
    this.noise({ duration: 0.06, gain: 0.18, filterFreq: 2500 });
  }
  playPackTear() {
    if (!this.canPlay("tear")) return;
    this.noise({ duration: 0.32, gain: 0.5, filterFreq: 800, sweepTo: 7000, filterType: "bandpass" });
    this.arp([72, 79, 84], { step: 0.05, duration: 0.1, gain: 0.25, delay: 0.2 });
  }
  playCardFlip(rarity = "common") {
    if (!this.canPlay("flip")) return;
    this.noise({ duration: 0.05, gain: 0.25, filterFreq: 3500, filterType: "highpass" });
    if (rarity === "rare") this.arp([76, 83], { step: 0.05, gain: 0.26 });
    if (rarity === "super") this.arp([76, 80, 83, 88], { step: 0.05, gain: 0.3 });
    if (rarity === "legend") {
      this.arp([72, 76, 79, 84, 88, 91, 96], { step: 0.055, duration: 0.18, gain: 0.34 });
      this.noise({ duration: 0.8, gain: 0.25, filterFreq: 500, sweepTo: 8000 });
    }
    if (rarity === "secret") {
      // acorde "prismático": duas oitavas subindo + brilho longo + grave
      this.arp([60, 64, 67, 72, 76, 79, 84, 88, 91, 96, 100], { type: "triangle", step: 0.045, duration: 0.22, gain: 0.34 });
      this.arp([84, 91, 96, 103], { type: "square", step: 0.09, duration: 0.2, gain: 0.16, delay: 0.5 });
      this.noise({ duration: 1.2, gain: 0.28, filterFreq: 400, sweepTo: 9000 });
      this.tone({ type: "sawtooth", freq: NOTE(36), duration: 1.0, gain: 0.2 });
    }
  }
  /** Relíquia do Milênio dispara: gongo grave + brilho (timbre por relíquia). */
  playRelic(id = "puzzle") {
    if (!this.canPlay(`relic-${id}`)) return;
    const root = { puzzle: 57, eye: 59, ring: 55, rod: 52, scale: 60, key: 62, necklace: 64 }[id] || 57;
    this.tone({ type: "triangle", freq: NOTE(root - 12), duration: 0.35, gain: 0.22 });
    this.arp([root, root + 7, root + 12], { type: "square", step: 0.05, duration: 0.12, gain: 0.12, delay: 0.04 });
  }
  /** Relíquia obtida/melhorada: fanfarra egípcia curta. */
  playRelicUnlock() {
    if (!this.canPlay("relic-unlock")) return;
    this.arp([57, 60, 61, 64, 69, 72, 73, 76], { type: "triangle", step: 0.07, duration: 0.25, gain: 0.3 });
    this.noise({ duration: 0.8, gain: 0.18, filterFreq: 600, sweepTo: 6000 });
  }
  /** Duelista secreto revelado: grave misterioso subindo até um acorde brilhante. */
  playSecretReveal() {
    if (!this.canPlay("secret-reveal")) return;
    this.noise({ duration: 0.6, gain: 0.16, filterFreq: 200, sweepTo: 3000 });
    this.arp([45, 48, 51, 54], { type: "sawtooth", step: 0.1, duration: 0.2, gain: 0.12 });
    this.arp([69, 73, 76, 81, 85], { type: "triangle", step: 0.06, duration: 0.3, gain: 0.26, delay: 0.45 });
  }
  /** Desafio/nível novo liberado: fanfarra curta. */
  playLevelUnlock() {
    if (!this.canPlay("level-unlock")) return;
    this.arp([67, 71, 74, 79], { type: "square", step: 0.06, duration: 0.12, gain: 0.14 });
    this.tone({ type: "triangle", freq: NOTE(83), duration: 0.35, delay: 0.26, gain: 0.16 });
  }
  /** Expressão do rival mudou (bem baixinho; throttle de 600 ms para não competir com o combate). */
  playPortraitMood(mood) {
    const now = performance.now();
    if (now - (this.lastMood || 0) < 600 || !this.canPlay("portrait-mood")) return;
    this.lastMood = now;
    const notes = { happy: [76, 81], angry: [52, 51], surprised: [72, 84], worried: [64, 62], ashamed: [60, 55] }[mood];
    if (!notes) return;
    this.arp(notes, { type: mood === "angry" ? "sawtooth" : "triangle", step: 0.06, duration: 0.09, gain: 0.07 });
  }
  playRelicEquip() {
    if (!this.canPlay("relic-equip")) return;
    this.arp([64, 69, 76], { type: "triangle", step: 0.06, duration: 0.16, gain: 0.24 });
  }
  /** Magia de Campo entrando no início do duelo: varredura grave + acorde aberto. */
  playFieldActivate() {
    if (!this.canPlay("field")) return;
    this.noise({ duration: 0.7, gain: 0.22, filterFreq: 300, sweepTo: 2400 });
    this.arp([55, 62, 67, 74, 79], { type: "triangle", step: 0.08, duration: 0.3, gain: 0.26, delay: 0.05 });
  }
  /** Montar deck automático / ação de oficina: martelinho + acorde curto. */
  playCraft() {
    if (!this.canPlay("craft")) return;
    this.noise({ duration: 0.06, gain: 0.25, filterFreq: 2400 });
    this.arp([60, 64, 67, 72], { type: "square", step: 0.045, duration: 0.1, gain: 0.22, delay: 0.04 });
  }
  /** Achou uma carta FOIL: varredura brilhante + arpejo cintilante que sobe e um sino no fim. */
  playFoil() {
    if (!this.canPlay("foil")) return;
    this.noise({ duration: 0.7, gain: 0.14, filterFreq: 1500, sweepTo: 9000 });
    this.arp([76, 81, 84, 88, 93, 100], { type: "triangle", step: 0.07, duration: 0.3, gain: 0.22, delay: 0.1 });
    this.tone({ type: "sine", freq: NOTE(112), duration: 0.8, delay: 0.55, gain: 0.1 });
  }
  /** Campo sobe de nível: zumbido grave que abre num acorde (mais agudo quanto maior o nível) */
  playFieldUp(level = 2) {
    if (!this.canPlay("field-up")) return;
    const root = 48 + Math.min(14, level * 1.5);
    this.tone({ type: "sawtooth", freq: NOTE(root - 12), duration: 0.45, gain: 0.12 });
    this.noise({ duration: 0.4, gain: 0.12, filterFreq: 250, sweepTo: 2500 });
    this.arp([root, root + 7, root + 12, root + 19], { type: "triangle", step: 0.08, duration: 0.25, gain: 0.26, delay: 0.3 });
  }
  /** Efeito sorteado melhor que o atual: brilho curto */
  playFieldRoll() {
    if (!this.canPlay("field-roll")) return;
    this.arp([72, 76, 79, 84], { type: "square", step: 0.05, duration: 0.12, gain: 0.14 });
    this.tone({ type: "triangle", freq: NOTE(91), duration: 0.3, delay: 0.22, gain: 0.12 });
  }
  /** Equipamento de inventário: tinido metálico (mais brilhante com afinidade); `soft` = entrada no duelo */
  playGearEquip(affinity = false, soft = false) {
    if (!this.canPlay(soft ? "gear-in" : "gear")) return;
    const g = soft ? 0.08 : 0.16;
    this.tone({ type: "square", freq: NOTE(84), duration: 0.06, gain: g });
    this.tone({ type: "triangle", freq: NOTE(91), duration: 0.18, delay: 0.05, gain: g });
    if (affinity && !soft) this.arp([79, 84, 88, 91], { type: "triangle", step: 0.05, duration: 0.15, gain: 0.18, delay: 0.15 });
  }
  playAnticipation(level = 1) {
    if (!this.canPlay("antic")) return;
    for (let i = 0; i < 3 + level * 2; i++) this.tone({ freq: NOTE(60 + i * (level + 1)), duration: 0.05, delay: i * 0.05, gain: 0.12 + level * 0.04 });
  }

  // ---------- música ----------

  startMusic() {
    if (this.musicMuted || this.music.playing || !this.ensureContext()) return;
    this.music.playing = true;
    this.music.step = 0;
    this.music.nextTime = this.ctx.currentTime + 0.1;
    this.music.timer = setInterval(() => this.scheduleMusic(), 25);
  }

  stopMusic() {
    if (this.music.timer) clearInterval(this.music.timer);
    this.music.timer = null;
    this.music.playing = false;
  }

  scheduleMusic() {
    const bpm = 128;
    const sixteenth = 60 / bpm / 4;
    // Lá menor, 4 compassos: i - VI - III - VII (Am F C G) com riff de "duelo"
    const chords = [
      [45, 57, 60, 64],
      [41, 53, 57, 60],
      [48, 55, 60, 64],
      [43, 55, 59, 62],
    ];
    const lead = [
      76, 0, 74, 76, 0, 72, 0, 69, 72, 0, 74, 0, 76, 0, 0, 0,
      77, 0, 76, 74, 0, 72, 0, 69, 72, 0, 0, 0, 69, 0, 0, 0,
      79, 0, 77, 76, 0, 74, 0, 72, 76, 0, 79, 0, 84, 0, 0, 0,
      83, 0, 81, 79, 0, 76, 0, 74, 79, 0, 0, 0, 74, 0, 76, 0,
    ];
    while (this.music.nextTime < this.ctx.currentTime + 0.12) {
      const s = this.music.step % 64;
      const bar = Math.floor(s / 16);
      const t = this.music.nextTime - this.ctx.currentTime;
      const ch = chords[bar];
      // baixo em colcheias (triângulo)
      if (s % 2 === 0) {
        const bassNote = s % 4 === 0 ? ch[0] : ch[0] + 12;
        this.tone({ type: "triangle", freq: NOTE(bassNote), duration: sixteenth * 1.8, delay: t, gain: 0.5, bus: this.musicBus });
      }
      // arpejo de acompanhamento (quadrada fina)
      const arpNote = ch[1 + (s % 3)];
      this.tone({ type: "square", freq: NOTE(arpNote + 12), duration: sixteenth * 0.6, delay: t, gain: 0.07, bus: this.musicBus });
      // melodia
      const n = lead[s];
      if (n) this.tone({ type: "square", freq: NOTE(n), duration: sixteenth * 1.7, delay: t, gain: 0.16, bus: this.musicBus });
      // bateria: bumbo no 1 e 3, caixa no 2 e 4, chimbal nos contratempos
      if (s % 8 === 0) this.tone({ type: "sine", freq: 150, freqEnd: 45, duration: 0.12, delay: t, gain: 0.6, bus: this.musicBus });
      if (s % 8 === 4) this.noise({ duration: 0.09, delay: t, gain: 0.28, filterFreq: 1800, bus: this.musicBus });
      if (s % 2 === 1) this.noise({ duration: 0.025, delay: t, gain: 0.1, filterFreq: 8000, filterType: "highpass", bus: this.musicBus });
      this.music.nextTime += sixteenth;
      this.music.step++;
    }
  }
}

export const sound = new RetroSoundEngine();
