/**
 * Regras de balanceamento — fonte única de verdade (declarativo, como effectsData.js e relicsData.js).
 * O motor só lê daqui. As simulações em sim/ ligam e desligam cada regra para medir o efeito.
 *
 *   RULES           chaves gerais (sinergia por quantidade, Sobrevida 1x, iniciativa alternada, limites)
 *   LIMITED         cartas limitadas a 1 cópia por deck (Armadilhas-bomba; toda Magia já é 1 cópia, ver `spellCopies`)
 *   FOIL            foil: cosmético + 2 furos de Equipamento (comum tem 1)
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


// ------------------------------------------------------------------ foil
/**
 * Foil (cosmético + furo): `save.foil[id]` = cópias foil (derivado de save.cards). Chance por carta que cai em `FOIL.dropRate`;
 * o visual é o tipo `FOIL.type` (js/foil.js). Carta comum tem 1 furo de Equipamento, FOIL tem 2 (qualquer equipamento em qualquer carta).
 * (O sistema de Estrelas/Fragmentos/Forja foi removido no save v11.)
 */
export const FOIL = DATA.rules.foil;
export const foilCount = (foil, id) => Math.max(0, Math.floor(foil?.[id] || 0));

/** Só para migrar saves v10: tabela de devolução do que foi gasto em Estrelas/Fragmentos (`data/rules.json` → `legacyStars`). */
export const LEGACY_STARS = DATA.rules.legacyStars;
