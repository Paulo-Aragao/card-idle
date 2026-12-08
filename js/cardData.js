/**
 * Carregamento e normalização das 900 cartas de cards.json,
 * sistema elemental, gerador de deck inicial, boosters e ondas de duelistas.
 */

import { getCardEffects } from "./effectsData.js";

export const ELEMENT_INFO = {
  Fire: { key: "Fire", label: "Fogo", icon: "🔥", css: "el-fire" },
  Wind: { key: "Wind", label: "Vento", icon: "🌪️", css: "el-wind" },
  Earth: { key: "Earth", label: "Terra", icon: "🪨", css: "el-earth" },
  Thunder: { key: "Thunder", label: "Trovão", icon: "⚡", css: "el-thunder" },
  Water: { key: "Water", label: "Água", icon: "💧", css: "el-water" },
  Neutral: { key: "Neutral", label: "Neutro", icon: "✨", css: "el-neutral" },
};

// Ciclo elemental: Fogo > Vento > Terra > Trovão > Água > Fogo
export const ELEMENT_BEATS = {
  Fire: "Wind",
  Wind: "Earth",
  Earth: "Thunder",
  Thunder: "Water",
  Water: "Fire",
};

export const TYPE_PT = {
  Dragon: "Dragão",
  Spellcaster: "Mago",
  Warrior: "Guerreiro",
  Fiend: "Demônio",
  Zombie: "Zumbi",
  Machine: "Máquina",
  Aqua: "Aqua",
  Pyro: "Piro",
  Rock: "Rocha",
  "Winged Beast": "Besta Alada",
  Plant: "Planta",
  Insect: "Inseto",
  Thunder: "Trovão",
  Dinosaur: "Dinossauro",
  Beast: "Besta",
  "Beast-Warrior": "Besta-Guerreira",
  Fairy: "Fada",
  Fish: "Peixe",
  "Sea Serpent": "Serpente Marinha",
  Reptile: "Réptil",
};

export const BOOSTER_PACKS = [
  {
    id: "starter_pack",
    name: "Pacote Cidade das Batalhas",
    tierClass: "pack-tier-1",
    icon: "📦",
    cost: 40,
    cardsPerPack: 5,
    desc: "5 cartas aleatórias entre todas as 900 cartas. Ideal para completar a Card Dex.",
    minPowerGuaranteed: 0,
    powerBias: 0,
  },
  {
    id: "duelist_pack",
    name: "Pacote Duelista Veterano",
    tierClass: "pack-tier-2",
    icon: "🔥",
    cost: 95,
    cardsPerPack: 5,
    desc: "5 cartas com chance aumentada de monstros fortes (1 carta 2200+ poder garantida).",
    minPowerGuaranteed: 2200,
    powerBias: 0.35,
  },
  {
    id: "legend_pack",
    name: "Pacote Cartas Sagradas",
    tierClass: "pack-tier-3",
    icon: "👑",
    cost: 220,
    cardsPerPack: 5,
    desc: "5 cartas de elite com 1 monstro lendário (3600+ poder) garantido!",
    minPowerGuaranteed: 3600,
    powerBias: 0.7,
  },
];

const DUELIST_WAVES = [
  { name: "Tristan Taylor", minP: 450, maxP: 1100, prefTypes: ["Warrior", "Beast"], prefEl: null, reward: 45 },
  { name: "Téa Gardner", minP: 850, maxP: 1550, prefTypes: ["Fairy", "Spellcaster"], prefEl: null, reward: 65 },
  { name: "Joey Wheeler", minP: 1200, maxP: 2100, prefTypes: ["Warrior", "Beast-Warrior", "Dragon"], prefEl: "Fire", reward: 85 },
  { name: "Weevil Underwood", minP: 1500, maxP: 2500, prefTypes: ["Insect", "Plant"], prefEl: "Earth", reward: 110 },
  { name: "Rex Raptor", minP: 1600, maxP: 2850, prefTypes: ["Dinosaur", "Dragon"], prefEl: "Earth", reward: 130 },
  { name: "Mako Tsunami", minP: 1900, maxP: 3150, prefTypes: ["Fish", "Aqua", "Sea Serpent"], prefEl: "Water", reward: 160 },
  { name: "Mai Valentine", minP: 2200, maxP: 3500, prefTypes: ["Winged Beast"], prefEl: "Wind", reward: 195 },
  { name: "Espa Roba", minP: 2500, maxP: 3850, prefTypes: ["Machine", "Thunder"], prefEl: "Thunder", reward: 235 },
  { name: "Bandit Keith", minP: 2800, maxP: 4200, prefTypes: ["Machine", "Fiend"], prefEl: "Fire", reward: 280 },
  { name: "Maximillion Pegasus", minP: 3100, maxP: 4700, prefTypes: ["Spellcaster", "Fairy", "Fiend"], prefEl: null, reward: 340 },
  { name: "Seto Kaiba", minP: 3500, maxP: 5600, prefTypes: ["Dragon", "Machine"], prefEl: "Thunder", reward: 420 },
  { name: "Yami Yugi", minP: 3800, maxP: 6200, prefTypes: ["Spellcaster", "Warrior", "Fiend"], prefEl: null, reward: 520 },
  { name: "Marik Ishtar", minP: 4200, maxP: 9999, prefTypes: ["Fiend", "Pyro", "Dragon"], prefEl: "Fire", reward: 650 },
];

export function hasElementalAdvantage(attackerEl, defenderEl) {
  return Boolean(attackerEl && defenderEl && ELEMENT_BEATS[attackerEl] === defenderEl);
}

function fixCardName(name) {
  if (!name) return "Carta Desconhecida";
  const quoteCount = (name.match(/"/g) || []).length;
  if (quoteCount % 2 === 1) return `${name}"`;
  return name;
}

function mapElement(rawAlignment, monsterType) {
  switch (rawAlignment) {
    case "Fire":
      return "Fire";
    case "Wind":
      return "Wind";
    case "Earth":
    case "Forest":
      return "Earth";
    case "Thunder":
      return "Thunder";
    case "Water":
      return "Water";
    default:
      if (monsterType === "Thunder") return "Thunder";
      return "Neutral";
  }
}

function classifySpellOrTrap(id, name, rawCat) {
  const n = (name || "").toLowerCase();
  const num = Number(id);

  // 1. Raigeki — Trovão destrói/electrocuta TODOS os inimigos
  if (num === 337 || n === "raigeki") {
    return {
      kind: "raigeki",
      badge: "⚡ RAIGEKI",
      vfx: "raigeki",
      summary: "Raios atingem TODOS os inimigos (-1400 HP)!",
      power: 1400,
    };
  }

  // 2. Dark Hole / Final Destiny / Torrential Tribute — Board wipe dramático
  if (num === 336 || num === 893 || num === 897) {
    const isWater = num === 897;
    return {
      kind: "board_wipe",
      badge: isWater ? "🌊 TORRENTE" : "🕳️ BURACO NEGRO",
      vfx: isWater ? "tsunami" : "dark_hole",
      summary: isWater
        ? "Onda gigante devasta o campo (-1100 HP inimigos / -500 aliados)!"
        : "Vórtice negro suga o campo (-1200 HP inimigos / -550 aliados)!",
      enemyDmg: isWater ? 1100 : 1200,
      allyDmg: isWater ? 500 : 550,
    };
  }

  // 3. Monster Reborn — Ressuscita o monstro MAIS FORTE do Cemitério!
  if (num === 895 || n.includes("monster reborn")) {
    return {
      kind: "reborn",
      badge: "✝️ REVIVER",
      vfx: "reborn",
      summary: "Ressuscita o monstro mais forte do Cemitério!",
    };
  }

  // 4. Change of Heart / Brain Control — Controle Mental!
  if (num === 784 || num === 781) {
    return {
      kind: "mind_control",
      badge: "💜 CONTROLE",
      vfx: "mind_control",
      summary: "Toma o controle do monstro inimigo mais forte!",
    };
  }

  // 5. Equip Spells clássicas (#301-#328 exceto #318/#320/#329, mais #651, #654, #657, #658, #668, #900)
  const equipNums = new Set([651, 654, 657, 658, 668, 900]);
  if ((num >= 301 && num <= 328 && num !== 318 && num !== 320) || equipNums.has(num)) {
    let atkBonus = 400;
    let hpBonus = 200;
    if (num === 304 || num === 900) { atkBonus = 700; hpBonus = 200; } // Axe of Despair / 7 Completed
    else if (num === 657) { atkBonus = 800; hpBonus = 300; } // Megamorph
    else if (num === 658 || num === 314) { atkBonus = 500; hpBonus = 400; } // Metalmorph / Horn of Unicorn
    return {
      kind: "equip",
      badge: "🗡️ EQUIPAR",
      vfx: "equip",
      atkBonus,
      hpBonus,
      summary: `Equipa em um aliado (+${atkBonus} ATK / +${hpBonus} HP)!`,
    };
  }

  // 6. Field Spells (#330-#335: Forest, Wasteland, Mountain, Sogen, Umi, Yami)
  if (num >= 330 && num <= 335) {
    const fieldElements = { 330: "Earth", 331: "Earth", 332: "Wind", 333: "Earth", 334: "Water", 335: "Neutral" };
    return {
      kind: "field",
      badge: "🌍 CAMPO",
      vfx: "field",
      element: fieldElements[num] || "Neutral",
      atkBonus: 250,
      hpBonus: 250,
      summary: "Energia de Campo fortalece TODOS os aliados (+250 ATK/HP)!",
    };
  }

  // 7. Heal Spells (#338-#342: Mooyan Curry até Dian Keto)
  if (num >= 338 && num <= 342) {
    const healMap = { 338: 350, 339: 500, 340: 600, 341: 750, 342: 950 };
    const heal = healMap[num] || 500;
    return {
      kind: "heal",
      badge: "💚 CURA",
      vfx: "heal",
      heal,
      summary: `Restaura +${heal} HP de todos os monstros aliados!`,
    };
  }

  // 8. Burn / Fireball Spells (#343-#347: Sparks, Hinotama, Final Flame, Ookazi, Tremendous Fire)
  if (num >= 343 && num <= 347) {
    const dmgMap = { 343: 350, 344: 500, 345: 600, 346: 700, 347: 850 };
    const dmg = dmgMap[num] || 500;
    return {
      kind: "burn",
      badge: "🔥 DANO",
      vfx: "fireball",
      dmg,
      summary: `Lança bola de fogo (-${dmg} HP no inimigo mais forte)!`,
    };
  }

  // 9. Pot of Greed / Mill Spells (#788, #789, #790, #896)
  if ([788, 789, 790, 896].includes(num)) {
    return {
      kind: "mill",
      badge: "🏺 POT / MILL",
      vfx: "mill",
      millCount: num === 789 ? 2 : 1,
      summary: num === 789
        ? "Descarta 2 cartas do deck inimigo e dá +250 ATK a um aliado!"
        : "Drena 1 carta do deck inimigo e dá +250 ATK a um aliado!",
    };
  }

  // 10. Selos / Luz / Debuff em área (#348 Swords of Revealing Light, #349, #661 Crush Card, #669, #870, #891, #899)
  if ([348, 349, 661, 669, 870, 891, 899].includes(num)) {
    const debuff = num === 661 ? 550 : 350;
    return {
      kind: "debuff_all",
      badge: num === 348 ? "⚔️ ESPADAS DE LUZ" : "🕸️ SELO",
      vfx: num === 348 ? "light_swords" : "trap_wave",
      debuff,
      summary: `Reduz -${debuff} ATK de TODOS os monstros inimigos!`,
    };
  }

  // 11. Magias de destruição em massa / vento / ácido (#653, #660, #662, #663, #664, #672, #786, #787, #894)
  if ([653, 660, 662, 663, 664, 672, 786, 787, 894].includes(num)) {
    const isWind = num === 672 || num === 894;
    return {
      kind: "aoe_dmg",
      badge: isWind ? "🌪️ TEMPESTADE" : "☢️ EXPURGO",
      vfx: isWind ? "wind_storm" : "acid_rain",
      dmg: 550,
      summary: "Rajada atinge TODOS os monstros inimigos (-550 HP)!",
    };
  }

  // 12. Rituais (#665-#700, #722, #783) — Bênção Ritual (ou revive do GY se vazio!)
  if (rawCat === "Ritual") {
    return {
      kind: "ritual",
      badge: "🔮 RITUAL",
      vfx: "ritual",
      atkBonus: 400,
      hpBonus: 400,
      summary: "Ritual Sagrado fortalece aliado (+400 ATK/HP) ou revive do GY!",
    };
  }

  // 13. Armadilhas de abate/emboscada (#681-#690, etc.)
  if (rawCat === "Trap") {
    const isKillTrap = [685, 686, 683, 684].includes(num);
    return {
      kind: isKillTrap ? "trap_snipe" : "trap_weaken",
      badge: isKillTrap ? "💥 ARMADILHA" : "🪤 EMBOSCADA",
      vfx: isKillTrap ? "trap_snipe" : "trap_wave",
      dmg: isKillTrap ? 750 : 250,
      debuff: isKillTrap ? 0 : 400,
      summary: isKillTrap
        ? "Armadilha explode sob o inimigo mais forte (-750 HP)!"
        : "Armadilha reduz -400 ATK e causa 250 de dano!",
    };
  }

  // Fallback genérico para demais magias
  return {
    kind: "equip",
    badge: "✨ MAGIA",
    vfx: "equip",
    atkBonus: 350,
    hpBonus: 150,
    summary: "Energia mágica equipa um aliado (+350 ATK / +150 HP)!",
  };
}

export async function loadCardDatabase() {
  const response = await fetch("./cards.json");
  if (!response.ok) {
    throw new Error(`Falha ao carregar cards.json (HTTP ${response.status})`);
  }
  const raw = await response.json();
  const list = [];
  const byId = new Map();

  for (const entry of raw.cards) {
    const sc = entry.sacred_cards || {};
    const ygo = entry.ygoprodeck || null;
    const rawCat = sc.card_type || "Monster";
    const isMonster = rawCat === "Monster";
    const category = isMonster ? "Monster" : rawCat === "Trap" ? "Trap" : "Magic";
    const isRitualSpell = rawCat === "Ritual";

    const atk = isMonster ? (sc.atk ?? ygo?.atk ?? 0) : 0;
    const rawDef = isMonster ? (sc.def ?? ygo?.def ?? 0) : 0;
    // Monstros com DEF 0 (ex.: Armored Zombie, Relinquished) recebem HP mínimo funcional
    const hp = isMonster ? (rawDef > 0 ? rawDef : Math.max(300, Math.floor(atk / 2))) : 0;
    const monsterType = isMonster ? (sc.type || ygo?.race || "Fiend") : null;
    const element = isMonster ? mapElement(sc.alignment, monsterType) : "Neutral";

    const spellProfile = isMonster ? null : classifySpellOrTrap(entry.tsc_id, ygo?.name || entry.tsc_name, rawCat);
    const effects = isMonster ? getCardEffects(entry.tsc_id) : [];

    const card = {
      id: entry.tsc_id,
      number: entry.tsc_number,
      name: fixCardName(ygo?.name || entry.tsc_name),
      tscName: fixCardName(entry.tsc_name),
      image: entry.pixelart_image || `cards/${entry.tsc_id}.png`,
      category,
      rawCardType: rawCat,
      isMonster,
      isRitualSpell,
      isGameOnly: Boolean(entry.is_game_only),
      spellProfile,
      effects,
      atk,
      def: rawDef,
      hp,
      level: sc.level ?? ygo?.level ?? 0,
      monsterType,
      monsterTypePt: monsterType ? (TYPE_PT[monsterType] || monsterType) : null,
      rawAlignment: sc.alignment || null,
      element,
      elementInfo: ELEMENT_INFO[element],
      deckCost: sc.deck_cost ?? 0,
      desc:
        ygo?.desc ||
        (isMonster
          ? `Carta exclusiva de Yu-Gi-Oh! The Sacred Cards (GBA). Tipo ${monsterType || "Desconhecido"}, Alinhamento ${sc.alignment || "Neutro"}.`
          : `Carta ${category === "Trap" ? "Armadilha" : "Mágica"} exclusiva de Yu-Gi-Oh! The Sacred Cards (GBA).`),
      ygoprodeckUrl: ygo?.ygoprodeck_url || null,
      power: isMonster ? atk + hp : 1000,
    };

    list.push(card);
    byId.set(card.id, card);
  }

  return { list, byId, metadata: raw.metadata };
}

/**
 * Gera um deck inicial balanceado de 30 cartas fracas (máx. 3 cópias)
 * com variedade elemental + 4 magias + 2 armadilhas.
 */
export function buildStarterDeck(cardList) {
  const weakMonsters = cardList
    .filter((c) => c.isMonster && c.atk >= 500 && c.atk <= 950 && c.hp >= 500 && c.hp <= 1100 && c.power >= 1050 && c.power <= 1450)
    .sort((a, b) => a.power - b.power);

  const elementsOrder = ["Fire", "Wind", "Earth", "Thunder", "Water", "Neutral"];
  const picked = [];
  const counts = new Map();

  const addCopies = (card, qty) => {
    for (let i = 0; i < qty; i++) {
      if (picked.length >= 30) break;
      const cur = counts.get(card.id) || 0;
      if (cur < 3) {
        picked.push(card.id);
        counts.set(card.id, cur + 1);
      }
    }
  };

  // 5 monstros iniciais com Keywords para testar imediatamente:
  // Kuriboh (Sobrevida), Man-Eater Bug (Toque Mortífero), White Magical Hat (Perfurante 1),
  // Mystic Lamp (Ataque Direto), Sangan (Recrutar Demônio)
  const starterKeywordIds = ["058", "501", "114", "387", "048"];
  for (const kid of starterKeywordIds) {
    const kc = cardList.find((c) => c.id === kid);
    if (kc) addCopies(kc, 1);
  }

  // Garante pelo menos 2 Demônios iniciais para o Recrutar do Sangan ter alvos
  const weakFiends = weakMonsters.filter((c) => c.monsterType === "Fiend" && !counts.has(c.id));
  for (const f of weakFiends.slice(0, 2)) addCopies(f, 2);

  // Completa até 24 monstros variando elementos
  for (const el of elementsOrder) {
    const candidates = weakMonsters.filter((c) => c.element === el && !counts.has(c.id));
    for (const card of candidates.slice(0, 2)) {
      if (picked.length >= 24) break;
      addCopies(card, 2);
    }
  }

  // Completa até 24 monstros caso algum elemento tenha menos candidatos
  for (const card of weakMonsters) {
    if (picked.length >= 24) break;
    if (!counts.has(card.id)) addCopies(card, 2);
  }

  // 4 Magias icônicas iniciais (Equipar + Bola de Fogo + Cura + Monster Reborn!)
  const starterSpellIds = ["301", "344", "339", "895"];
  for (const sid of starterSpellIds) {
    const sp = cardList.find((c) => c.id === sid);
    if (sp) addCopies(sp, 1);
  }

  // 2 Armadilhas clássicas iniciais (Acid Trap Hole + Widespread Ruin)
  const starterTrapIds = ["685", "686"];
  for (const tid of starterTrapIds) {
    const tr = cardList.find((c) => c.id === tid);
    if (tr) addCopies(tr, 1);
  }

  // Garante exatamente 30 cartas
  for (const card of weakMonsters) {
    if (picked.length >= 30) break;
    addCopies(card, 1);
  }

  return picked.slice(0, 30);
}

// PRNG determinístico simples (Mulberry32) para decks consistentes por fase
function createRng(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function getWaveConfig(waveNumber, cardList) {
  const wave = Math.max(1, Math.floor(waveNumber));
  let cfg;
  let infiniteBonus = 0;

  if (wave <= DUELIST_WAVES.length) {
    cfg = DUELIST_WAVES[wave - 1];
  } else {
    const extra = wave - DUELIST_WAVES.length;
    infiniteBonus = extra * 150;
    cfg = {
      name: `Torneio Infinito Nv.${extra}`,
      minP: 4500,
      maxP: 99999,
      prefTypes: [],
      prefEl: null,
      reward: 650 + extra * 140,
    };
  }

  const rng = createRng(wave * 7919 + 1337);
  const monsters = cardList.filter((c) => c.isMonster);
  const spells = cardList.filter((c) => c.category === "Magic");
  const traps = cardList.filter((c) => c.category === "Trap");

  let tierMonsters = monsters.filter((c) => c.power >= cfg.minP && c.power <= cfg.maxP);
  if (tierMonsters.length < 15) {
    tierMonsters = monsters
      .slice()
      .sort((a, b) => Math.abs(a.power - (cfg.minP + cfg.maxP) / 2) - Math.abs(b.power - (cfg.minP + cfg.maxP) / 2))
      .slice(0, 40);
  }

  // Prioriza tipos/elementos temáticos do duelista
  const themed = tierMonsters.filter(
    (c) =>
      (cfg.prefTypes.length > 0 && cfg.prefTypes.includes(c.monsterType)) ||
      (cfg.prefEl && c.element === cfg.prefEl)
  );

  const deck = [];
  const counts = new Map();
  const tryAdd = (pool, targetLen) => {
    let guard = 0;
    while (deck.length < targetLen && guard < 400 && pool.length > 0) {
      guard++;
      const c = pool[Math.floor(rng() * pool.length)];
      const cur = counts.get(c.id) || 0;
      if (cur < 3) {
        deck.push(c.id);
        counts.set(c.id, cur + 1);
      }
    }
  };

  // 14 monstros temáticos + 11 do tier + 3 magias + 2 armadilhas = 30
  if (themed.length > 0) tryAdd(themed, 14);
  tryAdd(tierMonsters, 25);
  tryAdd(spells, 28);
  tryAdd(traps, 30);
  tryAdd(tierMonsters, 30);

  return {
    wave,
    name: cfg.name,
    reward: cfg.reward,
    infiniteBonus,
    deckIds: deck,
  };
}

export function openBoosterPack(packConfig, cardList) {
  const results = [];
  const monsters = cardList.filter((c) => c.isMonster);

  for (let i = 0; i < packConfig.cardsPerPack; i++) {
    // Última carta do pacote garante o poder mínimo configurado
    if (i === packConfig.cardsPerPack - 1 && packConfig.minPowerGuaranteed > 0) {
      const pool = monsters.filter((c) => c.power >= packConfig.minPowerGuaranteed);
      const chosen = pool[Math.floor(Math.random() * pool.length)] || cardList[0];
      results.push(chosen);
      continue;
    }

    if (packConfig.powerBias > 0 && Math.random() < packConfig.powerBias) {
      const strongPool = cardList.filter((c) => !c.isMonster || c.power >= 1800);
      results.push(strongPool[Math.floor(Math.random() * strongPool.length)]);
    } else {
      results.push(cardList[Math.floor(Math.random() * cardList.length)]);
    }
  }

  return results;
}
