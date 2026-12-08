/**
 * Motor VFX em HTML5 Canvas 2D (60 FPS) para Arena + Teatro de Boosters.
 * Suporta:
 * - Raigeki (raios gigantes caindo do céu com flash de tempestade)
 * - Dark Hole / Tsunami (vórtice negro sugando o tabuleiro)
 * - Monster Reborn (feixe dourado do Cemitério + pilar celestial Ankh)
 * - Equipar Carta (faíscas de forja dourada + anel metálico)
 * - Fireball (cometa flamejante + explosão de brasas)
 * - Cura (colunas de luz esmeralda subindo)
 * - Espadas de Luz (lâminas celestiais descendo do céu)
 * - Armadilhas (fenda púrpura + explosão vertical)
 * - Combate Elemental, Card Shatter (28 fragmentos pixelados) e Confete de Booster!
 */

const ELEMENT_PALETTES = {
  Fire: ["#fff3b0", "#ff9e2c", "#ff471a", "#a81300"],
  Wind: ["#e8fff4", "#70f5b5", "#24c97d", "#0e6b43"],
  Earth: ["#fff0cc", "#d9a75c", "#a36b2c", "#5e3b12"],
  Thunder: ["#ffffff", "#fff57a", "#f5c71a", "#7857ff"],
  Water: ["#e6f9ff", "#7cd4ff", "#2196f3", "#0b468c"],
  Neutral: ["#ffffff", "#ffe285", "#d99f32", "#a855f7"],
};

export class ArenaVFX {
  constructor(canvasEl, containerEl, ambient = true) {
    this.canvas = canvasEl;
    this.container = containerEl;
    this.ctx = canvasEl.getContext("2d");
    this.particles = [];
    this.effects = [];
    this.motes = [];
    this.flashAlpha = 0;
    this.flashColor = "#ffffff";
    this.width = 1;
    this.height = 1;
    this.lastTs = performance.now();

    this.resize();
    if (ambient) this.seedAmbientMotes();
    this.ro = new ResizeObserver(() => this.resize());
    this.ro.observe(this.container);

    this.loop = this.loop.bind(this);
    requestAnimationFrame(this.loop);
  }

  resize() {
    const rect = this.container.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.width = Math.max(1, rect.width);
    this.height = Math.max(1, rect.height);
    this.canvas.width = Math.round(this.width * dpr);
    this.canvas.height = Math.round(this.height * dpr);
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  seedAmbientMotes() {
    this.motes = [];
    for (let i = 0; i < 24; i++) {
      this.motes.push({
        x: Math.random() * this.width,
        y: Math.random() * this.height,
        r: 1 + Math.random() * 2,
        vy: -6 - Math.random() * 14,
        vx: (Math.random() - 0.5) * 8,
        alpha: 0.15 + Math.random() * 0.42,
        phase: Math.random() * Math.PI * 2,
      });
    }
  }

  triggerFlash(color = "#ffffff", alpha = 0.55) {
    this.flashColor = color;
    this.flashAlpha = Math.max(this.flashAlpha, alpha);
  }

  getCenterRelative(el) {
    if (!el) return { x: this.width / 2, y: this.height / 2 };
    const cRect = this.container.getBoundingClientRect();
    const eRect = el.getBoundingClientRect();
    return {
      x: eRect.left - cRect.left + eRect.width / 2,
      y: eRect.top - cRect.top + eRect.height / 2,
    };
  }

  // ==================== EFEITOS DE COMBATE ====================

  spawnAttack(fromEl, toEl, element = "Neutral", isFirstStrike = false) {
    const from = this.getCenterRelative(fromEl);
    const to = this.getCenterRelative(toEl);
    const palette = ELEMENT_PALETTES[element] || ELEMENT_PALETTES.Neutral;

    if (element === "Thunder") {
      this.effects.push({
        kind: "lightning",
        x1: from.x,
        y1: from.y,
        x2: to.x,
        y2: to.y,
        color: palette[1],
        glow: palette[3],
        width: isFirstStrike ? 5 : 3.5,
        life: 0,
        maxLife: 0.3,
      });
    } else {
      this.effects.push({
        kind: "beam",
        x1: from.x,
        y1: from.y,
        x2: to.x,
        y2: to.y,
        palette,
        width: isFirstStrike ? 11 : 7,
        life: 0,
        maxLife: 0.25,
      });
    }

    this.effects.push({
      kind: "slash",
      x: to.x,
      y: to.y,
      color: isFirstStrike ? "#fff4a8" : palette[0],
      glow: palette[1],
      angle: -0.75 + Math.random() * 1.5,
      radius: isFirstStrike ? 62 : 46,
      life: 0,
      maxLife: 0.3,
    });

    this.effects.push({
      kind: "ring",
      x: to.x,
      y: to.y,
      color: palette[1],
      maxR: isFirstStrike ? 72 : 50,
      life: 0,
      maxLife: 0.35,
    });

    if (isFirstStrike) this.triggerFlash(palette[1], 0.28);

    const count = isFirstStrike ? 26 : 16;
    for (let i = 0; i < count; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = 80 + Math.random() * (isFirstStrike ? 250 : 170);
      this.particles.push({
        x: to.x + (Math.random() - 0.5) * 14,
        y: to.y + (Math.random() - 0.5) * 14,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        size: 3 + Math.floor(Math.random() * 4),
        color: palette[Math.floor(Math.random() * palette.length)],
        gravity: 230,
        life: 0,
        maxLife: 0.38 + Math.random() * 0.3,
      });
    }
  }

  spawnElementalLink(pEl, eEl, advantageSide, winElement) {
    const p = this.getCenterRelative(pEl);
    const e = this.getCenterRelative(eEl);
    const pal = ELEMENT_PALETTES[winElement] || ELEMENT_PALETTES.Neutral;
    const winner = advantageSide === "player" ? p : e;
    const loser = advantageSide === "player" ? e : p;

    this.effects.push({
      kind: "ring",
      x: winner.x,
      y: winner.y,
      color: pal[1],
      maxR: 60,
      life: 0,
      maxLife: 0.42,
    });
    this.effects.push({
      kind: "beam",
      x1: winner.x,
      y1: winner.y,
      x2: loser.x,
      y2: loser.y,
      palette: pal,
      width: 4,
      life: 0,
      maxLife: 0.38,
    });
  }

  spawnCardShatter(slotEl, element = "Neutral") {
    const center = this.getCenterRelative(slotEl);
    const palette = ELEMENT_PALETTES[element] || ELEMENT_PALETTES.Neutral;

    this.effects.push({
      kind: "ring",
      x: center.x,
      y: center.y,
      color: "#ff5b52",
      maxR: 78,
      life: 0,
      maxLife: 0.42,
    });

    for (let i = 0; i < 30; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = 70 + Math.random() * 230;
      const colors = [...palette, "#e5b94c", "#3a2515", "#ff5b52"];
      this.particles.push({
        x: center.x + (Math.random() - 0.5) * 44,
        y: center.y + (Math.random() - 0.5) * 52,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 70,
        size: 4 + Math.floor(Math.random() * 5),
        color: colors[Math.floor(Math.random() * colors.length)],
        gravity: 430,
        life: 0,
        maxLife: 0.5 + Math.random() * 0.45,
      });
    }
  }

  spawnSummonBurst(slotEl, element = "Neutral") {
    const center = this.getCenterRelative(slotEl);
    const palette = ELEMENT_PALETTES[element] || ELEMENT_PALETTES.Neutral;
    this.effects.push({
      kind: "ring",
      x: center.x,
      y: center.y,
      color: palette[1],
      maxR: 54,
      life: 0,
      maxLife: 0.35,
    });
    for (let i = 0; i < 12; i++) {
      const ang = (Math.PI * 2 * i) / 12;
      this.particles.push({
        x: center.x + Math.cos(ang) * 14,
        y: center.y + Math.sin(ang) * 18,
        vx: Math.cos(ang) * 75,
        vy: Math.sin(ang) * 75 - 25,
        size: 3,
        color: palette[i % palette.length],
        gravity: 40,
        life: 0,
        maxLife: 0.4,
      });
    }
  }

  // ==================== EFEITOS ASSINATURA DE MAGIAS & ARMADILHAS ====================

  spawnRaigekiStorm(targetEls) {
    this.triggerFlash("#e0f2ff", 0.65);
    const list = targetEls.length ? targetEls : [null];
    list.forEach((el, idx) => {
      const pt = el ? this.getCenterRelative(el) : { x: this.width * (0.25 + idx * 0.25), y: this.height * 0.3 };
      // 2 raios espessos caindo direto do topo do céu!
      for (let b = 0; b < 2; b++) {
        this.effects.push({
          kind: "lightning",
          x1: pt.x + (Math.random() - 0.5) * 70,
          y1: 0,
          x2: pt.x,
          y2: pt.y,
          color: b === 0 ? "#ffffff" : "#ffe854",
          glow: "#60a5fa",
          width: b === 0 ? 6 : 3.5,
          life: 0,
          maxLife: 0.45,
        });
      }
      this.effects.push({
        kind: "ring",
        x: pt.x,
        y: pt.y,
        color: "#fff57a",
        maxR: 86,
        life: 0,
        maxLife: 0.48,
      });
      for (let i = 0; i < 24; i++) {
        const ang = Math.random() * Math.PI * 2;
        const spd = 90 + Math.random() * 240;
        this.particles.push({
          x: pt.x,
          y: pt.y,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd,
          size: 4,
          color: i % 2 === 0 ? "#ffffff" : "#ffe854",
          gravity: 160,
          life: 0,
          maxLife: 0.55,
        });
      }
    });
  }

  spawnDarkHole(isWater = false) {
    const cx = this.width / 2;
    const cy = this.height / 2;
    this.triggerFlash(isWater ? "#38bdf8" : "#7e22ce", 0.45);
    this.effects.push({
      kind: "vortex",
      x: cx,
      y: cy,
      color: isWater ? "#38bdf8" : "#a855f7",
      core: isWater ? "#0c4a6e" : "#09040f",
      maxR: Math.min(this.width, this.height) * 0.45,
      life: 0,
      maxLife: 0.72,
    });
    for (let i = 0; i < 36; i++) {
      const ang = (Math.PI * 2 * i) / 36;
      const dist = 130 + Math.random() * 80;
      this.particles.push({
        x: cx + Math.cos(ang) * dist,
        y: cy + Math.sin(ang) * dist,
        vx: -Math.cos(ang) * 210,
        vy: -Math.sin(ang) * 210,
        size: 4,
        color: isWater ? (i % 2 ? "#7dd3fc" : "#0284c7") : (i % 2 ? "#c084fc" : "#581c87"),
        gravity: 0,
        life: 0,
        maxLife: 0.55,
      });
    }
  }

  spawnRebornPillar(gyEl, targetEl) {
    const from = this.getCenterRelative(gyEl);
    const to = this.getCenterRelative(targetEl);
    this.triggerFlash("#fff3b0", 0.42);
    this.effects.push({
      kind: "beam",
      x1: from.x,
      y1: from.y,
      x2: to.x,
      y2: to.y,
      palette: ELEMENT_PALETTES.Neutral,
      width: 9,
      life: 0,
      maxLife: 0.42,
    });
    this.effects.push({
      kind: "pillar",
      x: to.x,
      color: "#ffe285",
      width: 78,
      life: 0,
      maxLife: 0.75,
    });
    for (let i = 0; i < 28; i++) {
      this.particles.push({
        x: to.x + (Math.random() - 0.5) * 64,
        y: to.y + 30 + Math.random() * 20,
        vx: (Math.random() - 0.5) * 40,
        vy: -90 - Math.random() * 170,
        size: 3 + Math.floor(Math.random() * 4),
        color: i % 2 === 0 ? "#ffffff" : "#ffe285",
        gravity: -40,
        life: 0,
        maxLife: 0.75,
      });
    }
  }

  spawnEquipForge(targetEl) {
    const pt = this.getCenterRelative(targetEl);
    this.effects.push({
      kind: "rune",
      x: pt.x,
      y: pt.y,
      color: "#ffe285",
      radius: 56,
      life: 0,
      maxLife: 0.55,
    });
    this.effects.push({
      kind: "ring",
      x: pt.x,
      y: pt.y,
      color: "#5ef5be",
      maxR: 68,
      life: 0,
      maxLife: 0.42,
    });
    for (let i = 0; i < 22; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = 70 + Math.random() * 170;
      this.particles.push({
        x: pt.x,
        y: pt.y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 40,
        size: 3 + Math.floor(Math.random() * 3),
        color: i % 2 ? "#ffe285" : "#5ef5be",
        gravity: 220,
        life: 0,
        maxLife: 0.5,
      });
    }
  }

  spawnFireball(targetEl) {
    const cx = this.width / 2;
    const cy = this.height / 2;
    const to = this.getCenterRelative(targetEl);
    this.triggerFlash("#ff6624", 0.3);
    this.effects.push({
      kind: "beam",
      x1: cx,
      y1: cy,
      x2: to.x,
      y2: to.y,
      palette: ELEMENT_PALETTES.Fire,
      width: 14,
      life: 0,
      maxLife: 0.34,
    });
    this.effects.push({
      kind: "ring",
      x: to.x,
      y: to.y,
      color: "#ff551a",
      maxR: 78,
      life: 0,
      maxLife: 0.44,
    });
    for (let i = 0; i < 28; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = 80 + Math.random() * 210;
      this.particles.push({
        x: to.x,
        y: to.y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 35,
        size: 4 + Math.floor(Math.random() * 4),
        color: ELEMENT_PALETTES.Fire[i % 4],
        gravity: 160,
        life: 0,
        maxLife: 0.55,
      });
    }
  }

  spawnHealBeams(targetEls) {
    this.triggerFlash("#4ade80", 0.22);
    for (const el of targetEls) {
      const pt = this.getCenterRelative(el);
      this.effects.push({
        kind: "pillar",
        x: pt.x,
        color: "#4ade80",
        width: 58,
        life: 0,
        maxLife: 0.62,
      });
      for (let i = 0; i < 16; i++) {
        this.particles.push({
          x: pt.x + (Math.random() - 0.5) * 50,
          y: pt.y + 24,
          vx: (Math.random() - 0.5) * 30,
          vy: -70 - Math.random() * 120,
          size: 4,
          color: i % 2 ? "#bbf7d0" : "#4ade80",
          gravity: -25,
          life: 0,
          maxLife: 0.65,
        });
      }
    }
  }

  spawnLightSwords(targetEls) {
    this.triggerFlash("#fef08a", 0.35);
    for (const el of targetEls) {
      const pt = this.getCenterRelative(el);
      this.effects.push({
        kind: "pillar",
        x: pt.x,
        color: "#fde047",
        width: 24,
        life: 0,
        maxLife: 0.65,
      });
      this.effects.push({
        kind: "rune",
        x: pt.x,
        y: pt.y,
        color: "#fde047",
        radius: 48,
        life: 0,
        maxLife: 0.55,
      });
    }
  }

  spawnMagicCircle(targetEl, isTrap = false) {
    const center = this.getCenterRelative(targetEl);
    const color = isTrap ? "#ff5cc8" : "#42f5b9";
    this.effects.push({
      kind: "rune",
      x: center.x,
      y: center.y,
      color,
      radius: 52,
      life: 0,
      maxLife: 0.55,
    });
    for (let i = 0; i < 18; i++) {
      const ang = Math.random() * Math.PI * 2;
      this.particles.push({
        x: center.x + Math.cos(ang) * 26,
        y: center.y + Math.sin(ang) * 26,
        vx: (Math.random() - 0.5) * 55,
        vy: -45 - Math.random() * 90,
        size: 3,
        color,
        gravity: -20,
        life: 0,
        maxLife: 0.55,
      });
    }
  }

  spawnVictoryBurst() {
    this.spawnConfettiBurst(this.width / 2, this.height * 0.45, 50, ["#ffffff", "#ffe285", "#f5be3d", "#ff9e2c", "#5ef2b9"]);
  }

  spawnConfettiBurst(x, y, count = 65, colors = null) {
    const pal = colors || ["#ffffff", "#ffe285", "#ff6b6b", "#5ef5be", "#60a5fa", "#d66bff", "#f59e0b"];
    this.effects.push({
      kind: "ring",
      x,
      y,
      color: pal[1] || "#ffe285",
      maxR: 130,
      life: 0,
      maxLife: 0.55,
    });
    for (let i = 0; i < count; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = 110 + Math.random() * 340;
      this.particles.push({
        x,
        y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 110,
        size: 4 + Math.floor(Math.random() * 6),
        color: pal[i % pal.length],
        gravity: 340,
        life: 0,
        maxLife: 0.85 + Math.random() * 0.75,
      });
    }
  }

  // ==================== RENDER LOOP ====================

  drawLightning(ctx, x1, y1, x2, y2, color, glow, width, alpha) {
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.strokeStyle = color;
    ctx.shadowColor = glow;
    ctx.shadowBlur = 16;
    ctx.lineWidth = width || 3.5;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    const segments = 8;
    for (let i = 1; i < segments; i++) {
      const t = i / segments;
      const bx = x1 + (x2 - x1) * t + (Math.random() - 0.5) * 32;
      const by = y1 + (y2 - y1) * t + (Math.random() - 0.5) * 18;
      ctx.lineTo(bx, by);
    }
    ctx.lineTo(x2, y2);
    ctx.stroke();
    ctx.restore();
  }

  loop(ts) {
    const dt = Math.min(0.05, (ts - this.lastTs) / 1000);
    this.lastTs = ts;

    const ctx = this.ctx;
    ctx.clearRect(0, 0, this.width, this.height);

    // 1. Ambient dust
    for (const m of this.motes) {
      m.y += m.vy * dt;
      m.x += (m.vx + Math.sin(ts * 0.001 + m.phase) * 6) * dt;
      if (m.y < -6) { m.y = this.height + 6; m.x = Math.random() * this.width; }
      if (m.x < -6) m.x = this.width + 6;
      if (m.x > this.width + 6) m.x = -6;
      ctx.fillStyle = `rgba(255, 224, 130, ${m.alpha})`;
      ctx.fillRect(Math.round(m.x), Math.round(m.y), m.r, m.r);
    }

    // 2. Effects
    for (let i = this.effects.length - 1; i >= 0; i--) {
      const e = this.effects[i];
      e.life += dt;
      const p = e.life / e.maxLife;
      if (p >= 1) { this.effects.splice(i, 1); continue; }
      const inv = 1 - p;

      if (e.kind === "lightning") {
        this.drawLightning(ctx, e.x1, e.y1, e.x2, e.y2, e.color, e.glow, e.width, inv);
      } else if (e.kind === "beam") {
        ctx.save();
        ctx.globalAlpha = inv;
        ctx.lineCap = "round";
        ctx.strokeStyle = e.palette[1];
        ctx.shadowColor = e.palette[2];
        ctx.shadowBlur = 16;
        ctx.lineWidth = e.width * inv + 2;
        ctx.beginPath();
        ctx.moveTo(e.x1, e.y1);
        ctx.lineTo(e.x2, e.y2);
        ctx.stroke();
        ctx.strokeStyle = e.palette[0];
        ctx.lineWidth = Math.max(1.5, e.width * 0.42 * inv);
        ctx.stroke();
        ctx.restore();
      } else if (e.kind === "slash") {
        ctx.save();
        ctx.translate(e.x, e.y);
        ctx.rotate(e.angle);
        ctx.globalAlpha = inv;
        ctx.strokeStyle = e.color;
        ctx.shadowColor = e.glow;
        ctx.shadowBlur = 14;
        ctx.lineWidth = 4.5 * inv + 1;
        ctx.beginPath();
        ctx.moveTo(-e.radius * p, -e.radius * 0.4);
        ctx.quadraticCurveTo(0, 0, e.radius, e.radius * 0.4);
        ctx.stroke();
        ctx.restore();
      } else if (e.kind === "ring") {
        ctx.save();
        ctx.globalAlpha = inv * 0.88;
        ctx.strokeStyle = e.color;
        ctx.lineWidth = 3.5 * inv + 1;
        ctx.beginPath();
        ctx.arc(e.x, e.y, 10 + e.maxR * p, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      } else if (e.kind === "rune") {
        ctx.save();
        ctx.translate(e.x, e.y);
        ctx.rotate(p * Math.PI * 1.4);
        ctx.globalAlpha = inv;
        ctx.strokeStyle = e.color;
        ctx.shadowColor = e.color;
        ctx.shadowBlur = 12;
        ctx.lineWidth = 2.5;
        const r = e.radius * (0.65 + 0.45 * p);
        ctx.beginPath();
        ctx.arc(0, 0, r, 0, Math.PI * 2);
        ctx.stroke();
        ctx.strokeRect(-r * 0.65, -r * 0.65, r * 1.3, r * 1.3);
        ctx.restore();
      } else if (e.kind === "pillar") {
        ctx.save();
        ctx.globalAlpha = inv * 0.65;
        const w = e.width * (0.4 + 0.6 * Math.sin(p * Math.PI));
        const grad = ctx.createLinearGradient(e.x - w / 2, 0, e.x + w / 2, 0);
        grad.addColorStop(0, "transparent");
        grad.addColorStop(0.5, e.color);
        grad.addColorStop(1, "transparent");
        ctx.fillStyle = grad;
        ctx.fillRect(e.x - w / 2, 0, w, this.height);
        ctx.restore();
      } else if (e.kind === "vortex") {
        ctx.save();
        ctx.translate(e.x, e.y);
        ctx.rotate(p * Math.PI * 3);
        ctx.globalAlpha = inv * 0.9;
        const r = e.maxR * Math.sin(p * Math.PI);
        const grad = ctx.createRadialGradient(0, 0, 4, 0, 0, Math.max(8, r));
        grad.addColorStop(0, e.core);
        grad.addColorStop(0.6, e.color);
        grad.addColorStop(1, "transparent");
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(0, 0, Math.max(8, r), 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    }

    // 3. Pixel Particles
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const pt = this.particles[i];
      pt.life += dt;
      if (pt.life >= pt.maxLife) { this.particles.splice(i, 1); continue; }
      pt.vy += pt.gravity * dt;
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      ctx.fillStyle = pt.color;
      ctx.globalAlpha = 1 - pt.life / pt.maxLife;
      ctx.fillRect(Math.round(pt.x), Math.round(pt.y), pt.size, pt.size);
    }
    ctx.globalAlpha = 1;

    // 4. Screen Flash overlay
    if (this.flashAlpha > 0.01) {
      ctx.fillStyle = this.flashColor;
      ctx.globalAlpha = this.flashAlpha;
      ctx.fillRect(0, 0, this.width, this.height);
      ctx.globalAlpha = 1;
      this.flashAlpha *= Math.pow(0.04, dt);
    }

    requestAnimationFrame(this.loop);
  }
}
