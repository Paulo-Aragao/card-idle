/**
 * Matriz de arquétipos do rebalance de efeitos (docs/proposta-rebalance-efeitos.md).
 *   node sim/meta_effects.mjs --games=200
 * Os decks usam ids FIXOS (não dependem dos efeitos), então dá para rodar antes/depois de mudar data/effects.json.
 * Meta: nenhum arquétipo > ~60% de win médio; força bruta deixa de ser o topo; duelos < 3000 batidas.
 */
import { loadDb } from "./lib/load.mjs";
import { DeckLab, validateDeck, S } from "./lib/decks.mjs";
import { duelPair } from "./lib/duel.mjs";
import { equipRoster, roundRobin } from "./tournament.mjs";
import { pct, table, save, args, timer } from "./lib/util.mjs";

const ids = (s) => s.split(/\s+/).filter(Boolean);
const TOONS = ids("381 728 729 767 872");
const LOWDIRECT = ids("024 009 104 135 050 102 719");

export function roster(lab, tier = "end") {
  const m = (list) => list.map((id) => lab.card(id)).filter(Boolean);
  const R = [];
  R.push(lab.brute(tier, 0, 0), lab.brute(tier, 6, 0), lab.tribal(tier, "Dragon", 0, "Dragão"), lab.tribal(tier, "Dragon", 6, "Dragão"));
  R.push(lab.millDeck(tier));
  // Spell lightning: carregadores de Canalizar + monstros de mago + muitas Magias (1 cópia cada)
  R.push({ ...lab.make("spell_lightning", "Spell lightning (Canalizar + 14 Magias)", "Rebalance",
    m(ids("035 865 721 428 016 220 259 578 861 622 042")).concat(lab.byPower(lab.pool(tier, (c) => c.monsterType === "Spellcaster"), 0)),
    [S.raigeki, S.darkHole, S.brainControl, S.changeOfHeart, S.reborn, S.pot, S.heavyStorm, S.acidRain, S.featherDuster, S.tremendousFire, S.ookazi, S.hinotama, S.crushCard, S.swordsLight].map(String),
    { field: null }), group: "Rebalance" });
  // Reanimar: Fadas com Resgate Zumbi + Zumbis de apoio + Monster Reborn/rituais
  R.push({ ...lab.make("reanimar", "Reanimar (Fada→Zumbi)", "Rebalance",
    m(ids("540 208 592 264 795 170 582 874 096 030 098 132 719 099 800 368")).concat(lab.byPower(lab.pool(tier, (c) => c.monsterType === "Zombie"), 0)),
    [S.reborn, "699", "694", S.ritual, S.pot, S.raigeki],
    { field: null }), group: "Rebalance" });
  // Direto: Toons + comuns de ATK baixo com Ataque Direto + mill
  R.push({ ...lab.make("direct", "Ataque Direto (Toons)", "Rebalance",
    m([...TOONS, ...LOWDIRECT]).concat(lab.byPower(lab.pool(tier, (c) => c.effects.some((e) => e.type === "direct_strike")), 0)),
    ["789", "788", "790", "896"], { field: null }), group: "Rebalance" });
  // Controle: Toque Mortífero / Enfraquecer / Reflexo
  R.push({ ...lab.make("control", "Controle (deathtouch/weaken/reflect)", "Rebalance",
    m(ids("107 118 005 112 088 148 233 203 748 756 769 869 848 120 256 393")).concat(lab.byPower(lab.pool(tier, (c) => c.effects.some((e) => ["deathtouch", "weaken", "reflect"].includes(e.type))), 0)),
    [S.raigeki, S.brainControl, S.changeOfHeart], { field: null }), group: "Rebalance" });
  // Caçador de Dragão
  R.push({ ...lab.make("slayer", "Caçador de Dragão (slayer)", "Rebalance",
    m(ids("811 890 143 253 029 100 704 389")).concat(lab.byPower(lab.pool(tier, (c) => c.effects.some((e) => e.type === "slayer")), 0)),
    [S.raigeki, S.brainControl], { field: null }), group: "Rebalance" });
  const seen = new Set();
  return R.filter((d) => (seen.has(d.key) ? false : seen.add(d.key)));
}

async function main() {
  const a = args();
  const tier = a.tier || "end";
  const games = a.games || 200;
  const db = await loadDb();
  const lab = new DeckLab(db);
  const r = equipRoster(lab, roster(lab, tier), tier);
  const bad = r.map(validateDeck).filter(Boolean);
  if (bad.length) throw new Error("Decks inválidos: " + bad.join(", "));
  const stop = timer("meta_effects");
  const res = roundRobin(db, r, games);
  stop();
  const md = [`## Matriz de arquétipos — rebalance de efeitos (${tier}, ${games} duelos por confronto)\n`];
  md.push(table(["#", "Deck", "Win% médio", "Pior confronto", "Melhor", "Turnos"], res.rows.map((x, k) => [k + 1, x.deck.name, `**${pct(x.avg, 1)}**`, `${pct(x.worst)} vs ${x.worstVs}`, pct(x.best), x.turns.toFixed(1)])));
  md.push("\n### Matriz (linha vence coluna)\n");
  md.push(table(["", ...r.map((d) => d.key)], r.map((d, i) => [d.key, ...r.map((_, j) => pct(res.M[i][j]))])));
  md.push(`\nDuelos decididos pelo limite de turnos: ${res.forced}/${res.total}.`);
  save(`meta_effects_${a.label || "novo"}`, md.join("\n"), { matrix: res.M, ranking: res.rows.map((x) => ({ key: x.deck.key, avg: x.avg })) });
  console.log(res.rows.map((x, k) => `${k + 1}. ${x.deck.name.padEnd(42)} ${pct(x.avg, 1)}  pior ${pct(x.worst)} vs ${x.worstVs}`).join("\n"));
  console.log("forçados", res.forced, "/", res.total);
}
if (process.argv[1]?.endsWith("meta_effects.mjs")) main();
