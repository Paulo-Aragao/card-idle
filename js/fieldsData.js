/**
 * Magias de Campo — fonte única (declarativo, como effectsData.js / relicsData.js / rulesData.js).
 *
 *   FIELD_DEFS     todos os campos: os 6 clássicos do GBA (#330–#335) + 1 por Tipo + 1 por Atributo (#935+)
 *   FIELD_RULES    níveis (Nv1..max), força por nível, regra de pureza
 *   AFFIXES        efeito sorteado quando o campo cai (qualidade Comum → Lendária)
 *
 * O motor (battleEngine.js) só chama fieldBonus()/fieldKeywords()/fieldCurse(); a UI e o save usam o resto.
 * Um "campo equipado" é { id, level, affix } — `affix` = { key, tier } (ou null).
 */

export const FIELD_RULES = {
  maxLevel: 10,
  /** multiplicador do bônus base por nível (Nv1 = 1×, Nv10 = 5,5×) — escolhido em sim/fields.mjs (cenário F10) */
  perLevel: 0.5,
  /**
   * Pureza (campos de Tipo/Atributo): o bônus é multiplicado por min(1, fatia/purityFull), onde fatia =
   * monstros do deck que o campo beneficia ÷ monstros do deck. Deck tribal puro = bônus cheio.
   * null = desligado.
   */
  purityFull: 0.8,
  /** "monsters" = fatia entre os monstros do deck; "deck" = fatia das 30 cartas (magias contam contra). */
  purityScope: "deck",
  /** abaixo desta fatia o campo de Tipo/Atributo não dá nada */
  purityFloor: 0.4,
  /** cópias extras + DP para subir PARA o nível n (o campo vale para todas as cópias do id). */
  upgradeCopies: (n) => (n <= 4 ? 1 : n <= 7 ? 2 : 3),
  upgradeDp: (n) => Math.round(150 * 1.6 ** (n - 2)),
};

export function levelMult(level) {
  const lv = Math.max(1, Math.min(FIELD_RULES.maxLevel, Math.floor(level || 1)));
  return 1 + (lv - 1) * FIELD_RULES.perLevel;
}

/** cor (tom do tapete), base de ATK/HP por categoria */
const BASE = { classic: 200, type: 300, element: 200 };

const T = (id, type, name, color, scene) => ({ id, kind: "type", name, boost: [type], elements: [], atk: BASE.type, hp: BASE.type, color, scene, element: null });
const E = (id, element, name, color, scene) => ({ id, kind: "element", name, boost: [], elements: [element], atk: BASE.element, hp: BASE.element, color, scene, element });

export const FIELD_DEFS = {
  // ---- clássicos do GBA (cards.json): vários Tipos, +200
  "330": { id: "330", kind: "classic", boost: ["Insect", "Beast", "Plant", "Beast-Warrior"], elements: [], atk: 200, hp: 200, element: "Earth", color: "#4f9a3a" },
  "331": { id: "331", kind: "classic", boost: ["Dinosaur", "Zombie", "Rock"], elements: [], atk: 200, hp: 200, element: "Earth", color: "#a8743c" },
  "332": { id: "332", kind: "classic", boost: ["Dragon", "Winged Beast", "Thunder"], elements: [], atk: 200, hp: 200, element: "Wind", color: "#7fb0c8" },
  "333": { id: "333", kind: "classic", boost: ["Warrior", "Beast-Warrior"], elements: [], atk: 200, hp: 200, element: "Earth", color: "#9fbf4a" },
  "334": { id: "334", kind: "classic", boost: ["Fish", "Sea Serpent", "Thunder", "Aqua"], elements: [], atk: 200, hp: 200, element: "Water", color: "#3f9fe0" },
  "335": { id: "335", kind: "classic", boost: ["Fiend", "Spellcaster"], weaken: ["Fairy"], elements: [], atk: 200, hp: 200, element: "Dark", color: "#6a3a9a" },
  // ---- 1 por Tipo (cartas novas, arte gerada por gen_field_art.py): só o Tipo, +300
  "935": T("935", "Dragon", "Vale dos Dragões", "#c0503a", "peaks"),
  "936": T("936", "Spellcaster", "Cidadela Arcana", "#7a5cd0", "tower"),
  "937": T("937", "Warrior", "Coliseu", "#c9a04a", "arena"),
  "938": T("938", "Fiend", "Pandemônio", "#8a2a4a", "hell"),
  "939": T("939", "Zombie", "Cemitério Profano", "#5a7a5a", "graves"),
  "940": T("940", "Machine", "Fábrica de Engrenagens", "#8a96a8", "factory"),
  "941": T("941", "Aqua", "Recife de Coral", "#3fb0c0", "reef"),
  "942": T("942", "Pyro", "Caldeira Vulcânica", "#e0602a", "volcano"),
  "943": T("943", "Rock", "Pedreira Ancestral", "#9a8a72", "peaks"),
  "944": T("944", "Winged Beast", "Picos Ventosos", "#8ac0e0", "sky"),
  "945": T("945", "Plant", "Jardim Selvagem", "#4fb04a", "forest"),
  "946": T("946", "Insect", "Colmeia", "#c0b03a", "forest"),
  "947": T("947", "Thunder", "Planalto da Tempestade", "#e0d040", "storm"),
  "948": T("948", "Dinosaur", "Vale Jurássico", "#8a6a3a", "volcano"),
  "949": T("949", "Beast", "Savana", "#c09a4a", "plains"),
  "950": T("950", "Beast-Warrior", "Dojo da Selva", "#a07a4a", "arena"),
  "951": T("951", "Fairy", "Santuário Celeste", "#f0c0e0", "sky"),
  "952": T("952", "Fish", "Mar Aberto", "#3f7fe0", "sea"),
  "953": T("953", "Sea Serpent", "Abismo Marinho", "#2a4a8a", "sea"),
  "954": T("954", "Reptile", "Pântano", "#5a8a4a", "swamp"),
  // ---- 1 por Atributo: todos os monstros do elemento, +200
  "955": E("955", "Fire", "Terra Flamejante", "#ff6a3a", "volcano"),
  "956": E("956", "Wind", "Corrente Ascendente", "#9ae0c0", "sky"),
  "957": E("957", "Earth", "Coração da Terra", "#a08050", "peaks"),
  "958": E("958", "Thunder", "Campo Elétrico", "#f0e050", "storm"),
  "959": E("959", "Water", "Maré Alta", "#3fa0ff", "sea"),
  "960": E("960", "Light", "Clarão Celestial", "#fff0a0", "sky"),
  "961": E("961", "Dark", "Zona Sombria", "#5a3a8a", "hell"),
};

export const NEW_FIELD_IDS = Object.keys(FIELD_DEFS).filter((id) => Number(id) >= 935);

// ------------------------------------------------------------------ efeitos sorteados
/** Qualidade do efeito sorteado no drop. `w` = peso no sorteio. */
export const AFFIX_TIERS = [
  { key: "common", label: "Comum", w: 50, color: "#cbb48d" },
  { key: "rare", label: "Raro", w: 30, color: "#5ab0ff" },
  { key: "epic", label: "Épico", w: 15, color: "#b47cff" },
  { key: "legend", label: "Lendário", w: 5, color: "#ffb84c" },
];
const TI = { common: 0, rare: 1, epic: 2, legend: 3 };

/**
 * Cada efeito vale para os monstros que o campo beneficia (exceto Maldição, que pega todos os rivais).
 * `v` = valor por qualidade [Comum, Raro, Épico, Lendário].
 */
export const AFFIXES = {
  vigor: { name: "Vigor", icon: "💚", v: [5, 10, 15, 25], desc: (x) => `+${x}% do HP base` },
  impeto: { name: "Ímpeto", icon: "⚔️", v: [5, 10, 15, 25], desc: (x) => `+${x}% do ATK base` },
  vampirico: { name: "Vampírico", icon: "🩸", v: [20, 35, 50, 75], desc: (x) => `Dreno ${x}%` },
  espinhos: { name: "Espinhos", icon: "🌵", v: [15, 25, 35, 50], desc: (x) => `Reflexo ${x}%` },
  furia: { name: "Fúria", icon: "🔥", v: [150, 250, 350, 500], desc: (x) => `Fúria +${x} ATK por abate` },
  ressonancia: { name: "Ressonância", icon: "✨", v: [100, 200, 300, 450], desc: (x) => `+${x} ATK/HP com sinergia ativa` },
  maldicao: { name: "Maldição", icon: "💀", v: [100, 150, 250, 400], desc: (x) => `Monstros rivais −${x} ATK` },
  /** só sai Épico ou Lendário: contra-ataque aos decks de muitas magias */
  santuario: { name: "Santuário", icon: "✨", v: [0, 0, 1, 1], minTier: "epic", desc: () => "Imune a Magias e Armadilhas inimigas" },
};

export function affixValue(affix) {
  if (!affix || !AFFIXES[affix.key]) return 0;
  return AFFIXES[affix.key].v[TI[affix.tier] ?? 0];
}

export function affixLabel(affix) {
  if (!affix || !AFFIXES[affix.key]) return "";
  const a = AFFIXES[affix.key];
  return `${a.icon} ${a.name}: ${a.desc(affixValue(affix))}`;
}

export function tierInfo(tier) {
  return AFFIX_TIERS.find((t) => t.key === tier) || AFFIX_TIERS[0];
}

/** Sorteia um efeito (rng() em [0,1)). */
export function rollAffix(rng = Math.random) {
  const total = AFFIX_TIERS.reduce((s, t) => s + t.w, 0);
  let r = rng() * total;
  let tier = "common";
  for (const t of AFFIX_TIERS) {
    if ((r -= t.w) < 0) {
      tier = t.key;
      break;
    }
  }
  const keys = Object.keys(AFFIXES).filter((k) => !AFFIXES[k].minTier || TI[tier] >= TI[AFFIXES[k].minTier]);
  return { key: keys[Math.floor(rng() * keys.length)], tier };
}

/** Nota 0..100 do efeito (para ordenar / "melhor rolagem"). */
export function affixScore(affix) {
  return affix ? (TI[affix.tier] ?? 0) * 25 + 10 : 0;
}

// ------------------------------------------------------------------ cálculo (usado pelo motor)
export function fieldDef(id) {
  return FIELD_DEFS[id] || null;
}

/** O campo beneficia este monstro? (+1), prejudica (−1) ou nada (0) */
export function fieldMatch(def, card) {
  if (!def || !card?.isMonster) return 0;
  if (def.boost.includes(card.monsterType) || def.elements.includes(card.element)) return 1;
  if ((def.weaken || []).includes(card.monsterType)) return -1;
  return 0;
}

/** Multiplicador da pureza: 0 até `purityFloor`, sobe linear até 1 em `purityFull`. */
export function purityMult(share) {
  const full = FIELD_RULES.purityFull;
  if (!full) return 1;
  const floor = FIELD_RULES.purityFloor || 0;
  return Math.max(0, Math.min(1, (share - floor) / Math.max(0.01, full - floor)));
}

/** Fatia dos monstros do deck que o campo beneficia (para a pureza). */
export function fieldPurity(def, deckCards) {
  const mons = deckCards.filter((c) => c?.isMonster);
  if (!mons.length) return 0;
  const hits = mons.filter((c) => fieldMatch(def, c) > 0).length;
  return hits / (FIELD_RULES.purityScope === "deck" ? Math.max(1, deckCards.filter(Boolean).length) : mons.length);
}

/**
 * Bônus de ATK/HP do campo para um monstro.
 * @param {{def, level, affix, purity}} f campo equipado já resolvido (createSide)
 * @param {object} mon monstro do motor (usa mon.card, mon.baseAtk, mon.card.hp)
 * @param {boolean} synergyOn sinergia do lado ativa
 */
export function fieldBonus(f, mon, synergyOn = false) {
  if (!f?.def) return { atk: 0, hp: 0 };
  const m = fieldMatch(f.def, mon.card);
  if (!m) return { atk: 0, hp: 0 };
  let mult = levelMult(f.level);
  if (f.def.kind !== "classic" && FIELD_RULES.purityFull) mult *= purityMult(f.purity ?? 1);
  let atk = Math.round(f.def.atk * mult) * m;
  let hp = Math.round(f.def.hp * mult) * m;
  if (m > 0 && f.affix) {
    const x = affixValue(f.affix);
    if (f.affix.key === "impeto") atk += Math.round((mon.baseAtk * x) / 100);
    if (f.affix.key === "vigor") hp += Math.round((mon.card.hp * x) / 100);
    if (f.affix.key === "ressonancia" && synergyOn) {
      atk += x;
      hp += x;
    }
  }
  return { atk, hp };
}

/** Keywords que o efeito do campo dá aos monstros beneficiados. */
export function fieldKeywords(f, card) {
  if (!f?.def || !f.affix || fieldMatch(f.def, card) <= 0) return [];
  const x = affixValue(f.affix);
  switch (f.affix.key) {
    case "vampirico":
      return [{ type: "lifesteal", value: x, field: true }];
    case "espinhos":
      return [{ type: "reflect", value: x, field: true }];
    case "furia":
      return [{ type: "fury", value: x, trigger: "kill", field: true }];
    case "santuario":
      return x ? [{ type: "spellproof", field: true }] : [];
    default:
      return [];
  }
}

/** Maldição: −ATK em todos os monstros do lado rival. */
export function fieldCurse(f) {
  return f?.affix?.key === "maldicao" ? affixValue(f.affix) : 0;
}

/** Texto curto do campo para a UI. */
export function fieldSummary(def, typePt = (t) => t, elPt = (e) => e) {
  if (!def) return "";
  const who = [...def.boost.map(typePt), ...def.elements.map(elPt)].join(", ");
  const weak = (def.weaken || []).map(typePt).join(", ");
  return `${who} +${def.atk} ATK / +${def.hp} HP (×${levelMult(1)} no Nv1, +${FIELD_RULES.perLevel * 100}% do base por nível)${weak ? `; ${weak} −${def.atk}` : ""}`;
}
