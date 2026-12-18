/**
 * Motor de VFX em Canvas 2D (60 FPS) com estética pixel art.
 *
 * Todas as partículas são quadrados desenhados numa grade de "texel" (`cell`), o mesmo tamanho
 * do pixel dos sprites das cartas no tier 3 — assim o VFX conversa com a arte em vez de parecer
 * um efeito HD colado por cima. O canvas tem backing store em pixels físicos (DPR).
 *
 * Nada aqui conhece regras do jogo: a UI chama os métodos com coordenadas/elementos do DOM.
 */

export const ELEMENT_PALETTE = {
  Fire: ["#fff3b0", "#ffb547", "#ff6a2b", "#c72a1c"],
  Wind: ["#f1fff4", "#9ff0b8", "#4fd18b", "#1f8a5b"],
  Earth: ["#f4e2b8", "#d2a35c", "#9a6a2f", "#5b3a17"],
  Thunder: ["#ffffff", "#fff27a", "#ffd21f", "#c79a00"],
  Light: ["#ffffff", "#fff6c8", "#ffe07a", "#d6a72a"],
  Dark: ["#f0d8ff", "#b46cff", "#6a2bb0", "#2a0a4a"],
  Water: ["#e8fbff", "#8fdcff", "#3aa0ff", "#1b5fc4"],
  Neutral: ["#ffffff", "#f1dcff", "#c39bff", "#7b4fd1"],
  Gold: ["#ffffff", "#fff0a8", "#ffcf4a", "#c58a17"],
  Blood: ["#ffd0d0", "#ff6b6b", "#d92b2b", "#7a1010"],
  Heal: ["#f0fff4", "#9dffb8", "#3ee07a", "#169448"],
  Shadow: ["#c7b6ff", "#7a5ccf", "#3b2470", "#120a24"],
  Spell: ["#e7fff7", "#7dffd2", "#2fe0a6", "#0f8f6a"],
  Trap: ["#ffe6f6", "#ff8fd6", "#f05ec2", "#8f1f72"],
};

const MAX_EFFECTS = 48;
const MAX_PARTICLES = 2600;

function rand(a, b) {
  return a + Math.random() * (b - a);
}
function pick(arr) {
  return arr[(Math.random() * arr.length) | 0];
}

export class ArenaVFX {
  /**
   * @param {HTMLCanvasElement} canvas
   * @param {HTMLElement} container elemento cujo retângulo o canvas cobre
   * @param {{ambient?: boolean, getCell?: () => number, reducedMotion?: () => boolean}} opts
   */
  constructor(canvas, container, opts = {}) {
    this.canvas = canvas;
    this.container = container;
    this.ctx = canvas.getContext("2d");
    this.ambient = opts.ambient ?? false;
    this.getCell = opts.getCell || (() => 3);
    this.reducedMotion = opts.reducedMotion || (() => false);
    this.particles = [];
    this.effects = []; // efeitos procedurais (raios, vórtices, anéis, rastros)
    this.flash = null;
    this.width = 0;
    this.height = 0;
    this.dpr = 1;
    this.running = false;
    this.suspended = false; // container fora da tela: não desenha nem acumula nada
    this.lite = false; // gráficos leves: metade das partículas, sem poeira ambiente, canvas até DPR 2
    this.spriteCache = new Map(); // src -> {w,h,data}

    this.resize();
    if (typeof ResizeObserver !== "undefined") {
      new ResizeObserver(() => this.resize()).observe(container);
    } else {
      window.addEventListener("resize", () => this.resize());
    }
    if (this.ambient && !this.lite) this.seedMotes();
    this.loop = this.loop.bind(this);
    this.ensureRunning();
  }

  // ---------- infraestrutura ----------

  resize() {
    const r = this.container.getBoundingClientRect();
    // DPR 3 no celular = 9× os pixels do DPR 1 para limpar a cada frame; no leve, até 2 basta
    this.dpr = Math.min(window.devicePixelRatio || 1, this.lite ? 2 : 4);
    this.width = r.width;
    this.height = r.height;
    this.canvas.width = Math.max(1, Math.round(r.width * this.dpr));
    this.canvas.height = Math.max(1, Math.round(r.height * this.dpr));
    this.canvas.style.width = `${r.width}px`;
    this.canvas.style.height = `${r.height}px`;
    this.ctx.imageSmoothingEnabled = false;
  }

  /** Gráficos leves: sem poeira ambiente (o loop pode dormir), menos partículas e canvas mais barato. */
  setLite(lite) {
    if (this.lite === lite) return;
    this.lite = lite;
    if (lite) this.motes = null;
    else if (this.ambient) this.seedMotes();
    this.resize();
    this.ensureRunning();
  }

  /** Container fora da tela (IntersectionObserver): descarta o que havia e para o loop. */
  setSuspended(off) {
    if (this.suspended === off) return;
    this.suspended = off;
    if (off) {
      this.particles.length = 0;
      this.effects.length = 0;
      this.flash = null;
    } else this.ensureRunning();
  }

  ensureRunning() {
    if (this.running || this.suspended) return;
    this.running = true;
    this.last = performance.now();
    requestAnimationFrame(this.loop);
  }

  density(n) {
    return Math.max(1, Math.round(n * (this.reducedMotion() ? 0.3 : this.lite ? 0.5 : 1)));
  }

  /** Centro de um elemento em coordenadas do container. */
  centerOf(el) {
    if (!el) return { x: this.width / 2, y: this.height / 2 };
    const a = el.getBoundingClientRect();
    const b = this.container.getBoundingClientRect();
    return { x: a.left - b.left + a.width / 2, y: a.top - b.top + a.height / 2, w: a.width, h: a.height, left: a.left - b.left, top: a.top - b.top };
  }

  spawn(p) {
    if (this.suspended || (typeof document !== "undefined" && document.hidden)) return; // aba oculta: nada se acumula
    if (this.particles.length >= MAX_PARTICLES) this.particles.shift();
    this.particles.push(p);
    this.ensureRunning();
  }

  addEffect(fx) {
    if (this.suspended || (typeof document !== "undefined" && document.hidden)) return;
    if (this.effects.length >= MAX_EFFECTS) this.effects.shift();
    this.effects.push(fx);
    this.ensureRunning();
  }

  // ---------- primitivas ----------

  /** Explosão de pixels. */
  burst(x, y, { palette = ELEMENT_PALETTE.Gold, count = 24, speed = 220, gravity = 380, life = 0.7, size = 1, spread = Math.PI * 2, angle = 0, drag = 0.9 } = {}) {
    const n = this.density(count);
    for (let i = 0; i < n; i++) {
      const a = angle + (Math.random() - 0.5) * spread;
      const v = rand(speed * 0.35, speed);
      this.spawn({
        x,
        y,
        vx: Math.cos(a) * v,
        vy: Math.sin(a) * v,
        g: gravity,
        drag,
        life: rand(life * 0.6, life),
        age: 0,
        size: size * (Math.random() < 0.25 ? 2 : 1),
        color: pick(palette),
        fade: true,
      });
    }
  }

  /** Faíscas que sobem (aura / buff). */
  rise(x, y, w, { palette = ELEMENT_PALETTE.Gold, count = 18, life = 0.9 } = {}) {
    const n = this.density(count);
    for (let i = 0; i < n; i++) {
      this.spawn({
        x: x + rand(-w / 2, w / 2),
        y: y + rand(-6, 10),
        vx: rand(-12, 12),
        vy: rand(-140, -60),
        g: -30,
        drag: 0.96,
        life: rand(life * 0.5, life),
        age: 0,
        size: 1,
        color: pick(palette),
        fade: true,
        twinkle: true,
      });
    }
  }

  flashScreen(color = "#ffffff", alpha = 0.5, duration = 0.18) {
    if (this.suspended) return;
    if (this.reducedMotion()) alpha *= 0.35;
    this.flash = { color, alpha, life: duration, age: 0 };
    this.ensureRunning();
  }

  ring(x, y, { color = "#fff0a8", maxR = 60, life = 0.45, thickness = 1 } = {}) {
    this.addEffect({ kind: "ring", x, y, color, maxR, life, age: 0, thickness });
  }

  // ---------- efeitos compostos ----------

  /** Estilhaça o sprite nos próprios texels (a carta se desfaz em pixels). */
  shatterSprite(imgEl, { element = "Neutral", side = "player" } = {}) {
    if (!imgEl) return;
    const rect = this.centerOf(imgEl);
    const data = this.sampleSprite(imgEl);
    const cell = rect.w / 28;
    if (!data) {
      this.burst(rect.x, rect.y, { palette: ELEMENT_PALETTE[element], count: 60, speed: 260 });
      return;
    }
    const step = this.reducedMotion() ? 2 : 1;
    const dir = side === "player" ? 1 : -1;
    for (let ty = 0; ty < data.h; ty += step) {
      for (let tx = 0; tx < data.w; tx += step) {
        const i = (ty * data.w + tx) * 4;
        if (data.data[i + 3] < 128) continue;
        const px = rect.left + tx * cell + cell / 2;
        const py = rect.top + ty * cell + cell / 2;
        const dx = px - rect.x;
        const dy = py - rect.y;
        const dist = Math.hypot(dx, dy) || 1;
        const v = rand(60, 240);
        this.spawn({
          x: px,
          y: py,
          vx: (dx / dist) * v + rand(-30, 30),
          vy: (dy / dist) * v * 0.7 + dir * rand(-60, 20) - 90,
          g: 520,
          drag: 0.94,
          life: rand(0.55, 1.15),
          age: 0,
          size: 1 * step,
          sizePx: cell * step,
          color: `rgb(${data.data[i]},${data.data[i + 1]},${data.data[i + 2]})`,
          fade: true,
          delay: (ty / data.h) * 0.12,
        });
      }
    }
    this.burst(rect.x, rect.y, { palette: ELEMENT_PALETTE[element], count: 26, speed: 300, life: 0.5 });
    this.ring(rect.x, rect.y, { color: ELEMENT_PALETTE[element][1], maxR: rect.w * 0.9, life: 0.4 });
  }

  sampleSprite(imgEl) {
    const src = imgEl.currentSrc || imgEl.src;
    if (this.spriteCache.has(src)) return this.spriteCache.get(src);
    try {
      if (!imgEl.complete || !imgEl.naturalWidth) return null;
      const c = document.createElement("canvas");
      c.width = imgEl.naturalWidth;
      c.height = imgEl.naturalHeight;
      const cx = c.getContext("2d");
      cx.drawImage(imgEl, 0, 0);
      const d = cx.getImageData(0, 0, c.width, c.height);
      const entry = { w: c.width, h: c.height, data: d.data };
      if (this.spriteCache.size > 120) this.spriteCache.delete(this.spriteCache.keys().next().value);
      this.spriteCache.set(src, entry);
      return entry;
    } catch {
      return null;
    }
  }

  /** Projétil com rastro de pixels (ataque, bola de fogo). `onHit` é chamado na chegada. */
  projectile(from, to, { palette = ELEMENT_PALETTE.Gold, duration = 0.22, size = 3, arc = 0, onHit = null, trail = true } = {}) {
    this.addEffect({ kind: "projectile", from, to, palette, life: duration, age: 0, size, arc, onHit, trail, hit: false });
  }

  /** Corte diagonal em pixels sobre o alvo (golpe). */
  slash(x, y, { palette = ELEMENT_PALETTE.Gold, length = 70, angle = -0.7, life = 0.22, width = 2 } = {}) {
    this.addEffect({ kind: "slash", x, y, palette, length, angle, life, age: 0, width });
  }

  /** Raio zig-zag do céu até o alvo (Raigeki). */
  lightning(x, y, { palette = ELEMENT_PALETTE.Thunder, life = 0.35 } = {}) {
    const pts = [];
    let cx = x + rand(-30, 30);
    for (let yy = -20; yy < y; yy += rand(14, 26)) {
      pts.push({ x: cx, y: yy });
      cx += rand(-18, 18);
    }
    pts.push({ x, y });
    this.addEffect({ kind: "bolt", pts, palette, life, age: 0 });
    this.burst(x, y, { palette, count: 30, speed: 260, life: 0.5 });
    this.ring(x, y, { color: palette[1], maxR: 46, life: 0.3 });
  }

  /** Vórtice que suga pixels para o centro (Dark Hole / Torrente). */
  vortex(x, y, { palette = ELEMENT_PALETTE.Shadow, radius = 220, life = 1.1 } = {}) {
    this.addEffect({ kind: "vortex", x, y, palette, radius, life, age: 0 });
    const n = this.density(160);
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2;
      const r = rand(radius * 0.4, radius);
      this.spawn({
        x: x + Math.cos(a) * r,
        y: y + Math.sin(a) * r * 0.6,
        vx: 0,
        vy: 0,
        orbit: { cx: x, cy: y, a, r, w: rand(3, 6), shrink: r / life },
        g: 0,
        drag: 1,
        life,
        age: 0,
        size: 1,
        color: pick(palette),
        fade: true,
      });
    }
  }

  /** Pilar de luz vertical (Reviver, Ritual, Cura). */
  pillar(x, yBottom, { palette = ELEMENT_PALETTE.Gold, width = 36, life = 0.8 } = {}) {
    this.addEffect({ kind: "pillar", x, y: yBottom, palette, width, life, age: 0 });
    this.rise(x, yBottom, width, { palette, count: 30, life: 1 });
  }

  /** Círculo rúnico girando (ativação de Magia/Armadilha). */
  runeCircle(x, y, { palette = ELEMENT_PALETTE.Spell, radius = 54, life = 0.9 } = {}) {
    this.addEffect({ kind: "rune", x, y, palette, radius, life, age: 0 });
  }

  /** Arco elemental entre dois monstros no cálculo de vantagem. */
  elementLink(a, b, { palette = ELEMENT_PALETTE.Gold, life = 0.5 } = {}) {
    this.addEffect({ kind: "link", a, b, palette, life, age: 0 });
  }

  confetti(x, y, { count = 70, palette = null } = {}) {
    const pal = palette || ["#ffcf4a", "#ff6b6b", "#5cc8ff", "#9dffb8", "#d58cff", "#ffffff"];
    const n = this.density(count);
    for (let i = 0; i < n; i++) {
      const a = -Math.PI / 2 + rand(-1.1, 1.1);
      const v = rand(200, 520);
      this.spawn({
        x,
        y,
        vx: Math.cos(a) * v,
        vy: Math.sin(a) * v,
        g: 520,
        drag: 0.97,
        life: rand(1.1, 2),
        age: 0,
        size: Math.random() < 0.5 ? 1 : 2,
        color: pick(pal),
        fade: true,
        flutter: rand(4, 9),
      });
    }
  }

  coinsBurst(x, y, count = 12) {
    this.burst(x, y, { palette: ELEMENT_PALETTE.Gold, count, speed: 260, gravity: 600, life: 0.9, size: 2, spread: Math.PI, angle: -Math.PI / 2 });
  }

  seedMotes() {
    this.motes = [];
    for (let i = 0; i < 36; i++) {
      this.motes.push({ x: Math.random(), y: Math.random(), s: rand(0.004, 0.012), a: Math.random() * Math.PI * 2 });
    }
  }

  // ---------- loop ----------

  loop(now) {
    if (this.suspended) {
      this.ctx.setTransform(1, 0, 0, 1, 0, 0);
      this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
      this.running = false;
      return;
    }
    const gap = (now - this.last) / 1000;
    const dt = Math.min(0.05, gap);
    this.last = now;
    // ficou sem frames (aba em segundo plano / janela oculta): o que estava na tela já passou
    if (gap > 0.5) {
      this.effects.length = 0;
      this.particles.length = 0;
      this.flash = null;
    }
    const ctx = this.ctx;
    const dpr = this.dpr;
    const cell = Math.max(1, this.getCell());

    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    // Partícula = quadrado alinhado à grade física
    const snap = (v) => Math.round(v * dpr) / dpr;
    const sq = (x, y, s) => {
      const px = snap(x - s / 2);
      const py = snap(y - s / 2);
      const ps = Math.max(1 / dpr, snap(s));
      ctx.fillRect(px, py, ps, ps);
    };

    if (this.motes && !this.reducedMotion()) {
      ctx.globalAlpha = 0.35;
      ctx.fillStyle = "#ffe9a8";
      for (const m of this.motes) {
        m.y -= m.s * dt * 2;
        m.a += dt;
        if (m.y < -0.02) m.y = 1.02;
        sq(m.x * this.width + Math.sin(m.a) * 6, m.y * this.height, cell);
      }
      ctx.globalAlpha = 1;
    }

    // efeitos procedurais
    for (let i = this.effects.length - 1; i >= 0; i--) {
      const fx = this.effects[i];
      fx.age += dt;
      const t = Math.min(1, fx.age / fx.life);
      this.drawEffect(fx, t, sq, cell);
      if (fx.age >= fx.life) this.effects.splice(i, 1);
    }

    // partículas
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      if (p.delay > 0) {
        p.delay -= dt;
        ctx.fillStyle = p.color;
        sq(p.x, p.y, p.sizePx || p.size * cell);
        continue;
      }
      p.age += dt;
      if (p.age >= p.life) {
        this.particles.splice(i, 1);
        continue;
      }
      if (p.orbit) {
        const o = p.orbit;
        o.a += o.w * dt;
        o.r = Math.max(0, o.r - o.shrink * dt);
        p.x = o.cx + Math.cos(o.a) * o.r;
        p.y = o.cy + Math.sin(o.a) * o.r * 0.6;
      } else {
        p.vy += p.g * dt;
        p.vx *= Math.pow(p.drag, dt * 60);
        p.vy *= Math.pow(p.drag, dt * 60);
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        if (p.flutter) p.x += Math.sin(p.age * p.flutter) * 0.6;
      }
      const k = 1 - p.age / p.life;
      ctx.globalAlpha = p.fade ? Math.min(1, k * 1.6) : 1;
      if (p.twinkle && Math.random() < 0.15) ctx.globalAlpha *= 0.3;
      ctx.fillStyle = p.color;
      sq(p.x, p.y, p.sizePx || p.size * cell);
    }
    ctx.globalAlpha = 1;

    if (this.flash) {
      this.flash.age += dt;
      const k = 1 - this.flash.age / this.flash.life;
      if (k <= 0) this.flash = null;
      else {
        ctx.globalAlpha = this.flash.alpha * k;
        ctx.fillStyle = this.flash.color;
        ctx.fillRect(0, 0, this.width, this.height);
        ctx.globalAlpha = 1;
      }
    }

    const idle = !this.particles.length && !this.effects.length && !this.flash && !this.motes;
    if (idle) {
      this.running = false;
      return;
    }
    requestAnimationFrame(this.loop);
  }

  drawEffect(fx, t, sq, cell) {
    const ctx = this.ctx;
    const ease = 1 - Math.pow(1 - t, 3);
    switch (fx.kind) {
      case "ring": {
        const r = fx.maxR * ease;
        ctx.fillStyle = fx.color;
        ctx.globalAlpha = 1 - t;
        const steps = Math.max(12, Math.round((r * 2 * Math.PI) / (cell * 1.6)));
        for (let i = 0; i < steps; i++) {
          const a = (i / steps) * Math.PI * 2;
          sq(fx.x + Math.cos(a) * r, fx.y + Math.sin(a) * r, cell * fx.thickness);
        }
        ctx.globalAlpha = 1;
        break;
      }
      case "projectile": {
        const x = fx.from.x + (fx.to.x - fx.from.x) * ease;
        const y = fx.from.y + (fx.to.y - fx.from.y) * ease - Math.sin(t * Math.PI) * fx.arc;
        ctx.fillStyle = fx.palette[0];
        sq(x, y, cell * fx.size);
        ctx.fillStyle = fx.palette[1];
        sq(x, y, cell * (fx.size + 1.5));
        ctx.fillStyle = fx.palette[0];
        sq(x, y, cell * fx.size);
        if (fx.trail && Math.random() < 0.9) {
          this.spawn({ x, y, vx: rand(-30, 30), vy: rand(-30, 30), g: 0, drag: 0.9, life: 0.3, age: 0, size: 1, color: pick(fx.palette), fade: true });
        }
        if (t >= 1 && !fx.hit) {
          fx.hit = true;
          if (fx.onHit) fx.onHit();
        }
        break;
      }
      case "slash": {
        const len = fx.length * Math.min(1, t * 2.2);
        const alpha = t < 0.5 ? 1 : 1 - (t - 0.5) * 2;
        ctx.globalAlpha = alpha;
        const ca = Math.cos(fx.angle);
        const sa = Math.sin(fx.angle);
        const stepLen = cell;
        for (let d = -len / 2; d <= len / 2; d += stepLen) {
          const w = fx.width * (1 - Math.abs(d) / (len / 2 + 1));
          ctx.fillStyle = fx.palette[0];
          sq(fx.x + ca * d, fx.y + sa * d, cell * Math.max(1, w + 1));
          ctx.fillStyle = fx.palette[1];
          sq(fx.x + ca * d + sa * cell, fx.y + sa * d - ca * cell, cell);
        }
        ctx.globalAlpha = 1;
        break;
      }
      case "bolt": {
        const flick = Math.random() < 0.5 ? 1 : 0.6;
        ctx.globalAlpha = (1 - t) * flick;
        for (let i = 0; i < fx.pts.length - 1; i++) {
          const a = fx.pts[i];
          const b = fx.pts[i + 1];
          const n = Math.max(1, Math.round(Math.hypot(b.x - a.x, b.y - a.y) / cell));
          for (let k = 0; k <= n; k++) {
            const x = a.x + ((b.x - a.x) * k) / n;
            const y = a.y + ((b.y - a.y) * k) / n;
            ctx.fillStyle = fx.palette[2];
            sq(x, y, cell * 3);
            ctx.fillStyle = fx.palette[0];
            sq(x, y, cell);
          }
        }
        ctx.globalAlpha = 1;
        break;
      }
      case "vortex": {
        ctx.globalAlpha = Math.sin(t * Math.PI) * 0.85;
        for (let ring = 0; ring < 5; ring++) {
          const r = fx.radius * (1 - ((t * 1.6 + ring * 0.2) % 1));
          const steps = Math.max(10, Math.round(r / (cell * 1.2)));
          ctx.fillStyle = fx.palette[ring % fx.palette.length];
          for (let i = 0; i < steps; i++) {
            const a = (i / steps) * Math.PI * 2 + t * 6 + ring;
            sq(fx.x + Math.cos(a) * r, fx.y + Math.sin(a) * r * 0.6, cell);
          }
        }
        ctx.fillStyle = "#000000";
        const core = fx.radius * 0.18 * Math.sin(t * Math.PI);
        ctx.beginPath();
        ctx.ellipse(fx.x, fx.y, core, core * 0.6, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 1;
        break;
      }
      case "pillar": {
        const a = Math.sin(t * Math.PI);
        const w = fx.width * (0.4 + a * 0.6);
        ctx.globalAlpha = a * 0.55;
        ctx.fillStyle = fx.palette[2];
        ctx.fillRect(Math.round(fx.x - w / 2), 0, Math.round(w), fx.y);
        ctx.globalAlpha = a * 0.9;
        ctx.fillStyle = fx.palette[0];
        ctx.fillRect(Math.round(fx.x - w / 6), 0, Math.max(cell, Math.round(w / 3)), fx.y);
        ctx.globalAlpha = 1;
        break;
      }
      case "rune": {
        const a = Math.sin(t * Math.PI);
        ctx.globalAlpha = a;
        const r = fx.radius * (0.6 + ease * 0.4);
        const steps = Math.round((r * 2 * Math.PI) / (cell * 1.4));
        ctx.fillStyle = fx.palette[1];
        for (let i = 0; i < steps; i++) {
          const ang = (i / steps) * Math.PI * 2 + t * 2.4;
          sq(fx.x + Math.cos(ang) * r, fx.y + Math.sin(ang) * r * 0.45, cell);
        }
        // hexagrama
        ctx.fillStyle = fx.palette[0];
        for (let k = 0; k < 6; k++) {
          const a1 = (k / 6) * Math.PI * 2 - t * 3;
          const a2 = ((k + 2) / 6) * Math.PI * 2 - t * 3;
          const x1 = fx.x + Math.cos(a1) * r * 0.85;
          const y1 = fx.y + Math.sin(a1) * r * 0.38;
          const x2 = fx.x + Math.cos(a2) * r * 0.85;
          const y2 = fx.y + Math.sin(a2) * r * 0.38;
          const n = Math.round(Math.hypot(x2 - x1, y2 - y1) / (cell * 1.5));
          for (let j = 0; j <= n; j++) sq(x1 + ((x2 - x1) * j) / n, y1 + ((y2 - y1) * j) / n, cell);
        }
        ctx.globalAlpha = 1;
        break;
      }
      case "link": {
        ctx.globalAlpha = Math.sin(t * Math.PI);
        const n = Math.round(Math.hypot(fx.b.x - fx.a.x, fx.b.y - fx.a.y) / (cell * 2));
        for (let j = 0; j <= n; j++) {
          const u = j / n;
          const wob = Math.sin(u * 12 + t * 30) * 4;
          ctx.fillStyle = fx.palette[(j + Math.round(t * 20)) % 3];
          sq(fx.a.x + (fx.b.x - fx.a.x) * u + wob, fx.a.y + (fx.b.y - fx.a.y) * u, cell);
        }
        ctx.globalAlpha = 1;
        break;
      }
      default:
        break;
    }
  }
}
