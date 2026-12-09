/**
 * A/B de regras: roda o torneio (Endgame e Meio) com cada conjunto de regras e mede a diversidade do meta.
 *   node sim/variants.mjs --games=40 [--only=V5,V7]
 */
import { loadDb } from "./lib/load.mjs";
import { DeckLab, validateDeck } from "./lib/decks.mjs";
import { buildRoster, roundRobin } from "./tournament.mjs";
import { nash as replicator, effectiveN, nearTop } from "./lib/meta.mjs";
import { RULES } from "../js/rulesData.js";
import { pct, num, table, save, args, timer } from "./lib/util.mjs";

const DEFAULTS = structuredClone(RULES);
const OFF = { sturdyOnce: false, alternatePriority: false, limited: false, synergy: { 2: 200, 3: 200 }, synergyPct: { 2: 0, 3: 0 }, tribeTraits: false, equipMult: 1, healAtkPct: 0, maxNonMonsters: null };

export const VARIANTS = {
  V0: { label: "Original (regras de antes)", ...OFF },
  V1: { label: "+ correções (Sobrevida 1x, iniciativa alternada)", ...OFF, sturdyOnce: true, alternatePriority: true },
  V2: { label: "V1 + Limitadas (1 cópia das bombas)", ...OFF, sturdyOnce: true, alternatePriority: true, limited: true },
  V3: { label: "V2 + sinergia ×3 = +400", ...OFF, sturdyOnce: true, alternatePriority: true, limited: true, synergy: { 2: 200, 3: 400 } },
  V4: { label: "V3 + Traços de Tribo", ...OFF, sturdyOnce: true, alternatePriority: true, limited: true, synergy: { 2: 200, 3: 400 }, tribeTraits: true },
  V5: { label: "V4 + Equip ×1,6 e Cura dá ATK", sturdyOnce: true, alternatePriority: true, limited: true, synergy: { 2: 200, 3: 400 }, synergyPct: { 2: 0, 3: 0 }, tribeTraits: true, equipMult: 1.6, healAtkPct: 50, maxNonMonsters: null },
};
const V5 = VARIANTS.V5;
Object.assign(VARIANTS, {
  V6: { ...V5, label: "V5 + sinergia % (5% / 10%)", synergyPct: { 2: 5, 3: 10 } },
  V7: { ...V5, label: "V5 + sinergia % (10% / 20%)", synergyPct: { 2: 10, 3: 20 } },
  V8: { ...V5, label: "V5 + máx. 10 não-monstros", maxNonMonsters: 10 },
  V9: { ...V5, label: "V5 + máx. 8 não-monstros", maxNonMonsters: 8 },
  V10: { ...V5, label: "V5 + sinergia % 10/20 + máx. 10", synergyPct: { 2: 10, 3: 20 }, maxNonMonsters: 10 },
  V11: { ...V5, label: "V4 + sinergia % 10/20 + máx. 10 (sem buff de equip)", equipMult: 1, healAtkPct: 50, synergyPct: { 2: 10, 3: 20 }, maxNonMonsters: 10 },
});

export function applyRules(v) {
  Object.assign(RULES, structuredClone(DEFAULTS), structuredClone(v));
  delete RULES.label;
}

function metaStats(roster, res) {
  const x = replicator(res.M);
  const alive = x.map((v, i) => ({ v, i })).filter((o) => o.v > 0.01).sort((p, q) => q.v - p.v);
  const groupBest = {};
  res.rows.forEach((r, k) => {
    const g = r.deck.group;
    if (!(g in groupBest)) groupBest[g] = { rank: k + 1, name: r.deck.name, avg: r.avg };
  });
  const top10groups = new Set(res.rows.slice(0, 10).map((r) => r.deck.group)).size;
  const top10types = new Set(res.rows.slice(0, 10).map((r) => r.deck.key.split("_").slice(0, 2).join("_"))).size;
  const near = nearTop(res.rows);
  return { near, alive: alive.map((o) => ({ name: roster[o.i].name, share: o.v })), effN: effectiveN(x), groupBest, top10groups, top10types, top5: res.rows.slice(0, 5).map((r) => `${r.deck.name} ${pct(r.avg)}`) };
}

async function main() {
  const a = args();
  const games = a.games || 40;
  const only = a.only ? String(a.only).split(",") : Object.keys(VARIANTS);
  const tiers = a.tiers ? String(a.tiers).split(",") : ["end", "mid"];
  const db = await loadDb();
  const lab = new DeckLab(db);
  const out = {};
  const md = [`## A/B de regras — diversidade do meta\n`, `Cada variante roda o torneio completo (todos contra todos, com espelhos, ${games} duelos por confronto). "Meta efetivo" = nº efetivo de decks no equilíbrio de Nash do jogo de escolha de deck (1 = um deck só domina). "Grupos no top 10" = quantos grupos de estratégia (Força bruta, Tribal, Keyword, Elemento, Estratégia própria, Raridade…) aparecem entre os 10 primeiros.\n`];
  for (const tier of tiers) {
    const rows = [];
    for (const k of only) {
      applyRules(VARIANTS[k]);
      const roster = buildRoster(lab, tier);
      const bad = roster.map(validateDeck).filter(Boolean);
      if (bad.length) throw new Error(bad.join(", "));
      const stop = timer(`${k} ${tier}`);
      const res = roundRobin(db, roster, games);
      stop();
      const m = metaStats(roster, res);
      out[`${k}_${tier}`] = { ...m, forced: res.forced, playerSide: res.playerSideRate, ranking: res.rows.map((r) => ({ name: r.deck.name, group: r.deck.group, avg: r.avg })) };
      const gb = (g) => (m.groupBest[g] ? `#${m.groupBest[g].rank}` : "-");
      rows.push([k, VARIANTS[k].label, num(m.effN, 1), m.near, m.alive.slice(0, 4).map((o) => `${o.name} ${pct(o.share)}`).join("; "), m.top10groups, gb("Tribal"), gb("Estratégia própria"), gb("Keyword"), gb("Elemento"), m.top5[0], res.forced, pct(res.playerSideRate, 1)]);
      console.log(`${k} ${tier}: effN ${m.effN.toFixed(1)} near ${m.near} g10 ${m.top10groups} | ${m.top5.slice(0, 3).join(" | ")}`);
    }
    md.push(`### ${tier === "end" ? "Endgame (tudo)" : tier === "mid" ? "Meio (até SR)" : tier}\n`);
    md.push(table(["", "Regras", "Meta efetivo (Nash)", "Decks a ≤5 pts do 1º", "Decks que sobrevivem no meta", "Grupos no top 10", "Melhor Tribal", "Melhor Estrat. própria", "Melhor Keyword", "Melhor Elemento", "1º colocado", "Limite de turnos", "Lado player"], rows));
    md.push("");
  }
  applyRules({});
  save(`variants${a.tag ? "_" + a.tag : ""}`, md.join("\n"), out);
}

if (process.argv[1]?.endsWith("variants.mjs")) main();
