/**
 * Regras de balanceamento — fonte única de verdade (declarativo, como effectsData.js e relicsData.js).
 * O motor só lê daqui. As simulações em sim/ ligam e desligam cada regra para medir o efeito.
 *
 *   RULES           chaves gerais (sinergia por quantidade, Sobrevida 1x, iniciativa alternada, limites)
 *   LIMITED         cartas limitadas a 1 cópia por deck (Armadilhas-bomba; toda Magia já é 1 cópia, ver `spellCopies`)
 *   STARS           Estrelas: fundir cópias da mesma carta para subir os status base (custo exponencial)
 */

/** Valores em `data/rules.json` (`rules`): cada chave tem o comentário no README de data/. */
import { DATA } from "./dataStore.js";

export const RULES = DATA.rules.rules;

/** Bônus da sinergia para N monstros do mesmo Tipo. */
export function synergyPct(count) {
  if (count >= 3) return RULES.synergyPct[3] ?? RULES.synergyPct[2] ?? 0;
  if (count >= 2) return RULES.synergyPct[2] ?? 0;
  return 0;
}

export function synergyBonus(count) {
  if (count >= 3) return RULES.synergy[3] ?? RULES.synergy[2] ?? 0;
  if (count >= 2) return RULES.synergy[2] ?? 0;
  return 0;
}

// ------------------------------------------------------------------ cartas limitadas
/** id → cópias máximas. Raigeki, Dark Hole, Final Destiny, Monster Reborn, Change of Heart, Brain Control, Pot of Greed, Mirror Force, Torrential Tribute. */
export const LIMITED = DATA.rules.limited;

/** ids das Magias (preenchido por loadCardDatabase via registerSpellIds) */
const SPELL_IDS = new Set();
export function registerSpellIds(ids) {
  SPELL_IDS.clear();
  for (const id of ids) SPELL_IDS.add(id);
}

export function isSpellId(id) {
  return SPELL_IDS.has(id);
}

// ------------------------------------------------------------------ artes alternativas
/** id → nome da carta: reimpressões (ex.: Blue-Eyes #001 e #887) formam UM grupo e dividem o limite do deck. */
const GROUPS = new Map();
export function registerCardGroups(list) {
  GROUPS.clear();
  for (const c of list) GROUPS.set(c.id, String(c.name).trim().toLowerCase());
}
export const groupOf = (id) => GROUPS.get(id) || id;

/**
 * Por que `id` NÃO pode entrar em `deck` (lista de ids), ou null se pode:
 * o limite (3; Magias/Limitadas 1) vale para o grupo inteiro de artes alternativas.
 */
export function deckBlock(deck, id) {
  const cap = maxCopies(id);
  const g = groupOf(id);
  const inGroup = deck.reduce((n, x) => n + (groupOf(x) === g ? 1 : 0), 0);
  if (inGroup >= cap) return cap === 1 ? "Carta Limitada ou Magia: só 1 cópia por deck." : "Máximo de 3 cópias por carta (artes alternativas contam juntas).";
  return null;
}

export function maxCopies(id) {
  if (RULES.limited && LIMITED[id]) return LIMITED[id];
  if (RULES.spellCopies && SPELL_IDS.has(id)) return RULES.spellCopies;
  return 3;
}


// ------------------------------------------------------------------ estrelas
/**
 * Estrelas ★1..★MAX por carta (vale para todas as cópias do mesmo id).
 * Subir uma cópia para o nível n consome `shards[n]` FRAGMENTOS da carta (`save.shards[id]`) + DP; a cópia não some, só vira n.
 * Fragmento = 1 por cópia ★0 não-foil desmanchada (igual para toda raridade). Degraus: 2/4/8/16/32 (62 até ★5 = nível 6).
 * Nível interno 1 = carta sem estrelas (padrão). Só monstros têm estrelas. (A fusão de pares foi removida; estrelas salvas ficam.)
 * TODO(foil-stars): cópias foil não sobem de estrela nem são desmanchadas nesta rodada (depende do save por variante).
 */
export const STARS = DATA.rules.stars;

/**
 * Estrelas são POR CÓPIA. `save.stars[id]` = níveis internos (2..6) das cópias com estrela, do maior para o menor;
 * as demais cópias (coleção − estreladas) são ★0. Subir estrela: uma cópia do nível L vira L+1 (fragmentos + DP).
 */
export const starLevelsOf = (stars, id) => {
  const v = stars?.[id];
  return Array.isArray(v) ? v : v > 1 ? [v] : [];
};

/** Foil (cosmético): `save.foil[id]` = cópias foil (★0). Chance por carta que cai em `FOIL.dropRate`; o visual é o tipo `FOIL.type` (js/foil.js). */
export const FOIL = DATA.rules.foil;
export const foilCount = (foil, id) => Math.max(0, Math.floor(foil?.[id] || 0));

/** id → quantas cópias FOIL o deck usa: as estreladas vêm primeiro, depois as foil entre as ★0. */
export function deckFoil(deckIds, stars, foil) {
  const need = {};
  for (const id of deckIds || []) need[id] = (need[id] || 0) + 1;
  const out = {};
  for (const [id, n] of Object.entries(need)) {
    const f = Math.min(Math.max(0, n - starLevelsOf(stars, id).length), foilCount(foil, id));
    if (f) out[id] = f;
  }
  return out;
}

/** { nível interno: quantidade } de TODAS as cópias de `id` (nível 1 = sem estrela; as foil ficam fora: não entram na fusão). */
export function levelCounts(collection, stars, id, foil = null) {
  const arr = starLevelsOf(stars, id);
  const out = { 1: Math.max(0, (collection[id] || 0) - arr.length - foilCount(foil, id)) };
  for (const l of arr) out[l] = (out[l] || 0) + 1;
  return out;
}

/** Fila de níveis para `need` cópias de `id` no deck: as melhores primeiro, completando com ★0. (Aceita o formato antigo: número.) */
export function starQueue(stars, id, need) {
  const v = stars?.[id];
  const base = Array.isArray(v) ? v : v > 1 ? Array(need).fill(v) : [];
  return Array.from({ length: need }, (_, i) => base[i] || 1);
}

/** id → fila de níveis das cópias que o deck usa (as melhores que você tem). */
export function assignDeckStars(deckIds, stars) {
  const need = {};
  for (const id of deckIds || []) need[id] = (need[id] || 0) + 1;
  return Object.fromEntries(Object.entries(need).map(([id, n]) => [id, starQueue(stars, id, n)]));
}

/** Estrelas visíveis (0..5) de um nível interno. */
export const starCount = (level) => Math.max(0, Math.min(STARS.max, Math.floor(level || 1)) - 1);

export function starMultiplier(level) {
  const lv = Math.max(1, Math.min(STARS.max, Math.floor(level || 1)));
  return 1 + ((lv - 1) * STARS.pctPerStar) / 100;
}

/** Custo de subir UMA cópia para o nível interno `toLevel`: fragmentos da carta (`STARS.shards`) + DP. */
export function starCost(card, toLevel) {
  return {
    shards: STARS.shards[toLevel] ?? 0,
    dp: (STARS.dp[card.rarity] ?? 100) * (STARS.dpLevelMult[toLevel] ?? 1),
  };
}

/** Fragmentos acumulados para levar uma cópia do nível 1 (★0) ao nível interno `level` (62 até ★5 = nível 6). */
export function shardsForStar(level) {
  let n = 0;
  for (let l = 2; l <= Math.min(level, STARS.max); l++) n += STARS.shards[l] ?? 0;
  return n;
}

/** Fragmentos da carta: `save.shards = { id: n }` (cofre por carta, preso à conta; NÃO são os Fragmentos do Milênio das relíquias). */
export const SHARD_CAP = 99999;
export const shardCount = (shards, id) => Math.max(0, Math.min(SHARD_CAP, Math.floor(shards?.[id] || 0)));
