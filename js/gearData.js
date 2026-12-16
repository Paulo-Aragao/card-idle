/**
 * Equipamentos de inventário — fonte única (declarativo, como fieldsData.js / rulesData.js).
 *
 * As Equip Spells clássicas NÃO entram mais no deck: na coleção você equipa um Equipamento num monstro
 * (numa CÓPIA: cada cópia é única, save v10 — js/inventory.js) e ela já entra no duelo equipada.
 * Bônus plano: ajuda mais os monstros fracos com bons efeitos do que as bombas.
 *
 *   GEAR_DEFS    id → afinidade (Tipo ou Atributo; null = serve igual em qualquer um)
 *   GEAR_RULES   multiplicadores e slots de Equipamento por carta (1)
 *   save.cards[uid].gear  [equipId, ...] — cada cópia de equipamento fica presa a 1 cópia de monstro
 */

import { DATA } from "./dataStore.js";

export const GEAR_RULES = {
  /** multiplicador do ATK/HP do perfil da carta (Megamorph 800 → 1.280) */
  mult: DATA.gear.rules.mult,
  /** bônus extra quando o Tipo/Atributo do monstro bate com a afinidade do equipamento */
  affinityMult: DATA.gear.rules.affinityMult,
  /** slots de Equipamento de uma carta (`data/gear.json` `slots`, hoje 1). Foil é só estético. Qualquer equipamento em qualquer monstro. */
  slotsFor: () => DATA.gear.rules.slots,
};

/** Equip Spells do GBA (mesmos ids de classifySpellOrTrap) e com quem combinam: `data/gear.json` (`{type}`, `{element}` ou null). */
export const GEAR_DEFS = DATA.gear.defs;

/** Keywords que o equipamento dá ao monstro que o carrega (`data/gear.json` → `grants`): id → [{ type, ... }] */
export const GEAR_GRANTS = DATA.gear.grants || {};

/** Efeitos concedidos por uma lista de equipamentos (marcados `gear: true`). A keyword só vale em monstro com AFINIDADE (Tipo/Atributo do equipamento). */
export function gearEffects(equipIds, monCard) {
  const out = [];
  for (const id of equipIds || []) {
    if (!GEAR_GRANTS[id] || (monCard && !gearAffinity(id, monCard))) continue;
    for (const e of GEAR_GRANTS[id]) out.push({ ...e, gear: true });
  }
  return out;
}

export const GEAR_IDS = new Set(Object.keys(GEAR_DEFS));

export function isGearId(id) {
  return GEAR_IDS.has(String(id));
}

/** O equipamento combina com este monstro? */
export function gearAffinity(equipId, monCard) {
  const a = GEAR_DEFS[equipId];
  if (!a || !monCard) return false;
  return (a.type && a.type === monCard.monsterType) || (a.element && a.element === monCard.element) || false;
}

/** Bônus de um equipamento num monstro. */
export function gearBonus(equipCard, monCard) {
  const p = equipCard?.spellProfile;
  if (!p || !isGearId(equipCard.id)) return { atk: 0, hp: 0, affinity: false };
  const affinity = gearAffinity(equipCard.id, monCard);
  const m = GEAR_RULES.mult * (affinity ? GEAR_RULES.affinityMult : 1);
  return { atk: Math.round(p.atkBonus * m), hp: Math.round(p.hpBonus * m), affinity };
}

/** Soma dos equipamentos de um monstro (lista de ids). */
export function gearTotal(equipIds, monCard, byId) {
  let atk = 0;
  let hp = 0;
  for (const id of equipIds || []) {
    const b = gearBonus(byId.get(id), monCard);
    atk += b.atk;
    hp += b.hp;
  }
  return { atk, hp };
}

/** Texto de afinidade para a UI. */
export function affinityLabel(equipId, typePt = (t) => t, elPt = (e) => e) {
  const a = GEAR_DEFS[equipId];
  if (!a) return "Qualquer monstro";
  return a.type ? typePt(a.type) : elPt(a.element);
}

/**
 * Equipa sozinho: distribui os equipamentos que você tem pelos monstros do deck, gulosamente pelo maior
 * ganho total (bônus × cópias do monstro no deck, contando afinidade e efeitos).
 * @param {string[]} deckIds deck de 30
 * @param {Record<string, number>} owned equipamentos disponíveis { id: cópias }
 * @param {Map} byId banco
 * @param {(id) => number} slotsOf slots do monstro (padrão 1)
 * @returns {Record<string, string[]>} { monsterId: [equipIds] }
 */
export function autoGear(deckIds, owned, byId, slotsOf = () => 1) {
  const count = {};
  for (const id of deckIds) if (byId.get(id)?.isMonster) count[id] = (count[id] || 0) + 1;
  const mons = Object.keys(count).map((id) => byId.get(id));
  const free = Object.fromEntries(mons.map((c) => [c.id, slotsOf(c.id)]));
  const pool = [];
  for (const [id, n] of Object.entries(owned || {})) if (isGearId(id) && byId.get(id)) for (let k = 0; k < n; k++) pool.push(byId.get(id));
  // os mais fortes primeiro
  pool.sort((a, b) => b.spellProfile.atkBonus + b.spellProfile.hpBonus - (a.spellProfile.atkBonus + a.spellProfile.hpBonus));
  const out = {};
  for (const eq of pool) {
    let best = null;
    let bestV = 0;
    for (const c of mons) {
      if (free[c.id] <= 0) continue;
      const b = gearBonus(eq, c);
      // monstros com keyword aproveitam mais (vivem mais = mais procs)
      const v = (b.atk + b.hp) * count[c.id] * (1 + 0.15 * (c.effects?.length || 0));
      if (v > bestV) {
        bestV = v;
        best = c;
      }
    }
    if (!best) break;
    (out[best.id] ||= []).push(eq.id);
    free[best.id]--;
  }
  return out;
}

/** Quantas cópias de cada equipamento estão presas em monstros. */
export function gearUsed(gear) {
  const used = {};
  for (const list of Object.values(gear || {})) for (const id of list) used[id] = (used[id] || 0) + 1;
  return used;
}
