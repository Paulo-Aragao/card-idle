/**
 * Foil: efeito cosmético em pixel art aplicado por cima da carta 28×32 (Holo arco-íris, em uso no jogo; laboratório em dev-tools/foil-lab.html).
 * Tudo roda no texel da carta (nada de subpixel, blur ou glow), então segue o Perfect Pixel e o filtro LCD.
 * O tipo tem `pixel(c)` (mexe na cor de cada texel) e/ou `overlay(put, t, k)` (brilhos pontuais) + `spark` (centelhas da moldura).
 * `t` = segundos já multiplicados pela velocidade; `k` = intensidade (1 = padrão).
 */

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
const N4 = [[1, 0], [-1, 0], [0, 1], [0, -1]];
const N4B = [[2, 0], [-2, 0], [0, 2], [0, -2]];

/** O único foil do jogo: Holo arco-íris (decisão do criador). */
const HOLO_TYPES = [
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
];

export const FOIL_TYPES = HOLO_TYPES;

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
    const sparks = !!this.type && o.frameSparks !== false;
    const sig = `${t}|${o.intensity}|${o.scope}|${this.type?.id}|${sparks}`;
    if (sig === this.last) return;
    this.last = sig;
    renderFoil(this.base, this.type, t, o, this.img);
    this.ctx.putImageData(this.img, 0, 0);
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
