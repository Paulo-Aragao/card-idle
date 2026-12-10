/**
 * Foil: efeito cosmético em pixel art aplicado por cima da carta 28×32 (laboratório; ainda não está no jogo).
 * Tudo roda no texel da carta (nada de subpixel, blur ou glow), então segue o Perfect Pixel e o filtro LCD.
 * Cada tipo tem `pixel(c)` (mexe na cor de cada texel) e/ou `overlay(put, t, k)` (desenha brilhos pontuais).
 * `t` = segundos já multiplicados pela velocidade; `k` = intensidade (1 = padrão).
 */

import { GL_FOIL_TYPES, renderGL, glAvailable } from "./foilGL.js";

export const W = 28;
export const H = 32;
const OUTLINE = [20, 12, 6];

function hash(x, y, s = 0) {
  let h = (Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(s, 2147483647)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
}

function hsl(h, s, l) {
  h = (((h % 360) + 360) % 360) / 30;
  const a = s * Math.min(l, 1 - l);
  const f = (n) => {
    const k = (n + h) % 12;
    return (l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1))) * 255;
  };
  return [f(0), f(8), f(4)];
}

const mix = (c, rgb, a) => {
  c.r += (rgb[0] - c.r) * a;
  c.g += (rgb[1] - c.g) * a;
  c.b += (rgb[2] - c.b) * a;
};
const addC = (c, r, g, b, a) => {
  c.r += r * a;
  c.g += g * a;
  c.b += b * a;
};
const N4 = [[1, 0], [-1, 0], [0, 1], [0, -1]];
const N4B = [[2, 0], [-2, 0], [0, 2], [0, -2]];

// pontos fixos de brilho dentro da janela da arte (x/y 3..24)
const SITES = Array.from({ length: 14 }, (_, i) => ({
  x: 3 + Math.floor(hash(i, 11, 1) * 22),
  y: 3 + Math.floor(hash(i, 17, 2) * 22),
  o: hash(i, 23, 3),
}));

function glints(put, t, k, tint, core) {
  for (const s of SITES) {
    const ph = (t * 0.45 + s.o) % 1;
    if (ph > 0.3) continue;
    const amp = Math.sin((ph / 0.3) * Math.PI) * k;
    if (amp < 0.25) continue;
    put(s.x, s.y, core, Math.min(1, amp));
    if (amp > 0.45) for (const [dx, dy] of N4) put(s.x + dx, s.y + dy, tint, 0.8 * Math.min(1, amp));
    if (amp > 0.85) for (const [dx, dy] of N4B) put(s.x + dx, s.y + dy, tint, 0.55);
  }
}

const GALAXY = [[16, 6, 58], [59, 15, 122], [138, 43, 226], [31, 163, 255], [255, 90, 208]];

const CPU_TYPES = [
  {
    id: "prata",
    spark: { core: [255, 255, 255], arms: [220, 232, 255] },
    nome: "Prata · brilho simples",
    desc: "Uma faixa branca diagonal varre a arte de tempos em tempos. O mais barato de desenhar e o mais legível em tamanho pequeno.",
    pixel(c) {
      const cyc = (c.t * 0.4) % 1;
      if (cyc > 0.55) return;
      const pos = -8 + (cyc / 0.55) * (W + H + 16);
      const d = Math.abs(c.x + c.y * 0.9 - pos);
      const a = d < 1.3 ? 1 : d < 2.8 ? 0.55 : d < 4.2 ? 0.22 : 0;
      if (a) addC(c, 255, 255, 255, a * 0.62 * c.k);
    },
  },
  {
    id: "ouro",
    spark: { core: [255, 250, 215], arms: [255, 226, 140] },
    nome: "Dourado · cintilante",
    desc: "A arte esquenta para o dourado e pequenas cruzes de brilho acendem e apagam em pontos fixos, também na moldura.",
    pixel(c) {
      c.r *= 1 + 0.12 * c.k;
      c.g *= 1 + 0.03 * c.k;
      c.b *= 1 - 0.2 * c.k;
      const cyc = (c.t * 0.3 + 0.4) % 1;
      if (cyc < 0.4) {
        const d = Math.abs(c.x + c.y * 0.9 - (-8 + (cyc / 0.4) * (W + H + 16)));
        if (d < 2.2) addC(c, 255, 214, 120, (d < 1.1 ? 0.4 : 0.18) * c.k);
      }
    },
    overlay: (put, t, k) => glints(put, t, k, [255, 226, 140], [255, 250, 215]),
  },
  {
    id: "cromo",
    spark: { core: [255, 255, 255], arms: [196, 218, 240] },
    nome: "Cromado",
    desc: "A arte vira metal polido (rampa de cinzas azulados em degraus) com um reflexo forte que corre por cima.",
    pixel(c) {
      const v = (Math.floor(c.l * 7.99) / 7) * 255;
      const chrome = [v * 0.9 + 12, v * 0.96 + 16, v * 1.05 + 30];
      mix(c, chrome, Math.min(1, 0.9 * c.k));
      const cyc = (c.t * 0.35) % 1;
      if (cyc < 0.5) {
        const d = Math.abs(c.x + c.y * 0.7 - (-8 + (cyc / 0.5) * (W + H + 16)));
        if (d < 3) addC(c, 255, 255, 255, (d < 1.2 ? 0.85 : 0.35) * c.k);
      }
    },
  },
  {
    id: "glitter",
    spark: { core: [255, 255, 255], arms: [255, 214, 90] },
    nome: "Glitter (estilo Ultra Rare)",
    desc: "Pontinhos dourados e brancos piscam espalhados pela arte, como o glitter das Ultra Raras.",
    pixel(c) {
      const h = hash(c.x, c.y, 3);
      if (h < 0.5) return;
      const ph = (h * 7.3 + c.t * 0.9) % 1;
      if (ph < 0.05 + 0.05 * c.k) mix(c, hash(c.x, c.y, 9) > 0.5 ? [255, 255, 255] : [255, 214, 90], 0.95);
    },
  },
  {
    id: "holo",
    spark: { core: [255, 255, 255], rainbow: true },
    nome: "Holo arco-íris",
    desc: "Faixas de cor em degraus correm na diagonal sobre a arte. Aparece mais nas áreas escuras.",
    pixel(c) {
      const hue = Math.floor(((c.x * 7 + c.y * 7 + c.t * 70) % 360) / 30) * 30;
      const a = (0.2 + 0.36 * (1 - c.l)) * c.k;
      mix(c, hsl(hue, 0.95, 0.58), Math.min(0.7, a));
    },
  },
  {
    id: "secret",
    spark: { core: [255, 255, 255], rainbow: true },
    nome: "Secret Rare (hachura prismática)",
    desc: "Linhas diagonais finas com cor que muda a cada linha e uma segunda hachura cruzada, no estilo das Secret Rares.",
    pixel(c) {
      const s = c.x + c.y;
      const line = Math.floor((s + c.t * 5) / 2) % 2;
      const cross = (c.x - c.y + 64) % 7 === 0 ? 0.16 : 0;
      const a = ((line === 0 ? 0.42 : 0.07) + cross) * (0.55 + 0.7 * (1 - c.l)) * c.k;
      mix(c, hsl(s * 13 + c.t * 55, 0.9, 0.62), Math.min(0.85, a));
      if (line === 0 && Math.floor(s / 2) % 5 === 0) addC(c, 255, 255, 255, 0.22 * c.k);
    },
  },
  {
    id: "galaxy",
    spark: { core: [236, 244, 255], arms: [176, 150, 255] },
    nome: "Galáxia",
    desc: "As áreas escuras viram nebulosa roxa e azul em movimento, com estrelas piscando. As claras só ganham um tom frio.",
    pixel(c) {
      const dark = 1 - c.l;
      const n =
        (Math.sin(c.x * 0.32 + c.t * 0.5) + Math.sin(c.y * 0.27 - c.t * 0.35) + Math.sin((c.x + c.y) * 0.19 + c.t * 0.45) + Math.sin(Math.hypot(c.x - 14, c.y - 14) * 0.4 - c.t * 0.6) + 4) / 8;
      mix(c, GALAXY[Math.min(4, Math.floor(n * 5))], Math.min(0.9, (0.15 + 0.75 * dark * dark) * c.k));
      const h = hash(c.x, c.y, 5);
      if (h > 0.94 && c.l < 0.62) {
        const ph = (h * 40 + c.t * 1.4) % 1;
        const tw = ph < 0.5 ? ph * 2 : (1 - ph) * 2;
        if (tw > 0.5) mix(c, h > 0.97 ? [150, 235, 255] : [255, 255, 255], Math.min(1, tw * 0.95 * c.k));
      }
    },
  },
  {
    id: "prisma",
    spark: { core: [255, 255, 255], arms: [160, 238, 255] },
    nome: "Prisma · dither",
    desc: "Uma onda diagonal de pontilhado (xadrez) branco e ciano desliza pela arte. Sem arco-íris.",
    pixel(c) {
      if (Math.sin((c.x - c.y) * 0.45 + c.t * 1.8) < 0.1) return;
      if ((c.x + c.y + Math.floor(c.t * 5)) % 2 === 0) mix(c, ((c.x >> 1) + (c.y >> 1)) % 2 === 0 ? [255, 255, 255] : [140, 235, 255], Math.min(1, 0.7 * c.k));
      else mix(c, [140, 235, 255], 0.12 * c.k);
    },
  },
  {
    id: "eclipse",
    spark: { core: [255, 255, 255], arms: [226, 204, 255] },
    nome: "Eclipse · inversão",
    desc: "Uma faixa larga inverte as cores da arte (negativo) com borda lilás clara enquanto atravessa a carta.",
    pixel(c) {
      const pos = -10 + ((c.t * 0.3) % 1) * (W + H + 20);
      const d = Math.abs(c.x + c.y * 0.9 - pos);
      if (d > 5) return;
      if (d > 3.8) return mix(c, [238, 218, 255], 0.9 * Math.min(1, c.k));
      const a = Math.min(1, c.k);
      c.r += (255 - 2 * c.r) * a;
      c.g += (255 - 2 * c.g) * a;
      c.b += (255 - 2 * c.b) * a;
    },
  },
];

/** CPU (pinta por cima) + shaders WebGL (leem os texels). Sem WebGL, só os de CPU. */
export const FOIL_TYPES = [...CPU_TYPES, ...(glAvailable() ? GL_FOIL_TYPES : [])];

export const FOIL_BY_ID = Object.fromEntries(FOIL_TYPES.map((f) => [f.id, f]));

/** Prepara a carta: cores originais, luminância e máscaras (só a arte / carta toda sem contorno e estrelas). */
export function makeBase(imgData, stars = 0) {
  const data = new Uint8ClampedArray(imgData.data);
  const lum = new Float32Array(W * H);
  const maskArt = new Uint8Array(W * H);
  const maskAll = new Uint8Array(W * H);
  for (let i = 0; i < W * H; i++) {
    const o = i * 4;
    lum[i] = (0.299 * data[o] + 0.587 * data[o + 1] + 0.114 * data[o + 2]) / 255;
    const x = i % W;
    const y = (i / W) | 0;
    if (x >= 3 && x <= 24 && y >= 3 && y <= 24) maskArt[i] = 1;
    const outline = data[o] === OUTLINE[0] && data[o + 1] === OUTLINE[1] && data[o + 2] === OUTLINE[2];
    const starZone = stars > 0 && y >= 25 && y <= 29;
    if (!outline && !starZone && data[o + 3] > 0) maskAll[i] = 1;
  }
  // pontos de centelha na moldura (anel de 1 texel + janela da arte + faixa de texto), fixos por carta
  // sorteio determinístico entre TODOS os texels da moldura, com distância mínima para espalhar pela carta toda
  const cand = [];
  for (let i = 0; i < W * H; i++) if (maskAll[i] && !maskArt[i]) cand.push({ x: i % W, y: (i / W) | 0, r: hash(i % W, (i / W) | 0, 31) });
  cand.sort((p, q) => p.r - q.r);
  const frameSites = [];
  for (const c of cand) {
    if (frameSites.length >= 20) break;
    if (frameSites.every((f) => Math.abs(f.x - c.x) + Math.abs(f.y - c.y) >= 6)) frameSites.push({ x: c.x, y: c.y, o: hash(c.x, c.y, 41) });
  }
  return { data, lum, maskArt, maskAll, stars, frameSites };
}

/** Desenha a carta com foil em `out` (ImageData 28×32). `type` null = sem foil. */
export function renderFoil(base, type, t, opts, out) {
  const d = out.data;
  d.set(base.data);
  if (!type) return;
  const mask = opts.scope === "all" ? base.maskAll : base.maskArt;
  const c = { x: 0, y: 0, t, k: opts.intensity ?? 1, r: 0, g: 0, b: 0, l: 0 };
  if (type.pixel) {
    for (let i = 0; i < W * H; i++) {
      if (!mask[i]) continue;
      const o = i * 4;
      c.x = i % W;
      c.y = (i / W) | 0;
      c.r = d[o];
      c.g = d[o + 1];
      c.b = d[o + 2];
      c.l = base.lum[i];
      type.pixel(c);
      d[o] = c.r;
      d[o + 1] = c.g;
      d[o + 2] = c.b;
    }
  }
  if (type.overlay) {
    const put = (x, y, rgb, a) => {
      if (x < 0 || y < 0 || x >= W || y >= H) return;
      const i = y * W + x;
      if (!mask[i]) return;
      const o = i * 4;
      d[o] += (rgb[0] - d[o]) * a;
      d[o + 1] += (rgb[1] - d[o + 1]) * a;
      d[o + 2] += (rgb[2] - d[o + 2]) * a;
    };
    type.overlay(put, t, c.k);
  }
}

/** Centelhas (cruzes de brilho como as do Dourado) sobre a MOLDURA; os braços podem entrar na arte. */
export function frameSparks(ctx, base, t, k = 1, type = null) {
  const sp = type?.spark || { core: [255, 255, 255], arms: [240, 240, 255] };
  const put = (x, y, rgb, a) => {
    if (x < 0 || y < 0 || x >= W || y >= H || !base.maskAll[y * W + x]) return;
    ctx.fillStyle = `rgba(${Math.round(rgb[0])},${Math.round(rgb[1])},${Math.round(rgb[2])},${Math.min(1, a)})`;
    ctx.fillRect(x, y, 1, 1);
  };
  for (const s of base.frameSites) {
    const ph = (t * 0.5 + s.o) % 1;
    if (ph > 0.32) continue;
    const amp = Math.sin((ph / 0.32) * Math.PI) * k;
    if (amp < 0.2) continue;
    // holo/secret/etc.: braços em tom pastel quase branco que percorre o arco-íris; os demais têm cor própria
    const arms = sp.rainbow ? hsl(s.o * 360 + t * 120, 0.9, 0.86) : sp.arms;
    put(s.x, s.y, sp.core, 1);
    if (amp > 0.4) for (const [dx, dy] of N4) put(s.x + dx, s.y + dy, arms, 0.9);
    if (amp > 0.8) for (const [dx, dy] of N4B) put(s.x + dx, s.y + dy, arms, 0.65);
  }
}

/** Uma carta animada num <canvas> 28×32 (o tamanho na tela é CSS, sempre múltiplo inteiro). */
export class FoilView {
  constructor(canvas, loop) {
    this.canvas = canvas;
    this.loop = loop;
    canvas.width = W;
    canvas.height = H;
    this.ctx = canvas.getContext("2d");
    this.img = this.ctx.createImageData(W, H);
    this.base = null;
    this.type = null;
    this.opts = { intensity: 1, speed: 1, scope: "art", animate: true };
    this.last = -1;
    loop.views.add(this);
  }
  set(base, type, opts) {
    this.base = base;
    this.type = type;
    if (opts) this.opts = opts;
    this.last = -1;
  }
  draw(now) {
    if (!this.base) return;
    const o = this.opts;
    const t = o.animate ? Math.floor(((now / 1000) * o.speed) * 20) / 20 : 0.9;
    const tilt = o.tilt || (o.animate ? [Math.sin(t * 0.8) * 0.7, Math.cos(t * 0.55) * 0.5] : [0.35, -0.25]);
    const sparks = !!this.type && o.frameSparks !== false;
    const sig = `${t}|${o.intensity}|${o.scope}|${o.levels || 0}|${this.type?.id}|${sparks}|${tilt[0].toFixed(2)},${tilt[1].toFixed(2)}`;
    if (sig === this.last) return;
    this.last = sig;
    if (!(this.type?.frag && renderGL(this.base, this.type, t, o, tilt, this.ctx))) {
      renderFoil(this.base, this.type?.frag ? null : this.type, t, o, this.img);
      this.ctx.putImageData(this.img, 0, 0);
    }
    if (sparks) frameSparks(this.ctx, this.base, t, o.intensity ?? 1, this.type);
  }
  dispose() {
    this.loop.views.delete(this);
  }
}

export class FoilLoop {
  constructor() {
    this.views = new Set();
    const tick = (now) => {
      for (const v of this.views) if (v.canvas.isConnected && v.canvas.getClientRects().length) v.draw(now);
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  }
}
