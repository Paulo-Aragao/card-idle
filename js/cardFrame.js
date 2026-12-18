/**
 * Monta as cartas em pixel art: a ilustração 22×22 (recortada por tools/build_art.py em art/atlas.png)
 * recebe uma moldura desenhada aqui, texel a texel, conforme o tipo NO JOGO:
 *   normal (amarela) · effect (laranja: qualquer monstro com keyword em effectsData.js)
 *   spell (verde-água) · trap (magenta)
 * Fusão/Ritual do TCG não têm moldura própria por enquanto (viram Normal ou Efeito) para não
 * sugerir uma mecânica que o jogo ainda não tem.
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
  ritual: { base: "#2f6fd0", light: "#86b8ff", dark: "#173f86", label: "Monstro Ritual" },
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
  if (card.ritualOnly) return "ritual"; // borda azul: só nasce de uma Magia de Ritual, dentro do duelo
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
let R = null; // estado do renderizador (atlas, canvas, molduras) para gerar a carta sob demanda (comum ou foil)

/** Foil ESTÁTICO (listas, deck, arena): o tipo escolhido num quadro fixo + centelhas na moldura. O Inspetor anima por cima (js/foil.js). */
function applyFoil(ctx) {
  const type = FOIL_BY_ID[FOIL.type];
  if (!type) return;
  const base = makeBase(ctx.getImageData(0, 0, W, H));
  const out = ctx.createImageData(W, H);
  renderFoil(base, type, 0.9, { intensity: 1, scope: "art" }, out);
  ctx.putImageData(out, 0, 0);
  frameSparks(ctx, base, 0.9, 1, type);
}

/** Carta montada 28×32 (comum ou foil); gerada sob demanda e guardada em cache na própria carta. */
export function cardImage(card, foil = false) {
  if (!R) return card.image;
  const cache = (card._imgs ||= {});
  const key = foil ? "f" : "n";
  if (cache[key]) return cache[key];
  const { ctx, atlas, templates } = R;
  const idx = Number(card.id) - 1;
  ctx.putImageData(templates[card.frame || frameTypeOf(card)], 0, 0);
  ctx.drawImage(atlas, (idx % ATLAS_COLS) * ART, Math.floor(idx / ATLAS_COLS) * ART, ART, ART, ART_X, ART_Y, ART, ART);
  const corners = RARITY_CORNERS[card.rarity];
  if (corners) {
    [[1, 1], [W - 2, 1], [1, H - 2], [W - 2, H - 2]].forEach(([x, y], i) => {
      ctx.fillStyle = corners[i];
      ctx.fillRect(x, y, 1, 1);
    });
  }
  if (foil) applyFoil(ctx);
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
  const artImage = (card) => {
    const idx = Number(card.id) - 1;
    actx.clearRect(0, 0, ART, ART);
    actx.drawImage(atlas, (idx % ATLAS_COLS) * ART, Math.floor(idx / ATLAS_COLS) * ART, ART, ART, 0, 0, ART, ART);
    return artCanvas.toDataURL("image/png");
  };

  // molduras base em cache (uma por tipo)
  const templates = {};
  for (const type of Object.keys(FRAME_PALETTE)) {
    ctx.clearRect(0, 0, W, H);
    drawFrame(ctx, type);
    templates[type] = ctx.getImageData(0, 0, W, H);
  }
  R = { ctx, atlas, templates };

  // `image` e `artImage` são gerados na 1ª leitura (getter com cache): o boot não codifica ~1.900 PNGs
  // de uma vez (segundos de thread travada no celular); só as cartas que aparecem pagam, uma vez.
  for (const card of cards) {
    const type = frameTypeOf(card);
    card.frame = type;
    card.frameInfo = FRAME_PALETTE[type];
    card.rawImage = card.image;
    card._imgs = {};
    lazyProp(card, "image", () => cardImage(card));
    lazyProp(card, "artImage", () => artImage(card));
  }
  return true;
}

/** Propriedade calculada na 1ª leitura e depois fixa (gravável: quem atribuir sobrescreve). */
function lazyProp(obj, key, make) {
  Object.defineProperty(obj, key, {
    configurable: true,
    enumerable: true,
    get() {
      const value = make();
      Object.defineProperty(obj, key, { value, writable: true, configurable: true, enumerable: true });
      return value;
    },
    set(value) {
      Object.defineProperty(obj, key, { value, writable: true, configurable: true, enumerable: true });
    },
  });
}

/** Ícone pixel art de raridade (18×9) adaptado de ui/raritys. */
export function rarityIcon(rarity, label = "") {
  return `<img class="rar-icon" src="ui/raritys/px/${rarity}.png" alt="${label}" title="${label}" draggable="false" />`;
}
