/**
 * Monta as cartas em pixel art: a ilustração 22×22 (recortada por build_art.py em art/atlas.png)
 * recebe uma moldura desenhada aqui, texel a texel, conforme o tipo NO JOGO:
 *   normal (amarela) · effect (laranja: qualquer monstro com keyword em effectsData.js)
 *   fusion (violeta) · ritual (azul) · spell (verde-água) · trap (magenta)
 * Faixa inferior: gema do elemento (esq.) e gema da raridade (dir.).
 * O resultado continua sendo um PNG 28×32, então todo o pipeline Perfect Pixel segue igual.
 */

const W = 28;
const H = 32;
const ART = 22;
const ATLAS_COLS = 30;
const ART_X = 3;
const ART_Y = 3;

export const FRAME_PALETTE = {
  normal: { base: "#d9a948", light: "#f6d988", dark: "#9a6a24", label: "Monstro Normal" },
  effect: { base: "#d0662a", light: "#f6a05a", dark: "#86340f", label: "Monstro de Efeito" },
  fusion: { base: "#8e52c4", light: "#c690f2", dark: "#55267f", label: "Monstro de Fusão" },
  ritual: { base: "#3f70d2", light: "#86b0fa", dark: "#223f94", label: "Monstro de Ritual" },
  spell: { base: "#1a9a82", light: "#5ad8b8", dark: "#0a5e4c", label: "Magia" },
  trap: { base: "#b23c88", light: "#ea7ac2", dark: "#6e1c56", label: "Armadilha" },
};

const ELEMENT_GEM = {
  Fire: ["#f8b060", "#e84c1c", "#8c2008"],
  Wind: ["#b8f8b0", "#40c860", "#186830"],
  Earth: ["#e8c890", "#a87838", "#5c3c14"],
  Thunder: ["#fff8a0", "#f0c820", "#8c6c00"],
  Water: ["#a8e0ff", "#3890e8", "#14408c"],
  Neutral: ["#ffffff", "#c8c8e0", "#6c6c8c"],
  spell: ["#d8fff0", "#40d0a8", "#0c5c48"],
  trap: ["#ffd8f0", "#e050a8", "#701c50"],
};

// mesma família de cores dos ícones N / R / SR / UR
const RARITY_GEM = {
  common: ["#e0e0e0", "#9a9a9a", "#4c4c4c"],
  rare: ["#9ad0ff", "#1a74ee", "#0a2a90"],
  super: ["#ffe08a", "#ff8a10", "#a03a00"],
  legend: ["#ffb8ff", "#b452f0", "#3a9ae8"],
  secret: ["#ffffff", "#ff5ab4", "#46c8ff"],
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
  if (card.effects?.length) return "effect";
  const ft = String(card.tcgFrame || "").toLowerCase();
  if (ft.includes("fusion")) return "fusion";
  if (ft.includes("ritual")) return "ritual";
  return "normal";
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

function drawGem(ctx, x, y, [hi, mid, lo]) {
  ctx.fillStyle = OUTLINE;
  ctx.fillRect(x - 1, y - 1, 5, 5);
  ctx.fillStyle = mid;
  ctx.fillRect(x, y, 3, 3);
  ctx.fillStyle = hi;
  ctx.fillRect(x, y, 1, 1);
  ctx.fillRect(x + 1, y, 1, 1);
  ctx.fillStyle = lo;
  ctx.fillRect(x + 2, y + 2, 1, 1);
  ctx.fillRect(x + 1, y + 2, 1, 1);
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

  for (const card of cards) {
    const idx = Number(card.id) - 1;
    const sx = (idx % ATLAS_COLS) * ART;
    const sy = Math.floor(idx / ATLAS_COLS) * ART;
    const type = frameTypeOf(card);
    card.frame = type;
    card.frameInfo = FRAME_PALETTE[type];
    ctx.putImageData(templates[type], 0, 0);
    ctx.drawImage(atlas, sx, sy, ART, ART, ART_X, ART_Y, ART, ART);
    drawGem(ctx, 3, 27, card.isMonster ? ELEMENT_GEM[card.element] || ELEMENT_GEM.Neutral : ELEMENT_GEM[type]);
    drawGem(ctx, W - 6, 27, RARITY_GEM[card.rarity] || RARITY_GEM.common);
    const corners = RARITY_CORNERS[card.rarity];
    if (corners) {
      [[1, 1], [W - 2, 1], [1, H - 2], [W - 2, H - 2]].forEach(([x, y], i) => {
        ctx.fillStyle = corners[i];
        ctx.fillRect(x, y, 1, 1);
      });
    }
    card.rawImage = card.image;
    card.image = canvas.toDataURL("image/png");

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
