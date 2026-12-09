/**
 * Regras de balanceamento — fonte única de verdade (declarativo, como effectsData.js e relicsData.js).
 * O motor só lê daqui. As simulações em sim/ ligam e desligam cada regra para medir o efeito.
 *
 *   RULES           chaves gerais (sinergia por quantidade, Sobrevida 1x, iniciativa alternada, limites)
 *   LIMITED         cartas limitadas a 1 cópia por deck (Armadilhas-bomba; toda Magia já é 1 cópia, ver `spellCopies`)
 *   STARS           Estrelas: fundir cópias da mesma carta para subir os status base (custo exponencial)
 */

export const RULES = {
  /** Bônus de ATK/HP da sinergia de Tipo pela quantidade de monstros do mesmo Tipo em campo. */
  synergy: { 2: 200, 3: 400 },
  /** Bônus extra da sinergia em % do ATK/HP BASE do monstro (escala com o poder; 0 = desligado). */
  synergyPct: { 2: 0, 3: 0 },
  /** Máximo de magias + armadilhas no deck de 30 (null = sem limite). */
  maxNonMonsters: null,
  /** 🛡️ Sobrevida dispara só 1 vez por monstro (corrige o empate infinito Sobrevida + Dreno do Revival Jam). */
  sturdyOnce: true,
  /** Turnos ímpares: o jogador compra/conjura primeiro; turnos pares: o rival (justiça de mesa no PvP). */
  alternatePriority: true,
  /** Cartas de LIMITED só podem ter 1 cópia no deck. */
  limited: true,
  /** Regra do jogo: cada Magia (category "Magic") entra com no máximo esta quantidade de cópias. */
  spellCopies: 1,
  /** Equipamentos (perfil `equip`): multiplicador do bônus e se o próximo monstro do deck é invocado na hora. */
  equipMult: 1.6,
};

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
export const LIMITED = {
  "337": 1, "336": 1, "893": 1, "895": 1, "784": 1, "781": 1, "789": 1, "902": 1, "897": 1,
};

/** ids das Magias (preenchido por loadCardDatabase via registerSpellIds) */
const SPELL_IDS = new Set();
export function registerSpellIds(ids) {
  SPELL_IDS.clear();
  for (const id of ids) SPELL_IDS.add(id);
}

export function isSpellId(id) {
  return SPELL_IDS.has(id);
}

export function maxCopies(id) {
  if (RULES.limited && LIMITED[id]) return LIMITED[id];
  if (RULES.spellCopies && SPELL_IDS.has(id)) return RULES.spellCopies;
  return 3;
}


// ------------------------------------------------------------------ estrelas
/**
 * Estrelas ★1..★MAX por carta (vale para todas as cópias do mesmo id).
 * Subir para ★n consome `copies[n]` cópias EXTRAS da carta (fora as que ficam na coleção) + DP.
 * O total de cópias cresce como 2^(n-1): ★2 = 2 cartas, ★3 = 4, ★4 = 8, ★5 = 16, ★6 = 32, ★7 = 64.
 */
export const STARS = {
  max: 7,
  /** % do ATK e do HP BASE ganho por estrela acima de ★1. */
  pctPerStar: 5, // testado: 10% fazia ★2 valer +19 pts de win% (ver sim/forge.mjs)
  /** cópias consumidas para subir PARA o nível n (soma até n = 2^(n-1) − 1). */
  copies: { 2: 1, 3: 2, 4: 4, 5: 8, 6: 16, 7: 32 },
  /** DP por subida, pela raridade da carta. */
  dp: { common: 20, rare: 50, super: 150, legend: 500, secret: 2000 },
  /** multiplicador do DP por nível alvo. */
  dpLevelMult: { 2: 1, 3: 2, 4: 4, 5: 8, 6: 16, 7: 32 },
};

export function starMultiplier(level) {
  const lv = Math.max(1, Math.min(STARS.max, Math.floor(level || 1)));
  return 1 + ((lv - 1) * STARS.pctPerStar) / 100;
}

/** Custo para subir a carta para `toLevel`. */
export function starCost(card, toLevel) {
  return {
    copies: STARS.copies[toLevel] ?? Infinity,
    dp: (STARS.dp[card.rarity] ?? 100) * (STARS.dpLevelMult[toLevel] ?? 1),
  };
}

/** Total de cópias (incluindo a que fica) para ter a carta em ★n. */
export function copiesForStar(level) {
  return 2 ** (Math.max(1, level) - 1);
}
