/**
 * Carregamento e normalização das 900 cartas de cards.json,
 * sistema elemental, gerador de deck inicial, boosters e ondas de duelistas.
 */

import { getCardEffects } from "./effectsData.js";
import { RELIC_ORDER } from "./relicsData.js";
import { maxCopies, registerSpellIds, starMultiplier } from "./rulesData.js";
import { FIELD_DEFS, FIELD_RULES, NEW_FIELD_IDS, fieldMatch, levelMult } from "./fieldsData.js";
import { isGearId, autoGear, gearTotal } from "./gearData.js";
import { BASE_DUELISTS, challengeConfig, challengeInfo, legacyWaveToKey } from "./duelistsData.js";

export const ELEMENT_INFO = {
  Fire: { key: "Fire", label: "Fogo", icon: "🔥", img: "ui/icons/attr-fire.png", css: "el-fire" },
  Wind: { key: "Wind", label: "Vento", icon: "🌪️", img: "ui/icons/attr-wind.png", css: "el-wind" },
  Earth: { key: "Earth", label: "Terra", icon: "🪨", img: "ui/icons/attr-earth.png", css: "el-earth" },
  Thunder: { key: "Thunder", label: "Trovão", icon: "⚡", img: "ui/icons/attr-thunder.png", css: "el-thunder" },
  Water: { key: "Water", label: "Água", icon: "💧", img: "ui/icons/attr-water.png", css: "el-water" },
  Light: { key: "Light", label: "Luz", icon: "☀️", img: "ui/icons/attr-light.png", css: "el-light" },
  Dark: { key: "Dark", label: "Trevas", icon: "🌑", img: "ui/icons/attr-dark.png", css: "el-dark" },
  // só magias/armadilhas (monstro nunca é Neutro)
  Neutral: { key: "Neutral", label: "Neutro", icon: "✨", img: "ui/icons/attr-spell.png", css: "el-neutral" },
};

/** Luz × Trevas: opostos sem ciclo. No confronto direto, quem tem mais ATK ataca primeiro. */
export const ELEMENT_OPPOSED = { Light: "Dark", Dark: "Light" };
export function isOpposed(a, b) {
  return Boolean(a && ELEMENT_OPPOSED[a] === b);
}

/** Ícones pixel art (16×16, ui/icons) para os painéis de info. */
export function elementIcon(element, title = true) {
  const info = ELEMENT_INFO[element] || ELEMENT_INFO.Neutral;
  return `<img class="px-icon" src="${info.img}" alt="${info.label}"${title ? ` title="${info.label}"` : ""} draggable="false" />`;
}
export function typeIcon(monsterType) {
  if (!monsterType) return "";
  const file = monsterType.toLowerCase().replace(/ /g, "-");
  return `<img class="px-icon" src="ui/icons/type-${file}.png" alt="${TYPE_PT[monsterType] || monsterType}" title="${TYPE_PT[monsterType] || monsterType}" draggable="false" />`;
}
const SPELL_SUBTYPE_ICON = { equip: "equip", field: "field", ritual: "ritual" };
/** Ícone da categoria (Magia/Armadilha) e, quando existe, do subtipo (Equipamento, Campo, Ritual). */
export function categoryIcon(card) {
  if (card.isMonster) return elementIcon(card.element);
  const cat = card.category === "Trap" ? ["trap", "Armadilha"] : ["spell", "Magia"];
  const sub = SPELL_SUBTYPE_ICON[card.spellProfile?.kind];
  return `<img class="px-icon" src="ui/icons/attr-${cat[0]}.png" alt="${cat[1]}" title="${cat[1]}" draggable="false" />${sub ? `<img class="px-icon" src="ui/icons/st-${sub}.png" alt="" draggable="false" />` : ""}`;
}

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
  "Divine-Beast": "Divino",
};

/**
 * Raridades: derivadas do poder (ATK + HP) e do tipo de carta.
 * weight = peso relativo no sorteio "normal" de um slot de booster.
 */
/** `value`: preço sugerido (DP) ao anunciar no mercado. */
export const RARITY = {
  // cores = ícones N (cinza) / R (azul) / SR (dourado-laranja) / UR (azul + roxo) / SEC (prisma)
  common: { key: "common", label: "Comum", short: "N", order: 0, value: 15, color: "#a8a8b0" },
  rare: { key: "rare", label: "Rara", short: "R", order: 1, value: 40, color: "#2f8cff" },
  super: { key: "super", label: "Super Rara", short: "SR", order: 2, value: 120, color: "#ffa21a" },
  legend: { key: "legend", label: "Ultra Rara", short: "UR", order: 3, value: 400, color: "#b452f0" },
  secret: { key: "secret", label: "Secreta", short: "SEC", order: 4, value: 1500, color: "#ff5ab4" },
};
export const RARITY_ORDER = ["common", "rare", "super", "legend", "secret"];
/** SEC: monstros de ATK 4000+ (Deuses Egípcios e fusões extremas). */
export const SECRET_ATK = 4000;

/**
 * Boosters: cada slot sorteia uma raridade pelos pesos e depois uma carta dessa raridade.
 * O último slot respeita `guarantee` (raridade mínima). A garantia "pity" é global (save.pity).
 */
export const BOOSTER_PACKS = [
  {
    id: "starter_pack",
    name: "Cidade das Batalhas",
    tier: 1,
    icon: "📦",
    cost: 60,
    cardsPerPack: 5,
    weights: { common: 70, rare: 24, super: 5, legend: 1, secret: 0 },
    guarantee: "rare",
    desc: "5 cartas de todo o acervo. Uma Rara ou melhor garantida.",
  },
  {
    id: "duelist_pack",
    name: "Duelista Veterano",
    tier: 2,
    icon: "🔥",
    cost: 150,
    cardsPerPack: 5,
    weights: { common: 46, rare: 38, super: 13, legend: 3, secret: 0.15 },
    guarantee: "super",
    desc: "Mais monstros fortes. Uma Super Rara ou melhor garantida.",
  },
  {
    id: "legend_pack",
    name: "Cartas Sagradas",
    tier: 3,
    icon: "👑",
    cost: 360,
    cardsPerPack: 5,
    weights: { common: 20, rare: 42, super: 28, legend: 10, secret: 1.2 },
    guarantee: "legend",
    desc: "Elite do acervo. Uma Ultra Rara garantida e a melhor chance de Secreta.",
  },
];

/** Garantia acumulada entre pacotes: a cada N pacotes sem a raridade, ela vem com certeza. */
export const PITY_RULES = { super: 8, legend: 25 };

/** Duelistas, níveis e curva de dificuldade: fonte única em duelistsData.js. */
export const CAMPAIGN_LENGTH = BASE_DUELISTS.length;

/**
 * Magias de Campo (slot próprio, fora dos 30): bônus contínuo para os monstros DO DONO cujos tipos combinam.
 * Para criar um novo campo (ex.: um "Mundo Toon"), adicione aqui: boost (tipos), weaken (opcional), atk, hp.
 */
/** Campos: definidos em fieldsData.js (clássicos + 1 por Tipo + 1 por Atributo). Mantido como alias. */
export const FIELD_SPELLS = FIELD_DEFS;

/** Bônus do campo para um monstro (0/0 se não combina). */
export function fieldBonusFor(fieldCard, monsterCard) {
  const prof = fieldCard?.spellProfile;
  if (!prof || prof.kind !== "field" || !monsterCard?.isMonster) return { atk: 0, hp: 0 };
  const m = fieldMatch(FIELD_DEFS[fieldCard.id], monsterCard);
  return { atk: prof.atkBonus * m, hp: prof.hpBonus * m };
}

/** Melhor campo para uma lista de cartas (mais monstros beneficiados, menos prejudicados). */
/**
 * Melhor campo para uma lista de cartas: maior bônus total (ATK+HP somados nos monstros beneficiados,
 * já com o nível do campo). `score` = nº de monstros beneficiados (menos os prejudicados).
 */
export function bestFieldFor(deckCards, fieldCards, levelOf = () => 1) {
  let best = null;
  let bestValue = 0;
  for (const f of fieldCards) {
    const def = FIELD_DEFS[f.id];
    if (!def) continue;
    let score = 0;
    for (const c of deckCards) score += fieldMatch(def, c);
    const value = score * (def.atk + def.hp) * levelMult(levelOf(f.id));
    if (value > bestValue) {
      best = { card: f, score, value };
      bestValue = value;
    }
  }
  return best;
}

/**
 * Quem é o rival de um desafio (`slug:nível`, `inf:N` ou número de fase antigo):
 * { key, wave (= key, compatível), slug, portrait, monogram, name, title, color, level, label, reward, infinite, d }.
 * Não há mais emoji: o retrato vem de js/portraits.js pelo `portrait` (slug do atlas) ou o monograma.
 */
export function getDuelistInfo(challenge) {
  const key = typeof challenge === "number" ? legacyWaveToKey(challenge) : challenge;
  const info = challengeInfo(key);
  return { ...info, wave: info.key };
}

export function hasElementalAdvantage(attackerEl, defenderEl) {
  return Boolean(attackerEl && defenderEl && ELEMENT_BEATS[attackerEl] === defenderEl);
}

function fixCardName(name) {
  if (!name) return "Carta Desconhecida";
  const quoteCount = (name.match(/"/g) || []).length;
  if (quoteCount % 2 === 1) return `${name}"`;
  return name;
}

function mapElement(rawAlignment, monsterType, tcgAttribute) {
  switch (rawAlignment) {
    case "Light":
      return "Light";
    case "Dark":
    case "Fiend":
      return "Dark";
    case "Dreams":
      return tcgAttribute === "LIGHT" ? "Light" : "Dark";
    case "Divine":
      return tcgAttribute === "DARK" ? "Dark" : "Light";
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
      // sem alinhamento elemental: Luz ou Trevas pelo atributo do TCG (nunca Neutro)
      return tcgAttribute === "DARK" || monsterType === "Fiend" || monsterType === "Zombie" ? "Dark" : "Light";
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

  // 6. Magias de Campo (#330-#335 e #935+): não entram no deck; ficam no slot de Campo e já começam ativas.
  const field = FIELD_SPELLS[String(num).padStart(3, "0")];
  if (field) {
    const boostPt = [...field.boost.map((t) => TYPE_PT[t] || t), ...field.elements.map((e) => ELEMENT_INFO[e]?.label || e)].join(", ");
    const weakPt = (field.weaken || []).map((t) => TYPE_PT[t] || t).join(", ");
    return {
      kind: "field",
      badge: "🌍 CAMPO",
      vfx: "field",
      element: field.element,
      boost: field.boost,
      elements: field.elements,
      fieldKind: field.kind,
      weaken: field.weaken || [],
      atkBonus: field.atk,
      hpBonus: field.hp,
      summary: `Slot de Campo: ativo desde o início. ${boostPt} aliados +${field.atk} ATK / +${field.hp} HP no Nv1 (+${FIELD_RULES.perLevel * 100}% por nível)${weakPt ? `; ${weakPt} aliados -${field.atk} ATK / -${field.hp} HP` : ""}.`,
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

  // Força Espelho (#902): reflete o ataque em TODOS os inimigos
  if (n === "mirror force") {
    return {
      kind: "aoe_dmg",
      badge: "🪞 FORÇA ESPELHO",
      vfx: "light_swords",
      dmg: 900,
      summary: "Barreira espelhada devolve o ataque a TODOS os inimigos (-900 HP)!",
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

// cartas personalizadas (fora das 900 do GBA) com raridade escolhida à mão
const RARITY_OVERRIDE = {
  // campos novos: de Tipo = SR, de Atributo = SR (os clássicos seguem Raros)
  ...Object.fromEntries(NEW_FIELD_IDS.map((id) => [id, "super"])),
  "901": "legend", // Dogmatika Ecclesia
  "902": "legend", // Mirror Force
  "903": "secret", // Black Luster Soldier - Envoy of the Beginning
  "904": "secret", // Chaos Emperor Dragon - Envoy of the End
  "905": "legend", // Elemental HERO Flame Wingman
  "906": "super", // Cyber Dragon
  "908": "legend", // Stardust Dragon
  "909": "legend", // Red Dragon Archfiend
  "910": "legend", // Number 39: Utopia
  "911": "legend", // Galaxy-Eyes Photon Dragon
  "913": "secret", // Raidraptor - Ultimate Falcon
  "915": "legend", // Elemental HERO Divine Neos
  "924": "super", // Crystal Beast Sapphire Pegasus
  "925": "legend", // Crystal Beast Rainbow Dragon
  "933": "secret", // Valkyrie Sigrun (a mais forte das Valquírias)
  "962": "rare", // Rescue-ACE Air Lifter
  "963": "legend", // Rescue-ACE Arbitrator
  "964": "super", // Rescue-ACE Fire Attacker
  "965": "super", // Rescue-ACE Fire Engine
  "966": "common", // Rescue-ACE Hydrant
  "967": "rare", // Rescue-ACE Impulse
  "968": "rare", // Rescue-ACE Monitor
  "969": "legend", // Rescue-ACE Preventer
  "970": "rare", // Rescue-ACE Quick Attacker
  "971": "legend", // Rescue-ACE Turbulence
};

function computeRarity(card) {
  if (RARITY_OVERRIDE[card.id]) return RARITY_OVERRIDE[card.id];
  if (!card.isMonster) {
    const k = card.spellProfile?.kind;
    if (["raigeki", "board_wipe", "reborn", "mind_control"].includes(k)) return "legend";
    if (["aoe_dmg", "trap_snipe", "debuff_all"].includes(k)) return "super";
    if (["equip", "field", "ritual", "burn", "mill"].includes(k) && card.spellProfile?.atkBonus >= 700) return "super";
    return card.category === "Trap" || k === "heal" ? "common" : "rare";
  }
  if (card.atk >= SECRET_ATK) return "secret";
  let tier = card.power >= 4800 ? 3 : card.power >= 3800 ? 2 : card.power >= 2600 ? 1 : 0;
  if (card.effects.length > 0 && tier < 3) tier += 1;
  return RARITY_ORDER[Math.min(3, tier)];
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
    // O GBA trocou alguns tipos (Deuses viraram Guerreiro/Dragão/Máquina, Cyber Raider Guerreiro…).
    // Quando o TCG tem uma raça de monstro conhecida, ela vence; senão fica a do GBA.
    const tcgRace = ygo?.race && TYPE_PT[ygo.race] ? ygo.race : null;
    const monsterType = isMonster ? (tcgRace || sc.type || "Fiend") : null;
    const element = isMonster ? mapElement(sc.alignment, monsterType, ygo?.attribute) : "Neutral";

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
      tcgFrame: ygo?.frameType || ygo?.type || "",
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
    card.isField = spellProfile?.kind === "field";
    // Equipamentos de inventário (gearData.js): não entram no deck, ficam presos a um monstro na coleção
    card.isGear = !isMonster && isGearId(card.id);
    card.offDeck = card.isField || card.isGear;
    if (card.isGear) {
      spellProfile.badge = "🗡️ EQUIPAMENTO";
      spellProfile.summary = `Equipamento de inventário: equipe num monstro na coleção (+${spellProfile.atkBonus} ATK / +${spellProfile.hpBonus} HP ×1,6; ×1,5 se combinar). Não entra no deck.`;
    }
    card.rarity = computeRarity(card);
    card.rarityInfo = RARITY[card.rarity];

    list.push(card);
    byId.set(card.id, card);
  }

  // regra do jogo: cada Magia só 1 cópia por deck (rulesData.maxCopies)
  registerSpellIds(list.filter((c) => c.category === "Magic").map((c) => c.id));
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

  const elementsOrder = ["Fire", "Wind", "Earth", "Thunder", "Water", "Light", "Dark"];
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

  // 4 Magias icônicas iniciais (Bola de Fogo + 2 Curas + Monster Reborn!); a Legendary Sword vem como Equipamento
  const starterSpellIds = ["344", "339", "342", "895"];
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
export function createRng(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Deck e equipamento do rival de um desafio (`slug:nível`, `inf:N` ou número de fase antigo).
 * Regras em duelistsData.challengeConfig: janela de poder pela dificuldade, tema do duelista,
 * cartas-assinatura do nível (`aces`), campo, relíquias, equipamentos e bônus plano.
 * Determinístico por desafio (mesma chave = mesmo deck).
 */
export function getWaveConfig(challenge, cardList) {
  const cfg = challengeConfig(challenge);
  const rng = createRng(cfg.seed);
  const byId = new Map(cardList.map((c) => [c.id, c]));
  const monsters = cardList.filter((c) => c.isMonster);
  const spells = cardList.filter((c) => c.category === "Magic" && !c.offDeck);
  const traps = cardList.filter((c) => c.category === "Trap");
  const center = (cfg.minP + Math.min(cfg.maxP, 9000)) / 2;

  let tierMonsters = monsters.filter((c) => c.power >= cfg.minP && c.power <= cfg.maxP);
  if (tierMonsters.length < 15) {
    tierMonsters = monsters
      .slice()
      .sort((a, b) => Math.abs(a.power - center) - Math.abs(b.power - center))
      .slice(0, 40);
  }

  // Tema do duelista: até 13 a janela é a mesma das fases antigas; acima, o tema aceita cartas um pouco
  // mais fracas (o bônus plano compensa) para Plantas/Zumbis/etc. não virarem um deck genérico.
  const isThemed = (c) => (cfg.prefTypes.length > 0 && cfg.prefTypes.includes(c.monsterType)) || (cfg.prefEl && c.element === cfg.prefEl);
  const themedAll = monsters.filter(isThemed);
  let themed = cfg.d <= 13 ? tierMonsters.filter(isThemed) : themedAll.filter((c) => c.power >= cfg.minP * 0.7 && c.power <= cfg.maxP);
  if (cfg.d > 13 && themed.length < 8) themed = themedAll.slice().sort((a, b) => b.power - a.power).slice(0, 10);

  const deck = [];
  const counts = new Map();
  const push = (id) => {
    const cur = counts.get(id) || 0;
    if (!byId.get(id) || byId.get(id).offDeck || cur >= maxCopies(id) || deck.length >= 30) return false;
    deck.push(id);
    counts.set(id, cur + 1);
    return true;
  };
  const tryAdd = (pool, targetLen) => {
    let guard = 0;
    while (deck.length < targetLen && guard < 400 && pool.length > 0) {
      guard++;
      push(pool[Math.floor(rng() * pool.length)].id);
    }
  };

  // cartas-assinatura do nível + 14 temáticos + tier até 25 + magias + armadilhas = 30
  const nonMon = Math.max(0, Math.min(10, cfg.spells + cfg.traps));
  const monTarget = 30 - nonMon;
  for (const id of cfg.aces) push(id);
  if (themed.length > 0) tryAdd(themed, Math.max(deck.length, 14));
  tryAdd(tierMonsters, monTarget);
  tryAdd(spells, monTarget + cfg.spells);
  tryAdd(traps, 30);
  tryAdd(tierMonsters, 30);

  // Campo: o clássico do duelista; sem campo próprio, a partir do Nv2 o clássico que mais combina.
  // A IA usa só os 6 campos clássicos; o nível sobe com o nível do duelista.
  const fields = cardList.filter((c) => c.isField && FIELD_DEFS[c.id]?.kind === "classic");
  let fieldId = cfg.field || null;
  if (!fieldId && cfg.autoField) {
    const best = bestFieldFor(deck.map((id) => byId.get(id)), fields);
    if (best && best.score >= 6) fieldId = best.card.id;
  }

  // Relíquias do rival: as preferidas do duelista primeiro, o resto sorteado
  const relics = [];
  const pool = [...RELIC_ORDER];
  for (const id of cfg.relicPrefs) {
    if (relics.length >= cfg.relicPlan.count) break;
    if (pool.includes(id)) {
      pool.splice(pool.indexOf(id), 1);
      relics.push({ id, level: cfg.relicPlan.level });
    }
  }
  while (relics.length < cfg.relicPlan.count && pool.length) {
    const [id] = pool.splice(Math.floor(rng() * pool.length), 1);
    relics.push({ id, level: cfg.relicPlan.level });
  }

  return {
    wave: cfg.key,
    key: cfg.key,
    d: cfg.d,
    level: cfg.level,
    name: cfg.duelist.name,
    reward: cfg.reward,
    infiniteBonus: cfg.statBonus,
    deckIds: deck,
    fieldId,
    fieldLevel: fieldId ? cfg.fieldLevel : 1,
    relics,
    gear: aiGear(cfg.gearCount, deck, cardList, rng),
  };
}

// ==================== PODER DO DECK ====================

/**
 * Poder do deck = (soma de ATK + soma de HP[DEF]) dos monstros do deck ÷ 2, arredondado.
 * Usa os mesmos números que o motor põe em campo (createMonster): ATK/HP base × multiplicador de Estrela
 * + Equipamentos (gearTotal) + bônus plano por monstro. Magias/Armadilhas/Campo/Equipamentos contam 0 por enquanto.
 *
 * TODO(poder-magias): somar o que cada Magia/Armadilha/Campo/Equipamento adiciona de poder ao deck
 * (métrica por arquétipo de magia em spellProfile: dano em área, cura, cópias de equip, bônus de Campo…).
 *
 * @param {string[]} cardIds cartas do deck (ids)
 * @param {{byId:Map}|Map} cardDb banco (`{ byId }`) ou o próprio Map id → carta
 * @param {{stars?:object, gear?:object, bonusAtk?:number, bonusHp?:number}} opts
 *   stars/gear: Estrelas e Equipamentos do dono; bonusAtk/bonusHp: bônus fixo aplicado a TODO monstro (rival: `statBonus`).
 * @returns {{power:number, atk:number, hp:number, monsters:number, size:number}}
 */
export function deckPowerDetail(cardIds, cardDb, opts = {}) {
  const byId = cardDb?.byId || cardDb;
  const { stars = {}, gear = {}, bonusAtk = 0, bonusHp = 0 } = opts;
  let atk = 0;
  let hp = 0;
  let monsters = 0;
  for (const id of cardIds || []) {
    const c = byId.get(id);
    if (!c?.isMonster) continue;
    monsters++;
    const mult = starMultiplier(stars[id] || 1);
    const g = gear[id]?.length ? gearTotal(gear[id].filter((e) => byId.get(e)?.isGear), c, byId) : { atk: 0, hp: 0 };
    atk += Math.round(c.atk * mult) + g.atk + bonusAtk;
    hp += Math.round(c.hp * mult) + g.hp + bonusHp;
  }
  return { power: Math.round((atk + hp) / 2), atk, hp, monsters, size: (cardIds || []).length };
}

/** Só o número (ver `deckPowerDetail`). Função pura usada pela UI e pelas simulações. */
export function deckPower(cardIds, cardDb, opts = {}) {
  return deckPowerDetail(cardIds, cardDb, opts).power;
}

const challengePowerCache = new WeakMap();

/**
 * Poder do rival de um desafio: deck real de `getWaveConfig` + bônus plano do desafio (`statBonus` =
 * dificuldade/Infinito, somado a ATK e a HP de todo monstro) + Equipamentos da IA.
 * Fórmula: Σ (ATK base + gear + statBonus) + Σ (HP base + gear + statBonus), ÷ 2. Fora: Campo, Relíquias, Magias, Sinergia.
 */
export function challengePower(challenge, cardDb) {
  let cache = challengePowerCache.get(cardDb);
  if (!cache) challengePowerCache.set(cardDb, (cache = new Map()));
  const cfg = getWaveConfig(challenge, cardDb.list);
  if (cache.has(cfg.key)) return cache.get(cfg.key);
  const r = deckPowerDetail(cfg.deckIds, cardDb, { bonusAtk: cfg.infiniteBonus, bonusHp: cfg.infiniteBonus, gear: cfg.gear || {} });
  cache.set(cfg.key, r);
  return r;
}

/** Poder do deck do jogador (`save.deck`, Estrelas e Equipamentos do save). `incomplete` = menos de 30 cartas. */
export function playerPower(save, cardDb) {
  const r = deckPowerDetail(save.deck, cardDb, { stars: save.stars || {}, gear: save.gear || {} });
  return { ...r, incomplete: r.size < 30 };
}

/** Compatibilidade rival ÷ você: razão ≤0.85 fácil, ≤1.15 parelho, ≤1.4 difícil, acima brutal. */
export function powerMatchup(foePower, myPower) {
  if (!foePower || !myPower) return null;
  const ratio = foePower / myPower;
  const tier = ratio <= 0.85 ? "easy" : ratio <= 1.15 ? "even" : ratio <= 1.4 ? "hard" : "brutal";
  const label = { easy: "fácil", even: "parelho", hard: "difícil", brutal: "brutal" }[tier];
  const icon = { easy: "▼", even: "◆", hard: "▲", brutal: "☠" }[tier];
  return { ratio, tier, label, icon };
}

/** 38400 → "38.4k"; abaixo de 1000 inteiro. */
export function formatPower(n) {
  if (n < 1000) return String(Math.round(n));
  if (n < 100000) return `${(n / 1000).toFixed(1)}k`;
  return `${Math.round(n / 1000)}k`;
}

/**
 * Equipamentos da IA: quantidade pela dificuldade (duelistsData.gearCountFor).
 * Sorteados entre as Equip Spells e distribuídos com autoGear (slots de ★1: 1 por monstro).
 */
function aiGear(n, deck, cardList, rng) {
  if (!n) return {};
  const pool = cardList.filter((c) => c.isGear);
  const owned = {};
  for (let i = 0; i < n; i++) {
    const c = pool[Math.floor(rng() * pool.length)];
    owned[c.id] = (owned[c.id] || 0) + 1;
  }
  const byId = new Map(cardList.map((c) => [c.id, c]));
  return autoGear(deck, owned, byId);
}

/**
 * Abre um booster aplicando pesos de raridade, garantia do último slot e "pity" global.
 * @param {object} pack config de BOOSTER_PACKS
 * @param {object[]} cardList lista completa
 * @param {{super:number, legend:number}} pity pacotes desde a última SR+/UR (é atualizado e devolvido)
 * @param {() => number} rng gerador [0,1)
 */
export function openBoosterPack(pack, cardList, pity = { super: 0, legend: 0 }, rng = Math.random) {
  const byRarity = {};
  for (const r of RARITY_ORDER) byRarity[r] = [];
  for (const c of cardList) byRarity[c.rarity].push(c);

  const rollRarity = () => {
    const total = RARITY_ORDER.reduce((acc, r) => acc + (pack.weights[r] || 0), 0);
    let x = rng() * total;
    for (const r of RARITY_ORDER) {
      x -= pack.weights[r] || 0;
      if (x < 0) return r;
    }
    return "common";
  };
  const pick = (r) => {
    const pool = byRarity[r].length ? byRarity[r] : cardList;
    return pool[Math.floor(rng() * pool.length)];
  };
  const atLeast = (r, min) => (RARITY[r].order >= RARITY[min].order ? r : min);

  const nextPity = { super: (pity.super || 0) + 1, legend: (pity.legend || 0) + 1 };
  let forced = null;
  if (nextPity.legend >= PITY_RULES.legend) forced = "legend";
  else if (nextPity.super >= PITY_RULES.super) forced = "super";

  const rarities = [];
  for (let i = 0; i < pack.cardsPerPack; i++) rarities.push(rollRarity());
  const last = rarities.length - 1;
  rarities[last] = atLeast(rarities[last], pack.guarantee || "common");
  let pityTriggered = null;
  if (forced && !rarities.some((r) => RARITY[r].order >= RARITY[forced].order)) {
    rarities[last] = forced;
    pityTriggered = forced;
  }

  const cards = rarities.map(pick);
  if (cards.some((c) => c.rarityInfo.order >= RARITY.legend.order)) {
    nextPity.legend = 0;
    nextPity.super = 0;
  } else if (cards.some((c) => c.rarity === "super")) {
    nextPity.super = 0;
  }
  // Ordena para a revelação terminar na melhor carta (antecipação crescente)
  cards.sort((a, b) => a.rarityInfo.order - b.rarityInfo.order);
  return { cards, pity: nextPity, pityTriggered };
}

/**
 * Monta automaticamente o melhor deck possível com a coleção (máx. 3 cópias, 30 cartas).
 * Heurística: ~24 monstros mais fortes (efeitos valem um bônus) + até 6 melhores magias/armadilhas,
 * favorecendo o Tipo mais frequente entre os candidatos para ativar Sinergia.
 * @param {Record<string, number>} collection id -> quantidade possuída
 * @param {Map<string, object>} byId
 */
export function autoBuildDeck(collection, byId) {
  const owned = Object.entries(collection)
    .map(([id, qty]) => ({ card: byId.get(id), qty: Math.min(maxCopies(id), qty) }))
    .filter((o) => o.card && o.qty > 0);

  const monsterScore = (c) => c.power + (c.effects.length ? 450 : 0);
  const monsters = owned.filter((o) => o.card.isMonster).sort((a, b) => monsterScore(b.card) - monsterScore(a.card));

  // Tipo dominante entre os 30 melhores candidatos
  const typeCount = new Map();
  for (const o of monsters.slice(0, 30)) typeCount.set(o.card.monsterType, (typeCount.get(o.card.monsterType) || 0) + o.qty);
  const topType = [...typeCount.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] || null;
  const scoreWithSyn = (c) => monsterScore(c) + (c.monsterType === topType ? 350 : 0);
  monsters.sort((a, b) => scoreWithSyn(b.card) - scoreWithSyn(a.card));

  const spellScore = (c) => c.rarityInfo.order * 1000 + (c.spellProfile?.atkBonus || c.spellProfile?.dmg || c.spellProfile?.power || 300);
  const spells = owned.filter((o) => !o.card.isMonster && !o.card.offDeck).sort((a, b) => spellScore(b.card) - spellScore(a.card));

  const deck = [];
  const add = (list, limit) => {
    for (const o of list) {
      for (let i = 0; i < o.qty && deck.length < limit; i++) deck.push(o.card.id);
      if (deck.length >= limit) break;
    }
  };
  add(spells.map((o) => ({ ...o, qty: Math.min(o.qty, 2) })), 6);
  add(monsters, 30);
  if (deck.length < 30) {
    const counts = {};
    deck.forEach((id) => (counts[id] = (counts[id] || 0) + 1));
    for (const o of spells) {
      while ((counts[o.card.id] || 0) < o.qty && deck.length < 30) {
        deck.push(o.card.id);
        counts[o.card.id] = (counts[o.card.id] || 0) + 1;
      }
    }
  }
  return deck.length === 30 ? deck : null;
}

/** Escolhe o campo da coleção que mais beneficia o deck (ou null). */
export function autoPickField(deckIds, collection, byId, levelOf = () => 1) {
  const fields = Object.keys(collection).map((id) => byId.get(id)).filter((c) => c?.isField);
  const best = bestFieldFor(deckIds.map((id) => byId.get(id)).filter(Boolean), fields, levelOf);
  return best ? best.card.id : null;
}
