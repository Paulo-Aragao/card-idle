/**
 * Equipamentos de inventário — fonte única (declarativo, como fieldsData.js / rulesData.js).
 *
 * As Equip Spells clássicas NÃO entram mais no deck: na coleção você equipa um Equipamento num monstro
 * (vale para todas as cópias daquele monstro, como as Estrelas) e ele já entra no duelo equipado.
 * Bônus plano: ajuda mais os monstros fracos com bons efeitos do que as bombas.
 *
 *   GEAR_DEFS    id → afinidade (Tipo ou Atributo; null = serve igual em qualquer um)
 *   GEAR_RULES   multiplicadores, slots por Estrela
 *   save.gear    { monsterId: [equipId, ...] } — cada cópia de equipamento fica presa a 1 monstro
 */

export const GEAR_RULES = {
  /** multiplicador do ATK/HP do perfil da carta (Megamorph 800 → 1.280) */
  mult: 1.6,
  /** bônus extra quando o Tipo/Atributo do monstro bate com a afinidade do equipamento */
  affinityMult: 1.5,
  /** slots de equipamento por monstro: 1 no ★1, 2 no ★3, 3 no ★5 */
  slotsByStar: (star) => (star >= 5 ? 3 : star >= 3 ? 2 : 1),
};

const T = (type) => ({ type });
const E = (element) => ({ element });

/** Equip Spells do GBA (mesmos ids de classifySpellOrTrap) e com quem combinam (como no jogo original). */
export const GEAR_DEFS = {
  "301": T("Warrior"), // Legendary Sword
  "302": E("Dark"), // Sword of Dark Destruction
  "303": T("Fiend"), // Dark Energy
  "304": null, // Axe of Despair
  "305": T("Insect"), // Laser Cannon Armor
  "306": T("Insect"), // Insect Armor with Laser Cannon
  "307": E("Light"), // Elf's Light
  "308": T("Beast"), // Beast Fangs
  "309": E("Water"), // Steel Shell
  "310": T("Plant"), // Vile Germs
  "311": null, // Black Pendant
  "312": T("Fairy"), // Silver Bow and Arrow
  "313": null, // Horn of Light
  "314": null, // Horn of the Unicorn
  "315": T("Dragon"), // Dragon Treasure
  "316": T("Thunder"), // Electro-Whip
  "317": T("Winged Beast"), // Cyber Shield
  "319": T("Beast-Warrior"), // Mystical Moon
  "321": null, // Malevolent Nuzzler
  "322": T("Zombie"), // Violet Crystal
  "323": T("Spellcaster"), // Book of Secret Arts
  "324": E("Earth"), // Invigoration
  "325": T("Machine"), // Machine Conversion Factory
  "326": T("Dinosaur"), // Raise Body Heat
  "327": T("Winged Beast"), // Follow Wind
  "328": T("Aqua"), // Power of Kaishin
  "651": null, // Kunai with Chain
  "654": E("Fire"), // Salamandra
  "657": null, // Megamorph
  "658": null, // Metalmorph
  "668": E("Light"), // Shine Palace
  "900": T("Machine"), // 7 Completed
};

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

/** Bônus de um equipamento num monstro (sem Mestre de Armas). */
export function gearBonus(equipCard, monCard) {
  const p = equipCard?.spellProfile;
  if (!p || !isGearId(equipCard.id)) return { atk: 0, hp: 0, affinity: false };
  const affinity = gearAffinity(equipCard.id, monCard);
  const m = GEAR_RULES.mult * (affinity ? GEAR_RULES.affinityMult : 1);
  return { atk: Math.round(p.atkBonus * m), hp: Math.round(p.hpBonus * m), affinity };
}

/** Soma dos equipamentos de um monstro (lista de ids), já com ×2 do Mestre de Armas. */
export function gearTotal(equipIds, monCard, byId) {
  const master = (monCard?.effects || []).some((e) => e.type === "equip_master") ? 2 : 1;
  let atk = 0;
  let hp = 0;
  for (const id of equipIds || []) {
    const b = gearBonus(byId.get(id), monCard);
    atk += b.atk;
    hp += b.hp;
  }
  return { atk: atk * master, hp: hp * master };
}

/** Texto de afinidade para a UI. */
export function affinityLabel(equipId, typePt = (t) => t, elPt = (e) => e) {
  const a = GEAR_DEFS[equipId];
  if (!a) return "Qualquer monstro";
  return a.type ? typePt(a.type) : elPt(a.element);
}

/**
 * Equipa sozinho: distribui os equipamentos que você tem pelos monstros do deck, gulosamente pelo maior
 * ganho total (bônus × cópias do monstro no deck, contando afinidade, Mestre de Armas e efeitos).
 * @param {string[]} deckIds deck de 30
 * @param {Record<string, number>} owned equipamentos disponíveis { id: cópias }
 * @param {Map} byId banco
 * @param {(id) => number} starOf Estrela do monstro (slots)
 * @returns {Record<string, string[]>} { monsterId: [equipIds] }
 */
export function autoGear(deckIds, owned, byId, starOf = () => 1) {
  const count = {};
  for (const id of deckIds) if (byId.get(id)?.isMonster) count[id] = (count[id] || 0) + 1;
  const mons = Object.keys(count).map((id) => byId.get(id));
  const free = Object.fromEntries(mons.map((c) => [c.id, GEAR_RULES.slotsByStar(starOf(c.id))]));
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
      const master = c.effects?.some((e) => e.type === "equip_master") ? 2 : 1;
      // monstros com keyword aproveitam mais (vivem mais = mais procs)
      const v = (b.atk + b.hp) * master * count[c.id] * (1 + 0.15 * (c.effects?.length || 0));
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
