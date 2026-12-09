/**
 * Campos novos: 1 por Tipo + 1 por Atributo, níveis, pureza e efeito sorteado. Eles tornam os tribais meta?
 *   node sim/fields.mjs --games=40 [--tiers=end,mid] [--only=C1,A10]
 * Cada cenário dá a TODOS os decks do torneio o melhor campo disponível (min-max) e roda todos contra todos.
 */
import { loadDb } from "./lib/load.mjs";
import { DeckLab, validateDeck } from "./lib/decks.mjs";
import { buildRoster, roundRobin } from "./tournament.mjs";
import { nash, effectiveN, nearTop } from "./lib/meta.mjs";
import { duelPair } from "./lib/duel.mjs";
import { FIELD_DEFS, FIELD_RULES, AFFIXES, fieldMatch, levelMult, fieldPurity, purityMult } from "../js/fieldsData.js";
import { STARS } from "../js/rulesData.js";
import { pct, num, table, save, args, timer } from "./lib/util.mjs";

const DEFAULTS = { ...FIELD_RULES };
const PURITY_DEFAULT = null; // cenários sem `purity` rodam sem pureza

/** Melhor campo para o deck (maior bônus total já com nível e pureza). */
function bestField(db, ids, pool, level) {
  const cards = ids.map((id) => db.byId.get(id));
  let best = null;
  let bestV = 0;
  for (const id of pool) {
    const def = FIELD_DEFS[id];
    let mult = levelMult(def.kind === "classic" ? Math.min(level, level) : level);
    if (def.kind !== "classic" && FIELD_RULES.purityFull) mult *= purityMult(fieldPurity(def, cards));
    let v = 0;
    for (const c of cards) if (c.isMonster) v += fieldMatch(def, c) * (def.atk + def.hp) * mult;
    if (v > bestV) {
      bestV = v;
      best = id;
    }
  }
  return best;
}

const CLASSIC = Object.keys(FIELD_DEFS).filter((id) => FIELD_DEFS[id].kind === "classic");
const ALL = Object.keys(FIELD_DEFS);

export const SCENARIOS = {
  C1: { label: "Hoje: 6 campos clássicos, Nv1", pool: CLASSIC, level: 1 },
  N1: { label: "Todos os campos (Tipo + Atributo), Nv1", pool: ALL, level: 1 },
  N5: { label: "Todos os campos, Nv5", pool: ALL, level: 5 },
  N10: { label: "Todos os campos, Nv10", pool: ALL, level: 10 },
  P5: { label: "Nv5 + pureza (bônus cheio só com 80%+ do deck no Tipo/Atributo)", pool: ALL, level: 5, purity: 0.8 },
  P10: { label: "Nv10 + pureza 80%", pool: ALL, level: 10, purity: 0.8 },
  A10: { label: "Nv10 + pureza 80% + melhor efeito Lendário de cada deck", pool: ALL, level: 10, purity: 0.8, affix: "legend" },
  A10e: { label: "Nv10 + pureza 80% + melhor efeito Épico de cada deck", pool: ALL, level: 10, purity: 0.8, affix: "epic" },
  D10: { label: "Nv10 + pureza no DECK (24 das 30 cartas do Tipo/Atributo p/ bônus cheio)", pool: ALL, level: 10, purity: 0.8, scope: "deck" },
  D10x: { label: "D10 com +40%/nível (Nv10 = 4,6×)", pool: ALL, level: 10, purity: 0.8, scope: "deck", perLevel: 0.4 },
  D10A: { label: "D10 + melhor efeito Lendário", pool: ALL, level: 10, purity: 0.8, scope: "deck", affix: "legend" },
  D10xA: { label: "D10x + melhor efeito Lendário", pool: ALL, level: 10, purity: 0.8, scope: "deck", perLevel: 0.4, affix: "legend" },
  D5: { label: "Nv5 + pureza no deck", pool: ALL, level: 5, purity: 0.8, scope: "deck" },
  F10: { label: "Pureza no deck 40%→80% (abaixo de 12 cartas = 0) + 50%/nível (Nv10 = 5,5×)", pool: ALL, level: 10, purity: 0.8, floor: 0.4, scope: "deck", perLevel: 0.5 },
  F10A: { label: "F10 + melhor efeito Lendário", pool: ALL, level: 10, purity: 0.8, floor: 0.4, scope: "deck", perLevel: 0.5, affix: "legend" },
  F5: { label: "F10 no Nv5 (3×)", pool: ALL, level: 5, purity: 0.8, floor: 0.4, scope: "deck", perLevel: 0.5 },
  S5: { label: "P10 + todos os decks com as cartas em ★5", pool: ALL, level: 10, purity: 0.8, stars: 5 },
};

/** Cada deck testa os 7 efeitos contra um grupo fixo de rivais e fica com o melhor. */
function pickAffixes(db, roster, tier, games) {
  const gauntlet = roster.filter((_, i) => i % 5 === 0).slice(0, 8);
  return roster.map((d, k) => {
    let best = null;
    let bestR = -1;
    for (const key of Object.keys(AFFIXES)) {
      const me = { ...d, field: d.field ? { ...d.field, affix: { key, tier } } : null };
      let r = 0;
      gauntlet.forEach((o, j) => (r += duelPair(db, me, o, games, 9100 + k * 31 + j).aRate));
      if (r > bestR) {
        bestR = r;
        best = key;
      }
    }
    return { ...d, field: d.field ? { ...d.field, affix: { key: best, tier } } : null, affixPick: best };
  });
}

function withStars(db, d, star) {
  const stars = {};
  for (const id of new Set(d.ids)) if (db.byId.get(id)?.isMonster) stars[id] = Math.min(STARS.max, star);
  return { ...d, mods: { stars } };
}

async function main() {
  const a = args();
  const games = a.games || 40;
  const tiers = a.tiers ? String(a.tiers).split(",") : ["end", "mid"];
  const only = a.only ? String(a.only).split(",") : Object.keys(SCENARIOS);
  const db = await loadDb();
  const lab = new DeckLab(db);
  const md = [`## Campos novos — tribais viram meta?\n`, `Cada cenário dá a todos os decks do torneio o **melhor campo disponível** (o "min-max"), no nível indicado, e roda todos contra todos com espelhos (${games} duelos por confronto, metade em cada lado). Campos de Tipo: +300/+300 no Nv1; de Atributo: +200/+200; clássicos: +200/+200 para 2–4 Tipos; +25% do base por nível (Nv10 = 3,25×).\n`];
  const json = {};
  for (const tier of tiers) {
    const rows = [];
    for (const key of only) {
      const sc = SCENARIOS[key];
      FIELD_RULES.purityFull = sc.purity ?? PURITY_DEFAULT;
      FIELD_RULES.purityScope = sc.scope || "monsters";
      FIELD_RULES.purityFloor = sc.floor || 0;
      FIELD_RULES.perLevel = sc.perLevel ?? 0.25;
      let roster = buildRoster(lab, tier).map((d) => {
        const f = bestField(db, d.ids, sc.pool, sc.level);
        return { ...d, field: f ? { id: f, level: sc.level } : null };
      });
      const bad = roster.map(validateDeck).filter(Boolean);
      if (bad.length) throw new Error(bad.join(", "));
      const stop = timer(`${key} ${tier}`);
      if (sc.affix) roster = pickAffixes(db, roster, sc.affix, Math.max(8, games >> 2));
      if (sc.stars) roster = roster.map((d) => withStars(db, d, sc.stars));
      const res = roundRobin(db, roster, games);
      stop();
      const x = nash(res.M);
      const alive = x.map((v, i) => ({ v, i })).filter((o) => o.v > 0.01).sort((p, q) => q.v - p.v);
      const groupBest = {};
      res.rows.forEach((r, k) => {
        if (!(r.deck.group in groupBest)) groupBest[r.deck.group] = k + 1;
      });
      const tribalTop10 = res.rows.slice(0, 10).filter((r) => r.deck.group === "Tribal").length;
      const groups10 = new Set(res.rows.slice(0, 10).map((r) => r.deck.group)).size;
      const fieldName = (d) => (d.field ? db.byId.get(d.field.id).name : "—");
      const affixes = {};
      roster.forEach((d) => d.affixPick && (affixes[d.affixPick] = (affixes[d.affixPick] || 0) + 1));
      json[`${key}_${tier}`] = {
        effN: effectiveN(x),
        near: nearTop(res.rows),
        alive: alive.map((o) => ({ name: roster[o.i].name, field: fieldName(roster[o.i]), share: o.v })),
        ranking: res.rows.map((r) => ({ name: r.deck.name, group: r.deck.group, field: fieldName(r.deck), avg: r.avg })),
        affixes,
        forced: res.forced,
      };
      rows.push([
        key,
        sc.label,
        num(effectiveN(x), 1),
        nearTop(res.rows),
        tribalTop10,
        groups10,
        `#${groupBest.Tribal || "-"}`,
        `#${groupBest["Estratégia própria"] || "-"}`,
        `${res.rows[0].deck.name} (${fieldName(res.rows[0].deck)}) ${pct(res.rows[0].avg)}`,
        alive.slice(0, 4).map((o) => `${roster[o.i].name} ${pct(o.v)}`).join("; "),
        Object.keys(affixes).length ? Object.entries(affixes).sort((p, q) => q[1] - p[1]).map(([k, n]) => `${AFFIXES[k].name} ${n}`).join(", ") : "",
        res.forced,
      ]);
      console.log(`${key} ${tier}: effN ${effectiveN(x).toFixed(1)} near ${nearTop(res.rows)} tribal10 ${tribalTop10} | ${res.rows.slice(0, 4).map((r) => `${r.deck.name} [${fieldName(r.deck)}] ${pct(r.avg)}`).join(" | ")}`);
    }
    md.push(`### ${tier === "end" ? "Endgame (tudo)" : tier === "mid" ? "Meio (até SR)" : tier}\n`);
    md.push(table(["", "Cenário", "Meta de Nash", "Decks a ≤5 pts do 1º", "Tribais no top 10", "Grupos no top 10", "Melhor Tribal", "Melhor Estrat. própria", "1º colocado (campo)", "Meta estável", "Efeitos escolhidos", "Limite de turnos"], rows));
    md.push("");
  }
  Object.assign(FIELD_RULES, DEFAULTS);
  save(`fields${a.tag ? "_" + a.tag : ""}`, md.join("\n"), json);
}

if (process.argv[1]?.endsWith("fields.mjs")) main();
