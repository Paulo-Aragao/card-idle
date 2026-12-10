/**
 * Retratos dos duelistas (substituem os emojis): um atlas único `ui/duelists/faces.webp`
 * (linhas = duelistas, colunas = expressões, 96×96 cada) descrito por `ui/duelists/atlas.json`
 * (gerado por tools/build_duelists.py). Desenho anime suave: aqui NÃO vale o pixelated das cartas.
 *
 * Uso: `await loadPortraits()` no boot; depois `portraitHTML(slug, mood)` (string) ou
 * `setPortrait(el, slug, mood)` (atualiza um nó existente sem trocar o tamanho).
 * O tamanho vem do CSS de cada contexto (`--pt`, sempre inteiro); o atlas usa
 * background-size/position proporcionais a `--pt`, então qualquer tamanho fica alinhado.
 * Sem retrato (só o Torneio Infinito) → monograma na cor do duelista. Secreto bloqueado → silhueta.
 */
import { MOODS } from "./duelistsData.js";

const ATLAS_URL = "./ui/duelists/atlas.json";
const IMAGE_URL = "./ui/duelists/faces.webp";
const POSE_URL = "./ui/duelists/poses.webp";
let atlas = null;
let loading = null;

const preload = (url) =>
  new Promise((resolve) => {
    const img = new Image();
    img.onload = resolve;
    img.onerror = resolve;
    img.src = url;
  });

/** Carrega o atlas (uma vez) e pré-carrega a imagem. Nunca rejeita: sem atlas, tudo vira monograma. */
export function loadPortraits() {
  if (loading) return loading;
  loading = (async () => {
    try {
      const res = await fetch(ATLAS_URL);
      if (!res.ok) throw new Error(String(res.status));
      const data = await res.json();
      // rostos e poses (corpo inteiro) pré-carregados juntos: o banner de fim de duelo não pisca
      await Promise.all([IMAGE_URL, POSE_URL].map(preload));
      atlas = data;
      const rows = data.order?.length || Object.keys(data.duelists || {}).length;
      document.documentElement.style.setProperty("--pt-cols", String(data.faceCols || 8));
      document.documentElement.style.setProperty("--pt-rows", String(rows));
      document.documentElement.style.setProperty("--pt-img", `url("${IMAGE_URL}")`);
      document.documentElement.style.setProperty("--po-cols", String(data.poseCols || 3));
      document.documentElement.style.setProperty("--po-rows", String(rows));
      document.documentElement.style.setProperty("--po-img", `url("${POSE_URL}")`);
    } catch (err) {
      console.warn("Retratos indisponíveis, usando monogramas.", err);
      atlas = null;
    }
    return atlas;
  })();
  return loading;
}

export const hasPortrait = (slug) => Boolean(atlas?.duelists?.[slug]);

/** Coluna da expressão no atlas (cai para neutro se o duelista tiver menos colunas). */
function cellOf(slug, mood) {
  const d = atlas?.duelists?.[slug];
  if (!d) return null;
  let col = MOODS[mood] ?? 0;
  if (col >= (d.faces || 1)) col = 0;
  return { row: d.row, col };
}

const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);

/**
 * Estado visual de um retrato:
 *   who = { portrait, monogram, color, name } (de getDuelistInfo/challengeInfo) ou um slug
 *   opts = { mood, silhouette, size }  (`size` = classe de tamanho: sm | md | lg | xl)
 */
function describe(who, opts = {}) {
  const info = typeof who === "string" ? { portrait: who, monogram: who[0]?.toUpperCase() || "?", color: null, name: who } : who || {};
  const cell = info.portrait ? cellOf(info.portrait, opts.mood || "neutral") : null;
  const cls = ["portrait"];
  if (opts.size) cls.push(`pt-${opts.size}`);
  if (!cell) cls.push("mono");
  if (opts.silhouette) cls.push("silhouette");
  const style = [];
  if (info.color) style.push(`--pt-color:${info.color}`);
  if (cell) style.push(`--pt-col:${cell.col}`, `--pt-row:${cell.row}`);
  return { cls: cls.join(" "), style: style.join(";"), text: cell ? "" : opts.silhouette ? "?" : info.monogram || "?", name: opts.silhouette ? "Duelista secreto" : info.name || "" };
}

/** HTML de um retrato (para templates de lista/banner). */
export function portraitHTML(who, opts = {}) {
  const v = describe(who, opts);
  return `<span class="${v.cls}" style="${esc(v.style)}" role="img" aria-label="${esc(v.name)}">${esc(v.text)}</span>`;
}

/** Atualiza um nó existente (mantém as classes de tamanho/animação que não são do retrato). */
export function setPortrait(el, who, opts = {}) {
  if (!el) return;
  const v = describe(who, opts);
  const keep = [...el.classList].filter((c) => !["portrait", "mono", "silhouette"].includes(c) && !c.startsWith("pt-"));
  el.className = [...v.cls.split(" "), ...keep].join(" ");
  el.setAttribute("style", v.style);
  el.setAttribute("role", "img");
  el.setAttribute("aria-label", v.name);
  el.textContent = v.text;
  el.dataset.mood = opts.mood || "neutral";
}

/** Troca só a expressão (combate): nada de layout muda, só a posição do fundo. */
export function setMood(el, slug, mood) {
  if (!el || !slug) return false;
  const cell = cellOf(slug, mood);
  if (!cell) return false;
  if (el.dataset.mood === mood) return false;
  el.style.setProperty("--pt-col", String(cell.col));
  el.style.setProperty("--pt-row", String(cell.row));
  el.dataset.mood = mood;
  return true;
}

// ==================== POSES (corpo inteiro, estilo Duel Links) ====================
// `ui/duelists/poses.webp`: linhas = `atlas.order`, 3 colunas de 200×200 (0 vitória, 1 derrota, 2 vitória-2),
// pés na base, fundo transparente. `atlas.duelists[slug].poses = { win, lose, win2 }` = coluna a usar ou null;
// `poses: null` (atlas antigo ou falha de build) → fallback: o rosto grande. Tamanhos inteiros (200 / 100), desenho suave.

export const POSE_SIZES = [200, 100];

/** Célula { row, col } da pose (`win` sorteia entre win e win2 se houver); null se o duelista não tem. */
export function poseCell(slug, kind) {
  const d = atlas?.duelists?.[slug];
  const p = d?.poses;
  if (!p) return null;
  let col = p[kind];
  if (kind === "win" && p.win2 != null && Math.random() < 0.5) col = p.win2;
  if (col == null) return null;
  return { row: d.row, col };
}

export const hasPose = (slug, kind = "win") => atlas?.duelists?.[slug]?.poses?.[kind] != null;

/**
 * HTML da pose do duelista (`who` = info de getDuelistInfo ou slug). `size` = 200 | 100.
 * Sem pose → rosto grande (`fallbackMood`) com a mesma caixa, então o layout não muda.
 */
export function poseHTML(who, kind = "win", size = 200, fallbackMood = "neutral") {
  const slug = typeof who === "string" ? who : who?.portrait;
  const cell = slug ? poseCell(slug, kind) : null;
  const px = POSE_SIZES.includes(size) ? size : 200;
  if (!cell) {
    const face = portraitHTML(who, { size: px === 200 ? "lg" : "md", mood: fallbackMood });
    return `<span class="pose-box pose-fallback ps-${px}" data-kind="${kind}">${face}</span>`;
  }
  const name = typeof who === "string" ? who : who?.name || "";
  return `<span class="pose-box pose ps-${px}" data-kind="${kind}" style="--po-col:${cell.col};--po-row:${cell.row}" role="img" aria-label="${esc(name)}"></span>`;
}

// ==================== ARTE DE FUNDO / POSES GRANDES (lazy, só do rival atual) ====================
// `ui/duelists/art/<slug>.webp` (busto grande, alpha), `art/<slug>.win|lose.webp` (pose grande).
// Gerados por tools/build_backdrops.py; `atlas.duelists[slug].art|artPose` = arquivo ou null (→ fallback com o rosto).

const ART_DIR = "./ui/duelists/art/";

/** { art, win, lose } = URLs (ou null) para o duelista. */
export function artInfo(slug) {
  const d = atlas?.duelists?.[slug];
  if (!d) return { art: null, win: null, lose: null };
  const u = (f) => (f ? ART_DIR + f : null);
  return { art: u(d.art), win: u(d.artPose?.win), lose: u(d.artPose?.lose) };
}

/** Pré-carrega uma imagem; resolve com o <img> decodificado ou null (offline/404). */
export function loadImage(url) {
  return new Promise((resolve) => {
    if (!url) return resolve(null);
    const img = new Image();
    img.decoding = "async";
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = url;
  });
}
