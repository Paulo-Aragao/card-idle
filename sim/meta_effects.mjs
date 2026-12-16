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
import { gearAffinity } from "../js/gearData.js";
import { pct, table, save, args, timer } from "./lib/util.mjs";

const ids = (s) => s.split(/\s+/).filter(Boolean);
const TOONS = ids("381 728 729 767 872");
const LOWDIRECT = ids("024 009 104 135 050 102 719");
const hasEff = (c, ...types) => c.effects.some((e) => types.includes(e.type));

// quantos monstros DISTINTOS (3 cópias cada) recebem o equipamento que dá a keyword do combo; 1 = 3 monstros com o combo no deck
export const NGEAR = Number(process.env.NGEAR || 1);

export function roster(lab, tier = "end") {
  // ids que não existem no jogo (ex.: Magias novas rodando no código original) são ignorados
  const have = (list) => list.filter((id) => lab.card(id) && lab.allowed(lab.card(id), tier));
  const m = (list) => have(list).map((id) => lab.card(id));
  const take = (list, n) => have(list).slice(0, n);
  const R = [];
  R.push(lab.brute(tier, 0, 0), lab.brute(tier, 6, 0), lab.tribal(tier, "Dragon", 0, "Dragão"), lab.tribal(tier, "Dragon", 6, "Dragão"));
  R.push(lab.millDeck(tier));
  // completa com o pool do PRÓPRIO tier (senão o fallback do DeckLab pega as cartas mais fortes de qualquer raridade)
  const mk = (key, name, group, mons, non, opt) => lab.make(key, name, group, mons.concat(lab.byPower(lab.pool(tier), 0)), non, opt);
  const add = (d) => R.push({ ...d, group: "Rebalance" });
  // Spell lightning: carregadores de Canalizar + Magos + Magias (preferência: as novas de burn/cura entram se existirem)
  add(mk("spell_lightning", "Spell lightning (Canalizar + Magias)", "Rebalance",
    m(ids("035 865 721 428 016 220 259 578 861 622 042")).concat(lab.byPower(lab.pool(tier, (c) => c.monsterType === "Spellcaster"), 0)),
    take([S.raigeki, S.darkHole, S.brainControl, S.changeOfHeart, S.reborn, S.pot, S.heavyStorm, S.acidRain, S.featherDuster, S.tremendousFire, "972", "973", "974", "975", "976", S.ookazi, S.hinotama, S.crushCard, S.swordsLight], 16),
    { field: null }));
  // Reanimar: Fadas com Resgate + Zumbis de apoio + Monster Reborn/rituais
  add(mk("reanimar", "Reanimar (Fada→Zumbi)", "Rebalance",
    m(ids("540 208 592 264 795 170 582 874 096 030 098 132 719 099 800 368")).concat(lab.byPower(lab.pool(tier, (c) => c.monsterType === "Zombie"), 0)),
    take([S.reborn, "699", "694", S.ritual, S.pot, S.raigeki], 6), { field: null }));
  // Toons: campo Mundo Toon (#901) + Toons + comuns de ATK baixo com Ataque Direto + mill
  add(mk("direct", "Ataque Direto (Toons + Mundo Toon)", "Rebalance",
    m([...TOONS, ...LOWDIRECT]).concat(lab.byPower(lab.pool(tier, (c) => hasEff(c, "direct_strike")), 0)),
    take(["789", "788", "790", "896"], 4), { field: "901" }));
  // Controle: Toque Mortífero natural + Primeiro Golpe VINDO DE EQUIPAMENTO (301) + Magias de time. Tier-aware: pega os DT do pool.
  const topKw = (kw, n) => lab.byPower(lab.pool(tier, (c) => hasEff(c, kw)), 0).slice(0, n).map((c) => c.id);
  const dt = lab.byPower(lab.pool(tier, (c) => hasEff(c, "deathtouch") && gearAffinity("301", c)), 0).slice(0, NGEAR).map((c) => c.id); // 301 só vale em Guerreiro
  const assassin = mk("control", "Controle (Toque Mortífero + equip. Primeiro Golpe)", "Rebalance",
    lab.byPower(lab.pool(tier, (c) => hasEff(c, "deathtouch", "reflect", "weaken")), 0),
    take([S.raigeki, S.brainControl, S.changeOfHeart, "978", "977", "980"], 6), { field: null });
  assassin.aiGear = Object.fromEntries(dt.map((id, k) => [id, ["301"].filter((g) => lab.card(g) && lab.allowed(lab.card(g), tier))]));
  add(assassin);
  // Duelista: Primeiro Golpe natural + Toque Mortífero VINDO DE EQUIPAMENTO (302/310/321)
  const fs = lab.byPower(lab.pool(tier, (c) => hasEff(c, "first_strike") && gearAffinity("302", c)), 0).slice(0, NGEAR).map((c) => c.id); // 302 só vale em Trevas
  const assassinB = mk("assassin_b", "Duelista (Primeiro Golpe + equip. Toque Mortífero)", "Rebalance",
    lab.byPower(lab.pool(tier, (c) => hasEff(c, "first_strike")), 0), take([S.raigeki, S.brainControl, S.changeOfHeart, "977", "980"], 5), { field: null });
  assassinB.aiGear = Object.fromEntries(fs.map((id, k) => [id, ["302"].filter((g) => lab.card(g) && lab.allowed(lab.card(g), tier))]));
  add(assassinB);
  // Caçador de Dragão
  add(mk("slayer", "Caçador de Dragão (slayer)", "Rebalance",
    m(ids("811 890 143 253 029 100 704 389")).concat(lab.byPower(lab.pool(tier, (c) => hasEff(c, "slayer")), 0)),
    take([S.raigeki, S.brainControl], 2), { field: null }));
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
