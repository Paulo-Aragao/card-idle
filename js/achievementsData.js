/**
 * Fonte única das Conquistas e Coleções (declarativo, sem DOM; só lê o progresso de duelistsData.js).
 *
 * COLEÇÃO: `cards` é a lista de exigências; cada exigência é um id (`"035"`) ou uma lista de ids
 * equivalentes (reimpressões: `["001", "887"]` somam as cópias). `copies` = quantas unidades de cada
 * exigência são precisas (padrão 1; "Trio Blue-Eyes" usa 3 = possuir 3 Blue-Eyes em `save.collection`).
 *
 * CONQUISTA: `goal` lê contadores que já existem no save:
 *   { kind: "dex", target }              cartas diferentes no Fichário
 *   { kind: "stat", path, target }       número do save ("totalWins", "bestStreak", "stats.packsOpened"…)
 *   { kind: "challenge", key }           desafio vencido (`slug:nível`, duelistsData.js)
 *   { kind: "level_all", level }         todos os duelistas base no nível ≥ N
 *   { kind: "all_max" }                  todos os duelistas (base + secretos) no nível máximo
 *   { kind: "secrets", target }          duelistas secretos revelados
 *   { kind: "infinite", target }         Torneio Infinito N vencido
 *   { kind: "rarities" }                 1 carta de cada raridade
 *   { kind: "rarity", rarity, target }   N cartas diferentes daquela raridade
 *   { kind: "relics", target }           Relíquias do Milênio obtidas
 *
 * Recompensa: `reward = { dp?, pack?, title? }` (pack = id de BOOSTER_PACKS, aberto de graça no Teatro).
 * Cada item é resgatado UMA vez: `save.achievements.claimed[id] = timestamp`.
 * Todo id de carta aqui é validado contra cards.json (ver sim/achievements_check.mjs).
 */

import { DATA } from "./dataStore.js";
import { BASE_DUELISTS, DUELISTS, SECRET_DUELISTS, MAX_LEVEL, baseAtLevel, levelOf, revealedSecrets, infiniteBest, isBeaten } from "./duelistsData.js";

/** Coleções e conquistas: `data/achievements.json` (`collections`, `achievements`). */
export const COLLECTIONS = DATA.achievements.collections;
export const ACHIEVEMENTS = DATA.achievements.achievements;

export const ALL_ACHIEVEMENTS = [...COLLECTIONS, ...ACHIEVEMENTS];
export const ACHIEVEMENT_BY_ID = new Map(ALL_ACHIEVEMENTS.map((a) => [a.id, a]));
export const ACHIEVEMENT_IDS = new Set(ACHIEVEMENT_BY_ID.keys());
/** Ids que concedem título (o storage só aceita como título ativo um destes, já resgatado). */
export const TITLE_IDS = new Set(ALL_ACHIEVEMENTS.filter((a) => a.reward?.title).map((a) => a.id));

const RARITY_KEYS = ["common", "rare", "super", "legend", "secret"];

export function isCollection(item) {
  return Array.isArray(item.cards);
}

/** Ids de carta de uma exigência (string ou lista de reimpressões). */
export function reqIds(req) {
  return Array.isArray(req) ? req : [req];
}

/** Cópias possuídas de uma exigência (reimpressões somam). */
export function ownedOf(req, collection) {
  return reqIds(req).reduce((n, id) => n + (collection[id] || 0), 0);
}

function readPath(save, path) {
  const v = path.split(".").reduce((o, k) => (o && typeof o === "object" ? o[k] : undefined), save);
  return Number.isFinite(Number(v)) ? Number(v) : 0;
}

/**
 * Progresso de um item: `{ have, need }` (have já limitado a need).
 * @param {object} save  save sanitizado
 * @param {Map} [byId]   cartas carregadas (só as metas de raridade precisam)
 */
export function progressOf(item, save, byId) {
  const col = save.collection || {};
  if (isCollection(item)) {
    const copies = item.copies || 1;
    const need = item.cards.length * copies;
    const have = item.cards.reduce((n, req) => n + Math.min(copies, ownedOf(req, col)), 0);
    return { have, need };
  }
  const g = item.goal;
  let have = 0;
  let need = g.target || 1;
  if (g.kind === "dex") have = Object.keys(col).filter((id) => col[id] > 0).length;
  else if (g.kind === "stat") have = readPath(save, g.path);
  else if (g.kind === "challenge") have = isBeaten(save, g.key) ? 1 : 0;
  else if (g.kind === "level_all") {
    need = BASE_DUELISTS.length;
    have = baseAtLevel(save, g.level);
  } else if (g.kind === "all_max") {
    need = DUELISTS.length;
    have = DUELISTS.filter((d) => levelOf(save, d.slug) >= MAX_LEVEL).length;
  } else if (g.kind === "secrets") have = revealedSecrets(save);
  else if (g.kind === "infinite") have = infiniteBest(save);
  else if (g.kind === "relics") have = Object.keys(save.relics?.owned || {}).length;
  else if (g.kind === "rarities" || g.kind === "rarity") {
    const found = new Set();
    let count = 0;
    for (const id of Object.keys(col)) {
      const r = col[id] > 0 ? byId?.get(id)?.rarity : null;
      if (!r) continue;
      found.add(r);
      if (r === g.rarity) count++;
    }
    if (g.kind === "rarities") {
      need = RARITY_KEYS.length;
      have = RARITY_KEYS.filter((r) => found.has(r)).length;
    } else have = count;
  }
  return { have: Math.min(have, need), need };
}

export function isComplete(item, save, byId) {
  const p = progressOf(item, save, byId);
  return p.have >= p.need;
}

export function isClaimed(item, save) {
  return Boolean(save.achievements?.claimed?.[item.id]);
}

/** Itens completos e ainda não resgatados (alimenta o ponto na aba). */
export function claimableItems(save, byId) {
  return ALL_ACHIEVEMENTS.filter((a) => !isClaimed(a, save) && isComplete(a, save, byId));
}

/** Sanitiza `save.achievements` (ids válidos, timestamps positivos, título só se resgatado). */
export function sanitizeAchievements(raw) {
  const out = { claimed: {}, title: null };
  if (!raw || typeof raw !== "object") return out;
  if (raw.claimed && typeof raw.claimed === "object") {
    for (const [id, ts] of Object.entries(raw.claimed)) {
      if (!ACHIEVEMENT_IDS.has(id) || !ts) continue;
      const n = Number(ts);
      out.claimed[id] = Number.isFinite(n) && n > 0 ? Math.floor(n) : 1;
    }
  }
  if (typeof raw.title === "string" && TITLE_IDS.has(raw.title) && out.claimed[raw.title]) out.title = raw.title;
  return out;
}
