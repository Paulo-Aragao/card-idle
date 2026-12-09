/**
 * Regras de balanceamento — fonte única de verdade (declarativo, como effectsData.js e relicsData.js).
 * O motor só lê daqui. As simulações em sim/ ligam e desligam cada regra para medir o efeito.
 *
 *   RULES           chaves gerais (sinergia por quantidade, Sobrevida 1x, iniciativa alternada, limites)
 *   LIMITED         cartas limitadas a 1 cópia por deck (as "bombas" que criavam o meta de 15 magias)
 *   TRIBE_TRAITS    traço de cada Tipo: keyword que os monstros do Tipo ganham enquanto a sinergia dele está ativa
 *   STARS           Estrelas: fundir cópias da mesma carta para subir os status base (custo exponencial)
 *   CRAFT           Gravação: gravar uma keyword em qualquer monstro (1 por carta)
 */

export const RULES = {
  /** Bônus de ATK/HP da sinergia de Tipo pela quantidade de monstros do mesmo Tipo em campo. */
  synergy: { 2: 200, 3: 400 },
  /** Bônus extra da sinergia em % do ATK/HP BASE do monstro (escala com o poder; 0 = desligado). */
  synergyPct: { 2: 0, 3: 0 },
  /** Máximo de magias + armadilhas no deck de 30 (null = sem limite). */
  maxNonMonsters: null,
  /** Traços de Tribo ligados (ver TRIBE_TRAITS). */
  tribeTraits: true,
  /** 🛡️ Sobrevida dispara só 1 vez por monstro (corrige o empate infinito Sobrevida + Dreno do Revival Jam). */
  sturdyOnce: true,
  /** Turnos ímpares: o jogador compra/conjura primeiro; turnos pares: o rival (justiça de mesa no PvP). */
  alternatePriority: true,
  /** Cartas de LIMITED só podem ter 1 cópia no deck. */
  limited: true,
  /** Equipamentos (perfil `equip`): multiplicador do bônus e se o próximo monstro do deck é invocado na hora. */
  equipMult: 1.6,
  /** Curas (perfil `heal`): parte da cura que vira ATK permanente nos aliados. */
  healAtkPct: 50,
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

export function maxCopies(id) {
  return RULES.limited && LIMITED[id] ? LIMITED[id] : 3;
}

// ------------------------------------------------------------------ traços de tribo
/**
 * Enquanto a sinergia de um Tipo está ativa (2+ monstros do Tipo em campo), os monstros DESSE Tipo
 * ganham a keyword abaixo (somada às próprias). Usa só keywords que já existem no motor.
 * Perfurante fica de fora de propósito: em 3 monstros ele vira vitória por deck vazio (testado: 99% no orçamento baixo).
 * `name` = nome do traço mostrado na UI.
 */
export const TRIBE_TRAITS = {
  Dragon: { name: "Escamas de Dragão", effects: [{ type: "reflect", value: 20 }] },
  Warrior: { name: "Disciplina", effects: [{ type: "fury", value: 250, trigger: "kill" }] },
  Spellcaster: { name: "Arcano", effects: [{ type: "grave_power", value: 150, filterType: "Spellcaster" }] },
  Fiend: { name: "Pacto", effects: [{ type: "lifesteal", value: 50 }] },
  Zombie: { name: "Horda", effects: [{ type: "recruit", monsterType: "Zombie" }] },
  Machine: { name: "Blindagem", effects: [{ type: "reflect", value: 35 }] },
  Fairy: { name: "Bênção", effects: [{ type: "aura", targetType: "Fairy", atk: 0, hp: 250 }] },
  Insect: { name: "Enxame", effects: [{ type: "deathtouch" }] },
  Beast: { name: "Instinto", effects: [{ type: "fury", value: 200, trigger: "turn" }] },
  "Beast-Warrior": { name: "Caçada", effects: [{ type: "fury", value: 300, trigger: "kill" }] },
  Aqua: { name: "Maré", effects: [{ type: "lifesteal", value: 40 }] },
  Fish: { name: "Cardume", effects: [{ type: "lifesteal", value: 60 }] },
  "Sea Serpent": { name: "Abissal", effects: [{ type: "lifesteal", value: 50 }] },
  Rock: { name: "Rochedo", effects: [{ type: "reflect", value: 30 }] },
  "Winged Beast": { name: "Voo", effects: [{ type: "direct_strike" }] },
  Plant: { name: "Raízes", effects: [{ type: "lifesteal", value: 75 }] },
  Dinosaur: { name: "Predador", effects: [{ type: "fury", value: 350, trigger: "kill" }] },
  Pyro: { name: "Brasa", effects: [{ type: "fury", value: 200, trigger: "turn" }] },
  Thunder: { name: "Sobrecarga", effects: [{ type: "fury", value: 200, trigger: "turn" }] },
  Reptile: { name: "Veneno", effects: [{ type: "deathtouch" }] },
};

export function traitFor(monsterType) {
  return RULES.tribeTraits ? TRIBE_TRAITS[monsterType] || null : null;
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

// ------------------------------------------------------------------ gravação (craft)
/**
 * Gravações: 1 keyword por carta (id), somada às keywords próprias. Não muda a raridade nem a moldura.
 * `dp` = custo base, multiplicado por CRAFT.rarityMult[raridade]. `copies` = cópias extras consumidas.
 * Os valores são mais fracos que as versões "naturais" para a carta original continuar especial.
 */
export const CRAFT = {
  rarityMult: { common: 1, rare: 1.5, super: 2.5, legend: 4, secret: 8 },
  copies: 2,
  /** Só as Gravações das 3 cartas gravadas mais fortes do deck valem no duelo (gravar o deck todo dava +40 pts). */
  maxPerDeck: 3,
  recipes: {
    // Sobrevida e Perfurante ficaram de fora: gravadas valiam +19 e +36 pts de win% (as outras ~+7). Ver sim/forge.mjs.
    lifesteal: { effect: { type: "lifesteal", value: 60 }, dp: 250 },
    reflect: { effect: { type: "reflect", value: 30 }, dp: 250 },
    fury_kill: { effect: { type: "fury", value: 350, trigger: "kill" }, dp: 250 },
    fury_turn: { effect: { type: "fury", value: 250, trigger: "turn" }, dp: 350 },
    deathtouch: { effect: { type: "deathtouch" }, dp: 800 },
    direct_strike: { effect: { type: "direct_strike" }, dp: 200 },
    spellproof: { effect: { type: "spellproof" }, dp: 200 },
    recruit: { effect: { type: "recruit", monsterType: null }, dp: 400 }, // monsterType = o Tipo da própria carta
    aura_type: { effect: { type: "aura", targetType: null, atk: 200, hp: 0 }, dp: 450 }, // targetType = o Tipo da própria carta
  },
};

/** Efeito concreto de uma gravação para uma carta (preenche Tipo próprio quando a receita pede). */
export function craftEffect(recipeId, card) {
  const r = CRAFT.recipes[recipeId];
  if (!r || !card?.isMonster) return null;
  const e = { ...r.effect, crafted: true };
  if (e.type === "recruit" && !e.monsterType) e.monsterType = card.monsterType;
  if (e.type === "aura" && !e.targetType && !e.targetElement) e.targetType = card.monsterType;
  return e;
}

/** Gravações que valem no duelo: as `maxPerDeck` cartas gravadas de maior poder entre as do deck. */
export function activeEngravings(deckIds, crafted, byId) {
  const ids = [...new Set(deckIds)].filter((id) => crafted?.[id] && CRAFT.recipes[crafted[id]]);
  ids.sort((a, b) => (byId.get(b)?.power || 0) - (byId.get(a)?.power || 0));
  const out = {};
  for (const id of ids.slice(0, CRAFT.maxPerDeck)) {
    const e = craftEffect(crafted[id], byId.get(id));
    if (e) out[id] = [e];
  }
  return out;
}

export function craftCost(recipeId, card) {
  const r = CRAFT.recipes[recipeId];
  if (!r) return null;
  return { dp: Math.round(r.dp * (CRAFT.rarityMult[card.rarity] ?? 1)), copies: CRAFT.copies };
}

// ------------------------------------------------------------------ custo e capacidade de deck
/**
 * Custo de cada carta (inspirado na "Deck Capacity" do Sacred Cards): cresce MAIS RÁPIDO que o poder,
 * então um monstro de 5000/5000 custa muito mais que dois de 2500/2500. A soma dos 30 tem de caber na
 * Capacidade de Deck, que sobe com a campanha. Isso cria a escolha "poucas bombas × deck equilibrado/tribal".
 */
export const COST = {
  enabled: true,
  /** custo de monstro = round(k × (poder/1000)^exp × (1 + kw × nº de keywords)) */
  k: 10,
  exp: 2,
  kw: 0.15,
  /** custo de magias/armadilhas por perfil */
  spell: { raigeki: 400, mind_control: 350, board_wipe: 250, reborn: 250, aoe_dmg: 160, debuff_all: 120, mill: 120, burn: 70, heal: 40, ritual: 80, trap_snipe: 90, trap_weaken: 50, field: 0 },
  equipPerAtk: 0.25, // equipamento: 25 de custo por 100 de ATK
};

export function cardCost(card) {
  if (!card) return 0;
  if (card.isMonster) {
    const base = COST.k * (card.power / 1000) ** COST.exp;
    return Math.round(base * (1 + COST.kw * (card.effects?.length || 0)));
  }
  const p = card.spellProfile || {};
  if (p.kind === "equip") return Math.round((p.atkBonus || 300) * COST.equipPerAtk);
  if (p.kind === "aoe_dmg" && (p.dmg || 0) >= 900) return 300; // Mirror Force
  return COST.spell[p.kind] ?? 80;
}

export function deckCost(ids, byId) {
  return ids.reduce((s, id) => s + cardCost(byId.get(id)), 0);
}

/**
 * Capacidade de Deck pelo progresso: cada duelista vencido na campanha +500, cada fase do Torneio Infinito +300.
 * `cleared` = fases vencidas (maxUnlockedWave − 1). Infinity quando a regra está desligada.
 */
export const CAPACITY = { base: 1500, perCampaignWave: 500, perInfiniteWave: 300, max: 16000 };

export function deckCapacity(cleared, campaignLength = 13) {
  if (!COST.enabled) return Infinity;
  const c = Math.max(0, cleared | 0);
  const camp = Math.min(c, campaignLength);
  const inf = Math.max(0, c - campaignLength);
  return Math.min(CAPACITY.max, CAPACITY.base + camp * CAPACITY.perCampaignWave + inf * CAPACITY.perInfiniteWave);
}
