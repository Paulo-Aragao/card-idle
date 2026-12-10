/**
 * Monta as cartas em pixel art: a ilustração 22×22 (recortada por tools/build_art.py em art/atlas.png)
 * recebe uma moldura desenhada aqui, texel a texel, conforme o tipo NO JOGO:
 *   normal (amarela) · effect (laranja: qualquer monstro com keyword em effectsData.js)
 *   spell (verde-água) · trap (magenta)
 * Fusão/Ritual do TCG não têm moldura própria por enquanto (viram Normal ou Efeito) para não
 * sugerir uma mecânica que o jogo ainda não tem.
 * Faixa inferior: Estrelas 1..5 (só monstros fundidos; carta padrão não tem); a 1ª fica no meio e as próximas abrem para os lados.
 * O resultado continua sendo um PNG 28×32, então todo o pipeline Perfect Pixel segue igual.
 */

import { FOIL } from "./rulesData.js";
import { FOIL_BY_ID, makeBase, renderFoil, frameSparks } from "./foil.js";

const W = 28;
const H = 32;
const ART = 22;
const ATLAS_COLS = 30;
const ART_X = 3;
const ART_Y = 3;

export const FRAME_PALETTE = {
  normal: { base: "#d9a948", light: "#f6d988", dark: "#9a6a24", label: "Monstro Normal" },
  effect: { base: "#d0662a", light: "#f6a05a", dark: "#86340f", label: "Monstro de Efeito" },
  spell: { base: "#1a9a82", light: "#5ad8b8", dark: "#0a5e4c", label: "Magia" },
  trap: { base: "#b23c88", light: "#ea7ac2", dark: "#6e1c56", label: "Armadilha" },
};

// cantos de foil por raridade (SEC: um tom do prisma em cada canto)
const RARITY_CORNERS = {
  super: ["#ffd25a", "#ffd25a", "#ffd25a", "#ffd25a"],
  legend: ["#e0a8ff", "#8cd0ff", "#8cd0ff", "#e0a8ff"],
  secret: ["#ff6a8a", "#ffd25a", "#6ae0ff", "#c890ff"],
};

const OUTLINE = "#140c06";
const INNER = "#28201c";

/** Tipo de moldura que a carta usa no jogo. */
export function frameTypeOf(card) {
  if (!card.isMonster) return card.category === "Trap" ? "trap" : "spell";
  return card.effects?.length ? "effect" : "normal";
}

function hexToRgb(hex) {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function shadeHex(hex, f) {
  return "#" + hexToRgb(hex).map((v) => Math.max(0, Math.min(255, Math.round(v * f))).toString(16).padStart(2, "0")).join("");
}

function drawFrame(ctx, type) {
  const p = FRAME_PALETTE[type] || FRAME_PALETTE.normal;
  const px = (x, y, c) => {
    ctx.fillStyle = c;
    ctx.fillRect(x, y, 1, 1);
  };
  const rect = (x, y, w, h, c) => {
    ctx.fillStyle = c;
    ctx.fillRect(x, y, w, h);
  };
  // contorno + moldura de 2 texels: luz em cima/esquerda, sombra embaixo/direita
  rect(0, 0, W, H, OUTLINE);
  rect(1, 1, W - 2, H - 2, p.base);
  rect(1, 1, W - 2, 1, p.light);
  rect(1, 1, 1, H - 2, p.light);
  rect(1, H - 2, W - 2, 1, p.dark);
  rect(W - 2, 1, 1, H - 2, p.dark);
  px(1, H - 2, p.base);
  px(W - 2, 1, p.base);
  // janela da arte "afundada": borda interna escura em cima/esquerda, clara embaixo/direita
  const x0 = ART_X - 1;
  const y0 = ART_Y - 1;
  const x1 = ART_X + ART;
  const y1 = ART_Y + ART;
  rect(x0, y0, ART + 2, 1, p.dark);
  rect(x0, y0, 1, ART + 2, p.dark);
  rect(x0, y1, ART + 2, 1, p.light);
  rect(x1, y0, 1, ART + 2, p.light);
  px(x0, y1, p.base);
  px(x1, y0, p.base);
  rect(ART_X, ART_Y, ART, ART, INNER);
  // faixa de texto: trama 2 tons (lembra a caixa de descrição do GBA)
  const sy = y1 + 1;
  const strip = shadeHex(p.base, 0.88);
  rect(2, sy, W - 4, H - 2 - sy, strip);
  for (let y = sy; y < H - 2; y++) {
    for (let x = 2; x < W - 2; x++) if ((x + y) % 3 === 0) px(x, y, shadeHex(p.base, 0.76));
  }
}

const STAR_COLORS = ["#fff3a8", "#ffd23a", "#b8780c"]; // brilho · corpo · sombra

/** Estrela 3×3 em losango (centro mais claro) na faixa inferior; `n` estrelas centradas, abrindo para os lados. */
function drawStars(ctx, n) {
  const step = 4;
  const x0 = Math.floor((W - (n * step - 1)) / 2);
  const y = 26;
  // placa escura atrás das estrelas: a faixa de texto é xadrez e engolia o amarelo (ruim de ler nas molduras amarela e laranja)
  ctx.fillStyle = OUTLINE;
  ctx.fillRect(x0 - 1, y, n * step + 1, 4);
  ctx.fillStyle = INNER;
  ctx.fillRect(x0, y + 3, n * step - 1, 1);
  for (let i = 0; i < n; i++) {
    const x = x0 + i * step;
    const px = (dx, dy, c) => {
      ctx.fillStyle = c;
      ctx.fillRect(x + dx, y + dy, 1, 1);
    };
    px(1, 0, STAR_COLORS[1]);
    px(0, 1, STAR_COLORS[1]);
    px(1, 1, STAR_COLORS[0]);
    px(2, 1, STAR_COLORS[1]);
    px(1, 2, STAR_COLORS[2]);
  }
}

function loadImage(src) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error(`Falha ao carregar ${src}`));
    img.src = src;
  });
}

/**
 * Gera `card.image` (carta montada 28×32) e `card.artImage` (só a ilustração 22×22) para todas as cartas.
 * Se o atlas não carregar, mantém os PNGs originais com moldura do GBA.
 */
let R = null; // estado do renderizador (atlas, canvas, molduras) para gerar a carta em qualquer Estrela

export const STAR_MAX = 5;

/** Carta montada 28×32 com `star` estrelas (0..5); gerada sob demanda e guardada em cache na própria carta. */
/** Foil ESTÁTICO (listas, deck, arena): o tipo escolhido num quadro fixo + centelhas na moldura. O Inspetor anima por cima (js/foil.js). */
function applyFoil(ctx, stars) {
  const type = FOIL_BY_ID[FOIL.type];
  if (!type) return;
  const base = makeBase(ctx.getImageData(0, 0, W, H), stars);
  const out = ctx.createImageData(W, H);
  renderFoil(base, type, 0.9, { intensity: 1, scope: "art" }, out);
  ctx.putImageData(out, 0, 0);
  frameSparks(ctx, base, 0.9, 1, type);
}

export function cardImage(card, star = 0, foil = false) {
  if (!R) return card.image;
  const lv = Math.max(0, Math.min(STAR_MAX, Math.floor(star) || 0));
  const cache = (card._imgs ||= {});
  const key = foil ? `${lv}f` : lv;
  if (cache[key]) return cache[key];
  const { ctx, atlas, templates } = R;
  const idx = Number(card.id) - 1;
  ctx.putImageData(templates[card.frame || frameTypeOf(card)], 0, 0);
  ctx.drawImage(atlas, (idx % ATLAS_COLS) * ART, Math.floor(idx / ATLAS_COLS) * ART, ART, ART, ART_X, ART_Y, ART, ART);
  if (lv > 0) drawStars(ctx, lv);
  const corners = RARITY_CORNERS[card.rarity];
  if (corners) {
    [[1, 1], [W - 2, 1], [1, H - 2], [W - 2, H - 2]].forEach(([x, y], i) => {
      ctx.fillStyle = corners[i];
      ctx.fillRect(x, y, 1, 1);
    });
  }
  if (foil) applyFoil(ctx, lv);
  return (cache[key] = ctx.canvas.toDataURL("image/png"));
}

export async function buildCardImages(cards, atlasSrc = "art/atlas.png") {
  let atlas;
  try {
    atlas = await loadImage(atlasSrc);
  } catch (err) {
    console.warn(err.message, "— usando as folhas originais.");
    return false;
  }
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d");
  ctx.imageSmoothingEnabled = false;
  const artCanvas = document.createElement("canvas");
  artCanvas.width = ART;
  artCanvas.height = ART;
  const actx = artCanvas.getContext("2d");
  actx.imageSmoothingEnabled = false;

  // molduras base em cache (uma por tipo)
  const templates = {};
  for (const type of Object.keys(FRAME_PALETTE)) {
    ctx.clearRect(0, 0, W, H);
    drawFrame(ctx, type);
    templates[type] = ctx.getImageData(0, 0, W, H);
  }
  R = { ctx, atlas, templates };

  for (const card of cards) {
    const idx = Number(card.id) - 1;
    const sx = (idx % ATLAS_COLS) * ART;
    const sy = Math.floor(idx / ATLAS_COLS) * ART;
    const type = frameTypeOf(card);
    card.frame = type;
    card.frameInfo = FRAME_PALETTE[type];
    card.rawImage = card.image;
    card._imgs = {};
    card.image = cardImage(card, 0);

    actx.clearRect(0, 0, ART, ART);
    actx.drawImage(atlas, sx, sy, ART, ART, 0, 0, ART, ART);
    card.artImage = artCanvas.toDataURL("image/png");
  }
  return true;
}

/** Ícone pixel art de raridade (18×9) adaptado de ui/raritys. */
export function rarityIcon(rarity, label = "") {
  return `<img class="rar-icon" src="ui/raritys/px/${rarity}.png" alt="${label}" title="${label}" draggable="false" />`;
}
