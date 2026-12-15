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

const FR = DATA.fields.rules;
import { DATA } from "./dataStore.js";

export const FIELD_RULES = {
  maxLevel: FR.maxLevel,
  perLevel: FR.perLevel, // Nv1 = 1×, cada nível soma `perLevel` (Nv5 = 3×)
  purityFull: FR.purityFull, // Tipo/Atributo: bônus cheio com esta fatia do deck (null = desligado)
  purityScope: FR.purityScope, // "deck" = fatia das 30 cartas; "monsters" = só entre os monstros
  purityFloor: FR.purityFloor, // abaixo desta fatia o campo não dá nada
  /** cópias extras + DP para subir PARA o nível n (o campo vale para todas as cópias do id). */
  upgradeCopies: (n) => (n <= FR.upgradeCopies.upTo ? FR.upgradeCopies.low : FR.upgradeCopies.high),
  upgradeDp: (n) => Math.round(FR.upgradeDp.base * FR.upgradeDp.growth ** (n - 2)),
};

export function levelMult(level) {
  const lv = Math.max(1, Math.min(FIELD_RULES.maxLevel, Math.floor(level || 1)));
  return 1 + (lv - 1) * FIELD_RULES.perLevel;
}

/** Todos os campos (clássicos, Mundo Toon, 1 por Tipo e 1 por Atributo): `data/fields.json` → `defs`. */
export const FIELD_DEFS = DATA.fields.defs;

export const NEW_FIELD_IDS = Object.keys(FIELD_DEFS).filter((id) => Number(id) >= 935);

// ------------------------------------------------------------------ efeitos sorteados
/** Qualidade do efeito sorteado no drop. `w` = peso no sorteio. */
export const AFFIX_TIERS = DATA.fields.affixTiers;
const TI = { common: 0, rare: 1, epic: 2, legend: 3 };

/**
 * Cada efeito vale para os monstros que o campo beneficia (exceto Maldição, que pega todos os rivais).
 * `v` = valor por qualidade [Comum, Raro, Épico, Lendário].
 */
const AFFIX_DESC = {
  vigor: (x) => `+${x}% do HP base`,
  impeto: (x) => `+${x}% do ATK base`,
  vampirico: (x) => `Dreno ${x}%`,
  espinhos: (x) => `Reflexo ${x}%`,
  furia: (x) => `Fúria +${x} ATK por abate`,
  ressonancia: (x) => `+${x} ATK/HP com sinergia ativa`,
  maldicao: (x) => `Monstros rivais −${x} ATK`,
  santuario: () => "Imune a Magias e Armadilhas inimigas",
};

/** `v` = valor por qualidade [Comum, Raro, Épico, Lendário] (data/fields.json → affixes). */
export const AFFIXES = Object.fromEntries(Object.entries(DATA.fields.affixes).map(([k, a]) => [k, { ...a, desc: AFFIX_DESC[k] }]));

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
  if (def.ids?.includes(card.id) || def.boost.includes(card.monsterType) || def.elements.includes(card.element)) return 1;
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
  if (!f?.def || fieldMatch(f.def, card) <= 0) return [];
  // keywords fixas do próprio campo (ex.: Mundo Toon), além do efeito sorteado
  const fixed = (f.def.keywords || []).map((k) => ({ ...k, field: true }));
  if (!f.affix) return fixed;
  return [...fixed, ...affixKeywords(f)];
}

function affixKeywords(f) {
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
  const who = [...def.boost.map(typePt), ...def.elements.map(elPt), ...(def.label ? [def.label] : [])].join(", ");
  const weak = (def.weaken || []).map(typePt).join(", ");
  return `${who} +${def.atk} ATK / +${def.hp} HP (×${levelMult(1)} no Nv1, +${FIELD_RULES.perLevel * 100}% do base por nível)${weak ? `; ${weak} −${def.atk}` : ""}`;
}
