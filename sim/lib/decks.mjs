/**
 * Arquétipos de deck para as simulações. Toda função devolve
 *   { key, name, group, ids: string[30], field: string|null, relics: [] }
 * respeitando as regras do jogo: 30 cartas, máx. 3 cópias, campo fora dos 30.
 *
 * `tier` limita a raridade das cartas usadas (simula a fase da coleção):
 *   "early" = N + R · "mid" = até SR · "late" = até UR · "end" = tudo (inclui SEC)
 */
import { maxCopies, RULES } from "../../js/rulesData.js";
import { autoGear } from "../../js/gearData.js";
import { RARITY, FIELD_SPELLS, bestFieldFor, getWaveConfig, buildStarterDeck, createRng } from "../../js/cardData.js";

export const TIERS = { early: 2, mid: 3, late: 4, end: 5 }; // raridade.order < valor
export const TIER_PT = { early: "Início (N+R)", mid: "Meio (até SR)", late: "Fim (até UR)", end: "Endgame (tudo)" };

// Magias/armadilhas por id (ver classifySpellOrTrap em cardData.js)
export const S = {
  raigeki: "337", darkHole: "336", finalDestiny: "893", reborn: "895", changeOfHeart: "784", brainControl: "781",
  megamorph: "657", axe: "304", sevenCompleted: "900", metalmorph: "658", hornUnicorn: "314", legendarySword: "301",
  crushCard: "661", swordsLight: "348", spellbinding: "349", heavyStorm: "894", acidRain: "660", featherDuster: "672",
  tremendousFire: "347", ookazi: "346", hinotama: "344", dianKeto: "342", redMedicine: "339", pot: "789", spy: "790",
  ritual: "670", mirrorForce: "902", torrential: "897", acidTrapHole: "685", widespread: "686", bearTrap: "683",
  invisibleWire: "684", archers: "870", infiniteDismissal: "899", destinyBoard: "583", fakeTrap: "690",
};

/** Pacotes de não-monstros, do mais forte para o mais fraco (ordem usada para cortar em N cartas). */
export const SPELL_PRIORITY = [
  S.raigeki, S.raigeki, S.raigeki, S.changeOfHeart, S.changeOfHeart, S.changeOfHeart, S.darkHole, S.brainControl,
  S.brainControl, S.brainControl, S.megamorph, S.megamorph, S.megamorph, S.reborn, S.reborn, S.reborn,
  S.crushCard, S.crushCard, S.crushCard, S.axe, S.axe, S.axe, S.sevenCompleted, S.sevenCompleted, S.sevenCompleted,
  S.heavyStorm, S.heavyStorm, S.heavyStorm, S.tremendousFire, S.tremendousFire,
];
export const TRAP_PRIORITY = [
  S.mirrorForce, S.mirrorForce, S.mirrorForce, S.torrential, S.torrential, S.torrential, S.acidTrapHole, S.acidTrapHole,
  S.acidTrapHole, S.widespread, S.widespread, S.widespread, S.bearTrap, S.bearTrap, S.bearTrap, S.invisibleWire,
  S.invisibleWire, S.invisibleWire, S.archers, S.archers, S.archers, S.infiniteDismissal, S.infiniteDismissal,
  S.infiniteDismissal, S.destinyBoard, S.destinyBoard, S.destinyBoard, S.fakeTrap, S.fakeTrap, S.fakeTrap,
];

export class DeckLab {
  constructor(db) {
    this.db = db;
    this.list = db.list;
    this.monsters = db.list.filter((c) => c.isMonster && !c.ritualOnly); // monstros Ritual só nascem de Magia de Ritual
    this.fields = db.list.filter((c) => c.isField);
  }

  card(id) {
    return this.db.byId.get(id);
  }

  allowed(c, tier) {
    return RARITY[c.rarity].order < TIERS[tier];
  }

  pool(tier, filter = () => true) {
    return this.monsters.filter((c) => this.allowed(c, tier) && filter(c));
  }

  /** Enche com cópias (máx. 3) na ordem dada até `size`. */
  fill(deck, cards, size, copies = 3) {
    const count = {};
    for (const id of deck) count[id] = (count[id] || 0) + 1;
    for (const c of cards) {
      const id = typeof c === "string" ? c : c.id;
      for (let k = 0; k < copies && deck.length < size && (count[id] || 0) < maxCopies(id); k++) {
        deck.push(id);
        count[id] = (count[id] || 0) + 1;
      }
      if (deck.length >= size) break;
    }
    return deck;
  }

  spellsFor(tier, n, list = SPELL_PRIORITY) {
    const out = [];
    const used = {};
    for (const id of list) {
      if (out.length >= n) break;
      const c = this.card(id);
      if (c && !c.offDeck && this.allowed(c, tier) && (used[id] || 0) < maxCopies(id)) {
        out.push(id);
        used[id] = (used[id] || 0) + 1;
      }
    }
    // completa com qualquer não-monstro permitido se a raridade cortou demais
    if (out.length < n) {
      const extra = this.list.filter((c) => !c.isMonster && !c.offDeck && this.allowed(c, tier) && c.category === (list === TRAP_PRIORITY ? "Trap" : "Magic"));
      extra.sort((a, b) => (b.spellProfile.dmg || b.spellProfile.atkBonus || b.spellProfile.debuff || 0) - (a.spellProfile.dmg || a.spellProfile.atkBonus || a.spellProfile.debuff || 0));
      const cnt = {};
      for (const id of out) cnt[id] = (cnt[id] || 0) + 1;
      for (const c of extra) while (out.length < n && (cnt[c.id] || 0) < maxCopies(c.id)) { out.push(c.id); cnt[c.id] = (cnt[c.id] || 0) + 1; }
    }
    return out;
  }

  bestField(ids) {
    const best = bestFieldFor(ids.map((id) => this.card(id)), this.fields);
    return best && best.score >= 6 ? best.card.id : null;
  }

  make(key, name, group, monsters, nonMonsters = [], { field = "auto", relics = [], copies = 3 } = {}) {
    const cap = RULES.maxNonMonsters ?? 30;
    if (nonMonsters.length > cap) {
      nonMonsters = nonMonsters.slice(0, cap);
      name = `${name} (corte: ${cap} não-monstros)`;
    }
    const ids = nonMonsters.filter((id) => !this.card(id)?.offDeck); // Equipamentos e Campos ficam fora dos 30
    this.fill(ids, monsters, 30, copies);
    if (ids.length < 30) this.fill(ids, this.monsters.slice().sort((a, b) => b.power - a.power), 30); // segurança
    const f = field === "auto" ? this.bestField(ids) : field;
    return { key, name, group, ids: ids.slice(0, 30), field: f, relics };
  }

  /** Equipamentos de inventário: cada deck recebe `copies` de cada Equipamento da raridade do tier, via autoGear. */
  gearFor(ids, tier, { copies = 3, slots = 1 } = {}) {
    const owned = {};
    for (const c of this.list) if (c.isGear && this.allowed(c, tier)) owned[c.id] = copies;
    return autoGear(ids, owned, this.db.byId, () => slots);
  }

  /** Monstros fracos (poder ≤ maxP) com keyword: a teoria "equipamento deixa bons efeitos viáveis". */
  weakEffects(tier, maxP = 3200, tag = "") {
    const mons = this.pool(tier, (c) => c.effects.length && c.power <= maxP).sort((a, b) => b.effects.length * 600 + b.power - (a.effects.length * 600 + a.power));
    return this.make(`weakfx_${maxP}${tag}`, `Efeitos baratos (poder ≤ ${maxP})`, "Estratégia própria", mons, this.spellsFor(tier, 3), { copies: 3 });
  }

  byPower(cards, kwBonus = 0) {
    return cards.slice().sort((a, b) => b.power + (b.effects.length ? kwBonus : 0) - (a.power + (a.effects.length ? kwBonus : 0)));
  }

  // ---------- arquétipos ----------

  brute(tier, nSpells = 0, nTraps = 0, tag = "") {
    const mons = this.byPower(this.pool(tier));
    const non = [...this.spellsFor(tier, nSpells), ...this.spellsFor(tier, nTraps, TRAP_PRIORITY)];
    const m = 30 - non.length;
    const label = nSpells || nTraps ? `${m}M${nSpells ? `+${nSpells}Mg` : ""}${nTraps ? `+${nTraps}Arm` : ""}` : "30 monstros";
    return this.make(`brute_${m}m_${nSpells}s_${nTraps}t${tag}`, `Força bruta ${label}`, "Força bruta", mons, non, { field: null });
  }

  /** Força bruta mas evitando repetir Tipo (anti-sinergia proposital). */
  bruteNoTribe(tier, nSpells = 6) {
    const seen = new Set();
    const mons = [];
    for (const c of this.byPower(this.pool(tier))) {
      if (seen.has(c.monsterType)) continue;
      seen.add(c.monsterType);
      mons.push(c);
    }
    const non = this.spellsFor(tier, nSpells);
    return this.make(`brute_mixed_${tier}`, "Força bruta sem tribo (tipos variados)", "Força bruta", mons, non, { field: null });
  }

  tribal(tier, type, nSpells = 0, label = null) {
    const mons = this.byPower(this.pool(tier, (c) => c.monsterType === type), 300);
    const non = this.spellsFor(tier, nSpells);
    const pt = label || type;
    return this.make(`tribe_${type.replace(/\W/g, "")}_${nSpells}s`, `Tribal ${pt}${nSpells ? ` +${nSpells}Mg` : ""}`, "Tribal", mons, non);
  }

  valkyries(withSpells = 0) {
    const valks = ["933", "934", "932", "926", "927", "929", "928", "930", "931"].map((id) => this.card(id));
    const extra = [this.card("824"), this.card("874")].filter(Boolean); // Shining Angel (Recrutar Fada), Serket
    const non = this.spellsFor("end", withSpells);
    return this.make(`valkyries_${withSpells}`, `Valquírias${withSpells ? ` +${withSpells}Mg` : ""}`, "Estratégia própria", [...valks, ...extra], non, { field: null });
  }

  crystalBeasts(withSpells = 0) {
    const cb = ["925", "924", "922", "921", "923", "919", "920", "918"].map((id) => this.card(id));
    const support = ["815", "749"].map((id) => this.card(id)); // Giant Rat / Berfomet (Recrutar Besta)
    const non = this.spellsFor("end", withSpells);
    return this.make(`crystal_${withSpells}`, `Crystal Beasts${withSpells ? ` +${withSpells}Mg` : ""}`, "Estratégia própria", [...cb, ...support], non);
  }

  heroes() {
    const ids = ["916", "915", "903", "905", "910", "811", "773"].map((id) => this.card(id));
    const warriors = this.byPower(this.pool("end", (c) => c.monsterType === "Warrior"), 300);
    return this.make("heroes", "Heróis/Guerreiros de efeito", "Estratégia própria", [...ids, ...warriors], this.spellsFor("end", 3, [S.megamorph, S.megamorph, S.megamorph]), { field: "333" });
  }

  secretsOnly() {
    const sec = this.byPower(this.monsters.filter((c) => c.rarity === "secret"));
    return this.make("secrets", "Só Secretas (SEC)", "Raridade", sec, [], { field: null });
  }

  keyword(tier, type, name, extraFilter = null, nSpells = 0, relics = []) {
    const kw = this.byPower(this.pool(tier, (c) => c.effects.some((e) => e.type === type) && (!extraFilter || extraFilter(c))));
    const rest = this.byPower(this.pool(tier));
    const non = this.spellsFor(tier, nSpells);
    return this.make(`kw_${type}_${tier}${relics.length ? "_r" : ""}`, name, "Keyword", [...kw, ...rest], non, { field: null, relics });
  }

  millDeck(tier, relics = []) {
    const kw = this.byPower(this.pool(tier, (c) => c.effects.some((e) => e.type === "direct_strike" || e.type === "piercing")));
    const non = this.spellsFor(tier, 6, [S.pot, S.pot, S.pot, S.spy, S.spy, S.spy, "788", "788", "788", "896", "896", "896"]);
    return this.make(`mill_${tier}${relics.length ? "_key" : ""}`, `Mill (Ataque Direto/Perfurante)${relics.length ? " + Chave" : ""}`, "Keyword", [...kw, ...this.byPower(this.pool(tier))], non, { field: null, relics });
  }

  element(tier, el, label) {
    const mons = this.byPower(this.pool(tier, (c) => c.element === el), 200);
    return this.make(`elem_${el}_${tier}`, `Mono-elemento ${label}`, "Elemento", mons, this.spellsFor(tier, 3));
  }

  rainbow(tier, relics = []) {
    const order = ["Fire", "Wind", "Earth", "Thunder", "Water", "Light", "Dark"];
    const mons = [];
    const per = {};
    for (const c of this.byPower(this.pool(tier))) {
      per[c.element] = per[c.element] || [];
      if (per[c.element].length < 2) per[c.element].push(c);
    }
    for (let i = 0; i < 2; i++) for (const el of order) if (per[el]?.[i]) mons.push(per[el][i]);
    return this.make(`rainbow_${tier}${relics.length ? "_puzzle" : ""}`, `Arco-íris (7 elementos)${relics.length ? " + Enigma" : ""}`, "Elemento", mons, this.spellsFor(tier, 3), { field: null, relics });
  }

  heavySpells(tier, nSpells) {
    return { ...this.brute(tier, nSpells, 0), group: "Magias" };
  }

  trapDeck(tier, nTraps) {
    return { ...this.brute(tier, 0, nTraps), group: "Armadilhas" };
  }

  starter() {
    return { key: "starter", name: "Deck inicial", group: "Campanha", ids: buildStarterDeck(this.list), field: null, relics: [] };
  }

  wave(n) {
    const w = getWaveConfig(n, this.list);
    const name = n <= 13 ? `Fase ${n}` : `Torneio Inf. ${n - 13}`;
    return { key: `wave_${n}`, name: `${name} (deck da IA)`, group: "Campanha", ids: w.deckIds, field: w.fieldId, relics: [], aiGear: w.gear };
  }

  random(tier, seed, nSpells = 4) {
    const rng = createRng(seed);
    const pool = this.pool(tier);
    const mons = [];
    while (mons.length < 15) mons.push(pool[Math.floor(rng() * pool.length)]);
    const sp = this.list.filter((c) => !c.isMonster && !c.offDeck && this.allowed(c, tier));
    const non = [];
    while (non.length < nSpells) non.push(sp[Math.floor(rng() * sp.length)].id);
    return this.make(`random_${tier}_${seed}`, `Aleatório #${seed}`, "Aleatório", mons, non, { field: null, copies: 2 });
  }

  /** Deck "goodstuff" com poder médio alvo, tipos misturados (controle para medir sinergia). */
  matchedPower(tier, targetAvgPower, excludeType, seed = 7) {
    const pool = this.pool(tier, (c) => c.monsterType !== excludeType).sort((a, b) => Math.abs(a.power - targetAvgPower) - Math.abs(b.power - targetAvgPower));
    const seenType = {};
    const picks = [];
    for (const c of pool) {
      if ((seenType[c.monsterType] || 0) >= 1) continue;
      seenType[c.monsterType] = 1;
      picks.push(c);
      if (picks.length >= 10) break;
    }
    return this.make(`matched_${excludeType}_${targetAvgPower}`, `Tipos variados (poder ${targetAvgPower})`, "Controle", picks, [], { field: null });
  }
}

/** Poder médio dos monstros e nº de não-monstros de um deck. */
export function deckProfile(db, deck) {
  const cards = deck.ids.map((id) => db.byId.get(id));
  const mons = cards.filter((c) => c.isMonster);
  const types = {};
  for (const c of mons) types[c.monsterType] = (types[c.monsterType] || 0) + 1;
  const topType = Object.entries(types).sort((a, b) => b[1] - a[1])[0];
  return {
    monsters: mons.length,
    spells: cards.filter((c) => c.category === "Magic").length,
    traps: cards.filter((c) => c.category === "Trap").length,
    avgPower: Math.round(mons.reduce((a, c) => a + c.power, 0) / Math.max(1, mons.length)),
    avgAtk: Math.round(mons.reduce((a, c) => a + c.atk, 0) / Math.max(1, mons.length)),
    keywordMonsters: mons.filter((c) => c.effects.length).length,
    topType: topType ? `${topType[0]} ×${topType[1]}` : "-",
    rarities: cards.reduce((m, c) => ((m[c.rarity] = (m[c.rarity] || 0) + 1), m), {}),
  };
}

export function validateDeck(deck) {
  if (deck.ids.length !== 30) return `${deck.key}: ${deck.ids.length} cartas`;
  const cnt = {};
  for (const id of deck.ids) cnt[id] = (cnt[id] || 0) + 1;
  const over = Object.entries(cnt).find(([id, n]) => n > maxCopies(id));
  return over ? `${deck.key}: ${over[0]} ×${over[1]}` : null;
}
